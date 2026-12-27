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
  /** Height of the raised rim around it, if it has one. */
  lip?: number;
}

/** A ring-shaped wall of ground: `height` metres high on the circle, gone `inside` metres towards its middle and `outside` metres away from it. */
export interface Ridge {
  x: number;
  z: number;
  radius: number;
  height: number;
  inside: number;
  outside: number;
}

/** The ground rises towards the outer wall between these two distances from the middle. */
export interface Bank {
  from: number;
  to: number;
  height: number;
}

/** The shape of the bare ground. */
export interface Land {
  bowls: Bowl[];
  ridges: Ridge[];
  bank: Bank | null;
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
  /** Along `yaw`. A ramp climbs from `foot` to `height` in this direction. 0 for pillars. */
  length: number;
  /** Pillars only. */
  radius: number;
  /** Height of the top, counted from the flat ground. */
  height: number;
  /** Ramps only: height of the top at the low end. */
  foot: number;
  /** Height of the underside. -Infinity for whatever stands on the ground. */
  base: number;
  /** A blink passes through it. */
  thin: boolean;
  /** A lattice: it stops cars, but shots and eyes pass through. */
  open: boolean;
  /** So big that the camera would get inside: it pushes the camera closer to the car. */
  blocksCamera: boolean;
  /** Which thing of the arena it belongs to: a place in its list of things, or -1. */
  thing: number;
}

export interface Arena extends Land {
  id: string;
  name: string;
  gravity: number;
  /** The outer wall: solid and infinitely high. */
  radius: number;
  /** No ground is higher than this. */
  crest: number;
  solids: Solid[];
  /** How many things those solids belong to. */
  things: number;
  spawns: { x: number; z: number; yaw: number }[];
  /** Where items land. */
  pads: { x: number; z: number }[];
  grid: Grid;
}

interface SolidData {
  /** One of SolidKind, or 'bridge': a deck with a ramp at each end. */
  kind: string;
  height: number;
  x?: number;
  z?: number;
  yaw?: number;
  width?: number;
  length?: number;
  radius?: number;
  /** Boxes and pillars that do not reach the ground: the height of their underside. */
  base?: number;
  thick?: number;
  thin?: boolean;
  blocksCamera?: boolean;
  // Bridges only: the slope at its ends, whether it is solid below, the height of the rails along its sides, and the
  // pairs of legs under its deck.
  rampAngle?: number;
  closed?: boolean;
  rails?: number;
  legs?: number;
}

export interface ArenaData {
  name: string;
  gravity: Knob;
  radius: number;
  /** Everybody starts equally far from the middle: `count` cars spread evenly, or one at each of the `bearings` (degrees, 0 is north). */
  spawn: { radius: number; count?: number; bearings?: number[] };
  pads?: { x: number; z: number }[];
  bowls: Bowl[];
  ridges?: Ridge[];
  bank?: Bank;
  /** Single shapes. */
  solids?: SolidData[];
  /** What a thing is made of, in its own axes (x to its right, z ahead) and from the ground it stands on. */
  shapes?: Record<string, SolidData[]>;
  /** Things with a `look` from `shapes`. `size` makes one bigger or smaller. */
  things?: { look: string; x: number; z: number; yaw?: number; size?: number }[];
}

export const arenaData: Record<string, ArenaData> = arenasJson;

/** Where something stands and what it belongs to. `yaw` is in radians, `lift` is the height of the ground there. */
interface Place {
  x: number;
  z: number;
  yaw: number;
  lift: number;
  size: number;
  thing: number;
}

const NOWHERE: Place = { x: 0, z: 0, yaw: 0, lift: 0, size: 1, thing: -1 };

/** A place given in the axes of another one. */
function within(p: Place, x: number, z: number, yaw = 0): Place {
  const sin = Math.sin(p.yaw);
  const cos = Math.cos(p.yaw);
  return { ...p, x: p.x + (x * cos + z * sin) * p.size, z: p.z + (z * cos - x * sin) * p.size, yaw: p.yaw + yaw };
}

