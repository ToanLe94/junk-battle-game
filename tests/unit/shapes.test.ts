import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Logger } from '@babylonjs/core/Misc/logger';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Scene } from '@babylonjs/core/scene';
import { describe, expect, it } from 'vitest';
import { GEAR, HAZARDS, KINDS, POWERS } from '../../src/game/tuning';
import { SEATS } from '../../src/net/lobby';
import { AURA_GAPS, AURA_OF, OUTWARDS, auraData } from '../../src/render/aura';
import { AURA_KINDS } from '../../src/render/auraKinds';
import { CYCLONE } from '../../src/render/cyclone';
import { buildPoo, glintData, hoopData, jetData, splatData, swirlData, wispData } from '../../src/render/effectShapes';
import {
  appleData, bananaData, butterData, chickenData, eggData, fishData, popcornData, riceData, strawberryData,
} from '../../src/render/foodShapes';
import { CRESCENT, boardData, crescentData, slabData, springData, toastData } from '../../src/render/kitShapes';
import { createMaterials } from '../../src/render/materials';
import { MeshKit } from '../../src/render/meshKit';
import { ORB } from '../../src/render/orb';
import { POO, rgb } from '../../src/render/palette';
import { CUFFED, fetterData, thunderData } from '../../src/render/powerShapes';
import { createShapes } from '../../src/render/shapes';
import { arcData, cubeData, flakeData, flameData, gustData, soapData, spikeData, whirlData } from '../../src/render/skillShapes';
import { FAR, Swarm } from '../../src/render/swarm';
import { bladeData, buildDoor, buildRoller, bundleData, cutleryData, dishData, knifeData, potData, shirtData, skilletData } from '../../src/render/wareShapes';
import { flat as field, random } from './helpers';
import { topOf } from './paper';

// [E8] in design/systems/effects.md, section 9: the shapes effects are drawn with are sound, as big as they say, show
// their outside, and stay small enough to be drawn by the hundred.

Logger.LogLevels = Logger.WarningLogLevel | Logger.ErrorLogLevel; // not the greeting of the engine

