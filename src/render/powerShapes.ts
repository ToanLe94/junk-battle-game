import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { RAPID, SHACKLE } from '../game/tuning';
import { IRON, link } from './hazardShapes';
import type { MeshKit } from './meshKit';
import { cutout, pebble, pipe, type Corner } from './moulds';
import { INK, KIND_COLORS, STEEL, STORM, type Rgb } from './palette';
import { HOT, Sculpt, TURN, WHITE, up, type Vec3 } from './sculpt';

// The items that are not for one skill, and what two of them send down on everybody else (design/systems/items.md, section 11).

const BRASS = '#ffd261';
/** What glows on the iron of Trói Chân Tất Cả. */
const LINK = KIND_COLORS[SHACKLE];

/** Hồi Chiêu Liên Tục: an alarm clock with two bells that cannot wait to go off again. It has a face on both sides, because items turn. */
export function buildClock(kit: MeshKit): MeshKit {
  kit
    .cylinder({ bottom: 1.16, height: 0.42, sides: 28 }, [0, -0.08, 0], KIND_COLORS[RAPID], 'z')
    .box([0.1, 0.3, 0.1], [0, 0.62, 0], STEEL[1])
    .sphere(0.2, [0, 0.8, 0], STEEL[0], 4);
  for (const side of [-1, 1]) {
    kit
      .ball([0.52, 0.42, 0.5], [side * 0.38, 0.58, 0], BRASS, 6, -side * 0.6)
      .box([0.13, 0.36, 0.13], [side * 0.42, -0.66, 0], STEEL[1], 0, side * 0.55)
      .sphere(0.17, [side * 0.52, -0.82, 0], INK, 3);
  }
  kit.line(0);
  for (const front of [-1, 1]) {
    const z = front * 0.215;
    kit.cylinder({ bottom: 0.94, height: 0.02, sides: 28 }, [0, -0.08, z], '#fffdf4', 'z');
    for (const [x, y, wide, high] of [[0, 0.38, 0.06, 0.12], [0, -0.38, 0.06, 0.12], [0.38, 0, 0.12, 0.06], [-0.38, 0, 0.12, 0.06]]) kit.box([wide, high, 0.02], [x, y - 0.08, z * 1.06], INK);
    // Ten past ten, the way every clock in a shop window smiles
    kit
      .box([0.09, 0.34, 0.03], [front * 0.13, 0.03, z * 1.1], INK, 0, -front * 0.95)
      .box([0.07, 0.42, 0.03], [front * -0.15, 0.06, z * 1.1], '#ff3b4e', 0, front * 0.85)
      .cylinder({ bottom: 0.14, height: 0.05, sides: 10 }, [0, -0.08, z * 1.12], INK, 'z');
  }
  return kit;
}

/** The sign for lightning, 1.1 m high. */
const SIGN: Corner[] = [[0.26, 0.5], [0, 0.5], [-0.28, -0.06], [-0.03, -0.06], [-0.18, -0.6], [0.3, 0.08], [0.07, 0.08]];

/** Sét Đánh: a storm that has shrunk to the size of a cushion, with its lightning under it. */
export function buildStorm(kit: MeshKit): MeshKit {
  const [light, dark] = STORM;
  kit
    .ball([0.98, 0.8, 0.74], [-0.04, 0.5, 0], light, 7)
    .ball([0.72, 0.56, 0.66], [-0.54, 0.3, 0.02], dark, 6)
    .ball([0.78, 0.6, 0.68], [0.52, 0.32, -0.02], dark, 6)
    .ball([1.4, 0.42, 0.64], [0, 0.16, 0], dark, 6);
  const s = new Sculpt();
  cutout(s, SIGN, [0.02, 0.01], 0.2, '#f0a02c', [[1, '#ffe23d'], [0.62, '#fffbe0']]);
  s.line(0.045, INK);
  return kit.shape(s.data(), 1.1, [0.04, -0.24, 0]);
}

/** A ball of iron with a band around it that glows in the colour of its item. */
function ball(s: Sculpt, size: number, at: Vec3, columns: number, rows: number): void {
  pebble(s, [size, size, size], 1, IRON, at, columns, rows);
  pebble(s, [1.05 * size, 0.17 * size, 1.05 * size], 0.6, LINK, at, columns, 3);
}
/** What closes around a wheel: a ring that faces to the side, `r` from its middle to its iron. */
const cuff = (s: Sculpt, [x, y, z]: Vec3, r: number, thick: number, steps: number): void =>
  pipe(s, Array.from({ length: steps + 1 }, (_, i): [...Vec3, number] => [x + r * Math.sin((i / steps) * TURN), y + r * Math.cos((i / steps) * TURN), z, thick]), STEEL[1], 4);

