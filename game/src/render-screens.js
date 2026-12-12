// Rendering: builds the whole screen as HTML from run state. The boot module
// owns events (data-action attributes); this module owns how everything looks,
// including hand-drawn inline-SVG silhouettes for each ink-born creature.


function esc(text) {
  return String(text).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
}

function statusBadges(statuses) {
  const parts = [];
  if (statuses.strength) parts.push(`<span class="st buff" title="Strength: attacks deal more">✦ ${statuses.strength}</span>`);
  if (statuses.poison) parts.push(`<span class="st poison" title="Poison: damage each turn">☠ ${statuses.poison}</span>`);
  if (statuses.burn) parts.push(`<span class="st burn" title="Burn: damage each turn">♨ ${statuses.burn}</span>`);
  if (statuses.vulnerable) parts.push(`<span class="st vuln" title="Vulnerable: +50% damage taken">◎ ${statuses.vulnerable}</span>`);
  if (statuses.weak) parts.push(`<span class="st weak" title="Weak: attacks deal 25% less">◌ ${statuses.weak}</span>`);
  return parts.length ? `<div class="status-row">${parts.join('')}</div>` : '<div class="status-row empty"></div>';
}

function hpBar(hp, maxHp, block) {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  return `<div class="hpbar"><div class="hpfill" style="width:${pct}%"></div>
    <span class="hptext">${Math.max(0, hp)} / ${maxHp}${block ? ` &nbsp;🛡 ${block}` : ''}</span></div>`;
}

// Distinct silhouette per creature kind, drawn as SVG paths in code.
function enemySvg(art, hue, uid) {
  const gid = `g${uid.replace(/[^a-z0-9]/gi, '')}`;
  const body = {
    blot: 'M100 18 C140 18 168 58 162 104 C157 142 184 160 160 182 C132 206 66 206 40 182 C16 160 44 140 38 102 C32 56 62 18 100 18 Z',
    moth: 'M100 70 C60 20 8 26 16 84 C22 128 66 124 92 104 L92 176 C92 192 108 192 108 176 L108 104 C134 124 178 128 184 84 C192 26 140 20 100 70 Z',
    serpent: 'M40 186 C40 140 150 150 150 108 C150 72 60 84 66 44 C70 18 104 8 128 22 L118 44 C100 34 84 44 88 62 C94 88 176 76 176 118 C176 166 66 158 66 190 Z',
    imp: 'M64 30 L84 66 C94 58 106 58 116 66 L136 30 L128 84 C146 104 140 150 118 172 L128 198 L100 182 L72 198 L82 172 C60 150 54 104 72 84 Z',
    golem: 'M52 58 L148 58 L162 120 L146 196 L112 196 L106 140 L94 140 L88 196 L54 196 L38 120 Z M66 58 L72 22 L128 22 L134 58 Z',
    wraith: 'M100 14 C138 14 158 52 152 96 L164 196 L132 168 L112 198 L94 166 L70 196 L56 162 L38 190 L48 96 C42 52 62 14 100 14 Z',
    warden: 'M100 10 L140 44 L140 110 L168 150 L132 196 L68 196 L32 150 L60 110 L60 44 Z M100 44 L122 70 L100 118 L78 70 Z',
    boss: 'M100 6 C126 30 168 34 186 74 L152 84 C172 112 168 156 140 184 L118 156 C106 168 94 168 82 156 L60 184 C32 156 28 112 48 84 L14 74 C32 34 74 30 100 6 Z',
  }[art] ?? 'M100 20 C150 20 170 80 160 140 C150 190 50 190 40 140 C30 80 50 20 100 20 Z';
  return `<svg class="enemy-art" viewBox="0 0 200 210" aria-hidden="true">
    <defs><radialGradient id="${gid}" cx="42%" cy="30%">
      <stop offset="0%" stop-color="hsl(${hue} 72% 62%)"/>
      <stop offset="55%" stop-color="hsl(${hue} 62% 36%)"/>
      <stop offset="100%" stop-color="hsl(${hue} 70% 16%)"/>
    </radialGradient></defs>
    <ellipse cx="100" cy="198" rx="66" ry="10" fill="rgba(0,0,0,.45)"/>
    <path d="${body}" fill="url(#${gid})" stroke="hsl(${hue} 85% 78%)" stroke-width="2.5"/>
    <circle cx="82" cy="86" r="8" fill="#fff7d6"/><circle cx="118" cy="86" r="8" fill="#fff7d6"/>
    <circle cx="82" cy="88" r="3.6" fill="#1a1030"/><circle cx="118" cy="88" r="3.6" fill="#1a1030"/>
    <path d="M78 122 Q100 136 122 122" stroke="#ffe9a8" stroke-width="4" fill="none" stroke-linecap="round"/>
  </svg>`;
}

