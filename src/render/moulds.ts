import type { Rgb } from './palette';
import { Sculpt, TURN, type Vec3 } from './sculpt';

// Ways to put a shape together out of triangles: turned like a pot, cut out like a biscuit, or rounded like a pebble.

export type Corner = [x: number, y: number];
type Paint = Rgb | string;

/** The other half of an outline that is the same on both sides. The first half goes from the middle of the foot up its right side. */
export const mirrored = (half: Corner[]): Corner[] => [...half, ...half.filter(([x]) => x > 0).reverse().map(([x, y]): Corner => [-x, y])];

/** Where something ends up that was made in one place: turned and moved, but not bent. */
export type Place = (at: Vec3) => Vec3;
const HERE: Place = (at) => at;
/** Lying on its back instead of standing: what was up points ahead, and its front looks up. */
export const lying = (x = 0, y = 0, z = 0, turn = 0): Place => {
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  return ([a, b, c]) => [x + a * cos + b * sin, y + c, z + b * cos - a * sin];
};
/** Standing with its front to the side: what was to the right points ahead. */
export const sideways: Place = ([a, b, c]) => [c, b, a];

/**
 * A flat thing cut out along an outline, standing upright with its middle at 0: a rim, and faces of another colour on both sides.
 * Every corner of the outline has to be in sight of its `middle`.
 */
export function cutout(s: Sculpt, outline: Corner[], middle: Corner, thick: number, rim: Paint, faces: [size: number, color: Paint][], place: Place = HERE): void {
  const at = ([x, y]: Corner, z: number): Vec3 => place([x, y, z]);
  const heart = at(middle, 0);
  outline.forEach((corner, i) => {
    const next = outline[(i + 1) % outline.length];
    const [x, y, z] = at([(corner[0] + next[0]) / 2, (corner[1] + next[1]) / 2], 0);
    s.outside = () => [x - heart[0], y - heart[1], z - heart[2]];
    s.face([at(corner, -thick / 2), at(next, -thick / 2), at(next, thick / 2), at(corner, thick / 2)], rim);
  });
  for (const side of [-1, 1]) faces.forEach(([size, color], k) => layer(s, outline, middle, side * (thick / 2 + 0.004 * k), size, color, place));
}

/**
 * A flat sheet cut out along the same kind of outline, `size` times as big, `z` in front of the middle and showing to that side. Laid
 * on something that has its line already, it costs half of what it would cost in there.
 */
export function layer(s: Sculpt, outline: Corner[], middle: Corner, z: number, size: number, color: Paint, place: Place = HERE): void {
  const at = ([x, y]: Corner, size: number): Vec3 => place([middle[0] + (x - middle[0]) * size, middle[1] + (y - middle[1]) * size, z]);
  const [heart, [x, y, far]] = [at(middle, 1), place([middle[0], middle[1], 0])];
  s.outside = () => [heart[0] - x, heart[1] - y, heart[2] - far];
  outline.forEach((corner, i) => s.face([heart, at(corner, size), at(outline[(i + 1) % outline.length], size)], color));
}

/** A box with soft edges: between a ball (`round` 1) and a box (0). `taper` makes it wider or narrower on its way from -1, the bottom, to 1, the top. */
export function pebble(
  s: Sculpt, [width, height, depth]: Vec3, round: number, color: Paint, [cx, cy, cz]: Vec3 = [0, 0, 0], columns = 14, rows = 7, taper: (up: number) => number = () => 1,
): void {
  const bend = (v: number) => Math.sign(v) * Math.abs(v) ** round;
  s.outside = (x, y, z) => [x - cx, y - cy, z - cz];
  const rings = Array.from({ length: rows - 1 }, (_, r) => {
    const tilt = Math.PI * ((r + 1) / rows - 0.5);
    return Array.from({ length: columns }, (_, c) => {
      const turn = (c / columns) * TURN;
      const up = bend(Math.sin(tilt));
      const flat = bend(Math.cos(tilt)) * taper(up);
      return s.point(cx + (width / 2) * flat * bend(Math.sin(turn)), cy + (height / 2) * up, cz + (depth / 2) * flat * bend(Math.cos(turn)), color);
    });
  });
  const [bottom, top] = [-1, 1].map((end) => s.point(cx, cy + (end * height) / 2, cz, color));
  for (let c = 0; c < columns; c++) {
    const next = (c + 1) % columns;
    s.tri(bottom, rings[0][c], rings[0][next]);
    for (let r = 0; r + 1 < rings.length; r++) s.quad(rings[r][c], rings[r][next], rings[r + 1][next], rings[r + 1][c]);
    s.tri(top, rings[rings.length - 1][c], rings[rings.length - 1][next]);
  }
}

