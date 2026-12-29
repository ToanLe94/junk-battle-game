import type { CarState } from './car';
import { has, strongest } from './effects';
import type { SimEvent } from './events';
import { shieldOf } from './kit';
import { DT, toTicks } from './math';
import type { Tuning } from './tuning';

/**
 * `blast` is anything that goes off, `cone` what comes out of the front of a car, `stab` a knife from a trap, `grind` a shield that
 * hurts whoever comes close. `fall` is the abyss below an arena.
 */
export type Harm = 'shot' | 'mine' | 'blast' | 'ram' | 'thing' | 'burn' | 'cone' | 'stab' | 'grind' | 'fall';

/** Whatever hurts all the time bites once in so many ticks. */
export const BITE = toTicks(0.5);
/** And this is what does. It takes a little many times over, so nobody is told about every single time. */
export const STEADY: ReadonlySet<Harm> = new Set<Harm>(['burn', 'cone', 'grind']);

export interface Point {
  x: number;
  y: number;
  z: number;
}

/** Take health away. `by` is the car that gets the credit. The knockout itself waits until the end of the tick. */
export function hurt(c: CarState, amount: number, by: number, how: Harm, at: Point, tuning: Tuning, events: SimEvent[]): void {
  if (!c.alive || c.hp <= 0 || amount <= 0) return; // whoever takes the last bit gets the knockout
  const { x, y, z } = at;
  if (has(c, 'invulnerable')) {
    events.push({ type: 'blocked', car: c.id, by, x, y, z });
    return;
  }
  const { cut = 0, absorb } = shieldOf(c, tuning) ?? {};
  amount *= 1 - cut;
  if (absorb) {
    const shield = strongest(c, 'shield')!;
    const taken = Math.min(shield.amount, amount);
    shield.amount -= taken;
    amount -= taken;
    if (shield.amount <= 0) c.effects = c.effects.filter((e) => e !== shield);
    events.push({ type: 'absorbed', car: c.id, by, left: shield.amount, x, y, z });
    if (amount <= 0) return;
  }
  c.hp -= Math.min(c.hp, amount);
  c.hitBy = by;
  c.hitTime = tuning.rules.creditTime;
  events.push({ type: 'hurt', car: c.id, by, how, amount, x, y, z });
}

/** What the fire on a car does to it on this tick. The credit goes to whoever lit it. */
export function stepBurn(c: CarState, tick: number, tuning: Tuning, events: SimEvent[]): void {
  const fire = strongest(c, 'burn');
  if (!fire || (tick + c.id) % BITE !== 0 || has(c, 'invulnerable')) return;
  hurt(c, fire.amount * BITE * DT, fire.by ?? -1, 'burn', { x: c.x, y: c.y + 1, z: c.z }, tuning, events);
}

/** Who gets the credit if this car goes out now: the last one that hurt it or pushed it to the edge, if that was not too long ago, or -1. */
const creditFor = (c: CarState): number => (c.hitTime > 0 ? c.hitBy : -1);

/** Nobody comes back from that far below an arena, and no shield helps. */
export function dropOuts(cars: CarState[], tuning: Tuning, events: SimEvent[]): void {
  for (const c of cars) {
    if (!c.alive || c.hp <= 0 || c.y > -tuning.handling.fallDepth) continue;
    events.push({ type: 'hurt', car: c.id, by: creditFor(c), how: 'fall', amount: c.hp, x: c.x, y: c.y, z: c.z });
    c.hp = 0;
  }
}

/** Cars out of health leave together at the end of a tick, so two of them can take each other out. */
export function knockOuts(cars: CarState[], tuning: Tuning, events: SimEvent[]): void {
  for (const c of cars) {
    if (!c.alive || c.hp > 0) continue;
    const by = creditFor(c);
    c.alive = false;
    c.deaths++;
    c.respawnTime = tuning.rules.respawnDelay;
    c.effects = [];
    if (by >= 0) cars[by].knockouts++;
    events.push({ type: 'knockout', car: c.id, by, x: c.x, y: c.y, z: c.z });
  }
}
