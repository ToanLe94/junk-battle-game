import { groundAt, type Arena, type Surface } from '../game/arena';
import { clamp } from '../game/math';

// How flat things lie on the ground: shadows, rings, waves and blots. In a crater, on a slope or on a bridge a level
// ring would be half buried, or hang in the air.

export type Point = { x: number; y: number; z: number };
/** A direction, one metre long. */
export type Way = { x: number; y: number; z: number };

/** How a flat shape has to be turned for its top to face this way: the `yaw` and `pitch` of a particle or a copy. */
export function facing({ x, y, z }: Way): { yaw: number; pitch: number } {
  const flat = Math.hypot(x, z);
  return flat < 1e-6 ? { yaw: 0, pitch: y < 0 ? Math.PI : 0 } : { yaw: Math.atan2(x, z), pitch: Math.atan2(-flat, y) };
}

/** How a flat shape has to be turned to lie on a slope. */
export const along = ({ gx, gz }: Omit<Surface, 'y'>): { yaw: number; pitch: number } => facing({ x: -gx, y: 1, z: -gz });

/** Whatever is no more than this far above a point still counts as the ground there. */
const STEP = 0.4;

/** The ground, bridge or box that something at this place falls on. */
export const below = (arena: Arena, { x, y, z }: Point): Surface => groundAt(arena, x, z, y, STEP);

/**
 * How high the ground is `dx, dz` metres away from a place, for something flat that lies there and follows it: down into
 * a hollow, up a ramp, but up no wall. null where the ground ends, as at the side of a bridge.
 */
export function beside(arena: Arena, x: number, z: number, ground: Surface, dx: number, dz: number): number | null {
  const expected = ground.y + ground.gx * dx + ground.gz * dz;
  const bend = STEP + 0.5 * Math.sqrt(dx * dx + dz * dz);
  let found = groundAt(arena, x + dx, z + dz, expected, bend);
  // Higher than it should be: a slope that begins on the way there, or a box, or the side of a ramp.
  if (found.y > expected + STEP && found.y - found.gx * dx - found.gz * dz > ground.y + STEP) {
    found = groundAt(arena, x + dx, z + dz, expected, STEP);
  }
  return found.y > expected - bend ? found.y : null;
}

/**
 * Lay a ring or a disc on the ground, `r` metres from its middle to its rim: how high up, and how turned. It tilts with
 * the ground, and rises until a hollow does not swallow its rim. Higher up in the air things stay level.
 */
export function lie(arena: Arena, { x, y, z }: Point, r: number): { y: number; yaw: number; pitch: number } {
  const ground = below(arena, { x, y, z });
  const near = clamp(1.2 - (y - ground.y), 0, 1);
  if (near === 0 || r <= 0) return { y, yaw: 0, pitch: 0 };
  const rim = COMPASS.map(([dx, dz]) => beside(arena, x, z, ground, r * dx, r * dz) ?? ground.y + r * (ground.gx * dx + ground.gz * dz));
  // The slope that fits all of the rim best.
  let gx = 0;
  let gz = 0;
  COMPASS.forEach(([dx, dz], i) => {
    gx += (rim[i] * dx) / (4 * r);
    gz += (rim[i] * dz) / (4 * r);
  });
  const lift = Math.max(0, ...COMPASS.map(([dx, dz], i) => rim[i] - ground.y - r * (gx * dx + gz * dz)));
  return { y: y + near * Math.min(lift, r / 2), ...along({ gx: near * gx, gz: near * gz }) };
}

const COMPASS = [0, 1, 2, 3, 4, 5, 6, 7].map((i): [dx: number, dz: number] => [Math.sin((i * Math.PI) / 4), Math.cos((i * Math.PI) / 4)]);
