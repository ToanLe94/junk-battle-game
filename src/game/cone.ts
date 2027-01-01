import { aimOf, muzzleHeight } from './aim';
import { castRay, type Arena } from './arena';
import { blast } from './blast';
import type { CarState } from './car';
import { sweepCrystals } from './crystals';
import { forceOf, hurt, type Point } from './damage';
import { control, has, ignite, slow } from './effects';
import type { SimEvent } from './events';
import { DT, toTicks, wrapAngle } from './math';
import { burstMine } from './mines';
import { drag, impulse } from './moves';
import { stopping, strain } from './shield';
import { ATTACK, FLAME, type ConeSkill, type Tuning } from './tuning';
import type { World } from './world';

// What comes out of the front of a car and works on everybody in a cone (skills.md, 3.9). It follows the aim, and has nothing
// that flies: who is in it is worked out anew all the time.

/** It bites once in so many ticks. */
export const CONE_BITE = toTicks(0.15);
/** Whatever it does to the tyres lasts until the next bite, and a little longer. */
const HOLD = CONE_BITE + 3;

/** Where a cone begins and which way it goes. */
export function axisOf(c: CarState, tuning: Tuning): Point & { dx: number; dy: number; dz: number } {
  const { x: dx, y: dy, z: dz } = aimOf(c.aimYaw, c.aimPitch);
  return { x: c.x, y: c.y + muzzleHeight(tuning.cars[c.model]), z: c.z, dx, dy, dz };
}

/** Everybody who gets some of it, and how far away they are: in the cone, and nothing solid in between. The edge of a car is enough. */
function within(world: World, c: CarState, { range, angle }: ConeSkill, arena: Arena, tuning: Tuning): { car: CarState; far: number }[] {
  const { x, y, z, dy } = axisOf(c, tuning);
  const flat = Math.sqrt(1 - dy * dy);
  return world.cars.flatMap((car) => {
    if (car === c || !car.alive) return [];
    const { radius, size } = tuning.cars[car.model];
    const [dx, dz] = [car.x - x, car.z - z];
    const far = Math.hypot(dx, dz) || 1e-6;
    if (far - radius > range * flat) return [];
    const aside = Math.abs(wrapAngle(Math.atan2(dx, dz) - c.aimYaw)) - Math.asin(Math.min(1, radius / far));
    const middle = car.y + size.height / 2;
    const off = Math.abs(y + (dy / flat) * far - middle) - size.height / 2; // from the axis to the nearest part of it, up or down
    if (aside > angle || off > Math.tan(angle) * far + size.height / 2) return [];
    const d = Math.hypot(far, middle - y);
    return castRay(arena, x, y, z, dx / d, (middle - y) / d, dz / d, d - radius) === Infinity ? [{ car, far }] : [];
  });
}

/** One tick of it. `since` counts from the moment it came out. */
export function spray(world: World, c: CarState, skill: ConeSkill, since: number, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const bites = since % CONE_BITE === 0;
  if (!bites && !skill.pull) return;
  const inside = within(world, c, skill, arena, tuning);
  const { damage, push = 0, pull = 0, slow: share = 0, slowTime = 0, freeze = 0, burn = 0, burnTime = 0, range } = skill;
  const axis = axisOf(c, tuning);
  for (const { car, far } of inside) {
    const [dx, dz] = [(car.x - c.x) / far, (car.z - c.z) / far];
    const { mass, size } = tuning.cars[car.model];
    const at = { x: car.x - dx, y: car.y + size.height / 2, z: car.z - dz };
    const shield = stopping(car, dx, dz, tuning);
    if (shield || has(car, 'mirror')) {
      if (!bites) continue;
      events.push({ type: 'blocked', car: car.id, by: c.id, ...at });
      if (shield) strain(world, car, shield, { ...at, damage: damage * CONE_BITE * DT }, arena, tuning, events);
      continue;
    }
    if (pull) {
      // To the middle of the whirl, which stands halfway along the cone.
      const [px, pz] = [c.x + axis.dx * range * 0.5 - car.x, c.z + axis.dz * range * 0.5 - car.z];
      const off = Math.hypot(px, pz);
      const v = Math.min(pull, off / DT);
      if (off > 0) drag(car, (px / off) * v, (pz / off) * v);
    }
    if (!bites) continue;
    if (freeze) control(car, 'freeze', freeze, c.id);
    if (share) slow(car, share, slowTime, c.id);
    const v = (push * CONE_BITE * DT) / mass;
    if (push) impulse(car, dx * v, 0, dz * v, HOLD, tuning);
    if (burn) ignite(car, burn, burnTime, c.id);
    hurt(car, damage * CONE_BITE * DT * forceOf(c, tuning), c.id, c.slots[ATTACK].strong === FLAME ? 'flame' : 'cone', at, tuning, events);
  }
  if (bites) sweepCrystals(world, c, axis, skill, damage * CONE_BITE * DT, arena, tuning, events);
  if (since === 0 && skill.blast) explode(world, c, skill, inside, arena, tuning, events);
  if (bites) sweep(world, c, skill, tuning, events);
}

/**
 * It blows up on the first one in its way, or on whatever solid is there. With nothing there, nothing happens. A shield that
 * has stopped the cone stops this too.
 */
function explode(world: World, c: CarState, skill: ConeSkill, inside: { car: CarState; far: number }[], arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const { x, y, z, dx, dy, dz } = axisOf(c, tuning);
  const wall = castRay(arena, x, y, z, dx, dy, dz, skill.range);
  if (inside.length === 0 && wall === Infinity) return;
  let at = { x: x + dx * wall, y: y + dy * wall, z: z + dz * wall };
  let spared: CarState | null = null;
  if (inside.length > 0) {
    const { car, far } = inside.reduce((best, o) => (o.far < best.far ? o : best));
    const { radius, size } = tuning.cars[car.model];
    const [ax, az] = [(car.x - x) / far, (car.z - z) / far];
    at = { x: car.x - ax * radius, y: car.y + size.height / 2, z: car.z - az * radius }; // on the side that faces the cone
    if (has(car, 'mirror') || stopping(car, ax, az, tuning)) spared = car;
  }
  events.push({ type: 'blast', car: c.id, model: c.model, slot: 'attack', reach: skill.blast!.area, pool: 0, ...at });
  blast(world, at, c.id, skill.blast!, 'blast', arena, tuning, events, null, spared);
}

/** The mines in it go off. */
function sweep(world: World, c: CarState, { range, angle }: ConeSkill, tuning: Tuning, events: SimEvent[]): void {
  for (const m of [...world.mines]) {
    const [dx, dz] = [m.x - c.x, m.z - c.z];
    const near = Math.hypot(dx, dz) < range && Math.abs(m.y - c.y) < tuning.handling.bodyHeight;
    if (!m.flying && near && Math.abs(wrapAngle(Math.atan2(dx, dz) - c.aimYaw)) < angle) burstMine(world, m, tuning, events);
  }
}
