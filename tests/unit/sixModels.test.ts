import { describe, expect, it } from 'vitest';
import cameraJson from '../../data/camera.json' with { type: 'json' };
import { DEG } from '../../src/game/math';
import { readGlb, type Glb } from '../../src/render/glb';
import { mouthOf, muzzlesOf, placeOf, reaches, throwerOf, ventsOf } from '../../src/render/rig';
import { clearance, spots } from './clearance';
import { tuning } from './helpers';
import { files } from './modelFiles';

// The models of Thớt, Máy Giặt, Lò Vi Sóng, Nồi Cơm Điện and Máy Xay: what each of them has that the skills of its car need.
// [M5] in design/systems/car-models.md, section 9. What all models share is in models.test.ts.

const load = (id: string) => readGlb(files.get(id)!);
const [board, washer, cooker, blender] = ['choppingBoard', 'washingMachine', 'riceCooker', 'blender'].map(load);
const steps = (from: number, to: number, step: number) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
const index = ({ parts }: Glb, name: string) => parts.findIndex((p) => p.name === name);
const place = (glb: Glb, name: string, yaw = 0, pitch = 0) => placeOf(glb.parts, index(glb, name), yaw * DEG, pitch * DEG);
const { pitchMin, pitchMax } = cameraJson.camera.knobs;

/** The lowest or highest of very many numbers. */
const end = (pick: (a: number, b: number) => number, list: number[]) => list.reduce((a, b) => pick(a, b));

/** Metres between two clouds of points at their nearest, if that is less than `within`. */
function between(a: number[][], b: number[][], within: number): number {
  const cell = (p: number[]) => p.map((v) => Math.floor(v / within));
  const cells = new Map<string, number[][]>();
  for (const p of b) {
    const key = cell(p).join();
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key)!.push(p);
  }
  let best = within;
  for (const p of a) {
    const [x, y, z] = cell(p);
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const k of [-1, 0, 1]) {
      for (const q of cells.get([x + i, y + j, z + k].join()) ?? []) best = Math.min(best, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
    }
  }
  return best;
}
/** Points all over a part, where it is in the car. */
function surface(glb: Glb, name: string, step: number): number[][] {
  const [x, y, z] = place(glb, name);
  const list = spots(glb.meshes[glb.parts[index(glb, name)].mesh], step);
  return Array.from({ length: list.length / 3 }, (_, i) => [x + list[3 * i], y + list[3 * i + 1], z + list[3 * i + 2]]);
}

describe('the guns of Máy Giặt, Lò Vi Sóng, Nồi Cơm Điện and Máy Xay', () => {
  const aims = [pitchMin.min, -20, -8, 0, pitchMax.value];

  it.each([
    ['Máy Giặt, right', 'washingMachine', 'gun.r', steps(-20, 200, 5)], ['Máy Giặt, left', 'washingMachine', 'gun.l', steps(-200, 20, 5)],
    ['Lò Vi Sóng', 'microwave', 'gun', steps(-180, 180, 6)], ['Nồi Cơm Điện', 'riceCooker', 'gun', steps(-180, 180, 6)], ['Máy Xay', 'blender', 'gun', steps(-120, 120, 6)],
  ])('[M5] %s: the gun never cuts into its own car, wherever its player aims and however far down or up', (_, id, name, yaws) => {
    const { gap, yaw, pitch, at } = clearance(load(id), name, yaws, aims);
    expect(gap, `aiming ${yaw}° to the right and ${pitch}° up, at ${at.map((v) => v.toFixed(2)).join(', ')}`).toBeGreaterThan(0.012);
  });

  it('[M5] Máy Giặt has two boxes with two tubes each, one the mirror image of the other, and the shots take turns between them', () => {
    const { parts } = washer;
    const tips = muzzlesOf(parts);
    expect(tips.map((i) => parts[i].name)).toEqual(['muzzle.0', 'muzzle.1', 'muzzle.2', 'muzzle.3']);
    const at = tips.map((i) => placeOf(parts, i, 0, 0));
    for (const [left, right] of [[at[0], at[1]], [at[2], at[3]]]) {
      expect(left[0]).toBeLessThan(-0.9);
      [-left[0], left[1], left[2]].forEach((v, k) => expect(right[k]).toBeCloseTo(v, 2));
    }
    // Each can turn away from the car on its own side, and both can fire at what is ahead or behind.
    const able = (yaw: number) => tips.map((i) => reaches(parts, i, yaw * DEG));
    for (const yaw of [0, 15, -15, 180, 170, -170]) expect(able(yaw), `${yaw}°`).toEqual([true, true, true, true]);
    for (const yaw of [30, 90, 150]) expect(able(yaw), `${yaw}°`).toEqual([false, true, false, true]);
    for (const yaw of [-30, -90, -150]) expect(able(yaw), `${yaw}°`).toEqual([true, false, true, false]);
  });

  it('[M5] the gun of Máy Xay is on its nose, in front of the jar, and covers two thirds of the way round', () => {
    const { parts } = blender;
    const [tip] = muzzlesOf(parts);
    expect(muzzlesOf(parts)).toHaveLength(1);
    const [x, y, z] = placeOf(parts, tip, 0, 0);
    expect(Math.abs(x)).toBeLessThan(0.02);
    expect(z).toBeGreaterThan(1);
    // Low on the nose: under half the height of the car, whose jar stands behind it.
    expect(y).toBeLessThan(0.45 * tuning.cars.find((c) => c.id === 'blender')!.size.height);
    for (const yaw of steps(-120, 120, 10)) expect(reaches(parts, tip, yaw * DEG), `${yaw}°`).toBe(true);
    for (const yaw of [-170, -130, 130, 150, 180]) expect(reaches(parts, tip, yaw * DEG), `${yaw}°`).toBe(false);
  });

  it('[M5] the cannon of Nồi Cơm Điện points over the lid all the way round, higher than anything of the car', () => {
    const [body, gun] = ['body', 'gun'].map((name) => surface(cooker, name, 0.05));
    // Where it lies level its tube is above everything below it, or steam would go through the lid.
    const roof = end(Math.max, body.map((p) => p[1]));
    expect(place(cooker, 'muzzle.0')[1]).toBeGreaterThan(roof);
    expect(end(Math.min, gun.filter((p) => p[2] > 0).map((p) => p[1]))).toBeGreaterThan(roof - 0.05);
  });
});

