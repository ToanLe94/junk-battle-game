import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Logger } from '@babylonjs/core/Misc/logger';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Scene } from '@babylonjs/core/scene';
import { describe, expect, it } from 'vitest';
import { KINDS } from '../../src/game/tuning';
import { buildPoo, crownData, glintData, hoopData, jetData, splatData, swirlData, wispData } from '../../src/render/effectShapes';
import { createMaterials } from '../../src/render/materials';
import { MeshKit } from '../../src/render/meshKit';
import { POO, rgb } from '../../src/render/palette';
import { createShapes } from '../../src/render/shapes';
import { Swarm } from '../../src/render/swarm';
import { random } from './helpers';
import { topOf } from './paper';

// [E8] in design/systems/effects.md, section 9: the shapes effects are drawn with are sound, as big as they say, show
// their outside, and stay small enough to be drawn by the hundred.

Logger.LogLevels = Logger.WarningLogLevel | Logger.ErrorLogLevel; // not the greeting of the engine

const SHAPES: Record<string, VertexData> = {
  poo: buildPoo(new MeshKit(0.045, true)).data(),
  splat: splatData(),
  crown: crownData(),
  jet: jetData(),
  swirl: swirlData(),
  hoop: hoopData(0.9),
  dashes: hoopData(0.86, 10),
  glint: glintData(),
  wisp: wispData(),
};

const corners = (data: VertexData) => data.positions!.length / 3;
const at = (list: ArrayLike<number>, i: number): [number, number, number] => [list[3 * i], list[3 * i + 1], list[3 * i + 2]];
/** The lowest and highest corner. */
function box(data: VertexData): { min: number[]; max: number[] } {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < corners(data); i++) {
    at(data.positions!, i).forEach((v, k) => {
      min[k] = Math.min(min[k], v);
      max[k] = Math.max(max[k], v);
    });
  }
  return { min, max };
}

describe('the shapes of effects', () => {
  it.each(Object.entries(SHAPES))('[E8] %s is sound: whole numbers of triangles, every corner there, every normal one long', (_, data) => {
    const count = corners(data);
    expect(data.normals).toHaveLength(count * 3);
    expect(data.colors).toHaveLength(count * 4);
    expect(data.indices!.length % 3).toBe(0);
    for (const list of [data.positions!, data.normals!, data.colors!]) for (const v of list) expect(Number.isFinite(v)).toBe(true);
    for (const i of data.indices!) {
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(count);
    }
    for (let i = 0; i < count; i++) expect(Math.hypot(...at(data.normals!, i))).toBeCloseTo(1, 3);
  });

  it('[E8] are as big as they say, and stand where they say', () => {
    const size = (name: string) => {
      const { min, max } = box(SHAPES[name]);
      return { min, max, wide: max[0] - min[0], high: max[1] - min[1], deep: max[2] - min[2] };
    };
    // The heap: 1 m wide and 1.2 m high plus its line, the middle at 0.
    const poo = size('poo');
    expect(poo.wide).toBeCloseTo(1.09, 2);
    expect(poo.deep).toBeCloseTo(1.09, 1);
    expect(poo.high).toBeGreaterThan(1.2);
    expect(poo.high).toBeLessThan(1.3);
    expect(poo.min[1]).toBeCloseTo(-0.58, 1);
    // What lies on the ground lies on it, and is nearly flat.
    for (const [name, reach, thick] of [['splat', 1.46, 0.105], ['swirl', 1.07, 0.05], ['hoop', 1, 0], ['dashes', 1, 0]] as const) {
      const flat = size(name);
      expect(flat.min[1], name).toBeGreaterThanOrEqual(0);
      expect(flat.max[1], name).toBeLessThanOrEqual(thick + 1e-9);
      expect(Math.max(flat.max[0], flat.max[2], -flat.min[0], -flat.min[2]), name).toBeCloseTo(reach, 1);
    }
    // What stands up starts at the ground, or a little below it so no gap shows, and is 1 m high, near enough.
    for (const [name, high, wide] of [['crown', 1, 2.9], ['jet', 1.14, 2.4], ['wisp', 1, 0.42]] as const) {
      const tall = size(name);
      expect(tall.min[1], name).toBeLessThanOrEqual(0);
      expect(tall.min[1], name).toBeGreaterThan(-0.06);
      expect(tall.max[1], name).toBeCloseTo(high, 2);
      expect(tall.wide, name).toBeCloseTo(wide, 0);
    }
    expect(size('glint').high).toBeCloseTo(1, 9);
  });

  it.each(['splat', 'crown', 'jet', 'swirl', 'glint'])('[E8] %s shows its outside: no triangle is turned away from the way its corners face', (name) => {
    const data = SHAPES[name];
    let checked = 0;
    for (let i = 0; i < data.indices!.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => data.indices![i + k]);
      const [pa, pb, pc] = [a, b, c].map((corner) => at(data.positions!, corner));
      const u = pb.map((v, k) => v - pa[k]);
      const v = pc.map((w, k) => w - pa[k]);
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const area = Math.hypot(...cross) / 2;
      if (area < 1e-7) continue;
      const faces = [a, b, c].map((corner) => at(data.normals!, corner)).reduce<number[]>((sum, n) => sum.map((s, k) => s + n[k]), [0, 0, 0]);
      // Babylon shows the side from which the corners run clockwise: seen from there, this points away.
      expect((cross[0] * faces[0] + cross[1] * faces[1] + cross[2] * faces[2]) / area, `${name}, triangle ${i / 3}`).toBeLessThan(0);
      checked++;
    }
    expect(checked).toBeGreaterThan(20);
  });

  it('[E8] the dark lines are marked for the toon material, and the heap has its face in front', () => {
    const { poo, splat } = SHAPES;
    const line = rgb(POO.line);
    const eye = rgb(POO.eye);
    let lines = 0;
    let eyes = 0;
    for (let i = 0; i < corners(poo); i++) {
      const [r, g, b, lit] = [0, 1, 2, 3].map((k) => poo.colors![4 * i + k]);
      const dark = r === line[0] && g === line[1] && b === line[2];
      expect(lit).toBe(dark ? 0 : 1);
      if (dark) lines++;
      if (r !== eye[0] || g !== eye[1] || b !== eye[2]) continue;
      eyes++;
      expect(poo.positions![3 * i + 2]).toBeGreaterThan(0.28); // on the side it looks to
    }
    expect(lines).toBeGreaterThan(300);
    expect(eyes).toBeGreaterThan(20);

    let marked = 0;
    for (let i = 0; i < corners(splat); i++) {
      if (splat.colors![4 * i + 3] === 1) continue;
      marked++;
      expect(splat.positions![3 * i + 1]).toBeLessThan(0.005); // the line lies under the blot
    }
    expect(marked).toBeGreaterThan(60);
  });
});

