// Boot + game flow: owns the current run, translates clicks/keys into rule
// calls, and moves between map, combat, reward, shop, rest, treasure and
// event screens. Also builds the deterministic ?shot= scenes for screenshots.


const params = new URLSearchParams(location.search);
const startSeed = Number(params.get('seed')) || 7;
const shot = params.get('shot');

let run = createRun(startSeed);
const ui = { selectedUid: null };
const app = document.getElementById('app');

function render() {
  app.innerHTML = renderApp(run, ui);
}

function unownedRelicIds() {
  return RELIC_LIBRARY.map((r) => r.id).filter((id) => !run.relics.includes(id));
}

function randomRelic() {
  const pool = unownedRelicIds();
  return pool.length ? pickOne(run.rng, pool) : null;
}

function cardRewardChoices(count = 3) {
  return sampleDistinct(run.rng, REWARD_POOL, count).map((def) => makeCardInstance(def.id));
}

function enterNode(node) {
  run.currentNodeId = node.id;
  if (!run.visitedNodeIds.includes(node.id)) run.visitedNodeIds.push(node.id);
  run.stats.floorsClimbed = Math.max(run.stats.floorsClimbed, node.floor + 1);
  ui.selectedUid = null;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    startCombat(run, node.type, node.floor);
    run.screen = 'combat';
  } else if (node.type === 'shop') {
    const discount = run.relics.includes('gilded-bookmark') ? 0.75 : 1;
    run.shop = {
      stock: cardRewardChoices(3).map((instance) => ({
        instance,
        price: Math.round(RARITY_PRICE[resolveCard(instance).rarity] * discount),
        sold: false,
      })),
      relic: randomRelic(),
      relicPrice: Math.round(150 * discount),
      relicSold: false, removed: false, removing: false,
    };
    run.screen = 'shop';
    pushLog(run, 'The Margin Market smells of glue and gold leaf.');
  } else if (node.type === 'rest') {
    run.restUpgrading = false;
    run.screen = 'rest';
  } else if (node.type === 'treasure') {
    run.pendingRelic = randomRelic() ?? 'wax-seal';
    run.screen = 'treasure';
  } else if (node.type === 'event') {
    run.event = pickOne(run.rng, EVENT_POOL)(run);
    run.screen = 'event';
  }
  render();
}

const EVENT_POOL = [
  () => ({
    title: 'The Whispering Index',
    text: 'An index page lists your name under three headings: "Fortune", "Wounds" and "Knowledge". The ink is still wet.',
    choices: [
      { label: 'Read "Fortune" — gain 60 gold', apply: (r) => { r.gold += 60; return 'Coins spill from the binding.'; } },
      { label: 'Read "Wounds" — lose 8 HP, gain a rare card', apply: (r) => {
          r.hp = Math.max(1, r.hp - 8);
          const rare = REWARD_POOL.filter((c) => c.rarity === 'rare');
          r.deck.push(makeCardInstance(pickOne(r.rng, rare).id));
          return 'It hurts. The card is worth it.';
        } },
      { label: 'Close the book — heal 10 HP', apply: (r) => { healPlayer(r, 10); return 'A quiet moment, well spent.'; } },
    ],
  }),
  () => ({
    title: 'A River Runs Uphill',
    text: 'A painted river flows off the page and pools around your boots, reflecting a sky that is not above you.',
    choices: [
      { label: 'Drink — heal 14 HP', apply: (r) => { healPlayer(r, 14); return 'It tastes of rain and possibility.'; } },
      { label: 'Bottle it — gain a relic, lose 6 HP', apply: (r) => {
          r.hp = Math.max(1, r.hp - 6);
          const relic = randomRelic();
          if (relic) grantRelic(r, relic);
          return 'The bottle hums against your ribs.';
        } },
      { label: 'Follow it — gain 45 gold', apply: (r) => { r.gold += 45; return 'Someone dropped a purse here, long ago.'; } },
    ],
  }),
  () => ({
    title: 'The Cartographer’s Shrine',
    text: 'Compasses of every era point at you. An offering bowl waits, shaped like an open hand.',
    choices: [
      { label: 'Offer 50 gold — upgrade a random card', apply: (r) => {
          if (r.gold < 50) return 'You cannot afford the offering.';
          r.gold -= 50;
          const plain = r.deck.filter((c) => !c.upgraded);
          if (plain.length) pickOne(r.rng, plain).upgraded = true;
          return 'A page of your deck gleams.';
        } },
      { label: 'Pray — gain 5 Max HP', apply: (r) => { r.maxHp += 5; healPlayer(r, 5); return 'The needles settle, approving.'; } },
      { label: 'Walk on — nothing happens', apply: () => 'The compasses watch you go.' },
    ],
  }),
];

