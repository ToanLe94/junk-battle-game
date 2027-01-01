import { describe, expect, it } from 'vitest';
import {
  castRay, firmAt, groundAt, holeAt, isDown, levelAt, march, overlap, solidsOn, terrainAt, type Arena, type Solid,
} from '../../src/game/arena';
import type { CarState } from '../../src/game/car';
import { LAND, areaAt } from '../../src/game/coast';
import { dropItem, hazardOf } from '../../src/game/items';
import { nextTurn } from '../../src/game/trails';
import { findFreeSpot } from '../../src/game/unstick';
import { createWorld, stepWorld } from '../../src/game/world';
import { ALL_CARS, ONE_PER_CLASS, Stage, count, ice, isle, mix, moon, newCar, quarry, random, spec, step, timeUntil, tuning } from './helpers';
import { PAN, TOILET } from './nine';

// Pits in the land: a floor between steep walls, and slopes that lead out. Nothing down there hurts, but whoever falls in has to find
// the way up. [R19] and [R20]: design/systems/arenas.md, section 7.

const { stepUpHeight, bodyHeight } = tuning.handling;
const LEVEL = quarry.coast!.level;
const EAST = Math.PI / 2;
const ground = (arena: Arena, x: number, z: number, from = 0) => groundAt(arena, x, z, from, stepUpHeight).y;
/** Car 0 stands on the floor of the pit and looks north, to where the slope is. */
const fallen = (...others: [number, number, number, number?][]) => {
  const s = new Stage([[TOILET, 0, -6], ...others], quarry);
  Object.assign(s.car(0), { y: LEVEL, grounded: true });
  return s;
};
/** The slopes of an arena that lead out of its pits. */
const slopes = (arena: Arena) => arena.solids.filter((s) => s.kind === 'ramp' && s.thing < 0);
/** A point in the axes of a solid: `along` metres ahead of its middle and `across` to its right. */
const from = (s: Solid, along: number, across = 0) => ({ x: s.x + s.sin * along + s.cos * across, z: s.z + s.cos * along - s.sin * across });

