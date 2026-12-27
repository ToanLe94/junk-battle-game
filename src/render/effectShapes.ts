import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { MeshKit } from './meshKit';
import { POO, WATER, rgb, type Rgb } from './palette';

// The shapes effects are drawn with, apart from the plain ones in shapes.ts. All are about 1 m big and stand at 0; the
// copies give them their size, place and colour. White parts take the colour of a copy as it is.

type Vec3 = [x: number, y: number, z: number];
/** Which way is outside at a point. */
type Outside = (x: number, y: number, z: number) => Vec3;

const WHITE: Rgb = [1, 1, 1];
/** So bright that any colour multiplied with it turns almost white. */
const HOT: Rgb = [4, 4, 4];
/** The line around a white shape: the colour of a copy, a lot darker. */
const DARK: Rgb = [0.3, 0.26, 0.42];
/** Where something wet and flat shines: the colour of a copy, a lot lighter. */
const SHINE: Rgb = [1.7, 1.7, 1.7];
const TURN = 2 * Math.PI;

const up: Outside = () => [0, 1, 0];
const fromMiddle: Outside = (x, y, z) => [x, y, z];

/** Triangles that share their corners, so light runs smoothly over them. Every corner has a colour of its own. */
class Sculpt {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly sides: Outside[] = [];
  /** Triangles added from now on show to this side. */
  outside: Outside = up;

  /** A corner. `lit` 0 marks the dark line around a shape, which the toon material leaves flat. Returns its number. */
  point(x: number, y: number, z: number, color: Rgb | string = WHITE, lit = 1): number {
    const [r, g, b] = typeof color === 'string' ? rgb(color) : color;
    this.positions.push(x, y, z);
    this.colors.push(r, g, b, lit);
    return this.positions.length / 3 - 1;
  }

  tri(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
    this.sides.push(this.outside);
  }

  /** Four corners, named the way round. */
  quad(a: number, b: number, c: number, d: number): void {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  /** `normal` says which way a corner faces, for shapes whose corners are not shared; otherwise that follows from the triangles around it. */
  data({ normal }: { normal?: Outside } = {}): VertexData {
    const p = this.positions;
    const indices = [...this.indices];
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
      const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
      const v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const o = this.sides[i / 3]((p[a] + p[b] + p[c]) / 3, (p[a + 1] + p[b + 1] + p[c + 1]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3);
      // Babylon shows the side from which the corners run clockwise.
      if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] > 0) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
    }
    const data = new VertexData();
    data.positions = [...p];
    data.colors = [...this.colors];
    data.indices = indices;
    data.normals = [];
    if (normal) {
      for (let i = 0; i < p.length; i += 3) {
        const [x, y, z] = normal(p[i], p[i + 1], p[i + 2]);
        const long = Math.hypot(x, y, z) || 1;
        data.normals.push(x / long, y / long, z / long);
      }
    } else VertexData.ComputeNormals(data.positions, data.indices, data.normals);
    return data;
  }
}

/**
 * The cartoon heap the guns of Bồn Cầu fire: four soft rings, a curled tip, and a happy face on its front (+z).
 * 1 m wide, 1.2 m high, the middle at 0. With Nộ Chùm a dozen of them can be in the picture for every car, so the last
 * number of each ball, how finely it is made, is as low as it can be without corners showing.
 */
export function buildPoo(kit: MeshKit): MeshKit {
  const y = (height: number) => height - 0.5;
  kit
    .line(0.045, POO.line)
    .ball([1, 0.46, 1], [0, y(0.2), 0], POO.body, 6)
    .ball([0.82, 0.42, 0.82], [0, y(0.45), 0], POO.body, 4)
    .ball([0.6, 0.38, 0.6], [0, y(0.68), 0], POO.body, 4)
    .ball([0.38, 0.34, 0.38], [0.02, y(0.88), 0], POO.body, 2)
    .ball([0.2, 0.26, 0.2], [0.09, y(1.03), 0], POO.body, 2, -0.6)
    .line(0);
  for (const side of [-1, 1]) {
    kit
      .ball([0.21, 0.27, 0.1], [side * 0.2, y(0.43), 0.345], POO.eye, 3)
      .ball([0.085, 0.1, 0.05], [side * 0.2 - 0.04, y(0.49), 0.385], '#ffffff', 1)
      .ball([0.045, 0.05, 0.04], [side * 0.2 + 0.035, y(0.39), 0.385], '#ffffff', 1)
      .ball([0.17, 0.1, 0.06], [side * 0.36, y(0.24), 0.34], POO.cheek, 2);
  }
  return kit
    .ball([0.3, 0.19, 0.1], [0, y(0.225), 0.455], POO.mouth, 3)
    .ball([0.18, 0.09, 0.06], [0, y(0.175), 0.47], POO.tongue, 1);
}

