import type { GlbMesh } from './glb';

// The windows of a car model: every part whose name starts with "glass" (design/systems/car-models.md, section 3.5).
// A pane is see-through, a little blue, and has streaks of light across it, the way glass is drawn in a cartoon.
// Only maths, so it can be tested.

/** The colour of a pane, and how much of it lies over what is behind: along its lower edge, and along its upper one. */
const TINT = [0.7, 0.9, 1];
const VEIL = [0.1, 0.3];
/**
 * The streaks. Each is as wide as this share of the pane, with its middle this far to the right of the middle of the
 * pane, as a share of its width too. They lean to the right by `LEAN` radians, and are bright at the top and faint
 * at the bottom.
 */
const STREAKS: [middle: number, width: number][] = [[0.27, 0.1], [0.385, 0.035]];
const LEAN = 0.42;
const SHINE = [0.16, 0.62];

/** What a pane is drawn from: a colour for every corner, and how much of it shows. */
export interface Pane {
  positions: Float32Array;
  normals: Float32Array;
  /** Red, green, blue and how solid, for every corner. */
  colors: Float32Array;
  /** The pane first, then the streaks on it, which are drawn over it. */
  indices: Uint32Array;
  /** How many of them are the pane itself. */
  plain: number;
}

type Point = [x: number, y: number, z: number];

/**
 * A pane of glass, from the flat piece that the bake tool cut out of a wall. Seen from outside, right is to the right
 * and up is up, whichever way the window looks.
 */
export function paneOf({ positions, normals, indices }: GlbMesh): Pane {
  const count = positions.length / 3;
  const at = (i: number): Point => [positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]];
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (v: number[]): Point => {
    const long = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / long, v[1] / long, v[2] / long];
  };
  // Out of the car: square to the pane, on the side that its corners face. Their own directions are rounded off where the
  // pane met the wall, so they only say which side.
  const cross = (a: number[], b: number[]): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const square = [0, 0, 0];
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [at(indices[t]), at(indices[t + 1]), at(indices[t + 2])];
    cross(b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k])).forEach((v, k) => (square[k] += v));
  }
  const faced = [0, 1, 2].map((k) => normals.reduce((sum, v, i) => (i % 3 === k ? sum + v : sum), 0));
  const out = unit(square.map((v) => v * (dot(square, faced) < 0 ? -1 : 1)));
  // Up along the pane, or towards the nose for one that lies flat. To the right for somebody who looks at it from outside.
  const lying = Math.abs(out[1]) > 0.98;
  const high = lying ? [0, 0, 1] : [0, 1, 0];
  const up = unit(high.map((v, k) => v - out[k] * dot(high, out)));
  const right = cross(out, up);
  const span = (way: Point) => {
    const all = Array.from({ length: count }, (_, i) => dot(at(i), way));
    return [Math.min(...all), Math.max(...all)];
  };
  const [[left, far], [low, top]] = [span(right), span(up)];
  const [wide, tall] = [far - left || 1, top - low || 1];
  /** 0 at the lower edge of the pane, 1 at the upper one. */
  const height = (p: Point) => (dot(p, up) - low) / tall;
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

  const corners: number[] = [...positions];
  const faces: number[] = [...normals];
  const colors: number[] = [];
  for (let i = 0; i < count; i++) colors.push(...TINT, lerp(VEIL[0], VEIL[1], height(at(i))));
  const list: number[] = [...indices];

  // A streak is what lies between two lines that lean. Every triangle of the pane gives the part of it that is in there.
  const across: Point = unit(right.map((v, k) => v * Math.cos(LEAN) - up[k] * Math.sin(LEAN)));
  const middle = [0, 1, 2].map((k) => right[k] * (left + far) / 2 + up[k] * (low + top) / 2);
  for (const [where, width] of STREAKS) {
    const from = dot(middle, across) + (where - width / 2) * wide;
    const borders = [(p: Point) => dot(p, across) - from, (p: Point) => from + width * wide - dot(p, across)];
    for (let t = 0; t < indices.length; t += 3) {
      let ring = [at(indices[t]), at(indices[t + 1]), at(indices[t + 2])];
      for (const border of borders) {
        const depth = ring.map(border);
        const cut: Point[] = [];
        ring.forEach((p, c) => {
          const next = (c + 1) % ring.length;
          if (depth[c] >= 0) cut.push(p);
          if (depth[c] * depth[next] < 0) {
            const part = depth[c] / (depth[c] - depth[next]);
            cut.push([0, 1, 2].map((k) => lerp(p[k], ring[next][k], part)) as Point);
          }
        });
        ring = cut;
      }
      if (ring.length < 3) continue;
      const first = corners.length / 3;
      for (const p of ring) {
        corners.push(...p);
        faces.push(...out);
        colors.push(1, 1, 1, lerp(SHINE[0], SHINE[1], height(p)));
      }
      for (let c = 2; c < ring.length; c++) list.push(first, first + c - 1, first + c);
    }
  }
  return { positions: Float32Array.from(corners), normals: Float32Array.from(faces), colors: Float32Array.from(colors), indices: Uint32Array.from(list), plain: indices.length };
}