describe('a pit', () => {
  it('[R19] is land around a deep floor, and a slope climbs from there to the top', () => {
    expect([ground(quarry, -8, 0), ground(quarry, 0, 0), ground(quarry, 5.9, -9.9), ground(quarry, 6.1, 0), ground(quarry, 0, 12.1)]).toEqual([0, LEVEL, LEVEL, 0, 0]);
    expect([ground(quarry, 0, 7, LEVEL), ground(quarry, 0, 9.15, LEVEL + 1), ground(quarry, 0, 11.8)]).toEqual([0.22, 1.2, 2.38].map((up) => expect.closeTo(LEVEL + up, 1)));
    expect([holeAt(quarry, 0, 0), holeAt(quarry, 0, 11), holeAt(quarry, 0, 13), holeAt(quarry, 200, 0)]).toEqual([true, true, false, false]);
    expect(levelAt(quarry, 0, 0)).toBe(0); // what only belongs to the ground goes on over it
    // Nobody can fall off this land, and nothing in it burns.
    expect([quarry.abyss, quarry.lava, ice.abyss, ice.lava, isle.abyss]).toEqual([false, null, false, null, true]);
  });

  it('[R19] the lookup in squares finds the same as counting the edges around a spot', () => {
    const r = random(2);
    for (const arena of [quarry, ice]) {
      /** How often the outlines of the pits go around a spot. */
      const around = (x: number, z: number) => arena.coast!.shore.reduce((sum, s) => {
        const [bx, bz] = [s.x + s.nz * s.long, s.z - s.nx * s.long];
        return sum + Math.atan2((bx - x) * (s.z - z) - (bz - z) * (s.x - x), (s.x - x) * (bx - x) + (s.z - z) * (bz - z));
      }, 0) / (2 * Math.PI);
      const wrong = Array.from({ length: 20_000 }, () => [2 * r() - 1, 2 * r() - 1].map((v) => v * arena.radius))
        .filter(([x, z]) => (areaAt(arena.coast!, x, z) === LAND) !== (Math.round(around(x, z)) === 0));
      expect(wrong).toEqual([]);
    }
  });

  it('[R19] a car that drives over the edge falls in, unhurt, and does not get back up there', () => {
    for (const model of ONE_PER_CLASS) {
      const s = new Stage([[model, -14, 0, EAST]], quarry);
      s.until(() => isDown(quarry, s.car(0)) && s.car(0).grounded, { throttle: 1 });
      s.run(240, { throttle: 1 });
      const c = s.car(0);
      expect(c).toMatchObject({ alive: true, y: LEVEL, hp: spec(c).hp, x: expect.closeTo(6 - spec(c).radius, 1) }); // at the eastern wall
      expect([c.hitBy, c.effects]).toEqual([-1, []]);
    }
  });

  it('[R19] the slope is the way out: every car drives up it, and down again', () => {
    for (const model of ALL_CARS) {
      const s = new Stage([[model, 0, -6]], quarry);
      Object.assign(s.car(0), { y: LEVEL, grounded: true });
      expect(s.until(() => s.car(0).z > 16, { throttle: 1 }) / 60, `car ${model}`).toBeLessThan(4);
      s.until(() => s.car(0).grounded); // it takes off a little at the top
      expect(s.car(0)).toMatchObject({ alive: true, grounded: true, y: expect.closeTo(0, 1) });
      expect(count(s.events, 'wall')).toBe(0);
      const back = new Stage([[model, 0, 18, Math.PI]], quarry);
      back.until(() => back.car(0).z < 2, { throttle: 0.6 });
      expect(back.car(0).y).toBeLessThan(LEVEL + 1.5);
    }
  });

  it('[R19] shots and eyes go over it, and stop at its walls and at its floor', () => {
    expect(castRay(quarry, -20, 1, 0, 1, 0, 0, 40)).toBe(Infinity);
    expect(castRay(quarry, 0, 1, 0, 0, -1, 0, 80)).toBeCloseTo(3.4, 1);
    expect(castRay(quarry, 0, -1, 0, 1, 0, 0, 80)).toBeCloseTo(6, 1);
    expect(march(quarry, { x: 0, z: -4, y: LEVEL }, EAST, 20, 1, stepUpHeight, bodyHeight).distance).toBeLessThan(5.5);
  });

  it('[R19] is ground like any other: a trap opens in it, an item lands on it, and nothing in it is lost', () => {
    const s = fallen();
    s.car(0).aimPitch = -0.7;
    s.tap(0, 'trap');
    s.until(() => count(s.events, 'mineSet') > 0);
    expect(s.world.mines).toMatchObject([{ y: expect.closeTo(LEVEL, 0) }]);
    const pan = new Stage([[PAN, 0, -6]], quarry);
    Object.assign(pan.car(0), { y: LEVEL, grounded: true, aimPitch: -0.7 });
    pan.tap(0, 'trap');
    pan.run(120);
    expect([count(pan.events, 'laid'), pan.world.pools.map((p) => p.y)]).toEqual([1, [expect.closeTo(LEVEL, 1)]]);
    dropItem(s.world, 0, { x: 0, y: LEVEL + 1, z: 0 }, 10, quarry, tuning);
    expect(s.world.items).toMatchObject([{ x: 0, y: LEVEL, z: 0 }]);
  });

  it('[I18] is where no trap falls from the sky: it would bar the way out', () => {
    // Cars stand all around the pit. Without a pad nothing would fall at all.
    const s = new Stage([-10, -4, 2, 8].flatMap((z): [number, number, number][] => [[TOILET, -9, z], [TOILET, 9, z]]), { ...quarry, pads: [{ x: 40, z: 40 }] });
    const fell = new Map<number, boolean>();
    for (let i = 0; i < 60 * 120; i++) {
      s.run(1);
      for (const { id, kind, x, z } of s.world.items) if (hazardOf(kind, tuning)) fell.set(id, holeAt(quarry, x, z));
    }
    expect(fell.size).toBeGreaterThan(15);
    expect([...fell.values()]).not.toContain(true);
  });

  it('[11] R finds a place down there as well, and takes nobody out: the slope is the quicker way', () => {
    for (let z = -9; z <= 5; z += 1) {
      for (const x of [-4.6, 0, 4.6]) {
        const c: CarState = { ...newCar(TOILET, x, z), y: LEVEL };
        const spot = findFreeSpot(c, [c], quarry, quarry.radius, tuning)!;
        expect(spot, `${x}, ${z}`).not.toBeNull();
        expect(holeAt(quarry, spot.x, spot.z), `from ${x}, ${z}`).toBe(true);
      }
    }
  });

  it('[11] and up on the land it keeps away from the edge, as it does from an abyss', () => {
    for (let z = -12; z <= 14; z += 1) {
      for (const x of [-7.2, 7.2]) {
        const c = newCar(TOILET, x, z);
        const spot = findFreeSpot(c, [c], quarry, quarry.radius, tuning)!;
        expect(firmAt(quarry, spot.x, spot.z, 0, 1.5), `from ${x}, ${z}`).toBe(true);
      }
    }
    // On the floor of the pit nobody has to be afraid of falling: only who comes from above sees an edge there.
    expect([firmAt(quarry, 0, 0, LEVEL, 0), firmAt(quarry, 0, 0, LEVEL, 0, true), firmAt(quarry, 7, 0, 0, 0.5), firmAt(quarry, 7, 0, 0, 1.5)]).toEqual([false, true, true, false]);
  });

  it('[R20] is something to drive around for a bot, and the slope what it looks for when it is in there', () => {
    const turn = (x: number, z: number, tx: number, tz: number, wet = false) => nextTurn(quarry.trails!, { x, z }, { x: tx, z: tz }, 1.3, wet);
    expect(turn(-20, -20, -20, 20)).toEqual({ x: -20, z: 20 });
    expect(Math.abs(turn(-12, 0, 12, 0).z)).toBeGreaterThan(12); // past one end of it
    const out = turn(0, -6, 0, -40, true);
    expect([Math.abs(out.x) < 1, out.z > -5]).toEqual([true, true]);
  });
});