function afterCombatVictory() {
  const node = run.map.byId[run.currentNodeId];
  if (node.type === 'boss') {
    run.screen = 'win';
    render();
    return;
  }
  const gold = node.type === 'elite' ? nextInt(run.rng, 55, 80) : nextInt(run.rng, 22, 42);
  run.gold += gold;
  run.stats.goldEarned += gold;
  run.reward = {
    gold,
    cardChoices: cardRewardChoices(3),
    relic: node.type === 'elite' ? randomRelic() : null,
  };
  if (run.reward.relic) grantRelic(run, run.reward.relic);
  run.combat = null;
  run.screen = 'reward';
  pushLog(run, `Victory! +${gold} gold.`);
  render();
}

function checkCombatTransition() {
  if (run.screen === 'combat' && run.combat?.over) {
    ui.selectedUid = null;
    if (run.combat.won) {
      // Brief beat so the final blow / float text is visible before rewards.
      render();
      setTimeout(afterCombatVictory, shot ? 0 : 650);
    } else {
      run.screen = 'dead';
      render();
    }
    return true;
  }
  return false;
}

function tryPlayCard(instanceUid) {
  const instance = run.combat.hand.find((h) => h.uid === instanceUid);
  if (!instance) return;
  const def = resolveCard(instance);
  if (def.cost > run.combat.energy) {
    pushLog(run, `Not enough energy for ${def.name}.`);
    render();
    return;
  }
  if (def.target === 'enemy') {
    const living = run.combat.enemies.filter((e) => e.hp > 0);
    if (living.length === 1) {
      playCard(run, instanceUid, living[0].uid);
      ui.selectedUid = null;
    } else {
      ui.selectedUid = ui.selectedUid === instanceUid ? null : instanceUid;
    }
  } else {
    playCard(run, instanceUid, null);
    ui.selectedUid = null;
  }
  if (!checkCombatTransition()) render();
}

