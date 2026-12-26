import { groundAt, march, overlap, type Arena } from './arena';
import { calm, groundSpeed, type CarState } from './car';
import { control } from './effects';
import { DT, toTicks } from './math';
import type { Tuning } from './tuning';

// The ways a skill may move a car (car-handling.md, 3.10). Skills never touch position or speed themselves.

/** Below this share of the dash speed, something was in the way. */
const DASH_BLOCKED = 0.9;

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
  c.dashTime = 0;
}

/** Throw a car straight up so that it stays in the air for exactly this long, whatever the gravity. */
export function launch(c: CarState, seconds: number, arena: Arena, tuning: Tuning): boolean {
  if (!control(c, 'launch', toTicks(seconds))) return false;
  lift(c, (arena.gravity * seconds) / 2, tuning);
  return true;
}

/** Hop this high and this far along the nose, whatever the gravity and the speed before. */
export function jump(c: CarState, height: number, distance: number, arena: Arena, tuning: Tuning): void {
  const seconds = 2 * Math.sqrt((2 * height) / arena.gravity);
  c.vx = (Math.sin(c.yaw) * distance) / seconds;
  c.vz = (Math.cos(c.yaw) * distance) / seconds;
  c.vy = 0;
  c.drifting = false;
  c.charge = 0;
  lift(c, (arena.gravity * seconds) / 2, tuning);
}

/** Shoot forward along the nose. */
export function dash(c: CarState, distance: number, tuning: Tuning): void {
  calm(c, tuning);
  c.dashTime = toTicks(distance / tuning.handling.dashSpeed);
  c.dashYaw = c.yaw;
}

/** Call after the cars have met: a dash ends early against a wall or a car, and leaves at the top speed at most. */
export function settleDash(c: CarState, tuning: Tuning): void {
  if (c.dashTime === 0) return;
  const speed = groundSpeed(c);
  c.dashTime = speed < tuning.handling.dashSpeed * DASH_BLOCKED ? 0 : c.dashTime - 1;
  if (c.dashTime > 0 || speed === 0) return;
  const k = Math.min(1, tuning.cars[c.model].topSpeed / speed);
  c.vx *= k;
  c.vz *= k;
}

/** Be somewhere else at once, straight ahead. Passes cars and thin fences; other things stop it. Returns the distance. */
export function blink(c: CarState, distance: number, cars: CarState[], arena: Arena, tuning: Tuning): number {
  const { stepUpHeight, bodyHeight } = tuning.handling;
  const { radius } = tuning.cars[c.model];
  const yaw = groundSpeed(c) > 1 ? Math.atan2(c.vx, c.vz) : c.yaw;
  const stride = 0.25;
  let at = { x: c.x, y: c.y, z: c.z };
  let best = null;
  for (let done = stride; done <= distance + 1e-9; done += stride) {
    const next = march(arena, at, yaw, stride, radius, stepUpHeight, bodyHeight, stride, true);
    if (next.distance < stride - 1e-9) break;
    at = next;
    // It may pass through a thin fence or a car, but not stop inside one.
    if (overlap(arena, at.x, at.z, at.y, radius, stepUpHeight, bodyHeight) > 0) continue;
    const taken = cars.some((o) =>
      o !== c && o.alive && Math.abs(o.y - at.y) < bodyHeight && Math.hypot(o.x - at.x, o.z - at.z) < radius + tuning.cars[o.model].radius);
    if (!taken) best = { ...at, distance: done };
  }
  if (!best) return 0;
  c.x = best.x;
  c.y = best.y;
  c.z = best.z;
  c.teleports++;
  if (best.y - groundAt(arena, best.x, best.z, best.y, stepUpHeight).y > stepUpHeight) {
    c.grounded = false;
    c.vy = 0;
    c.airTime = tuning.ticks.coyote;
  }
  return best.distance;
}

/** Carry a car along at this speed (m/s) for one tick without changing its own speed. */
export function drag(c: CarState, vx: number, vz: number): void {
  c.x += vx * DT;
  c.z += vz * DT;
}

/** Two drivers trade cars: model, health, skills and whatever is stuck to them. Each stays where they are, as fast as they were. */
export function swapCars(a: CarState, b: CarState, tuning: Tuning): void {
  for (const key of ['model', 'hp', 'effects', 'slots', 'lockTime'] as const) swapField(a, b, key);
  a.slots.forEach((slot, i) => {
    [slot.down, b.slots[i].down] = [b.slots[i].down, slot.down]; // the fingers stay with the driver
  });
  for (const c of [a, b]) calm(c, tuning);
}

function swapField<K extends keyof CarState>(a: CarState, b: CarState, key: K): void {
  [a[key], b[key]] = [b[key], a[key]];
}
