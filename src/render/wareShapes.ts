import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { cutout, lathe, lying, mirrored, pebble, pipe, type Corner, type Step } from './moulds';
import type { MeshKit } from './meshKit';
import { GRIME, INK, STEEL, type Rgb } from './palette';
import { Sculpt, TURN, WHITE, type Vec3 } from './sculpt';

// Everything out of a kitchen that is not food: pans, dirty dishes, knives, laundry and the door of a microwave. About 1 m big
// with their middle at 0 (design/systems/effects.md, section 3).

const IRON = ['#8b91ad', '#565d80', '#3b4060'];
const PLATE = ['#fffaf0', '#efe5d0', '#d6c6a4'];

/** A frying pan lying on its back, 1 m across without its handle, which points backwards. Its foot is what it shows as a shield. */
export function skilletData(): VertexData {
  const s = new Sculpt();
  const foot: Step[] = [[0, -0.1, IRON[1]], [0.13, -0.1, IRON[0]], [0.19, -0.1, IRON[2]], [0.3, -0.1, IRON[0]], [0.35, -0.1, IRON[2]]];
  lathe(s, [...foot, [0.42, -0.1, IRON[2]], [0.5, 0.09, IRON[0]], [0.46, 0.09, IRON[1]], [0.39, -0.06, IRON[2]], [0, -0.06, IRON[2]]], 22);
  pebble(s, [0.13, 0.07, 0.24], 0.4, IRON[1], [0, 0.05, -0.56], 8, 5);
  pebble(s, [0.17, 0.11, 0.46], 0.45, '#ff9b45', [0, 0.06, -0.86], 10, 5);
  s.line(0.03, INK);
  return s.data();
}

/** An uneven blot, lying at this height. */
function smudge(s: Sculpt, [x, y, z]: Vec3, size: number, color: string, tilt = 0): void {
  s.outside = () => [0, 1, 0];
  const far = Math.hypot(x, z) || 1;
  s.face(Array.from({ length: 7 }, (_, i): Vec3 => {
    const [a, r] = [(i / 7) * TURN, size * (0.75 + 0.35 * Math.sin(i * 2.7 + x * 9))];
    const [dx, dz] = [r * Math.sin(a), r * Math.cos(a)];
    return [x + dx, y + (tilt * (dx * x + dz * z)) / far, z + dz];
  }), color);
}

/** A plate that somebody has eaten from. Pulled high it is a bowl. */
export function dishData(): VertexData {
  const s = new Sculpt();
  lathe(s, [
    [0, -0.05, PLATE[2]], [0.27, -0.05, PLATE[1]], [0.5, 0.05, PLATE[0]], [0.47, 0.06, PLATE[1]], [0.31, -0.005, PLATE[2]], [0.28, -0.012, PLATE[0]], [0, -0.012, PLATE[0]],
  ], 18);
  s.line(0.03, '#5c5148');
  smudge(s, [0.08, -0.004, 0.06], 0.17, GRIME[1]);
  smudge(s, [-0.13, -0.002, -0.1], 0.09, GRIME[2]);
  smudge(s, [0.27, 0.03, -0.27], 0.1, GRIME[1], 0.4);
  smudge(s, [-0.36, 0.028, 0.14], 0.08, GRIME[0], 0.4);
  return s.data();
}

/** A pot with two handles, soup up to its rim, and foam on that. */
export function potData(): VertexData {
  const s = new Sculpt();
  const down = -0.27;
  lathe(s, [
    [0, 0, STEEL[2]], [0.36, 0, STEEL[2]], [0.42, 0.06, STEEL[1]], [0.42, 0.13, STEEL[0]], [0.42, 0.19, STEEL[1]], [0.42, 0.47, STEEL[2]],
    [0.46, 0.51, STEEL[0]], [0.41, 0.54, STEEL[2]], [0.39, 0.42, GRIME[1]], [0, 0.42, GRIME[1]],
  ], 14, [0, down, 0]);
  for (const side of [-1, 1]) pipe(s, [[side * 0.4, 0.42 + down, -0.13, 0.035], [side * 0.55, 0.43 + down, -0.09, 0.035], [side * 0.55, 0.43 + down, 0.09, 0.035], [side * 0.4, 0.42 + down, 0.13, 0.035]], IRON[2], 5);
  for (const [x, z, size] of [[0.12, 0.1, 0.26], [-0.1, 0.16, 0.2], [-0.02, -0.12, 0.22]]) pebble(s, [size, 0.7 * size, size], 1, '#f4f7f2', [x, 0.45 + down, z], 8, 4);
  pebble(s, [0.13, 0.32, 0.07], 1, GRIME[1], [0.1, 0.36 + down, 0.41], 7, 5);
  s.line(0.03, INK);
  return s.data();
}

