// The beat of a bomb from the sky: what is seen of it (itemLooks.ts), heard (battleSounds.ts) and read (tags.ts) keeps the same time.

/** Seconds before it goes off from which it is in a hurry, and in panic, and how often it ticks then. Before that it is once a second. */
export const HURRY = { from: 10, rate: 2 };
export const PANIC = { from: 3, rate: 5 };

/** How often it is still going to tick, `left` seconds before it goes off. It ticks whenever this comes to a whole number. */
export function ticksLeft(left: number): number {
  if (left <= PANIC.from) return PANIC.rate * left;
  const late = PANIC.rate * PANIC.from + HURRY.rate * (Math.min(left, HURRY.from) - PANIC.from);
  return late + Math.max(0, left - HURRY.from);
}