function handleAction(action, uid) {
  switch (action) {
    case 'start':
      run.screen = 'map';
      pushLog(run, 'Choose a glowing stop on floor 1.');
      break;
    case 'restart':
      run = createRun(run.seed + 1);
      run.screen = 'map';
      ui.selectedUid = null;
      break;
    case 'node': {
      const node = run.map.byId[uid];
      if (node && reachableNodeIds(run.map, run.currentNodeId).includes(uid)) enterNode(node);
      return;
    }
    case 'card':
      if (run.screen === 'combat') tryPlayCard(Number(uid));
      return;
    case 'enemy':
      if (run.screen === 'combat' && ui.selectedUid != null) {
        if (playCard(run, ui.selectedUid, uid)) ui.selectedUid = null;
        if (!checkCombatTransition()) render();
      }
      return;
    case 'end-turn':
      if (run.screen === 'combat') {
        ui.selectedUid = null;
        endPlayerTurn(run);
        if (!checkCombatTransition()) render();
      }
      return;
    case 'reward-card': {
      const chosen = run.reward.cardChoices.find((c) => c.uid === Number(uid));
      if (chosen) {
        run.deck.push(chosen);
        pushLog(run, `${resolveCard(chosen).name} joins your deck (${run.deck.length} cards).`);
      }
      run.screen = 'map';
      break;
    }
    case 'reward-skip':
      pushLog(run, 'You leave the loose pages behind.');
      run.screen = 'map';
      break;
    case 'shop-card': {
      const item = run.shop.stock.find((s) => s.instance.uid === Number(uid));
      if (item && !item.sold && run.gold >= item.price) {
        run.gold -= item.price;
        item.sold = true;
        run.deck.push(item.instance);
        pushLog(run, `Bought ${resolveCard(item.instance).name} for ${item.price} gold.`);
      } else if (item) pushLog(run, 'Not enough gold.');
      break;
    }
    case 'shop-relic':
      if (run.shop.relic && !run.shop.relicSold && run.gold >= run.shop.relicPrice) {
        run.gold -= run.shop.relicPrice;
        run.shop.relicSold = true;
        grantRelic(run, run.shop.relic);
        pushLog(run, 'A new relic joins your margins.');
      }
      break;
    case 'shop-remove':
      if (!run.shop.removed && run.gold >= 75) run.shop.removing = true;
      break;
    case 'shop-remove-card': {
      const idx = run.deck.findIndex((c) => c.uid === Number(uid));
      if (idx >= 0 && run.gold >= 75) {
        const [removed] = run.deck.splice(idx, 1);
        run.gold -= 75;
        run.shop.removed = true;
        run.shop.removing = false;
        pushLog(run, `${resolveCard(removed).name} is cut from the atlas.`);
      }
      break;
    }
    case 'leave':
      run.screen = 'map';
      break;
    case 'rest-heal': {
      const healed = healPlayer(run, Math.floor(run.maxHp * 0.3));
      pushLog(run, `You rest and recover ${healed} HP.`);
      run.screen = 'map';
      break;
    }
    case 'rest-upgrade':
      run.restUpgrading = true;
      break;
    case 'rest-upgrade-card': {
      const target = run.deck.find((c) => c.uid === Number(uid));
      if (target) {
        target.upgraded = true;
        pushLog(run, `${resolveCard(target).name} — the page gleams.`);
      }
      run.restUpgrading = false;
      run.screen = 'map';
      break;
    }
    case 'treasure-take':
      grantRelic(run, run.pendingRelic);
      pushLog(run, 'Relic secured between the pages.');
      run.screen = 'map';
      break;
    case 'event-choice': {
      const choice = run.event.choices[Number(uid)];
      if (choice) pushLog(run, choice.apply(run));
      run.screen = 'map';
      break;
    }
    default:
      return;
  }
  render();
}

app.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el || el.disabled) return;
  handleAction(el.dataset.action, el.dataset.uid);
});

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'r' && (run.screen === 'win' || run.screen === 'dead' || run.screen === 'map')) {
    handleAction('restart');
    return;
  }
  if (run.screen !== 'combat') {
    if ((key === ' ' || key === 'enter') && run.screen === 'title') { event.preventDefault(); handleAction('start'); }
    return;
  }
  if (key === 'escape') { ui.selectedUid = null; render(); return; }
  if (key === 'e' || key === ' ') { event.preventDefault(); handleAction('end-turn'); return; }
  const n = Number(key);
  if (n >= 1 && n <= 9) {
    const instance = run.combat.hand[n - 1];
    if (instance) tryPlayCard(instance.uid);
  }
});

