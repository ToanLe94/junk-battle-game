import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { pebble } from './moulds';
import type { Rgb } from './palette';
import { HOT, Sculpt, TURN, WHITE, up, type Vec3 } from './sculpt';

// What the skills are drawn with that is no thing: fire, ice, wind, water under pressure and lightning (design/systems/effects.md,
// section 3). Like all shapes they are about 1 m big; the copies give them size, place and colour. What is white takes the colour
// of a copy.

/** Ice is brighter than anything else: light runs through it, so it glows even on its dark side. From white to blue. */
const FROST: readonly Rgb[] = [[1.15, 1.45, 1.25], [0.76, 1.28, 1.2], [0.6, 1.2, 1.16]];
/** The line around it. */
const DEEP = '#2f6f9c';

/**
 * A tongue of fire, 1 m high and 0.8 m wide, standing on 0: white-hot inside, then a paler shade of its colour, then the
 * colour itself. The outer two are inside out, so that from any side they show around the one within.
 */
export function flameData(): VertexData {
  const s = new Sculpt();
  const sides = 6;
  /** The middle of the fire at a height: it licks to one side. */
  const middle = (y: number): [x: number, z: number] => [0.15 * Math.sin(4 * y) * y, 0.1 * Math.sin(3 * y + 1) * y];
  /** [share of the height, share of the width] */
  const profile = [[0, 0.62], [0.14, 0.94], [0.32, 1], [0.6, 0.68], [0.82, 0.32]];
  const layer = (width: number, height: number, color: Rgb, side: 1 | -1) => {
    s.outside = (x, y, z) => {
      const [mx, mz] = middle(y);
      return [side * (x - mx), 0.01 * side, side * (z - mz)];
    };
    const rings = profile.map(([h, w]) => {
      const [mx, mz] = middle(h * height);
      return Array.from({ length: sides }, (_, i) => {
        const angle = (i / sides) * TURN;
        return s.point(mx + (Math.sin(angle) * w * width) / 2, h * height, mz + (Math.cos(angle) * w * width) / 2, color);
      });
    });
    const [mx, mz] = middle(height);
    const tip = s.point(mx, height, mz, color);
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      for (let r = 0; r + 1 < rings.length; r++) s.quad(rings[r][i], rings[r][next], rings[r + 1][next], rings[r + 1][i]);
      s.tri(rings[rings.length - 1][i], rings[rings.length - 1][next], tip);
    }
    // Its floor, which is seen from above when the near side of a layer is not there.
    s.outside = up;
    const floor = s.point(0, 0, 0, color);
    for (let i = 0; i < sides; i++) s.tri(floor, rings[0][i], rings[0][(i + 1) % sides]);
  };
  layer(0.36, 0.6, HOT, 1);
  layer(0.58, 0.8, [1.5, 2.2, 2.6], -1);
  layer(0.8, 1, WHITE, -1);
  return s.data({ normal: (x, _, z) => [x, 0.2, z] });
}

/** Three ribbons of water that wind up around a car: 2 m across, 1 m high. White in the middle, pointed at both ends. */
export function whirlData(): VertexData {
  const s = new Sculpt();
  const steps = 18;
  for (let ribbon = 0; ribbon < 3; ribbon++) {
    const rows = Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const angle = (ribbon / 3 + 0.62 * t) * TURN;
      const half = 0.13 * Math.sin(Math.PI * t) ** 0.6;
      const at = (across: number, color: Rgb) => s.point(Math.sin(angle), 0.13 + 0.74 * t + across * half, Math.cos(angle), color, 0.92);
      return [at(-1, WHITE), at(-0.42, WHITE), at(-0.42, HOT), at(0.42, HOT), at(0.42, WHITE), at(1, WHITE)];
    });
    for (let i = 0; i < steps; i++) for (const k of [0, 2, 4]) s.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
  }
  return s.data({ normal: (x, _, z) => [x, 0, z] });
}

