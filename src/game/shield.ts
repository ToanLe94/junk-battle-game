import type { Arena } from './arena';
import { blast } from './blast';
import type { CarState } from './car';
import { BITE, hurt } from './damage';
import { strongest } from './effects';
import type { SimEvent } from './events';
import { shieldOf } from './kit';
import { DT } from './math';
import { drag } from './moves';
import type { ShieldSkill, Tuning } from './tuning';
import type { World } from './world';

// What keeps shots off a car (skills.md, 3.7). The numbers of the skill say what it does to them, and to whoever comes close.
// The `amount` of the effect is what a shield can still take (`absorb`), the damage it has stored for later (`gain`), or the
// ticks until it can let off steam again (`vent`). No shield has two of these.

/** The middle of a shield with a `radius` is this high above the ground, metres. */
const MIDDLE = 1;

/** Does it cover the side of the car that something flies at, going this way? */
const covers = (c: CarState, angle: number, dx: number, dz: number): boolean =>
  angle >= Math.PI || -(dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) > Math.cos(angle) * Math.hypot(dx, dz);

/** The shield that stops something which flies this way at a car, if there is one. */
export function stopping(c: CarState, dx: number, dz: number, tuning: Tuning): ShieldSkill | null {
  const shield = shieldOf(c, tuning);
  return shield?.angle && covers(c, shield.angle, dx, dz) ? shield : null;
}

/**
 * The first shield that something flies into from outside, this far along a unit direction. What starts inside gets through:
 * that is how to fight a car like that. But the car has already driven on in this tick, and what was still outside before that
 * has not got in.
 */
export function rimAhead(
  cars: CarState[], owner: number, x: number, y: number, z: number, dx: number, dy: number, dz: number, reach: number, tuning: Tuning,
): { car: CarState; shield: ShieldSkill; distance: number } | null {
  let best = null;
  for (const car of cars) {
    const shield = car.alive && car.id !== owner ? shieldOf(car, tuning) : null;
    if (!shield?.radius) continue;
    const [px, py, pz] = [x - car.x, y - car.y - MIDDLE, z - car.z];
    const outside = px * px + py * py + pz * pz - shield.radius * shield.radius;
    const towards = px * dx + py * dy + pz * dz;
    const disc = towards * towards - outside;
    if (towards >= 0 || disc < 0) continue;
    if (outside <= 0 && Math.hypot(px + car.vx * DT, py + car.vy * DT, pz + car.vz * DT) <= shield.radius) continue;
    const distance = Math.max(0, -towards - Math.sqrt(disc));
    if (distance <= (best?.distance ?? reach)) best = { car, shield, distance };
  }
  return best;
}

/** Something that would have done so much damage has run into a shield. */
export function strain(world: World, c: CarState, shield: ShieldSkill, damage: number, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const effect = strongest(c, 'shield')!;
  if (shield.gain) effect.amount = Math.min(shield.most!, effect.amount + damage * shield.gain);
  if (!shield.vent || effect.amount > 0) return;
  effect.amount = shield.vent;
  burst(world, c, shield, 0, arena, tuning, events);
}

/** What is in a shield goes off, all around the car. */
export function burst(world: World, c: CarState, { blast: impact }: ShieldSkill, more: number, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  if (!impact) return;
  const at = { x: c.x, y: c.y + MIDDLE, z: c.z };
  events.push({ type: 'blast', car: c.id, model: c.model, slot: 'defense', reach: impact.area, ...at });
  blast(world, at, c.id, { ...impact, splash: impact.splash + more }, 'blast', arena, tuning, events);
}

/** One tick of a shield: whoever comes too close is pushed away, and hurt. */
export function runShield(world: World, c: CarState, shield: ShieldSkill, tuning: Tuning, events: SimEvent[]): void {
  const { near = 0, shove = 0, grind = 0, vent } = shield;
  const effect = strongest(c, 'shield');
  if (vent && effect && effect.amount > 0) effect.amount--;
  if (!near || !effect) return;
  for (const o of world.cars) {
    const [dx, dz] = [o.x - c.x, o.z - c.z];
    const far = Math.hypot(dx, dz) || 1;
    const gap = far - tuning.cars[o.model].radius - tuning.cars[c.model].radius;
    if (o === c || !o.alive || gap > near || Math.abs(o.y - c.y) > tuning.handling.bodyHeight) continue;
    drag(o, (dx / far) * shove, (dz / far) * shove);
    if (grind && (world.tick + o.id) % BITE === 0) hurt(o, grind * BITE * DT, c.id, 'grind', { x: o.x, y: o.y + 1, z: o.z }, tuning, events);
  }
}
