import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { MeshKit } from './meshKit';
import { pebble, pipe } from './moulds';
import { CAR, GUM, INK, ROPE, STEEL } from './palette';
import { Sculpt, TURN, type Vec3 } from './sculpt';

// The traps that fall from the sky, and what they tie a car up with (design/systems/items.md, section 10). A trap stands on the
// ground instead of floating over it: that is one way to tell it from an item. All of them are about 1.5 m wide.

/** The iron of a bomb: not as black as the line around it, or the two would run into one. */
export const IRON = '#434c6e';
const BRASS = ['#ffd261', '#f0a02c'];
const HEMP_LINE = '#5b3818';

/** A loop around a car as seen from above, 1 m from its middle to each side: a square with round corners, as cars are no circles. */
function loop(turn: number, size = 1): [x: number, z: number] {
  const [sin, cos] = [Math.sin(turn * TURN), Math.cos(turn * TURN)];
  const r = size * (sin ** 6 + cos ** 6) ** (-1 / 6);
  return [r * sin, r * cos];
}

type Path = [...Vec3, thick: number][];
/** Laid rope: every other piece of it is thinner and darker, which is all that shows of its strands from a distance. */
const strands = (path: Vec3[], thick: number): Path => path.map((at, i) => [...at, i % 2 ? 0.72 * thick : thick]);
const laid = (i: number): string => ROPE[i % 2];

/** A loop of rope that lies level. Stretched to the size of a car it goes once around it. */
export function ropeData(): VertexData {
  const s = new Sculpt();
  const steps = 36;
  pipe(s, strands(Array.from({ length: steps + 1 }, (_, i): Vec3 => {
    const [x, z] = loop(i / steps);
    return [x, 0, z];
  }), 0.085), laid, 6);
  s.line(0.022, HEMP_LINE);
  return s.data();
}

/** What a rope is tied with, 1 m wide, its front to +z: two loops, two ends that hang down, and the knot. */
export function bowData(): VertexData {
  const s = new Sculpt();
  for (const side of [-1, 1]) {
    pipe(s, strands(Array.from({ length: 11 }, (_, i): Vec3 => {
      const a = (i / 10) * TURN;
      // A drop lying on its side, with its tip in the knot
      const out = 0.25 * (1 - Math.cos(a));
      return [side * out, 0.13 * (out / 0.5) + 0.2 * Math.sin(a) * (0.35 + 1.3 * out), 0.02 * Math.sin(2 * a)];
    }), 0.062), laid, 5);
    pipe(s, strands([[0, 0, 0.02], [side * 0.1, -0.16, 0.05], [side * 0.17, -0.32, 0.03], [side * 0.27, -0.46, 0.06]], 0.06), laid, 5);
  }
  pebble(s, [0.24, 0.22, 0.2], 0.8, ROPE[0], [0, 0, 0.03], 8, 5);
  s.line(0.022, HEMP_LINE);
  return s.data();
}

/** Gum that is drawn from a wheel to the ground, away to +z: three strings, thin in the middle and thick where they stick. It stands on 0. */
export function gummyData(): VertexData {
  const s = new Sculpt();
  const [light, pink, deep] = GUM;
  for (const [turn, far, color] of [[-0.85, 0.8, deep], [0.06, 1, pink], [0.8, 0.86, deep]] as const) {
    const [x, z] = [Math.sin(turn), Math.cos(turn)];
    pipe(s, Array.from({ length: 8 }, (_, i): [...Vec3, number] => {
      const t = i / 7;
      return [far * t * x, 0.02 + 0.62 * (1 - t) ** 1.7, far * t * z, 0.05 + 0.15 * (2 * t - 1) ** 4];
    }), color, 6);
    pebble(s, [0.4, 0.13, 0.36], 0.9, turn > 0.5 ? light : color, [far * x, 0.02, far * z], 8, 4);
  }
  s.line(0.026, '#8c2a5e');
  return s.data();
}

/** One link of a chain, `long` metres from end to end, along `yaw`. It lies flat or stands on its edge. */
export function link(s: Sculpt, [x, y, z]: Vec3, yaw: number, stands: boolean, long: number, color: string): void {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const [half, wide, thick] = [0.5 * long, 0.31 * long, 0.115 * long];
  pipe(s, Array.from({ length: 9 }, (_, i): [...Vec3, number] => {
    const a = ((i + 0.5) / 8) * TURN;
    const along = half * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8;
    const aside = wide * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.6;
    return stands ? [x + along * sin, y + aside, z + along * cos, thick] : [x + along * sin + aside * cos, y, z + along * cos - aside * sin, thick];
  }), color, 4);
}

