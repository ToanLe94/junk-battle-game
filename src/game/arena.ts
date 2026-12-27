import arenasJson from '../../data/arenas.json';
import { DEG, clamp } from './math';
import type { Knob } from './tuning';

// The shapes a car can drive on or hit (car-handling.md, 3.11). Visible models never take part.
// A shape's yaw is in degrees in the JSON and in radians here. yaw 0 faces +z, positive turns right.

export interface Bowl {
  x: number;
  z: number;
  radius: number;
  depth: number;
}

export type SolidKind = 'ramp' | 'deck' | 'box' | 'pillar';

export interface Solid {
  kind: SolidKind;
  x: number;
  z: number;
  yaw: number;
  sin: number;
  cos: number;
  /** Across `yaw`. 0 for pillars. */
  width: number;
  /** Along `yaw`. A ramp climbs from 0 to `height` in this direction. 0 for pillars. */
  length: number;
  /** Pillars only. */
  radius: number;
  /** Height of the top above the flat ground. */
  height: number;
  /** Height of the underside. Above 0 only for decks. */
  base: number;
  /** A blink passes through it. */
  thin: boolean;
  /** Pushes the camera closer instead of fading out. */
  blocksCamera: boolean;
}

export interface Arena {
  id: string;
  name: string;
  gravity: number;
  /** The outer wall: solid and infinitely high. */
  radius: number;
  bowls: Bowl[];
  solids: Solid[];
  spawns: { x: number; z: number; yaw: number }[];
  /** Where items land. */
  pads: { x: number; z: number }[];
}

interface SolidData {
  kind: string;
  x: number;
  z: number;
  height: number;
  yaw?: number;
  width?: number;
  length?: number;
  radius?: number;
  thick?: number;
  rampAngle?: number;
  thin?: boolean;
  blocksCamera?: boolean;
}

export interface ArenaData {
  name: string;
  gravity: Knob;
  radius: number;
  spawn: { count: number; radius: number };
  pads?: { x: number; z: number }[];
  bowls: Bowl[];
  solids: SolidData[];
}

export const arenaData: Record<string, ArenaData> = arenasJson;

function buildSolid(d: SolidData, kind: SolidKind, x = d.x, z = d.z, yaw = (d.yaw ?? 0) * DEG, length = d.length ?? 0): Solid {
  return {
    kind,
    x,
    z,
    yaw,
    sin: Math.sin(yaw),
    cos: Math.cos(yaw),
    width: d.width ?? 0,
    length,
    radius: d.radius ?? 0,
    height: d.height,
    base: kind === 'deck' ? d.height - (d.thick ?? 0) : 0,
    thin: d.thin ?? false,
    blocksCamera: d.blocksCamera ?? false,
  };
}

/** A bridge is shorthand for a deck with a ramp at each end. */
function buildBridge(d: SolidData): Solid[] {
  const deck = buildSolid(d, 'deck');
  const rampLength = d.height / Math.tan((d.rampAngle ?? 20) * DEG);
  const offset = deck.length / 2 + rampLength / 2;
  return [
    deck,
    buildSolid(d, 'ramp', d.x - deck.sin * offset, d.z - deck.cos * offset, deck.yaw, rampLength),
    buildSolid(d, 'ramp', d.x + deck.sin * offset, d.z + deck.cos * offset, deck.yaw + Math.PI, rampLength),
  ];
}

export function buildArena(id: string, data: ArenaData = arenaData[id]): Arena {
  const { count, radius } = data.spawn;
  return {
    id,
    name: data.name,
    gravity: data.gravity.value,
    radius: data.radius,
    bowls: data.bowls,
    solids: data.solids.flatMap((d) => (d.kind === 'bridge' ? buildBridge(d) : [buildSolid(d, d.kind as SolidKind)])),
    spawns: Array.from({ length: count }, (_, i) => {
      const a = (i / count) * 2 * Math.PI;
      return { x: radius * Math.sin(a), z: radius * Math.cos(a), yaw: a + Math.PI };
    }),
    pads: data.pads ?? [],
  };
}

// --- height queries ---
// These run for every step of every ray, so they use this instead of Math.hypot, which is several times slower.

const length2 = (x: number, z: number): number => Math.sqrt(x * x + z * z);

