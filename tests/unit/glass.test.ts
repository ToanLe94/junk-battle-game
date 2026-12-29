import { describe, expect, it } from 'vitest';
import { paneOf } from '../../src/render/glass';
import { readGlb, type Glb, type GlbMesh } from '../../src/render/glb';
import { placeOf, roleOf } from '../../src/render/rig';
import { tuning } from './helpers';
import { files } from './modelFiles';

// Windows of real glass: [M5] and [M14] in design/systems/car-models.md, section 9. How the bake tool cuts a pane out of a
// wall is in models.test.ts ([M12]), and what the game makes of one in carModel.test.ts.

type Point = [x: number, y: number, z: number];
const minus = (a: number[], b: number[]): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: number[], b: number[]): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const listed = (numbers: ArrayLike<number>): Point[] => Array.from({ length: numbers.length / 3 }, (_, i) => [numbers[3 * i], numbers[3 * i + 1], numbers[3 * i + 2]]);
/** The triangles of some corners, three points each. */
const faces = (points: Point[], indices: ArrayLike<number>): Point[][] => Array.from({ length: indices.length / 3 }, (_, t) => [0, 1, 2].map((k) => points[indices[3 * t + k]]));
const surface = (list: Point[][]) => list.reduce((sum, [a, b, c]) => sum + Math.hypot(...cross(minus(b, a), minus(c, a))) / 2, 0);

/**
 * A flat sheet of two triangles, `wide` by `high`, with its middle at `at`. `out` is the way it faces and `up` the way its
 * height runs. `mirrored`: its corners run the other way round, as they do in a file that was read in a mirror.
 */
function sheet(wide: number, high: number, out: Point, up: Point, at: Point = [0, 0, 0], mirrored = false): GlbMesh {
  const side = cross(up, out);
  const corner = (a: number, b: number) => at.map((v, k) => v + (side[k] * a * wide) / 2 + (up[k] * b * high) / 2);
  return {
    positions: Float32Array.from([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)].flat()), normals: Float32Array.from([out, out, out, out].flat()),
    uvs: new Float32Array(8), indices: Uint32Array.from(mirrored ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]),
  };
}