function buildSolid(d: SolidData, kind: SolidKind, at: Place, foot = 0): Solid {
  const { x, z, yaw, lift, size, thing } = at;
  const under = kind === 'deck' ? d.height - (d.thick ?? 0) : d.base;
  return {
    kind,
    x,
    z,
    yaw,
    sin: Math.sin(yaw),
    cos: Math.cos(yaw),
    width: (d.width ?? 0) * size,
    length: (d.length ?? 0) * size,
    radius: (d.radius ?? 0) * size,
    height: d.height * size + lift,
    foot: kind === 'ramp' ? foot * size + lift : 0,
    base: under === undefined ? -Infinity : under * size + lift,
    thin: d.thin ?? false,
    open: false,
    blocksCamera: d.blocksCamera ?? false,
    thing,
  };
}

const RAIL_WIDTH = 0.3;
const LEG_RADIUS = 0.3;

/** A bridge is shorthand for a deck with a ramp at each end, and for its rails and legs. */
function buildBridge(d: SolidData, at: Place): Solid[] {
  const { width = 0, length = 0, height, thick = 0, rails = 0, legs = 0 } = d;
  const run = height / Math.tan((d.rampAngle ?? 20) * DEG);
  const offset = length / 2 + run / 2;
  const slopes = [within(at, 0, -offset), within(at, 0, offset, Math.PI)];
  const slope = { ...d, length: run };
  const solids = [buildSolid(d, d.closed ? 'box' : 'deck', at), ...slopes.map((p) => buildSolid(slope, 'ramp', p))];
  for (const side of [-1, 1]) {
    if (rails > 0) {
      const x = side * (width / 2 - RAIL_WIDTH / 2);
      const rail = { width: RAIL_WIDTH, height: height + rails };
      solids.push(
        { ...buildSolid({ ...d, ...rail, base: height - thick }, 'box', within(at, x, 0)), open: true },
        ...slopes.map((p) => ({ ...buildSolid({ ...slope, ...rail }, 'ramp', within(p, x, 0), rails), open: true })),
      );
    }
    for (let i = 0; i < legs; i++) {
      const leg = { ...d, width: 0, length: 0, radius: LEG_RADIUS, height: height - thick, thin: true };
      solids.push(buildSolid(leg, 'pillar', within(at, side * (width / 2 - LEG_RADIUS), length * (i / (legs - 1) - 0.5))));
    }
  }
  return solids;
}

function build(d: SolidData, at: Place): Solid[] {
  const place = within(at, d.x ?? 0, d.z ?? 0, (d.yaw ?? 0) * DEG);
  return d.kind === 'bridge' ? buildBridge(d, place) : [buildSolid(d, d.kind as SolidKind, place)];
}

/** Half the width of the raised rim around a bowl. */
const LIP = 2;

export function buildArena(id: string, data: ArenaData = arenaData[id]): Arena {
  const { radius, count = 0, bearings } = data.spawn;
  const starts = bearings?.map((b) => b * DEG) ?? Array.from({ length: count }, (_, i) => (i / count) * 2 * Math.PI);
  const { bowls, solids = [], shapes = {}, things = [] } = data;
  const lips = bowls.filter((b) => b.lip).map(({ x, z, radius, lip = 0 }): Ridge => ({ x, z, radius, height: lip, inside: LIP, outside: LIP }));
  const land: Land = { bowls, ridges: [...(data.ridges ?? []), ...lips], bank: data.bank ?? null };
  const all = [
    ...solids.flatMap((d) => build(d, NOWHERE)),
    ...things.flatMap(({ look, x, z, yaw = 0, size = 1 }, thing) => {
      const at: Place = { x, z, yaw: yaw * DEG, lift: terrainAt(land, x, z).y, size, thing };
      return shapes[look].flatMap((d) => build(d, at));
    }),
  ];
  return {
    id,
    name: data.name,
    gravity: data.gravity.value,
    radius: data.radius,
    ...land,
    crest: land.ridges.reduce((sum, r) => sum + r.height, land.bank?.height ?? 0),
    solids: all,
    things: things.length,
    spawns: starts.map((a) => ({ x: radius * Math.sin(a), z: radius * Math.cos(a), yaw: a + Math.PI })),
    pads: data.pads ?? [],
    grid: buildGrid(all),
  };
}

// --- which solids are near ---
// An arena has a hundred solids, and the rules ask about them thousands of times a second. So every square of the
// arena knows its own.

/** `on` has the solids above or below a square, `near` those within REACH of it. Both are in the order of `Arena.solids`. */
interface Grid {
  x: number;
  z: number;
  columns: number;
  rows: number;
  on: Solid[][];
  near: Solid[][];
}

