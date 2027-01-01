import arenasJson from '../../data/arenas.json';
import { LAND, LAVA, areaAt, buildCoast, inRock, sidesOf, type Coast, type CoastData, type Side } from './coast';
import { DEG, clamp, toTicks } from './math';
import { buildRoads, type Point2, type Roads } from './roads';
import { beachIn, beachOn, buildTrails, type Trails } from './trails';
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
  /** It is as deep as that for so many metres around its middle. */
  flat?: number;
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

/** As long as it is wide, or longer: it ends so many metres from its middle across its yaw and along it. */
export interface Oval {
  x: number;
  z: number;
  /** Radians. */
  yaw: number;
  width: number;
  length: number;
}

/** A smooth hill. */
export interface Hill extends Oval {
  height: number;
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
  hills: Hill[];
  bank: Bank | null;
  /** It ends somewhere, and whoever goes over its edge falls. Without a `coast` there is none at all: floors hang in the air. */
  abyss: boolean;
  /** Where it ends, and where lava runs through it. Or, where nobody can fall off, its pits. */
  coast: Coast | null;
}

/** Where there is no ground at all it counts as this deep: deeper than anything falls before it is gone. */
export const BOTTOM = -100;

/** A `cliff` is a piece of the edge of the land: a wall for whoever is below it, and nothing at all for whoever is on top. */
export type SolidKind = 'ramp' | 'deck' | 'box' | 'pillar' | 'floor' | 'cliff';

export interface Solid {
  kind: SolidKind;
  x: number;
  z: number;
  yaw: number;
  sin: number;
  cos: number;
  /** Across `yaw`. 0 for pillars, and enough for all of it for floors. */
  width: number;
  /** Along `yaw`. A ramp climbs from `foot` to `height` in this direction, and so does the top of a cliff, or it goes down. 0 for pillars. */
  length: number;
  /** Of a pillar, or of the circle around the middle of a floor that lies on it completely. Otherwise 0. */
  radius: number;
  /** Floors only: their outline, clockwise as seen from above. It has no corner that points inwards. */
  sides: Side[];
  /** Height of the top, counted from the flat ground. */
  height: number;
  /** Ramps and cliffs only: height of the top at the end where they begin. */
  foot: number;
  /** Height of the underside. -Infinity for whatever stands on the ground, and for floors: nobody gets below them. */
  base: number;
  /** Drawn as a fence on the test track. The rules do not care. */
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
  /** The way from floor to floor, or null where one can drive straight to everything, but for what `trails` has to say. */
  roads: Roads | null;
  /** The way around the lava, if there is any. */
  trails: Trails | null;
  /** What the lava does to whoever is in it. */
  lava: Lava | null;
  /** Where the bare ground is slick. */
  slick: Oval[];
  crystals: Crystals;
  spawns: { x: number; z: number; yaw: number }[];
  /** Where items land. */
  pads: { x: number; z: number }[];
  /** Where the dome of a round has its middle, and how big it is at first and after each time it has closed in. After the last it closes for good. */
  dome: { x: number; z: number; sizes: number[] };
  grid: Grid;
}

export interface Lava {
  /** How high it stands. The land is always a little higher. */
  level: number;
  /** Per cent of its full health that a car loses every second. */
  burn: number;
  /** The share of its top speed that is gone. */
  slow: number;
}

/** A thing that can be broken, and the room it takes. */
export interface Crystal {
  /** A place in the list of things. */
  thing: number;
  x: number;
  z: number;
  /** As far as it reaches from there. */
  radius: number;
  /** How high its top is. */
  height: number;
  hp: number;
}

export interface Crystals {
  /** Ticks until one that is broken has grown back. */
  back: number;
  /** Whoever runs into one does it so much harm for every m/s above the speed at which cars begin to hurt each other, and keeps this share of their speed if that breaks it. */
  ram: number;
  keep: number;
  all: Crystal[];
}

interface SolidData {
  /** One of SolidKind but 'floor' and 'cliff', or 'bridge': a deck with a ramp at each end. */
  kind: string;
  height: number;
  x?: number;
  z?: number;
  yaw?: number;
  /** Without it a box is as wide as the thing it belongs to says. */
  width?: number;
  length?: number;
  radius?: number;
  /** Boxes and pillars that do not reach the ground: the height of their underside. */
  base?: number;
  thick?: number;
  thin?: boolean;
  open?: boolean;
  blocksCamera?: boolean;
  // Bridges only: the slope at its ends, whether it is solid below, the height of the rails along its sides, and the
  // pairs of legs under its deck.
  rampAngle?: number;
  closed?: boolean;
  rails?: number;
  legs?: number;
}

