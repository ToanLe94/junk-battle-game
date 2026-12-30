import type { Solid } from './arena';

// Where an arena is floors in the air with bridges between them, nobody can drive straight to wherever they want. This finds the
// way for the bots: which bridge comes next, and where to aim to get onto it.

export interface Point2 {
  x: number;
  z: number;
}

/** It joins two floors, `a` and `b`, given by their places in the list. `ends` is where it leaves the one and reaches the other. */
interface Bridge {
  a: number;
  b: number;
  ends: [Point2, Point2];
}

export interface Roads {
  floors: Solid[];
  bridges: Bridge[];
  /** Metres from the middle line of a bridge to its edges, or to the rails along them. */
  half: number;
  /** Metres from the middle of one floor to that of another, over the bridges. */
  far: number[][];
}

const apart = (a: Point2, b: Point2): number => Math.hypot(b.x - a.x, b.z - a.z);

export function buildRoads(floors: Solid[], bridges: Bridge[], half: number): Roads {
  const all = floors.map((_, i) => i);
  const far = all.map((a) => all.map((b) => (a === b ? 0 : Infinity)));
  for (const { a, b } of bridges) far[a][b] = far[b][a] = apart(floors[a], floors[b]);
  for (const by of all) for (const a of all) for (const b of all) far[a][b] = Math.min(far[a][b], far[a][by] + far[by][b]);
  return { floors, bridges: bridges.map(({ a, b, ends }) => ({ a, b, ends })), half, far };
}

/** How far outside a floor a spot is. Less than 0 on it. */
const outside = ({ sides }: Solid, { x, z }: Point2): number => sides.reduce((most, s) => Math.max(most, (x - s.x) * s.nx + (z - s.z) * s.nz), -Infinity);

/** How far a spot is from the middle line of a bridge. */
function beside({ ends: [p, q] }: Bridge, { x, z }: Point2): number {
  const [dx, dz] = [q.x - p.x, q.z - p.z];
  const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - p.x - dx * t, z - p.z - dz * t);
}

/** The place in the list of whatever has the smallest number. */
const least = <T>(list: T[], of: (o: T) => number): number => list.reduce((best, o, i) => (of(o) < of(list[best]) ? i : best), 0);

/** The floor a spot is on, or -1 and the bridge that is nearest. */
function whereIs({ floors, bridges }: Roads, spot: Point2): { floor: number; bridge: number } {
  const floor = least(floors, (f) => outside(f, spot));
  return outside(floors[floor], spot) <= 0 ? { floor, bridge: -1 } : { floor: -1, bridge: least(bridges, (b) => beside(b, spot)) };
}

/** It aims this far in front of the end of a bridge until it is in line with it, and then this far past it. */
const LEAD = 4;
/** It stays so far away from those. */
const CLEAR = 0.5;

/** `slack` is how far from its middle line a car may drive onto a bridge. */
function through(from: Point2, end: Point2, dx: number, dz: number, slack: number): Point2 {
  const before = (end.x - from.x) * dx + (end.z - from.z) * dz;
  const off = Math.abs((from.x - end.x) * dz - (from.z - end.z) * dx);
  const past = before <= 0 || (off * LEAD) / (before + LEAD) < slack ? LEAD : -LEAD;
  return { x: end.x + dx * past, z: end.z + dz * past };
}

/** Where a car this big has to drive right now to get from one spot to another: there, if nothing but floor is in between, or else to the end of the next bridge. */
export function nextStop(roads: Roads, from: Point2, to: Point2, radius: number): Point2 {
  const { bridges, floors, far, half } = roads;
  const slack = half - radius - CLEAR;
  const here = whereIs(roads, from);
  const there = whereIs(roads, to);
  if (here.floor === there.floor && here.bridge === there.bridge) return to;

  /** Metres that are left for whoever comes onto this floor at this spot. */
  const rest = (floor: number, at: Point2): number => {
    if (floor === there.floor) return apart(at, to);
    if (there.floor >= 0) return apart(at, floors[floor]) + far[floor][there.floor];
    const { a, b, ends } = bridges[there.bridge];
    return apart(at, floors[floor]) + Math.min(far[floor][a] + apart(floors[a], ends[0]) + apart(ends[0], to), far[floor][b] + apart(floors[b], ends[1]) + apart(ends[1], to));
  };

  let best = to;
  let shortest = Infinity;
  for (const [i, { a, b, ends }] of bridges.entries()) {
    const [dx, dz] = [(ends[1].x - ends[0].x) / apart(...ends), (ends[1].z - ends[0].z) / apart(...ends)];
    // From `b` to `a` is the other way around.
    for (const way of [1, -1]) {
      const [start, goal, near, end] = way > 0 ? [a, b, ends[0], ends[1]] : [b, a, ends[1], ends[0]];
      const onto = start === here.floor; // or it is on this bridge already, and the question is which end to take
      if (!onto && i !== here.bridge) continue;
      const first = onto ? near : end;
      const long = apart(from, first) + (onto ? (i === there.bridge ? apart(near, to) : apart(near, end) + rest(goal, end)) : rest(goal, end));
      if (long >= shortest) continue;
      shortest = long;
      best = through(from, first, dx * way, dz * way, slack);
    }
  }
  return best;
}
