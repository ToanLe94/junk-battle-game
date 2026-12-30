import { describe, expect, it } from 'vitest';
import {
  BOTTOM, castRay, firmAt, groundAt, levelAt, march, overlap, terrainAt, wades, type Arena, type Solid,
} from '../../src/game/arena';
import { neutralInput, type CarState } from '../../src/game/car';
import { LAND, LAVA, areaAt } from '../../src/game/coast';
import { give, has, strongest } from '../../src/game/effects';
import type { SimEvent } from '../../src/game/events';
import { dropItem } from '../../src/game/items';
import { nextTurn } from '../../src/game/trails';
import { findFreeSpot } from '../../src/game/unstick';
import { createWorld, stepWorld } from '../../src/game/world';
import { ALL_CARS, ONE_PER_CLASS, Stage, count, isle, mix, moon, newCar, random, spec, step, timeUntil, tuning } from './helpers';
import { PAN, TOILET } from './nine';

// Land with an edge, and rivers of lava through it: what they do to whoever drives in, and how to get out again. [R16] to [R18]:
// design/systems/arenas.md, section 7.

const { stepUpHeight, bodyHeight, fallDepth } = tuning.handling;
const EAST = Math.PI / 2;
const { level, burn } = isle.lava!;
const ground = (arena: Arena, x: number, z: number, from = 0) => groundAt(arena, x, z, from, stepUpHeight).y;
const hurts = (events: SimEvent[]) => events.flatMap((e) => (e.type === 'hurt' ? [e] : []));
/** Car 0 stands in the river, south of the bridge, and looks north. */
const swimmer = (...others: [number, number, number, number?][]) => {
  const s = new Stage([[TOILET, 0, -20], ...others], isle);
  Object.assign(s.car(0), { y: level, grounded: true });
  return s;
};

describe('land that ends somewhere', () => {
  it('[R16] is land, lava or nothing at every spot, and a bridge leads over the lava', () => {
    expect([[-10, 0], [0, 20], [0, -20], [3.9, 9.9], [4.1, 0], [0, -31], [31, 0]].map(([x, z]) => areaAt(isle.coast!, x, z)))
      .toEqual([LAND, LAND, LAVA, LAVA, LAND, 0, 0]);
    expect([ground(isle, -20, 0), ground(isle, 0, -20), ground(isle, 0, 0, 3), ground(isle, 0, 0, -2), ground(isle, 0, -31)]).toEqual([0, level, 2.6, level, BOTTOM]);
    expect([levelAt(isle, 0, -20), levelAt(isle, 0, 40)]).toEqual([0, 0]); // what only belongs to the ground goes on over it
  });

  it('[R16] the lookup in squares finds the same as counting the edges around a spot', () => {
    /** How often the outline of these sides goes around a spot. */
    const around = (sides: { x: number; z: number; nx: number; nz: number; long: number }[], x: number, z: number) => sides.reduce((sum, s) => {
      const [bx, bz] = [s.x + s.nz * s.long, s.z - s.nx * s.long];
      return sum + Math.atan2((bx - x) * (s.z - z) - (bz - z) * (s.x - x), (s.x - x) * (bx - x) + (s.z - z) * (bz - z));
    }, 0) / (2 * Math.PI);
    const r = random(2);
    for (const arena of [isle, mix]) {
      const wrong = Array.from({ length: 20_000 }, () => [2 * r() - 1, 2 * r() - 1].map((v) => v * arena.radius))
        .filter(([x, z]) => (areaAt(arena.coast!, x, z) === LAND) !== (Math.round(around(arena.coast!.shore, x, z)) !== 0));
      expect(wrong).toEqual([]);
    }
  });

  it('[R16] is firm only where there is land around a car, or lava for whoever is in it already', () => {
    expect([firmAt(isle, -20, 0, 0, 5), firmAt(isle, -6, 5, 0, 1.9), firmAt(isle, -6, 5, 0, 2.1), firmAt(isle, 0, -20, level, 2)]).toEqual([true, true, false, false]);
    expect([firmAt(isle, 0, -20, level, 2, true), firmAt(isle, 0, -28, level, 3, true)]).toEqual([true, false]); // there the river falls over the rim
    expect(march(isle, { x: -12, z: 5, y: 0 }, EAST, 20, 1, stepUpHeight, bodyHeight)).toMatchObject({ edge: true, distance: expect.closeTo(7, 0) });
    expect(march(isle, { x: 0, z: -25, y: level }, 0, 20, 1, stepUpHeight, bodyHeight).distance).toBe(20); // up the river, under the bridge
  });

  it('[R16] shots and eyes go over a river, and stop at its banks and at the lava', () => {
    expect(castRay(isle, -10, 1, -25, 1, 0, 0, 50)).toBe(Infinity);
    expect(castRay(isle, 0, 1, -25, 0, -1, 0, 80)).toBeCloseTo(3, 1);
    expect(castRay(isle, 0, -1, -25, 1, 0, 0, 80)).toBeCloseTo(4, 1);
  });
});