/** A bar of soap with foam on one corner, 1 m long. */
export function soapData(): VertexData {
  const s = new Sculpt();
  pebble(s, [0.7, 0.42, 1], 0.36, '#ff9ccf');
  pebble(s, [0.46, 0.1, 0.68], 0.5, '#ffd3ea', [0, 0.185, 0], 12, 4);
  for (const [x, y, z, size] of [[0.24, 0.2, 0.34, 0.34], [0.08, 0.24, 0.44, 0.24], [0.33, 0.1, 0.12, 0.22]]) pebble(s, [size, size, size], 1, '#ffffff', [x, y, z], 8, 5);
  s.line(0.04, '#8c3f78');
  return s.data();
}

/** A cube of ice, 1 m wide: pale blue faces with white edges, and two strokes of light on each. */
export function cubeData(): VertexData {
  const s = new Sculpt();
  const [half, flat] = [0.5, 0.38];
  /** Swap the axes around: `axis` is the one that comes first. */
  const turned = (axis: number, a: number, b: number, c: number): Vec3 => (axis === 0 ? [a, b, c] : axis === 1 ? [c, a, b] : [b, c, a]);
  s.outside = (x, y, z) => [x, y, z];
  const faces: [axis: number, side: number][] = [0, 1, 2].flatMap((axis) => [-1, 1].map((side): [number, number] => [axis, side]));
  for (const [axis, side] of faces) {
    s.face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([b, c]) => turned(axis, side * half, b * flat, c * flat)), FROST[axis === 1 ? 1 : 2]);
    // Its edge with the next axis, for both sides of that one.
    for (const other of [-1, 1]) {
      s.face([
        turned(axis, side * half, other * flat, -flat), turned(axis, side * half, other * flat, flat),
        turned(axis, side * flat, other * half, flat), turned(axis, side * flat, other * half, -flat),
      ], FROST[0]);
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) s.face([[x * half, y * flat, z * flat], [x * flat, y * half, z * flat], [x * flat, y * flat, z * half]], FROST[0]);
  s.line(0.05, DEEP);
  for (const [axis, side] of faces) {
    for (const [from, to, wide] of [[-0.26, 0.16, 0.05], [-0.06, 0.2, 0.028]]) {
      const high = side * (half + 0.006);
      s.outside = () => turned(axis, side, 0, 0);
      const off = 0.13 * (wide > 0.04 ? -1 : 1);
      s.face([[from - wide, from + off + wide], [from + wide, from + off - wide], [to + wide, to + off - wide], [to - wide, to + off + wide]]
        .map(([b, c]) => turned(axis, high, b, c)), FROST[0]);
    }
  }
  return s.data();
}

/** A six-sided crystal of ice, 1 m high and about half as wide, with its foot a little in the ground. */
export function spikeData(): VertexData {
  const s = new Sculpt();
  const tip: Vec3 = [0.05, 1, 0.03];
  const shades = [0, 2, 1, 2, 0, 1].map((i) => FROST[i]);
  const ring = (r: number, y: number, sway: number): Vec3[] =>
    shades.map((_, i) => [Math.sin((i / 6) * TURN) * r * (i % 2 ? 1.12 : 0.92), y + (i % 3) * sway, Math.cos((i / 6) * TURN) * r * (i % 2 ? 1.12 : 0.92)]);
  const [foot, shoulder] = [ring(0.19, -0.1, 0), ring(0.25, 0.56, 0.05)];
  s.outside = (x, _, z) => [x, 0.1, z];
  shades.forEach((color, i) => {
    const next = (i + 1) % 6;
    s.face([foot[i], foot[next], shoulder[next], shoulder[i]], color);
    s.face([shoulder[i], shoulder[next], tip], i % 2 ? color : FROST[0]);
  });
  s.line(0.035, DEEP);
  return s.data();
}

/**
 * One gust of something that blows out of a gun in a cone: 1 m from its tip at 0 up to where it is widest, 1 m from the middle to the
 * edge there. It is made of streaks that begin as nothing and end in a round, bright front, and each of them winds `twist` turns
 * around on its way. A copy that grows from its tip runs along the cone.
 */
