// Combat rules: turns, energy, piles, statuses and enemy intents. Pure logic
// over plain objects (no DOM), so tools/verify-game.mjs can drive full fights
// headlessly. Every visible change also appends a floatText for the renderer.


function blankStatuses() {
  return { poison: 0, burn: 0, vulnerable: 0, weak: 0, strength: 0 };
}

function spawnEnemy(templateId, rng, floorScale = 0) {
  const t = ENEMIES_BY_ID[templateId];
  const hp = t.hp + floorScale * 3 + nextInt(rng, -3, 3);
  const enemy = {
    uid: `${templateId}-${nextInt(rng, 1000, 9999)}`,
    templateId, name: t.name, art: t.art, hue: t.hue, tier: t.tier, flavor: t.flavor,
    hp, maxHp: hp, block: 0, statuses: blankStatuses(),
    pattern: t.pattern, patternIndex: nextInt(rng, 0, t.pattern.length - 1),
    intent: null, phaseTwo: false,
  };
  advanceIntent(enemy);
  return enemy;
}

function advanceIntent(enemy) {
  const pattern = enemy.phaseTwo ? BOSS_PHASE_TWO : enemy.pattern;
  enemy.intent = { ...pattern[enemy.patternIndex % pattern.length] };
  enemy.patternIndex += 1;
}

// Which enemies show up for a node type on a given floor.
function encounterForNode(run, nodeType, floor) {
  const rng = run.rng;
  if (nodeType === 'boss') return [spawnEnemy('the-unfinished', rng, 0)];
  if (nodeType === 'elite') {
    const elite = pickOne(rng, ['erasure-wraith', 'gilded-warden']);
    return [spawnEnemy(elite, rng, floor)];
  }
  const pool = floor <= 1
    ? ['ink-blot', 'margin-moth', 'footnote-imp']
    : ['ink-blot', 'margin-moth', 'comma-serpent', 'footnote-imp', 'vellum-golem'];
  const count = floor === 0 ? 1 : pickOne(rng, [1, 2, 2, 3]);
  const enemies = [];
  for (let i = 0; i < count; i++) enemies.push(spawnEnemy(pickOne(rng, pool), rng, floor));
  return enemies;
}

function startCombat(run, nodeType, floor, presetEnemies = null) {
  const combat = {
    nodeType, floor, turn: 0,
    energy: 0, maxEnergy: 3,
    drawPile: shuffled(run.rng, run.deck),
    hand: [], discardPile: [], exhaustPile: [],
    enemies: presetEnemies ?? encounterForNode(run, nodeType, floor),
    playerBlock: 0, playerStatuses: blankStatuses(),
    drawPower: 0, over: false, won: false,
    floatTexts: [], lastPlayedUid: null,
  };
  run.combat = combat;
  if (hasRelic(run, 'iron-nib')) combat.playerStatuses.strength += 1;
  if (hasRelic(run, 'ember-vial') && combat.enemies.length) {
    pickOne(run.rng, combat.enemies).statuses.burn += 4;
  }
  pushLog(run, combat.enemies.map((e) => e.name).join(' & ') + ' crawls from the margins!');
  beginPlayerTurn(run);
  return combat;
}

function drawCards(run, count) {
  const c = run.combat;
  for (let i = 0; i < count; i++) {
    if (!c.drawPile.length) {
      if (!c.discardPile.length) return;
      c.drawPile = shuffled(run.rng, c.discardPile);
      c.discardPile = [];
      pushLog(run, 'Discard pile shuffled back into the atlas.');
    }
    if (c.hand.length >= 10) { c.discardPile.push(c.drawPile.pop()); continue; }
    c.hand.push(c.drawPile.pop());
  }
}

function floatText(combat, target, text, kind) {
  combat.floatTexts.push({ target, text, kind, id: Math.random().toString(36).slice(2) });
}

// Card attack value after Strength and Weak (-25%).
function playerAttackValue(run, base) {
  let v = base + run.combat.playerStatuses.strength;
  if (run.combat.playerStatuses.weak > 0) v = Math.floor(v * 0.75);
  return Math.max(0, v);
}

function livingEnemies(combat) {
  return combat.enemies.filter((e) => e.hp > 0);
}