/** A loop of chain with an even number of links, as level as the loop of rope. */
function links(s: Sculpt, count: number, size: number, up: number, start = 0): void {
  for (let i = 0; i < count; i++) {
    const [[x, z], [ax, az], [bx, bz]] = [i, i - 0.5, i + 0.5].map((k) => loop(start + k / count, size));
    link(s, [x, up, z], Math.atan2(bx - ax, bz - az), i % 2 === 1, 1.42 * Math.hypot(bx - ax, bz - az), STEEL[i % 2]);
  }
}

export function chainData(): VertexData {
  const s = new Sculpt();
  links(s, 14, 1, 0);
  s.line(0.022, INK);
  return s.data();
}

/** A padlock that has snapped shut, 1 m high, its middle at 0, with a keyhole on both sides. */
export function lockData(): VertexData {
  const s = new Sculpt();
  pipe(s, [[-0.21, 0.02, 0, 0.068], [-0.21, 0.22, 0, 0.068], [-0.15, 0.36, 0, 0.068], [0, 0.43, 0, 0.068], [0.15, 0.36, 0, 0.068], [0.21, 0.22, 0, 0.068], [0.21, 0.02, 0, 0.068]], STEEL[0], 6);
  pebble(s, [0.76, 0.58, 0.34], 0.36, BRASS[0], [0, -0.2, 0], 16, 7);
  // A band around its foot, so that it does not look like a bar of butter
  pebble(s, [0.79, 0.16, 0.37], 0.3, BRASS[1], [0, -0.38, 0], 16, 4);
  s.line(0.03, INK);
  for (const side of [-1, 1]) {
    s.outside = () => [0, 0, side];
    const z = side * 0.178;
    s.face(Array.from({ length: 10 }, (_, i): Vec3 => [0.075 * Math.sin((i / 10) * TURN), -0.13 + 0.075 * Math.cos((i / 10) * TURN), z]), INK);
    s.face([[-0.035, -0.14, z], [0.035, -0.14, z], [0.055, -0.29, z], [-0.055, -0.29, z]], INK);
  }
  return s.data();
}

/** Where the fuse of a bomb burns, metres from its foot. */
export const FUSE: Vec3 = [0.4, 1.5, 0];

/**
 * Bom Hẹn Giờ: round, black and in a bad mood. Its front (+z) looks at whoever comes near, and over its ears it wears two dials, so
 * that it says from every side what it is. It stands on 0.
 */
export function buildBomb(kit: MeshKit): MeshKit {
  const up = 0.66;
  kit.sphere(1.26, [0, up, 0], IRON, 9).cylinder({ bottom: 0.44, top: 0.4, height: 0.2, sides: 14 }, [0, up + 0.66, 0], STEEL[1]);
  for (const side of [-1, 1]) {
    kit
      .line(0.04)
      .cylinder({ bottom: 0.66, height: 0.16, sides: 18 }, [side * 0.6, up, 0], '#ff4b3a', 'x')
      .line(0)
      .cylinder({ bottom: 0.52, height: 0.04, sides: 18 }, [side * 0.68, up, 0], '#fffaf0', 'x')
      .box([0.03, 0.2, 0.05], [side * 0.7, up + 0.09, 0], INK)
      .box([0.03, 0.05, 0.17], [side * 0.7, up, 0.06], INK)
      // Its eyes, and brows that run down to the middle
      .line(0.03)
      .ball([0.3, 0.34, 0.12], [side * 0.18, up + 0.12, 0.55], '#ffffff', 5)
      .box([0.34, 0.1, 0.1], [side * 0.2, up + 0.33, 0.56], INK, 0, side * 0.38)
      .line(0)
      .ball([0.12, 0.15, 0.08], [side * 0.14, up + 0.09, 0.61], INK, 4);
  }
  // Teeth that it grits
  kit.line(0.03).box([0.46, 0.17, 0.1], [0, up - 0.22, 0.56], '#ffffff').line(0);
  for (const x of [-0.115, 0, 0.115]) kit.box([0.025, 0.17, 0.02], [x, up - 0.22, 0.615], INK);
  kit.box([0.46, 0.022, 0.02], [0, up - 0.22, 0.615], INK);
  const s = new Sculpt();
  pipe(s, strands([[0, up + 0.7, 0], [0.02, up + 0.86, 0], [0.1, up + 0.96, 0], [0.2, up + 0.95, 0], [0.3, up + 0.86, 0], [FUSE[0], FUSE[1], FUSE[2]]], 0.062), laid, 6);
  s.line(0.028, INK);
  return kit.shape(s.data(), 1);
}