/**
 * What something wet leaves where it lands: a flat blob with fingers and a few drops around it, lying on the ground
 * (y is up) with a dark line around it. About 2 m across.
 */
export function splatData(): VertexData {
  const s = new Sculpt();
  /** Fingers: [turn, how far out, how wide]. Uneven on purpose. */
  const fingers = [[0.02, 0.5, 0.05], [0.16, 0.3, 0.06], [0.29, 0.56, 0.045], [0.45, 0.26, 0.07], [0.6, 0.46, 0.05], [0.74, 0.34, 0.06], [0.88, 0.52, 0.04]];
  const reach = (turn: number): number =>
    0.5 + fingers.reduce((most, [at, far, wide]) => {
      const gap = Math.abs(((turn - at + 1.5) % 1) - 0.5);
      return Math.max(most, far * Math.exp(-((gap / wide) ** 2)));
    }, 0);
  /** A flat blob: a line under it, a rim, a shoulder and a top. */
  const blob = (cx: number, cz: number, size: (turn: number) => number, corners: number, line: number, thick: number) => {
    const top = s.point(cx, thick, cz);
    const under = s.point(cx, 0.004, cz, DARK, 0);
    const rings = Array.from({ length: corners }, (_, i) => {
      const turn = i / corners;
      const r = size(turn);
      const [sin, cos] = [Math.sin(turn * TURN), Math.cos(turn * TURN)];
      return [
        s.point(cx + sin * (r + line), 0.004, cz + cos * (r + line), DARK, 0),
        s.point(cx + sin * r, 0.012, cz + cos * r),
        s.point(cx + sin * r * 0.72, thick * 0.9, cz + cos * r * 0.72),
      ];
    });
    rings.forEach((ring, i) => {
      const next = rings[(i + 1) % corners];
      s.tri(under, ring[0], next[0]);
      s.quad(ring[1], next[1], next[2], ring[2]);
      s.tri(top, ring[2], next[2]);
    });
  };
  blob(0, 0, reach, 56, 0.06, 0.1);
  // Two patches where it shines: flat things show no light of their own.
  for (const [x, z, long, wide, turn] of [[-0.16, 0.2, 0.2, 0.09, 0.6], [0.06, 0.34, 0.09, 0.055, 0.6]]) {
    const middle = s.point(x, 0.104, z, SHINE);
    const edge = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * TURN;
      const [u, v] = [Math.sin(a) * long, Math.cos(a) * wide];
      return s.point(x + u * Math.cos(turn) - v * Math.sin(turn), 0.102, z + u * Math.sin(turn) + v * Math.cos(turn), SHINE);
    });
    edge.forEach((corner, i) => s.tri(middle, corner, edge[(i + 1) % 10]));
  }
  for (const [turn, far, size] of [[0.29, 1.3, 0.11], [0.02, 1.22, 0.08], [0.6, 1.2, 0.1], [0.88, 1.27, 0.07], [0.45, 0.98, 0.07]]) {
    blob(Math.sin(turn * TURN) * far, Math.cos(turn * TURN) * far, () => size, 8, 0.045, 0.06);
  }
  return s.data();
}

/**
 * A ring of fingers that water throws up where something lands in it. They stand on a circle 1 m from the middle and
 * lean out; the tallest is 1 m high.
 */
