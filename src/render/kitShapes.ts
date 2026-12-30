import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { cutout, lathe, layer, mirrored, type Corner } from './moulds';
import { BREAD, BUTTER, STEEL, WOOD, type Rgb } from './palette';
import { HOT, Sculpt, TURN, WHITE, up, type Vec3 } from './sculpt';

// Bread and wood, the way a blade went, and a coil (design/systems/effects.md, section 3). About 1 m big, like all shapes. What is
// white or grey takes the colour of a copy.

const SLICE = mirrored([[0, -0.5], [0.4, -0.5], [0.46, -0.43], [0.44, 0.06], [0.5, 0.19], [0.48, 0.35], [0.38, 0.46], [0.22, 0.5], [0.07, 0.47], [0, 0.44]]);

const HEART: Corner = [0, -0.02];
const THICK = 0.2;

/** The crust with its line, and on both sides of it the bread. */
function slice(line: number): Sculpt {
  const s = new Sculpt();
  cutout(s, SLICE, HEART, THICK, BREAD[2], [[1, BREAD[2]]]);
  s.line(line, '#5a3015');
  for (const side of [-1, 1]) {
    layer(s, SLICE, HEART, side * (THICK / 2 + 0.004), 0.84, BREAD[1]);
    layer(s, SLICE, HEART, side * (THICK / 2 + 0.008), 0.62, BREAD[0]);
  }
  return s;
}

/** A slice of toast, 1 m wide and high, standing upright, with a dark crust. */
export const toastData = (): VertexData => slice(0.04).data();

/** Butter that has melted on a slice, around the pat it comes from: two drops of it run down. */
const MOLTEN: Corner[] = [
  [0, 0.2], [0.14, 0.23], [0.25, 0.14], [0.27, 0], [0.22, -0.12], [0.21, -0.28], [0.17, -0.36], [0.11, -0.36], [0.08, -0.29], [0.045, -0.17],
  [-0.03, -0.18], [-0.07, -0.4], [-0.09, -0.5], [-0.13, -0.54], [-0.18, -0.5], [-0.2, -0.4], [-0.2, -0.2], [-0.27, -0.08], [-0.29, 0.05], [-0.22, 0.17], [-0.11, 0.22],
];

/** A giant one for an armor: molten butter on its front, to +z, with a pat that has not melted yet, and the marks of the grill on its back. */
export function slabData(): VertexData {
  const s = slice(0.03);
  const [front, heart] = [THICK / 2 + 0.012, [0.01, 0.12] as Corner];
  const pool = MOLTEN.map(([x, y]): Corner => [heart[0] + x, heart[1] + y]);
  layer(s, pool, heart, front, 1.13, BUTTER[2]);
  layer(s, pool, heart, front + 0.006, 1, BUTTER[1]);
  s.face([[-0.2, 0.2, front + 0.012], [-0.17, 0.25, front + 0.012], [-0.17, 0.05, front + 0.012], [-0.2, 0.08, front + 0.012]], '#fffbe0'); // it is wet
  // The pat, a little askew
  const corner = (x: number, y: number, z: number): Vec3 => [heart[0] + 0.03 + x - 0.25 * y, heart[1] + 0.02 + y + 0.25 * x, z];
  const [a, b, z] = [0.12, 0.09, front + 0.09];
  const pat: [number, number][] = [[-a, -b], [a, -b], [a, b], [-a, b]];
  pat.forEach(([x, y], i) => {
    const [u, v] = pat[(i + 1) % 4];
    s.outside = () => [x + u, y + v, 0];
    s.face([corner(1.12 * x, 1.12 * y, front), corner(1.12 * u, 1.12 * v, front), corner(u, v, z), corner(x, y, z)], BUTTER[2]);
  });
  s.outside = () => [0, 0, 1];
  s.face(pat.map(([x, y]) => corner(x, y, z)), BUTTER[0]);
  const back = -front;
  s.outside = () => [0, 0, -1];
  for (const x of [-0.18, 0, 0.18]) s.face([[x - 0.12, -0.24, back], [x - 0.07, -0.24, back], [x + 0.12, 0.24, back], [x + 0.07, 0.24, back]], BREAD[2]);
  return s.data();
}

const BOARD = mirrored([[0, -0.5], [0.34, -0.5], [0.4, -0.43], [0.4, 0.2], [0.34, 0.28], [0.13, 0.3], [0.13, 0.45], [0.08, 0.5], [0, 0.5]]);

