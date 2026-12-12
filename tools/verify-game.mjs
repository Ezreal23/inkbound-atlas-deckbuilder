// Headless logic verification for The Inkbound Atlas.
// Run: node tools/verify-game.mjs
// Checks: (1) Boss reachable on 20 seeds, (2) a scripted auto-player finishes
// many full combats without errors or infinite loops, (3) status ticking
// (poison/burn/vulnerable/weak/strength), (4) reward pool breadth.

// The game ships as classic scripts (so it runs from file://); load the same
// source files into a vm context in dependency order and pull the API out.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const srcDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'game', 'src');
const logicFiles = ['seeded-rng.js', 'card-library.js', 'enemy-library.js',
  'map-gen.js', 'run-state.js', 'combat-rules.js'];
const context = vm.createContext({ console });
const bundle = logicFiles.map((f) => readFileSync(join(srcDir, f), 'utf8')).join('\n')
  + '\n;({ createRun, bossIsReachable, reachableNodeIds, startCombat, playCard,'
  + ' endPlayerTurn, spawnEnemy, resolveCard, REWARD_POOL, makeCardInstance });';
const { createRun, bossIsReachable, reachableNodeIds, startCombat, playCard,
  endPlayerTurn, spawnEnemy, resolveCard, REWARD_POOL, makeCardInstance } =
  vm.runInContext(bundle, context);

let failures = 0;
function check(name, condition, detail = '') {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!condition) failures += 1;
}

// 1. Map reachability across seeds, and every floor offers a reachable node.
let allReachable = true;
for (let seed = 1; seed <= 20; seed++) {
  const run = createRun(seed);
  if (!bossIsReachable(run.map)) allReachable = false;
  if (!reachableNodeIds(run.map, null).length) allReachable = false;
  const types = new Set(run.map.nodes.map((n) => n.type));
  for (const required of ['battle', 'elite', 'shop', 'rest', 'treasure', 'event', 'boss']) {
    if (!types.has(required)) { allReachable = false; console.log(`  seed ${seed} missing ${required}`); }
  }
}
check('map: boss reachable + all node types on 20 seeds', allReachable);

// 2. Auto-player: play the highest-value affordable cards, then end the turn.
function cardValue(run, instance) {
  const def = resolveCard(instance);
  let value = 0;
  for (const op of def.ops) {
    if (op.k === 'dmg' || op.k === 'dmgAll') value += op.v * (op.hits ?? 1);
    if (op.k === 'block') value += op.v * 0.8;
    if (op.k === 'poison' || op.k === 'burn' || op.k === 'poisonAll' || op.k === 'burnAll') value += op.v * 1.6;
    if (op.k === 'draw') value += op.v * 3;
    if (op.k === 'energy') value += op.v * 4;
    if (op.k === 'strength') value += 6;
    if (op.k === 'heal') value += op.v;
    if (op.k === 'vuln' || op.k === 'weak') value += 4;
  }
  // Prefer blocking when an enemy is about to hit hard.
  const incoming = run.combat.enemies
    .filter((e) => e.hp > 0 && e.intent?.kind === 'attack')
    .reduce((sum, e) => sum + e.intent.v * (e.intent.hits ?? 1), 0);
  if (incoming >= 12 && def.ops.some((o) => o.k === 'block')) value += 8;
  return value - def.cost;
}

function autoPlayCombat(run, maxTurns = 60) {
  let turns = 0;
  while (!run.combat.over && turns < maxTurns) {
    turns += 1;
    let guard = 0;
    while (guard++ < 30) {
      const affordable = run.combat.hand
        .filter((h) => resolveCard(h).cost <= run.combat.energy)
        .sort((a, b) => cardValue(run, b) - cardValue(run, a));
      if (!affordable.length) break;
      const pick = affordable[0];
      const def = resolveCard(pick);
      const target = run.combat.enemies.filter((e) => e.hp > 0)
        .sort((a, b) => a.hp - b.hp)[0];
      if (!playCard(run, pick.uid, def.target === 'enemy' ? target?.uid : null)) break;
      if (run.combat.over) break;
    }
    if (!run.combat.over) endPlayerTurn(run);
  }
  return { finished: run.combat.over, won: run.combat.won, turns };
}

