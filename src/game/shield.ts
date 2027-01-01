import type { Arena } from './arena';
import { blast, type Struck } from './blast';
import type { CarState } from './car';
import { BITE, blame, forceOf, hurt, type Point } from './damage';
import { control, strongest } from './effects';
import type { SimEvent } from './events';
import { shieldOf } from './kit';
import { DT } from './math';
import { haul, impulse, nudge } from './moves';
import type { Impact, Shield, ShieldSkill, Tuning } from './tuning';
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

/** What has run into a shield: where it was then, the damage it would have done, and the car itself if it was one. */
interface Knock {
  x: number;
  z: number;
  damage: number;
  car?: CarState;
}

/** Something has run into a shield. */
export function strain(world: World, c: CarState, shield: ShieldSkill, knock: Knock, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const effect = strongest(c, 'shield')!;
  if (shield.gain) effect.amount = Math.min(shield.most!, effect.amount + knock.damage * shield.gain);
  if (!shield.vent || effect.amount > 0) return;
  effect.amount = shield.vent;
  if (shield.trip) snap(world, c, shield, knock, arena, tuning, events);
  else burst(world, c, shield.blast, 0, arena, tuning, events);
}

/** The piece of a shield that is on the side of whatever has hit it springs out, and goes off there. */
function snap(world: World, c: CarState, shield: ShieldSkill, { x, z, car }: Knock, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const far = Math.hypot(x - c.x, z - c.z);
  const [nx, nz] = far > 1e-6 ? [(x - c.x) / far, (z - c.z) / far] : [Math.sin(c.yaw), Math.cos(c.yaw)];
  const out = tuning.cars[c.model].radius + shield.trip!;
  const at = { x: c.x + nx * out, y: c.y + MIDDLE, z: c.z + nz * out };
  if (!car) return burst(world, c, shield.blast, 0, arena, tuning, events, at);
  // However fast it came, it goes back the way it came: it may be closer to the car already than the piece is.
  const v = Math.max(0, closing(car, c, nx, nz));
  nudge(car, nx * v, nz * v);
  burst(world, c, shield.blast, 0, arena, tuning, events, at, { car, damage: shield.blast?.splash ?? 0, dx: nx, dz: nz });
}

const middleOf = ({ x, y, z }: CarState): Point => ({ x, y: y + MIDDLE, z });

/** What is in a shield goes off, all around the car or all around this spot. */
export function burst(
  world: World, c: CarState, impact: Impact | undefined, more: number, arena: Arena, tuning: Tuning, events: SimEvent[], at = middleOf(c), struck: Struck | null = null,
): void {
  if (!impact) return;
  events.push({ type: 'blast', car: c.id, model: c.model, slot: 'defense', reach: impact.area, pool: 0, ...at });
  blast(world, at, c.id, { ...impact, splash: impact.splash + more }, 'blast', arena, tuning, events, struck);
}

/** One tick of a shield: it gets ready to let off steam again, and whoever comes too close gets to feel it. */
export function runShield(world: World, c: CarState, shield: ShieldSkill, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const effect = strongest(c, 'shield');
  if (!effect) return;
  if (shield.vent && effect.amount > 0) effect.amount--;
  if (shield.trip && effect.amount === 0) {
    const car = nearest(world, c, shield.trip, tuning);
    if (car) strain(world, c, shield, { x: car.x, z: car.z, damage: 0, car }, arena, tuning, events);
  }
  keepOff(world, c, shield, arena, tuning, events);
}

/** Metres from the edge of one car to that of another. */
const gapTo = (o: CarState, c: CarState, { cars }: Tuning): number => Math.hypot(o.x - c.x, o.z - c.z) - cars[o.model].radius - cars[c.model].radius;
/** Can they touch? Whoever flies over a car, or drives under it, does not. */
const level = (o: CarState, c: CarState, { handling }: Tuning): boolean => Math.abs(o.y - c.y) <= handling.bodyHeight;

