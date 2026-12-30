import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { cutout, lathe, pebble, pipe, sideways, type Corner } from './moulds';
import { BUTTER, EGG, FRUIT, RICE } from './palette';
import { Sculpt, TURN, type Vec3 } from './sculpt';

// What the cars throw at each other: food. Every piece is about 1 m big with its middle at 0, and flies nose first along +z
// (design/systems/effects.md, section 3).

/** The line around something to eat is a dark brown rather than black. */
const CRUMB = '#5a3015';
const LEAF = '#4fb84a';

/** What Chảo fires: a fried egg lying flat, with an uneven edge that has turned brown and crisp. */
export function eggData(): VertexData {
  const s = new Sculpt();
  const edge = (turn: number) => 1 + 0.09 * Math.sin(3 * turn + 0.4) + 0.06 * Math.sin(5 * turn + 2);
  lathe(s, [
    [0, -0.04, EGG.edge], [0.4, -0.04, EGG.edge], [0.5, 0, EGG.edge], [0.45, 0.04, EGG.white], [0.24, 0.065, EGG.white], [0, 0.07, EGG.white],
  ], 16, [0, 0, 0], edge);
  pebble(s, [0.44, 0.3, 0.44], 1, EGG.yolk, [0.05, 0.08, 0.02], 12, 6);
  s.line(0.032, CRUMB);
  s.outside = () => [0, 1, 0];
  s.face([[0.08, 0.232, 0.1], [0.15, 0.22, 0.1], [0.16, 0.216, 0.05], [0.09, 0.231, 0.05]], '#fff6cf');
  return s.data();
}

/** A fish out of the freezer, white with frost on its back. */
export function fishData(): VertexData {
  const s = new Sculpt();
  pebble(s, [0.34, 0.46, 0.76], 1, '#79c3e6', [0, 0, 0.1], 12, 8);
  pebble(s, [0.3, 0.32, 0.6], 1, '#e3f7ff', [0, -0.085, 0.11], 12, 6);
  pebble(s, [0.24, 0.16, 0.46], 1, '#f6fdff', [0, 0.19, 0.06], 10, 5);
  const tail: Corner[] = [[-0.2, 0.06], [-0.44, 0.25], [-0.52, 0.2], [-0.42, 0], [-0.52, -0.2], [-0.44, -0.25], [-0.2, -0.06]];
  cutout(s, tail, [-0.3, 0], 0.06, '#4f9fcc', [[1, '#4f9fcc'], [0.62, '#79c3e6']], sideways);
  cutout(s, [[0.02, 0.2], [-0.16, 0.38], [-0.22, 0.18]], [-0.12, 0.24], 0.05, '#4f9fcc', [[1, '#4f9fcc']], sideways);
  for (const side of [-1, 1]) {
    pebble(s, [0.06, 0.15, 0.15], 1, '#ffffff', [side * 0.13, 0.05, 0.33], 8, 4);
    pebble(s, [0.05, 0.08, 0.08], 1, '#1c2340', [side * 0.155, 0.05, 0.345], 6, 4);
  }
  s.line(0.03, '#1f5277');
  return s.data();
}

/** A whole chicken, just as cold: legs in the air behind it, and lumps of ice stuck to it. */
export function chickenData(): VertexData {
  const s = new Sculpt();
  const skin = '#ffdcc4';
  pebble(s, [0.62, 0.5, 0.7], 1, skin, [0, 0, 0.12], 12, 7);
  for (const side of [-1, 1]) {
    pipe(s, [[side * 0.17, 0, -0.02, 0.15], [side * 0.22, 0.08, -0.22, 0.14], [side * 0.24, 0.13, -0.36, 0.06]], skin, 8);
    pipe(s, [[side * 0.24, 0.13, -0.34, 0.045], [side * 0.26, 0.18, -0.48, 0.045]], '#ffffff', 6);
    pebble(s, [0.13, 0.13, 0.11], 1, '#ffffff', [side * 0.265, 0.19, -0.5], 6, 4);
    pebble(s, [0.14, 0.24, 0.32], 1, '#f6c6a8', [side * 0.31, -0.02, 0.14], 8, 5);
  }
  pebble(s, [0.44, 0.12, 0.46], 0.7, '#f3fcff', [0, 0.22, 0.12], 10, 5);
  for (const [x, y, z, size] of [[0.2, 0.21, 0.28, 0.17], [-0.24, 0.17, 0, 0.15], [0.05, -0.2, 0.38, 0.16]]) pebble(s, [size, size, size], 0.25, '#a9e6ff', [x, y, z], 8, 5);
  s.line(0.03, '#8a5560');
  return s.data();
}