let combats = 0;
let wins = 0;
let stuck = 0;
for (let seed = 1; seed <= 12; seed++) {
  for (const [nodeType, floor] of [['battle', 0], ['battle', 3], ['elite', 4], ['boss', 7]]) {
    const run = createRun(seed * 31 + floor);
    // Give the auto-player a mid-run deck so boss/elite fights are meaningful.
    for (const id of ['crosshatch', 'venom-quill', 'wildfire-verse', 'iron-calligraphy',
      'inkwell-shield', 'cinder-lance', 'heavy-nib', 'folded-page']) {
      run.deck.push(makeCardInstance(id, true));
    }
    run.currentNodeId = run.map.floors[floor][0].id;
    startCombat(run, nodeType, floor);
    const result = autoPlayCombat(run);
    combats += 1;
    if (result.won) wins += 1;
    if (!result.finished) stuck += 1;
  }
}
check(`auto-player finishes ${combats} combats (no infinite loops)`, stuck === 0, `${wins}/${combats} won`);

// 3. Status ticking, exercised directly.
{
  const run = createRun(99);
  run.currentNodeId = run.map.floors[0][0].id;
  const enemy = spawnEnemy('vellum-golem', run.rng, 0);
  enemy.hp = enemy.maxHp = 200;
  enemy.intent = { kind: 'defend', v: 0 };
  startCombat(run, 'battle', 0, [enemy]);
  enemy.statuses.poison = 5;
  enemy.statuses.burn = 4;
  const hpBefore = enemy.hp;
  endPlayerTurn(run); // enemy DoTs tick at the start of the enemy phase
  check('poison+burn tick for 9 and decay', enemy.hp === hpBefore - 9
    && enemy.statuses.poison === 4 && enemy.statuses.burn === 3,
    `hp ${hpBefore}->${enemy.hp}`);
}
{
  const run = createRun(7);
  run.currentNodeId = run.map.floors[0][0].id;
  const enemy = spawnEnemy('ink-blot', run.rng, 0);
  enemy.hp = enemy.maxHp = 200;
  enemy.block = 0;
  enemy.statuses.vulnerable = 2;
  startCombat(run, 'battle', 0, [enemy]);
  run.combat.hand = [makeCardInstance('pen-stroke')]; // 6 damage, +50% = 9
  run.combat.energy = 3;
  const before = enemy.hp;
  playCard(run, run.combat.hand[0].uid, enemy.uid);
  check('vulnerable adds 50% damage', before - enemy.hp === 9, `dealt ${before - enemy.hp}`);
}
{
  const run = createRun(8);
  run.currentNodeId = run.map.floors[0][0].id;
  const enemy = spawnEnemy('ink-blot', run.rng, 0);
  enemy.hp = enemy.maxHp = 200;
  enemy.block = 0;
  startCombat(run, 'battle', 0, [enemy]);
  run.combat.playerStatuses.strength = 3;
  run.combat.hand = [makeCardInstance('pen-stroke')]; // 6+3 = 9
  run.combat.energy = 3;
  const before = enemy.hp;
  playCard(run, run.combat.hand[0].uid, enemy.uid);
  check('strength adds damage', before - enemy.hp === 9, `dealt ${before - enemy.hp}`);
  // Weak enemy attack: intent 8 with weak -> 6.
  enemy.statuses.weak = 1;
  enemy.intent = { kind: 'attack', v: 8 };
  run.combat.playerBlock = 0;
  const hpBefore = run.hp;
  endPlayerTurn(run);
  check('weak reduces enemy attack by 25%', hpBefore - run.hp === 6, `took ${hpBefore - run.hp}`);
}

// 4. Content breadth.
check('reward pool has at least 18 distinct cards', REWARD_POOL.length >= 18, `${REWARD_POOL.length} cards`);
{
  const run = createRun(3);
  check('starter deck is 10 cards', run.deck.length === 10);
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CHECKS PASSED');
process.exit(failures ? 1 : 0);
