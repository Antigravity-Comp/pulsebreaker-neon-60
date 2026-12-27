// Deterministic Mulberry32 PRNG for reproducible simulation tests and crisp screenshot presets.

export function createDeterministicPrng(seed = 6042) {
  let state = (Number(seed) >>> 0) || 0x1a2b3c4d;

  function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function range(min, max) {
    return min + (max - min) * nextFloat();
  }

  function intRange(min, maxInclusive) {
    return Math.floor(range(min, maxInclusive + 1));
  }

  function pick(items) {
    return items[Math.floor(nextFloat() * items.length) % items.length];
  }

  return {
    nextFloat,
    range,
    intRange,
    pick,
    getState: () => state,
  };
}
