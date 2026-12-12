// Seeded pseudo-random generator (mulberry32). The whole run derives from one
// integer seed, so ?seed=N always rebuilds the same map, deck order and rewards.
// State is a plain object so it can live inside the run state and be inspected.

function createRng(seed) {
  let s = (Number(seed) >>> 0) || 1;
  // Scramble small seeds so seed 1, 2, 3 do not produce near-identical runs.
  s = (s * 2654435761) >>> 0;
  return { state: s };
}

function nextFloat(rng) {
  rng.state = (rng.state + 0x6d2b79f5) >>> 0;
  let t = rng.state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function nextInt(rng, min, maxInclusive) {
  return min + Math.floor(nextFloat(rng) * (maxInclusive - min + 1));
}

function chance(rng, probability) {
  return nextFloat(rng) < probability;
}

function pickOne(rng, list) {
  return list[Math.floor(nextFloat(rng) * list.length)];
}

// Fisher-Yates shuffle driven by the run rng; returns a new array.
function shuffled(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(nextFloat(rng) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Pick `count` distinct items (used for card rewards and shop stock).
function sampleDistinct(rng, list, count) {
  return shuffled(rng, list).slice(0, Math.min(count, list.length));
}