const SQUARE = 4;
/** Further than any car, and any look around a point, reaches. */
export const REACH = 3;
const NONE: Solid[] = [];

function buildGrid(solids: Solid[]): Grid {
  const size = (s: Solid) => (s.kind === 'pillar' ? s.radius : Math.hypot(s.width, s.length) / 2) + REACH + SQUARE;
  const x = Math.min(0, ...solids.map((s) => s.x - size(s)));
  const z = Math.min(0, ...solids.map((s) => s.z - size(s)));
  const columns = Math.ceil((Math.max(0, ...solids.map((s) => s.x + size(s))) - x) / SQUARE);
  const rows = Math.ceil((Math.max(0, ...solids.map((s) => s.z + size(s))) - z) / SQUARE);
  /** Everything within `reach` of a square. A little more than that: the square counts as a circle around it. */
  const lists = (reach: number) => Array.from({ length: columns * rows }, (_, i) => {
    const cx = x + ((i % columns) + 0.5) * SQUARE;
    const cz = z + (Math.floor(i / columns) + 0.5) * SQUARE;
    const found = solids.filter((s) => gap(s, cx, cz) <= reach + SQUARE * Math.SQRT1_2);
    return found.length > 0 ? found : NONE;
  });
  return { x, z, columns, rows, on: lists(0), near: lists(REACH) };
}

/** How far a point is from the footprint of a solid. */
function gap(s: Solid, x: number, z: number): number {
  if (s.kind === 'pillar') return Math.max(0, Math.hypot(x - s.x, z - s.z) - s.radius);
  const [lx, lz] = toLocal(s, x, z);
  return Math.hypot(Math.max(0, Math.abs(lx) - s.width / 2), Math.max(0, Math.abs(lz) - s.length / 2));
}

function lookUp({ x, z, columns, rows }: Grid, lists: Solid[][], px: number, pz: number): Solid[] {
  const i = Math.floor((px - x) / SQUARE);
  const j = Math.floor((pz - z) / SQUARE);
  return i >= 0 && j >= 0 && i < columns && j < rows ? lists[j * columns + i] : NONE;
}

/** All solids that may lie above or below a point, and a few more. */
export const solidsOn = ({ grid }: Arena, x: number, z: number): Solid[] => lookUp(grid, grid.on, x, z);

/** All solids within REACH of a point, and a few more. */
export const solidsNear = ({ grid }: Arena, x: number, z: number): Solid[] => lookUp(grid, grid.near, x, z);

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

