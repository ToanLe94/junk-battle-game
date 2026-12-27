import type { CarState } from './car';
import { hurt } from './damage';
import type { SimEvent } from './events';
import { lerp } from './math';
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

/** Section 4.4: push two cars apart, trade speed by mass, and hurt both when they meet hard. */
export function collideCars(a: CarState, b: CarState, pairs: RamPair[], tuning: Tuning, events: SimEvent[]): void {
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
  const push = Math.min(depth, 2 * h.maxPushOutPerStep) / (specA.mass + specB.mass);
  a.x -= nx * push * specB.mass;
  a.z -= nz * push * specB.mass;
  b.x += nx * push * specA.mass;
  b.z += nz * push * specA.mass;

  const speedA = a.vx * nx + a.vz * nz;
  const speedB = b.vx * nx + b.vz * nz;
  const closing = speedA - speedB;
  if (closing <= 0) return;
  const impulse = ((1 + h.carRestitution) * closing) / (1 / specA.mass + 1 / specB.mass);
  a.vx -= (impulse / specA.mass) * nx;
  a.vz -= (impulse / specA.mass) * nz;
  b.vx += (impulse / specB.mass) * nx;
  b.vz += (impulse / specB.mass) * nz;
  if (closing <= h.ramMinSpeed) return;

  a.slipTime = Math.max(a.slipTime, tuning.ticks.bumpSlip);
  b.slipTime = Math.max(b.slipTime, tuning.ticks.bumpSlip);
  const at = { x: a.x + nx * specA.radius, y: (a.y + b.y) / 2 + 1, z: a.z + nz * specA.radius };
  events.push({ type: 'bump', a: a.id, b: b.id, speed: closing, ...at });

  // The speed of a dash moves cars, but it hurts no more than driving flat out.
  let ownA = Math.max(0, speedA);
  let ownB = Math.max(0, -speedB);
  if (a.dashTime > 0) ownA = Math.min(ownA, specA.topSpeed);
  if (b.dashTime > 0) ownB = Math.min(ownB, specB.topSpeed);
  const counted = closing - (Math.max(0, speedA) - ownA) - (Math.max(0, -speedB) - ownB);
  if (counted <= h.ramMinSpeed || pairs.some((p) => p.a === a.id && p.b === b.id)) return;
  pairs.push({ a: a.id, b: b.id, wait: tuning.ticks.ramPair });
  hurt(a, ramDamage(counted, specA.mass, specB.mass, ownA, ownB, h), b.id, 'ram', at, tuning.rules, events);
  hurt(b, ramDamage(counted, specB.mass, specA.mass, ownB, ownA, h), a.id, 'ram', at, tuning.rules, events);
}

/** Count down, and forget the pairs that may hurt each other again. */
export function stepPairs(pairs: RamPair[]): RamPair[] {
  return pairs.length === 0 ? pairs : pairs.filter((p) => --p.wait > 0);
}