/** Height and gradient of a surface. */
export interface Surface {
  y: number;
  gx: number;
  gz: number;
}

/** Position of a point in a solid's own axes: `lx` across, `lz` along its yaw. */
export function toLocal(s: Solid, x: number, z: number): [lx: number, lz: number] {
  const dx = x - s.x;
  const dz = z - s.z;
  return [dx * s.cos - dz * s.sin, dx * s.sin + dz * s.cos];
}

/** The bare ground: flat, with bowls. */
export function terrainAt(arena: Arena, x: number, z: number): Surface {
  let y = 0;
  let gx = 0;
  let gz = 0;
  for (const b of arena.bowls) {
    const dx = x - b.x;
    const dz = z - b.z;
    const d = length2(dx, dz);
    if (d >= b.radius) continue;
    const k = Math.PI / b.radius;
    y -= (b.depth / 2) * (1 + Math.cos(k * d));
    if (d > 1e-6) {
      const slope = (b.depth / 2) * k * Math.sin(k * d);
      gx += (slope * dx) / d;
      gz += (slope * dz) / d;
    }
  }
  return { y, gx, gz };
}

/** Height of a solid's top at a point given in its own axes. */
const topAt = (s: Solid, lz: number): number => (s.kind === 'ramp' ? ((lz + s.length / 2) * s.height) / s.length : s.height);

/** Is the point above or below the footprint of the solid? */
export function covers(s: Solid, x: number, z: number): boolean {
  if (s.kind === 'pillar') return length2(x - s.x, z - s.z) <= s.radius;
  const [lx, lz] = toLocal(s, x, z);
  return Math.abs(lx) <= s.width / 2 && Math.abs(lz) <= s.length / 2;
}

/** The highest surface a car at height `y` can stand on: nothing more than `stepUp` above it counts. */
export function groundAt(arena: Arena, x: number, z: number, y: number, stepUp: number): Surface {
  let best = terrainAt(arena, x, z);
  for (const s of arena.solids) {
    if (!covers(s, x, z)) continue;
    let top = s.height;
    let gx = 0;
    let gz = 0;
    if (s.kind === 'ramp') {
      const k = s.height / s.length;
      top = topAt(s, toLocal(s, x, z)[1]);
      gx = s.sin * k;
      gz = s.cos * k;
    }
    if (top <= y + stepUp && top > best.y) best = { y: top, gx, gz };
  }
  return best;
}

// --- contact queries ---

/** How a circle touches a solid. `nx, nz` points out of the solid, `depth` is how far it is inside. */
export interface Contact {
  nx: number;
  nz: number;
  depth: number;
}

/**
 * Contact between a car-shaped cylinder (feet at `y`) and the sides of a solid, or null.
 * A solid the car stands on, or drives under, does not count.
 */
export function touch(s: Solid, x: number, z: number, y: number, radius: number, stepUp: number, bodyHeight: number): Contact | null {
  if (s.kind === 'pillar') {
    if (s.height <= y + stepUp || s.base >= y + bodyHeight) return null;
    const dx = x - s.x;
    const dz = z - s.z;
    const d = length2(dx, dz);
    const depth = s.radius + radius - d;
    if (depth <= 0) return null;
    return d > 1e-6 ? { nx: dx / d, nz: dz / d, depth } : { nx: 1, nz: 0, depth };
  }

  const [lx, lz] = toLocal(s, x, z);
  const px = clamp(lx, -s.width / 2, s.width / 2);
  const pz = clamp(lz, -s.length / 2, s.length / 2);
  if (topAt(s, pz) <= y + stepUp || s.base >= y + bodyHeight) return null;

  const ex = lx - px;
  const ez = lz - pz;
  const d = length2(ex, ez);
  if (d >= radius) return null;

  let nlx: number;
  let nlz: number;
  let depth: number;
  if (d > 1e-6) {
    nlx = ex / d;
    nlz = ez / d;
    depth = radius - d;
  } else {
    // The centre is inside the footprint: leave through the nearest side.
    const outX = s.width / 2 - Math.abs(lx);
    const outZ = s.length / 2 - Math.abs(lz);
    if (outX < outZ) {
      nlx = Math.sign(lx) || 1;
      nlz = 0;
      depth = outX + radius;
    } else {
      nlx = 0;
      nlz = Math.sign(lz) || 1;
      depth = outZ + radius;
    }
  }
  return { nx: nlx * s.cos + nlz * s.sin, nz: -nlx * s.sin + nlz * s.cos, depth };
}

