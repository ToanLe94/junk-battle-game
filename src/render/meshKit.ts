import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinderVertexData } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphereVertexData } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { INK, rgb, type Rgb } from './palette';

type Vec3 = [x: number, y: number, z: number];

/**
 * Builds one mesh out of simple coloured parts, outlines included.
 *
 * Every part gets an inverted hull: a slightly bigger dark copy, inside out, so only its far side shows around the
 * silhouette. All of it ends up in one mesh, so an outlined car still costs one draw call.
 */
export class MeshKit {
  private readonly parts: VertexData[] = [];
  private inkColor: string = INK;

  /**
   * `outline` is the thickness of the line in metres. 0 leaves it out. `toon` marks the line for the toon material
   * (toon.ts), which then leaves it flat: the mark is an alpha of 0, so such a mesh is for that material only.
   */
  constructor(private outline = 0.05, private readonly toon = false) {}

  /** From here on the line is this thick, and has this colour. */
  line(outline: number, color: string = this.inkColor): this {
    this.outline = outline;
    this.inkColor = color;
    return this;
  }

  /** `tilt` leans the box forward (radians around x), `roll` to the side (around z). */
  box([width, height, depth]: Vec3, at: Vec3, color: string, tilt = 0, roll = 0): this {
    const o = 2 * this.outline;
    return this.add(
      (grow) => CreateBoxVertexData({ width: width + grow * o, height: height + grow * o, depth: depth + grow * o }),
      Matrix.RotationZ(roll).multiply(Matrix.RotationX(tilt)).multiply(Matrix.Translation(...at)),
      color,
    );
  }

  cylinder(
    { bottom, top = bottom, height, sides = 20 }: { bottom: number; top?: number; height: number; sides?: number },
    at: Vec3, color: string | Rgb, axis: 'x' | 'y' | 'z' = 'y',
  ): this {
    const o = 2 * this.outline;
    const turn = axis === 'x' ? Matrix.RotationZ(Math.PI / 2) : axis === 'z' ? Matrix.RotationX(Math.PI / 2) : Matrix.Identity();
    return this.add(
      (grow) => CreateCylinderVertexData({
        diameterBottom: bottom + grow * o, diameterTop: top + grow * o, height: height + grow * o, tessellation: sides,
      }),
      turn.multiply(Matrix.Translation(...at)),
      color,
    );
  }

  sphere(diameter: number, at: Vec3, color: string, segments = 6): this {
    return this.ball([diameter, diameter, diameter], at, color, segments);
  }

  /** A sphere pressed flat or pulled long: as wide, high and deep as `size`. `roll` leans it to the side (radians around z). */
  ball([width, height, depth]: Vec3, at: Vec3, color: string, segments = 6, roll = 0): this {
    const o = 2 * this.outline;
    return this.add(
      (grow) => CreateSphereVertexData({
        diameterX: width + grow * o, diameterY: height + grow * o, diameterZ: depth + grow * o, segments,
        dedupTopBottomIndices: true, // or every sixth triangle would be a line at a pole, with nothing to see in it
      }),
      Matrix.RotationZ(roll).multiply(Matrix.Translation(...at)),
      color,
    );
  }

  /** A solid ramp: starts at height 0 at -length/2 and reaches `height` at +length/2. */
  wedge(width: number, length: number, height: number, color: string): this {
    return this.add(
      (grow) => wedgeData(width + 2 * grow * this.outline, length + 2 * grow * this.outline, height + grow * this.outline, -grow * this.outline),
      Matrix.Identity(),
      color,
    );
  }

  /** A slab with this outline, clockwise as seen from above and with no corner that points inwards, from `bottom` up to `top`. */
  prism(corners: readonly (readonly [x: number, z: number])[], bottom: number, top: number, color: string): this {
    const size = Math.max(...corners.map(([x, z]) => Math.hypot(x, z)));
    return this.add(
      (grow) => {
        const o = grow * this.outline;
        return prismData(corners.map(([x, z]) => [x * (1 + o / size), z * (1 + o / size)] as const), bottom - o, top + o);
      },
      Matrix.Identity(),
      color,
    );
  }

  /** A flat strip lying on a wedge, across the way up, from `from` to `to` metres along it. */
  wedgeStripe(width: number, length: number, height: number, from: number, to: number, color: string): this {
    const y = (z: number) => ((z + length / 2) * height) / length + 0.02;
    const data = new VertexData();
    const w = width / 2;
    data.positions = [-w, y(from), from, w, y(from), from, w, y(to), to, -w, y(to), to];
    data.indices = [0, 1, 2, 0, 2, 3];
    data.normals = [];
    VertexData.ComputeNormals(data.positions, data.indices, data.normals);
    return this.push(data, color);
  }

