import type { Arena } from './arena';
import { BITE, sear } from './damage';
import type { SimEvent } from './events';
import { DT, lerp } from './math';
import type { Tuning } from './tuning';
import type { World } from './world';

// The dome closes in on a round, so that it comes to an end. How it stands is only a question of the time, so there is nothing to send.

export interface Dome {
  radius: number;
  /** Per cent of its full health that a car outside loses every second. */
  burn: number;
  /** How small it gets next, and the ticks until it begins to, or 0 when it is on its way there. */
  next: number;
  wait: number;
}

/** How the dome stands so many ticks after the start of a round. */
export function domeAt(ticks: number, { dome: { sizes } }: Arena, { stages }: Tuning): Dome {
  let burn = 0;
  let from = 0;
  for (const [i, stage] of stages.entries()) {
    const next = sizes[i + 1] ?? 0;
    const wait = from + stage.hold - ticks;
    if (wait > 0) return { radius: sizes[i], burn, next, wait };
    burn = stage.burn;
    if (-wait < stage.shrink) return { radius: lerp(sizes[i], next, -wait / stage.shrink), burn, next, wait: 0 };
    from += stage.hold + stage.shrink;
  }
  return { radius: 0, burn, next: 0, wait: 0 };
}

/** The dome of a round that is going on, `later` ticks from now. null: there is none, or it does not matter any more. */
export const domeOf = ({ match, tick }: World, arena: Arena, tuning: Tuning, later = 0): Dome | null =>
  match && match.round > 0 && match.end === 0 ? domeAt(Math.max(0, tick + later - match.start), arena, tuning) : null;

/** How far this place is from the middle of the dome. */
export const fromMiddle = ({ dome }: Arena, x: number, z: number): number => Math.hypot(x - dome.x, z - dome.z);

/** It closes in, and burns whoever is outside. No shield helps against that, or a round could go on forever. */
export function stepDome(world: World, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const dome = domeOf(world, arena, tuning);
  world.domeRadius = dome?.radius ?? arena.dome.sizes[0];
  if (!dome) return;
  for (const c of world.cars) {
    if ((world.tick + c.id) % BITE !== 0 || fromMiddle(arena, c.x, c.z) <= dome.radius) continue;
    sear(c, (tuning.cars[c.model].hp * dome.burn * BITE * DT) / 100, events);
  }
}
