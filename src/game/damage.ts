import type { CarState } from './car';
import { drop, has } from './effects';
import type { SimEvent } from './events';
import type { Rules, Tuning } from './tuning';

export type Harm = 'shot' | 'mine' | 'ram' | 'thing';

export interface Point {
  x: number;
  y: number;
  z: number;
}

/** Take health away and return how much. `by` is the car that gets the credit. The knockout itself waits until the end of the tick. */
export function hurt(c: CarState, amount: number, by: number, how: Harm, at: Point, rules: Rules, events: SimEvent[]): number {
  if (!c.alive || c.hp <= 0 || amount <= 0) return 0; // whoever takes the last bit gets the knockout
  const { x, y, z } = at;
  if (has(c, 'invulnerable')) {
    events.push({ type: 'blocked', car: c.id, by, x, y, z });
    return 0;
  }
  const lost = Math.min(c.hp, amount);
  c.hp -= lost;
  c.hitBy = by;
  c.hitTime = rules.creditTime;
  drop(c, 'stealth'); // anything that hurts gives the hiding place away
  events.push({ type: 'hurt', car: c.id, by, how, amount, x, y, z });
  return lost;
}

/** Cars out of health leave together at the end of a tick, so two of them can take each other out. */
export function knockOuts(cars: CarState[], tuning: Tuning, events: SimEvent[]): void {
  for (const c of cars) {
    if (!c.alive || c.hp > 0) continue;
    const by = c.hitTime > 0 && c.hitBy !== c.id ? c.hitBy : -1;
    c.alive = false;
    c.deaths++;
    c.respawnTime = tuning.rules.respawnDelay;
    c.effects = [];
    if (by >= 0) cars[by].knockouts++;
    events.push({ type: 'knockout', car: c.id, by, x: c.x, y: c.y, z: c.z });
  }
}
