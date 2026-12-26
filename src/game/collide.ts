import type { CarState } from './car';
import type { SimEvent } from './events';
import type { Tuning } from './tuning';

/** Section 4.4: push two cars apart and trade speed by mass. Damage comes in milestone 2. */
export function collideCars(a: CarState, b: CarState, tuning: Tuning, events: SimEvent[]): void {
  if (!a.alive || !b.alive || a.ghost || b.ghost) return;
  const h = tuning.handling;
  if (Math.abs(a.y - b.y) >= h.bodyHeight) return;

  const specA = tuning.cars[a.model];
  const specB = tuning.cars[b.model];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const distance = Math.hypot(dx, dz);
  const depth = specA.radius + specB.radius - distance;
  if (depth <= 0) return;
  // Exactly on top of each other: part along the nose of the first car.
  const nx = distance > 1e-6 ? dx / distance : Math.sin(a.yaw);
  const nz = distance > 1e-6 ? dz / distance : Math.cos(a.yaw);

  const push = Math.min(depth, 2 * h.maxPushOutPerStep) / (specA.mass + specB.mass);
  a.x -= nx * push * specB.mass;
  a.z -= nz * push * specB.mass;
  b.x += nx * push * specA.mass;
  b.z += nz * push * specA.mass;

  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (closing <= 0) return;
  const impulse = ((1 + h.carRestitution) * closing) / (1 / specA.mass + 1 / specB.mass);
  a.vx -= (impulse / specA.mass) * nx;
  a.vz -= (impulse / specA.mass) * nz;
  b.vx += (impulse / specB.mass) * nx;
  b.vz += (impulse / specB.mass) * nz;

  if (closing <= h.ramMinSpeed) return;
  a.slipTime = Math.max(a.slipTime, tuning.ticks.bumpSlip);
  b.slipTime = Math.max(b.slipTime, tuning.ticks.bumpSlip);
  events.push({
    type: 'bump', a: a.id, b: b.id, speed: closing,
    x: a.x + nx * specA.radius, y: (a.y + b.y) / 2, z: a.z + nz * specA.radius,
  });
}
