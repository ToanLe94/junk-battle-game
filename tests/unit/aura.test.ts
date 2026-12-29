import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { describe, expect, it } from 'vitest';
import { AURA_OF, auraData } from '../../src/render/aura';
import { AURA_KINDS, INNER, OUTER, type AuraKind } from '../../src/render/auraKinds';
import { NOISE_SIZE, SMOKE, STREAKS, VEINS, noisePixels } from '../../src/render/noise';
import { AURA_TONES, rgb } from '../../src/render/palette';
import { tuning } from './helpers';

// [E34] in design/systems/effects.md, section 9: what the auras around a car are made of. For whom they burn, in which colour and
// for how long is in effects.test.ts, and how they look can only be judged from a picture.

const KINDS = Object.entries(AURA_KINDS) as [AuraKind, (typeof AURA_KINDS)[AuraKind]][];
const shaderOf = (kind: AuraKind, stage: 'Vertex' | 'Fragment') => ShaderStore.ShadersStore[`junkAura_${kind}${stage}Shader`];

describe('what the auras are made of', () => {
  it('[E34] the noise that flames, smoke and streaks are torn out of has no seam, uses its whole range and is always the same', () => {
    const pixels = noisePixels();
    expect(pixels).toHaveLength(4 * NOISE_SIZE * NOISE_SIZE);
    expect(noisePixels()).toEqual(pixels);
    const at = (channel: number, x: number, y: number) => pixels[4 * ((y % NOISE_SIZE) * NOISE_SIZE + (x % NOISE_SIZE)) + channel];
    const all = Array.from({ length: NOISE_SIZE }, (_, i) => i);
    for (const channel of [SMOKE, VEINS, STREAKS]) {
      const values = all.flatMap((y) => all.map((x) => at(channel, x, y)));
      expect(Math.min(...values)).toBe(0);
      expect(Math.max(...values)).toBe(255);
      // How much two neighbours differ on average, from each column to the next and from each row to the next. The last goes on in the first.
      const steps = [
        all.map((x) => all.reduce((sum, y) => sum + Math.abs(at(channel, x + 1, y) - at(channel, x, y)), 0) / NOISE_SIZE),
        all.map((y) => all.reduce((sum, x) => sum + Math.abs(at(channel, x, y + 1) - at(channel, x, y)), 0) / NOISE_SIZE),
      ];
      for (const step of steps) expect(step[NOISE_SIZE - 1]).toBeLessThanOrEqual(1.5 * Math.max(...step.slice(0, -1)));
    }
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] !== 255) expect.fail('see-through');
  });

  it('[E34] every kind has a sheet on the ground, a wall that stands on it, and its bands and drops, each with a number of its own', () => {
    for (const [name, { cut }] of KINDS) {
      const { positions, colors } = auraData(cut);
      const corners = Array.from({ length: positions!.length / 3 }, (_, i) => ({
        at: [positions![3 * i], positions![3 * i + 1], positions![3 * i + 2]], part: 4 * colors![4 * i], lap: colors![4 * i + 1],
      }));
      const [ground, wall, band, drop] = [0, 1, 2, 3].map((part) => corners.filter((c) => c.part === part));
      expect(ground.length + wall.length + band.length + drop.length, name).toBe(corners.length);
      for (const { at: [x, y, z], lap } of [...ground, ...wall]) {
        // They know which way they lie from the middle, and the shader does the rest.
        const far = Math.hypot(x, z);
        expect(x).toBeCloseTo(far * Math.sin(2 * Math.PI * lap), 6);
        expect(z).toBeCloseTo(far * Math.cos(2 * Math.PI * lap), 6);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(1);
      }
      for (const { at: [x, y, z] } of ground) expect([y, Math.min(Math.abs(Math.hypot(x, z) - INNER), Math.abs(Math.hypot(x, z) - OUTER)) < 1e-6]).toEqual([0, true]);
      for (const { at: [x, , z] } of wall) expect(Math.hypot(x, z)).toBeCloseTo(1, 6);
      expect(Math.max(...wall.map((c) => c.at[1]))).toBe(1);
      const numbers = (part: typeof corners) => [...new Set(part.map((c) => c.at[2]))];
      expect(numbers(band)).toEqual(Array.from({ length: cut.bands }, (_, i) => i));
      expect(numbers(drop)).toEqual(Array.from({ length: cut.drops }, (_, i) => i));
      for (const { at: [x, y] } of drop) expect([Math.abs(x), Math.abs(y)]).toEqual([1, 1]);
    }
  });

  it('[E34] each item burns in the kind of its skill, and the shader of that kind knows the four tones of that item', () => {
    const shapeOf: Record<AuraKind, string> = { spark: 'auraSpark', wind: 'auraWind' };
    expect(AURA_TONES).toHaveLength(tuning.items.length);
    AURA_TONES.forEach((tones, kind) => {
      const [[name], ...more] = KINDS.filter(([, { kinds }]) => kinds.includes(kind));
      expect(more).toEqual([]);
      expect(AURA_OF[tuning.items[kind].slot]).toBe(shapeOf[name]);
      const shader = shaderOf(name, 'Fragment');
      for (const tone of tones) expect(shader).toContain(`vec3(${rgb(tone).map((v) => v.toFixed(4)).join(', ')})`);
    });
    for (const [name] of KINDS) {
      for (const stage of ['Vertex', 'Fragment'] as const) {
        const shader = shaderOf(name, stage);
        expect(shader).not.toMatch(/\$|undefined|NaN/); // every gap in it is filled
        expect(shader).not.toMatch(/smoothstep\(/); // promises nothing for a falling edge, and these have many: `ease` does
      }
    }
  });

  it('[E34] whatever goes around the car meets its own start without a seam', () => {
    for (const [name] of KINDS) {
      const shader = shaderOf(name, 'Fragment');
      const lookups = shader.match(/texture2D\(/g) ?? [];
      const around = [...shader.matchAll(/texture2D\(uNoise, vec2\((?:([\d.]+) \* )?(?:lap|x)\b/g)];
      expect(around.length, name).toBe(lookups.length);
      expect(around.length, name).toBeGreaterThan(0);
      // Once around is once through the noise, or twice, or … And waves around the ring fit into it as well.
      for (const [, times = '1'] of around) expect(Number(times) % 1).toBe(0);
      for (const [, times] of shader.matchAll(/([\d.]+) \* a\b/g)) expect(Number(times) % 1).toBe(0);
    }
  });
});