/** The bare ground: flat, with bowls and ridges, and a bank at the edge. tools/arena/moon.py has the same sums. */
export function terrainAt({ bowls, ridges, bank }: Land, x: number, z: number): Surface {
  let y = 0;
  let gx = 0;
  let gz = 0;
  for (const b of bowls) {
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
  for (const r of ridges) {
    const dx = x - r.x;
    const dz = z - r.z;
    const d = length2(dx, dz);
    const width = d < r.radius ? r.inside : r.outside;
    const t = (d - r.radius) / width; // 0 on the crest, 1 where the ridge ends
    if (t <= -1 || t >= 1) continue;
    const k = 1 - t * t;
    y += r.height * k * k;
    if (d > 1e-6) {
      const slope = (-4 * t * k * r.height) / width;
      gx += (slope * dx) / d;
      gz += (slope * dz) / d;
    }
  }
  if (bank) {
    const d = length2(x, z);
    if (d > bank.from) {
      const wide = bank.to - bank.from;
      const t = Math.min(1, (d - bank.from) / wide);
      y += bank.height * t * t * (3 - 2 * t);
      const slope = (6 * bank.height * t * (1 - t)) / wide;
      gx += (slope * x) / d;
      gz += (slope * z) / d;
    }
  }
  return { y, gx, gz };
}

/** How much a ramp rises with every metre. */
const steepness = (s: Solid): number => (s.height - s.foot) / s.length;

/** Height of a solid's top at a point given in its own axes. */
export const topAt = (s: Solid, lz: number): number =>
  (s.kind === 'ramp' ? s.foot + ((lz + s.length / 2) * (s.height - s.foot)) / s.length : s.height);

/** Is the point above or below the footprint of the solid? */
export function covers(s: Solid, x: number, z: number): boolean {
  if (s.kind === 'pillar') return length2(x - s.x, z - s.z) <= s.radius;
  const [lx, lz] = toLocal(s, x, z);
  return Math.abs(lx) <= s.width / 2 && Math.abs(lz) <= s.length / 2;
}

/** The highest surface a car at height `y` can stand on: nothing more than `stepUp` above it counts. */
export function groundAt(arena: Arena, x: number, z: number, y: number, stepUp: number): Surface {
  let best = terrainAt(arena, x, z);
  for (const s of solidsOn(arena, x, z)) {
    if (!covers(s, x, z)) continue;
    let top = s.height;
    let gx = 0;
    let gz = 0;
    if (s.kind === 'ramp') {
      const k = steepness(s);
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

/** What a car with its feet at height `y` drives on: the slope of the ground goes with it while its wheels are near it. */
export function footing(arena: Arena, x: number, z: number, y: number, stepUp: number): Surface {
  const ground = groundAt(arena, x, z, y, stepUp);
  return y - ground.y <= stepUp ? { y, gx: ground.gx, gz: ground.gz } : { y, gx: 0, gz: 0 };
}

/** How much higher than a car its slope is, so many metres away. Downhill does not count. */
const climb = ({ gx, gz }: Surface, dx: number, dz: number): number => Math.max(0, gx * dx + gz * dz);

/**
 * Contact between a car-shaped cylinder and the sides of a solid, or null. A solid the car stands on, or drives under,
 * does not count. Nor does one whose top the slope it drives on, its `feet`, leads up to: a deck at the end of a ramp.
 */
export function touch(s: Solid, x: number, z: number, feet: Surface, radius: number, stepUp: number, bodyHeight: number): Contact | null {
  if (s.base >= feet.y + bodyHeight) return null;
  const reach = feet.y + stepUp;
  if (s.kind === 'pillar') {
    const dx = x - s.x;
    const dz = z - s.z;
    const d = length2(dx, dz);
    const depth = s.radius + radius - d;
    if (depth <= 0) return null;
    const away = d > s.radius ? s.radius / d - 1 : 0;
    if (s.height <= reach + climb(feet, dx * away, dz * away)) return null;
    return d > 1e-6 ? { nx: dx / d, nz: dz / d, depth } : { nx: 1, nz: 0, depth };
  }

  const [lx, lz] = toLocal(s, x, z);
  const px = clamp(lx, -s.width / 2, s.width / 2);
  const pz = clamp(lz, -s.length / 2, s.length / 2);
  const ex = lx - px;
  const ez = lz - pz;
  const d = length2(ex, ez);
  if (d >= radius || topAt(s, pz) <= reach + climb(feet, -ex * s.cos - ez * s.sin, ex * s.sin - ez * s.cos)) return null;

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

/** How deep a cylinder is inside the worst obstacle or the outer wall. Zero or less means it is free. `radius` is REACH at most. */
export function overlap(
  arena: Arena, x: number, z: number, y: number, radius: number, stepUp: number, bodyHeight: number, skipThin = false,
): number {
  let worst = length2(x, z) + radius - arena.radius;
  const feet = footing(arena, x, z, y, stepUp);
  for (const s of solidsNear(arena, x, z)) {
    if (skipThin && s.thin) continue;
    const c = touch(s, x, z, feet, radius, stepUp, bodyHeight);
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
    const { y: ground, gx, gz } = groundAt(arena, nx, nz, y, stepUp);
    if (overlap(arena, nx, nz, Math.max(ground, y - stepUp), radius, stepUp, bodyHeight, skipThin) > 0) break;
    x = nx;
    z = nz;
    const downhill = Math.max(0, -(gx * Math.sin(yaw) + gz * Math.cos(yaw))) * step;
    if (y - ground <= stepUp + downhill) y = ground; // otherwise there is a drop here: keep the height
    done += step;
  }
  return { x, z, y, distance: done };
}

// --- rays ---

/** Is a point inside something solid, or below the ground? */
export function isSolidAt(arena: Arena, x: number, y: number, z: number): boolean {
  if (length2(x, z) >= arena.radius) return true;
  if (y <= arena.crest && y <= terrainAt(arena, x, z).y) return true;
  for (const s of solidsOn(arena, x, z)) {
    if (s.open || y < s.base || y > s.height || !covers(s, x, z)) continue;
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