/**
 * A plunger as high as a man's belt, standing on its cup with its foot at 0: hollow below, a lip, two ribs and a round end. It is drawn
 * in the colour of whoever has put it there, so the rubber is white here.
 */
export function plungerData(): VertexData {
  const s = new Sculpt();
  const [rubber, rib, hollow, wood] = ['#ffffff', '#b3a9ac', '#6d6064', '#c79a63'];
  lathe(s, [
    [0, 0.3, hollow], [0.3, 0.2, hollow], [0.4, 0.03, rubber], [0.45, 0, rubber], [0.5, 0.07, rubber], [0.44, 0.12, rib], [0.44, 0.16, rubber],
    [0.38, 0.32, rubber], [0.21, 0.46, rib], [0.22, 0.5, rubber], [0.15, 0.57, wood], [0.075, 0.58, wood], [0.07, 1.2, wood], [0.13, 1.28, rubber], [0.11, 1.38, rubber], [0, 1.42, rubber],
  ], 12);
  s.line(0.035, INK);
  return s.data();
}

/** A fork and a spoon, crossed, lying flat. */
export function cutleryData(): VertexData {
  const s = new Sculpt();
  const bar = (wide: number, from: number, to: number, aside: number): Corner[] => [[aside - wide / 2, from], [aside + wide / 2, from], [aside + wide / 2, to], [aside - wide / 2, to]];
  const piece = (outline: Corner[], color: string, turn: number) => {
    const middle: Corner = [0, 1].map((k) => outline.reduce((sum, c) => sum + c[k], 0) / outline.length) as Corner;
    cutout(s, outline, middle, 0.05, STEEL[2], [[1, color]], lying(0, 0.03 * Math.sign(turn), 0, turn));
  };
  for (const outline of [bar(0.075, -0.5, 0.16, 0), bar(0.23, 0.14, 0.25, 0), bar(0.05, 0.23, 0.5, -0.09), bar(0.05, 0.23, 0.5, 0), bar(0.05, 0.23, 0.5, 0.09)]) piece(outline, STEEL[1], 0.5);
  piece(bar(0.075, -0.5, 0.2, 0), STEEL[0], -0.5);
  piece(Array.from({ length: 9 }, (_, i): Corner => [0.13 * Math.sin((i / 9) * TURN), 0.33 + 0.18 * Math.cos((i / 9) * TURN)]), STEEL[0], -0.5);
  s.line(0.025, INK);
  return s.data();
}

/** A kitchen knife lying flat, its point ahead: what Thớt throws. `far` is the same for afar, with fewer triangles. */
export function knifeData(far = false): VertexData {
  const s = new Sculpt();
  const flat = lying();
  const blade: Corner[] = [[-0.1, -0.14], [0.11, -0.14], [0.13, 0.12], [0.08, 0.34], [-0.05, 0.5], [-0.1, 0.42]];
  cutout(s, blade, [0, 0.12], 0.05, STEEL[1], [[1, '#ffffff'], [0.8, STEEL[0]]], flat);
  if (!far) pebble(s, [0.2, 0.11, 0.09], 0.4, STEEL[2], [0, 0, -0.16], 8, 4);
  pebble(s, [0.15, 0.12, 0.36], 0.4, '#7a4630', [0, 0, -0.33], far ? 6 : 10, far ? 3 : 5);
  for (const z of far ? [] : [-0.26, -0.4]) pebble(s, [0.045, 0.14, 0.045], 1, STEEL[0], [0, 0, z], 5, 4);
  s.line(0.026, INK);
  return s.data();
}

/** One blade of a blender, lying flat and bent like a sickle. It cuts with the long side ahead. */
export function bladeData(): VertexData {
  const s = new Sculpt();
  const outline: Corner[] = [[-0.5, -0.1], [-0.33, 0.06], [-0.1, 0.13], [0.14, 0.12], [0.36, 0.03], [0.5, -0.14], [0.24, -0.06], [0, -0.03], [-0.25, -0.05]];
  cutout(s, outline, [0, 0.04], 0.06, STEEL[1], [[1, '#ffffff'], [0.76, STEEL[1]]], lying());
  s.line(0.026, INK);
  return s.data();
}

