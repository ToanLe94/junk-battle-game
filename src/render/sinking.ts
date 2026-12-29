import type { Arena } from '../game/arena';
import type { SimEvent } from '../game/events';
import type { Tuning } from '../game/tuning';

// A car that falls off an arena is out once it is `fallDepth` below it. For show only it goes on falling from there, until the clouds
// close over it.

/** Seconds until it is in the clouds. */
export const SINKS = 0.8;

/** How many metres it has fallen this long after it was out. */
export function sunk({ gravity }: Arena, { handling }: Tuning, time: number): number {
  return Math.sqrt(2 * gravity * handling.fallDepth) * time + (gravity * time * time) / 2;
}

/** Is this car out because it fell? */
export const fell = (car: number, events: readonly SimEvent[]): boolean => events.some((e) => e.type === 'hurt' && e.car === car && e.how === 'fall');
