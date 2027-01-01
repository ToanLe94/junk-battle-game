import type { Bowl, Solid } from './arena';
import { sidesOf, type Side } from './coast';
import type { Point2 } from './roads';

// Where lava runs through an arena, or pits lie in it, nobody can drive straight to wherever they want. This finds the way for the
// bots: over which bridge, around which bend, and for whoever has fallen in, where to get out. The land is cut into areas without
// corners that point inwards (`CoastData.areas`), and wherever two of them overlap there is a gate from one to the other.

/** A piece of land that one can drive straight through. A bridge is one, too. */
export interface Area extends Point2 {
  sides: Side[];
  /** Of the circle around its middle that lies in it completely. */
  radius: number;
}

/** A place that belongs to several areas. The end of a bridge also says which way that bridge leads from there: 1 m of it. */
interface Gate extends Point2 {
  areas: number[];
  onto: Point2 | null;
}

/** Where the bank slopes down to the lava, or to the floor of a pit: a place out there in front of it, and one inland. */
export interface Beach {
  out: Point2;
  inland: Point2;
}

/** The lava in squares, or the floor of the pits: how many metres it is from the middle of each to the place in front of each beach, bends and all. Infinity where a car has no room, on land, and in another pit. */
interface River {
  x: number;
  z: number;
  columns: number;
  rows: number;
  far: Float64Array[];
}

export interface Trails {
  /** The land, and behind it the bridges. */
  areas: Area[];
  /** How many of them are land. */
  dry: number;
  gates: Gate[];
  /** Metres from gate to gate. */
  far: number[][];
  beaches: Beach[];
  river: River;
  /** Metres from the middle line of a bridge to its edges. */
  half: number;
}

const apart = (a: Point2, b: Point2): number => Math.hypot(b.x - a.x, b.z - a.z);

/** How far outside an area a spot is. Less than 0 in it. */
const outside = ({ sides }: Area, { x, z }: Point2): number => sides.reduce((most, s) => Math.max(most, (x - s.x) * s.nx + (z - s.z) * s.nz), -Infinity);

function buildArea(corners: Point2[]): Area {
  const sides = sidesOf(corners);
  const middle = middleOf(corners);
  const area = { ...middle, sides, radius: 0 };
  return { ...area, radius: -outside(area, middle) };
}

/** The middle of the face with this outline, not that of its corners. */
function middleOf(corners: Point2[]): Point2 {
  let [all, x, z] = [0, 0, 0];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length];
    const k = a.x * b.z - b.x * a.z;
    all += k;
    x += (a.x + b.x) * k;
    z += (a.z + b.z) * k;
  });
  return { x: x / (3 * all), z: z / (3 * all) };
}

/** What two areas have in common, as an outline. Empty if that is nothing. */
function shared(a: Area, b: Area): Point2[] {
  let corners: Point2[] = a.sides.map(({ x, z }) => ({ x, z }));
  for (const s of b.sides) {
    const off = (p: Point2) => (p.x - s.x) * s.nx + (p.z - s.z) * s.nz;
    corners = corners.flatMap((p, i) => {
      const q = corners[(i + 1) % corners.length];
      const [u, v] = [off(p), off(q)];
      const kept = u <= 0 ? [p] : [];
      if (u * v < 0) kept.push({ x: p.x + ((q.x - p.x) * u) / (u - v), z: p.z + ((q.z - p.z) * u) / (u - v) });
      return kept;
    });
  }
  return corners;
}

/** A gate is at least this wide, metres, or it is none. */
const NARROW = 3;
/** So many metres in front of a bank, and behind the end of its slope */
const OUT = 2.5;
const IN = 1;
/** and so many metres of the bank count. */
const BANK = 5;

const SQUARE = 1;
const NEXT = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];

/** `open`: has a car room in the lava there? */
function buildRiver(shore: Side[], beaches: Beach[], open: (x: number, z: number) => boolean): River {
  const [xs, zs] = [shore.map((s) => s.x), shore.map((s) => s.z)];
  const [x, z] = [Math.min(...xs), Math.min(...zs)];
  const [columns, rows] = [Math.ceil((Math.max(...xs) - x) / SQUARE), Math.ceil((Math.max(...zs) - z) / SQUARE)];
  const free = Array.from({ length: columns * rows }, (_, i) => open(x + ((i % columns) + 0.5) * SQUARE, z + (Math.floor(i / columns) + 0.5) * SQUARE));
  const river: River = { x, z, columns, rows, far: [] };
  river.far = beaches.map(({ out }) => {
    const far = new Float64Array(free.length).fill(Infinity);
    const found = squaresNear(river, out).filter((i) => free[i]);
    for (const i of found) far[i] = apart(middleIn(river, i), out);
    // From there it spreads to its neighbours, as long as that is a shorter way for one of them.
    for (const i of found) {
      for (const [dx, dz] of NEXT) {
        const [column, row] = [(i % columns) + dx, Math.floor(i / columns) + dz];
        const k = row * columns + column;
        if (column < 0 || row < 0 || column >= columns || row >= rows || !free[k]) continue;
        const long = far[i] + SQUARE * Math.hypot(dx, dz);
        if (long >= far[k] - 1e-9) continue;
        far[k] = long;
        found.push(k);
      }
    }
    return far;
  });
  return river;
}

