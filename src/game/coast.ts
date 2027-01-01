import type { Bowl, Hill, Land, Ridge } from './arena';
import type { Knob } from './tuning';

// Land that ends somewhere: one piece of any outline, with rivers of lava between its banks. Beyond its rim there is nothing. Or
// land without a rim, that has pits in it: a deep floor between steep walls. Cars ask thousands of times a second what is below a
// spot, so a map of small squares knows, and only a square that an edge runs through has to look closer.

/** One side of an outline that runs clockwise, as seen from above. It begins at this corner, is so long, and looks out that way. */
export interface Side {
  x: number;
  z: number;
  nx: number;
  nz: number;
  long: number;
}

export interface CoastData {
  /** How high the lava stands, or the floor of the pits. */
  level: number;
  /** Per cent of its full health that a car loses every second in there, and the share of its top speed that is gone. Without them there is no lava: the floor is as good as the land. */
  burn?: Knob;
  slow?: Knob;
  /** Pieces of the outline by their names. The scripts for Blender build another kind of wall along each. */
  lines: Record<string, number[][]>;
  /** The outline of the land, clockwise: its lines, one after the other. '-' runs one backwards. */
  shore?: string[];
  /** The outline of the whole rock. Whatever lies within it and is not land is lava. */
  rim?: string[];
  /** Instead of those two, for land that goes on as far as anybody gets: each of these lines runs once around a pit, clockwise. */
  pits?: string[];
  /** The ways out of the pits: slopes that climb along their yaw (degrees), from the floor up to the land. */
  slopes?: { x: number; z: number; yaw: number; width: number; length: number }[];
  /** Pieces of the land without corners that point inwards, for the bots: from everywhere in one it is a straight way to everywhere else in it. Where two overlap one gets from the one into the other. */
  areas: number[][][];
}

/** What there is at a spot. Neither: nothing. */
export const LAND = 1;
export const LAVA = 2;

/** What shapes the land near a spot. */
type Shapes = Pick<Land, 'bowls' | 'ridges' | 'hills'>;

/** An edge from one corner to another. Whoever crosses it goes in or out of the land (LAND), of the rock (LAVA), or of both. */
interface Edge {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  between: number;
}

export interface Coast {
  level: number;
  /** All sides of the land. */
  shore: Side[];
  x: number;
  z: number;
  columns: number;
  rows: number;
  /** Whether the middle of every square is in the land (LAND) and in the rock (LAVA). */
  middles: Uint8Array;
  /** The same for everywhere outside the map. */
  beyond: number;
  /** The edges in every square, or null where there are none. */
  edges: (Edge[] | null)[];
  near(x: number, z: number): Shapes;
}

const SQUARE = 2;
/** The land goes on for so much below the edges of its squares: whoever asks about a corner gets its hills too. */
const MARGIN = 1;
/** The squares are shifted by this much, so that the middle of none lies right on an edge: on which side of it would that be? */
const SHIFT = 0.1234567;
const PLAIN: Shapes = { bowls: [], ridges: [], hills: [] };

/** The sides of an outline that comes back to its first corner. */
export function sidesOf(corners: { x: number; z: number }[]): Side[] {
  return corners.map((a, i) => {
    const b = corners[(i + 1) % corners.length];
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    return { x: a.x, z: a.z, nx: (a.z - b.z) / long, nz: (b.x - a.x) / long, long };
  });
}

/** The corners along some of the lines. Where one begins at the corner that the last one ended at, it counts once. */
export function outline({ lines }: Pick<CoastData, 'lines'>, names: string[]): { x: number; z: number }[] {
  const all = names.flatMap((name) => {
    const corners = lines[name.replace('-', '')].map(([x, z]) => ({ x, z }));
    return name.startsWith('-') ? corners.reverse() : corners;
  });
  return all.filter((p, i) => {
    const before = all[(i + all.length - 1) % all.length];
    return p.x !== before.x || p.z !== before.z;
  });
}

/** Does the way from one point to another cross this edge? An edge has its first corner and not its last, so nobody goes through between two of them. */
function crosses({ ax, az, bx, bz }: Edge, x: number, z: number, tx: number, tz: number): boolean {
  const [dx, dz] = [tx - x, tz - z];
  if (dx * (az - z) - dz * (ax - x) > 0 === dx * (bz - z) - dz * (bx - x) > 0) return false;
  const [ex, ez] = [bx - ax, bz - az];
  return ex * (z - az) - ez * (x - ax) > 0 !== ex * (tz - az) - ez * (tx - ax) > 0;
}

/** Does an edge come into the square around this point? It may say yes when it only comes close. */
function meets({ ax, az, bx, bz }: Edge, x: number, z: number): boolean {
  const half = SQUARE / 2 + 1e-6;
  if (Math.min(ax, bx) > x + half || Math.max(ax, bx) < x - half || Math.min(az, bz) > z + half || Math.max(az, bz) < z - half) return false;
  const [ex, ez] = [bx - ax, bz - az];
  return Math.abs(ex * (z - az) - ez * (x - ax)) <= half * (Math.abs(ex) + Math.abs(ez));
}