/** One popped grain of corn: soft lumps around a brown hull. */
export function popcornData(): VertexData {
  const s = new Sculpt();
  const lumps: [x: number, y: number, z: number, size: number, color: string][] = [
    [0, 0.12, 0, 0.56, '#fffaf0'], [0.24, 0.02, 0.1, 0.46, '#fff3d2'], [-0.23, 0.04, 0.08, 0.46, '#fffaf0'], [0.02, -0.02, 0.27, 0.42, '#fff3d2'],
    [-0.04, 0.02, -0.25, 0.44, '#fffaf0'], [0.05, 0.3, 0.08, 0.36, '#ffe9ad'],
  ];
  for (const [x, y, z, size, color] of lumps) pebble(s, [size, size, size], 1, color, [x, y, z], 8, 5);
  pebble(s, [0.34, 0.2, 0.34], 1, '#b5702c', [0, -0.18, 0], 8, 4);
  s.line(0.035, CRUMB);
  return s.data();
}

/** A banana, bent like a smile. */
export function bananaData(): VertexData {
  const s = new Sculpt();
  const steps = 8;
  const path = Array.from({ length: steps + 1 }, (_, i): [...Vec3, number] => {
    const t = (2 * i) / steps - 1;
    return [0.5 * Math.sin(1.1 * t) * 1.08, 0.36 - 0.5 * Math.cos(1.1 * t), 0, 0.03 + 0.115 * Math.sqrt(Math.max(0, 1 - t * t))];
  });
  pipe(s, path, (i) => (i === 0 || i === steps - 1 ? '#8a5a22' : i % 2 ? '#ffe04a' : FRUIT[1]), 6);
  s.line(0.035, CRUMB);
  return s.data();
}

/** A strawberry with its seeds, and a crown of leaves. */
export function strawberryData(): VertexData {
  const s = new Sculpt();
  const [wide, high] = [0.84, 0.94];
  const taper = (up: number) => 0.74 + 0.3 * up;
  pebble(s, [wide, high, wide], 1, '#ff3350', [0, -0.03, 0], 12, 7, taper);
  for (let i = 0; i < 9; i++) {
    const [up, turn] = [[-0.42, 0.02, 0.42][i % 3], i * 2.1];
    const r = (wide / 2) * Math.sqrt(1 - up * up) * taper(up);
    pebble(s, [0.07, 0.1, 0.07], 1, '#ffe07a', [r * Math.sin(turn), -0.03 + (high / 2) * up, r * Math.cos(turn)], 5, 3);
  }
  lathe(s, [[0, 0.33, LEAF], [0.4, 0.34, LEAF], [0, 0.5, LEAF]], 10, [0, 0, 0], (turn) => (Math.round((turn / TURN) * 10) % 2 ? 0.45 : 1));
  s.line(0.035, '#6b1230');
  return s.data();
}

/** An apple. */
export function appleData(): VertexData {
  const s = new Sculpt();
  pebble(s, [0.94, 0.8, 0.94], 0.92, '#e8323a', [0, -0.05, 0], 12, 8, (up) => 0.9 + 0.12 * up);
  pebble(s, [0.4, 0.2, 0.4], 1, '#b3e04a', [0, 0.3, 0], 8, 4);
  pipe(s, [[0, 0.34, 0, 0.04], [0.05, 0.54, 0, 0.035]], '#7a4a1e', 5);
  pebble(s, [0.32, 0.06, 0.17], 1, LEAF, [0.2, 0.46, 0.02], 8, 4);
  pebble(s, [0.1, 0.2, 0.05], 1, '#ffc4bd', [-0.24, 0.08, 0.34], 6, 4);
  s.line(0.035, '#6b1230');
  return s.data();
}

/** A ball of rice with a strip of seaweed around it. */
export function riceData(): VertexData {
  const s = new Sculpt();
  pebble(s, [0.94, 0.9, 0.94], 0.9, RICE[0], [0, 0, 0], 12, 7);
  // Grains that stick out, or nobody would know what it is.
  for (let i = 0; i < 20; i++) {
    const [up, turn] = [1 - (2 * (i + 0.5)) / 20, i * 2.4];
    const flat = Math.sqrt(1 - up * up);
    pebble(s, [0.15, 0.12, 0.19], 1, RICE[1 + (i % 2)], [0.45 * flat * Math.sin(turn), 0.44 * up, 0.45 * flat * Math.cos(turn)], 5, 3);
  }
  pebble(s, [0.4, 0.97, 1.03], 0.86, '#2b4038', [0, 0, 0], 12, 6);
  s.line(0.03, '#6a5a4a');
  return s.data();
}

/** A pat of butter that has begun to melt, lying flat. */
export function butterData(): VertexData {
  const s = new Sculpt();
  // Dozens of them lie in a trap with an item, and nobody looks at one from close by: no more corners than the eye can tell apart.
  pebble(s, [0.72, 0.4, 0.94], 0.22, BUTTER[0], [0, 0.06, 0], 8, 3);
  pebble(s, [0.94, 0.16, 1.1], 0.8, BUTTER[1], [0, -0.14, 0], 10, 3);
  pebble(s, [0.26, 0.36, 0.26], 1, BUTTER[1], [0.32, -0.12, 0.4], 5, 3);
  s.line(0.035, '#8a5a10');
  return s.data();
}
