// Seeded random numbers (mulberry32): cosmetic randomness (dust, sparks,
// clouds) is drawn from a seed so a screenshot scene replays the same way.
// Gameplay physics comes from matter.js, not from this module.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one of `items` using `rand`. */
export function pick(rand, items) {
  return items[Math.floor(rand() * items.length)];
}

/** A number in [min, max) using `rand`. */
export function range(rand, min, max) {
  return min + rand() * (max - min);
}
