// Whole-run state: the mapmaker, their deck, gold, relics and route. Combat
// state lives in combat-rules.js; this module owns everything between fights.


const RELIC_LIBRARY = [
  { id: 'brass-compass', icon: '✧', name: 'Brass Compass', text: 'Draw 1 extra card on the first turn of each combat.' },
  { id: 'iron-nib', icon: '✒', name: 'Iron Nib', text: 'Start each combat with 1 Strength.' },
  { id: 'wax-seal', icon: '⬤', name: 'Wax Seal', text: 'Heal 6 HP after each combat victory.' },
  { id: 'gilded-bookmark', icon: '❧', name: 'Gilded Bookmark', text: 'Shop prices are 25% lower.' },
  { id: 'thorn-margin', icon: '♆', name: 'Thorn Margin', text: 'Attackers take 3 damage when they hit you.' },
  { id: 'ember-vial', icon: '♨', name: 'Ember Vial', text: 'Apply 4 Burn to a random enemy at combat start.' },
  { id: 'sturdy-binding', icon: '▦', name: 'Sturdy Binding', text: '+10 Max HP (healed immediately).' },
  { id: 'lucky-quill', icon: '🪶', name: 'Lucky Quill', text: 'Gain 1 extra Energy on the first turn of each combat.' },
];
const RELICS_BY_ID = Object.fromEntries(RELIC_LIBRARY.map((r) => [r.id, r]));

function createRun(seed) {
  const rng = createRng(seed);
  return {
    seed: Number(seed) || 1,
    rng,
    screen: 'title', // title | map | combat | reward | shop | rest | treasure | event | win | dead
    hp: 72,
    maxHp: 72,
    gold: 99,
    deck: starterDeck(),
    relics: [],
    map: generateMap(rng),
    currentNodeId: null,
    visitedNodeIds: [],
    combat: null,
    reward: null,
    shop: null,
    event: null,
    pendingRelic: null,
    log: ['The atlas opens itself to page one…'],
    stats: { floorsClimbed: 0, enemiesSlain: 0, cardsPlayed: 0, goldEarned: 0 },
  };
}

function hasRelic(run, relicId) {
  return run.relics.includes(relicId);
}

function grantRelic(run, relicId) {
  if (hasRelic(run, relicId)) { run.gold += 40; return 'duplicate'; }
  run.relics.push(relicId);
  if (relicId === 'sturdy-binding') { run.maxHp += 10; run.hp = Math.min(run.maxHp, run.hp + 10); }
  return 'granted';
}

function healPlayer(run, amount) {
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + amount);
  return run.hp - before;
}

function pushLog(run, line) {
  run.log.push(line);
  if (run.log.length > 40) run.log.splice(0, run.log.length - 40);
}
