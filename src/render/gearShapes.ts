import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { MeshKit } from './meshKit';
import { cutout, lathe, mirrored, pebble, pipe, type Corner } from './moulds';
import { FIRE, INK, PRIZE, STEEL } from './palette';
import { Sculpt, TURN, type Vec3 } from './sculpt';

// What a car picks up and keeps (design/systems/items.md, section 13): health, armour, five weapons out of the junk of a household and
// three golden things. About 1.4 m big with their middle at 0. A weapon points along +z, because it also sits on the roof of its car.

const [LIGHT, GOLD, DEEP] = PRIZE;
const DARK = '#3a4057';
const BRASS = '#ffd261';
const RED = '#ff4938';

/** Hồi Máu: a first-aid box with its handle up. */
export function buildAid(kit: MeshKit): MeshKit {
  kit
    .box([1.34, 0.94, 0.62], [0, -0.12, 0], '#f6fbf4')
    .box([1.4, 0.13, 0.68], [0, 0.06, 0], '#3ecf6b')
    .box([0.5, 0.1, 0.14], [0, 0.56, 0], DARK);
  for (const x of [-0.22, 0.22]) kit.box([0.1, 0.16, 0.14], [x, 0.46, 0], DARK);
  kit.line(0);
  for (const z of [-0.35, 0.35]) kit.box([0.66, 0.22, 0.03], [0, -0.1, z], '#22b455').box([0.22, 0.66, 0.03], [0, -0.1, z], '#22b455');
  return kit;
}

const CREST: Corner[] = mirrored([[0, -0.78], [0.5, -0.36], [0.62, 0.16], [0.6, 0.62], [0.2, 0.6], [0, 0.7]]);

/** Giáp Phế Liệu: a shield cut out of scrap metal, patched and riveted. */
export function buildArmor(kit: MeshKit): MeshKit {
  const s = new Sculpt();
  cutout(s, CREST, [0, 0], 0.2, STEEL[2], [[1, STEEL[2]], [0.84, STEEL[0]]]);
  s.line(0.05, INK);
  kit.shape(s.data(), 1.05);
  for (const z of [-0.14, 0.14]) {
    kit.box([0.94, 0.17, 0.05], [0, 0.14, z], '#ff9a3d', 0, 0.5);
    for (const [x, y] of [[-0.46, 0.48], [0.46, 0.48], [0, -0.58], [-0.42, -0.2], [0.42, -0.2]]) kit.sphere(0.13, [x, y, z], BRASS, 3);
  }
  return kit;
}

/** A bottle of gas with fins, its nose ahead, 1.5 m long. */
function bottle(kit: MeshKit): MeshKit {
  kit
    .cylinder({ bottom: 0.66, height: 0.8, sides: 16 }, [0, 0, 0.02], RED, 'z')
    .ball([0.66, 0.66, 0.6], [0, 0, 0.42], RED)
    .ball([0.66, 0.66, 0.44], [0, 0, -0.38], '#b52b25')
    .cylinder({ bottom: 0.7, height: 0.13, sides: 16 }, [0, 0, 0.16], '#fff3dc', 'z')
    .cylinder({ bottom: 0.2, height: 0.24, sides: 8 }, [0, 0, 0.76], BRASS, 'z')
    .cylinder({ bottom: 0.3, height: 0.26, sides: 10 }, [0, 0, -0.66], DARK, 'z');
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TURN + Math.PI / 4;
    kit.box([0.09, 0.44, 0.36], [-0.42 * Math.sin(a), 0.42 * Math.cos(a), -0.44], '#ffb13d', 0, a);
  }
  return kit;
}
/** Tên Lửa Bình Gas: the bottle on a rail. */
export const buildRocket = (kit: MeshKit): MeshKit => bottle(kit).box([0.24, 0.12, 1.1], [0, -0.45, 0], STEEL[1]);
/** The same as it flies. */
export const buildFlyingBottle = bottle;

/** A plate that somebody has washed: 1 m wide, lying flat, with a blue rim. */
export function plateData(): VertexData {
  const s = new Sculpt();
  lathe(s, [[0, -0.06, '#d7dff0'], [0.26, -0.06, '#eef2fb'], [0.5, 0.05, '#3f7ff0'], [0.46, 0.07, '#ffffff'], [0.3, -0.01, '#cfd9ef'], [0.27, -0.02, '#ffffff'], [0, -0.02, '#ffffff']], 18);
  s.line(0.035, INK);
  return s.data();
}