// ---- Deterministic screenshot scenes (?shot=cover|battle|map|reward) ----
function setupShotScene(name) {
  run = createRun(7);
  run.gold = 164;
  run.hp = 54;
  run.relics = ['brass-compass', 'iron-nib', 'ember-vial'];
  // A plausible mid-run deck.
  for (const id of ['crosshatch', 'venom-quill', 'wildfire-verse', 'iron-calligraphy', 'inkwell-shield', 'cinder-lance']) {
    run.deck.push(makeCardInstance(id, id === 'crosshatch'));
  }
  run.visitedNodeIds = [run.map.floors[0][1].id, run.map.floors[1][1].id, run.map.floors[2][2].id];
  run.currentNodeId = run.map.floors[2][2].id;
  run.stats.floorsClimbed = 3;
  run.stats.enemiesSlain = 5;

  if (name === 'map') {
    run.screen = 'map';
    pushLog(run, 'Floor 3 cleared — the route forks toward an elite and a market.');
  } else if (name === 'reward') {
    run.reward = {
      gold: 68,
      cardChoices: ['atlas-unbound', 'toxic-margin', 'gilded-binding'].map((id) => makeCardInstance(id)),
      relic: 'thorn-margin',
    };
    run.screen = 'reward';
  } else if (name === 'battle') {
    const boss = spawnEnemy('the-unfinished', run.rng, 0);
    boss.hp = 88;
    boss.statuses = { poison: 5, burn: 4, vulnerable: 2, weak: 0, strength: 2 };
    boss.block = 12;
    boss.intent = { kind: 'attack', v: 10, hits: 2 };
    run.currentNodeId = run.map.floors[7][0].id;
    startCombat(run, 'boss', 7, [boss]);
    run.combat.turn = 6;
    run.combat.playerBlock = 11;
    run.combat.playerStatuses.strength = 3;
    run.combat.energy = 2;
    run.combat.floatTexts = [
      { target: boss.uid, text: '-18', kind: 'hurt', id: 'a' },
      { target: boss.uid, text: '♨-4', kind: 'burn', id: 'b' },
      { target: 'player', text: '🛡+11', kind: 'block', id: 'c' },
    ];
    run.combat.hand = ['cinder-lance', 'crosshatch', 'iron-calligraphy', 'inkwell-shield', 'wildfire-verse']
      .map((id) => makeCardInstance(id, id === 'crosshatch'));
    run.combat.drawPile = run.deck.slice(0, 8);
    run.combat.discardPile = run.deck.slice(8, 12);
    run.combat.exhaustPile = run.deck.slice(12, 13);
    run.screen = 'combat';
    pushLog(run, 'Cinder Lance strikes the burning page for 18!');
  } else {
    // cover: rich mid-combat against two creatures
    const serpent = spawnEnemy('comma-serpent', run.rng, 2);
    serpent.hp = 31;
    serpent.statuses.poison = 4;
    serpent.intent = { kind: 'attack', v: 11 };
    const imp = spawnEnemy('footnote-imp', run.rng, 2);
    imp.hp = 22;
    imp.statuses.burn = 3;
    imp.block = 6;
    imp.intent = { kind: 'burn', v: 3 };
    startCombat(run, 'battle', 2, [serpent, imp]);
    run.combat.turn = 3;
    run.combat.playerBlock = 8;
    run.combat.playerStatuses.strength = 2;
    run.combat.energy = 3;
    run.combat.floatTexts = [
      { target: serpent.uid, text: '☠-4', kind: 'poison', id: 'a' },
      { target: imp.uid, text: '-9', kind: 'hurt', id: 'b' },
    ];
    run.combat.hand = ['venom-quill', 'crosshatch', 'inkwell-shield', 'cinder-lance', 'margin-guard']
      .map((id) => makeCardInstance(id, id === 'crosshatch'));
    run.combat.drawPile = run.deck.slice(0, 9);
    run.combat.discardPile = run.deck.slice(9, 12);
    run.combat.exhaustPile = run.deck.slice(12, 13);
    run.screen = 'combat';
    pushLog(run, 'Venom Quill bites — the Comma Serpent is poisoned.');
  }
  render();
  requestAnimationFrame(() => { window.__shotReady = true; });
}

if (shot) setupShotScene(shot);
else render();