function cardHtml(instance, opts = {}) {
  const def = resolveCard(instance);
  const classes = ['card', `rarity-${def.rarity}`, `type-${def.type.toLowerCase()}`];
  if (opts.selected) classes.push('selected');
  if (opts.unplayable) classes.push('unplayable');
  if (opts.small) classes.push('small');
  const rot = opts.rotation ?? 0;
  const lift = opts.lift ?? 0;
  return `<button class="${classes.join(' ')}" style="--rot:${rot}deg;--lift:${lift}px"
      data-action="${opts.action ?? 'card'}" data-uid="${instance.uid}" ${opts.extra ?? ''}>
    <span class="card-cost">${def.cost}</span>
    <span class="card-name">${esc(def.name)}</span>
    <span class="card-art">${def.art}</span>
    <span class="card-type">${def.type} · ${def.rarity}</span>
    <span class="card-text">${esc(def.text)}</span>
    ${opts.keyHint ? `<span class="card-key">${opts.keyHint}</span>` : ''}
    ${opts.price != null ? `<span class="card-price">⚖ ${opts.price} gold</span>` : ''}
  </button>`;
}

function topBar(run) {
  const relics = run.relics.length
    ? run.relics.map((id) => `<span class="relic" title="${esc(RELICS_BY_ID[id].name)}: ${esc(RELICS_BY_ID[id].text)}">${RELICS_BY_ID[id].icon} ${esc(RELICS_BY_ID[id].name)}</span>`).join('')
    : '<span class="relic none">no relics yet</span>';
  return `<header class="topbar">
    <div class="brand">✒ The Inkbound Atlas</div>
    <div class="top-hp">${hpBar(run.hp, run.maxHp, run.combat?.playerBlock ?? 0)}</div>
    <div class="top-stat">⚖ <b>${run.gold}</b> gold</div>
    <div class="top-stat">▤ Deck <b>${run.deck.length}</b></div>
    <div class="top-stat">Seed <b>${run.seed}</b></div>
    <div class="relic-bar">${relics}</div>
  </header>`;
}

function floatTextsFor(combat, target) {
  return combat.floatTexts.filter((f) => f.target === target).slice(-3)
    .map((f, i) => `<span class="float-text ${f.kind}" style="animation-delay:${i * 0.12}s;left:calc(50% + ${(i - 1) * 58}px);top:${22 + i * 9}%">${esc(f.text)}</span>`).join('');
}

function renderCombat(run, ui) {
  const c = run.combat;
  const enemies = c.enemies.map((e) => {
    const dead = e.hp <= 0;
    const targetable = ui.selectedUid != null && !dead;
    return `<div class="enemy ${dead ? 'dead' : ''} ${targetable ? 'targetable' : ''} ${e.tier}"
        data-action="enemy" data-uid="${e.uid}">
      ${dead ? '<div class="intent gone">dissolved</div>'
        : `<div class="intent ${intentIsAttack(e.intent) ? 'attack' : 'other'}" title="This enemy's next move">${intentLabel(e.intent)}</div>`}
      ${enemySvg(e.art, e.hue, e.uid)}
      <div class="enemy-name">${esc(e.name)}${e.phaseTwo ? ' · ENRAGED' : ''}</div>
      ${hpBar(e.hp, e.maxHp, e.block)}
      ${statusBadges(e.statuses)}
      <div class="float-layer">${floatTextsFor(c, e.uid)}</div>
    </div>`;
  }).join('');
  const mid = (c.hand.length - 1) / 2;
  const hand = c.hand.map((instance, i) => {
    const def = resolveCard(instance);
    return cardHtml(instance, {
      selected: ui.selectedUid === instance.uid,
      unplayable: def.cost > c.energy,
      rotation: (i - mid) * 4,
      lift: Math.abs(i - mid) * 7,
      keyHint: i < 9 ? String(i + 1) : '',
    });
  }).join('');
  const energyPips = Array.from({ length: Math.max(c.maxEnergy, c.energy) }, (_, i) =>
    `<span class="pip ${i < c.energy ? 'full' : ''}"></span>`).join('');
  return `<section class="arena">
      <div class="player-panel">
        <div class="player-avatar">🧭</div>
        <div class="player-name">The Mapmaker</div>
        ${hpBar(run.hp, run.maxHp, c.playerBlock)}
        ${statusBadges(c.playerStatuses)}
        <div class="float-layer">${floatTextsFor(c, 'player')}</div>
        <div class="turn-label">Turn ${c.turn} · Floor ${(run.map.byId[run.currentNodeId]?.floor ?? 0) + 1}</div>
      </div>
      <div class="enemy-row">${enemies}</div>
    </section>
    <div class="combat-bottom">
      <div class="pile draw-pile" title="Draw pile">▤<b>${c.drawPile.length}</b><small>draw</small></div>
      <div class="energy-orb" title="Energy"><div class="energy-num">${c.energy}<span>/${c.maxEnergy}</span></div>
        <div class="pips">${energyPips}</div><small>ENERGY</small></div>
      <div class="hand">${hand || '<div class="empty-hand">hand empty — end the turn</div>'}</div>
      <div class="pile-stack">
        <div class="pile" title="Discard pile">♻<b>${c.discardPile.length}</b><small>discard</small></div>
        <div class="pile" title="Exhaust pile">✕<b>${c.exhaustPile.length}</b><small>exhaust</small></div>
      </div>
      <button class="end-turn" data-action="end-turn">End Turn ⏎<small>E / Space</small></button>
    </div>
    <div class="log-line">${ui.selectedUid ? 'Choose a glowing enemy target — Esc cancels.' : esc(run.log[run.log.length - 1] ?? '')}</div>`;
}

