import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { rgb, type Rgb } from './palette';

// Shapes put together corner by corner, for effects that plain parts (meshKit.ts) cannot make.

export type Vec3 = [x: number, y: number, z: number];
/** Which way is outside at a point. */
export type Outside = (x: number, y: number, z: number) => Vec3;

export const WHITE: Rgb = [1, 1, 1];
/** So bright that any colour multiplied with it turns almost white. */
export const HOT: Rgb = [4, 4, 4];
/** The line around a white shape: the colour of a copy, a lot darker. */
export const DARK: Rgb = [0.3, 0.26, 0.42];
/** Where something wet and flat shines: the colour of a copy, a lot lighter. */
export const SHINE: Rgb = [1.7, 1.7, 1.7];
export const TURN = 2 * Math.PI;

export const up: Outside = () => [0, 1, 0];
export const fromMiddle: Outside = (x, y, z) => [x, y, z];

const cross = ([ux, uy, uz]: Vec3, [vx, vy, vz]: Vec3): Vec3 => [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Triangles that share their corners, so light runs smoothly over them. Every corner has a colour of its own. */
export class Sculpt {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly sides: Outside[] = [];
  /** Triangles added from now on show to this side. */
  outside: Outside = up;

  /**
   * A corner. `lit` 0 marks the dark line around a shape, which the toon material leaves flat. For a see-through
   * material it is how solid the corner is. Returns its number.
   */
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

  /** A flat piece with these corners, named the way round, in one colour. It shares them with nothing, so its edges are hard. */
  face(corners: Vec3[], color: Rgb | string = WHITE, lit = 1): void {
    const [first, ...rest] = corners.map((p) => this.point(...p, color, lit));
    for (let i = 0; i + 1 < rest.length; i++) this.tri(first, rest[i], rest[i + 1]);
  }

  /**
   * A line around everything there is so far: all of it once more, `width` bigger to every side, dark and inside out, so
   * that only its far side shows.
   */
  line(width: number, color: Rgb | string = DARK): void {
    const corners = this.positions.length / 3;
    const indices = this.wound();
    // Corners in the same place go the same way, or the line would tear open along every hard edge.
    const key = (i: number) => this.at(i).map((v) => Math.round(v * 1e4)).join();
    const out = new Map<string, Vec3>();
    const faces: Vec3[] = [];
    for (let i = 0; i < indices.length; i += 3) {
      const places = [0, 1, 2].map((k) => this.at(indices[i + k]));
      const [a, b, c] = places;
      const n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
      const area = Math.hypot(...n) || 1;
      const face: Vec3 = [-n[0] / area, -n[1] / area, -n[2] / area];
      faces.push(face);
      places.forEach((p, k) => {
        // It counts for as much as the angle it has there, however the face is cut into triangles.
        const [q, r] = [places[(k + 1) % 3], places[(k + 2) % 3]].map((o): Vec3 => [o[0] - p[0], o[1] - p[1], o[2] - p[2]]);
        const angle = Math.acos(Math.min(1, Math.max(-1, dot(q, r) / (Math.hypot(...q) * Math.hypot(...r) || 1))));
        const sum = out.get(key(indices[i + k])) ?? [0, 0, 0];
        out.set(key(indices[i + k]), [sum[0] + face[0] * angle, sum[1] + face[1] * angle, sum[2] + face[2] * angle]);
      });
    }
    const first = corners;
    for (let i = 0; i < corners; i++) {
      const [x, y, z] = this.at(i);
      const way = out.get(key(i)) ?? [0, 0, 0];
      const far = width / (Math.hypot(...way) || 1);
      this.point(x + way[0] * far, y + way[1] * far, z + way[2] * far, color, 0);
    }
    const before = this.outside;
    faces.forEach(([x, y, z], i) => {
      this.outside = () => [-x, -y, -z];
      this.tri(first + indices[3 * i], first + indices[3 * i + 1], first + indices[3 * i + 2]);
    });
    this.outside = before;
  }

  /** `normal` says which way a corner faces, for shapes whose corners are not shared; otherwise that follows from the triangles around it. */
  data({ normal }: { normal?: Outside } = {}): VertexData {
    const data = new VertexData();
    data.positions = [...this.positions];
    data.colors = [...this.colors];
    data.indices = this.wound();
    data.normals = [];
    if (normal) {
      for (let i = 0; i < this.positions.length / 3; i++) {
        const [x, y, z] = normal(...this.at(i));
        const long = Math.hypot(x, y, z) || 1;
        data.normals.push(x / long, y / long, z / long);
      }
    } else VertexData.ComputeNormals(data.positions, data.indices, data.normals);
    return data;
  }

  private at(i: number): Vec3 {
    return [this.positions[3 * i], this.positions[3 * i + 1], this.positions[3 * i + 2]];
  }

  /** The corners of all triangles in the order that makes each show to its outside. */
  private wound(): number[] {
    const indices = [...this.indices];
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => this.at(indices[i + k]));
      const n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
      const o = this.sides[i / 3]((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3);
      // Babylon shows the side from which the corners run clockwise.
      if (dot(n, o) > 0) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
    }
    return indices;
  }
}
