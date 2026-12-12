// Card definitions for The Inkbound Atlas. A card is pure data: a list of ops
// that combat-rules.js interprets. `up` holds the upgraded cost/ops/text used
// after a rest-site upgrade. target: 'enemy' | 'self' | 'all'.

function card(id, name, cost, type, rarity, target, text, ops, up, art) {
  return { id, name, cost, type, rarity, target, text, ops, up, art };
}

const CARD_LIBRARY = [
  // ---- Starter deck cards ----
  card('pen-stroke', 'Pen Stroke', 1, 'Attack', 'starter', 'enemy',
    'Deal 6 damage.', [{ k: 'dmg', v: 6 }],
    { text: 'Deal 9 damage.', ops: [{ k: 'dmg', v: 9 }] }, '✒'),
  card('margin-guard', 'Margin Guard', 1, 'Skill', 'starter', 'self',
    'Gain 5 Block.', [{ k: 'block', v: 5 }],
    { text: 'Gain 8 Block.', ops: [{ k: 'block', v: 8 }] }, '▤'),
  card('blot-spark', 'Blot Spark', 0, 'Attack', 'starter', 'enemy',
    'Deal 3 damage. Apply 2 Burn.', [{ k: 'dmg', v: 3 }, { k: 'burn', v: 2 }],
    { text: 'Deal 4 damage. Apply 4 Burn.', ops: [{ k: 'dmg', v: 4 }, { k: 'burn', v: 4 }] }, '✦'),

  // ---- Reward pool (20 distinct cards) ----
  card('crosshatch', 'Crosshatch', 1, 'Attack', 'common', 'enemy',
    'Deal 4 damage twice.', [{ k: 'dmg', v: 4, hits: 2 }],
    { text: 'Deal 5 damage twice.', ops: [{ k: 'dmg', v: 5, hits: 2 }] }, '╬'),
  card('inkwell-shield', 'Inkwell Shield', 1, 'Skill', 'common', 'self',
    'Gain 7 Block. Draw 1 card.', [{ k: 'block', v: 7 }, { k: 'draw', v: 1 }],
    { text: 'Gain 10 Block. Draw 1 card.', ops: [{ k: 'block', v: 10 }, { k: 'draw', v: 1 }] }, '⬟'),
  card('venom-quill', 'Venom Quill', 1, 'Attack', 'common', 'enemy',
    'Deal 4 damage. Apply 4 Poison.', [{ k: 'dmg', v: 4 }, { k: 'poison', v: 4 }],
    { text: 'Deal 6 damage. Apply 6 Poison.', ops: [{ k: 'dmg', v: 6 }, { k: 'poison', v: 6 }] }, '☠'),
  card('ember-script', 'Ember Script', 1, 'Skill', 'common', 'enemy',
    'Apply 6 Burn.', [{ k: 'burn', v: 6 }],
    { text: 'Apply 9 Burn.', ops: [{ k: 'burn', v: 9 }] }, '♨'),
  card('surveyors-eye', "Surveyor's Eye", 0, 'Skill', 'common', 'enemy',
    'Apply 2 Vulnerable. Draw 1 card.', [{ k: 'vuln', v: 2 }, { k: 'draw', v: 1 }],
    { text: 'Apply 3 Vulnerable. Draw 1 card.', ops: [{ k: 'vuln', v: 3 }, { k: 'draw', v: 1 }] }, '◎'),
  card('faded-ink', 'Faded Ink', 1, 'Skill', 'common', 'enemy',
    'Apply 2 Weak. Gain 4 Block.', [{ k: 'weak', v: 2 }, { k: 'block', v: 4 }],
    { text: 'Apply 3 Weak. Gain 6 Block.', ops: [{ k: 'weak', v: 3 }, { k: 'block', v: 6 }] }, '◌'),
  card('heavy-nib', 'Heavy Nib', 2, 'Attack', 'common', 'enemy',
    'Deal 14 damage.', [{ k: 'dmg', v: 14 }],
    { text: 'Deal 19 damage.', ops: [{ k: 'dmg', v: 19 }] }, '▼'),
  card('folded-page', 'Folded Page', 1, 'Skill', 'common', 'self',
    'Gain 4 Block. Draw 2 cards.', [{ k: 'block', v: 4 }, { k: 'draw', v: 2 }],
    { text: 'Gain 6 Block. Draw 2 cards.', ops: [{ k: 'block', v: 6 }, { k: 'draw', v: 2 }] }, '▱'),
  card('wildfire-verse', 'Wildfire Verse', 2, 'Attack', 'uncommon', 'all',
    'Deal 8 damage to ALL enemies. Apply 3 Burn to all.',
    [{ k: 'dmgAll', v: 8 }, { k: 'burnAll', v: 3 }],
    { text: 'Deal 11 damage to ALL enemies. Apply 4 Burn to all.',
      ops: [{ k: 'dmgAll', v: 11 }, { k: 'burnAll', v: 4 }] }, '♜'),
  card('iron-calligraphy', 'Iron Calligraphy', 1, 'Power', 'uncommon', 'self',
    'Gain 2 Strength.', [{ k: 'strength', v: 2 }],
    { text: 'Gain 3 Strength.', ops: [{ k: 'strength', v: 3 }] }, '♞'),
  card('second-wind', 'Second Wind', 0, 'Skill', 'uncommon', 'self',
    'Gain 2 Energy. Exhaust.', [{ k: 'energy', v: 2 }, { k: 'exhaustSelf' }],
    { text: 'Gain 3 Energy. Exhaust.', ops: [{ k: 'energy', v: 3 }, { k: 'exhaustSelf' }] }, '↻'),
  card('ash-ledger', 'Ash Ledger', 1, 'Skill', 'uncommon', 'self',
    'Exhaust a random card in hand. Draw 2. Gain 6 Block.',
    [{ k: 'exhaustRandom' }, { k: 'draw', v: 2 }, { k: 'block', v: 6 }],
    { text: 'Exhaust a random card in hand. Draw 3. Gain 8 Block.',
      ops: [{ k: 'exhaustRandom' }, { k: 'draw', v: 3 }, { k: 'block', v: 8 }] }, '▦'),
  card('cinder-lance', 'Cinder Lance', 1, 'Attack', 'uncommon', 'enemy',
    'Deal 7 damage. If the enemy is Burning, deal 7 again.',
    [{ k: 'dmg', v: 7 }, { k: 'dmgIfBurning', v: 7 }],
    { text: 'Deal 9 damage. If the enemy is Burning, deal 9 again.',
      ops: [{ k: 'dmg', v: 9 }, { k: 'dmgIfBurning', v: 9 }] }, '➶'),
  card('toxic-margin', 'Toxic Margin', 2, 'Skill', 'uncommon', 'all',
    'Apply 5 Poison to ALL enemies.', [{ k: 'poisonAll', v: 5 }],
    { text: 'Apply 7 Poison to ALL enemies.', ops: [{ k: 'poisonAll', v: 7 }] }, '☣'),
  card('restoration-ink', 'Restoration Ink', 1, 'Skill', 'uncommon', 'self',
    'Heal 7 HP. Exhaust.', [{ k: 'heal', v: 7 }, { k: 'exhaustSelf' }],
    { text: 'Heal 11 HP. Exhaust.', ops: [{ k: 'heal', v: 11 }, { k: 'exhaustSelf' }] }, '✚'),
  card('rapid-sketches', 'Rapid Sketches', 1, 'Attack', 'uncommon', 'enemy',
    'Deal 3 damage 3 times.', [{ k: 'dmg', v: 3, hits: 3 }],
    { text: 'Deal 4 damage 3 times.', ops: [{ k: 'dmg', v: 4, hits: 3 }] }, '≋'),
  card('gilded-binding', 'Gilded Binding', 2, 'Skill', 'rare', 'self',
    'Gain 14 Block. Gain 1 Energy.', [{ k: 'block', v: 14 }, { k: 'energy', v: 1 }],
    { text: 'Gain 18 Block. Gain 1 Energy.', ops: [{ k: 'block', v: 18 }, { k: 'energy', v: 1 }] }, '⬣'),
  card('atlas-unbound', 'Atlas Unbound', 3, 'Attack', 'rare', 'all',
    'Deal 16 damage to ALL enemies.', [{ k: 'dmgAll', v: 16 }],
    { cost: 2, text: 'Deal 16 damage to ALL enemies.', ops: [{ k: 'dmgAll', v: 16 }] }, '✺'),
  card('cartographers-fury', "Cartographer's Fury", 2, 'Attack', 'rare', 'enemy',
    'Deal 10 damage. Gain 1 Strength. Draw 1 card.',
    [{ k: 'dmg', v: 10 }, { k: 'strength', v: 1 }, { k: 'draw', v: 1 }],
    { text: 'Deal 14 damage. Gain 1 Strength. Draw 1 card.',
      ops: [{ k: 'dmg', v: 14 }, { k: 'strength', v: 1 }, { k: 'draw', v: 1 }] }, '⚔'),
  card('living-legend', 'Living Legend', 1, 'Power', 'rare', 'self',
    'Gain 1 Strength. At the start of each turn, draw 1 extra card.',
    [{ k: 'strength', v: 1 }, { k: 'drawPower', v: 1 }],
    { cost: 0, text: 'Gain 1 Strength. At the start of each turn, draw 1 extra card.',
      ops: [{ k: 'strength', v: 1 }, { k: 'drawPower', v: 1 }] }, '❦'),
  card('paper-storm', 'Paper Storm', 1, 'Attack', 'uncommon', 'all',
    'Deal 5 damage to ALL enemies. Draw 1 card.',
    [{ k: 'dmgAll', v: 5 }, { k: 'draw', v: 1 }],
    { text: 'Deal 7 damage to ALL enemies. Draw 1 card.',
      ops: [{ k: 'dmgAll', v: 7 }, { k: 'draw', v: 1 }] }, '❋'),
  card('deep-well', 'Deep Well', 1, 'Skill', 'common', 'self',
    'Draw 3 cards. Exhaust.', [{ k: 'draw', v: 3 }, { k: 'exhaustSelf' }],
    { text: 'Draw 4 cards. Exhaust.', ops: [{ k: 'draw', v: 4 }, { k: 'exhaustSelf' }] }, '◍'),
];