function renderMap(run) {
  const reachable = new Set(reachableNodeIds(run.map, run.currentNodeId));
  const y = (floor) => 93 - (floor / (FLOOR_COUNT - 1)) * 87;
  let edges = '';
  for (const node of run.map.nodes) {
    for (const nextId of node.next) {
      const t = run.map.byId[nextId];
      const walked = run.visitedNodeIds.includes(node.id) && run.visitedNodeIds.includes(t.id);
      const open = node.id === run.currentNodeId || (!run.currentNodeId && node.floor === 0);
      edges += `<line x1="${node.x * 100}" y1="${y(node.floor)}" x2="${t.x * 100}" y2="${y(t.floor)}"
        class="edge ${walked ? 'walked' : open && reachable.has(t.id) ? 'open' : ''}"/>`;
    }
  }
  const nodes = run.map.nodes.map((node) => {
    const meta = NODE_META[node.type];
    const state = node.id === run.currentNodeId ? 'current'
      : run.visitedNodeIds.includes(node.id) ? 'visited'
      : reachable.has(node.id) ? 'reachable' : 'locked';
    return `<button class="map-node ${node.type} ${state}" style="left:${node.x * 100}%;top:${y(node.floor)}%"
      data-action="node" data-uid="${node.id}" ${state !== 'reachable' ? 'disabled' : ''}
      title="${meta.label} — floor ${node.floor + 1}">
      <span class="node-icon">${meta.icon}</span><span class="node-label">${meta.label}</span>
    </button>`;
  }).join('');
  return `<section class="panel map-panel">
    <h2>Chart your route <small>— glowing stops are reachable; the ♛ Boss crowns floor ${FLOOR_COUNT}</small></h2>
    <div class="map-board">
      <svg class="map-edges" viewBox="0 0 100 100" preserveAspectRatio="none">${edges}</svg>
      ${nodes}
    </div>
    <div class="log-line">${esc(run.log[run.log.length - 1] ?? '')}</div>
  </section>`;
}

function renderReward(run) {
  const r = run.reward;
  const cards = r.cardChoices.map((instance) => cardHtml(instance, { action: 'reward-card' })).join('');
  return `<section class="panel center-panel">
    <h2>✦ Victory — the page settles</h2>
    <p class="big-line">You found <b class="gold">⚖ ${r.gold} gold</b>${r.relic ? ` and a relic: <b>${RELICS_BY_ID[r.relic].icon} ${esc(RELICS_BY_ID[r.relic].name)}</b> — ${esc(RELICS_BY_ID[r.relic].text)}` : ''}.</p>
    <p>Add one card to your deck, or skip:</p>
    <div class="choice-row">${cards}</div>
    <button class="primary" data-action="reward-skip">Skip card → back to the map</button>
  </section>`;
}

function renderShop(run) {
  const s = run.shop;
  const cards = s.stock.map((item) => item.sold
    ? '<div class="sold-slot">sold</div>'
    : cardHtml(item.instance, { action: 'shop-card', price: item.price, small: true })).join('');
  return `<section class="panel center-panel">
    <h2>⚖ The Margin Market <small>— you carry ⚖ ${run.gold} gold</small></h2>
    <div class="choice-row">${cards}
      ${s.relic && !s.relicSold ? `<button class="relic-offer" data-action="shop-relic">
        <span class="relic-big">${RELICS_BY_ID[s.relic].icon}</span>
        <b>${esc(RELICS_BY_ID[s.relic].name)}</b><span>${esc(RELICS_BY_ID[s.relic].text)}</span>
        <span class="card-price">⚖ ${s.relicPrice} gold</span></button>` : '<div class="sold-slot">relic sold</div>'}
    </div>
    <div class="button-row">
      <button class="primary" data-action="shop-remove" ${s.removed || run.gold < 75 ? 'disabled' : ''}>
        ✂ Remove a card from your deck (75 gold)${s.removed ? ' — done' : ''}</button>
      <button class="primary" data-action="leave">Leave shop → map</button>
    </div>
    ${s.removing ? `<p>Choose a card to remove forever:</p><div class="deck-grid">${
      run.deck.map((i) => cardHtml(i, { action: 'shop-remove-card', small: true })).join('')}</div>` : ''}
  </section>`;
}