/** How deep a cylinder is inside the worst obstacle or the outer wall. Zero or less means it is free. */
export function overlap(
  arena: Arena, x: number, z: number, y: number, radius: number, stepUp: number, bodyHeight: number, skipThin = false,
): number {
  let worst = length2(x, z) + radius - arena.radius;
  for (const s of arena.solids) {
    if (skipThin && s.thin) continue;
    const c = touch(s, x, z, y, radius, stepUp, bodyHeight);
    if (c && c.depth > worst) worst = c.depth;
  }
  return worst;
}

export interface March {
  x: number;
  z: number;
  y: number;
  /** Distance covered before something solid got in the way. */
  distance: number;
}

/** Walk a straight line over the ground and stop before the first obstacle. */
export function march(
  arena: Arena,
  from: { x: number; z: number; y: number },
  yaw: number,
  distance: number,
  radius: number,
  stepUp: number,
  bodyHeight: number,
  stride = 0.25,
  skipThin = false,
): March {
  let { x, z, y } = from;
  let done = 0;
  while (done < distance - 1e-9) {
    const step = Math.min(stride, distance - done);
    const nx = x + Math.sin(yaw) * step;
    const nz = z + Math.cos(yaw) * step;
    const ground = groundAt(arena, nx, nz, y, stepUp).y;
    if (overlap(arena, nx, nz, Math.max(ground, y - stepUp), radius, stepUp, bodyHeight, skipThin) > 0) break;
    x = nx;
    z = nz;
    if (y - ground <= stepUp) y = ground; // otherwise there is a drop here: keep the height
    done += step;
  }
  return { x, z, y, distance: done };
}

// --- rays ---

/** Is a point inside something solid, or below the ground? */
export function isSolidAt(arena: Arena, x: number, y: number, z: number): boolean {
  if (length2(x, z) >= arena.radius) return true;
  if (y <= 0 && y <= terrainAt(arena, x, z).y) return true; // bowls only go down
  for (const s of arena.solids) {
    if (y < s.base || y > s.height || !covers(s, x, z)) continue;
    if (s.kind !== 'ramp' || y <= topAt(s, toLocal(s, x, z)[1])) return true;
  }
  return false;
}

/** Distance along a unit direction to the first solid thing, or Infinity when there is none within `max`. */
export function castRay(
  arena: Arena,
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  max: number,
): number {
  const stride = 0.4;
  for (let free = 0; free < max; ) {
    let hit = Math.min(free + stride, max); // the last look is always at the very end
    if (!isSolidAt(arena, ox + dx * hit, oy + dy * hit, oz + dz * hit)) {
      free = hit;
      continue;
    }
    for (let i = 0; i < 6; i++) {
      const mid = (free + hit) / 2;
      if (isSolidAt(arena, ox + dx * mid, oy + dy * mid, oz + dz * mid)) hit = mid;
      else free = mid;
    }
    return hit;
  }
  return Infinity;
}

/** Distance along a unit direction to an upright cylinder standing at (x, y, z), or Infinity. */
export function rayToCylinder(
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  x: number, y: number, z: number,
  radius: number, height: number,
): number {
  const px = ox - x;
  const pz = oz - z;
  const a = dx * dx + dz * dz;
  const b = px * dx + pz * dz;
  const outside = px * px + pz * pz - radius * radius;
  const disc = b * b - a * outside;
  if (a < 1e-9 || disc < 0) return Infinity; // nobody aims straight up or down
  const root = Math.sqrt(disc);
  const near = Math.max(0, (-b - root) / a);
  const far = (-b + root) / a;
  if (far < 0) return Infinity;
  const yNear = oy + dy * near - y;
  if (yNear >= 0 && yNear <= height) return near;
  // It may come in through the roof, or from below through the floor.
  if (Math.abs(dy) < 1e-9) return Infinity;
  const through = ((yNear > height ? height : 0) + y - oy) / dy;
  return through >= near && through <= far ? through : Infinity;
}