const CARDS_BY_ID = Object.fromEntries(CARD_LIBRARY.map((c) => [c.id, c]));
const REWARD_POOL = CARD_LIBRARY.filter((c) => c.rarity !== 'starter');

// A deck entry: which card, whether upgraded, and a unique instance id.
let nextInstanceId = 1;
function makeCardInstance(cardId, upgraded = false) {
  return { uid: nextInstanceId++, cardId, upgraded };
}

function starterDeck() {
  const deck = [];
  for (let i = 0; i < 5; i++) deck.push(makeCardInstance('pen-stroke'));
  for (let i = 0; i < 4; i++) deck.push(makeCardInstance('margin-guard'));
  deck.push(makeCardInstance('blot-spark'));
  return deck;
}

// Resolve an instance to the numbers the UI and rules should use right now.
function resolveCard(instance) {
  const def = CARDS_BY_ID[instance.cardId];
  if (!instance.upgraded) return { ...def, upgraded: false, uid: instance.uid };
  return {
    ...def,
    upgraded: true,
    uid: instance.uid,
    name: def.name + '+',
    cost: def.up.cost ?? def.cost,
    text: def.up.text,
    ops: def.up.ops,
  };
}

const RARITY_PRICE = { common: 45, uncommon: 75, rare: 130, starter: 30 };