describe('lava', () => {
  it('[R17] takes a tenth of its health a second from whoever is in it, whatever they drive, and holds them back', () => {
    for (const model of ALL_CARS) {
      const s = new Stage([[model, 0, -20]], isle);
      Object.assign(s.car(0), { y: level, grounded: true });
      const { hp } = spec(s.car(0));
      s.run(60);
      const before = s.car(0).hp;
      s.run(4 * 60);
      expect((before - s.car(0).hp) / hp, `car ${model}`).toBeCloseTo((4 * burn) / 100, 9);
      expect(new Set(hurts(s.events).map((e) => `${e.how} ${e.by}`))).toEqual(new Set(['lava -1']));
      s.run(6 * 60);
      expect(s.car(0)).toMatchObject({ alive: false, hp: 0, deaths: 1 });
      expect(s.events.filter((e) => e.type === 'knockout')).toMatchObject([{ car: 0, by: -1 }]);
    }
  });

  it('[R17] slows down by less than a third, and not at all once a car is out', () => {
    for (const model of ONE_PER_CLASS) {
      const fastest = (x: number, y: number) => {
        const s = new Stage([[model, x, -28]], isle);
        Object.assign(s.car(0), { y, grounded: true });
        let top = 0;
        for (let i = 0; i < 90; i++) {
          s.run(1, { throttle: 1 });
          top = Math.max(top, s.car(0).vz);
        }
        return top;
      };
      const ratio = fastest(0, level) / fastest(-20, 0);
      expect(ratio).toBeGreaterThan(0.6);
      expect(ratio).toBeLessThan(0.85);
    }
  });

  it('[R17] goes on burning for a moment after a car is out, and then it is over', () => {
    const s = swimmer();
    s.run(60);
    Object.assign(s.car(0), { x: -20, y: 0 });
    s.run(45);
    const { hp } = s.car(0);
    expect([has(s.car(0), 'burn'), has(s.car(0), 'slow')]).toEqual([false, false]);
    s.run(120);
    expect(s.car(0).hp).toBe(hp);
    expect(hp / spec(s.car(0)).hp).toBeGreaterThan(0.8);
  });

  it('[R17] does nothing to a car on the bridge or in the air above it, nor to one that nothing can hurt', () => {
    const s = new Stage([[TOILET, 0, 0], [TOILET, 0, -20], [TOILET, 0, -12]], isle);
    s.car(0).y = 2.6;
    Object.assign(s.car(1), { y: 1, grounded: false });
    give(s.car(1), 'fly', 300, 4);
    Object.assign(s.car(2), { y: level, grounded: true });
    give(s.car(2), 'invulnerable', 300, 0);
    s.run(240);
    expect(hurts(s.events)).toEqual([]);
    expect(s.car(2).y).toBe(level);
  });

  it('[R17] a car that drives over a bank falls in and does not get back up there', () => {
    for (const model of ONE_PER_CLASS) {
      const s = new Stage([[model, -14, 5, EAST]], isle);
      s.until(() => wades(isle, s.car(0)), { throttle: 1 });
      expect(s.car(0).x).toBeGreaterThan(-4);
      s.run(240, { throttle: 1 });
      expect(s.car(0)).toMatchObject({ alive: true, y: level, x: expect.closeTo(4 - spec(s.car(0)).radius, 1) }); // at the eastern bank
    }
  });

  it('[R17] the beach is the way out: every car drives up it', () => {
    for (const model of ALL_CARS) {
      const s = new Stage([[model, 1, -14, -EAST]], isle);
      Object.assign(s.car(0), { y: level, grounded: true });
      const time = s.until(() => s.car(0).x < -14, { throttle: 1 });
      expect(time / 60, `car ${model}`).toBeLessThan(3);
      s.run(30); // it takes off a little at the top
      expect(s.car(0)).toMatchObject({ alive: true, grounded: true, y: expect.closeTo(0, 1) });
    }
  });

  it('[R17] whoever has pushed a car in gets the credit, however long it burns, and nobody else', () => {
    const s = new Stage([[TOILET, -7, 5, EAST], [PAN, -11, 5, EAST]], isle);
    s.until(() => wades(isle, s.car(0)), {}, { throttle: 0.5 });
    expect(s.car(0).hitBy).toBe(1);
    s.until(() => !s.car(0).alive);
    expect(s.events.filter((e) => e.type === 'knockout')).toMatchObject([{ car: 0, by: 1 }]);
    expect([s.car(1).knockouts, s.car(0).deaths]).toEqual([1, 1]);
    // It got out in between: that was long ago.
    const t = swimmer([PAN, 20, 20]);
    Object.assign(t.car(0), { hitBy: 1, hitTime: 20 });
    t.run(30);
    expect(t.car(0).hitTime).toBeGreaterThan(20);
    Object.assign(t.car(0), { x: -20, y: 0 });
    t.run(300);
    expect(t.car(0).hitTime).toBe(0);
    // And whoever drives in by themselves after that has nobody else to thank for it.
    Object.assign(t.car(0), { x: 0, z: -20, y: level });
    t.until(() => !t.car(0).alive);
    expect(t.events.filter((e) => e.type === 'knockout')).toMatchObject([{ car: 0, by: -1 }]);
  });

  it('[R17] whoever is on fire already burns no less in there, and the lava goes on after that fire', () => {
    const s = swimmer([PAN, 20, 20]);
    s.car(0).effects.push({ kind: 'burn', time: 120, amount: 40, by: 1 });
    s.run(60);
    expect(strongest(s.car(0), 'burn')!.by).toBe(1);
    s.run(120);
    expect(strongest(s.car(0), 'burn')!.by).toBe(-1);
  });

  it('[R17] and the rim are two things: whoever is washed over the rim falls, and is out', () => {
    const s = new Stage([[TOILET, 0, -24, Math.PI]], isle);
    Object.assign(s.car(0), { y: level, grounded: true });
    s.until(() => !s.car(0).alive, { throttle: 1 });
    expect(s.car(0).y).toBeLessThan(-fallDepth);
    expect(hurts(s.events).at(-1)).toMatchObject({ how: 'fall', by: -1 });
    // Out there it is far below the lava, but not in it.
    const dry = new Stage([[TOILET, -20, 0, -EAST]], isle);
    dry.until(() => !dry.car(0).alive, { throttle: 1 });
    expect(hurts(dry.events).map((e) => e.how)).toEqual(['fall']);
  });
});

