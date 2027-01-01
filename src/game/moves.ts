import { overlap, type Arena } from './arena';
import { calm, groundSpeed, type CarState } from './car';
import { control } from './effects';
import { DT, approach, toTicks } from './math';
import type { Tuning } from './tuning';

// The ways a skill may move a car (car-handling.md, 3.10). Skills never touch position or speed themselves.

function lift(c: CarState, up: number, tuning: Tuning): void {
  c.vy = Math.max(c.vy, 0) + up;
  c.grounded = false;
  c.airTime = tuning.ticks.coyote; // no last bit of traction, or it would brake in mid-air
}

/** Shove a car: add speed, then let it slide for a while. Without the slide the tyres eat most of the push. */
export function impulse(c: CarState, dvx: number, dvy: number, dvz: number, slipTicks: number, tuning: Tuning): void {
  c.vx += dvx;
  c.vz += dvz;
  if (dvy > 0) lift(c, dvy, tuning);
  c.slipTime = Math.max(c.slipTime, slipTicks);
  c.drifting = false;
  c.charge = 0;
}

/** Push a car a little, without disturbing its driver: the tyres keep their grip, and a drift goes on. */
export function nudge(c: CarState, dvx: number, dvz: number): void {
  c.vx += dvx;
  c.vz += dvz;
}

/** Throw a car straight up so that it stays in the air for exactly this long, whatever the gravity. `by` is the car that did it. */
export function launch(c: CarState, seconds: number, by: number, arena: Arena, tuning: Tuning): boolean {
  if (!control(c, 'launch', toTicks(seconds), by)) return false;
  lift(c, (arena.gravity * seconds) / 2, tuning);
  return true;
}

/** How long a hop of this height takes, whatever the gravity. */
const airtime = (height: number, arena: Arena): number => 2 * Math.sqrt((2 * height) / arena.gravity);

/**
 * Hop this high and this far along the nose, whatever the gravity and the speed before. `least`: a speed along the nose that
 * it does not fall below, which takes it further.
 */
export function jump(c: CarState, height: number, distance: number, arena: Arena, tuning: Tuning, least = 0): void {
  const seconds = airtime(height, arena);
  const speed = Math.max(distance / seconds, least);
  c.vx = Math.sin(c.yaw) * speed;
  c.vz = Math.cos(c.yaw) * speed;
  c.vy = 0;
  c.drifting = false;
  c.charge = 0;
  lift(c, (arena.gravity * seconds) / 2, tuning);
}

/** It gets its speed back at this rate (m/s²) after it has run into something in the air. */
const PUSH_ON = 45;

/**
 * In the middle of a leap the driver still has a say: the car flies where its nose points. If something in its way has stopped
 * it, it goes on pushing, and is over that as soon as it is high enough. Nobody steers while they are being pushed.
 */
export function steerLeap(c: CarState, height: number, distance: number, arena: Arena): void {
  if (c.grounded || c.slipTime > 0) return;
  const now = groundSpeed(c);
  const speed = Math.max(now, approach(now, distance / airtime(height, arena), PUSH_ON * DT));
  c.vx = Math.sin(c.yaw) * speed;
  c.vz = Math.cos(c.yaw) * speed;
}

/** Carry a car along at this speed (m/s) for one tick without changing its own speed. */
export function drag(c: CarState, vx: number, vz: number): void {
  c.x += vx * DT;
  c.z += vz * DT;
}

/**
 * The same, but no deeper into anything solid than the car is: what holds a car for a while would press it into a wall faster than
 * the wall lets go of it. Where the way is barred it slides along.
 */
export function haul(c: CarState, vx: number, vz: number, arena: Arena, tuning: Tuning): void {
  const { stepUpHeight, bodyHeight } = tuning.handling;
  const { radius } = tuning.cars[c.model];
  const deep = (x: number, z: number): number => overlap(arena, x, z, c.y, radius, stepUpHeight, bodyHeight);
  const now = Math.max(0, deep(c.x, c.z));
  for (const [dx, dz] of [[vx * DT, vz * DT], [vx * DT, 0], [0, vz * DT]]) {
    if (deep(c.x + dx, c.z + dz) > now) continue;
    c.x += dx;
    c.z += dz;
    return;
  }
}

/** Two drivers trade cars: model, health, armour, weapon, skills and whatever is stuck to them. Each stays where they are, as fast as they were, and what is about to come down on them still does. */
export function swapCars(a: CarState, b: CarState, tuning: Tuning): void {
  const dooms = [a, b].map((c) => c.effects.filter((e) => e.kind === 'doom'));
  for (const key of ['model', 'hp', 'armor', 'weapon', 'ammo', 'effects', 'slots'] as const) swapField(a, b, key);
  [a, b].forEach((c, i) => { c.effects = [...c.effects.filter((e) => e.kind !== 'doom'), ...dooms[i]]; });
  a.slots.forEach((slot, i) => {
    [slot.down, b.slots[i].down] = [b.slots[i].down, slot.down]; // the fingers stay with the driver
  });
  for (const c of [a, b]) calm(c, tuning);
}

function swapField<K extends keyof CarState>(a: CarState, b: CarState, key: K): void {
  [a[key], b[key]] = [b[key], a[key]];
}