describe('what the skills of a car need', () => {
  it('[M5] Thớt has no gun: its knives come from the two lamps beside its driver, and the one on its nose cuts to both sides as it throws', () => {
    const { parts } = board;
    expect(parts.some((p) => p.name.startsWith('gun') || p.name.startsWith('turret'))).toBe(false);
    expect(throwerOf(parts)).toBe(-1); // what opens its trap leaves the same places
    const [right, left, ...more] = muzzlesOf(parts).map((i) => placeOf(parts, i, 0, 0)).sort((a, b) => b[0] - a[0]);
    expect(more).toEqual([]);
    // Right in front of the two lamps beside its driver, with nothing ahead that a knife would be seen to go through.
    for (const [side, [x, y, z]] of [[1, right], [-1, left]] as const) {
      expect(side * x).toBeGreaterThan(0.75);
      const line = surface(board, 'body', 0.05).filter((p) => Math.hypot(p[0] - x, p[1] - y) < 0.2).map((p) => p[2] - z);
      expect(line.filter((ahead) => ahead > -0.05), `side ${side}`).toEqual([]);
      expect(end(Math.max, line), `side ${side}`).toBeGreaterThan(-0.8); // a knife is 1 m long, and its middle leaves here
    }
    // The knife turns about its handle, where it leaves the nose, and is in the middle.
    const [bx, by, bz] = place(board, 'blade');
    const blade = surface(board, 'blade', 0.03);
    expect(Math.abs(bx)).toBeLessThan(0.05);
    expect(by).toBeGreaterThan(0.8);
    expect(end(Math.max, blade.map((p) => p[2])) - bz).toBeGreaterThan(0.8);
    expect(bz - end(Math.min, blade.map((p) => p[2]))).toBeLessThan(0.15);
    // Swung as far as it goes to each side it stays clear of the tyres.
    const tyres = parts.filter((p) => p.name.startsWith('wheel.f')).flatMap((p) => surface(board, p.name, 0.05));
    for (const swing of [-70, -50, 50, 70].map((v) => v * DEG)) {
      const swung = blade.map(([px, py, pz]) => {
        const [a, c] = [px - bx, pz - bz];
        return [bx + a * Math.cos(swing) + c * Math.sin(swing), py, bz + c * Math.cos(swing) - a * Math.sin(swing)];
      });
      expect(between(swung, tyres, 0.3), `${Math.round(swing / DEG)}°`).toBeGreaterThan(0.25);
    }
  });

  it('[M5] Máy Giặt has a drum in its front that turns around its own middle, and that is where its whirlwind comes from', () => {
    const [x, y, z] = place(washer, 'drum');
    expect(mouthOf(washer.parts)).toEqual([x, y, z]);
    expect(Math.abs(x)).toBeLessThan(0.02);
    const front = end(Math.max, surface(washer, 'body', 0.05).map((p) => p[2]));
    expect(front - z).toBeLessThan(0.6);
    const positions = [...washer.meshes[washer.parts[index(washer, 'drum')].mesh].positions];
    for (const k of [0, 1]) {
      const [low, high] = [Math.min, Math.max].map((pick) => end(pick, positions.filter((_, i) => i % 3 === k)));
      expect(Math.abs(low + high) / 2).toBeLessThan(0.02); // or it would be seen to wobble
    }
    for (const other of tuning.cars.filter((c) => c.id !== 'washingMachine')) expect(mouthOf(load(other.id).parts), other.id).toBeNull();
  });

  it('[M5] cars that need their exhausts have two, at the back, one on each side', () => {
    // Whatever drives a car on comes out here: foam, fire, steam, air. The others only lean back.
    for (const id of ['choppingBoard', 'washingMachine', 'microwave', 'riceCooker', 'blender']) {
      const [left, right, ...more] = ventsOf(load(id).parts);
      expect(more, id).toEqual([]);
      expect(left[0], id).toBeLessThan(-0.3);
      expect(right[0], id).toBeGreaterThan(0.3);
      expect(Math.abs(left[0] + right[0]), id).toBeLessThan(0.06);
      expect(Math.max(left[2], right[2]), id).toBeLessThan(-1);
    }
  });
});