describe('bots next to a pit', () => {
  /** One bot in the quarry that wants to go there, for so many seconds. Was it in the pit, and did it arrive? */
  function send(model: number, x: number, z: number, to: { targetX: number; targetZ: number }, arena = quarry, seconds = 20) {
    const world = createWorld(arena, tuning, 1, [model], 0, 'roam', false);
    const [c] = world.cars;
    Object.assign(c, { x, z, yaw: Math.atan2(to.targetX - x, to.targetZ - z), y: levelAt(arena, x, z), vx: 0, vz: 0 });
    let [fell, there, highest] = [false, false, 0];
    for (let t = 0; t < seconds * 60 && !there; t++) {
      Object.assign(world.bots[0]!, { ...to, patience: 1e6 });
      stepWorld(world, [], arena, tuning);
      fell ||= isDown(arena, c);
      if (holeAt(arena, c.x, c.z)) highest = Math.max(highest, c.y);
      there = c.grounded && Math.hypot(c.x - to.targetX, c.z - to.targetZ) < 6;
    }
    return { fell, there, highest };
  }

  it('[R20] they drive around it, and brake when they are about to run into it', () => {
    for (const model of ALL_CARS) {
      expect(send(model, -30, 0, { targetX: 30, targetZ: 0 }), `car ${model}`).toMatchObject({ fell: false, there: true });
      // At full speed towards the edge, 9 m away from it, and then it wants to go somewhere else.
      const world = createWorld(quarry, tuning, 1, [model], 0, 'roam', false);
      const [c] = world.cars;
      Object.assign(c, { x: -15, z: 0, yaw: EAST, vx: 14, vz: 0 });
      for (let t = 0; t < 300; t++) {
        Object.assign(world.bots[0]!, { targetX: -30, targetZ: 25, patience: 1e6 });
        stepWorld(world, [], quarry, tuning);
        expect(isDown(quarry, c), `car ${model} after ${t} ticks`).toBe(false);
      }
    }
  });

  it('[R20] they drive in when what they want lies in there', () => {
    for (const model of ONE_PER_CLASS) expect(send(model, -30, 0, { targetX: 0, targetZ: 0 }), `car ${model}`).toMatchObject({ fell: true, there: true });
  });

  it('[R20] a bridge over it is a road like any other', () => {
    const over = ice.solids.find((s) => s.kind === 'deck' && holeAt(ice, s.x, s.z))!;
    const long = over.length / 2 + ice.solids.find((s) => s.kind === 'ramp' && s.thing === over.thing)!.length + 5;
    for (const way of [1, -1]) {
      const [a, b] = [from(over, -way * long), from(over, way * long)];
      for (const model of ONE_PER_CLASS) {
        const { fell, there, highest } = send(model, a.x, a.z, { targetX: b.x, targetZ: b.z }, ice, 12);
        expect([fell, there], `car ${model}, way ${way}`).toEqual([false, true]);
        expect(highest).toBeGreaterThan(over.height - 0.1);
      }
    }
  });
});