/** Whoever is closest to a car, on its level and with their edge within `reach`. */
function nearest(world: World, c: CarState, reach: number, tuning: Tuning): CarState | null {
  let [best, least]: [CarState | null, number] = [null, reach];
  for (const o of world.cars) {
    if (o === c || !o.alive || !level(o, c, tuning)) continue;
    const gap = gapTo(o, c, tuning);
    if (gap <= least) [best, least] = [o, gap];
  }
  return best;
}

/** A car that already leaves at this share of the speed it would be thrown out with is left alone: it is not thrown again, nor dragged back. */
const LEAVING = 0.5;
/** How fast a car comes closer to the car `c`, when `nx, nz` points from that one to it. Below 0 it is on its way out. */
const closing = (o: CarState, c: CarState, nx: number, nz: number): number => -((o.vx - c.vx) * nx + (o.vz - c.vz) * nz);
/** Is it on its way out as fast as that? */
const leaves = (o: CarState, c: CarState, nx: number, nz: number, fling: number, tuning: Tuning): boolean =>
  -closing(o, c, nx, nz) >= (LEAVING * fling) / tuning.cars[o.model].mass;

/**
 * One tick of what is around a car, for every other car on its level that comes too close: dragged in from further out, and then
 * thrown out, held by the wheels or hurt. Which of these is in the numbers of the skill. Where there is an edge to go
 * over, moving a car counts like hurting it.
 */
export function keepOff(world: World, c: CarState, skill: Shield, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const { near = 0, grind = 0, fling = 0, lift = 0, slip = 0, pull = 0, reach = 0, root = 0 } = skill;
  if (!near) return;
  const outer = pull ? Math.max(near, reach) : near;
  for (const o of world.cars) {
    const [dx, dz] = [o.x - c.x, o.z - c.z];
    const far = Math.hypot(dx, dz) || 1;
    const gap = gapTo(o, c, tuning);
    if (o === c || !o.alive || gap > outer || !level(o, c, tuning)) continue;
    if (arena.abyss && (fling || pull)) blame(o, c.id, tuning);
    if (gap > near) {
      // Still on its way in. Nothing takes hold of a car in the air, or of one that has just been thrown out.
      if (!o.grounded || (fling && leaves(o, c, dx / far, dz / far, fling, tuning))) continue;
      const v = Math.min(pull, (gap - near) / DT);
      haul(o, (-dx / far) * v, (-dz / far) * v, arena, tuning);
      // The last bit of the way ends in this very tick with what is done to a car that is there. Left to the next tick, a car
      // that stands still would be put down a hair in front of that place as often as not, and stay there.
      if (gap - near > pull * DT) continue;
    }
    if (root && control(o, 'root', root, c.id)) events.push({ type: 'held', car: o.id, by: c.id, x: o.x, y: o.y, z: o.z });
    if (fling) toss(o, c, dx / far, dz / far, { fling, lift, slip }, tuning, events);
    if (grind && (world.tick + o.id) % BITE === 0) hurt(o, grind * BITE * DT * forceOf(c, tuning), c.id, 'grind', { x: o.x, y: o.y + 1, z: o.z }, tuning, events);
  }
}

/**
 * Out it goes, along `nx, nz`: however fast it came, it leaves the car at the speed that `fling` gives its mass or faster, and it is
 * off its wheels for a moment. Not again before it is down, nor while it is leaving anyhow.
 */
function toss(o: CarState, c: CarState, nx: number, nz: number, { fling, lift, slip }: Required<Pick<Shield, 'fling' | 'lift' | 'slip'>>, tuning: Tuning, events: SimEvent[]): void {
  const { mass, radius } = tuning.cars[o.model];
  if (!o.grounded || leaves(o, c, nx, nz, fling, tuning)) return;
  const v = fling / mass + Math.max(0, closing(o, c, nx, nz));
  impulse(o, nx * v, lift / mass, nz * v, slip, tuning);
  events.push({ type: 'tossed', car: o.id, by: c.id, x: o.x - nx * radius, y: o.y + 1, z: o.z - nz * radius });
}
