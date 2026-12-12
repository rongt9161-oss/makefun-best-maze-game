// Seeded randomness: the same seed always grows the same labyrinth, so a
// screenshot scene and a replayed level are byte-for-byte the same maze.

/** A mulberry32 generator: tiny, fast, and good enough for carving stone. */
export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [0, bound) drawn from `random`. */
export function randomInt(random, bound) {
  return Math.floor(random() * bound);
}

/** A shuffled copy of `items`, Fisher–Yates with the seeded generator. */
export function shuffled(random, items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(random, i + 1);
    const held = copy[i];
    copy[i] = copy[j];
    copy[j] = held;
  }
  return copy;
}
