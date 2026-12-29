import type { CarState } from './car';
import { hurt, type Point } from './damage';
import type { SimEvent } from './events';
import { rushOf } from './kit';
import { lerp } from './math';
import { impulse } from './moves';
import type { Handling, Tuning } from './tuning';

/** Two cars that met a moment ago. */
export interface RamPair {
  a: number;
  b: number;
  /** Ticks until these two can hurt each other by ramming again. */
  wait: number;
}

/** Section 3.6: what a car suffers. `own` and `other` are the parts of the closing speed that each car brings. */
export function ramDamage(closing: number, mass: number, otherMass: number, own: number, other: number, h: Handling): number {
  if (closing <= h.ramMinSpeed) return 0;
  const share = lerp(h.ramAttackerShare, 1, other / (own + other));
  return Math.min(h.ramDamageCap, h.ramDamagePerSpeed * (closing - h.ramMinSpeed) * Math.sqrt(otherMass / mass) * share);
}

/** A car that rushes is not stopped by other cars: when it meets one it weighs this many times as much. */
const FIRM = 20;

/**
 * `a` rushes, and `b`, which lies this way from it, is in its way. It flies off ahead of `a`, faster than that comes after it, or
 * to the side it is on. `closing` is how fast the two came at each other. Returns whether that is what has happened.
 */
function fling(a: CarState, b: CarState, nx: number, nz: number, closing: number, at: Point, tuning: Tuning, events: SimEvent[]): boolean {
  const skill = rushOf(a, tuning);
  if (!skill) return false;
  events.push({ type: 'slam', car: b.id, by: a.id, ...at });
  const { mass } = tuning.cars[b.model];
  const [fx, fz] = [Math.sin(a.yaw), Math.cos(a.yaw)];
  const side = nx * fz - nz * fx < 0 ? -1 : 1;
  const [dx, dz] = skill.apart ? [fz * side, -fx * side] : [nx, nz];
  const v = (skill.apart ? 0 : closing) + skill.push / mass;
  impulse(b, dx * v, skill.lift / mass, dz * v, skill.slip, tuning);
  hurt(b, skill.damage, a.id, 'ram', at, tuning, events);
  return true;
}

/** Ticks that a push counts for less than a hit. A bot does not take fright at one. */
const GENTLE = 20;

/**
 * Section 4.4: push two cars apart, trade speed by mass, and hurt both when they meet hard. `brink`: one can fall off this arena.
 * Then whoever has pushed a car last gets the credit when it does, also if that has not hurt.
 */
export function collideCars(a: CarState, b: CarState, pairs: RamPair[], tuning: Tuning, events: SimEvent[], brink = false): void {
  if (!a.alive || !b.alive) return;
  const h = tuning.handling;
  const specA = tuning.cars[a.model];
  const specB = tuning.cars[b.model];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const distance = Math.hypot(dx, dz);
  const depth = specA.radius + specB.radius - distance;
  if (depth <= 0 || Math.abs(a.y - b.y) >= h.bodyHeight) return;

  // Exactly on top of each other: part along the nose of the first car.
  const nx = distance > 1e-6 ? dx / distance : Math.sin(a.yaw);
  const nz = distance > 1e-6 ? dz / distance : Math.cos(a.yaw);
  const massA = specA.mass * (rushOf(a, tuning) ? FIRM : 1);
  const massB = specB.mass * (rushOf(b, tuning) ? FIRM : 1);
  const push = Math.min(depth, 2 * h.maxPushOutPerStep) / (massA + massB);
  a.x -= nx * push * massB;
  a.z -= nz * push * massB;
  b.x += nx * push * massA;
  b.z += nz * push * massA;

  const at = { x: a.x + nx * specA.radius, y: (a.y + b.y) / 2 + 1, z: a.z + nz * specA.radius };
  const again = pairs.some((p) => p.a === a.id && p.b === b.id);
  const wait = () => pairs.push({ a: a.id, b: b.id, wait: tuning.ticks.ramPair });

  const speedA = a.vx * nx + a.vz * nz;
  const speedB = b.vx * nx + b.vz * nz;
  const closing = Math.max(0, speedA - speedB);
  if (brink) for (const [c, by] of [[a, b], [b, a]]) Object.assign(c, { hitBy: by.id, hitTime: Math.max(c.hitTime, tuning.rules.creditTime - GENTLE) });
  // Whoever rushes does not have to run into anybody: a touch is enough, and it takes the place of everything that follows.
  const flung = !again && [fling(a, b, nx, nz, closing, at, tuning, events), fling(b, a, -nx, -nz, closing, at, tuning, events)].includes(true);
  if (flung) return void wait();
  if (closing === 0) return;

  const traded = ((1 + h.carRestitution) * closing) / (1 / massA + 1 / massB);
  a.vx -= (traded / massA) * nx;
  a.vz -= (traded / massA) * nz;
  b.vx += (traded / massB) * nx;
  b.vz += (traded / massB) * nz;
  if (closing <= h.ramMinSpeed) return;

  a.slipTime = Math.max(a.slipTime, tuning.ticks.bumpSlip);
  b.slipTime = Math.max(b.slipTime, tuning.ticks.bumpSlip);
  events.push({ type: 'bump', a: a.id, b: b.id, speed: closing, ...at });
  if (again) return;
  wait();
  const ownA = Math.max(0, speedA);
  const ownB = Math.max(0, -speedB);
  hurt(a, ramDamage(closing, specA.mass, specB.mass, ownA, ownB, h), b.id, 'ram', at, tuning, events);
  hurt(b, ramDamage(closing, specB.mass, specA.mass, ownB, ownA, h), a.id, 'ram', at, tuning, events);
}

/** Count down, and forget the pairs that may hurt each other again. */
export function stepPairs(pairs: RamPair[]): RamPair[] {
  return pairs.length === 0 ? pairs : pairs.filter((p) => --p.wait > 0);
}