/** Súng Bắn Đĩa: a toaster of a gun with plates standing in it. */
export function buildDiscGun(kit: MeshKit): MeshKit {
  kit
    .box([0.66, 0.34, 1.16], [0, -0.3, -0.05], '#3f6fd8')
    .box([0.9, 0.13, 0.3], [0, -0.16, 0.55], STEEL[0])
    .box([0.16, 0.4, 0.2], [0, -0.6, -0.3], DARK);
  for (const [y, z] of [[0.02, 0.36], [0.16, 0.1], [0.3, -0.16], [0.44, -0.42]]) kit.shape(plateData(), 0.98, [0, y, z], [0, -0.42, 0]);
  return kit;
}

/** Laze Remote: the remote control of a television. */
export function buildRemote(kit: MeshKit): MeshKit {
  kit
    .box([0.56, 0.26, 1.4], [0, 0, 0], '#333a52')
    .ball([0.4, 0.26, 0.26], [0, 0, 0.72], '#ff3b4e')
    .box([0.4, 0.08, 0.24], [0, 0.15, 0.42], '#7df0c8');
  kit.line(0);
  [RED, '#ffffff', '#ffd23f', '#ffffff', '#5fb4ff', '#ffffff'].forEach((color, i) => kit.box([0.15, 0.08, 0.13], [i % 2 ? 0.13 : -0.13, 0.15, 0.12 - 0.22 * Math.floor(i / 2)], color));
  return kit.cylinder({ bottom: 0.2, height: 0.08, sides: 10 }, [0, 0.15, -0.54], RED);
}

/** Bình Xịt Lửa: a spray can, and a lighter in front of its nozzle. */
export function buildSprayer(kit: MeshKit): MeshKit {
  kit
    .cylinder({ bottom: 0.6, height: 0.86, sides: 16 }, [0, 0, -0.26], '#ff8a1f', 'z')
    .cylinder({ bottom: 0.64, height: 0.14, sides: 16 }, [0, 0, -0.5], '#fff3dc', 'z')
    .cylinder({ bottom: 0.6, top: 0.3, height: 0.2, sides: 16 }, [0, 0, 0.27], STEEL[0], 'z')
    .cylinder({ bottom: 0.24, height: 0.26, sides: 10 }, [0, 0, 0.46], DARK, 'z')
    .box([0.16, 0.34, 0.16], [0, -0.3, 0.5], '#35c8ff')
    .box([0.1, 0.1, 0.5], [0, -0.4, 0.2], STEEL[1]);
  kit.line(0.03, FIRE[2]);
  return kit.ball([0.2, 0.36, 0.2], [0, 0.04, 0.68], FIRE[1]).line(0.05, INK);
}

/** Đèn Hiệu Vệ Tinh: the light of an ambulance, with the dish of a television screwed onto it. */
export function buildBeacon(kit: MeshKit): MeshKit {
  return kit
    .cylinder({ bottom: 1.12, top: 0.96, height: 0.26, sides: 20 }, [0, -0.56, 0], DARK)
    .cylinder({ bottom: 0.84, height: 0.5, sides: 20 }, [0, -0.22, 0], RED)
    .ball([0.84, 0.5, 0.84], [0, 0.03, 0], RED)
    .cylinder({ bottom: 0.9, height: 0.1, sides: 20 }, [0, -0.3, 0], '#ffd7cf')
    .cylinder({ bottom: 0.1, height: 0.3, sides: 6 }, [0, 0.36, 0], STEEL[1])
    .cylinder({ bottom: 0.14, top: 0.84, height: 0.22, sides: 16 }, [0, 0.58, 0], '#eef2fb')
    .cylinder({ bottom: 0.07, height: 0.3, sides: 6 }, [0, 0.76, 0], STEEL[1])
    .sphere(0.17, [0, 0.94, 0], RED, 4);
}

// --- the golden ones ---

const SIGN: Corner[] = [[0.26, 0.5], [0, 0.5], [-0.28, -0.06], [-0.03, -0.06], [-0.18, -0.6], [0.3, 0.08], [0.07, 0.08]];

/** Quá Tải: a battery that is about to burst. */
export function buildBattery(kit: MeshKit): MeshKit {
  kit
    .cylinder({ bottom: 0.86, height: 0.86, sides: 20 }, [0, -0.28, 0], DARK)
    .cylinder({ bottom: 0.86, height: 0.42, sides: 20 }, [0, 0.38, 0], GOLD)
    .cylinder({ bottom: 0.34, height: 0.16, sides: 12 }, [0, 0.68, 0], STEEL[0]);
  const s = new Sculpt();
  cutout(s, SIGN, [0.02, 0.01], 1.02, DEEP, [[1, GOLD], [0.6, LIGHT]]);
  s.line(0.04, INK);
  return kit.shape(s.data(), 0.92, [0, -0.1, 0]);
}

const HEART: Corner[] = mirrored([[0, -0.62], [0.36, -0.24], [0.6, 0.1], [0.6, 0.38], [0.44, 0.56], [0.22, 0.56], [0, 0.36]]);

