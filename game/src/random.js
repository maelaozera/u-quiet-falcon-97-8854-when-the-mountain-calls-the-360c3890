// random.js — the seeded dice. One tiny generator, used everywhere the game
// needs a number it must be able to reproduce: the map, the monsters, the
// fights. The same seed always builds the same mountain.

// A 32-bit hash of a string, FNV-1a: short, stable, and good enough to turn
// a seed like 4176 into a starting state.
export function hashSeed(seed) {
  const text = String(seed);
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

// Mulberry32: a small, fast generator with a full 32-bit period for its state.
// The caller keeps the returned object and calls it in order; replaying the
// same calls from the same seed replays the same numbers, so a run can be
// rebuilt exactly from its seed alone.
export function createRandom(seed) {
  let state = hashSeed(seed);
  return {
    // A float in [0, 1).
    next() {
      state = (state + 0x6d2b79f5) | 0;
      let value = Math.imul(state ^ (state >>> 15), state | 1);
      value = (value + Math.imul(value ^ (value >>> 7), value | 61)) ^ value;
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    },
    // An integer in [min, max], both ends included.
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    // One element of an array, uniformly.
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    // True with the given probability.
    chance(probability) {
      return this.next() < probability;
    },
  };
}