/** A floor in the air. Its corners are in its own axes (x to its right, z ahead), clockwise as seen from above. */
interface FloorData {
  x: number;
  z: number;
  yaw: number;
  height: number;
  corners: number[][];
}

/** A spot in the arena, or in the axes of the floor it is `on`. */
interface Spot {
  on?: string;
  x: number;
  z: number;
}

export interface ArenaData {
  name: string;
  /** What is special about it, for the menu. */
  text?: string;
  gravity: Knob;
  radius: number;
  /**
   * Everybody starts equally far from the middle and faces it: `count` cars spread evenly, or one at each of the `bearings`
   * (degrees, 0 is north). Where something is in the way there, `turns` says how far each looks to the right of the middle.
   */
  spawn: { radius: number; count?: number; bearings?: number[]; turns?: number[] };
  pads?: Spot[];
  dome?: Arena['dome'];
  /** With these there is no ground, only an abyss. */
  floors?: Record<string, FloorData>;
  /** They run straight from one floor to another, from edge to edge, and climb if one is higher. `rails` is the height of those along their sides: with 0 there are none, and cars can fall off. */
  bridges?: { width: number; thick: number; rails: number; links: { from: string; to: string }[] };
  bowls: Bowl[];
  ridges?: Ridge[];
  hills?: Hill[];
  bank?: Bank;
  /** With this the land has an edge, and rivers of lava. Or pits, with steep walls and slopes that lead out of them. */
  coast?: CoastData;
  slick?: Oval[];
  /** `health` says which looks can be broken, and how much that takes. */
  crystals?: { back: Knob; ram: Knob; keep: Knob; health: Record<string, number> };
  /** Single shapes. */
  solids?: SolidData[];
  /** What a thing is made of, in its own axes (x to its right, z ahead) and from the ground it stands on. */
  shapes?: Record<string, SolidData[]>;
  /** Things with a `look` from `shapes`. `size` makes one bigger or smaller, `wide` is for shapes that can have any width. */
  things?: (Spot & { look: string; yaw?: number; size?: number; wide?: number })[];
}

export const arenaData: Record<string, ArenaData> = arenasJson;

/** Where something stands and what it belongs to. `yaw` is in radians, `lift` is the height of the ground there. */
interface Place {
  x: number;
  z: number;
  yaw: number;
  lift: number;
  size: number;
  wide: number;
  thing: number;
}

const NOWHERE: Place = { x: 0, z: 0, yaw: 0, lift: 0, size: 1, wide: 0, thing: -1 };

/** A place given in the axes of another one. */
function within(p: Place, x: number, z: number, yaw = 0): Place {
  const sin = Math.sin(p.yaw);
  const cos = Math.cos(p.yaw);
  return { ...p, x: p.x + (x * cos + z * sin) * p.size, z: p.z + (z * cos - x * sin) * p.size, yaw: p.yaw + yaw };
}

const NO_SIDES: Side[] = [];

