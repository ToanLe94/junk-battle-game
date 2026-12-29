import { describe, expect, it } from 'vitest';
import { Sheets } from '../../src/render/arenaAir';
import { readArena } from '../../src/render/arenaFile';
import { random } from './helpers';
import { byName, unpack } from './unpack';

// The clouds around Sao Mộc: pictures on sheets that one can see through, so the order they are drawn in matters. [R15]:
// design/systems/arenas.md, section 7.

const files = unpack(byName(import.meta.glob<string>('../../assets/arenas/jupiter.glb', { query: '?inline', import: 'default', eager: true })));
const { clouds } = readArena(files.get('jupiter')!).meshes;

describe('the clouds', () => {
  const drawn: number[][] = [];
  const sheets = new Sheets(clouds, (faces) => drawn.push(faces));

  /** How far from an eye the sheet of these corners is, by one of its corners that both of its faces have. */
  const { bytes, stride } = clouds.columns.position!;
  const numbers = new DataView(bytes.buffer, bytes.byteOffset);
  const far = (corner: number, eye: number[]) =>
    Math.hypot(...eye.map((v, axis) => clouds.low[axis] + (numbers.getUint16(corner * stride + 2 * axis, true) / 65535) * clouds.size[axis] - v));

  it('[R15] are drawn from the farthest to the nearest, wherever the camera is, and each of them once', () => {
    const r = random(3);
    let now = Array.from(clouds.indices);
    for (let i = 0; i < 40; i++) {
      const eye = [120 * r() - 60, 12 * r(), 120 * r() - 60];
      sheets.sort({ x: eye[0], y: eye[1], z: eye[2] });
      now = drawn.at(-1) ?? now;
      const order = Array.from({ length: now.length / 6 }, (_, k) => far(now[6 * k], eye));
      expect(order.every((d, k) => k === 0 || d <= order[k - 1] + 1e-4)).toBe(true);
      expect([...now].sort((a, b) => a - b)).toEqual([...clouds.indices].sort((a, b) => a - b));
    }
  });

  it('[R15] are only sent to the graphics card again when their order has changed', () => {
    const eye = { x: 3, y: 5, z: -8 };
    sheets.sort(eye);
    const before = drawn.length;
    sheets.sort(eye);
    sheets.sort({ ...eye, x: 3.001 });
    expect(drawn).toHaveLength(before);
    sheets.sort({ x: -40, y: 5, z: 30 });
    expect(drawn).toHaveLength(before + 1);
  });
});