function renderRest(run) {
  const heal = Math.floor(run.maxHp * 0.3);
  return `<section class="panel center-panel">
    <h2>☾ A quiet fold in the atlas</h2>
    <p class="big-line">Rest, or sharpen a page of your deck. (HP ${run.hp}/${run.maxHp})</p>
    <div class="button-row">
      <button class="primary big" data-action="rest-heal">✚ Rest — heal ${heal} HP (30%)</button>
      <button class="primary big" data-action="rest-upgrade">✒ Upgrade a card</button>
    </div>
    ${run.restUpgrading ? `<p>Choose a card to upgrade (it gains a + and stronger numbers):</p>
      <div class="deck-grid">${run.deck.filter((i) => !i.upgraded)
        .map((i) => cardHtml(i, { action: 'rest-upgrade-card', small: true })).join('') || '<p>Every card is already upgraded.</p>'}</div>` : ''}
  </section>`;
}

function renderTreasure(run) {
  const relic = RELICS_BY_ID[run.pendingRelic];
  return `<section class="panel center-panel">
    <h2>✦ A gilded cache between pages</h2>
    <div class="treasure-relic"><span class="relic-big">${relic.icon}</span>
      <b>${esc(relic.name)}</b><span>${esc(relic.text)}</span></div>
    <button class="primary big" data-action="treasure-take">Take the relic → map</button>
  </section>`;
}

function renderEvent(run) {
  const ev = run.event;
  return `<section class="panel center-panel">
    <h2>? ${esc(ev.title)}</h2>
    <p class="event-text">${esc(ev.text)}</p>
    <div class="button-column">
      ${ev.choices.map((choice, i) => `<button class="primary big" data-action="event-choice" data-uid="${i}">${esc(choice.label)}</button>`).join('')}
    </div>
  </section>`;
}

function renderTitle(run) {
  return `<section class="title-screen">
    <div class="title-kicker">a roguelike deckbuilder</div>
    <h1>The Inkbound<br/>Atlas</h1>
    <p class="title-sub">You are the Mapmaker. Your living atlas has begun to fight back —
      chart a route through ${FLOOR_COUNT} floors of ink-born creatures, build a deck of
      pen-strokes and poisons, and redraw the final page.</p>
    <div class="title-rules">
      <span>⚡ 3 energy a turn</span><span>🃏 hand of 5</span><span>⚔ intents are telegraphed</span>
      <span>☠ elites guard relics</span><span>♛ one Boss</span>
    </div>
    <button class="primary huge" data-action="start">Open the atlas — seed ${run.seed}</button>
    <p class="controls-hint">Mouse: click a card, then a glowing enemy · Keys 1–9 play cards · E / Space ends turn · Esc cancels · R restarts</p>
  </section>`;
}

function renderEnd(run, won) {
  const s = run.stats;
  return `<section class="panel center-panel end-panel">
    <h2>${won ? '♛ The atlas is redrawn — YOU WIN' : '☠ The ink claims another mapmaker'}</h2>
    <p class="big-line">${won
      ? 'The Unfinished page settles into a coastline. Your route becomes legend.'
      : 'Your route fades, but the atlas remembers the attempt.'}</p>
    <div class="stat-grid">
      <div><b>${s.floorsClimbed}</b><span>floors climbed</span></div>
      <div><b>${s.enemiesSlain}</b><span>enemies slain</span></div>
      <div><b>${run.deck.length}</b><span>cards in deck</span></div>
      <div><b>${run.relics.length}</b><span>relics held</span></div>
      <div><b>${s.cardsPlayed}</b><span>cards played</span></div>
      <div><b>${run.hp}/${run.maxHp}</b><span>final HP</span></div>
    </div>
    <button class="primary huge" data-action="restart">↻ New run (seed ${run.seed + 1}) — R</button>
  </section>`;
}

function renderApp(run, ui = {}) {
  let body = '';
  switch (run.screen) {
    case 'title': body = renderTitle(run); break;
    case 'map': body = renderMap(run); break;
    case 'combat': body = renderCombat(run, ui); break;
    case 'reward': body = renderReward(run); break;
    case 'shop': body = renderShop(run); break;
    case 'rest': body = renderRest(run); break;
    case 'treasure': body = renderTreasure(run); break;
    case 'event': body = renderEvent(run); break;
    case 'win': body = renderEnd(run, true); break;
    case 'dead': body = renderEnd(run, false); break;
    default: body = renderMap(run);
  }
  return `${run.screen === 'title' ? '' : topBar(run)}<main class="stage screen-${run.screen}">${body}</main>`;
}

