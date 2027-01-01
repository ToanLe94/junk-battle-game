import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { afterEach, describe, expect, it, vi } from 'vitest';
import arenas from '../../data/arenas.json';
import { BOTTOM, covers, groundAt, levelAt, overlap, solidsOn, terrainAt, toLocal, topAt, type Arena, type Solid } from '../../src/game/arena';
import { LAND, areaAt } from '../../src/game/coast';
import { clamp } from '../../src/game/math';
import { readArena, type ArenaMesh } from '../../src/render/arenaFile';
import { fade } from '../../src/render/arenaLook';
import { loadArenaModel } from '../../src/render/arenaModel';
import { ice, jupiter, mix, moon, random, track, tuning } from './helpers';
import { byName, unpack } from './unpack';

// The models of the arenas as tools/arena wrote them, against the rules they have to agree with. [R4] to [R6], [R8]:
// design/systems/arenas.md, section 7.

const { stepUpHeight, bodyHeight } = tuning.handling;
const files = unpack(byName(import.meta.glob<string>('../../assets/arenas/*.glb', { query: '?inline', import: 'default', eager: true })));
const file = files.get('moon')!;

type Point = [x: number, y: number, z: number];

/** Every corner of a mesh where it is in the arena, in metres. */
function corners({ columns, corners: count, low, size }: ArenaMesh): Point[] {
  const { bytes, stride } = columns.position!;
  const data = new DataView(bytes.buffer);
  return Array.from({ length: count }, (_, i) => [0, 1, 2].map((k) => low[k] + (data.getUint16(i * stride + 2 * k, true) / 65535) * size[k]) as Point);
}

