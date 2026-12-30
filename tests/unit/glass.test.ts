import { describe, expect, it } from 'vitest';
import { DEG } from '../../src/game/math';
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

  // The windscreen of Tủ Lạnh leans back like the posts beside it. The back window of Lò Vi Sóng stands upright.
  it.each([['Tủ Lạnh', 'refrigerator', 1, 1.2, 0.55, 19], ['Lò Vi Sóng', 'microwave', -1, 0.7, 0.5, 1]] as const)('[M5] %s has a window of real glass: one flat pane, a hole in the wall where it sits, and nothing of the car in front of it', (_, id, way, wide, high, lean) => {
    const glb = load(id);
    const { part, mesh, corners, triangles, out, middle, span } = windowOf(glb);
    expect(part.parent).toBe(-1); // it sits in the body, and leans and squashes with it
    expect(mesh.far).toBeUndefined();
    expect(mesh.indices.length / 3).toBeLessThan(40);
    // Flat, and it looks ahead or back, leaning as much as the frame it sits in.
    expect(out[2] * way).toBeGreaterThan(0.9);
    expect(Math.abs(Math.acos(out[2] * way) / DEG - lean)).toBeLessThan(2);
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

  it('[M5] the windscreen of Tủ Lạnh sits in its frame: a post right beside each end of it, and the roof over it', () => {
    // Tripo left the frame empty, so this pane was made for it. It lies in the plane of the two posts and leans as they do.
    const glb = load('refrigerator');
    const { corners, out, middle } = windowOf(glb);
    const body = rest(glb);
    const unit = (v: Point) => v.map((n) => n / Math.hypot(...v)) as Point;
    const right = unit(cross([0, 1, 0], out));
    const up = unit(cross(out, right));
    const [first, last] = [corners.reduce((a, b) => (b[0] < a[0] ? b : a)), corners.reduce((a, b) => (b[0] > a[0] ? b : a))];
    const beside = [reach(body, first, right.map((v) => -v) as Point), reach(body, last, right)];
    for (const gap of beside) expect(gap).toBeLessThan(0.03);
    const top = Math.max(...corners.map((p) => p[1]));
    const edge: Point = [middle[0], top, middle[2] - ((top - middle[1]) * out[1]) / out[2]];
    expect(reach(body, edge, up)).toBeLessThan(0.2);
    // And nothing of the frame crosses it: on the pane itself the same lines start in the open.
    expect(reach(body, middle, right)).toBeGreaterThan(0.5);
    expect(reach(body, middle, up)).toBeGreaterThan(0.3);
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

  it('[M5] the driver of Tủ Lạnh sits right behind his windscreen, in the middle of the cab, with his hands on the wheel', () => {
    const glb = load('refrigerator');
    const { triangles, out, middle } = windowOf(glb);
    const body = rest(glb);
    const inwards = out.map((v) => -v) as Point;
    /** The spot of the pane so far to the right of its middle, at this height. */
    const spot = (x: number, y: number): Point => [middle[0] + x, y, middle[2] - (x * out[0] + (y - middle[1]) * out[1]) / out[2]];
    /** Metres from the pane to the first thing of the car behind that spot. */
    const behind = (x: number, y: number) => {
      expect(within(triangles, spot(x, y), out), `${x}, ${y} is on the pane`).toBe(true);
      return reach(body, spot(x, y).map((v, k) => v + out[k] * 0.02) as Point, inwards) - 0.02;
    };
    // The frame of the windscreen is open and he is modelled whole behind it. Beside his head one looks past him, to the
    // back wall of the cab.
    const across = Array.from({ length: 41 }, (_, i) => -0.4 + i * 0.02);
    /** From where to where across the pane something is close behind it, at this height. */
    const ends = (y: number, near: number) => {
      const there = across.filter((x) => behind(x, y) < near);
      for (const x of across.filter((v) => v < there[0] - 0.03 || v > there.at(-1)! + 0.03)) expect(behind(x, y), `beside his head, at ${x.toFixed(2)}, ${y}`).toBeGreaterThan(0.6);
      return [there[0], there.at(-1)!];
    };
    // His head is that of the driver of Bồn Cầu: as wide as half of the pane, where the one from Tripo was a third of it,
    // pointed and askew. It is in the middle, and as wide on the left as on the right from top to bottom.
    const wide = Math.max(...triangles.flat().map((p) => p[0])) - Math.min(...triangles.flat().map((p) => p[0]));
    for (const [y, least, most] of [[1.84, 0.35, 0.55], [1.76, 0.45, 0.6], [1.72, 0.5, 0.65], [1.64, 0.4, 0.6], [1.6, 0.4, 0.6]]) {
      const [left, right] = ends(y, 0.5);
      expect(Math.abs(left + right) / 2, `middle of his head at ${y}`).toBeLessThan(0.03);
      expect(right - left, `his head at ${y}`).toBeGreaterThan(least);
      expect(right - left, `his head at ${y}`).toBeLessThan(most);
    }
    const [left, right] = ends(1.72, 0.5);
    expect((right - left) / wide).toBeGreaterThan(0.42);
    // His goggles are the first thing behind the glass, a hand's breadth from it, and his face is a little behind them.
    const goggles = Math.min(...across.map((x) => behind(x, 1.76)));
    expect(goggles).toBeGreaterThan(0.08);
    expect(goggles).toBeLessThan(0.2);
    for (const x of [-0.1, 0, 0.1]) {
      expect(behind(x, 1.62) - goggles, `his face at ${x}`).toBeGreaterThan(0.05);
      expect(behind(x, 1.62) - goggles, `his face at ${x}`).toBeLessThan(0.25);
    }
    // Under his chin is his chest, further back. The rim of his steering wheel comes up between it and the glass, and his
    // hands are on both sides of it.
    for (const x of [-0.1, 0, 0.1]) expect(behind(x, 1.44)).toBeGreaterThan(0.3);
    const rim = Math.min(...[-0.1, 0, 0.1].map((x) => behind(x, 1.36)));
    expect(rim).toBeGreaterThan(0.08);
    expect(rim).toBeLessThan(0.25);
    for (const side of [-0.2, 0.2]) {
      const hand = behind(side, 1.32);
      expect(hand, `his hand at ${side}`).toBeGreaterThan(rim);
      expect(hand, `his hand at ${side}`).toBeLessThan(0.32);
    }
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