const ringOf = (r: number, thick: number, steps: number, tilt = 0): [...Vec3, number][] =>
  Array.from({ length: steps + 1 }, (_, i) => [r * Math.sin((i / steps) * TURN), tilt * Math.cos((i / steps) * TURN), r * Math.cos((i / steps) * TURN), thick]);

/** Bùa Hồi Sinh: a heart of gold with a halo. */
export function buildCharm(kit: MeshKit): MeshKit {
  const s = new Sculpt();
  cutout(s, HEART, [0, 0], 0.34, DEEP, [[1, GOLD], [0.72, LIGHT]]);
  s.line(0.05, INK);
  const halo = new Sculpt();
  pipe(halo, ringOf(0.4, 0.06, 16), LIGHT, 6);
  halo.line(0.035, INK);
  return kit.shape(s.data(), 1.05, [0, -0.14, 0]).shape(halo.data(), 1, [0, 0.74, 0], [0, 0.25, 0]);
}

/** Hoán Đổi: two arrows that chase each other. */
export function buildSwap(kit: MeshKit): MeshKit {
  const s = new Sculpt();
  for (const half of [0, Math.PI]) {
    const at = (a: number, thick: number): [...Vec3, number] => [0.56 * Math.sin(a + half), 0.56 * Math.cos(a + half), 0, thick];
    pipe(s, [...Array.from({ length: 8 }, (_, i) => at(i * 0.27, 0.13)), at(1.9, 0.3), at(2.62, 0.01)], half ? LIGHT : GOLD, 7);
  }
  pebble(s, [0.4, 0.4, 0.4], 1, DEEP, [0, 0, 0], 9, 5);
  s.line(0.05, INK);
  return kit.shape(s.data(), 1.06);
}

// --- what else comes of them ---

/** What Đèn Hiệu Vệ Tinh calls down: a satellite that has collected junk for thirty years, 2 m big. */
export function buildJunk(kit: MeshKit): MeshKit {
  kit
    .ball([1.36, 1.3, 1.36], [0, 0, 0], '#7f879f', 8)
    .box([0.86, 0.9, 0.8], [0.28, 0.5, 0.1], '#eef2fb', 0.3, 0.35)
    .cylinder({ bottom: 0.5, height: 0.12, sides: 14 }, [0.24, 0.56, 0.56], '#59c8f5', 'z')
    .cylinder({ bottom: 0.6, height: 0.5, sides: 14 }, [-0.48, -0.36, 0.36], '#b9632c', 'x')
    .cylinder({ bottom: 0.1, height: 0.9, sides: 6 }, [-0.2, 1, -0.2], STEEL[1])
    .sphere(0.24, [-0.2, 1.5, -0.2], RED, 4);
  for (const side of [-1, 1]) {
    kit.box([0.5, 0.1, 0.1], [side * 0.86, 0.05, 0], STEEL[1]);
    for (const k of [0, 1]) kit.box([0.5, 0.06, 0.9], [side * (1.24 + 0.56 * k), 0.05 + 0.05 * k * side, 0], k ? '#3b6fe0' : '#2c56b8', 0, 0.1 * side);
  }
  return kit;
}

/** A plate of scrap that covers a side of a car, 1 m wide and high, showing to +z, with a strip of tape over it. */
export function platingData(): VertexData {
  const s = new Sculpt();
  cutout(s, [[-0.5, -0.42], [-0.4, 0.5], [0.44, 0.44], [0.5, -0.5]], [0, 0], 0.12, STEEL[2], [[1, STEEL[2]], [0.86, STEEL[1]]]);
  for (const [x, y] of [[-0.34, -0.3], [-0.28, 0.34], [0.32, 0.3], [0.36, -0.34]]) pebble(s, [0.14, 0.14, 0.1], 1, BRASS, [x, y, 0.08], 6, 3);
  s.line(0.03, INK);
  return s.data();
}

/** Light in a straight line, 1 m long from 0 along +z and 1 m wide: white-hot inside, and a rim of its colour. */
export function rayData(): VertexData {
  const s = new Sculpt();
  for (const [r, hot, solid] of [[0.2, 4, 1], [0.5, 1, 0.4]] as const) {
    const ring = (z: number) => Array.from({ length: 8 }, (_, i) => s.point(r * Math.sin((i / 8) * TURN), r * Math.cos((i / 8) * TURN), z, [hot, hot, hot], solid));
    const [near, far] = [ring(0), ring(1)];
    s.outside = (x, y) => [x, y, 0];
    for (let i = 0; i < 8; i++) s.quad(near[i], near[(i + 1) % 8], far[(i + 1) % 8], far[i]);
  }
  return s.data();
}