/** How high its bubble sits on it, metres. That swells and bursts all the time, so it is drawn by itself (itemLooks.ts). */
export const BUBBLE = 0.3;

/** Kẹo Cao Su: chewed, spat out, and drawn into strings, with its silver paper still sticking to it. It stands on 0. */
export function buildGum(kit: MeshKit): MeshKit {
  const [light, pink, deep] = GUM;
  kit
    .line(0.045, '#8c2a5e')
    .ball([1.36, 0.5, 1.26], [0, 0, 0], pink, 7)
    .ball([0.84, 0.56, 0.78], [0.04, 0.16, 0.02], pink, 6);
  for (const [turn, far, wide, high] of [[0.03, 0.64, 0.46, 0.34], [0.2, 0.72, 0.38, 0.26], [0.41, 0.62, 0.5, 0.32], [0.6, 0.72, 0.36, 0.26], [0.79, 0.66, 0.44, 0.34]]) {
    kit.ball([wide, high, wide], [far * Math.sin(turn * TURN), 0, far * Math.cos(turn * TURN)], turn < 0.5 ? pink : deep, 4);
  }
  return kit
    .line(0)
    .ball([0.26, 0.06, 0.12], [0.2, 0.43, 0.12], light, 3, -0.3)
    .line(0.035)
    .box([0.5, 0.05, 0.34], [-0.46, 0.28, -0.34], '#eef2fb', 0.5, 0.55)
    .box([0.34, 0.09, 0.2], [-0.38, 0.38, -0.3], light, 0.5, 0.55)
    .line(0)
    .box([0.5, 0.055, 0.06], [-0.46, 0.283, -0.34], '#6cc8ff', 0.5, 0.55);
}

/** Dây Thừng: a coil that rears its end like a snake, with a knot for a head. It stands on 0. */
export function buildRope(kit: MeshKit): MeshKit {
  const s = new Sculpt();
  /** Once around at this size and height, and on to the next one: a coil, and not four rings. */
  const around = 18.6;
  const coil: Vec3[] = Array.from({ length: 59 }, (_, i) => {
    const turn = i / around;
    const r = 0.7 - 0.1 * turn;
    return [r * Math.sin(turn * TURN), 0.1 + 0.12 * turn, r * Math.cos(turn * TURN)];
  });
  /** Every other time around it is darker, or all of it would look like a basket. */
  const banded = (i: number): string => ROPE[(i % 2) + (Math.floor(i / around) % 2 ? 0 : 1)];
  const [x, y, z] = coil[coil.length - 1];
  const head: Vec3[] = [[x + 0.16, y + 0.1, z + 0.12], [x + 0.36, y + 0.3, z + 0.18], [x + 0.36, y + 0.55, z + 0.2], [x + 0.2, y + 0.74, z + 0.26], [x + 0.18, y + 0.92, z + 0.36]];
  pipe(s, strands([...coil, ...head], 0.115), banded, 6);
  const [kx, ky, kz] = head[head.length - 1];
  pebble(s, [0.34, 0.3, 0.36], 0.85, ROPE[0], [kx, ky + 0.02, kz + 0.04], 8, 6);
  pipe(s, strands([[kx, ky + 0.06, kz + 0.14], [kx + 0.08, ky + 0.1, kz + 0.32], [kx + 0.03, ky, kz + 0.46]], 0.075), laid, 5);
  s.line(0.03, HEMP_LINE);
  return kit.shape(s.data(), 1);
}

/** Xích Sắt: two loops on top of each other. The padlock that waits in the middle is drawn by itself, because it is not still (itemLooks.ts). */
export function buildChain(kit: MeshKit): MeshKit {
  const s = new Sculpt();
  links(s, 8, 0.62, 0.11);
  links(s, 8, 0.52, 0.3, 0.05);
  // The end that is left over
  link(s, [0.78, 0.1, 0.42], 0.9, true, 0.44, STEEL[1]);
  link(s, [1.0, 0.07, 0.6], 1.1, false, 0.44, STEEL[0]);
  s.line(0.028, INK);
  return kit.shape(s.data(), 1).line(0).cylinder({ bottom: 0.9, height: 0.05, sides: 12 }, [0, 0.03, 0], CAR.metal);
}