const middleIn = ({ x, z, columns }: River, i: number): Point2 => ({ x: x + ((i % columns) + 0.5) * SQUARE, z: z + (Math.floor(i / columns) + 0.5) * SQUARE });

/** The square a spot is in, and two all around it. */
function squaresNear({ x, z, columns, rows }: River, spot: Point2): number[] {
  const [column, row] = [Math.floor((spot.x - x) / SQUARE), Math.floor((spot.z - z) / SQUARE)];
  const found: number[] = [];
  for (let j = Math.max(0, row - 2); j <= Math.min(rows - 1, row + 2); j++) for (let i = Math.max(0, column - 2); i <= Math.min(columns - 1, column + 2); i++) found.push(j * columns + i);
  return found;
}

/** The beach where a hollow takes the bank down to the lava. */
export function beachIn(slope: Bowl, shore: Side[]): Beach {
  // Out is where the bank looks on the whole: every bay of it looks somewhere else.
  const [x, z] = shore.filter((s) => apart(slope, { x: s.x + (s.nz * s.long) / 2, z: s.z - (s.nx * s.long) / 2 }) < BANK).reduce(([x, z], s) => [x + s.nx * s.long, z + s.nz * s.long], [0, 0]);
  const [nx, nz] = [x / Math.hypot(x, z), z / Math.hypot(x, z)];
  const at = (off: number): Point2 => ({ x: slope.x + nx * off, z: slope.z + nz * off });
  return { out: at(OUT), inland: at(-slope.radius - IN) };
}

/** The same for a slope that climbs out of a pit. */
export function beachOn({ x, z, sin, cos, length }: Solid): Beach {
  const at = (along: number): Point2 => ({ x: x + sin * along, z: z + cos * along });
  return { out: at(-length / 2 - OUT), inland: at(length / 2 + IN) };
}

/** `decks` and `ramps` belong to the bridges. `open`: has a car room in the lava there, or on the floor of the pit? */
export function buildTrails(land: number[][][], decks: Solid[], ramps: Solid[], beaches: Beach[], shore: Side[], open: (x: number, z: number) => boolean): Trails {
  const areas = land.map((corners) => buildArea(corners.map(([x, z]) => ({ x, z }))));
  const dry = areas.length;
  const gates: Gate[] = [];
  areas.forEach((a, i) => areas.slice(i + 1).forEach((b, k) => {
    const both = shared(a, b);
    if (both.length < 3) return;
    const area = buildArea(both);
    if (2 * area.radius >= NARROW) gates.push({ x: area.x, z: area.z, areas: [i, i + 1 + k], onto: null });
  }));

  let half = Infinity;
  for (const deck of decks) {
    const { sin, cos } = deck;
    const long = deck.length / 2 + (ramps.find((r) => r.thing === deck.thing)?.length ?? 0);
    const wide = deck.width / 2;
    half = Math.min(half, wide);
    const spot = (along: number, across: number): Point2 => ({ x: deck.x + sin * along + cos * across, z: deck.z + cos * along - sin * across });
    areas.push(buildArea([spot(long, -wide), spot(long, wide), spot(-long, wide), spot(-long, -wide)]));
    for (const way of [1, -1]) {
      const end = spot(-way * long, 0);
      const lands = areas.slice(0, dry).flatMap((a, i) => (outside(a, end) <= 0 ? [i] : []));
      gates.push({ ...end, areas: [...lands, areas.length - 1], onto: { x: way * sin, z: way * cos } });
    }
  }

  const far = gates.map((a) => gates.map((b) => (a.areas.some((i) => b.areas.includes(i)) ? apart(a, b) : Infinity)));
  for (const by of gates.keys()) for (const a of gates.keys()) for (const b of gates.keys()) far[a][b] = Math.min(far[a][b], far[a][by] + far[by][b]);

  return { areas, dry, gates, far, beaches, river: buildRiver(shore, beaches, open), half };
}