describe('the shapes as the game has them', () => {
  const scene = new Scene(new NullEngine());
  const shapes = createShapes(scene, createMaterials(scene));
  const triangles = (name: string) => (scene.getMeshByName(name) as Mesh).getTotalIndices() / 3;

  it('[E8] are small enough to be drawn by the hundred', () => {
    const most: Record<string, number> = {
      ball: 180, drop: 80, scrap: 24, star: 60, glint: 24, wall: 80, hoop: 96, dashes: 80, bolt: 48, poo: 1600, splat: 420, wisp: 56,
      crown: 900, jet: 200, swirl: 420, plunger: 620, shell: 1300, ice: 12,
    };
    const names = Object.keys(shapes).filter((name) => !['things', 'pickups', 'show', 'preload'].includes(name));
    expect(names.sort()).toEqual(Object.keys(most).sort());
    for (const name of names) expect(triangles(name === 'wall' ? 'lightWall' : name), name).toBeLessThanOrEqual(most[name]);
    // Two cars with Nộ Chùm, six heaps in the air and six on the roof each; every blot, and as many drops and puffs as there
    // may be; ten cars that run on water. Half of what a frame may hold: the arena and the cars need the other half.
    const busy = 24 * triangles('poo') + 56 * triangles('splat') + 400 * triangles('drop') + 200 * triangles('ball') +
      12 * triangles('crown') + 20 * triangles('jet') + 8 * triangles('swirl');
    expect(busy).toBeLessThan(150_000);
    // What is thrown and what is picked up: a few at a time.
    expect(shapes.pickups).toHaveLength(KINDS.length);
    shapes.pickups.forEach((_, i) => expect(triangles(`pickup${i}`), `item ${i}`).toBeLessThanOrEqual(3000));
    for (const id of Object.keys(shapes.things)) expect(triangles(`thing-${id}`), id).toBeLessThanOrEqual(2500);
  });

  it('[E8] every solid one is made of the toon material, and what glows or is see-through is not', () => {
    const material = (name: string) => scene.getMeshByName(name)!.material!.name;
    for (const name of ['scrap', 'poo', 'splat', 'plunger', 'thing-toilet', 'thing-pan', 'pickup0']) expect(material(name), name).toBe('toon');
    for (const name of ['ball', 'drop', 'crown', 'jet']) expect(material(name), name).toBe('toonRound');
    expect(material('shell')).toBe('bubble');
    for (const name of ['star', 'glint', 'bolt', 'swirl']) expect(material(name), name).toBe('light');
    for (const name of ['lightWall', 'hoop', 'dashes', 'wisp', 'ice']) expect(material(name), name).toBe('haze');
  });

  it('[E8] a copy can be rolled around its own upright without changing which way it faces or how big it is', () => {
    const mesh = new Mesh('probe', scene);
    SHAPES.splat.applyToMesh(mesh);
    const swarm = new Swarm(mesh, 4);
    const matrices = (swarm as unknown as { matrices: Float32Array }).matrices;
    const r = random(3);
    for (let i = 0; i < 50; i++) {
      const [yaw, pitch, roll] = [r() * 7, r() * 4 - 2, r() * 7];
      swarm.add(1, 2, 3, 0.5, 2, 3, [1, 1, 1], 1, yaw, pitch, roll);
      const [right, up, ahead] = [0, 4, 8].map((k) => [matrices[k], matrices[k + 1], matrices[k + 2]]);
      expect(Math.hypot(...right)).toBeCloseTo(0.5, 5);
      expect(Math.hypot(...up)).toBeCloseTo(2, 5);
      expect(Math.hypot(...ahead)).toBeCloseTo(3, 5);
      const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      expect(dot(right, up)).toBeCloseTo(0, 5);
      expect(dot(right, ahead)).toBeCloseTo(0, 5);
      expect(dot(up, ahead)).toBeCloseTo(0, 5);
      topOf({ yaw, pitch }).forEach((v, k) => expect(up[k] / 2).toBeCloseTo(v, 5));
      expect([matrices[12], matrices[13], matrices[14]]).toEqual([1, 2, 3]);
      swarm.show();
    }
    // Without a roll it is turned exactly as before there was one.
    swarm.add(0, 0, 0, 1, 1, 1, [1, 1, 1], 1, 0.7, 0.3);
    expect(matrices[0]).toBeCloseTo(Math.cos(0.7), 6);
    expect(matrices[1]).toBe(0);
    expect(matrices[2]).toBeCloseTo(-Math.sin(0.7), 6);
  });
});