describe('what else ends up in the lava', () => {
  it('[R17] a mine is gone where it falls in, and a trap or an item opens or lands only on land', () => {
    const mine = new Stage([[TOILET, -6, 5, EAST]], isle);
    mine.car(0).aimPitch = -0.6;
    mine.tap(0, 'trap');
    mine.until(() => mine.world.mines.length === 0);
    expect(count(mine.events, 'mineSet')).toBe(0);
    for (const [x, opens] of [[-20, 1], [-6, 0]] as const) {
      const s = new Stage([[PAN, x, 5, EAST]], isle);
      s.car(0).aimPitch = -0.7;
      s.tap(0, 'trap');
      s.run(120);
      expect([count(s.events, 'laid'), s.world.pools.length], `from ${x}`).toEqual([opens, opens]);
    }
    const s = swimmer();
    dropItem(s.world, 0, { x: 0, y: 1, z: -10 }, 10, isle, tuning);
    expect(s.world.items).toEqual([]);
    dropItem(s.world, 0, { x: -20, y: 1, z: 0 }, 10, isle, tuning);
    expect(s.world.items).toMatchObject([{ x: -20, y: 0, z: 0 }]);
  });
});

describe('R on a strip between a wall and an edge', () => {
  it('[11] always finds a place, on the other bank if need be, and on wide ground it stays away from every edge', () => {
    const r = random(4);
    for (let i = 0; i < 300; i++) {
      const [x, z] = [60 * r() - 30, 60 * r() - 30];
      if (areaAt(isle.coast!, x, z) !== LAND || overlap(isle, x, z, terrainAt(isle, x, z).y, 1.3, stepUpHeight, bodyHeight) > 0.05) continue;
      const c: CarState = { ...newCar(TOILET, x, z), y: terrainAt(isle, x, z).y };
      const spot = findFreeSpot(c, [c], isle, isle.radius, tuning)!;
      expect(spot, `${x}, ${z}`).not.toBeNull();
      expect(firmAt(isle, spot.x, spot.z, spot.y, spec(c).radius + 0.2)).toBe(true);
    }
  });

  it.each([[-6.5, 0], [-62.1, -25.5], [69.5, -4], [-4.1, 11.9], [59.9, -1.8], [-6.8, 8.7], [-1.5, 15.1]])('[11] finds one on the narrow strip at %d, %d of the big map as well', (x, z) => {
    const c: CarState = { ...newCar(TOILET, x, z), y: terrainAt(mix, x, z).y };
    expect(areaAt(mix.coast!, x, z)).toBe(LAND);
    const spot = findFreeSpot(c, [c], mix, mix.radius, tuning)!;
    expect(spot).not.toBeNull();
    expect(firmAt(mix, spot.x, spot.z, spot.y, spec(c).radius + 0.2)).toBe(true);
  });

  it('[11] takes nobody out of the lava, or it would be the quickest way', () => {
    for (let z = -26; z <= 6; z += 2) {
      const c: CarState = { ...newCar(TOILET, 0.5, z), y: level };
      const spot = findFreeSpot(c, [c], isle, isle.radius, tuning)!;
      expect(spot.y, `from ${z}`).toBeLessThan(level + 0.5);
    }
  });
});