  /** Only the far side of a cylinder: a glowing rim in this colour around whatever is inside it. */
  halo(diameter: number, height: number, sides: number, color: string, axis: 'y' | 'z' = 'y'): this {
    const data = CreateCylinderVertexData({ diameter, height, tessellation: sides });
    return this.push(insideOut(axis === 'z' ? data.transform(Matrix.RotationX(Math.PI / 2)) : data), color);
  }

  /**
   * Something made elsewhere, with its line and its colours: so many times as big, turned (radians around y, then x, then z) and
   * moved. What takes the colour of a copy gets this one instead.
   */
  shape(data: VertexData, scale: number, at: Vec3 = [0, 0, 0], [yaw, tilt, roll]: Vec3 = [0, 0, 0], color = '#ffffff'): this {
    const turned = Matrix.RotationY(yaw).multiply(Matrix.RotationX(tilt)).multiply(Matrix.RotationZ(roll));
    data.transform(Matrix.Scaling(scale, scale, scale).multiply(turned).multiply(Matrix.Translation(...at)));
    const tint = rgb(color);
    data.colors = Array.from(data.colors!, (v, i) => (i % 4 < 3 ? v * tint[i % 4] : v));
    this.parts.push(data);
    return this;
  }

  build(name: string, scene: Scene): Mesh {
    const mesh = new Mesh(name, scene);
    this.data().applyToMesh(mesh);
    return mesh;
  }

  /** Everything added so far as one shape. The kit is used up by this. */
  data(): VertexData {
    const [first, ...rest] = this.parts;
    return rest.length ? first.merge(rest) : first;
  }

  private add(make: (grow: 0 | 1) => VertexData, place: Matrix, color: string | Rgb): this {
    this.push(make(0).transform(place), color);
    if (this.outline > 0) this.push(insideOut(make(1).transform(place)), this.inkColor, true);
    return this;
  }

  private push(data: VertexData, color: string | Rgb, ink = false): this {
    const [r, g, b] = typeof color === 'string' ? rgb(color) : color;
    const mark = ink && this.toon ? 0 : 1;
    data.uvs = null;
    data.colors = Array.from({ length: data.positions!.length / 3 }, () => [r, g, b, mark]).flat();
    this.parts.push(data);
    return this;
  }
}

function insideOut(data: VertexData): VertexData {
  const indices = Array.from(data.indices!);
  for (let i = 0; i < indices.length; i += 3) [indices[i], indices[i + 1]] = [indices[i + 1], indices[i]];
  data.indices = indices;
  return data;
}

function prismData(corners: readonly (readonly [x: number, z: number])[], bottom: number, top: number): VertexData {
  const at = (i: number, y: number): Vec3 => [corners[i % corners.length][0], y, corners[i % corners.length][1]];
  return facets(corners.flatMap((_, i): Vec3[][] => [
    ...(i > 0 && i < corners.length - 1 ? [[at(0, top), at(i + 1, top), at(i, top)], [at(0, bottom), at(i, bottom), at(i + 1, bottom)]] : []),
    [at(i, bottom), at(i + 1, top), at(i + 1, bottom)], [at(i, bottom), at(i, top), at(i + 1, top)],
  ]));
}

/** Flat triangles that share no corners. */
function facets(triangles: Vec3[][]): VertexData {
  const data = new VertexData();
  data.positions = triangles.flat(2);
  data.indices = triangles.flatMap((_, i) => [3 * i, 3 * i + 1, 3 * i + 2]);
  data.normals = [];
  VertexData.ComputeNormals(data.positions, data.indices, data.normals);
  return data;
}

function wedgeData(width: number, length: number, height: number, base: number): VertexData {
  const w = width / 2;
  const l = length / 2;
  // Four corners on the floor (a b c d), two at the top of the high end (e f). Every face has its own vertices.
  const a: Vec3 = [-w, base, -l];
  const b: Vec3 = [w, base, -l];
  const c: Vec3 = [w, base, l];
  const d: Vec3 = [-w, base, l];
  const e: Vec3 = [-w, height, l];
  const f: Vec3 = [w, height, l];
  return facets([
    [a, f, e], [a, b, f], // the slope
    [d, f, c], [d, e, f], // the high end
    [a, e, d], [b, c, f], // the sides
    [a, c, b], [a, d, c], // the floor
  ]);
}
