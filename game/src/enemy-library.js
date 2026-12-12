// Enemy templates for The Inkbound Atlas: ink-born creatures that crawl out of
// the atlas margins. Each template has an intent pattern the combat rules cycle
// through, so every incoming move is telegraphed to the player one turn ahead.
// Intent kinds: attack, multi, defend, buff, poison, burn, weak, vulnerable.

function enemy(id, name, hp, tier, art, hue, pattern, flavor) {
  return { id, name, hp, tier, art, hue, pattern, flavor };
}

const ENEMY_LIBRARY = [
  enemy('ink-blot', 'Ink Blot', 34, 'normal', 'blot', 262,
    [{ kind: 'attack', v: 7 }, { kind: 'attack', v: 9 }, { kind: 'defend', v: 8 }],
    'A living spill that resents being blotted.'),
  enemy('margin-moth', 'Margin Moth', 28, 'normal', 'moth', 38,
    [{ kind: 'attack', v: 5, hits: 2 }, { kind: 'weak', v: 1 }, { kind: 'attack', v: 8 }],
    'It eats footnotes and exclamation marks.'),
  enemy('comma-serpent', 'Comma Serpent', 42, 'normal', 'serpent', 160,
    [{ kind: 'poison', v: 3 }, { kind: 'attack', v: 8 }, { kind: 'attack', v: 11 }],
    'Every pause it makes is venomous.'),
  enemy('footnote-imp', 'Footnote Imp', 30, 'normal', 'imp', 340,
    [{ kind: 'burn', v: 3 }, { kind: 'attack', v: 6, hits: 2 }, { kind: 'buff', v: 2 }],
    'Small print, large temper.'),
  enemy('vellum-golem', 'Vellum Golem', 58, 'normal', 'golem', 210,
    [{ kind: 'defend', v: 12 }, { kind: 'attack', v: 13 }, { kind: 'attack', v: 9 }],
    'Bound in calfskin, filled with grudges.'),
  enemy('erasure-wraith', 'Erasure Wraith', 46, 'elite', 'wraith', 190,
    [{ kind: 'vulnerable', v: 2 }, { kind: 'attack', v: 14 }, { kind: 'attack', v: 7, hits: 2 }, { kind: 'buff', v: 3 }],
    'It un-writes whatever it touches.'),
  enemy('gilded-warden', 'Gilded Warden', 78, 'elite', 'warden', 46,
    [{ kind: 'defend', v: 16 }, { kind: 'attack', v: 16 }, { kind: 'attack', v: 8, hits: 2 }, { kind: 'defend', v: 10 }],
    'Keeper of the locked appendix.'),
  enemy('the-unfinished', 'The Unfinished', 150, 'boss', 'boss', 275,
    [{ kind: 'attack', v: 13 }, { kind: 'burn', v: 4 }, { kind: 'attack', v: 8, hits: 2 },
     { kind: 'defend', v: 18 }, { kind: 'vulnerable', v: 2 }, { kind: 'attack', v: 18 }],
    'The final page that refused to be drawn.'),
];

const ENEMIES_BY_ID = Object.fromEntries(ENEMY_LIBRARY.map((e) => [e.id, e]));

// Boss second phase: below half HP the pattern turns aggressive.
const BOSS_PHASE_TWO = [
  { kind: 'attack', v: 10, hits: 2 }, { kind: 'buff', v: 3 },
  { kind: 'attack', v: 20 }, { kind: 'poison', v: 4 }, { kind: 'attack', v: 15 },
];

function intentLabel(intent) {
  if (!intent) return '…';
  switch (intent.kind) {
    case 'attack': return intent.hits > 1 ? `⚔ Attack ${intent.v}×${intent.hits}` : `⚔ Attack ${intent.v}`;
    case 'defend': return `🛡 Defend ${intent.v}`;
    case 'buff': return `✦ Buff +${intent.v} Str`;
    case 'poison': return `☠ Poison ${intent.v}`;
    case 'burn': return `♨ Burn ${intent.v}`;
    case 'weak': return `◌ Weak ${intent.v}`;
    case 'vulnerable': return `◎ Vulnerable ${intent.v}`;
    default: return intent.kind;
  }
}

function intentIsAttack(intent) {
  return intent && intent.kind === 'attack';
}
