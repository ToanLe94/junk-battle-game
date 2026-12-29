import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { cutout, mirrored, type Corner } from './moulds';
import { BREAD, WOOD, type Rgb } from './palette';
import { HOT, Sculpt, TURN, WHITE, up, type Vec3 } from './sculpt';

// Bread and wood, the way a blade went, and a coil (design/systems/effects.md, section 3). About 1 m big, like all shapes. What is
// white or grey takes the colour of a copy.

const SLICE = mirrored([[0, -0.5], [0.4, -0.5], [0.46, -0.43], [0.44, 0.06], [0.5, 0.19], [0.48, 0.35], [0.38, 0.46], [0.22, 0.5], [0.07, 0.47], [0, 0.44]]);

/** A slice of toast, 1 m wide and high, standing upright: a dark crust, and the marks of the grill. */
export function toastData(): VertexData {
  const s = new Sculpt();
  cutout(s, SLICE, [0, -0.02], 0.2, BREAD[2], [[1, BREAD[2]], [0.84, BREAD[1]], [0.62, BREAD[0]]]);
  s.line(0.04, '#5a3015');
  return s.data();
}

/** The crust of the same slice, with nothing in it: for whoever has to see through it. */
export function crustData(): VertexData {
  const s = new Sculpt();
  const thick = 0.2;
  const inner = SLICE.map(([x, y]): Corner => [0.86 * x, -0.02 + 0.88 * (y + 0.02)]);
  const strip = (from: Corner[], to: Corner[], z1: number, z2: number, color: string) => {
    for (let i = 0; i < from.length; i++) {
      const k = (i + 1) % from.length;
      s.face([[...from[i], z1], [...from[k], z1], [...to[k], z2], [...to[i], z2]], color);
    }
  };
  s.outside = (x, y) => [x, y + 0.02, 0];
  strip(SLICE, SLICE, -thick / 2, thick / 2, BREAD[2]);
  s.outside = (x, y) => [-x, -y - 0.02, 0];
  strip(inner, inner, -thick / 2, thick / 2, BREAD[1]);
  for (const side of [-1, 1]) {
    s.outside = () => [0, 0, side];
    strip(SLICE, inner, (side * thick) / 2, (side * thick) / 2, BREAD[2]);
  }
  s.line(0.022, '#5a3015');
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

/** What Chảo turns into: a coil 1 m high and wide, standing on 0. */
export function springData(): VertexData {
  const s = new Sculpt();
  const [turns, around, sides, thick] = [3.5, 10, 5, 0.075];
  const count = turns * around;
  const middle = (i: number): Vec3 => [0.42 * Math.sin((i / around) * TURN), thick + (1 - 2 * thick) * (i / count), 0.42 * Math.cos((i / around) * TURN)];
  s.outside = (x, y, z) => {
    // Away from the nearest place on the wire: the turn it belongs to follows from its height.
    const a = Math.atan2(x, z);
    const height = ((y - thick) / (1 - 2 * thick)) * turns;
    const turn = Math.round(height - a / TURN) + a / TURN;
    const [mx, my, mz] = middle(turn * around);
    return [x - mx, y - my, z - mz];
  };
  const rings = Array.from({ length: count + 1 }, (_, i) => {
    const [mx, my, mz] = middle(i);
    const a = (i / around) * TURN;
    return Array.from({ length: sides }, (_, k) => {
      const b = (k / sides) * TURN;
      return s.point(mx + thick * Math.cos(b) * Math.sin(a), my + thick * Math.sin(b), mz + thick * Math.cos(b) * Math.cos(a));
    });
  });
  for (let i = 0; i < count; i++) for (let k = 0; k < sides; k++) s.quad(rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k]);
  s.line(0.03, '#3a4057');
  return s.data();
}
