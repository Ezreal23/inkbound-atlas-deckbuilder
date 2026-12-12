// Branching route map: 8 floors of nodes, edges only to the next floor, and a
// single Boss node crowning the final floor. Generation is seeded, and type
// placement guarantees a useful spread (shop, rest, treasure, event, elites)
// on every seed while still varying the layout.


const FLOOR_COUNT = 8;
const FLOOR_WIDTHS = [3, 3, 4, 3, 4, 3, 3, 1];

const NODE_META = {
  battle:   { icon: '⚔', label: 'Battle' },
  elite:    { icon: '☠', label: 'Elite' },
  shop:     { icon: '⚖', label: 'Shop' },
  rest:     { icon: '☾', label: 'Rest' },
  treasure: { icon: '✦', label: 'Treasure' },
  event:    { icon: '?', label: 'Event' },
  boss:     { icon: '♛', label: 'BOSS' },
};

function chooseNodeType(rng, floor) {
  if (floor === 0) return 'battle';
  if (floor === FLOOR_COUNT - 1) return 'boss';
  if (floor === FLOOR_COUNT - 2) return chance(rng, 0.6) ? 'rest' : 'shop';
  const roll = nextInt(rng, 1, 100);
  if (roll <= 42) return 'battle';
  if (roll <= 55) return 'elite';
  if (roll <= 68) return 'event';
  if (roll <= 80) return 'shop';
  if (roll <= 91) return 'rest';
  return 'treasure';
}

function generateMap(rng) {
  const floors = [];
  const nodes = [];
  for (let floor = 0; floor < FLOOR_COUNT; floor++) {
    const width = FLOOR_WIDTHS[floor];
    const row = [];
    for (let col = 0; col < width; col++) {
      const node = {
        id: `f${floor}c${col}`,
        floor,
        col,
        // Horizontal position 0..1 across the map, jittered for an organic feel.
        x: width === 1 ? 0.5 : 0.12 + (0.76 * col) / (width - 1) + (nextInt(rng, -3, 3) / 100),
        type: chooseNodeType(rng, floor),
        next: [],
      };
      row.push(node);
      nodes.push(node);
    }
    floors.push(row);
  }
  // Guarantee the interesting stops exist somewhere in the middle floors.
  const middle = nodes.filter((n) => n.floor >= 2 && n.floor <= 5);
  for (const required of ['shop', 'treasure', 'event', 'elite', 'rest']) {
    if (!nodes.some((n) => n.type === required)) {
      const candidates = middle.filter((n) => n.type === 'battle');
      if (candidates.length) pickOne(rng, candidates).type = required;
    }
  }
  // Wire edges: each node connects to 1-2 nearest nodes on the next floor, and
  // every next-floor node gets at least one incoming edge (full reachability).
  for (let floor = 0; floor < FLOOR_COUNT - 1; floor++) {
    const current = floors[floor];
    const nextRow = floors[floor + 1];
    for (const node of current) {
      const sorted = nextRow.slice().sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next.push(sorted[0].id);
      if (sorted[1] && chance(rng, 0.55)) node.next.push(sorted[1].id);
    }
    for (const target of nextRow) {
      if (!current.some((n) => n.next.includes(target.id))) {
        const nearest = current.slice().sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
        nearest.next.push(target.id);
      }
    }
  }
  return { floors, nodes, byId: Object.fromEntries(nodes.map((n) => [n.id, n])) };
}

// Nodes the player may travel to right now: floor 0 at the start, otherwise
// the outgoing edges of the node they are standing on.
function reachableNodeIds(map, currentNodeId) {
  if (!currentNodeId) return map.floors[0].map((n) => n.id);
  const current = map.byId[currentNodeId];
  return current ? current.next.slice() : [];
}

// Breadth-first proof that the Boss can be reached from some floor-0 node.
function bossIsReachable(map) {
  const boss = map.floors[FLOOR_COUNT - 1][0];
  const seen = new Set(map.floors[0].map((n) => n.id));
  const queue = [...seen];
  while (queue.length) {
    const node = map.byId[queue.shift()];
    for (const id of node.next) {
      if (!seen.has(id)) { seen.add(id); queue.push(id); }
    }
  }
  return seen.has(boss.id);
}