describe('a pane of glass', () => {
  const ahead: Point = [0, 0, 1];
  const up: Point = [0, 1, 0];

  it('[M14] is the piece it was cut as, a little blue and nearly clear: more of it shows at the top than at the bottom', () => {
    const cut = sheet(2, 1, ahead, up);
    const pane = paneOf(cut);
    expect(pane.plain).toBe(6);
    expect([...pane.indices.subarray(0, 6)]).toEqual([...cut.indices]);
    expect([...pane.positions.subarray(0, 12)]).toEqual([...cut.positions]);
    expect([...pane.normals.subarray(0, 12)]).toEqual([...cut.normals]);
    expect(pane.colors.length).toBe((pane.positions.length / 3) * 4);
    const [low, , high] = [0, 1, 2].map((i) => [...pane.colors.subarray(4 * i, 4 * i + 4)]);
    for (const [red, green, blue, solid] of [low, high]) {
      expect(blue).toBeGreaterThan(red + 0.15); // the colour of the sky in it
      expect(green).toBeGreaterThan(red);
      expect(solid).toBeGreaterThan(0.04); // or nobody would see that there is glass
      expect(solid).toBeLessThan(0.4); // and what is behind it has to show
    }
    expect(high[3]).toBeGreaterThan(low[3] + 0.1);
    expect([...pane.colors.subarray(4, 8)]).toEqual(low); // both lower corners are the same
  });

  it('[M14] has streaks of light across it: white, inside the pane, brighter at the top, on the right as seen from outside and leaning to the right', () => {
    // A windscreen, a back window and a window in the right side of a car. Whichever way the corners of the pane run round:
    // its outside is where they face.
    for (const [out, right, mirrored] of [[ahead, [-1, 0, 0], false], [[0, 0, -1], [1, 0, 0], false], [[1, 0, 0], [0, 0, 1], false], [ahead, [-1, 0, 0], true], [[0, 0, -1], [1, 0, 0], true]] as [Point, Point, boolean][]) {
      const cut = sheet(2, 1, out, up, [0.3, 1.5, -0.4], mirrored);
      const pane = paneOf(cut);
      const points = listed(pane.positions);
      const streaks = faces(points, pane.indices.subarray(pane.plain));
      expect(streaks.length, `${out}`).toBeGreaterThanOrEqual(2);
      // Some of the pane, not most of it: the driver has to be seen through it.
      expect(surface(streaks) / 2).toBeGreaterThan(0.05);
      expect(surface(streaks) / 2).toBeLessThan(0.3);
      const corners = [...new Set(pane.indices.subarray(pane.plain))];
      expect(Math.min(...corners)).toBeGreaterThanOrEqual(4); // they have corners of their own, so the pane keeps its colours
      for (const i of corners) {
        const [x, y, z] = minus(points[i], [0.3, 1.5, -0.4]);
        const [across, high, off] = [dot([x, y, z], right), y, dot([x, y, z], out)];
        expect(Math.abs(off), 'in the plane').toBeLessThan(1e-6);
        expect(Math.abs(across), 'inside').toBeLessThanOrEqual(1 + 1e-6);
        expect(Math.abs(high), 'inside').toBeLessThanOrEqual(0.5 + 1e-6);
        const [red, green, blue, solid] = pane.colors.subarray(4 * i, 4 * i + 4);
        expect([red, green, blue]).toEqual([1, 1, 1]);
        // Brighter the higher up, as if the light came from above.
        expect(solid).toBeCloseTo(0.16 + (0.62 - 0.16) * (high + 0.5), 5);
        out.forEach((v, k) => expect(pane.normals[3 * i + k]).toBeCloseTo(v, 9));
      }
      // Seen from outside they are in the right half, where they do not lie across the face of the driver in the middle.
      const middle = corners.reduce((sum, i) => sum + dot(minus(points[i], [0.3, 1.5, -0.4]), right), 0) / corners.length;
      expect(middle, `${out}`).toBeGreaterThan(0.25);
      const lowest = Math.min(...corners.map((i) => dot(minus(points[i], [0.3, 1.5, -0.4]), right)));
      expect(lowest, `${out}`).toBeGreaterThan(0.1);
      // And they lean: the upper end of each is further to the right than its lower end.
      const ends = (pick: (y: number) => boolean) => corners.filter((i) => pick(points[i][1] - 1.5)).map((i) => dot(minus(points[i], [0.3, 1.5, -0.4]), right));
      const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
      expect(mean(ends((y) => y > 0.49))).toBeGreaterThan(mean(ends((y) => y < -0.49)) + 0.2);
      // They face the same way as the pane they lie on, or they would be seen from one side only where the pane is seen from both.
      const [[p, q, r]] = faces(points, pane.indices.subarray(0, 3));
      for (const [a, b, c] of streaks) expect(Math.sign(dot(cross(minus(b, a), minus(c, a)), out))).toBe(Math.sign(dot(cross(minus(q, p), minus(r, p)), out)));
    }
  });

  it('[M14] works for any window: one that leans back, one in the roof, one with many corners', () => {
    // A windscreen that leans back by 30 degrees, a sunroof that lies flat, and a round porthole of twelve triangles.
    const leaning = sheet(1.4, 0.7, [0, 0.5, Math.sqrt(0.75)], [0, Math.sqrt(0.75), -0.5], [0, 1.6, 0.7]);
    const flat = sheet(1, 1, [0, 1, 0], [0, 0, 1], [0, 2.5, 0]);
    const round: GlbMesh = {
      positions: Float32Array.from([[0, 0, 0], ...Array.from({ length: 12 }, (_, i) => [Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6), 0])].flat()),
      normals: Float32Array.from(Array.from({ length: 13 }, () => [0, 0, 1]).flat()), uvs: new Float32Array(26),
      indices: Uint32Array.from(Array.from({ length: 12 }, (_, i) => [0, 1 + i, 1 + ((i + 1) % 12)]).flat()),
    };
    for (const [name, cut] of [['leaning', leaning], ['flat', flat], ['round', round]] as const) {
      const pane = paneOf(cut);
      for (const list of [pane.positions, pane.normals, pane.colors]) expect([...list].every(Number.isFinite), name).toBe(true);
      const count = pane.positions.length / 3;
      expect([...pane.indices].every((i) => i < count), name).toBe(true);
      const all = faces(listed(pane.positions), pane.indices);
      const [glass, light] = [all.slice(0, pane.plain / 3), all.slice(pane.plain / 3)];
      expect(surface(glass), name).toBeCloseTo(surface(faces(listed(cut.positions), cut.indices)), 5);
      expect(light.length, name).toBeGreaterThan(0);
      expect(surface(light), name).toBeLessThan(0.3 * surface(glass));
      for (const face of light) expect(surface([face]), name).toBeGreaterThan(0); // no splinters
    }
  });
});