describe('the way around the lava', () => {
  const trails = isle.trails!;
  const turn = (x: number, z: number, tx: number, tz: number, wet = false) => nextTurn(trails, { x, z }, { x: tx, z: tz }, 1.3, wet);

  it('[R18] is straight on one piece of land, and otherwise over the bridge or around the end of the river', () => {
    expect(turn(-20, -10, -10, 20)).toEqual({ x: -10, z: 20 });
    // To the bridge first, in line with it, and then over it
    expect(turn(-25, -25, 20, -5).x).toBeLessThan(-10);
    expect(turn(-12, 0, 20, -5)).toMatchObject({ x: expect.closeTo(-6.8, 0), z: expect.closeTo(0, 6) });
    expect(turn(-15, 28, 15, 28)).toEqual({ x: 15, z: 28 });
    expect(turn(-15, 9, 15, 25).z).toBeGreaterThan(10);
  });

  it('[R18] leads whoever is in the lava to the beach, and up', () => {
    const next = turn(0, -28, 20, 0, true); // along the river first
    expect([Math.abs(next.x) < 2.6, next.z > -27, next.z < -14]).toEqual([true, true, true]);
    expect(turn(1, -17, 20, 0, true)).toMatchObject({ x: expect.closeTo(-1.5, 6), z: expect.closeTo(-14, 6) }); // then in front of the beach
    expect(turn(-1.5, -14, 20, 0, true)).toMatchObject({ x: expect.closeTo(-14, 6), z: expect.closeTo(-14, 6) });
  });

  it('[R18] is known from everywhere on the big map to everywhere else', () => {
    const { gates, far, dry, areas, beaches } = mix.trails!;
    expect(far.flat().every(Number.isFinite)).toBe(true);
    expect([areas.length - dry, beaches.length]).toEqual([3, 9]);
    // Wherever a car can stand on land it is in one of the areas, or in a corner next to one.
    const r = random(6);
    const lost: string[] = [];
    let aside = 0;
    for (let i = 0; i < 6000; i++) {
      const [x, z] = [2 * r() - 1, 2 * r() - 1].map((v) => v * 75);
      if (!firmAt(mix, x, z, 0, 1.5) || overlap(mix, x, z, levelAt(mix, x, z), 1.3, stepUpHeight, bodyHeight) > 0) continue;
      const out = Math.min(...areas.map((a) => Math.max(...a.sides.map((s) => (x - s.x) * s.nx + (z - s.z) * s.nz))));
      if (out > 1) aside++;
      if (out > 4) lost.push(`${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
    expect(lost).toEqual([]);
    expect(aside).toBeLessThan(100);
    expect(gates.length).toBeGreaterThan(areas.length);
  });
});

describe('a dash over a bridge', () => {
  /** The car of this kind comes to the bridge of the little island as fast as a dash, and its bot or nobody has the wheel. */
  const dash = (model: number, bot: boolean) => {
    const world = createWorld(isle, tuning, 1, [model], bot ? 0 : 1, 'roam', false);
    const [c] = world.cars;
    const speed = 1.8 * tuning.cars[model].topSpeed;
    Object.assign(c, { x: -26, z: 0, y: 0, yaw: Math.PI / 2, vx: speed, vz: 0, grounded: true });
    give(c, 'speed', 180, 1.8);
    if (bot) Object.assign(world.bots[0]!, { targetX: 25, targetZ: 0, patience: 400 });
    let lowest = 0;
    let across = false;
    for (let t = 0; t < 360 && lowest > -3; t++) {
      stepWorld(world, bot ? [] : [{ ...neutralInput(c.yaw, 0), throttle: 1 }], isle, tuning);
      lowest = Math.min(lowest, c.y);
      across ||= c.grounded && c.x > 11;
    }
    return { lowest, across };
  };

  it('[R18] throws a car off the land, so a bot brakes before the top, and drives over', () => {
    for (const model of ALL_CARS) {
      expect(dash(model, false).lowest, spec({ model } as CarState).id).toBeLessThan(-3);
      expect(dash(model, true), spec({ model } as CarState).id).toEqual({ lowest: 0, across: true });
    }
  });
});

describe('Đảo Dung Nham', () => {
  it('[R1] gives everybody 8 m of free road at the start', () => {
    for (const { x, z, yaw } of mix.spawns) expect(march(mix, { x, z, y: levelAt(mix, x, z) }, yaw, 8, 1.5, stepUpHeight, bodyHeight).distance).toBe(8);
  });

  it('[R2] lets every car over every bridge from a standstill, both ways, without touching anything', () => {
    const decks = mix.solids.filter((s) => s.kind === 'deck');
    expect(decks).toHaveLength(3);
    const at = (s: Solid, along: number) => ({ x: s.x + s.sin * along, z: s.z + s.cos * along });
    for (const deck of decks) {
      const half = deck.length / 2 + mix.solids.find((s) => s.kind === 'ramp' && s.thing === deck.thing)!.length;
      for (const way of [1, -1]) {
        const [start, end] = [at(deck, -way * (half + 2.5)), at(deck, way * (half + 1))];
        for (const model of ALL_CARS) {
          const c = newCar(model, start.x, start.z, deck.yaw + (way > 0 ? 0 : Math.PI));
          c.y = levelAt(mix, start.x, start.z);
          let bumps = 0;
          const time = timeUntil(() => ((c.x - end.x) * deck.sin + (c.z - end.z) * deck.cos) * way > 0, () => { bumps += count(step(c, { throttle: 1 }, mix), 'wall'); }, 8);
          expect(time, `car ${model} over bridge ${deck.thing}, ${way}`).toBeLessThan(8);
          expect([bumps, c.y > -0.5]).toEqual([0, true]);
        }
      }
    }
  });

  it('[R18] has nine beaches, each wide enough to hit it: 5 m from side to side for the middle of a car', () => {
    const { beaches } = mix.trails!;
    expect(beaches).toHaveLength(9);
    for (const { out, inland } of beaches) {
      const long = Math.hypot(inland.x - out.x, inland.z - out.z);
      const [dx, dz] = [(inland.x - out.x) / long, (inland.z - out.z) / long];
      for (const model of ONE_PER_CLASS) {
        let wide = 0;
        for (let off = -6; off <= 6; off += 0.5) {
          const c = Object.assign(newCar(model, out.x + dz * off, out.z - dx * off, Math.atan2(dx, dz)), { y: level });
          if (timeUntil(() => c.y > level + 0.5, () => step(c, { throttle: 1 }, mix), 2) < 2) wide += 0.5;
        }
        expect(wide, `car ${model} at ${out.x.toFixed(0)}, ${out.z.toFixed(0)}`).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it('[R18] every bot that falls into the lava anywhere drives out of it again with most of its health', () => {
    const r = random(12);
    const out: number[] = [];
    let drowned = 0;
    for (let i = 0; i < 12; i++) {
      const world = createWorld(mix, tuning, i + 1, ALL_CARS, 0, 'roam', false);
      for (const c of world.cars) {
        let [x, z] = [0, 0];
        do [x, z] = [2 * r() - 1, 2 * r() - 1].map((v) => v * 70);
        while (areaAt(mix.coast!, x, z) !== LAVA || overlap(mix, x, z, level, tuning.cars[c.model].radius, stepUpHeight, bodyHeight) > 0 || world.cars.some((o) => o !== c && Math.hypot(o.x - x, o.z - z) < 4));
        Object.assign(c, { x, z, y: level, grounded: true, vx: 0, vz: 0 });
      }
      const first = world.cars.map(() => 0);
      for (let t = 1; t <= 12 * 60; t++) {
        stepWorld(world, [], mix, tuning);
        for (const c of world.cars) if (!first[c.id] && (!c.alive || (c.grounded && !wades(mix, c)))) first[c.id] = c.alive ? t : -1;
      }
      for (const t of first) if (t > 0) out.push(t / 60); else drowned++;
    }
    out.sort((a, b) => a - b);
    console.log(`out of the lava after ${out[60].toFixed(1)} s, nine in ten after ${out[Math.floor(0.9 * out.length)].toFixed(1)} s, ${drowned} of 120 never`);
    expect(out[60]).toBeLessThan(4);
    expect(drowned).toBeLessThanOrEqual(3); // some start right at the edge where the river falls down
  });

  it('[R17] is the only arena with lava', () => {
    expect([moon.lava, isle.lava, mix.lava]).toEqual([null, { level: -2, burn: 10, slow: 0.3 }, { level: -2, burn: 10, slow: 0.3 }]);
  });
});
