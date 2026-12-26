/** Holds the generator state, so it can live inside the world and be saved with it. */
export interface RngState {
  rngState: number;
}

/** Deterministic RNG (mulberry32), 0 <= n < 1. Never use Math.random in gameplay code. */
export function nextRandom(s: RngState): number {
  let t = (s.rngState = (s.rngState + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