/** Points all over the faces of a mesh, or of those of its faces with such a first corner, no further apart than `gap` metres, each with that corner. */
function* surface(mesh: ArenaMesh, gap: number, wanted = (_corner: number): boolean => true): Generator<{ at: Point; corner: number }> {
  const all = corners(mesh);
  const far = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let t = 0; t < mesh.indices.length; t += 3) {
    if (!wanted(mesh.indices[t])) continue;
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
function sides(arena: Arena, s: Solid): Point[] {
  const around = Array.from({ length: 24 }, (_, i): [x: number, z: number] => {
    if (s.kind === 'pillar') return [s.x + s.radius * Math.sin((i * Math.PI) / 12), s.z + s.radius * Math.cos((i * Math.PI) / 12)];
    const [along, side] = [(i % 6) / 5 - 0.5, Math.floor(i / 6)];
    const [lx, lz] = side < 2 ? [(side - 0.5) * s.width, along * s.length] : [along * s.width, (side - 2.5) * s.length];
    return [s.x + lx * s.cos + lz * s.sin, s.z + lz * s.cos - lx * s.sin];
  });
  return around.flatMap(([x, z]) => [0.6, 1.2, 1.8, 2.4]
    .map((height): Point => [x, below(arena, s, x, z) + height, z])
    .filter((at) => away(s, at) < 1e-6 && Math.hypot(x, z) < arena.radius && (!arena.coast || areaAt(arena.coast, x, z) === LAND)));
}

/** Height of the ground there under a thing. One that stands at the edge of a floor sticks out over it a little. */
const below = (arena: Arena, { x, z }: Solid, px: number, pz: number) => (arena.abyss && !arena.coast ? levelAt(arena, x, z) : levelAt(arena, px, pz));

/** What the ground of a model has to show there: the ground itself, or the floor or bridge a car stands on. The lava is not in it, but the floor of a pit is, and the slope out of it. */
const shown = (arena: Arena, x: number, y: number, z: number) => {
  if (arena.lava) return areaAt(arena.coast!, x, z) === LAND ? levelAt(arena, x, z) : BOTTOM;
  if (arena.coast) return Math.max(terrainAt(arena, x, z).y, ...solidsOn(arena, x, z).filter((s) => s.kind === 'ramp' && s.thing < 0 && covers(s, x, z)).map((s) => topAt(s, toLocal(s, x, z)[1])));
  return arena.abyss ? groundAt(arena, x, z, y + 0.3, 0).y : levelAt(arena, x, z);
};

/** All but the worst part of some distances are shorter than this. */
const most = (distances: number[], part: number) => distances.sort((a, b) => a - b)[Math.ceil(distances.length * part) - 1];

/** They stand on their ends. What is hollow below them is too low for a car, so there it is as solid as a wall. */
const HOLLOW = ['arch', 'sunken-road', 'hoop'];

describe.each([
  {
    arena: moon, data: arenas.moon, name: arenas.moon.name, stamp: ['radius', 'bowls', 'ridges', 'bank', 'shapes', 'things'],
    pictures: ['dust', 'earth', 'ground', 'worn'], meshes: ['earth', 'ground', 'outside', 'plain', 'relics', 'sheer', 'sky', 'things'],
    lined: ['outside', 'relics', 'things'], tread: ['ground', 'outside'], solid: ['things', 'relics'], empty: [0.65, 0.95],
  },
  {
    arena: jupiter, data: arenas.jupiter, name: arenas.jupiter.name, stamp: ['floors', 'bridges', 'shapes', 'things'],
    pictures: ['clouds', 'grime', 'sky', 'stains', 'steel', 'worn'], meshes: ['bolts', 'clouds', 'dome', 'ground', 'outside', 'relics', 'sheer', 'things'],
    lined: ['outside', 'relics', 'things'], tread: ['ground', 'outside'], solid: ['things', 'relics'], empty: [0.65, 0.95],
  },
  {
    arena: mix, data: arenas.mix, name: arenas.mix.name, stamp: ['bowls', 'hills', 'shapes', 'things', 'coast'],
    pictures: ['crust', 'dust', 'grime', 'ground', 'planets', 'sky', 'worn'], meshes: ['dome', 'ground', 'lava', 'planets', 'relics', 'sky', 'stone', 'things'],
    lined: ['relics', 'stone', 'things'], tread: ['ground', 'lava', 'things', 'stone'], solid: ['things', 'relics', 'stone'], empty: [0.8, 1.15], // rocks and lattice masts grow thinner towards their tops
  },
  {
    arena: ice, data: arenas.ice, name: arenas.ice.name, stamp: ['bowls', 'hills', 'shapes', 'things', 'slick', 'coast'],
    pictures: ['dust', 'gloss', 'grime', 'ground', 'planets', 'sky'], meshes: ['dome', 'ground', 'planets', 'sheer', 'sky', 'stone', 'things'],
    lined: ['stone', 'things'], tread: ['ground', 'things'], solid: ['things', 'stone'], empty: [0.65, 0.95],
  },
])('the model of $name', ({ arena, data, stamp, pictures, meshes, lined: inked, tread, solid, empty: gaps }) => {
  const packed = files.get(arena.id)!;
  const model = readArena(packed);

  it('[R4] is built from data/arenas.json as it is now: nobody forgot to run Blender', () => {
    const { coast, ...rest } = Object.fromEntries(Object.entries(data).filter(([name]) => stamp.includes(name))) as Record<string, unknown>;
    // What the lava does to a car, and where bots drive, can be seen on no model.
    const edges = coast && Object.fromEntries(Object.entries(coast).filter(([name]) => ['level', 'lines', 'shore', 'rim', 'pits', 'slopes'].includes(name)));
    expect(model.layout).toEqual(edges ? { ...rest, coast: edges } : rest);
  });

  it('[R4] stays in budget: 60 000 triangles and 3.5 MB', () => {
    const triangles = Object.values(model.meshes).reduce((sum, m) => sum + m.indices.length / 3, 0);
    expect(triangles).toBeLessThan(60_000);
    expect(packed.length).toBeLessThan(3.5 * 1024 * 1024);
    expect(Object.keys(model.pictures).sort()).toEqual(pictures);
  });

  it('[R4] has faces between corners that are there, the ones with ink first', () => {
    expect(Object.keys(model.meshes).sort()).toEqual(meshes);
    for (const { name, indices, corners: count, lined, columns } of Object.values(model.meshes)) {
      expect(indices.length % 3, name).toBe(0);
      expect([...indices].every((i) => i < count), name).toBe(true);
      expect(lined % 3, name).toBe(0);
      expect(lined, name).toBeLessThanOrEqual(indices.length);
      for (const { bytes, stride } of Object.values(columns)) expect(bytes.length, name).toBeGreaterThanOrEqual((count - 1) * stride);
    }
    expect(Object.values(model.meshes).filter((m) => m.lined > 0).map((m) => m.name).sort()).toEqual(inked);
  });

  it('[R5] shows the ground where the cars drive on it, to within 4 cm', () => {
    /** Up to 8 cm away, on all sides: also the thin tip of a corner is found. */
    const near = [0.02, 0.08].flatMap((r) => Array.from({ length: 16 }, (_, k) => [r * Math.sin(k * Math.PI / 8), r * Math.cos(k * Math.PI / 8)]));
    let worst = 0;
    let out = 0;
    for (const { at: [x, y, z] } of surface(model.meshes.ground, 0.6)) {
      if (Math.hypot(x, z) >= arena.radius) continue;
      const ground = shown(arena, x, y, z);
      const off = Math.abs(y - ground);
      // Right on the edge of a pit it may be on the other side.
      if (off > 0.04 && arena.coast && near.some(([dx, dz]) => Math.abs(y - shown(arena, x + dx, y, z + dz)) < 0.04)) continue;
      if (ground > BOTTOM) worst = Math.max(worst, off);
      else if (!near.some(([dx, dz]) => shown(arena, x + dx, y, z + dz) > BOTTOM)) out++;
    }
    expect(worst).toBeLessThan(0.04);
    expect(out).toBe(0);
  });

  it('[R5] shows something to drive on wherever a car can stand', () => {
    // The bar at the end of a bridge has ink around it, so it is not in the mesh of the ground. It is 7 cm high.
    const faces = tread.map((name) => model.meshes[name]).flatMap((mesh) => {
      const all = corners(mesh);
      return Array.from({ length: mesh.indices.length / 3 }, (_, t) => [0, 1, 2].map((k) => all[mesh.indices[3 * t + k]]));
    });
    /** Twice the area of the triangle that a side makes with this point, less than 0 on its other side. */
    const side = (a: Point, b: Point, x: number, z: number) => (b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (x - a[0]);
    const isShown = (x: number, y: number, z: number) => faces.some(([a, b, c]) => {
      const [u, v, w] = [side(b, c, x, z), side(c, a, x, z), side(a, b, x, z)];
      const all = u + v + w;
      return Math.abs(all) > 1e-6 && Math.min(u / all, v / all, w / all) >= 0 && Math.abs((u * a[1] + v * b[1] + w * c[1]) / all - y) < 0.08;
    });
    const r = random(9);
    const bare: string[] = [];
    for (let looked = 0; looked < 400; ) {
      const [x, z] = [2 * r() - 1, 2 * r() - 1].map((v) => v * arena.radius);
      const { y } = groundAt(arena, x, z, levelAt(arena, x, z), stepUpHeight);
      if (y === BOTTOM || overlap(arena, x, z, y, 1, stepUpHeight, bodyHeight) > 0) continue;
      looked++;
      if (!isShown(x, y, z)) bare.push(`${x.toFixed(2)}, ${z.toFixed(2)}`);
    }
    expect(bare).toEqual([]);
  });

  it('[R5] shows every thing where the cars bump into it, and lets them bump into every thing they see', () => {
    // Every bit of each thing that is as high up as a car, one for every 25 cm. A wheel rolls over what is lower, and nobody gets to
    // what lies behind the outer wall: the road goes on there.
    const seen = data.things.map(() => new Map<number, Point>());
    const solidsOf = data.things.map((_, i) => arena.solids.filter((s) => s.thing === i));
    for (const mesh of solid.map((name) => model.meshes[name])) {
      for (const { at, corner } of surface(mesh, 0.35, (corner) => thingOf(mesh, corner) > 0)) {
        const thing = thingOf(mesh, corner) - 1;
        const height = at[1] - below(arena, solidsOf[thing][0], at[0], at[2]);
        if (height > 0.35 && height < 2.6 && Math.hypot(at[0], at[2]) < arena.radius) seen[thing].set(at.reduce((key, v) => key * 512 + Math.round(v * 4) + 256, 0), at);
      }
    }
    // Between the posts of a fence there is only light, and that is drawn with what one can see through. It bears no numbers.
    const light = [...(model.meshes.sheer ? surface(model.meshes.sheer, 0.35) : [])].map(({ at }) => at);
    data.things.forEach(({ look }, i) => look === 'fence' && light.forEach((at, k) => away(solidsOf[i][0], at) < 0.1 && seen[i].set(-k - 1, at)));
    data.things.forEach(({ look }, i) => {
      const solids = solidsOf[i];
      const bits = [...seen[i].values()];
      const sticksOut = bits.map((at) => Math.min(...solids.map((s) => away(s, at))));
      const empty = solids.flatMap((s) => sides(arena, s).filter((at) => solids.every((o) => o === s || away(o, at) > 0.01)))
        .map((at) => Math.min(...bits.map((p) => Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]))));
      expect(most(sticksOut, 0.95), `${look} ${i}`).toBeLessThan(0.35);
      expect(most(sticksOut, 1), `${look} ${i}`).toBeLessThan(0.8); // the cable of the fridge
      if (HOLLOW.includes(look) || !empty.length) return; // the smallest boulders are lower than all of these places
      expect(most(empty, 0.9), `${look} ${i}`).toBeLessThan(gaps[0]);
      expect(most(empty, 1), `${look} ${i}`).toBeLessThan(gaps[1]); // between the hoses of the washing machine
    });
  });

  it('[R8] has solids around nearly all of what stops the camera, as high as the camera flies', () => {
    // No car gets up there, but the camera does, and it knows the solids only: it sat inside of two machines that lean over theirs.
    const solidsOf = data.things.map((_, i) => arena.solids.filter((s) => s.thing === i));
    const stops = solidsOf.map((solids) => solids.some((s) => s.blocksCamera));
    const sticksOut = data.things.map((): number[] => []);
    for (const mesh of solid.map((name) => model.meshes[name])) {
      for (const { at, corner } of surface(mesh, 0.5, (corner) => stops[thingOf(mesh, corner) - 1])) {
        const thing = thingOf(mesh, corner) - 1;
        const height = at[1] - below(arena, solidsOf[thing][0], at[0], at[2]);
        if (height > 2.6 && height < 9 && Math.hypot(at[0], at[2]) < arena.radius) sticksOut[thing].push(Math.min(...solidsOf[thing].map((s) => away(s, at))));
      }
    }
    expect(sticksOut.some((bits) => bits.length > 0)).toBe(stops.includes(true));
    data.things.forEach(({ look }, i) => sticksOut[i].length && expect(most(sticksOut[i], 0.9), `${look} ${i}`).toBeLessThan(0.5)); // the camera stays so far from a solid; what is left are the tips of crystals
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