/** The areas a spot is in, or the piece of land that is nearest. */
function areasAt({ areas, dry }: Trails, spot: Point2): number[] {
  const found = areas.flatMap((a, i) => (outside(a, spot) <= 0 ? [i] : []));
  if (found.length > 0) return found;
  const far = areas.slice(0, dry).map((a) => outside(a, spot));
  return [far.indexOf(Math.min(...far))];
}

/** It aims this far in front of the end of a bridge until it is in line with it, and then this far past it. */
const LEAD = 4;
/** It stays so far away from the edges of a bridge. */
const CLEAR = 0.5;
/** Whoever is this close to a beach drives up, once it is in line with it but for so much. */
const UP = 4;
const ALIGNED = 1.8;
/** So many squares it looks ahead along the river. */
const BEND = 3;

/**
 * Where a car in the lava or in a pit has to drive to get out: along it to the nearest beach, and if there are two, to the one that is
 * nearer to where it wants to go.
 */
function ashore({ beaches, river }: Trails, from: Point2, to: Point2): Point2 {
  const around = squaresNear(river, from);
  /** From here to the middle of the best square around it, and on from there. */
  const way = (far: Float64Array) => around.map((i): [number, number] => [i, apart(from, middleIn(river, i)) + far[i]]).reduce((a, b) => (b[1] < a[1] ? b : a), [0, Infinity]);
  const ways = beaches.map(({ out }, k) => {
    const [first, long] = way(river.far[k]);
    return { first, long: long === Infinity ? 1000 + apart(from, out) : long, detour: 0.3 * apart(out, to) };
  });
  const best = ways.reduce((a, b, k) => (b.long + b.detour < ways[a].long + ways[a].detour ? k : a), 0);
  const { out, inland } = beaches[best];
  const long = apart(out, inland);
  const [dx, dz] = [(inland.x - out.x) / long, (inland.z - out.z) / long];
  const along = (from.x - out.x) * dx + (from.z - out.z) * dz;
  const off = Math.abs((from.x - out.x) * dz - (from.z - out.z) * dx);
  if (off < ALIGNED && Math.abs(along) < UP + (along > 0 ? long : 0)) return inland;
  if (apart(from, out) < UP || ways[best].long >= 1000) return out;
  let i = ways[best].first;
  const far = river.far[best];
  for (let n = 0; n < BEND; n++) for (const k of squaresNear(river, middleIn(river, i))) if (far[k] < far[i]) i = k;
  return far[i] < SQUARE ? out : middleIn(river, i);
}

/** Is there a beach right here? */
export const nearBeach = ({ beaches }: Trails, spot: Point2, far: number): boolean => beaches.some(({ out }) => apart(spot, out) < far);

/** Where a car this big has to drive right now to get from one spot to another. `wet`: it is in the lava, or in a pit. */
export function nextTurn(trails: Trails, from: Point2, to: Point2, radius: number, wet: boolean): Point2 {
  const { gates, far, beaches, half } = trails;
  if (wet && beaches.length > 0) return ashore(trails, from, to);
  const here = areasAt(trails, from);
  const there = areasAt(trails, to);
  if (here.some((i) => there.includes(i))) return to;

  const last = gates.flatMap((g, k) => (g.areas.some((a) => there.includes(a)) ? [{ k, left: apart(g, to) }] : []));
  let best: Gate | null = null;
  let shortest = Infinity;
  for (const [i, g] of gates.entries()) {
    if (!g.areas.some((a) => here.includes(a))) continue;
    const first = apart(from, g);
    if (!g.onto && first < NARROW / 2) continue; // it is through that one
    for (const { k, left } of last) {
      const long = first + far[i][k] + left;
      if (long < shortest) [shortest, best] = [long, g];
    }
  }
  if (!best) return to; // there is no way: somebody has drawn the areas wrong
  if (!best.onto) return best;
  // Onto a bridge, or off it: from which side does it come?
  const { onto, x, z } = best;
  const before = (x - from.x) * onto.x + (z - from.z) * onto.z;
  const way = before >= 0 ? 1 : -1;
  const leaves = here.some((i) => i >= trails.dry && best.areas.includes(i)) && before < 0;
  const off = Math.abs((from.x - x) * onto.z - (from.z - z) * onto.x);
  const past = leaves || (before >= 0 && (off * LEAD) / (before + LEAD) < half - radius - CLEAR) ? LEAD : -LEAD;
  return { x: x + onto.x * past * (leaves ? way : 1), z: z + onto.z * past * (leaves ? way : 1) };
}