function buildSolid(d: SolidData, kind: SolidKind, at: Place, foot = 0): Solid {
  const { x, z, yaw, lift, size, wide, thing } = at;
  const under = kind === 'deck' ? d.height - (d.thick ?? 0) : d.base;
  return {
    kind,
    x,
    z,
    yaw,
    sin: Math.sin(yaw),
    cos: Math.cos(yaw),
    width: d.width === undefined ? wide : d.width * size,
    length: (d.length ?? 0) * size,
    radius: (d.radius ?? 0) * size,
    sides: NO_SIDES,
    height: d.height * size + lift,
    foot: kind === 'ramp' ? foot * size + lift : 0,
    base: under === undefined ? -Infinity : under * size + lift,
    thin: d.thin ?? false,
    open: d.open ?? false,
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

// --- floors in the air ---

const floorPlace = ({ x, z, yaw, height }: FloorData): Place => ({ ...NOWHERE, x, z, yaw: yaw * DEG, lift: height });

function buildFloor(d: FloorData): Solid {
  const at = floorPlace(d);
  const spots = d.corners.map(([x, z]) => within(at, x, z));
  const sides = sidesOf(spots);
  const wide = 2 * Math.max(...d.corners.map(([x, z]) => Math.hypot(x, z)));
  const radius = Math.min(...sides.map((s) => (s.x - at.x) * s.nx + (s.z - at.z) * s.nz));
  return { ...buildSolid({ kind: 'floor', height: 0, width: wide, length: wide, radius }, 'floor', at), sides };
}

/** The end of a bridge lies on its floor for so many metres, so there is no gap between them. */
const HOLD = 0.1;

/** What two floors are joined by, and where on each of them it begins. */
function buildLink(a: Solid, b: Solid, { width, thick, rails }: NonNullable<ArenaData['bridges']>): { solids: Solid[]; ends: [Point2, Point2] } {
  const far = Math.hypot(b.x - a.x, b.z - a.z);
  const [dx, dz] = [(b.x - a.x) / far, (b.z - a.z) / far];
  /** From the middle of a floor to its edge, that way. */
  const reach = (s: Solid, dx: number, dz: number) =>
    Math.min(...s.sides.map((e) => ((e.x - s.x) * e.nx + (e.z - s.z) * e.nz) / Math.max(1e-9, dx * e.nx + dz * e.nz)));
  const from = reach(a, dx, dz);
  const to = far - reach(b, -dx, -dz);
  const spot = (d: number): Point2 => ({ x: a.x + dx * d, z: a.z + dz * d });

  const climb = ((b.height - a.height) / (to - from)) * HOLD;
  const [low, high] = [a.height - climb, b.height + climb].sort((p, q) => p - q);
  const at: Place = { ...NOWHERE, ...spot((from + to) / 2), yaw: Math.atan2(dx, dz) + (b.height < a.height ? Math.PI : 0) };
  const slope: SolidData = { kind: 'ramp', width, length: to - from + 2 * HOLD, height: high, base: low - thick };
  const build = (d: SolidData, place: Place, up = 0) => (high > low ? buildSolid({ ...d, height: high + up }, 'ramp', place, low + up) : buildSolid({ ...d, height: high + up }, 'box', place));
  const deck = high > low ? build(slope, at) : buildSolid({ ...slope, thick }, 'deck', at);
  const sides = rails > 0 ? [-1, 1].map((side) => within(at, side * (width / 2 - RAIL_WIDTH / 2), 0)) : [];
  return {
    solids: [deck, ...sides.map((p) => ({ ...build({ ...slope, width: RAIL_WIDTH }, p, rails), open: true }))],
    ends: [spot(from), spot(to)],
  };
}

/** Half the width of the raised rim around a bowl. */
const LIP = 2;

/** Where the land goes down to the lava, a piece of the edge is no longer than this: its top is straight, and that of the land is not. */
const PIECE = 0.75;

/** One for every piece of the edge. They are as high as the land is there. */
function buildCliffs(land: Land, { shore }: Coast): Solid[] {
  return shore.flatMap((s) => {
    const [dx, dz] = [s.nz, -s.nx];
    /** The land right at its edge, a hand's breadth inside, so many metres from its corner. */
    const top = (d: number) => solidGround(land, s.x + dx * d - s.nx * 0.05, s.z + dz * d - s.nz * 0.05).y;
    const [foot, height] = [top(0), top(s.long)];
    const curved = [0.2, 0.4, 0.6, 0.8].some((k) => Math.abs(top(k * s.long) - foot - k * (height - foot)) > 0.05);
    const pieces = curved ? Math.ceil(s.long / PIECE) : 1;
    const long = s.long / pieces;
    return Array.from({ length: pieces }, (_, i) => {
      const at: Place = { ...NOWHERE, x: s.x + dx * (i + 0.5) * long, z: s.z + dz * (i + 0.5) * long, yaw: Math.atan2(dx, dz) };
      return { ...buildSolid({ kind: 'cliff', width: 0, length: long, height: top((i + 1) * long) }, 'cliff', at), sin: dx, cos: dz, foot: top(i * long) };
    });
  });
}

/** The rules of crystals, which the tuning panel can change while one drives. */
export const crystalRules = ({ back, ram, keep }: NonNullable<ArenaData['crystals']>) => ({ back: toTicks(back.value), ram: ram.value, keep: keep.value });

/** What can be broken, in the order of the things. */
function findCrystals({ crystals, things = [] }: ArenaData, solids: Solid[]): Crystals {
  if (!crystals) return { back: 0, ram: 0, keep: 1, all: [] };
  const { health } = crystals;
  const all = things.flatMap(({ look, x, z }, thing): Crystal[] => {
    if (!(look in health)) return [];
    const own = solids.filter((s) => s.thing === thing);
    const reach = (s: Solid) => Math.hypot(s.x - x, s.z - z) + Math.max(s.radius, Math.hypot(s.width, s.length) / 2);
    return [{ thing, x, z, radius: Math.max(...own.map(reach)), height: Math.max(...own.map((s) => s.height)), hp: health[look] }];
  });
  return { ...crystalRules(crystals), all };
}

/** For an arena that does not say anything about its dome: shares of its radius. */
const DOME = [1, 0.7, 0.43, 0.2];

export function buildArena(id: string, data: ArenaData = arenaData[id]): Arena {
  const { radius, count = 0, bearings, turns = [] } = data.spawn;
  const starts = bearings?.map((b) => b * DEG) ?? Array.from({ length: count }, (_, i) => (i / count) * 2 * Math.PI);
  const { bowls, floors, bridges, coast: edges, solids = [], shapes = {}, things = [] } = data;
  const lips = bowls.filter((b) => b.lip).map(({ x, z, radius, lip = 0 }): Ridge => ({ x, z, radius, height: lip, inside: LIP, outside: LIP }));
  const land: Land = {
    bowls, ridges: [...(data.ridges ?? []), ...lips], hills: (data.hills ?? []).map((h) => ({ ...h, yaw: h.yaw * DEG })), bank: data.bank ?? null,
    abyss: floors !== undefined || edges?.rim !== undefined, coast: null,
  };
  const coast = edges ? buildCoast(edges, land, data.radius) : null;
  land.coast = coast;
  /** A place on the ground, or on the floor it says. */
  const settle = ({ on, x, z }: Spot): Place => (on ? within(floorPlace(floors![on]), x, z) : { ...NOWHERE, x, z, lift: floors ? 0 : solidGround(land, x, z).y });

  const names = Object.keys(floors ?? {});
  const decks = names.map((name) => buildFloor(floors![name]));
  const links = (bridges?.links ?? []).map(({ from, to }) => ({ a: names.indexOf(from), b: names.indexOf(to), ...buildLink(decks[names.indexOf(from)], decks[names.indexOf(to)], bridges!) }));
  const cliffs = coast ? buildCliffs(land, coast) : [];
  const ways = (edges?.slopes ?? []).map(({ x, z, yaw, width, length }) => buildSolid({ kind: 'ramp', width, length, height: 0 }, 'ramp', { ...NOWHERE, x, z, yaw: yaw * DEG }, edges!.level));
  const all = [
    ...decks,
    ...cliffs,
    ...ways,
    ...links.flatMap((l) => l.solids),
    ...solids.flatMap((d) => build(d, NOWHERE)),
    ...things.flatMap(({ look, yaw = 0, size = 1, wide = 0, ...spot }, thing) => {
      const at = settle(spot);
      return shapes[look].flatMap((d) => build(d, { ...at, yaw: at.yaw + yaw * DEG, size, wide, thing }));
    }),
  ];
  const arena: Arena = {
    id,
    name: data.name,
    gravity: data.gravity.value,
    radius: data.radius,
    ...land,
    crest: floors ? BOTTOM : [...land.ridges, ...land.hills].reduce((sum, r) => sum + r.height, land.bank?.height ?? 0),
    solids: all,
    things: things.length,
    roads: bridges ? buildRoads(decks, links, bridges.width / 2 - (bridges.rails > 0 ? RAIL_WIDTH : 0)) : null,
    trails: null,
    slick: (data.slick ?? []).map((o) => ({ ...o, yaw: o.yaw * DEG })),
    crystals: findCrystals(data, all),
    lava: edges?.burn && edges.slow ? { level: edges.level, burn: edges.burn.value, slow: edges.slow.value } : null,
    spawns: starts.map((a, i) => ({ x: radius * Math.sin(a), z: radius * Math.cos(a), yaw: a + Math.PI + (turns[i] ?? 0) * DEG })),
    pads: (data.pads ?? []).map(settle).map(({ x, z }) => ({ x, z })),
    dome: data.dome ?? { x: 0, z: 0, sizes: DOME.map((k) => k * data.radius) },
    grid: buildGrid(all),
  };
  if (edges) {
    const slopes = all.filter((s) => s.kind === 'ramp' && !ways.includes(s));
    // What has only one slope leads nowhere.
    const crossings = all.filter((s) => s.kind === 'deck' && slopes.filter((r) => r.thing === s.thing).length > 1);
    const beaches = [...bowls.filter((b) => b.flat).map((b) => beachIn(b, coast!.shore)), ...ways.map(beachOn)];
    arena.trails = buildTrails(edges.areas, crossings, slopes, beaches, coast!.shore, (x, z) => hasRoom(arena, x, z));
  }
  return arena;
}

/** How much room a car needs in the lava, with a little to spare, and how high it is. */
const SWIMMER = { radius: 1.4, height: 3 };

/** Is there lava all around this spot, and nothing in it or low above it? */
function hasRoom(arena: Arena, x: number, z: number): boolean {
  const { level } = arena.coast!;
  return [0, 1, 2, 3, 4, 5, 6, 7].every((i) => areaAt(arena.coast!, x + SWIMMER.radius * Math.sin((i * Math.PI) / 4), z + SWIMMER.radius * Math.cos((i * Math.PI) / 4)) === LAVA)
    && !solidsNear(arena, x, z).some((s) => s.kind !== 'cliff' && s.base < level + SWIMMER.height && s.height > level && gap(s, x, z) < SWIMMER.radius);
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
  const lists = (of: Solid[], reach: number) => Array.from({ length: columns * rows }, (_, i) => {
    const cx = x + ((i % columns) + 0.5) * SQUARE;
    const cz = z + (Math.floor(i / columns) + 0.5) * SQUARE;
    const found = of.filter((s) => gap(s, cx, cz) <= reach + SQUARE * Math.SQRT1_2);
    return found.length > 0 ? found : NONE;
  });
  return { x, z, columns, rows, on: lists(solids.filter((s) => s.kind !== 'cliff'), 0), near: lists(solids, REACH) };
}

/** How far a point is from the footprint of a solid. For a cliff that is its edge alone. */
export function gap(s: Solid, x: number, z: number): number {
  if (s.kind === 'pillar') return Math.max(0, Math.hypot(x - s.x, z - s.z) - s.radius);
  if (s.kind === 'floor') return Math.max(0, edgeOf(s, x, z).far);
  const [lx, lz] = toLocal(s, x, z);
  return Math.hypot(Math.max(0, Math.abs(lx) - s.width / 2), Math.max(0, Math.abs(lz) - s.length / 2));
}

/** The same arena without some of its things. What is not near them is shared. */
export function without(arena: Arena, things: ReadonlySet<number>): Arena {
  const left = (list: Solid[]) => (list.some((s) => things.has(s.thing)) ? list.filter((s) => !things.has(s.thing)) : list);
  const { grid } = arena;
  return { ...arena, solids: left(arena.solids), grid: { ...grid, on: grid.on.map(left), near: grid.near.map(left) } };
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

/** The bare ground, the surface of the lava where that is or the floor of a pit, or none at all. */
export function terrainAt(land: Land, x: number, z: number): Surface {
  if (!land.abyss && !land.coast) return solidGround(land, x, z);
  const area = land.coast ? areaAt(land.coast, x, z) : 0;
  return area === LAND ? solidGround(land, x, z) : { y: area === LAVA ? land.coast!.level : BOTTOM, gx: 0, gz: 0 };
}

/**
 * How high the land lies: flat, with bowls, ridges and hills, and a bank at the edge. It does not ask whether there is land at that spot at all.
 * tools/arena/moon.py and tools/arena/mix/relief.py have the same sums.
 */
function solidGround(land: Land, x: number, z: number): Surface {
  const { bowls, ridges, hills } = land.coast?.near(x, z) ?? land;
  const { bank } = land;
  let y = 0;
  let gx = 0;
  let gz = 0;
  for (const b of bowls) {
    const dx = x - b.x;
    const dz = z - b.z;
    const d = length2(dx, dz);
    if (d >= b.radius) continue;
    const flat = b.flat ?? 0;
    const k = Math.PI / (b.radius - flat);
    const t = k * Math.max(0, d - flat);
    y -= (b.depth / 2) * (1 + Math.cos(t));
    if (d > 1e-6) {
      const slope = (b.depth / 2) * k * Math.sin(t);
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
  for (const h of hills) {
    const dx = x - h.x;
    const dz = z - h.z;
    const sin = Math.sin(h.yaw);
    const cos = Math.cos(h.yaw);
    const across = (dx * cos - dz * sin) / h.width;
    const along = (dx * sin + dz * cos) / h.length;
    const k = 1 - across * across - along * along;
    if (k <= 0) continue;
    y += h.height * k * k;
    const slope = -4 * h.height * k;
    gx += slope * ((across * cos) / h.width + (along * sin) / h.length);
    gz += slope * ((along * cos) / h.length - (across * sin) / h.width);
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

/**
 * How high the arena is at a spot, whatever stands there. For everything that belongs to the ground without touching it. Beside
 * the floors of an abyss that is 0, as if they went on there, and over lava and pits as well.
 */
export function levelAt(arena: Arena, x: number, z: number): number {
  if (arena.coast) return areaAt(arena.coast, x, z) === LAND ? solidGround(arena, x, z).y : 0;
  if (!arena.abyss) return terrainAt(arena, x, z).y;
  let y = 0;
  for (const s of solidsOn(arena, x, z)) if (s.kind === 'floor' && covers(s, x, z)) y = Math.max(y, s.height);
  return y;
}

/** Is it slick here, for a car that stands this high? On whatever lies over the bare ground it is not. */
export function slickAt(arena: Arena, x: number, z: number, y: number): boolean {
  for (const o of arena.slick) {
    const [dx, dz] = [x - o.x, z - o.z];
    if (dx * dx + dz * dz > Math.max(o.width, o.length) ** 2) continue; // most of them are far away
    const [sin, cos] = [Math.sin(o.yaw), Math.cos(o.yaw)];
    const across = (dx * cos - dz * sin) / o.width;
    const along = (dx * sin + dz * cos) / o.length;
    if (across * across + along * along < 1) return y < terrainAt(arena, x, z).y + THIN;
  }
  return false;
}

/** The nearest spot on the outline of a floor: which way is out there, and how far out the point is. Less than 0 inside. */
function edgeOf({ sides }: Solid, x: number, z: number): { nx: number; nz: number; far: number } {
  let inside = sides[0];
  let far = -Infinity;
  for (const s of sides) {
    const out = (x - s.x) * s.nx + (z - s.z) * s.nz;
    if (out <= far) continue;
    far = out;
    inside = s;
  }
  if (far <= 0) return { nx: inside.nx, nz: inside.nz, far };
  let best = { nx: inside.nx, nz: inside.nz, far: Infinity };
  for (const s of sides) {
    const along = clamp((x - s.x) * s.nz - (z - s.z) * s.nx, 0, s.long);
    const ex = x - s.x - s.nz * along;
    const ez = z - s.z + s.nx * along;
    const d = length2(ex, ez);
    if (d < best.far) best = d > 1e-6 ? { nx: ex / d, nz: ez / d, far: d } : { nx: s.nx, nz: s.nz, far: d };
  }
  return best;
}

/** How much a ramp rises with every metre. */
const steepness = (s: Solid): number => (s.height - s.foot) / s.length;

/** Height of a solid's top at a point given in its own axes. */
export const topAt = (s: Solid, lz: number): number =>
  (s.kind === 'ramp' || s.kind === 'cliff' ? s.foot + ((lz + s.length / 2) * (s.height - s.foot)) / s.length : s.height);

/** Is the point above or below the footprint of the solid? A cliff has none. */
export function covers(s: Solid, x: number, z: number): boolean {
  if (s.kind === 'cliff') return false;
  if (s.kind === 'pillar') return length2(x - s.x, z - s.z) <= s.radius;
  if (s.kind === 'floor') {
    if (length2(x - s.x, z - s.z) <= s.radius) return true;
    for (const e of s.sides) if ((x - e.x) * e.nx + (z - e.z) * e.nz > 0) return false;
    return true;
  }
  const [lx, lz] = toLocal(s, x, z);
  return Math.abs(lx) <= s.width / 2 && Math.abs(lz) <= s.length / 2;
}

/** Wheels that are less than this above the ground are on it, metres. */
const THIN = 0.05;
/** Whoever is so many metres below the land is not on it, but beside it or under it. */
const UNDER = 1;

/** The highest surface a car at height `y` can stand on: nothing more than `stepUp` above it counts. */
export function groundAt(arena: Arena, x: number, z: number, y: number, stepUp: number): Surface {
  let best = terrainAt(arena, x, z);
  if (arena.coast && best.y > y + UNDER) best = { y: inRock(arena.coast, x, z) ? arena.coast.level : BOTTOM, gx: 0, gz: 0 };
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

/** Whoever has got into a cliff by less than this is pushed out again. */
const BEHIND = 1.5;

/**
 * Contact between a car-shaped cylinder and the sides of a solid, or null. A solid the car stands on, or drives under,
 * does not count. Nor does one whose top the slope it drives on, its `feet`, leads up to: a deck at the end of a ramp.
 */
export function touch(s: Solid, x: number, z: number, feet: Surface, radius: number, stepUp: number, bodyHeight: number): Contact | null {
  if (s.base >= feet.y + bodyHeight - 1e-6) return null; // its roof may be right below it: 'stopUnderDecks' of car.ts holds it there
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

  if (s.kind === 'floor') {
    if (s.height <= reach) return null; // on it, or high enough to get there: nothing leads up to a floor but bridges as high as that
    const { nx, nz, far } = edgeOf(s, x, z);
    return far < radius && s.height > reach + climb(feet, -nx * far, -nz * far) ? { nx, nz, depth: radius - far } : null;
  }

  if (s.kind === 'cliff') {
    if (Math.max(s.foot, s.height) <= reach) return null;
    const [lx, lz] = toLocal(s, x, z);
    const pz = clamp(lz, -s.length / 2, s.length / 2);
    const ez = lz - pz;
    if (lx > BEHIND || (lx > 0 && ez !== 0)) return null;
    const d = lx > 0 ? -lx : length2(lx, ez);
    // From here to the nearest place of the edge
    if (d >= radius || topAt(s, pz) <= reach + climb(feet, -lx * s.cos - ez * s.sin, lx * s.sin - ez * s.cos)) return null;
    const [nlx, nlz] = d > 1e-6 ? [lx / d, ez / d] : [-1, 0];
    return { nx: nlx * s.cos + nlz * s.sin, nz: -nlx * s.sin + nlz * s.cos, depth: radius - d };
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
  arena: Arena, x: number, z: number, y: number, radius: number, stepUp: number, bodyHeight: number,
): number {
  let worst = length2(x, z) + radius - arena.radius;
  const feet = footing(arena, x, z, y, stepUp);
  for (const s of solidsNear(arena, x, z)) {
    const c = touch(s, x, z, feet, radius, stepUp, bodyHeight);
    if (c && c.depth > worst) worst = c.depth;
  }
  return worst;
}

export interface March {
  x: number;
  z: number;
  y: number;
  /** Distance covered before something solid got in the way, or the ground came to an end. */
  distance: number;
  /** That was what happened: a step further there is only the abyss. */
  edge: boolean;
}

/** Is that the height of the lava, or deeper? Nothing stays there. */
export const swallows = ({ lava }: Arena, y: number): boolean => y <= (lava?.level ?? BOTTOM) + 1e-3;

/** Is a car in the lava? */
export const wades = (arena: Arena, { x, z, y }: { x: number; z: number; y: number }): boolean =>
  arena.lava !== null && y < arena.lava.level + 0.5 && swallows(arena, groundAt(arena, x, z, y, 0).y);

/** Is this spot between the banks, over lava or a pit? */
export const holeAt = ({ coast }: Arena, x: number, z: number): boolean => coast !== null && areaAt(coast, x, z) === LAVA;

/** Whoever is so many metres below the land cannot simply drive on over its edge. */
const SUNK = 0.35;

/** Is a car between the banks, with a wall to its left and right: in the lava, or down in a pit? The slope that leads out of a pit belongs to it. */
export const isDown = (arena: Arena, at: { x: number; z: number; y: number }): boolean =>
  (arena.lava ? wades(arena, at) : at.y < -SUNK && holeAt(arena, at.x, at.z));

/** Is there anything to stand on below this spot? A slope may lead up to it: `y` is the height of the car next to it. Lava and the floor of a pit count only for whoever is down there already: `wet`. */
function held(arena: Arena, x: number, z: number, y: number, wet: boolean): boolean {
  if (arena.coast && areaAt(arena.coast, x, z) === LAND) return true; // however high it rises there
  const ground = groundAt(arena, x, z, y, 1).y;
  if (wet) return ground > BOTTOM;
  return arena.coast && !arena.lava ? ground >= -SUNK : !swallows(arena, ground);
}

/** Is there floor below this spot and so many metres around it? Without an abyss and without pits there always is. `y` and `wet`: see `held`. */
export const firmAt = (arena: Arena, x: number, z: number, y: number, around: number, wet = false): boolean =>
  (!arena.abyss && !arena.coast) || (held(arena, x, z, y, wet) && [0, 1, 2, 3, 4, 5, 6, 7].every((i) => held(arena, x + around * Math.sin((i * Math.PI) / 4), z + around * Math.cos((i * Math.PI) / 4), y, wet)));

/** Would a car that drives this way be over an edge here, with its middle, its nose or one of its sides? Its tail may be: that is where it comes from. */
const overEdge = (arena: Arena, x: number, z: number, y: number, sin: number, cos: number, radius: number, wet: boolean): boolean =>
  !held(arena, x, z, y, wet) || !held(arena, x + sin * radius, z + cos * radius, y, wet) || !held(arena, x + cos * radius, z - sin * radius, y, wet) || !held(arena, x - cos * radius, z + sin * radius, y, wet);

/**
 * Walk a straight line over the ground and stop before the first obstacle, or before the wheels are over an edge. `across` an edge it
 * goes on at the same height. `pits`: where the land goes down into one, that is an edge as well.
 */
export function march(
  arena: Arena,
  from: { x: number; z: number; y: number },
  yaw: number,
  distance: number,
  radius: number,
  stepUp: number,
  bodyHeight: number,
  stride = 0.25,
  across = false,
  pits = false,
): March {
  let { x, z, y } = from;
  let done = 0;
  let edge = false;
  const wet = wades(arena, from);
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  while (done < distance - 1e-9) {
    const step = Math.min(stride, distance - done);
    const nx = x + sin * step;
    const nz = z + cos * step;
    const { y: ground, gx, gz } = groundAt(arena, nx, nz, y, stepUp);
    if (overlap(arena, nx, nz, Math.max(ground, y - stepUp), radius, stepUp, bodyHeight) > 0) break;
    edge = arena.abyss
      ? !across && overEdge(arena, nx, nz, Math.max(ground, y - stepUp), sin, cos, radius, wet)
      : pits && !(held(arena, nx, nz, y, false) && held(arena, nx + sin * radius, nz + cos * radius, y, false));
    if (edge) break;
    x = nx;
    z = nz;
    const downhill = Math.max(0, -(gx * sin + gz * cos)) * step;
    if (y - ground <= stepUp + downhill) y = ground; // otherwise there is a drop here: keep the height
    done += step;
  }
  return { x, z, y, distance: done, edge };
}

// --- rays ---

/** Is a point inside something solid, or below the ground? */
export function isSolidAt(arena: Arena, x: number, y: number, z: number): boolean {
  if (length2(x, z) >= arena.radius) return true;
  if (y <= arena.crest && y <= terrainAt(arena, x, z).y) return true;
  return solidAt(arena, x, y, z) !== null;
}

/** What stands there, or null. A lattice does not count. */
export function solidAt(arena: Arena, x: number, y: number, z: number): Solid | null {
  for (const s of solidsOn(arena, x, z)) {
    if (s.open || y < s.base || y > s.height || !covers(s, x, z)) continue;
    if (s.kind !== 'ramp' || y <= topAt(s, toLocal(s, x, z)[1])) return s;
  }
  return null;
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

/** The corners, edges and faces of a cube: 26 ways to look. */
const AROUND: [number, number, number][] = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z): [number, number, number] => [x, y, z])))
  .filter(([x, y, z]) => x || y || z)
  .map(([x, y, z]) => {
    const long = Math.hypot(x, y, z);
    return [x / long, y / long, z / long];
  });
/** It looks this far, metres. */
const FEEL = 0.35;

/** Which way the surface faces that is at this point: felt out by looking for free space all around. null when it is free on all sides, or on none: at an edge, or deep inside. */
export function facingAt(arena: Arena, at: { x: number; y: number; z: number }): { x: number; y: number; z: number } | null {
  let [x, y, z] = [0, 0, 0];
  for (const [dx, dy, dz] of AROUND) {
    if (isSolidAt(arena, at.x + dx * FEEL, at.y + dy * FEEL, at.z + dz * FEEL)) continue;
    x += dx;
    y += dy;
    z += dz;
  }
  const long = Math.hypot(x, y, z);
  return long < 0.5 ? null : { x: x / long, y: y / long, z: z / long };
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