export function gustData(streaks: number, twist: number): VertexData {
  const s = new Sculpt();
  const steps = 8;
  for (let layer = 0; layer < 2; layer++) {
    const count = layer ? Math.ceil(streaks / 2) : streaks;
    for (let k = 0; k < count; k++) {
      // Uneven, or it would look like a machine part.
      const [start, front] = [(k + 0.5 * layer) / count, 1 - 0.1 * ((k * 0.618 + 0.3 * layer) % 1)];
      const half = ((layer ? 0.36 : 0.3) * TURN) / count;
      const rows = Array.from({ length: steps + 1 }, (_, i) => {
        const t = i / steps;
        const far = front * (0.42 + 0.58 * t);
        const r = far * (layer ? 0.5 : 1);
        const a = (start + twist * t) * TURN;
        const wide = half * Math.sin(Math.PI * Math.min(1, 0.06 + 0.88 * t ** 1.6)) ** 0.7;
        const at = (across: number, color: Rgb, solid: number) =>
          s.point(Math.sin(a + across * wide) * r, far, Math.cos(a + across * wide) * r, color, solid * t ** 0.8);
        return [at(-1, WHITE, 0.8), at(-0.45, WHITE, 0.95), at(-0.45, HOT, 0.95), at(0.45, HOT, 0.95), at(0.45, WHITE, 0.95), at(1, WHITE, 0.8)];
      });
      for (let i = 0; i < steps; i++) for (const c of [0, 2, 4]) s.quad(rows[i][c], rows[i][c + 1], rows[i + 1][c + 1], rows[i + 1][c]);
    }
  }
  return s.data({ normal: (x, _, z) => [x, 0, z] });
}

/** Lightning: 1 m of it from 0 along +z, white inside with a rim of its colour. Two of them cross in it, so it is never seen edge-on. */
export function arcData(): VertexData {
  const s = new Sculpt();
  const path = [[0, 0], [0.09, 0.14], [-0.07, 0.3], [0.1, 0.46], [-0.04, 0.6], [0.08, 0.76], [-0.06, 0.88], [0, 1]];
  for (const upright of [0, 1]) {
    const rows = path.map(([aside, along], i) => {
      const wide = i === 0 || i === path.length - 1 ? 0.012 : 0.045;
      const at = (off: number, color: Rgb, solid: number) => {
        const x = (upright ? -0.6 : 1) * aside + off * wide;
        return upright ? s.point(0, x, along, color, solid) : s.point(x, 0, along, color, solid);
      };
      return [at(-2.1, WHITE, 0.55), at(-1, WHITE, 0.9), at(-1, HOT, 1), at(1, HOT, 1), at(1, WHITE, 0.9), at(2.1, WHITE, 0.55)];
    });
    for (let i = 0; i + 1 < rows.length; i++) for (const c of [0, 2, 4]) s.quad(rows[i][c], rows[i][c + 1], rows[i + 1][c + 1], rows[i + 1][c]);
  }
  return s.data({ normal: up });
}

/** A snowflake 1 m across, lying flat. */
export function flakeData(): VertexData {
  const s = new Sculpt();
  for (let arm = 0; arm < 6; arm++) {
    const a = (arm / 6) * TURN;
    /** A bar from one spot to another, seen from the middle of the flake along this arm. */
    const bar = (from: [aside: number, out: number], to: [aside: number, out: number], half: number) => {
      const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
      const long = Math.hypot(dx, dz);
      const [nx, nz] = [(dz / long) * half, (-dx / long) * half];
      const corners = [[from[0] - nx, from[1] - nz], [from[0] + nx, from[1] + nz], [to[0] + nx, to[1] + nz], [to[0] - nx, to[1] - nz]]
        .map(([x, z]) => s.point(x * Math.cos(a) + z * Math.sin(a), 0, z * Math.cos(a) - x * Math.sin(a), WHITE));
      s.quad(corners[0], corners[1], corners[2], corners[3]);
    };
    bar([0, 0], [0, 0.5], 0.045);
    for (const side of [-1, 1]) bar([0, 0.26], [side * 0.14, 0.4], 0.034);
  }
  return s.data({ normal: up });
}