/** A chopping board with its handle up, 1 m high, with the grain of the wood on both sides. */
export function boardData(): VertexData {
  const s = new Sculpt();
  cutout(s, BOARD, [0, -0.1], 0.11, WOOD[2], [[1, WOOD[1]]]);
  s.line(0.035, '#5a3015');
  for (const side of [-1, 1]) {
    const z = side * 0.063;
    s.outside = () => [0, 0, side];
    /** A stroke of the grain, thinner towards its ends. */
    const stroke = (x: number, from: number, to: number, wide: number, color: string) => {
      const bend = (from + to) / 2;
      s.face([[x, from, z], [x + wide, bend, z], [x, to, z], [x - wide, bend, z]], color);
    };
    stroke(-0.26, -0.42, 0.18, 0.02, WOOD[2]);
    stroke(-0.09, -0.45, 0.02, 0.018, WOOD[2]);
    stroke(0.06, -0.3, 0.24, 0.02, WOOD[2]);
    stroke(0.25, -0.44, 0.1, 0.022, WOOD[2]);
    stroke(0.16, -0.46, -0.05, 0.028, WOOD[0]);
    stroke(-0.18, -0.2, 0.24, 0.026, WOOD[0]);
    // The hole in its handle
    s.face(Array.from({ length: 8 }, (_, i): Vec3 => [0.045 * Math.sin((i / 8) * TURN), 0.4 + 0.045 * Math.cos((i / 8) * TURN), z]), '#3b2114');
  }
  return s.data();
}

/** How far a crescent goes around, radians. Three of them make a circle. */
export const CRESCENT = TURN / 3;
/** The way a blade went: an arc lying flat, 1 m from its middle to its sharp outer edge, with its thickest place at +z. It fades away inwards. */
export function crescentData(): VertexData {
  const s = new Sculpt();
  const steps = 20;
  const rows = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const a = (t - 0.5) * CRESCENT;
    const wide = 0.36 * Math.sin(Math.PI * t) ** 0.65;
    const at = (r: number, color: Rgb, solid: number) => s.point(Math.sin(a) * r, 0, Math.cos(a) * r, color, solid);
    return [at(1, WHITE, 1), at(1 - 0.1 * wide, WHITE, 1), at(1 - 0.1 * wide, HOT, 1), at(1 - 0.42 * wide, HOT, 0.95), at(1 - 0.42 * wide, WHITE, 0.75), at(1 - wide, WHITE, 0)];
  });
  for (let i = 0; i < steps; i++) for (const k of [0, 2, 4]) s.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
  return s.data({ normal: up });
}

const WIRE = '#ff8a2b';
/**
 * What Chảo has under its tail: a coil 1 m high and wide that stands on its foot, a plate of steel, at 0. It gets pressed together and
 * drawn out a lot, and its wire with it, which is round when it is about as long as it is wide.
 */
export function springData(): VertexData {
  const s = new Sculpt();
  const [turns, around, sides, thick, high, foot] = [3.5, 12, 4, 0.085, 0.058, 0.05];
  const count = turns * around;
  const [first, rise] = [foot + high, 1 - foot - 2 * high];
  const middle = (i: number): Vec3 => [0.4 * Math.sin((i / around) * TURN), first + rise * (i / count), 0.4 * Math.cos((i / around) * TURN)];
  s.outside = (x, y, z) => {
    // Away from the nearest place on the wire: the turn it belongs to follows from its height.
    const a = Math.atan2(x, z);
    const height = ((y - first) / rise) * turns;
    const turn = Math.round(height - a / TURN) + a / TURN;
    const [mx, my, mz] = middle(turn * around);
    return [x - mx, y - my, z - mz];
  };
  const rings = Array.from({ length: count + 1 }, (_, i) => {
    const [mx, my, mz] = middle(i);
    const a = (i / around) * TURN;
    return Array.from({ length: sides }, (_, k) => {
      const b = ((k + 0.5) / sides) * TURN;
      return s.point(mx + thick * Math.cos(b) * Math.sin(a), my + high * Math.sin(b), mz + thick * Math.cos(b) * Math.cos(a), WIRE);
    });
  });
  for (let i = 0; i < count; i++) for (let k = 0; k < sides; k++) s.quad(rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k]);
  lathe(s, [[0, 0, STEEL[2]], [0.476, 0, STEEL[1]], [0.476, foot, '#4a5068'], [0, foot, '#4a5068']], around);
  s.line(0.03, '#3a4057');
  return s.data();
}