/** Trói Chân Tất Cả: a ball and chain, the cuff up in the air. */
export function buildShackle(kit: MeshKit): MeshKit {
  const s = new Sculpt();
  ball(s, 0.98, [-0.24, -0.32, 0], 16, 9);
  s.line(0.045, INK);
  const chain = new Sculpt();
  for (const [i, x] of [0.02, 0.24].entries()) link(chain, [0, 0, x], 0, i % 2 === 1, 0.36, STEEL[i % 2]);
  pipe(chain, Array.from({ length: 13 }, (_, i): [...Vec3, number] => [0, 0.3 * Math.sin((i / 12) * TURN), 0.64 - 0.3 * Math.cos((i / 12) * TURN), 0.075]), LINK, 6);
  chain.line(0.04, INK);
  return kit.shape(s.data(), 1).shape(chain.data(), 1, [0.1, 0.12, 0], [Math.PI / 2, 0, 0.85]);
}

/** From the middle of the wheel that fits into the cuff to the ground, metres. */
export const CUFFED = 0.38;
/**
 * What holds one wheel, which stands on 0 and shows its outside to +z. The cuff lies around it, and the chain on the ground between that
 * and the ball, 1.4 m away. `far` is the same for afar, with fewer triangles: when it is on all others, there are up to 76 of them.
 */
export function fetterData(far = false): VertexData {
  const s = new Sculpt();
  cuff(s, [0, CUFFED + 0.05, 0.13], CUFFED + 0.07, 0.085, far ? 8 : 12);
  if (far) pipe(s, [[0.01, 0.13, 0.2, 0.07], [0.06, 0.09, 0.76, 0.07]], STEEL[0], 4);
  else {
    link(s, [0.02, 0.13, 0.36], 0.1, true, 0.36, STEEL[0]);
    link(s, [0.05, 0.09, 0.6], 0.2, false, 0.36, STEEL[1]);
  }
  ball(s, 0.72, [0.08, 0.36, 1.02], far ? 7 : 11, far ? 5 : 7);
  s.line(0.032, INK);
  return s.data();
}

type Stroke = [aside: number, up: number][];
/** Lightning on its way down, from 1 to 0, and what branches off it. A copy is about seven times as high as it is wide. */
const STROKES: { path: Stroke; wide: number }[][] = [
  [
    { wide: 1, path: [[0.12, 1], [0.02, 0.9], [0.17, 0.83], [0.01, 0.72], [0.12, 0.66], [-0.08, 0.55], [0.09, 0.48], [-0.05, 0.38], [0.13, 0.3], [-0.02, 0.21], [0.09, 0.15], [-0.03, 0.07], [0, 0]] },
    { wide: 0.6, path: [[-0.08, 0.55], [-0.24, 0.5], [-0.2, 0.44], [-0.37, 0.36], [-0.34, 0.3], [-0.46, 0.24]] },
    { wide: 0.6, path: [[0.13, 0.3], [0.27, 0.26], [0.23, 0.21], [0.38, 0.14], [0.36, 0.1], [0.45, 0.05]] },
    { wide: 0.5, path: [[0.17, 0.83], [0.34, 0.77], [0.31, 0.71], [0.45, 0.63]] },
  ],
  [
    { wide: 0.9, path: [[-0.1, 1], [0.04, 0.88], [-0.12, 0.79], [0.05, 0.69], [-0.07, 0.6], [0.11, 0.5], [-0.04, 0.42], [0.08, 0.33], [-0.12, 0.25], [0.04, 0.17], [-0.05, 0.09], [0, 0]] },
    { wide: 0.6, path: [[0.11, 0.5], [0.25, 0.45], [0.22, 0.39], [0.4, 0.31], [0.37, 0.26]] },
    { wide: 0.5, path: [[-0.12, 0.25], [-0.27, 0.2], [-0.24, 0.15], [-0.4, 0.08]] },
  ],
];

/**
 * Lightning, 1 m high and about 0.9 m wide, coming down on 0: white-hot inside with a rim of its colour, and pointed where it ends. Two
 * of them cross in it, so it is never seen edge-on.
 */
export function thunderData(): VertexData {
  const s = new Sculpt();
  STROKES.forEach((all, plane) => {
    for (const { path, wide } of all) {
      const rows = path.map(([aside, high], i) => {
        const half = 0.021 * wide * (i === path.length - 1 ? (wide < 0.9 ? 0.05 : 0.7) : 1 - (0.45 * i) / path.length);
        const at = (off: number, color: Rgb, solid: number) => {
          const far = aside + off * half;
          return s.point(plane ? 0 : far, high, plane ? far : 0, color, solid);
        };
        return [at(-3, WHITE, 0.25), at(-1.3, WHITE, 0.9), at(-1.3, HOT, 1), at(1.3, HOT, 1), at(1.3, WHITE, 0.9), at(3, WHITE, 0.25)];
      });
      for (let i = 0; i + 1 < rows.length; i++) for (const c of [0, 2, 4]) s.quad(rows[i][c], rows[i][c + 1], rows[i + 1][c + 1], rows[i + 1][c]);
    }
  });
  return s.data({ normal: up });
}