/** Clothes rolled up into a ball, with a sleeve that hangs out. White takes the colour of a copy. */
export function bundleData(): VertexData {
  const s = new Sculpt();
  const [fold, shade]: Rgb[] = [[0.82, 0.82, 0.88], [0.66, 0.66, 0.76]];
  pebble(s, [0.96, 0.86, 0.96], 0.95, WHITE, [0, 0, 0], 14, 8);
  // Folds: soft ridges that wind around it.
  for (const [start, up, long] of [[0.2, 0.3, 2.6], [2.4, -0.08, 3], [4.3, 0.12, 2.4], [1, -0.3, 2.2]]) {
    pipe(s, Array.from({ length: 7 }, (_, i): [...Vec3, number] => {
      const [a, y] = [start + (long * i) / 6, up + 0.55 * (0.42 - Math.abs(up)) * Math.sin(i * 0.8)]; // never over its top, where it would fold over itself
      const r = 0.47 * Math.sqrt(Math.max(0, 1 - (y / 0.45) ** 2));
      return [r * Math.sin(a), y, r * Math.cos(a), 0.012 + 0.055 * Math.sin((Math.PI * i) / 6)];
    }), up > 0 ? fold : shade, 5);
  }
  pipe(s, [[0.24, 0.3, 0.1, 0.11], [0.42, 0.34, 0.24, 0.1], [0.54, 0.24, 0.38, 0.1]], fold, 7);
  pipe(s, [[0.52, 0.26, 0.36, 0.115], [0.58, 0.2, 0.44, 0.115]], [1.3, 1.3, 1.3], 7);
  s.line(0.035);
  return s.data();
}

/** A T-shirt, as it flies out of a drum. It takes the colour of a copy. */
export function shirtData(): VertexData {
  const s = new Sculpt();
  const outline = mirrored([[0, -0.5], [0.3, -0.5], [0.3, 0.1], [0.54, 0.05], [0.6, 0.28], [0.34, 0.46], [0.15, 0.5], [0, 0.38]]);
  cutout(s, outline, [0, 0.18], 0.1, [0.75, 0.75, 0.82], [[1, WHITE]]);
  s.line(0.035);
  for (const side of [-1, 1]) {
    s.outside = () => [0, 0, side];
    for (const [y, color] of [[-0.02, [1.35, 1.35, 1.35]], [-0.2, [0.7, 0.7, 0.78]]] as [number, Rgb][]) {
      s.face([[-0.29, y - 0.06, side * 0.056], [0.29, y - 0.06, side * 0.056], [0.29, y + 0.06, side * 0.056], [-0.29, y + 0.06, side * 0.056]], color);
    }
  }
  return s.data();
}

/** The door of a microwave, 1 m wide, with its handle to the front. The window is on both sides: whoever hides behind it looks at its back. */
export function buildDoor(kit: MeshKit): MeshKit {
  kit.box([1, 0.76, 0.1], [0, 0, 0], '#f0c04a');
  for (const side of [1, -1]) {
    kit
      .line(0.035)
      .box([0.76, 0.56, 0.05], [-0.06, 0, 0.06 * side], '#2b2f47')
      .line(0)
      .box([0.66, 0.46, 0.03], [-0.06, 0, 0.085 * side], '#ff9a3d')
      .box([0.3, 0.2, 0.03], [-0.06, 0, 0.09 * side], '#ffe08a');
    for (const x of [-0.28, -0.06, 0.16]) kit.box([0.025, 0.46, 0.02], [x, 0, 0.108 * side], '#2b2f47');
    for (const y of [-0.11, 0.11]) kit.box([0.66, 0.025, 0.02], [-0.06, y, 0.108 * side], '#2b2f47');
  }
  return kit.line(0.035).box([0.07, 0.56, 0.12], [0.42, 0, 0.1], '#e9edf7');
}

/** What Máy Giặt rolls up into: a ball with a window on each side, and a belt with ribs that shows how fast it turns. */
export function buildRoller(kit: MeshKit): MeshKit {
  kit.sphere(0.96, [0, 0, 0], '#eef2fa', 8).cylinder({ bottom: 1, height: 0.2, sides: 18 }, [0, 0, 0], '#2f9fe0', 'x');
  for (const side of [-1, 1]) {
    kit
      .cylinder({ bottom: 0.66, height: 0.1, sides: 16 }, [side * 0.4, 0, 0], '#9aa3bd', 'x')
      .cylinder({ bottom: 0.5, height: 0.08, sides: 16 }, [side * 0.44, 0, 0], '#8fe6ff', 'x')
      .box([0.05, 0.4, 0.07], [side * 0.48, 0, 0], '#ffffff');
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TURN;
    kit.box([0.26, 0.09, 0.09], [0, 0.5 * Math.cos(a), 0.5 * Math.sin(a)], i % 2 ? '#ffffff' : '#ffd23f', a);
  }
  return kit;
}