// Damage through block; vulnerable adds 50%. Returns HP actually lost.
function dealDamageToEnemy(run, enemy, rawAmount, sourceLabel = '') {
  const c = run.combat;
  let amount = rawAmount;
  if (enemy.statuses.vulnerable > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const lost = Math.max(0, amount - blocked);
  enemy.hp -= lost;
  floatText(c, enemy.uid, lost > 0 ? `-${lost}` : 'Blocked', lost > 0 ? 'hurt' : 'block');
  if (enemy.hp <= 0 && !enemy.countedDead) {
    enemy.countedDead = true;
    run.stats.enemiesSlain += 1;
    pushLog(run, `${enemy.name} dissolves back into ink.`);
  }
  if (enemy.templateId === 'the-unfinished' && !enemy.phaseTwo && enemy.hp > 0 && enemy.hp <= enemy.maxHp / 2) {
    enemy.phaseTwo = true;
    enemy.patternIndex = 0;
    enemy.statuses.strength += 2;
    advanceIntent(enemy);
    pushLog(run, 'The Unfinished tears its own page — it fights in fury now!');
    floatText(c, enemy.uid, 'ENRAGED!', 'buff');
  }
  checkCombatEnd(run);
  return lost;
}

function dealDamageToPlayer(run, rawAmount, attacker = null) {
  const c = run.combat;
  let amount = rawAmount;
  if (c.playerStatuses.vulnerable > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(c.playerBlock, amount);
  c.playerBlock -= blocked;
  const lost = Math.max(0, amount - blocked);
  run.hp -= lost;
  floatText(c, 'player', lost > 0 ? `-${lost}` : 'Blocked', lost > 0 ? 'hurt' : 'block');
  if (attacker && lost > 0 && hasRelic(run, 'thorn-margin') && attacker.hp > 0) {
    dealDamageToEnemy(run, attacker, 3, 'Thorn Margin');
  }
  if (run.hp <= 0) { run.hp = 0; c.over = true; c.won = false; }
  return lost;
}

function checkCombatEnd(run) {
  const c = run.combat;
  if (!c.over && livingEnemies(c).length === 0) {
    c.over = true;
    c.won = true;
    if (hasRelic(run, 'wax-seal')) {
      const healed = healPlayer(run, 6);
      if (healed) pushLog(run, `Wax Seal mends ${healed} HP.`);
    }
  }
}

// Poison and Burn tick at the start of the afflicted side's turn, ignoring block.
function tickDamageOverTime(run, holder, isPlayer, enemyRef = null) {
  const s = holder.statuses;
  if (s.poison > 0) {
    if (isPlayer) { run.hp = Math.max(0, run.hp - s.poison); floatText(run.combat, 'player', `☠-${s.poison}`, 'poison'); }
    else { enemyRef.hp -= s.poison; floatText(run.combat, enemyRef.uid, `☠-${s.poison}`, 'poison'); }
    pushLog(run, `${isPlayer ? 'You suffer' : enemyRef.name + ' suffers'} ${s.poison} Poison.`);
    s.poison -= 1;
  }
  if (s.burn > 0) {
    if (isPlayer) { run.hp = Math.max(0, run.hp - s.burn); floatText(run.combat, 'player', `♨-${s.burn}`, 'burn'); }
    else { enemyRef.hp -= s.burn; floatText(run.combat, enemyRef.uid, `♨-${s.burn}`, 'burn'); }
    pushLog(run, `${isPlayer ? 'You burn' : enemyRef.name + ' burns'} for ${s.burn}.`);
    s.burn -= 1;
  }
  if (!isPlayer && enemyRef.hp <= 0 && !enemyRef.countedDead) {
    enemyRef.countedDead = true;
    run.stats.enemiesSlain += 1;
    pushLog(run, `${enemyRef.name} dissolves back into ink.`);
  }
  if (isPlayer && run.hp <= 0) { run.combat.over = true; run.combat.won = false; }
  checkCombatEnd(run);
}

function beginPlayerTurn(run) {
  const c = run.combat;
  c.turn += 1;
  c.playerBlock = 0;
  c.energy = c.maxEnergy + (c.turn === 1 && hasRelic(run, 'lucky-quill') ? 1 : 0);
  tickDamageOverTime(run, { statuses: c.playerStatuses }, true);
  if (c.over) return;
  const drawCount = 5 + c.drawPower + (c.turn === 1 && hasRelic(run, 'brass-compass') ? 1 : 0);
  drawCards(run, drawCount);
}

function canPlayCard(run, instance) {
  const c = run.combat;
  return !c.over && resolveCard(instance).cost <= c.energy;
}

// Play a hand card. targetUid required for single-enemy cards.
function playCard(run, instanceUid, targetUid = null) {
  const c = run.combat;
  const index = c.hand.findIndex((h) => h.uid === instanceUid);
  if (index < 0 || c.over) return false;
  const instance = c.hand[index];
  const def = resolveCard(instance);
  if (def.cost > c.energy) return false;
  const target = targetUid ? c.enemies.find((e) => e.uid === targetUid && e.hp > 0) : null;
  if (def.target === 'enemy' && !target) return false;

  c.energy -= def.cost;
  c.hand.splice(index, 1);
  c.lastPlayedUid = instanceUid;
  run.stats.cardsPlayed += 1;
  pushLog(run, `You play ${def.name}.`);

  let exhaustSelf = false;
  for (const op of def.ops) {
    if (c.over && op.k !== 'heal') break;
    switch (op.k) {
      case 'dmg': {
        const hits = op.hits ?? 1;
        for (let h = 0; h < hits && target.hp > 0; h++) {
          dealDamageToEnemy(run, target, playerAttackValue(run, op.v));
        }
        break;
      }
      case 'dmgIfBurning':
        if (target.hp > 0 && target.statuses.burn > 0) {
          dealDamageToEnemy(run, target, playerAttackValue(run, op.v));
        }
        break;
      case 'dmgAll':
        for (const e of livingEnemies(c)) dealDamageToEnemy(run, e, playerAttackValue(run, op.v));
        break;
      case 'block': c.playerBlock += op.v; floatText(c, 'player', `🛡+${op.v}`, 'block'); break;
      case 'draw': drawCards(run, op.v); break;
      case 'energy': c.energy += op.v; floatText(c, 'player', `⚡+${op.v}`, 'buff'); break;
      case 'poison': target.statuses.poison += op.v; floatText(c, target.uid, `☠+${op.v}`, 'poison'); break;
      case 'burn': target.statuses.burn += op.v; floatText(c, target.uid, `♨+${op.v}`, 'burn'); break;
      case 'vuln': target.statuses.vulnerable += op.v; floatText(c, target.uid, `◎+${op.v}`, 'debuff'); break;
      case 'weak': target.statuses.weak += op.v; floatText(c, target.uid, `◌+${op.v}`, 'debuff'); break;
      case 'poisonAll': for (const e of livingEnemies(c)) { e.statuses.poison += op.v; floatText(c, e.uid, `☠+${op.v}`, 'poison'); } break;
      case 'burnAll': for (const e of livingEnemies(c)) { e.statuses.burn += op.v; floatText(c, e.uid, `♨+${op.v}`, 'burn'); } break;
      case 'strength': c.playerStatuses.strength += op.v; floatText(c, 'player', `✦+${op.v} Str`, 'buff'); break;
      case 'heal': { const h = healPlayer(run, op.v); floatText(c, 'player', `✚+${h}`, 'heal'); break; }
      case 'drawPower': c.drawPower += op.v; break;
      case 'exhaustRandom':
        if (c.hand.length) {
          const victim = pickOne(run.rng, c.hand);
          c.hand = c.hand.filter((h) => h.uid !== victim.uid);
          c.exhaustPile.push(victim);
          pushLog(run, `${resolveCard(victim).name} is consumed by the Ash Ledger.`);
        }
        break;
      case 'exhaustSelf': exhaustSelf = true; break;
      default: break;
    }
  }
  if (exhaustSelf) c.exhaustPile.push(instance);
  else c.discardPile.push(instance);
  checkCombatEnd(run);
  return true;
}

function enemyAct(run, enemy) {
  const c = run.combat;
  const intent = enemy.intent;
  const s = enemy.statuses;
  switch (intent.kind) {
    case 'attack': {
      const hits = intent.hits ?? 1;
      for (let h = 0; h < hits; h++) {
        let dmg = intent.v + s.strength;
        if (s.weak > 0) dmg = Math.floor(dmg * 0.75);
        pushLog(run, `${enemy.name} strikes for ${dmg}.`);
        dealDamageToPlayer(run, dmg, enemy);
        if (run.hp <= 0) return;
      }
      break;
    }
    case 'defend': enemy.block += intent.v; floatText(c, enemy.uid, `🛡+${intent.v}`, 'block'); pushLog(run, `${enemy.name} fortifies.`); break;
    case 'buff': s.strength += intent.v; floatText(c, enemy.uid, `✦+${intent.v} Str`, 'buff'); pushLog(run, `${enemy.name} grows bolder.`); break;
    case 'poison': c.playerStatuses.poison += intent.v; floatText(c, 'player', `☠+${intent.v}`, 'poison'); pushLog(run, `${enemy.name} poisons you.`); break;
    case 'burn': c.playerStatuses.burn += intent.v; floatText(c, 'player', `♨+${intent.v}`, 'burn'); pushLog(run, `${enemy.name} sets your pages alight.`); break;
    case 'weak': c.playerStatuses.weak += intent.v; pushLog(run, `${enemy.name} fades your ink (Weak).`); break;
    case 'vulnerable': c.playerStatuses.vulnerable += intent.v; pushLog(run, `${enemy.name} exposes a margin (Vulnerable).`); break;
    default: break;
  }
}

function endPlayerTurn(run) {
  const c = run.combat;
  if (c.over) return;
  c.discardPile.push(...c.hand);
  c.hand = [];
  // Enemy phase: their block refreshes, DoTs tick, then each acts on its intent.
  for (const enemy of livingEnemies(c)) {
    enemy.block = 0;
    tickDamageOverTime(run, enemy, false, enemy);
    if (c.over || run.hp <= 0) return;
    if (enemy.hp <= 0) continue;
    enemyAct(run, enemy);
    if (enemy.statuses.vulnerable > 0) enemy.statuses.vulnerable -= 1;
    if (enemy.statuses.weak > 0) enemy.statuses.weak -= 1;
    advanceIntent(enemy);
    if (run.hp <= 0) { c.over = true; c.won = false; return; }
  }
  checkCombatEnd(run);
  if (c.over) return;
  if (c.playerStatuses.vulnerable > 0) c.playerStatuses.vulnerable -= 1;
  if (c.playerStatuses.weak > 0) c.playerStatuses.weak -= 1;
  beginPlayerTurn(run);
}