/** A step of something turned on a wheel: metres from its middle, metres up, and the colour of the band from here to the next step. */
export type Step = [r: number, y: number, color: Paint];

/**
 * Turned around its upright like a pot, along `steps`: up its outside, over its rim and down its inside, or once around anything
 * solid. Seen from where a step comes to the next one, the outside is on the right. `wobble` pushes the edge of what is not
 * round in or out, going around.
 */
export function lathe(s: Sculpt, steps: Step[], columns = 14, [cx, cy, cz]: Vec3 = [0, 0, 0], wobble: (turn: number) => number = () => 1): void {
  const spot = ([r, y]: Step, column: number): Vec3 => {
    const turn = (column / columns) * TURN;
    const far = r * wobble(turn);
    return [cx + far * Math.sin(turn), cy + y, cz + far * Math.cos(turn)];
  };
  for (let i = 0; i + 1 < steps.length; i++) {
    const [[r1, y1, color], [r2, y2]] = [steps[i], steps[i + 1]];
    s.outside = (x, _, z) => {
      const far = Math.hypot(x - cx, z - cz) || 1;
      return [((x - cx) / far) * (y2 - y1), r1 - r2, ((z - cz) / far) * (y2 - y1)];
    };
    // Every band has corners of its own, so its colour ends in a hard edge, but light runs smoothly around it.
    const [low, high] = [steps[i], steps[i + 1]].map((step) => Array.from({ length: columns }, (_, c) => s.point(...spot(step, c), color)));
    for (let c = 0; c < columns; c++) {
      const next = (c + 1) % columns;
      if (r1 === 0) s.tri(low[c], high[c], high[next]);
      else if (r2 === 0) s.tri(low[c], low[next], high[c]);
      else s.quad(low[c], low[next], high[next], high[c]);
    }
  }
}

/** A bent pipe through these points, so thick at each of them. Closed at both ends. */
export function pipe(s: Sculpt, path: [...Vec3, thick: number][], color: Paint | ((i: number) => Paint), sides = 6): void {
  const colorOf = (i: number) => (typeof color === 'function' ? color(i) : color);
  const middle = (i: number): Vec3 => [path[i][0], path[i][1], path[i][2]];
  let u: Vec3 | null = null;
  const rings = path.map((_, i) => {
    const [a, b] = [middle(Math.max(0, i - 1)), middle(Math.min(path.length - 1, i + 1))];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
    const way: Vec3 = [(b[0] - a[0]) / long, (b[1] - a[1]) / long, (b[2] - a[2]) / long];
    // Two directions across it. The first is level where it begins, or along x if it goes straight up there. From then on it only
    // bends with the pipe: one that turns back over itself would be wrung like a cloth otherwise.
    const flat = Math.hypot(way[0], way[2]);
    const [ux, uy, uz]: Vec3 = u ?? (flat < 1e-3 ? [1, 0, 0] : [way[2] / flat, 0, -way[0] / flat]);
    const lean = ux * way[0] + uy * way[1] + uz * way[2];
    const rest = Math.hypot(ux - lean * way[0], uy - lean * way[1], uz - lean * way[2]);
    u = [(ux - lean * way[0]) / rest, (uy - lean * way[1]) / rest, (uz - lean * way[2]) / rest];
    const v: Vec3 = [way[1] * u[2] - way[2] * u[1], way[2] * u[0] - way[0] * u[2], way[0] * u[1] - way[1] * u[0]];
    const [x, y, z, thick] = path[i];
    return Array.from({ length: sides }, (_, k): Vec3 => {
      const [sin, cos] = [Math.sin((k / sides) * TURN) * thick, Math.cos((k / sides) * TURN) * thick];
      return [x + u![0] * sin + v[0] * cos, y + u![1] * sin + v[1] * cos, z + u![2] * sin + v[2] * cos];
    });
  });
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, b] = [middle(i), middle(i + 1)];
    const m: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    s.outside = (x, y, z) => [x - m[0], y - m[1], z - m[2]];
    const [low, high] = [rings[i], rings[i + 1]].map((ring) => ring.map((p) => s.point(...p, colorOf(i))));
    for (let k = 0; k < sides; k++) s.quad(low[k], low[(k + 1) % sides], high[(k + 1) % sides], high[k]);
  }
  for (const [i, other] of [[0, 1], [path.length - 1, path.length - 2]]) {
    const [end, before] = [middle(i), middle(other)];
    s.outside = () => [end[0] - before[0], end[1] - before[1], end[2] - before[2]];
    s.face(rings[i], colorOf(Math.min(i, path.length - 2)));
  }
}