describe('the windows of Tủ Lạnh and Lò Vi Sóng', () => {
  const load = (id: string) => readGlb(files.get(id)!);

  /** A window of a car: its corners where they are in the car, its triangles, its middle and the way it faces. */
  function windowOf(glb: Glb) {
    const { parts, meshes } = glb;
    const panes = parts.filter((p) => roleOf(p) === 'glass');
    expect(panes).toHaveLength(1);
    const i = parts.indexOf(panes[0]);
    const mesh = meshes[panes[0].mesh];
    const at = placeOf(parts, i, 0, 0);
    const corners = listed(mesh.positions).map((p): Point => [p[0] + at[0], p[1] + at[1], p[2] + at[2]]);
    const triangles = faces(corners, mesh.indices);
    // Square to the pane, on the side its corners face.
    const square = triangles.map(([a, b, c]) => cross(minus(b, a), minus(c, a))).reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
    const faced = listed(mesh.normals).reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
    const out = square.map((v) => (v / Math.hypot(...square)) * Math.sign(dot(square, faced))) as Point;
    const span = (k: number) => [Math.min(...corners.map((p) => p[k])), Math.max(...corners.map((p) => p[k]))];
    // The middle of its box, put onto the pane.
    const box = [0, 1, 2].map((k) => (span(k)[0] + span(k)[1]) / 2) as Point;
    const off = dot(minus(box, corners[0]), out);
    const middle = box.map((v, k) => v - out[k] * off) as Point;
    return { part: panes[0], mesh, corners, triangles, out, middle, span };
  }

  /** Every triangle of the car that is not glass, where it is when the car stands still. */
  const rest = ({ parts, meshes }: Glb): Point[][] => parts.flatMap((part, i) => {
    if (part.mesh < 0 || roleOf(part) === 'glass') return [];
    const at = placeOf(parts, i, 0, 0);
    const turned = Math.cos(part.yaw);
    return faces(listed(meshes[part.mesh].positions).map((p): Point => [at[0] + p[0] * part.scale * turned, at[1] + p[1] * part.scale, at[2] + p[2] * part.scale * turned]), meshes[part.mesh].indices);
  });

  /** How far along a line the first of some triangles is, in metres: Infinity if it meets none. */
  function reach(list: Point[][], from: Point, way: Point): number {
    let first = Infinity;
    for (const [a, b, c] of list) {
      const [u, v] = [minus(b, a), minus(c, a)];
      const p = cross(way, v);
      const whole = dot(u, p);
      if (Math.abs(whole) < 1e-12) continue;
      const s = minus(from, a);
      const i = dot(s, p) / whole;
      const q = cross(s, u);
      const j = dot(way, q) / whole;
      const far = dot(v, q) / whole;
      if (i >= 0 && j >= 0 && i + j <= 1 && far > 1e-6) first = Math.min(first, far);
    }
    return first;
  }

  /** Is a point of the plane of a pane inside the pane? */
  const within = (triangles: Point[][], p: Point, out: Point) => triangles.some(([a, b, c]) => {
    const turn = (m: Point, n: Point) => dot(cross(minus(n, m), minus(p, m)), out);
    const [d1, d2, d3] = [turn(a, b), turn(b, c), turn(c, a)];
    return (d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0);
  });

  it.each([['Tủ Lạnh', 'refrigerator', 1, 1.2, 0.55], ['Lò Vi Sóng', 'microwave', -1, 0.7, 0.5]] as const)('[M5] %s has a window of real glass: one flat pane, a hole in the wall where it sits, and nothing of the car in front of it', (_, id, way, wide, high) => {
    const glb = load(id);
    const { part, mesh, corners, triangles, out, middle, span } = windowOf(glb);
    expect(part.parent).toBe(-1); // it sits in the body, and leans and squashes with it
    expect(mesh.far).toBeUndefined();
    expect(mesh.indices.length / 3).toBeLessThan(40);
    // Flat, and it looks ahead or back.
    expect(out[2] * way).toBeGreaterThan(0.95);
    for (const corner of corners) expect(Math.abs(dot(minus(corner, middle), out))).toBeLessThan(0.006);
    expect(Math.abs(middle[0])).toBeLessThan(0.02);
    expect(span(0)[1] - span(0)[0]).toBeGreaterThan(wide);
    expect(span(1)[1] - span(1)[0]).toBeGreaterThan(high);
    // The wall it was cut out of is open there: a line through any spot of the pane meets nothing of the car right behind it.
    const body = rest(glb);
    const inwards = out.map((v) => -v) as Point;
    // Spots all over it: nine across and seven up, those that are on the pane.
    const spots = [-4, -3, -2, -1, 0, 1, 2, 3, 4].flatMap((i) => [-3, -2, -1, 0, 1, 2, 3].map((j): Point => {
      const [x, y] = [middle[0] + (i / 9) * (span(0)[1] - span(0)[0]), middle[1] + (j / 7) * (span(1)[1] - span(1)[0])];
      return [x, y, middle[2] - ((x - middle[0]) * out[0] + (y - middle[1]) * out[1]) / out[2]];
    })).filter((spot) => within(triangles, spot, out));
    expect(spots.length).toBeGreaterThan(50);
    const depths = spots.map((spot) => reach(body, spot.map((v, k) => v + out[k] * 0.03) as Point, inwards) - 0.03);
    for (const depth of depths) expect(depth).toBeGreaterThan(0.015);
    // Behind it is the cab and not a second wall: somewhere one sees more than half a metre into it, or right through it.
    expect(Math.max(...depths)).toBeGreaterThan(0.6);
    // Nothing of the car is outside the pane, in front of it: a steering wheel that went through the glass was there once.
    for (const [a, b, c] of body) {
      for (const corner of [a, b, c]) {
        const off = dot(minus(corner, middle), out);
        if (off < 0.005 || off > 1) continue;
        expect(within(triangles, corner.map((v, k) => v - out[k] * off) as Point, out), `${corner.map((v) => v.toFixed(2))} is ${off.toFixed(2)} m in front of the glass`).toBe(false);
      }
    }
    // Only these two cars have glass so far.
    for (const other of tuning.cars) expect(load(other.id).parts.some((p) => roleOf(p) === 'glass'), other.id).toBe(['refrigerator', 'microwave'].includes(other.id));
  });

  it.each([['Tủ Lạnh', 'refrigerator'], ['Lò Vi Sóng', 'microwave']])('[M14] the light on the glass of %s lies to the right of its driver for whoever looks in from outside', (_, id) => {
    const glb = load(id);
    const { part, mesh, out, middle } = windowOf(glb);
    const at = placeOf(glb.parts, glb.parts.indexOf(part), 0, 0);
    const pane = paneOf(mesh);
    const points = listed(pane.positions).map((p): Point => [p[0] + at[0], p[1] + at[1], p[2] + at[2]]);
    const streaks = [...new Set(pane.indices.subarray(pane.plain))].map((i) => points[i]);
    expect(streaks.length).toBeGreaterThanOrEqual(6);
    // To the right for somebody who stands outside and looks at the pane: that is the left of a car seen from the front.
    const right = cross(out, [0, 1, 0]);
    for (const p of streaks) {
      expect(dot(minus(p, middle), right)).toBeGreaterThan(0.05);
      expect(Math.abs(dot(minus(p, middle), out))).toBeLessThan(0.006); // on the glass
    }
    // Well to the right: on average a quarter of the pane from its middle, or more.
    const wide = Math.max(...points.map((p) => p[0])) - Math.min(...points.map((p) => p[0]));
    expect(streaks.reduce((sum, p) => sum + dot(minus(p, middle), right), 0) / streaks.length).toBeGreaterThan(0.25 * wide);
  });

  it('[M5] the driver of Tủ Lạnh sits right behind his windscreen, with his hands on the wheel and two eyes that look ahead', () => {
    const glb = load('refrigerator');
    const { triangles, out, middle } = windowOf(glb);
    const body = rest(glb);
    const inwards = out.map((v) => -v) as Point;
    // His face is behind the middle of the pane, a hand's breadth to the left of the middle of the car, where his seat is.
    const face: Point = [-0.05, 1.57, middle[2] + (1.57 - middle[1]) * (-out[1] / out[2])];
    const toFace = reach(body, face.map((v, k) => v + out[k] * 0.02) as Point, inwards);
    expect(toFace).toBeGreaterThan(0.08);
    expect(toFace).toBeLessThan(0.3);
    // His eyes are painted on that face in one colour each: two patches that look ahead, side by side, behind the glass.
    const { parts, meshes } = glb;
    const mesh = meshes[parts.find((p) => p.name === 'body')!.mesh];
    const points = listed(mesh.positions);
    const patches: Point[][] = [];
    for (let t = 0; t < mesh.indices.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => mesh.indices[t + k]);
      const plain = [b, c].every((i) => mesh.uvs[2 * i] === mesh.uvs[2 * a] && mesh.uvs[2 * i + 1] === mesh.uvs[2 * a + 1]);
      const tri = [points[a], points[b], points[c]];
      const behind = tri.map((p) => -dot(minus(p, middle), out));
      // The seal around the pane is painted too, but lies in its plane. The eyes are a good way behind it.
      if (plain && behind.every((d) => d > 0.08 && d < 0.3) && tri.every((p) => p[1] > 1.45 && p[1] < 1.7 && Math.abs(p[0]) < 0.3)) patches.push(tri);
    }
    const [left, right] = [patches.filter((tri) => tri[0][0] < -0.05), patches.filter((tri) => tri[0][0] >= -0.05)];
    for (const eye of [left, right]) {
      expect(eye.length).toBeGreaterThanOrEqual(2);
      const all = eye.flat();
      const size = (k: number) => Math.max(...all.map((p) => p[k])) - Math.min(...all.map((p) => p[k]));
      expect(size(0)).toBeGreaterThan(0.03);
      expect(size(0)).toBeLessThan(0.06);
      expect(size(1)).toBeGreaterThan(0.06); // higher than wide
      expect(size(1)).toBeLessThan(0.09);
      // They show through the pane: straight in front of each is glass, and nothing of the car in between.
      const at = [0, 1, 2].map((k) => all.reduce((sum, p) => sum + p[k], 0) / all.length) as Point;
      const off = dot(minus(middle, at), out);
      expect(within(triangles, at.map((v, k) => v + out[k] * off) as Point, out)).toBe(true);
      expect(reach(body, at.map((v, k) => v + out[k] * 0.01) as Point, out)).toBe(Infinity);
    }
    const centre = (eye: Point[][], k: number) => eye.flat().reduce((sum, p) => sum + p[k], 0) / (3 * eye.length);
    expect(Math.abs(centre(left, 1) - centre(right, 1))).toBeLessThan(0.01);
    expect(centre(right, 0) - centre(left, 0)).toBeGreaterThan(0.09);
    expect(centre(right, 0) - centre(left, 0)).toBeLessThan(0.17);
  });

  it('[M5] the driver of Lò Vi Sóng is seen through his back window: no second wall stands between them', () => {
    const glb = load('microwave');
    const { triangles, out, middle, span } = windowOf(glb);
    const body = rest(glb);
    const inwards = out.map((v) => -v) as Point;
    // From the middle of the pane, and from a little above it, the first thing ahead is his helmet: further than the inner
    // wall of the cab was (0.6 m), and well before the steering wheel.
    for (const up of [0, 0.15]) {
      const helmet = reach(body, [middle[0], middle[1] + up, middle[2]], inwards);
      expect(helmet, `${up} m above the middle`).toBeGreaterThan(0.64);
      expect(helmet, `${up} m above the middle`).toBeLessThan(0.9);
    }
    // Beside his head, near either edge of the pane, one looks right through the cab, which is open in front.
    for (const side of [-1, 1]) {
      const beside: Point = [middle[0] + side * 0.42 * (span(0)[1] - span(0)[0]), span(1)[1] - 0.1, middle[2]];
      expect(within(triangles, beside, out)).toBe(true);
      expect(reach(body, beside, inwards), `side ${side}`).toBeGreaterThan(1.5);
    }
  });
});
