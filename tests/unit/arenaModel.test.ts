import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { afterEach, describe, expect, it, vi } from 'vitest';
import arenas from '../../data/arenas.json';
import { terrainAt, toLocal, topAt, type Solid } from '../../src/game/arena';
import { clamp } from '../../src/game/math';
import { readArena, type ArenaMesh } from '../../src/render/arenaFile';
import { fade } from '../../src/render/arenaLook';
import { loadArenaModel } from '../../src/render/arenaModel';
import { moon, track } from './helpers';
import { byName, unpack } from './unpack';

// The model of the Moon as tools/arena wrote it, against the rules it has to agree with. [R4] to [R6], [R8]:
// design/systems/arenas.md, section 7.

const files = unpack(byName(import.meta.glob<string>('../../assets/arenas/*.glb', { query: '?inline', import: 'default', eager: true })));
const file = files.get('moon')!;
const model = readArena(file);

type Point = [x: number, y: number, z: number];

/** Every corner of a mesh where it is in the arena, in metres. */
function corners({ columns, corners: count, low, size }: ArenaMesh): Point[] {
  const { bytes, stride } = columns.position!;
  const data = new DataView(bytes.buffer);
  return Array.from({ length: count }, (_, i) => [0, 1, 2].map((k) => low[k] + (data.getUint16(i * stride + 2 * k, true) / 65535) * size[k]) as Point);
}

/** Points all over the faces of a mesh, no further apart than `gap` metres, each with one of the corners of its face. */
function* surface(mesh: ArenaMesh, gap: number): Generator<{ at: Point; corner: number }> {
  const all = corners(mesh);
  const far = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => all[mesh.indices[t + k]]);
    const n = Math.max(1, Math.ceil(Math.max(far(a, b), far(b, c), far(c, a)) / gap));
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= n - i; j++) {
        const [u, v, w] = [i / n, j / n, (n - i - j) / n];
        yield { at: [0, 1, 2].map((k) => a[k] * w + b[k] * u + c[k] * v) as Point, corner: mesh.indices[t] };
      }
    }
  }
}

/** The number of the thing a corner belongs to: its place in the list, counted from 1. 0 for what belongs to no thing. */
const thingOf = ({ columns: { color } }: ArenaMesh, corner: number) => color!.bytes[corner * color!.stride + 3];

/** How far a point is from a solid. */
function away(s: Solid, [x, y, z]: Point): number {
  const [lx, lz] = toLocal(s, x, z);
  const beside = s.kind === 'pillar'
    ? Math.max(0, Math.hypot(lx, lz) - s.radius)
    : Math.hypot(Math.max(0, Math.abs(lx) - s.width / 2), Math.max(0, Math.abs(lz) - s.length / 2));
  return Math.hypot(beside, Math.max(0, y - topAt(s, clamp(lz, -s.length / 2, s.length / 2)), s.base - y));
}

/** Places around a solid where a car can bump into it, up to 2.5 m above the ground. */
function sides(s: Solid): Point[] {
  const around = Array.from({ length: 24 }, (_, i): [x: number, z: number] => {
    if (s.kind === 'pillar') return [s.x + s.radius * Math.sin((i * Math.PI) / 12), s.z + s.radius * Math.cos((i * Math.PI) / 12)];
    const [along, side] = [(i % 6) / 5 - 0.5, Math.floor(i / 6)];
    const [lx, lz] = side < 2 ? [(side - 0.5) * s.width, along * s.length] : [along * s.width, (side - 2.5) * s.length];
    return [s.x + lx * s.cos + lz * s.sin, s.z + lz * s.cos - lx * s.sin];
  });
  return around.flatMap(([x, z]) => [0.6, 1.2, 1.8, 2.4]
    .map((height): Point => [x, terrainAt(moon, x, z).y + height, z])
    .filter((at) => away(s, at) < 1e-6));
}