export function crownData(): VertexData {
  const s = new Sculpt();
  const fingers = 9;
  const sides = 7;
  const rings = 7;
  for (let f = 0; f < fingers; f++) {
    const angle = (f / fingers) * TURN;
    const height = f % 2 ? 0.66 : 1;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    /** The middle of the finger at a share of its height: it bends outwards as it rises. */
    const middle = (t: number): Vec3 => [sin * (1 + 0.36 * t * t), height * t, cos * (1 + 0.36 * t * t)];
    s.outside = (x, y, z) => {
      const [mx, my, mz] = middle(Math.min(1, Math.max(0, y / height)));
      return [x - mx, y - my + (y > height * 0.9 ? 0.05 : y < 0.05 ? -0.05 : 0), z - mz];
    };
    const foot = s.point(sin, -0.05, cos);
    const tip = s.point(...middle(1));
    const loops = Array.from({ length: rings }, (_, r) => {
      const t = (r + 0.6) / (rings + 0.1);
      const [mx, my, mz] = middle(t);
      // Thick where it leaves the water, thinner higher up, and a round drop at the very top: water, not ice.
      const wide = 0.3 * Math.sqrt(Math.sin(Math.PI * Math.min(1, t) ** 0.7)) * (1 - 0.62 * t) + 0.15 * Math.exp(-(((t - 0.86) / 0.13) ** 2));
      return Array.from({ length: sides }, (_, k) => {
        const a = (k / sides) * TURN;
        // Around the finger: one way along the circle it stands on, the other way out from it.
        return s.point(mx + wide * (Math.cos(a) * cos + Math.sin(a) * sin), my, mz + wide * (-Math.cos(a) * sin + Math.sin(a) * cos));
      });
    });
    for (let k = 0; k < sides; k++) {
      const next = (k + 1) % sides;
      s.tri(foot, loops[0][k], loops[0][next]);
      for (let r = 0; r + 1 < rings; r++) s.quad(loops[r][k], loops[r][next], loops[r + 1][next], loops[r + 1][k]);
      s.tri(tip, loops[rings - 1][k], loops[rings - 1][next]);
    }
  }
  return s.data();
}

/**
 * A column of water shooting up, 1.1 m high and about 2 m wide, with stripes that wind around it and foam on top. It
 * stands on the ground and spreads where it leaves it.
 */
export function jetData(): VertexData {
  const s = new Sculpt();
  s.outside = (x, y, z) => [x, y > 1.05 ? 1 : 0, z];
  const columns = 12;
  /** [height, radius] from the ground up. */
  const profile = [[0, 1.2], [0.07, 0.92], [0.2, 0.78], [0.55, 0.74], [0.82, 0.82], [0.95, 1.02], [1.04, 0.86], [1.1, 0.45]];
  const stripes = [WATER[0], WATER[1], WATER[2], WATER[2]];
  /** Every stripe has corners of its own, so its colour ends in a hard edge. */
  const corner = (row: number, column: number, color: string): number => {
    const [height, radius] = profile[row];
    const angle = (column / columns) * TURN + 0.9 * height;
    return s.point(Math.sin(angle) * radius, height, Math.cos(angle) * radius, row >= 5 ? WATER[0] : color);
  };
  for (let column = 0; column < columns; column++) {
    const color = stripes[column % stripes.length];
    for (let row = 0; row + 1 < profile.length; row++) {
      s.quad(corner(row, column, color), corner(row, column + 1, color), corner(row + 1, column + 1, color), corner(row + 1, column, color));
    }
    const last = profile.length - 1;
    s.tri(s.point(0, 1.14, 0, WATER[0]), corner(last, column, color), corner(last, column + 1, color));
  }
  // Round like a pipe, and like a dome on top: the light does not follow the stripes.
  return s.data({ normal: (x, y, z) => [x, y > 0.9 ? 6 * (y - 0.9) * Math.hypot(x, z) + 0.001 : y < 0.1 ? 0.6 : 0, z] });
}

/**
 * Water going down a drain, seen from above: a disc 2 m across with arms that wind into a dark hole. It lies flat on
 * the ground, as there is no room below it. Spin it and it swirls.
 */