/** What gets thrown: food, and what else there is in a kitchen. */
const FOOD: Record<string, VertexData> = {
  egg: eggData(), fish: fishData(), chicken: chickenData(), popcorn: popcornData(), banana: bananaData(),
  strawberry: strawberryData(), apple: appleData(), rice: riceData(), butter: butterData(),
};
const WARE: Record<string, VertexData> = {
  skillet: skilletData(), dish: dishData(), pot: potData(), cutlery: cutleryData(), knife: knifeData(), blade: bladeData(),
  knifeFar: knifeData(true), bundle: bundleData(), shirt: shirtData(), door: buildDoor(new MeshKit(0.035, true)).data(), roller: buildRoller(new MeshKit(0.03, true)).data(),
};
const SHAPES: Record<string, VertexData> = {
  poo: buildPoo(new MeshKit(0.045, true)).data(),
  splat: splatData(),
  splatFar: splatData(true),
  jet: jetData(),
  swirl: swirlData(),
  hoop: hoopData(0.9),
  dashes: hoopData(0.86, 10),
  glint: glintData(),
  wisp: wispData(),
  auraSpark: auraData(AURA_KINDS.spark.cut),
  auraWind: auraData(AURA_KINDS.wind.cut),
  cube: cubeData(),
  spike: spikeData(),
  flame: flameData(),
  flake: flakeData(),
  arc: arcData(),
  whirl: whirlData(),
  gale: gustData(5, 0.35),
  gush: gustData(9, 0.06),
  soap: soapData(),
  toast: toastData(),
  slab: slabData(),
  board: boardData(),
  crescent: crescentData(),
  spring: springData(),
  thunder: thunderData(),
  fetter: fetterData(),
  fetterFar: fetterData(true),
  ...FOOD,
  ...WARE,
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
    for (const [name, high, wide] of [['jet', 1.14, 2.4], ['wisp', 1, 0.42]] as const) {
      const tall = size(name);
      expect(tall.min[1], name).toBeLessThanOrEqual(0);
      expect(tall.min[1], name).toBeGreaterThan(-0.06);
      expect(tall.max[1], name).toBeCloseTo(high, 2);
      expect(tall.wide, name).toBeCloseTo(wide, 0);
    }
    expect(size('glint').high).toBeCloseTo(1, 9);
    // Fire and ice stand on the ground.
    for (const [name, high, wide] of [['flame', 1, 0.7], ['spike', 1.035, 0.54]] as const) {
      const tall = size(name);
      expect(tall.min[1], name).toBeLessThanOrEqual(0);
      expect(tall.min[1], name).toBeGreaterThan(-0.11);
      expect(tall.max[1], name).toBeCloseTo(high, 2);
      expect(tall.wide, name).toBeCloseTo(wide, 1);
    }
    const cube = size('cube'); // with its line
    for (const side of [cube.wide, cube.high, cube.deep]) expect(side).toBeCloseTo(1.09, 2);
    expect(size('soap').deep).toBeCloseTo(1.1, 1);
    const whirl = size('whirl');
    expect(whirl.wide).toBeCloseTo(2, 2);
    expect(whirl.min[1]).toBeGreaterThan(0);
    expect(whirl.max[1]).toBeLessThan(1);
    // Upright with the middle at 0, their line included:
    for (const [name, wide, high, deep] of [['toast', 1.06, 1.06, 0.28], ['board', 0.85, 1.05, 0.18], ['shirt', 1.25, 1.05, 0.17]] as const) {
      const thing = size(name);
      expect([thing.wide, thing.high, thing.deep].map((v) => Math.round(v * 100) / 100), name).toEqual([wide, high, deep]);
      for (const k of [0, 1, 2]) expect(thing.min[k] + thing.max[k], name).toBeCloseTo(0, 2);
    }
    // The same, but for the pat of butter on its front.
    const slab = size('slab');
    expect([slab.wide, slab.high, slab.min[2]].map((v) => Math.round(v * 100) / 100)).toEqual([1.05, 1.04, -0.13]);
    expect(slab.max[2]).toBeCloseTo(0.2, 2);
    // Standing on the ground, not in it: only its line goes below.
    const spring = size('spring');
    expect(spring.min[1]).toBeLessThanOrEqual(0);
    expect(spring.min[1]).toBeGreaterThan(-0.1);
    expect(spring.max[1]).toBeCloseTo(1.02, 1);
    expect(spring.wide).toBeCloseTo(1, 2);
    // An arc of a blade is a third of a circle, 1 m from its middle, thickest at +z.
    const crescent = size('crescent');
    expect(crescent.max[2]).toBeCloseTo(1, 9);
    expect(crescent.max[0]).toBeCloseTo(Math.sin(CRESCENT / 2), 9);
    expect(CRESCENT).toBeCloseTo((2 * Math.PI) / 3, 12);
    expect([crescent.min[1], crescent.max[1]]).toEqual([0, 0]);
    // Lightning runs from 0 to 1 along +z. A snowflake lies flat, 1 m from tip to tip.
    const arc = size('arc');
    expect([arc.min[2], arc.max[2]]).toEqual([0, 1]);
    expect(Math.max(arc.wide, arc.high)).toBeLessThan(0.4);
    const flake = size('flake');
    expect([flake.min[1], flake.max[1]]).toEqual([0, 0]);
    expect(flake.deep).toBeCloseTo(1, 9);
    // The kind from the sky comes down on 0 from 1 m up. A cuff goes around a wheel and stands on the ground with its ball, to +z.
    const thunder = size('thunder');
    expect([thunder.min[1], thunder.max[1]]).toEqual([0, 1]);
    expect(Math.max(thunder.wide, thunder.deep)).toBeLessThan(1.05);
    const fetter = size('fetter');
    expect(fetter.min[1]).toBeGreaterThan(-0.15); // it goes around the foot of the wheel as well
    expect(fetter.max[1]).toBeGreaterThan(2 * CUFFED);
    expect(fetter.max[2]).toBeCloseTo(1.42, 1);
    expect(fetter.min[2]).toBeGreaterThan(-0.05); // nothing of it reaches in under the car
  });

  it.each(Object.keys({ ...FOOD, ...WARE }))('[E8] %s is about 1 m big with its middle at 0, so a copy is as big as its size says', (name) => {
    const { min, max } = box(SHAPES[name]);
    if (name === 'skillet') min[2] = -0.5; // without its handle
    const sides = min.map((v, k) => max[k] - v);
    expect(Math.max(...sides)).toBeGreaterThan(0.9);
    expect(Math.max(...sides)).toBeLessThan(1.26);
    for (const k of [0, 1, 2]) expect(Math.abs(min[k] + max[k]) / 2, `axis ${k}`).toBeLessThan(0.11);
  });

  it('[E8] what has a front flies with it ahead: the head of a fish, the point of a knife, the handle of a pan behind', () => {
    /** How wide and high it is around here, along z. */
    const slice = (name: string, from: number, to: number) => {
      const { positions } = SHAPES[name];
      let [wide, high] = [0, 0];
      for (let i = 0; i < corners(SHAPES[name]); i++) {
        const [x, y, z] = at(positions!, i);
        if (z < from || z > to) continue;
        [wide, high] = [Math.max(wide, Math.abs(x)), Math.max(high, Math.abs(y))];
      }
      return { wide, high };
    };
    expect(slice('fish', -0.36, -0.28).high).toBeLessThan(slice('fish', 0.2, 0.4).high); // thin before its tail
    expect(slice('fish', 0.45, 0.6).high).toBeLessThan(0.15);
    expect(slice('knife', 0.46, 0.6).wide).toBeLessThan(0.1); // its point
    expect(slice('knife', -0.5, -0.3).high).toBeGreaterThan(1.5 * slice('knife', 0, 0.3).high); // its handle is round, its blade flat
    expect(slice('skillet', -1.2, -0.7).wide).toBeLessThan(0.15);
    expect(slice('skillet', 0.4, 0.6).wide).toBeGreaterThan(0.2);
    expect(slice('chicken', -0.6, -0.4).wide).toBeGreaterThan(0.2); // two legs stick out behind it
    // What lies flat is flat: a blade is thinner than it is deep, and longest from side to side.
    const { min, max } = box(SHAPES.blade);
    const [wide, high, deep] = min.map((v, k) => max[k] - v);
    expect(high).toBeLessThan(deep / 2);
    expect(deep).toBeLessThan(wide / 3);
  });

  it.each(['gale', 'gush'])('[E8] %s fills a cone from its tip to its end and never sticks out of it, and begins as nothing', (name) => {
    const { positions, colors } = SHAPES[name];
    let widest = 0;
    const [first, last] = [[] as number[], [] as number[]];
    for (let i = 0; i < corners(SHAPES[name]); i++) {
      const [x, y, z] = at(positions!, i);
      const r = Math.hypot(x, z);
      expect(r).toBeLessThanOrEqual(y + 1e-9);
      expect(y).toBeGreaterThan(0.3);
      expect(y).toBeLessThanOrEqual(1);
      widest = Math.max(widest, r);
      if (y < 0.4) first.push(colors![4 * i + 3]);
      if (y > 0.97) last.push(colors![4 * i + 3]);
    }
    expect(widest).toBeCloseTo(1, 9);
    expect(first.length).toBeGreaterThan(4);
    for (const solid of first) expect(solid).toBeLessThan(0.05);
    expect(last.length).toBeGreaterThan(4);
    for (const solid of last) expect(solid).toBeGreaterThan(0.6);
  });

  it('[E8] lightning is never seen edge-on: it is two ribbons across each other, white-hot inside', () => {
    const { positions, colors } = SHAPES.arc;
    const all = Array.from({ length: corners(SHAPES.arc) }, (_, i) => ({ at: at(positions!, i), red: colors![4 * i] }));
    const [level, upright] = [all.filter((c) => c.at[1] === 0), all.filter((c) => c.at[0] === 0)];
    for (const ribbon of [level, upright]) {
      expect(ribbon.length).toBe(all.length / 2);
      expect(new Set(ribbon.map((c) => c.red))).toEqual(new Set([1, 4]));
    }
  });

  it('[E8] a flame is white-hot in the middle from any side: only its heart shows its outside, the rest its far side', () => {
    const { flame } = SHAPES;
    let heart = 0;
    let rest = 0;
    for (let i = 0; i < flame.indices!.length; i += 3) {
      const three = [0, 1, 2].map((k) => flame.indices![i + k]);
      const [a, b, c] = three.map((corner) => at(flame.positions!, corner));
      const u = b.map((v, k) => v - a[k]);
      const v = c.map((w, k) => w - a[k]);
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const y = (a[1] + b[1] + c[1]) / 3;
      if (y === 0) continue; // its floor
      // The middle of the fire sways to the side as it goes up.
      const away = [(a[0] + b[0] + c[0]) / 3 - 0.15 * Math.sin(4 * y) * y, (a[2] + b[2] + c[2]) / 3 - 0.1 * Math.sin(3 * y + 1) * y];
      const outwards = -(cross[0] * away[0] + cross[2] * away[1]);
      if (flame.colors![4 * three[0]] === 4) {
        expect(outwards, `heart ${i / 3}`).toBeGreaterThan(0);
        heart++;
      } else {
        expect(outwards, `rim ${i / 3}`).toBeLessThan(0);
        rest++;
      }
    }
    expect([heart, rest]).toEqual([54, 108]);
  });

  const MADE_OF_PARTS = ['door', 'roller']; // their line is a part of its own, inside out
  it.each([
    'splat', 'jet', 'swirl', 'glint', 'cube', 'spike', 'flake', 'soap', 'toast', 'slab', 'board', 'spring', 'crescent',
    ...Object.keys({ ...FOOD, ...WARE }).filter((name) => !MADE_OF_PARTS.includes(name)),
  ])('[E8] %s shows its outside: no triangle is turned away from the way its corners face', (name) => {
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
    expect(checked).toBeGreaterThan(17);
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
  const eye = { x: 0, y: 0, z: 0 };
  const shapes = createShapes(scene, createMaterials(scene), field, eye);
  const triangles = (name: string) => (scene.getMeshByName(name) as Mesh).getTotalIndices() / 3;

  it('[E8] are small enough to be drawn by the hundred', () => {
    const most: Record<string, number> = {
      ball: 180, drop: 80, scrap: 24, star: 60, glint: 24, wall: 80, hoop: 96, dashes: 80, rim: 320, bolt: 48, poo: 1600, splat: 420, wisp: 56,
      tornado: 1250, splash: 720, orb: 1280, cyclone: 1060, jet: 200, swirl: 420, plunger: 680, shell: 1300, ice: 12, auraSpark: 540, auraWind: 380,
      cube: 120, spike: 40, flame: 180, flake: 40, arc: 90, whirl: 330, gale: 400, gush: 700, soap: 900, suds: 80,
      toast: 220, slab: 290, board: 170, crescent: 120, spring: 770,
      egg: 500, fish: 1200, chicken: 1500, popcorn: 900, banana: 220, strawberry: 700, apple: 640, rice: 1350, butter: 190,
      skillet: 1000, dish: 400, pot: 1000, cutlery: 270, knife: 450, blade: 110, bundle: 1050, shirt: 120, door: 270, roller: 1600,
      gummy: 900, rope: 900, bow: 700, chain: 1920, lock: 760, thunder: 420, fetter: 1100,
      gas: 1400, plate: 400, ray: 60, plating: 700,
    };
    const names = Object.keys(shapes).filter((name) => !['things', 'pickups', 'puddles', 'show', 'preload'].includes(name));
    expect(names.sort()).toEqual(Object.keys(most).sort());
    for (const name of names) expect(triangles(name === 'wall' ? 'lightWall' : name), name).toBeLessThanOrEqual(most[name]);
    // Two Bồn Cầu with Nộ Cấp 2, six heaps in the air and six on the roof each; every blot, and as many drops and puffs as there
    // may be; ten cars that run on water. Half of what a frame may hold: the arena and the cars need the other half. What ten cars
    // of each other kind draw is counted in manyCars.test.ts.
    const busy = 24 * triangles('poo') + 56 * triangles('splat') + 400 * triangles('drop') + 200 * triangles('ball') +
      12 * triangles('splash') + 2 * triangles('tornado') + 20 * triangles('jet') + 8 * triangles('swirl');
    expect(busy).toBeLessThan(150_000);
    // Giant things, one on a roof and one in the air for each car, and what is picked up: a few at a time.
    expect(shapes.pickups).toHaveLength(KINDS.length + HAZARDS.length + POWERS.length + GEAR.length + 1);
    shapes.pickups.forEach((_, i) => expect(triangles(`pickup${i}`), `item ${i}`).toBeLessThanOrEqual(3000));
    for (const id of Object.keys(shapes.things)) expect(triangles(`thing-${id}`), id).toBeLessThanOrEqual(4200);
  });

  it('[E8] what there is most of has a lighter mesh of the same shape, for copies that are far from the camera', () => {
    const mesh = (name: string) => scene.getMeshByName(name) as Mesh;
    const common = scene.meshes.filter(({ name }) => scene.getMeshByName(`${name}Far`)).map(({ name }) => name);
    expect(common.sort()).toEqual(['ball', 'drop', 'fetter', 'knife', 'splat']);
    for (const name of common) {
      const [near, far] = [mesh(name), mesh(`${name}Far`)];
      expect(triangles(`${name}Far`), name).toBeLessThan(0.5 * triangles(name));
      expect(far.material, name).toBe(near.material);
      // As big, in the same place, and in the same colours.
      const [a, b] = [near, far].map((m) => m.getRawBoundingInfo().boundingBox);
      for (const axis of ['x', 'y', 'z'] as const) for (const end of ['minimum', 'maximum'] as const) expect(Math.abs(a[end][axis] - b[end][axis]), `${name} ${axis}`).toBeLessThan(0.08);
    }

    // Every finger of a blot is still there, and as long, with the bays between them.
    const outline = (data: VertexData, turn: number) => Math.max(...Array.from({ length: corners(data) }, (_, i) => at(data.positions!, i)).map(([x, , z]) => {
      const off = Math.abs(((Math.atan2(x, z) / (2 * Math.PI) - turn + 2.5) % 1) - 0.5);
      return off < 0.03 && Math.hypot(x, z) < 1.14 ? Math.hypot(x, z) : 0;
    }));
    for (const turn of [0.02, 0.09, 0.16, 0.225, 0.29, 0.37, 0.45, 0.525, 0.6, 0.67, 0.74, 0.81, 0.88, 0.95]) {
      expect(Math.abs(outline(SHAPES.splatFar, turn) - outline(SHAPES.splat, turn)), `${turn}`).toBeLessThan(0.09);
    }

    const of = (name: string) => [mesh(name), mesh(`${name}Far`)].map((m) => (m.isVisible ? m.thinInstanceCount : 0));
    const matrices = (m: Mesh) => [...(m as unknown as { _thinInstanceDataStorage: { matrixData: Float32Array } })._thinInstanceDataStorage.matrixData.slice(0, 16)].map((v) => +v.toFixed(4));
    Object.assign(eye, { x: 100, y: 5, z: 100 });
    for (const name of common) {
      const swarm = shapes[name as 'ball'];
      const add = (z: number) => swarm.add(100, 5, z, 1, 2, 3, [1, 0.5, 0.25], 1, 0.4, 0.3, 0.2);
      add(100 - FAR + 1);
      add(100 + FAR - 1);
      add(100 + FAR + 1);
      shapes.show();
      expect(of(name), name).toEqual([2, 1]);
      // The same copy but for its place.
      expect(matrices(mesh(`${name}Far`)).slice(0, 12)).toEqual(matrices(mesh(name)).slice(0, 12));
      shapes.show();
      expect(of(name), name).toEqual([0, 0]);
    }
    // Whatever comes from afar first must not wait for its shader either.
    shapes.preload();
    shapes.show();
    for (const name of common) for (const count of of(name)) expect(count, name).toBeGreaterThan(0);
    shapes.show();
  });

  it('[E8] every solid one is made of the toon material, and what glows or is see-through is not', () => {
    const material = (name: string) => scene.getMeshByName(name)!.material!.name;
    const solid = ['scrap', 'poo', 'splat', 'plunger', 'cube', 'spike', 'soap', 'toast', 'slab', 'board', 'spring', 'gummy', 'rope', 'bow', 'chain', 'lock', 'fetter', ...Object.keys({ ...FOOD, ...WARE })];
    for (const name of [...solid, ...Object.keys(shapes.things).map((id) => `thing-${id}`), 'pickup0', 'pickup5']) expect(material(name), name).toBe('toon');
    for (const name of ['ball', 'drop', 'jet']) expect(material(name), name).toBe('toonRound');
    for (const name of ['shell', 'suds']) expect(material(name), name).toBe('bubble');
    expect(['auraSpark', 'auraWind', 'tornado', 'splash'].map(material)).toEqual(['aura-spark', 'aura-wind', 'liquid-tornado', 'liquid-splash']);
    for (const name of ['star', 'glint', 'bolt', 'swirl', 'flame']) expect(material(name), name).toBe('light');
    for (const name of ['lightWall', 'hoop', 'dashes', 'rim', 'wisp', 'ice', 'flake', 'arc', 'whirl', 'gale', 'gush', 'crescent', 'thunder']) expect(material(name), name).toBe('haze');
    for (const name of ['puddles', 'scorches']) expect(material(name), name).toBe('puddles');
  });

  it('[E37] the ball of water and the tornado around a car are each painted as what they are', () => {
    for (const [name, { paint, place }] of [['orb', ORB], ['cyclone', CYCLONE]] as const) {
      expect(scene.getMeshByName(name)!.material!.name).toBe(`liquid-${name}`);
      expect(ShaderStore.ShadersStore[`junkLiquid_${name}FragmentShader`]).toContain(paint.trim());
      expect(ShaderStore.ShadersStore[`junkLiquid_${name}VertexShader`]).toContain(place.trim());
    }
  });

  it('[E34] the auras burn on with the time of the game, and there are enough of them for every skill of every car in a full match', () => {
    expect(shapes.auraSpark.limit).toBeGreaterThanOrEqual(2 * SEATS); // for the attack and for the trap
    expect(shapes.auraWind.limit).toBeGreaterThanOrEqual(2 * SEATS); // for the shield and for the move
    for (const name of ['auraSpark', 'auraWind']) {
      const material = scene.getMeshByName(name)!.material!;
      for (const time of [0, 2.5]) {
        shapes.show(time);
        expect(material.serialize().floats.uTime).toBe(time);
      }
      // The noise goes on over its edge. If it did not, there would be flames at one side of the car only.
      const [noise, ...others] = material.getActiveTextures();
      expect(others).toEqual([]);
      expect([noise.wrapU, noise.wrapV]).toEqual([Texture.WRAP_ADDRESSMODE, Texture.WRAP_ADDRESSMODE]);
    }
  });

  it('[E34] the auras are always drawn from the car outwards, after the fence and before every other effect', () => {
    const order = (name: string) => scene.getMeshByName(name)!.alphaIndex;
    const outwards = OUTWARDS.map((slot) => AURA_OF[slot]); // each outside the one before it
    const inwards = outwards.map(order);
    for (let i = 1; i < outwards.length; i++) {
      expect(AURA_GAPS[OUTWARDS[i]]).toBeGreaterThan(AURA_GAPS[OUTWARDS[i - 1]]);
      if (outwards[i] === outwards[i - 1]) continue; // copies of one shape are drawn as they were added
      expect(inwards[i], outwards[i]).toBeGreaterThan(inwards[i - 1]);
      expect(outwards.slice(0, i), outwards[i]).not.toContain(outwards[i]); // or it would have to be drawn both before and after another
    }
    const others = scene.meshes.filter(({ material }) => ['haze', 'bubble'].includes(material?.name ?? ''));
    expect(others.length).toBeGreaterThan(5);
    for (const { name, alphaIndex } of others) expect(alphaIndex, name).toBeGreaterThan(Math.max(...inwards));
    expect(Math.min(...inwards)).toBeGreaterThan(1); // the fence
  });

  it('[E35] liquid that is thrown up is solid with soft edges: it is drawn over the puddles and before all else that is see-through, hides what is behind it, and has an inside', () => {
    const [aura] = scene.getMeshByName('auraWind')!.material!.getActiveTextures();
    const LIQUIDS = ['tornado', 'splash', 'orb', 'cyclone'];
    const others = scene.meshes.filter(({ name, material }) => material && !LIQUIDS.includes(name) && material.needAlphaBlending());
    const puddles = others.filter(({ material }) => material!.name === 'puddles');
    expect([puddles.length > 0, others.length > puddles.length + 5]).toEqual([true, true]);
    for (const name of LIQUIDS) {
      const mesh = scene.getMeshByName(name)!;
      const material = mesh.material!;
      expect(material.needAlphaBlending(), name).toBe(true);
      expect([material.forceDepthWrite, material.disableDepthWrite, material.backFaceCulling], name).toEqual([true, false, false]);
      for (const other of others) expect(mesh.alphaIndex < other.alphaIndex, other.name).toBe(!puddles.includes(other));
      expect(mesh.alphaIndex).toBeLessThan(1); // the fence
      // It flows with the time of the game, and is torn out of the same picture as the auras.
      for (const time of [0, 2.5]) {
        shapes.show(time);
        expect(material.serialize().floats.uTime).toBe(time);
      }
      expect(material.getActiveTextures()).toEqual([aura]);
    }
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