/** `radius`: nobody gets further from the middle than this. */
export function buildCoast(data: CoastData, { bowls, ridges, hills }: Shapes, radius: number): Coast {
  const { shore, rim, pits = [] } = data;
  // The outline of a pit runs backwards here: the land is what lies around it.
  const land = shore ? [outline(data, shore)] : pits.map((name) => outline(data, [`-${name}`]));
  const rock = rim ? outline(data, rim) : [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x, z]) => ({ x: x * radius, z: z * radius }));
  /** An edge that both outlines have is one edge. */
  const found = new Map<string, Edge>();
  for (const [corners, between] of [...land.map((corners) => [corners, LAND] as const), ...(rim ? [[rock, LAVA] as const] : [])]) {
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % corners.length];
      const key = `${a.x} ${a.z} ${b.x} ${b.z}`;
      const edge = found.get(key);
      if (edge) edge.between |= between;
      else found.set(key, { ax: a.x, az: a.z, bx: b.x, bz: b.z, between });
    });
  }
  const all = [...found.values()];
  const x = Math.min(...rock.map((p) => p.x)) - MARGIN - SHIFT;
  const z = Math.min(...rock.map((p) => p.z)) - MARGIN - SHIFT;
  const columns = Math.ceil((Math.max(...rock.map((p) => p.x)) + MARGIN - x) / SQUARE);
  const rows = Math.ceil((Math.max(...rock.map((p) => p.z)) + MARGIN - z) / SQUARE);
  const squares = Array.from({ length: columns * rows }, (_, i) => [x + ((i % columns) + 0.5) * SQUARE, z + (Math.floor(i / columns) + 0.5) * SQUARE]);

  const beyond = rim ? 0 : LAND | LAVA;
  const middles = new Uint8Array(squares.length).fill(beyond);
  const edges = squares.map(([cx, cz], i) => {
    // From far outside, straight to the middle
    for (const e of all) if (crosses(e, x - 10, cz, cx, cz)) middles[i] ^= e.between;
    const here = all.filter((e) => meets(e, cx, cz));
    return here.length > 0 ? here : null;
  });

  const reach = SQUARE * Math.SQRT1_2 + MARGIN;
  const around = <T extends { x: number; z: number }>(list: T[], cx: number, cz: number, far: (o: T) => number): T[] =>
    list.filter((o) => Math.hypot(o.x - cx, o.z - cz) < far(o) + reach);
  const shapes = squares.map(([cx, cz]): Shapes => {
    const here = {
      bowls: around(bowls, cx, cz, (b: Bowl) => b.radius),
      ridges: around(ridges, cx, cz, (r: Ridge) => r.radius + r.outside),
      hills: around(hills, cx, cz, (h: Hill) => Math.max(h.width, h.length)),
    };
    return Object.values(here).some((list) => list.length > 0) ? here : PLAIN;
  });
  const near = (px: number, pz: number): Shapes => shapes[squareAt(coast, px, pz)] ?? PLAIN;
  const coast: Coast = { level: data.level, shore: land.flatMap(sidesOf), x, z, columns, rows, middles, beyond, edges, near };
  return coast;
}

/** The place of a square in the lists, or -1 outside the map. */
function squareAt({ x, z, columns, rows }: Coast, px: number, pz: number): number {
  const i = Math.floor((px - x) / SQUARE);
  const j = Math.floor((pz - z) / SQUARE);
  return i >= 0 && j >= 0 && i < columns && j < rows ? j * columns + i : -1;
}

/** LAND and LAVA for whatever outline a spot is within: both on land. */
function within(coast: Coast, x: number, z: number): number {
  const at = squareAt(coast, x, z);
  if (at < 0) return coast.beyond;
  let found = coast.middles[at];
  const edges = coast.edges[at];
  if (!edges) return found;
  const cx = coast.x + ((at % coast.columns) + 0.5) * SQUARE;
  const cz = coast.z + (Math.floor(at / coast.columns) + 0.5) * SQUARE;
  for (const e of edges) if (crosses(e, cx, cz, x, z)) found ^= e.between;
  return found;
}

/** What there is at a spot: LAND, LAVA, or 0 for nothing. In a pit it is LAVA as well, whether there is any or not: what lies between the banks. */
export function areaAt(coast: Coast, x: number, z: number): number {
  const found = within(coast, x, z);
  return found & LAND ? LAND : found;
}

/** Is a spot within the outline of the rock? Then there is lava below, whatever lies above it. */
export const inRock = (coast: Coast, x: number, z: number): boolean => (within(coast, x, z) & LAVA) !== 0;