export function swirlData(): VertexData {
  const s = new Sculpt();
  const columns = 24;
  const rows = 7;
  const hole = 0.14;
  const arms = [WATER[0], WATER[0], WATER[1], WATER[2], WATER[2], '#2f9fe0'];
  const rim = '#1d4f8f';
  const drain = '#0f2a52';
  const place = (row: number, column: number): Vec3 => {
    const r = hole + (1 - hole) * (row / rows) ** 0.8;
    const angle = (column / columns) * TURN + 2.4 * (1 - r);
    return [Math.sin(angle) * r, 0.02 + 0.02 * r, Math.cos(angle) * r];
  };
  for (let column = 0; column < columns; column++) {
    const color = arms[column % arms.length];
    for (let row = 0; row < rows; row++) {
      s.quad(
        s.point(...place(row, column), color), s.point(...place(row, column + 1), color),
        s.point(...place(row + 1, column + 1), color), s.point(...place(row + 1, column), color),
      );
    }
    const [a, b] = [place(rows, column), place(rows, column + 1)];
    s.quad(s.point(...a, rim), s.point(...b, rim), s.point(b[0] * 1.07, 0.005, b[2] * 1.07, rim), s.point(a[0] * 1.07, 0.005, a[2] * 1.07, rim));
    s.tri(s.point(0, 0.02, 0, drain), s.point(...place(0, column), drain), s.point(...place(0, column + 1), drain));
  }
  return s.data({ normal: up });
}

/**
 * A flat ring, 2 m across, lying on the ground. `inner` is where its hole ends, `dashes` cuts it into that many pieces.
 * It has one side: the material it is for shows both.
 */
export function hoopData(inner: number, dashes = 0): VertexData {
  const s = new Sculpt();
  const steps = dashes ? 4 : 48;
  const pieces = dashes || 1;
  const share = dashes ? 0.64 : 1;
  for (let piece = 0; piece < pieces; piece++) {
    const corners = Array.from({ length: steps + 1 }, (_, i) => {
      const angle = ((piece + (i / steps) * share) / pieces) * TURN;
      return [s.point(Math.sin(angle) * inner, 0, Math.cos(angle) * inner), s.point(Math.sin(angle), 0, Math.cos(angle))];
    });
    for (let i = 0; i < steps; i++) s.quad(corners[i][0], corners[i + 1][0], corners[i + 1][1], corners[i][1]);
  }
  return s.data({ normal: up });
}

/** A twinkle: three thin spikes through one point, white in the middle. From any side it reads as a four-pointed star. 1 m from tip to tip. */
export function glintData(): VertexData {
  const s = new Sculpt();
  s.outside = fromMiddle;
  const spikes: [axis: Vec3, long: number][] = [[[0, 1, 0], 0.5], [[1, 0, 0], 0.36], [[0, 0, 1], 0.36]];
  for (const [[ax, ay, az], long] of spikes) {
    const waist = 0.075;
    // Two directions across the spike.
    const [u, v]: Vec3[] = ax ? [[0, 1, 0], [0, 0, 1]] : ay ? [[1, 0, 0], [0, 0, 1]] : [[1, 0, 0], [0, 1, 0]];
    const ring = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, b]) =>
      s.point((u[0] * a + v[0] * b) * waist, (u[1] * a + v[1] * b) * waist, (u[2] * a + v[2] * b) * waist, HOT));
    for (const end of [-1, 1]) {
      const tip = s.point(ax * long * end, ay * long * end, az * long * end);
      ring.forEach((corner, i) => s.tri(tip, corner, ring[(i + 1) % 4]));
    }
  }
  return s.data({ normal: fromMiddle });
}

/**
 * A wavy line rising, the way a bad smell is drawn. 1 m high. Two ribbons cross in it, so it is never seen edge-on.
 * They have one side each: the material they are for shows both.
 */
export function wispData(): VertexData {
  const s = new Sculpt();
  const steps = 14;
  for (const across of [0, 1]) {
    const corners = Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const sway = 0.13 * Math.sin(t * TURN * 1.3) * (0.4 + 0.6 * t);
      const half = 0.075 * Math.sin(Math.PI * t) ** 0.7;
      const place = (side: number): Vec3 => (across ? [0, t, sway + side * half] : [sway + side * half, t, 0]);
      return [s.point(...place(-1)), s.point(...place(1))];
    });
    for (let i = 0; i < steps; i++) s.quad(corners[i][0], corners[i + 1][0], corners[i + 1][1], corners[i][1]);
  }
  return s.data({ normal: up });
}
