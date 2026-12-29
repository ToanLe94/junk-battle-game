import { firmAt, groundAt, march, overlap, type Arena } from './arena';
import { groundSpeed, type CarInput, type CarState } from './car';
import { controlled } from './effects';
import type { SimEvent } from './events';
import { wrapAngle } from './math';
import type { Tuning } from './tuning';

// `R` moves a stuck car to the nearest free spot (car-handling.md, 3.7).

const DISTANCES = [3, 4.5, 6, 8, 10];
/** 16 directions, the wanted one first, then alternating sides. */
const FAN = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8].map((k) => (k * Math.PI) / 8);
const WALL_GAP = 0.4;
const CAR_GAP = 0.5;
const DOME_GAP = 1;
/** Next to an abyss it needs so much floor around it. */
const EDGE_GAP = 1.5;
/** The nose should point at this much free road. */
const CLEAR_ROAD = 6;
/** Thin probe for "can I get there in a straight line". */
const PROBE_RADIUS = 0.3;

export interface Spot {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export function findFreeSpot(c: CarState, cars: CarState[], arena: Arena, domeRadius: number, tuning: Tuning): Spot | null {
  const { stepUpHeight, bodyHeight } = tuning.handling;
  const radius = tuning.cars[c.model].radius;
  const toCentre = (x: number, z: number, fallback: number) => (Math.hypot(x, z) > 0.5 ? Math.atan2(-x, -z) : fallback);
  const home = toCentre(c.x, c.z, c.yaw);

  for (const distance of DISTANCES) {
    for (const turn of FAN) {
      const p = march(arena, c, home + turn, distance, PROBE_RADIUS, stepUpHeight, bodyHeight);
      if (p.distance < distance - 1e-6) continue;
      if (p.y - groundAt(arena, p.x, p.z, p.y, stepUpHeight).y > 0.05) continue; // hanging over an edge
      if (Math.hypot(p.x, p.z) > Math.max(domeRadius - radius - DOME_GAP, 3)) continue;
      if (overlap(arena, p.x, p.z, p.y, radius + WALL_GAP, stepUpHeight, bodyHeight) > 0) continue;
      if (!firmAt(arena, p.x, p.z, p.y, radius + EDGE_GAP)) continue;
      const crowded = cars.some(
        (o) => o !== c && o.alive && Math.hypot(o.x - p.x, o.z - p.z) < radius + tuning.cars[o.model].radius + CAR_GAP,
      );
      if (crowded) continue;

      const aim = toCentre(p.x, p.z, home);
      const open = FAN.find(
        (k) => march(arena, p, aim + k, CLEAR_ROAD, radius, stepUpHeight, bodyHeight).distance > CLEAR_ROAD - 1e-6,
      );
      return { x: p.x, y: p.y, z: p.z, yaw: wrapAngle(aim + (open ?? 0)) };
    }
  }
  return null;
}

/** Put a car somewhere, standing still. */
export function placeCar(c: CarState, spot: Spot): void {
  c.x = spot.x;
  c.y = spot.y;
  c.z = spot.z;
  c.yaw = spot.yaw;
  c.vx = c.vy = c.vz = 0;
  c.steer = 0;
  c.drifting = false;
  c.charge = 0;
  c.slipTime = 0;
  c.grounded = true;
  c.airTime = 0;
  c.unstickTime = 0;
  c.teleports++;
}

/** Runs after movement: press, stand still for a moment, then move. Anything that disturbs the wait cancels it for free. */
export function stepUnstick(c: CarState, input: CarInput, cars: CarState[], arena: Arena, domeRadius: number, tuning: Tuning, events: SimEvent[]): void {
  if (c.unstickWait > 0) c.unstickWait--;
  const calm = c.grounded && c.slipTime === 0 && !controlled(c) && groundSpeed(c) < tuning.handling.unstickMaxSpeed;
  if (!calm) {
    c.unstickTime = 0;
    return;
  }
  if (c.unstickTime === 0) {
    if (input.unstick && c.unstickWait === 0) c.unstickTime = tuning.ticks.unstickDelay;
    return;
  }
  c.unstickTime--;
  if (c.unstickTime > 0) return;
  const spot = findFreeSpot(c, cars, arena, domeRadius, tuning);
  if (!spot) return;
  placeCar(c, spot);
  c.unstickWait = tuning.ticks.unstickCooldown;
  events.push({ type: 'unstick', car: c.id });
}
