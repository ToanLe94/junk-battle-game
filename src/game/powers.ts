import type { CarState } from './car';
import { forceOf, hurt } from './damage';
import { control, give, has } from './effects';
import type { SimEvent } from './events';
import { RAPID, THUNDER, powerOf, type Tuning } from './tuning';
import type { World } from './world';

// The items that are not for one skill (items.md, section 11). One makes all four skills of its finder ready again in no time.
// The others come down on everybody else, a moment after they are picked up: long enough to see it coming, and to raise a shield.

/** A car has picked one up. */
export function usePower(world: World, c: CarState, kind: number, tuning: Tuning): void {
  if (kind === RAPID) {
    c.effects = c.effects.filter((e) => e.kind !== 'rapid'); // a second one starts again
    give(c, 'rapid', powerOf(kind, tuning)!.duration);
    for (const slot of c.slots) slot.wait = 0;
    return;
  }
  // Whoever is out right now has nothing to fear, not even if they come back before it is there.
  const time = Math.max(1, tuning.powerRules.delay) + 1; // on its last tick it comes down
  for (const o of world.cars) if (o !== c && o.alive) o.effects.push({ kind: 'doom', time, amount: kind, by: c.id });
}

/** What hangs over the cars comes down when its time is over. Runs right after the effects have counted down. */
export function stepDooms(world: World, tuning: Tuning, events: SimEvent[]): void {
  for (const c of world.cars) {
    const due = c.alive ? c.effects.filter((e) => e.kind === 'doom' && e.time === 1) : [];
    if (due.length === 0) continue;
    c.effects = c.effects.filter((e) => !due.includes(e));
    for (const { amount, by = -1 } of due) strike(c, amount, by, world.cars, tuning, events);
  }
}

function strike(c: CarState, kind: number, by: number, cars: CarState[], tuning: Tuning, events: SimEvent[]): void {
  const { damage, keep, root } = powerOf(kind, tuning)!;
  const { x, y, z } = c;
  if (kind === THUNDER) {
    events.push({ type: 'struck', kind, car: c.id, by, safe: has(c, 'invulnerable'), x, y, z });
    const through = hurt(c, damage * forceOf(cars[by], tuning), by, 'thunder', { x, y: y + tuning.cars[c.model].size.height / 2, z }, tuning, events);
    // It almost stops. Not in the air, where that could be the end of a jump from one floor to the next.
    if (!through || !c.grounded) return;
    c.vx *= keep;
    c.vz *= keep;
  } else {
    // There is nothing to hold on a car that flies, and it would drop out of the sky.
    const safe = has(c, 'fly') || !control(c, 'root', root, by, kind);
    events.push({ type: 'struck', kind, car: c.id, by, safe, x, y, z });
  }
}
