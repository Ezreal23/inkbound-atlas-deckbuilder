// Capture the four deterministic screenshot scenes with headless Chrome (CDP).
// Run: node tools/capture-shots.mjs   ->  screenshots/01-cover.jpg … 04-reward.jpg

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..');
const outDir = join(repoRoot, 'screenshots');
mkdirSync(outDir, { recursive: true });

const SCENES = [
  ['01-cover.jpg', 'cover'],
  ['02-battle.jpg', 'battle'],
  ['03-map.jpg', 'map'],
  ['04-reward.jpg', 'reward'],
];

const chrome = spawn('/opt/meta-chromium/chrome', [
  '--headless=new', '--no-sandbox', '--disable-gpu',
  '--hatch-webgl-allowed-domains-file=/var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt',
  '--hatch-webgl-allowed-domains-sha256=8097045f0459c96c4cdc76e3a1af4e0f43f640b4b59c43d6db35e3641c0264c6',
  '--remote-debugging-port=9223',
  '--window-size=1200,750',
  '--hide-scrollbars',
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForDebugger() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch('http://127.0.0.1:9223/json/version');
      if (res.ok) return (await res.json()).webSocketDebuggerUrl;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('Chrome debugging port never came up');
}

function connectCdp(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve: ok, reject: fail } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) fail(new Error(JSON.stringify(msg.error)));
        else ok(msg.result);
      }
    };
    ws.onerror = reject;
    ws.onopen = () => {
      resolve({
        send(method, params = {}, sessionId = undefined) {
          const id = nextId++;
          return new Promise((ok, fail) => {
            pending.set(id, { resolve: ok, reject: fail });
            ws.send(JSON.stringify({ id, method, params, sessionId }));
          });
        },
        close: () => ws.close(),
      });
    };
  });
}

async function captureScene(cdp, fileName, scene) {
  const gameUrl = pathToFileURL(join(repoRoot, 'game', 'index.html'));
  gameUrl.search = `?shot=${scene}&seed=7`;
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Emulation.setDeviceMetricsOverride',
    { width: 1200, height: 750, deviceScaleFactor: 1, mobile: false }, sessionId);
  await cdp.send('Page.navigate', { url: gameUrl.href }, sessionId);
  let ready = false;
  for (let i = 0; i < 80 && !ready; i++) {
    await sleep(150);
    const result = await cdp.send('Runtime.evaluate',
      { expression: 'window.__shotReady === true', returnByValue: true }, sessionId);
    ready = result.result.value === true;
  }
  if (!ready) throw new Error(`scene ${scene} never set __shotReady`);
  await sleep(450); // let float-text / pulse animations reach a photogenic frame
  const { data } = await cdp.send('Page.captureScreenshot',
    { format: 'jpeg', quality: 85, captureBeyondViewport: false }, sessionId);
  const bytes = Buffer.from(data, 'base64');
  writeFileSync(join(outDir, fileName), bytes);
  console.log(`${fileName}: ${bytes.length} bytes`);
  await cdp.send('Target.closeTarget', { targetId });
}

try {
  const cdp = await connectCdp(await waitForDebugger());
  for (const [fileName, scene] of SCENES) await captureScene(cdp, fileName, scene);
  cdp.close();
} finally {
  chrome.kill('SIGKILL');
}
