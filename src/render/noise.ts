// The picture that the auras tear their flames, smoke and streaks out of (aura.ts), and thrown up liquid its shreds (liquid.ts). Only
// maths, no Babylon, so Vitest can check it.
// It repeats without a seam in both directions, and holds three kinds of noise, one in each colour.

export const NOISE_SIZE = 128;
/** Where each kind lies: in red, green and blue. */
export const SMOKE = 0;
export const VEINS = 1;
export const STREAKS = 2;

/** Anywhere from 0 to 1, and the same again for the same number. */
function dice(n: number): number {
  const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453;
  return v - Math.floor(v);
}
const ease = (t: number): number => t * t * t * (t * (6 * t - 15) + 10);

/** Hills and hollows around 0, as many cells wide and high as told, that go on at the other side. */
function hills(across: number, along: number, seed: number): (u: number, v: number) => number {
  const slopes = Array.from({ length: across * along }, (_, i) => {
    const a = 2 * Math.PI * dice(i + 1000 * seed);
    return [Math.cos(a), Math.sin(a)];
  });
  const pull = (i: number, j: number, x: number, y: number): number => {
    const [gx, gy] = slopes[(j % along) * across + (i % across)];
    return gx * x + gy * y;
  };
  return (u, v) => {
    const [x, y] = [u * across, v * along];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [x - i, y - j];
    const [sx, sy] = [ease(fx), ease(fy)];
    const low = pull(i, j, fx, fy) * (1 - sx) + pull(i + 1, j, fx - 1, fy) * sx;
    const high = pull(i, j + 1, fx, fy - 1) * (1 - sx) + pull(i + 1, j + 1, fx - 1, fy - 1) * sx;
    return low * (1 - sy) + high * sy;
  };
}

/** Red, green, blue and alpha for each spot, row by row, each kind stretched to reach from 0 to 255. */
export function noisePixels(size = NOISE_SIZE): Uint8Array {
  const [soft, softer, finer] = [hills(4, 4, 1), hills(8, 8, 2), hills(16, 16, 3)];
  const [vein, twig] = [hills(8, 8, 4), hills(16, 16, 5)];
  const [streak, thread] = [hills(16, 2, 8), hills(40, 3, 9)];
  const kinds: ((u: number, v: number) => number)[] = [];
  kinds[SMOKE] = (u, v) => soft(u, v) + 0.5 * softer(u, v) + 0.25 * finer(u, v);
  // Bright where the hills cross 0: thin lines that branch.
  kinds[VEINS] = (u, v) => -Math.abs(vein(u, v) + 0.45 * twig(u, v));
  kinds[STREAKS] = (u, v) => streak(u, v) + 0.7 * thread(u, v);

  const pixels = new Uint8Array(4 * size * size).fill(255);
  kinds.forEach((kind, channel) => {
    const values = Array.from({ length: size * size }, (_, i) => kind((i % size) / size, Math.floor(i / size) / size));
    const low = values.reduce((a, b) => Math.min(a, b));
    const high = values.reduce((a, b) => Math.max(a, b));
    values.forEach((value, i) => (pixels[4 * i + channel] = Math.round((255 * (value - low)) / (high - low))));
  });
  return pixels;
}