describe('the model of the Moon', () => {
  it('[R4] is built from data/arenas.json as it is now: nobody forgot to run Blender', () => {
    const { radius, bowls, ridges, bank, shapes, things } = arenas.moon;
    expect(model.layout).toEqual({ radius, bowls, ridges, bank, shapes, things });
  });

  it('[R4] stays in budget: 60 000 triangles and 3.5 MB', () => {
    const triangles = Object.values(model.meshes).reduce((sum, m) => sum + m.indices.length / 3, 0);
    expect(triangles).toBeLessThan(60_000);
    expect(file.length).toBeLessThan(3.5 * 1024 * 1024);
    expect(Object.keys(model.pictures).sort()).toEqual(['dust', 'earth', 'ground', 'worn']);
  });

  it('[R4] has faces between corners that are there, the ones with ink first', () => {
    expect(Object.keys(model.meshes).sort()).toEqual(['earth', 'ground', 'outside', 'plain', 'relics', 'sheer', 'sky', 'things']);
    for (const { name, indices, corners: count, lined, columns } of Object.values(model.meshes)) {
      expect(indices.length % 3, name).toBe(0);
      expect([...indices].every((i) => i < count), name).toBe(true);
      expect(lined % 3, name).toBe(0);
      expect(lined, name).toBeLessThanOrEqual(indices.length);
      for (const { bytes, stride } of Object.values(columns)) expect(bytes.length, name).toBeGreaterThanOrEqual((count - 1) * stride);
    }
    expect(Object.values(model.meshes).filter((m) => m.lined > 0).map((m) => m.name).sort()).toEqual(['outside', 'relics', 'things']);
  });

  it('[R5] shows the ground where the cars drive on it, to within 4 cm', () => {
    let worst = 0;
    for (const { at: [x, y, z] } of surface(model.meshes.ground, 0.6)) {
      if (Math.hypot(x, z) < moon.radius) worst = Math.max(worst, Math.abs(y - terrainAt(moon, x, z).y));
    }
    expect(worst).toBeGreaterThan(0.001); // it did look at something
    expect(worst).toBeLessThan(0.04);
  });

  it('[R5] shows every thing where the cars bump into it, and lets them bump into every thing they see', () => {
    // Every bit of each thing that is as high up as a car, one for every 25 cm. A wheel rolls over what is lower.
    const seen = arenas.moon.things.map(() => new Map<number, Point>());
    for (const mesh of [model.meshes.things, model.meshes.relics]) {
      for (const { at, corner } of surface(mesh, 0.35)) {
        const thing = thingOf(mesh, corner) - 1;
        const height = at[1] - terrainAt(moon, at[0], at[2]).y;
        if (thing >= 0 && height > 0.35 && height < 2.6) seen[thing].set(at.reduce((key, v) => key * 512 + Math.round(v * 4) + 256, 0), at);
      }
    }
    /** All but the worst part of some distances are shorter than this. */
    const most = (distances: number[], part: number) => distances.sort((a, b) => a - b)[Math.ceil(distances.length * part) - 1];
    arenas.moon.things.forEach(({ look }, i) => {
      const solids = moon.solids.filter((s) => s.thing === i);
      const bits = [...seen[i].values()];
      const sticksOut = bits.map((at) => Math.min(...solids.map((s) => away(s, at))));
      const empty = solids.flatMap((s) => sides(s).filter((at) => solids.every((o) => o === s || away(o, at) > 0.01)))
        .map((at) => Math.min(...bits.map((p) => Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]))));
      expect(most(sticksOut, 0.95), `${look} ${i}`).toBeLessThan(0.35);
      expect(most(sticksOut, 1), `${look} ${i}`).toBeLessThan(0.8); // the cable of the fridge
      expect(most(empty, 0.9), `${look} ${i}`).toBeLessThan(0.65);
      expect(most(empty, 1), `${look} ${i}`).toBeLessThan(0.95); // between the hoses of the washing machine
    });
  });
});

describe('loading the model of an arena', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** What comes back, what the console says and what was built by then, and what is left in the end. A car arrives in the meantime. */
  async function load(arena = moon, answer?: () => Response) {
    const scene = new Scene(new NullEngine());
    const any = new StandardMaterial('any', scene);
    let built: string[] = [];
    const asked = vi.fn(async () => {
      new Mesh('car', scene);
      return answer!();
    });
    vi.stubGlobal('fetch', asked);
    const said = vi.spyOn(console, 'warn').mockImplementation(() => { built = scene.meshes.map((m) => m.name); });
    const found = await loadArenaModel(arena, scene, any);
    const warnings = said.mock.calls.map(([text]) => String(text));
    said.mockRestore();
    return { found, warnings, asked: asked.mock.calls.length, built, left: scene.getNodes().map((n) => n.name) };
  }

  it('[R6] gives nothing for an arena that has none, and does not ask for one', async () => {
    expect(await load(track)).toEqual({ found: null, warnings: [], asked: 0, built: [], left: [] });
  });

  it.each([
    ['is not there', () => new Response(null, { status: 404 }), 'HTTP 404'],
    ['is something else', () => new Response('<!doctype html>'), 'not a GLB file'],
    ['breaks off', () => new Response(file.slice(0, 200_000)), ''],
  ])('[R6] says so in the console when it %s, and leaves everything else alone', async (_, answer, why) => {
    const { found, warnings, left } = await load(moon, answer);
    expect(found).toBeNull();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('moon');
    expect(warnings[0]).toContain(why);
    expect(left).toEqual(['car']);
  });

  it('[R6] takes down what it has built when something goes wrong half way, but nothing of anybody else', async () => {
    // The same file with another name for one mesh, so that it is missing when its turn comes.
    const broken = file.slice();
    const text = new TextDecoder('latin1').decode(broken.subarray(0, 40_000));
    const names = [...text.matchAll(/"name":"relics"/g)];
    expect(names.length).toBeGreaterThan(0);
    for (const { index } of names) broken.set(new TextEncoder().encode('"name":"gone!!"'), index);
    const { found, warnings, built, left } = await load(moon, () => new Response(broken));
    expect(found).toBeNull();
    expect(warnings).toHaveLength(1);
    expect(built).toEqual(['car', 'things']);
    expect(left).toEqual(['car']);
  });
});

describe('what hides the car', () => {
  it('[R8] fades in a moment, stays there to be seen a little, and comes back all the way', () => {
    let seen = 1;
    const run = (hides: boolean, frames: number) => {
      for (let i = 0; i < frames; i++) seen = fade(seen, hides, 1 / 60);
      return seen;
    };
    expect(run(true, 6)).toBeLessThan(0.7);
    expect(run(true, 60)).toBe(0.22);
    expect(run(false, 60)).toBe(1);
  });
});