describe('Vệ tinh Băng', () => {
  it('[R1] gives everybody 8 m of free road at the start', () => {
    for (const { x, z, yaw } of ice.spawns) expect(march(ice, { x, z, y: levelAt(ice, x, z) }, yaw, 8, 1.5, stepUpHeight, bodyHeight).distance).toBe(8);
  });

  it('[R19] has three pits and four ways out of them, up which every car gets wherever it takes them, and down again', () => {
    expect([ice.coast!.level, slopes(ice).length]).toEqual([LEVEL, 4]);
    for (const slope of slopes(ice)) {
      expect(slope.height - slope.foot).toBeCloseTo(-LEVEL, 9);
      for (const model of ONE_PER_CLASS) {
        const { radius } = tuning.cars[model];
        for (const across of [-1, 0, 1]) {
          const side = across * (slope.width / 2 - radius - 0.3);
          const start = from(slope, -slope.length / 2 - radius - 0.5, side);
          const c = Object.assign(newCar(model, start.x, start.z, slope.yaw), { y: LEVEL });
          const up = () => (c.x - slope.x) * slope.sin + (c.z - slope.z) * slope.cos > slope.length / 2 + 1;
          let bumps = 0;
          expect(timeUntil(up, () => { bumps += count(step(c, { throttle: 1 }, ice), 'wall'); }, 4), `car ${model} up ${slope.x}, ${slope.z}`).toBeLessThan(4);
          expect([bumps, c.y > -0.3]).toEqual([0, true]);
          const top = from(slope, slope.length / 2 + 1.5, side);
          const d = newCar(model, top.x, top.z, slope.yaw + Math.PI);
          expect(timeUntil(() => d.y < LEVEL + 0.05, () => step(d, { throttle: 0.6 }, ice), 4), `car ${model} down ${slope.x}, ${slope.z}`).toBeLessThan(4);
        }
      }
    }
  });

  it('[R19] has walls around them that nobody climbs, wherever else they try', () => {
    for (const s of ice.coast!.shore) {
      for (let along = 0.5; along < s.long; along += 1.5) {
        // In front of the wall, facing it. The way out of the land is the way into the pit.
        const [x, z] = [s.x + s.nz * along + s.nx * 2.4, s.z - s.nx * along + s.nz * 2.4];
        if (!holeAt(ice, x, z) || solidsOn(ice, x + s.nx, z + s.nz).some((o) => o.kind === 'ramp') || solidsOn(ice, x - 2 * s.nx, z - 2 * s.nz).some((o) => o.kind === 'ramp')) continue;
        const c = Object.assign(newCar(TOILET, x, z, Math.atan2(-s.nx, -s.nz)), { y: LEVEL });
        if (overlap(ice, x, z, LEVEL, spec(c).radius, stepUpHeight, bodyHeight) > 0) continue;
        for (let i = 0; i < 60; i++) step(c, { throttle: 1 }, ice);
        expect(c.y, `${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(LEVEL + 0.5);
      }
    }
  });

  it('[R2] lets every car over both bridges and up every gate from a standstill, without touching anything', () => {
    const decks = ice.solids.filter((s) => s.kind === 'deck');
    const ramps = ice.solids.filter((s) => s.kind === 'ramp' && s.thing >= 0);
    const over = decks.map((deck) => ({ deck, ways: ramps.filter((r) => r.thing === deck.thing) }));
    expect(over.map(({ ways }) => ways.length).sort()).toEqual([1, 1, 1, 1, 2, 2]);
    for (const { deck, ways } of over) {
      for (const ramp of ways) {
        const start = from(ramp, -ramp.length / 2 - 2.5);
        for (const model of ALL_CARS) {
          const c = newCar(model, start.x, start.z, ramp.yaw);
          c.y = levelAt(ice, start.x, start.z);
          let bumps = 0;
          const time = timeUntil(() => c.y >= deck.height - 1e-6 && (c.x - deck.x) * ramp.sin + (c.z - deck.z) * ramp.cos > 0, () => { bumps += count(step(c, { throttle: 1 }, ice), 'wall'); }, 8);
          expect(time, `car ${model} onto thing ${deck.thing}`).toBeLessThan(8);
          expect(bumps).toBe(0);
        }
      }
    }
  });

  it('[R20] a way is known from everywhere to everywhere else', () => {
    const { gates, far, dry, areas, beaches } = ice.trails!;
    expect(far.flat().every(Number.isFinite)).toBe(true);
    expect([areas.length - dry, beaches.length]).toEqual([2, 4]); // two bridges
    const r = random(6);
    const lost: string[] = [];
    let aside = 0;
    for (let i = 0; i < 6000; i++) {
      const [x, z] = [2 * r() - 1, 2 * r() - 1].map((v) => v * 60);
      if (Math.hypot(x, z) > 58 || holeAt(ice, x, z) || overlap(ice, x, z, levelAt(ice, x, z), 1.3, stepUpHeight, bodyHeight) > 0) continue;
      const out = Math.min(...areas.map((a) => Math.max(...a.sides.map((s) => (x - s.x) * s.nx + (z - s.z) * s.nz))));
      if (out > 1) aside++;
      if (out > 4) lost.push(`${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
    expect(lost).toEqual([]);
    expect(aside).toBeLessThan(100);
    expect(gates.length).toBeGreaterThan(areas.length);
  });

  it('[R20] every bot that falls into a pit anywhere drives out of it again', () => {
    const r = random(12);
    const out: number[] = [];
    let stuck = 0;
    for (let i = 0; i < 9; i++) {
      const world = createWorld(ice, tuning, i + 1, ALL_CARS, 0, 'roam', false);
      for (const c of world.cars) {
        let [x, z] = [0, 0];
        do [x, z] = [2 * r() - 1, 2 * r() - 1].map((v) => v * 40);
        while (!holeAt(ice, x, z) || terrainAt(ice, x, z).y > LEVEL + 0.1 || overlap(ice, x, z, LEVEL, tuning.cars[c.model].radius, stepUpHeight, bodyHeight) > 0
          || world.cars.some((o) => o !== c && Math.hypot(o.x - x, o.z - z) < 4));
        Object.assign(c, { x, z, y: LEVEL, grounded: true, vx: 0, vz: 0 });
      }
      const first = world.cars.map(() => 0);
      for (let t = 1; t <= 30 * 60; t++) {
        stepWorld(world, [], ice, tuning);
        for (const c of world.cars) if (!first[c.id] && c.grounded && !holeAt(ice, c.x, c.z)) first[c.id] = t;
      }
      for (const t of first) if (t > 0) out.push(t / 60); else stuck++;
    }
    out.sort((a, b) => a - b);
    console.log(`out of the pits after ${out[45].toFixed(1)} s, nine in ten after ${out[Math.floor(0.9 * out.length)].toFixed(1)} s, ${stuck} of 90 never`);
    expect(out[45]).toBeLessThan(6);
    expect(stuck).toBe(0);
  });

  it('[R20] bots that roam stay out of them most of the time, and none of them stands in one for long', () => {
    const world = createWorld(ice, tuning, 3, ALL_CARS, 0, 'roam', false);
    let below = 0;
    const since = world.cars.map(() => 0);
    let longest = 0;
    for (let t = 0; t < 90 * 60; t++) {
      stepWorld(world, [], ice, tuning);
      for (const c of world.cars) {
        since[c.id] = isDown(ice, c) ? since[c.id] + 1 : 0;
        if (since[c.id]) below++;
        longest = Math.max(longest, since[c.id]);
      }
    }
    expect(below / (90 * 60 * world.cars.length)).toBeLessThan(0.08);
    expect(longest / 60).toBeLessThan(20);
  });

  it('[R19] is the only arena with pits: elsewhere nobody is down in one', () => {
    for (const arena of [moon, mix]) expect(isDown(arena, { x: 0, y: -3, z: 0 }), arena.id).toBe(arena === mix && areaAt(mix.coast!, 0, 0) !== LAND);
  });
});
