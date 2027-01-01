import { describe, expect, it } from 'vitest';
import arenas from '../../data/arenas.json';
import {
  BOTTOM, REACH, buildArena, castRay, covers, groundAt, holeAt, isSolidAt, levelAt, march, overlap, solidsNear, solidsOn, terrainAt, touch, type Arena, type Solid,
} from '../../src/game/arena';
import type { CarInput, CarState } from '../../src/game/car';
import { control } from '../../src/game/effects';
import { DEG } from '../../src/game/math';
import { MOST_THINGS } from '../../src/render/arenaToon';
import { ALL_CARS, drive, ice, jupiter, mix, moon, newCar, openField, random, step, timeUntil, track, tuning } from './helpers';

// What cars drive on and hit, in every arena: design/systems/car-handling.md, sections 3.11 and 7. [R1] to [R3] are
// criteria in design/systems/arenas.md, section 7. Floors in the air and the bridges between them: abyss.test.ts. Lava: lava.test.ts. Pits: pits.test.ts.

const { stepUpHeight, bodyHeight } = tuning.handling;
const ARENAS = [track, moon, jupiter, mix, ice];

/** Places all over an arena, the same ones every run. */
function* places(arena: Arena, count: number): Generator<{ x: number; z: number }> {
  const r = random(count);
  for (let i = 0; i < count; i++) {
    const a = r() * 2 * Math.PI;
    const d = Math.sqrt(r()) * arena.radius;
    yield { x: d * Math.sin(a), z: d * Math.cos(a) };
  }
}

/** A point in the axes of a solid: `along` metres ahead of its middle and `across` to its right. */
const from = (s: Solid, along: number, across = 0) => ({ x: s.x + s.sin * along + s.cos * across, z: s.z + s.cos * along - s.sin * across });
const ofKind = (arena: Arena, kind: Solid['kind']) => arena.solids.filter((s) => s.kind === kind);
const thingsOf = (arena: Arena): { look: string }[] => (arena === track ? [] : arenas[arena.id as 'moon' | 'jupiter' | 'mix' | 'ice'].things);
const lookOf = (arena: Arena, s: Solid) => thingsOf(arena)[s.thing]?.look ?? '';

describe('the bare ground', () => {
  const hills = buildArena('hills', {
    name: 'hills', gravity: { value: 20, min: 0, max: 100, step: 1 }, radius: 60, spawn: { count: 1, radius: 0 },
    bowls: [{ x: 0, z: 0, radius: 8, depth: 2, lip: 0.5 }],
    ridges: [{ x: 30, z: 0, radius: 6, height: 2, inside: 3, outside: 4 }],
    bank: { from: 50, to: 58, height: 3 },
  });

  it('has bowls with a rim, ring-shaped ridges and a bank at the edge, each as high as it says and gone where it ends', () => {
    const height = (x: number, z: number) => terrainAt(hills, x, z).y;
    expect([height(0, 0), height(0, 8), height(0, 10), height(0, 20)]).toEqual([-2, 0.5, 0, 0].map((y) => expect.closeTo(y, 9)));
    expect([height(20, 0), height(22, 0), height(24, 0), height(27, 0), height(30, 6)]).toEqual([0, 1.125, 2, 0, 2].map((y) => expect.closeTo(y, 9)));
    expect([height(0, 50), height(0, 54), height(0, 58), height(0, 60)]).toEqual([0, 1.5, 3, 3].map((y) => expect.closeTo(y, 9)));
  });

  it('is as steep as its heights say, and never higher than its arena promises', () => {
    const e = 1e-4;
    for (const arena of [hills, ...ARENAS]) {
      let wrong = 0;
      let highest = -Infinity;
      for (const { x, z } of places(arena, 5000)) {
        const { y, gx, gz } = terrainAt(arena, x, z);
        const slope = (dx: number, dz: number) => (terrainAt(arena, x + dx, z + dz).y - terrainAt(arena, x - dx, z - dz).y) / (2 * e);
        wrong = Math.max(wrong, Math.abs(gx - slope(e, 0)), Math.abs(gz - slope(0, e)));
        highest = Math.max(highest, y);
      }
      expect(wrong, arena.id).toBeLessThan(0.001);
      expect(highest, arena.id).toBeLessThanOrEqual(arena.crest);
    }
  });

  it('stops rays where it rises above them', () => {
    // The ridge is 1 m high 2.165 m outside its crest, and the bank 3.13 m from where it begins.
    expect(castRay(hills, 15, 1, 0, 1, 0, 0, 40)).toBeCloseTo(6.835, 1);
    expect(castRay(hills, 0, 1, 20, 0, 0, 1, 40)).toBeCloseTo(33.1, 1);
    expect(castRay(hills, 15, 2.1, 0, 1, 0, 0, 15)).toBe(Infinity);
  });
});

describe('looking up what is near', () => {
  it('[R3] misses no solid, neither above and below a point nor within reach of it', () => {
    for (const arena of ARENAS) {
      for (const { x, z } of places(arena, 4000)) {
        const missed = arena.solids.filter((s) =>
          (covers(s, x, z) && !solidsOn(arena, x, z).includes(s)) || (touch(s, x, z, { y: -1e3, gx: 0, gz: 0 }, REACH, 0, 1e6) && !solidsNear(arena, x, z).includes(s)));
        expect(missed).toEqual([]);
      }
      expect(solidsNear(arena, 1e6, 0)).toEqual([]);
    }
  });
});

describe('bridges', () => {
  const bridge = { kind: 'bridge', x: 0, z: 0, width: 7.5, length: 12, height: 4.6, thick: 0.6, rampAngle: 24.5 };

  it('with rails stop cars at their sides, but neither shots nor eyes', () => {
    const plain = openField([bridge]);
    const railed = openField([{ ...bridge, rails: 1.4 }]);
    const across = (arena: Arena) => {
      const c = newCar(0, 0, 0, 90 * DEG);
      c.y = 4.6;
      return drive(c, { throttle: 1 }, 3, arena);
    };
    expect(across(plain).y).toBe(0);
    expect(across(railed)).toMatchObject({ y: 4.6, x: expect.closeTo(3.75 - 0.3 - tuning.cars[0].radius, 1) });
    for (const arena of [plain, railed]) {
      expect(castRay(arena, -20, 5.2, 0, 1, 0, 0, 40)).toBe(Infinity);
      expect(castRay(arena, -20, 4.3, 0, 1, 0, 0, 40)).toBeCloseTo(20 - 3.75, 1); // the deck itself
    }
  });

  it('have legs a car drives between, and are solid all the way down when they are closed', () => {
    const under = (arena: Arena, z: number) => drive(newCar(0, -15, z, 90 * DEG), { throttle: 1 }, 3, arena);
    const open = openField([{ ...bridge, legs: 3 }]);
    expect(under(open, 3).x).toBeGreaterThan(20);
    expect(under(open, 6).x).toBeLessThan(-3); // into a leg
    const closed = openField([{ ...bridge, closed: true }]);
    expect(under(closed, 3).x).toBeLessThan(-3);
    expect(isSolidAt(closed, 0, 1, 0)).toBe(true);
    expect(isSolidAt(open, 0, 1, 0)).toBe(false);
  });

  it('stop a car that jumps below them, but not one that jumps beside them', () => {
    const arena = openField([bridge]);
    const highest = (x: number) => {
      const c = Object.assign(newCar(0, x), { vy: 12, grounded: false });
      let top = 0;
      timeUntil(() => c.grounded, () => {
        step(c, {}, arena);
        top = Math.max(top, c.y);
      });
      return top;
    };
    expect(highest(0)).toBeCloseTo(4 - bodyHeight, 9);
    expect(highest(3.75 + tuning.cars[0].radius + 0.1)).toBeGreaterThan(3);
  });
});

describe('slopes', () => {
  it('[R2] do not throw a car into the air that crashes on its way up', () => {
    const blocked = openField([
      { kind: 'ramp', x: 0, z: 50, width: 20, length: 20, height: 8 }, { kind: 'box', x: 0, z: 56, width: 20, length: 1, height: 20 },
    ]);
    for (const model of ALL_CARS) {
      const c = newCar(model);
      let crashed = false;
      let hop = 0;
      for (let i = 0; i < 600; i++) {
        const events = step(c, { throttle: 1 }, blocked);
        crashed ||= events.some((e) => e.type === 'wall');
        if (!crashed) continue;
        expect(c.grounded, `car ${model}`).toBe(true);
        hop = Math.max(hop, c.y - groundAt(blocked, c.x, c.z, c.y, stepUpHeight).y);
      }
      expect(crashed).toBe(true);
      expect(hop, `car ${model}`).toBeLessThan(0.1); // for one tick, until its wheels follow the push away from the wall
    }
  });

  /** A ramp 4 m high and something behind it, both 8 m wide. */
  const leadingTo = (degrees: number, kind: string, height: number) => {
    const length = 4 / Math.tan(degrees * DEG);
    return openField([
      { kind: 'ramp', x: 0, z: 20, width: 8, length, height: 4 }, { kind, x: 0, z: 24 + length / 2, width: 8, length: 8, radius: 4, height },
    ]);
  };

  it('[R2] lead every car onto what they end at, without a bump', () => {
    for (const degrees of [15, 20, 25]) {
      for (const kind of ['deck', 'box', 'pillar']) {
        const arena = leadingTo(degrees, kind, 4);
        for (const model of ALL_CARS) {
          const c = newCar(model);
          let bumps = 0;
          const up = () => { bumps += step(c, { throttle: 0.5 }, arena).filter((e) => e.type === 'wall').length; };
          const time = timeUntil(() => c.z > arena.solids[1].z, up, 8);
          expect(time, `car ${model} onto a ${kind} at ${degrees}°`).toBeLessThan(8);
          expect(c.y).toBeGreaterThanOrEqual(4);
          expect(bumps).toBe(0);
        }
      }
    }
  });

  it('[R2] lead no car onto what is higher than where they end', () => {
    for (const kind of ['box', 'pillar']) {
      const arena = leadingTo(20, kind, 4.6);
      const { z, length } = arena.solids[0];
      const end = z + length / 2;
      for (const model of ALL_CARS) {
        const c = drive(newCar(model), { throttle: 0.5 }, 6, arena);
        expect(c.z, `car ${model} onto a ${kind}`).toBeLessThan(end - 0.5);
        expect(c.y).toBeGreaterThan(2); // still on the ramp, in front of it
      }
      // Nor does the slope below it help a car in the air.
      const inTheAir = (y: number) => overlap(arena, 0, end - 1, y, 1.3, stepUpHeight, bodyHeight);
      expect(inTheAir(4.2)).toBeGreaterThan(0);
      expect(inTheAir(4.3)).toBeLessThan(0);
    }
  });

  it('do not carry off a car that is held', () => {
    const c = newCar(0, 0, 20);
    c.y = 2;
    control(c, 'root', 120, 0);
    drive(c, {}, 2, leadingTo(20, 'box', 4));
    expect(Math.hypot(c.x, c.z - 20)).toBeLessThan(0.01);
  });

  it('[R2] are no way onto something that stands beside them, or in the middle of them', () => {
    const arena = openField([
      { kind: 'ramp', x: 0, z: 20, width: 8, length: 10, height: 4 },
      { kind: 'box', x: 0, z: 21, width: 8, length: 1, height: 3.9 }, // 1.7 m higher than the ramp is there
    ]);
    for (const model of ALL_CARS) {
      const c = drive(newCar(model), { throttle: 1 }, 4, arena);
      expect(c.z).toBeLessThan(20.5);
      expect(c.y).toBeLessThan(2.5);
    }
  });
});

describe('rays', () => {
  it('stop at obstacles, at the ground and at the outer wall', () => {
    // Pillar at (20, 0), radius 2.5.
    expect(castRay(track, 0, 2, 0, 1, 0, 0, 100)).toBeCloseTo(17.5, 1);
    // Over the pillar (6 m high) to the outer wall.
    expect(castRay(track, 0, 7, 0, 1, 0, 0, 100)).toBeCloseTo(60, 1);
    // Straight down into the middle of the bowl, 2.5 m deep.
    expect(castRay(track, 0, 5, 0, 0, -1, 0, 100)).toBeCloseTo(7.5, 1);
    expect(castRay(track, 0, 7, 0, 0, 1, 0, 30)).toBe(Infinity);
    // Stops counting right at the end, not one stride before or after it.
    expect(castRay(track, 0, 2, 0, 1, 0, 0, 17.4)).toBe(Infinity);
    expect(castRay(track, 0, 2, 0, 1, 0, 0, 17.6)).toBeCloseTo(17.5, 1);
  });
});

/** Can somebody who tries everything get a car away from where it stands? Over an edge counts as well: that is no place to be stuck in. */
function getsAway(car: CarState, arena: Arena): boolean {
  return [1, 2, 3, 4].some((seed) => {
    const r = random(seed);
    const c = structuredClone(car);
    let input: Partial<CarInput> = {};
    let ticks = 0;
    return timeUntil(() => Math.hypot(c.x - car.x, c.z - car.z) > 3 || c.y < car.y - 3, () => {
      if (ticks++ % 30 === 0) input = { throttle: r() < 0.5 ? 1 : -1, steer: 2 * r() - 1 };
      step(c, input, arena);
    }) < Infinity;
  });
}

/** Places in the middle of every gap between two things, along its narrowest part, facing straight into one of them: that is the hardest to get out of. */
function* gaps(arena: Arena, widest: number): Generator<{ x: number; z: number; yaw: number }> {
  /** The point on the side of a solid that is nearest to `p`. */
  const nearest = (s: Solid, p: { x: number; z: number }) => {
    const { nx, nz, depth } = touch(s, p.x, p.z, { y: -1e3, gx: 0, gz: 0 }, 1e3, 0, 1e6)!;
    return { x: p.x + nx * (depth - 1e3), z: p.z + nz * (depth - 1e3) };
  };
  const solids = arena.solids.filter((s) => s.base < bodyHeight && s.kind !== 'floor' && s.kind !== 'cliff');
  for (const [i, a] of solids.entries()) {
    for (const b of solids.slice(i + 1)) {
      if (a.thing === b.thing && a.thing >= 0) continue;
      let middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      let [across, up] = [0, 0];
      for (let k = 0; k < 40; k++) {
        const [p, q] = [nearest(a, middle), nearest(b, middle)];
        middle = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 };
        [across, up] = [q.x - p.x, q.z - p.z];
      }
      const gap = Math.hypot(across, up);
      if (gap > widest || gap < 0.01) continue;
      for (let k = -8; k <= 8; k++) yield { x: middle.x + (0.15 * k * up) / gap, z: middle.z - (0.15 * k * across) / gap, yaw: Math.atan2(across, up) };
    }
  }
}

describe.each(ARENAS)('$name', (arena) => {
  it('[R1] has fewer things than the shaders can tell apart', () => {
    expect(arena.things).toBe(thingsOf(arena).length);
    expect(arena.things).toBeLessThan(MOST_THINGS);
  });

  it('[R1] has slopes up to 25°', () => {
    for (const s of ofKind(arena, 'ramp')) expect(Math.atan((s.height - s.foot) / s.length) / DEG).toBeLessThanOrEqual(25);
    let steepest = 0;
    for (const { x, z } of places(arena, 40_000)) {
      const { gx, gz } = terrainAt(arena, x, z);
      steepest = Math.max(steepest, Math.hypot(gx, gz));
    }
    expect(Math.atan(steepest) / DEG).toBeLessThanOrEqual(25);
  });

  it('[R1] has room for every car under every deck: 4 m under a bridge, less under a pipe', () => {
    for (const deck of ofKind(arena, 'deck')) {
      for (let along = -0.5; along <= 0.5; along += 0.1) {
        for (const across of [-0.5, 0, 0.5]) {
          const { x, z } = from(deck, along * deck.length, across * deck.width);
          // The end of a bridge over lava or a pit lies on the bank. Under that there is room for nobody, and it is as solid as a wall.
          if (arena.lava ? terrainAt(arena, x, z).y > arena.lava.level : holeAt(arena, deck.x, deck.z) && !holeAt(arena, x, z)) {
            expect(deck.base - terrainAt(arena, x, z).y).toBeLessThan(bodyHeight);
            continue;
          }
          expect(deck.base - terrainAt(arena, x, z).y).toBeGreaterThan((lookOf(arena, deck).startsWith('pipe') ? bodyHeight + 0.75 : 4) - 1e-9);
        }
      }
    }
  });

  it('[R1] has no place between things that a car can fall into and not drive out of', () => {
    // Anywhere with two things no more than 2 m away, and all along the narrowest part of every gap.
    const between = [...places(arena, 60_000)].filter(({ x, z }) => {
      const close = solidsNear(arena, x, z).filter((s) => s.kind !== 'floor' && s.kind !== 'cliff' && touch(s, x, z, { y: -1e3, gx: 0, gz: 0 }, 2, 0, 1e6));
      return new Set(close.map((s) => (s.thing < 0 ? s : s.thing))).size > 1;
    });
    const spots = [...between.map(({ x, z }) => ({ x, z, yaw: x })), ...gaps(arena, 3)].filter(({ x, z }) => groundAt(arena, x, z, 100, 0).y > BOTTOM);
    if (arena !== track) expect(spots.length).toBeGreaterThan(1000);
    for (const model of [1, 3]) { // the narrowest car and the widest
      const trapped = spots.filter(({ x, z, yaw }) => {
        const c = newCar(model, x, z, yaw);
        Object.assign(c, { y: groundAt(arena, x, z, 100, 0).y + 2, grounded: false });
        return !getsAway(drive(c, {}, 1.3, arena), arena);
      });
      expect(trapped, `car ${model}`).toEqual([]);
    }
  });

  it.skipIf(arena.abyss)('[R1] has bridges whose ramps begin on the ground and end at the deck', () => {
    const decks = arena.solids.filter((s) => s.kind === 'deck' || s.kind === 'box');
    const ramps = ofKind(arena, 'ramp').filter((s) => !s.open);
    const joined = ramps.filter((r) => {
      const low = from(r, -r.length / 2);
      expect(Math.abs(r.foot - terrainAt(arena, low.x, low.z).y)).toBeLessThan(stepUpHeight);
      const top = from(r, r.length / 2 + 0.01);
      return decks.some((d) => covers(d, top.x, top.z) && Math.abs(d.height - r.height) < 1e-9);
    });
    // Two for every bridge. The test track has a ramp to jump from. On the ice there is one as well, two bridges and four gates with a
    // slope on this side of the fence, and four slopes that lead out of the pits.
    expect([joined.length, ramps.length]).toEqual(arena === track ? [4, 5] : arena === ice ? [8, 8 + 1 + 4] : [6, 6]);
  });

  it('[R1] starts everybody equally far from the middle, facing it, on free ground', () => {
    expect(arena.spawns).toHaveLength(10);
    const far = new Map([[track, 48], [moon, 46], [jupiter, 42], [mix, 45], [ice, 45]]).get(arena)!;
    for (const s of arena.spawns) {
      const { x, z, yaw } = s;
      expect(Math.hypot(x, z)).toBeCloseTo(far, 9);
      // On floors in the air, between rivers of lava and beside pits it is turned a little, to where there is a road.
      const inwards = -(x * Math.sin(yaw) + z * Math.cos(yaw)) / far;
      expect(inwards).toBeGreaterThan(arena.abyss || arena.coast ? Math.cos(66 * DEG) : 1 - 1e-9);
      const y = levelAt(arena, x, z);
      expect(overlap(arena, x, z, y, 1.5, stepUpHeight, bodyHeight)).toBeLessThan(0);
      for (const other of arena.spawns) if (other !== s) expect(Math.hypot(other.x - x, other.z - z)).toBeGreaterThan(20);
    }
  });
});

describe('Mặt Trăng', () => {
  it('[R1] gives everybody 8 m of free road at the start', () => {
    for (const { x, z, yaw } of moon.spawns) {
      const { y } = terrainAt(moon, x, z);
      expect(march(moon, { x, z, y }, yaw, 8, 1.5, stepUpHeight, bodyHeight).distance).toBe(8);
    }
  });

  it('puts things on the ground wherever they are: down in a crater or up on the ring', () => {
    const top = (look: string, which: number) => {
      const thing = arenas.moon.things.map((t, i) => ({ ...t, i })).filter((t) => t.look === look)[which];
      return { ...thing, height: moon.solids.filter((s) => s.thing === thing.i).map((s) => s.height) };
    };
    const plunger = top('plunger', 0);
    expect(plunger.height[0]).toBeCloseTo(terrainAt(moon, plunger.x, plunger.z).y + 1, 9);
    expect(plunger.height[0]).toBeLessThan(0);
    const rock = top('rock', 0);
    expect(rock.height[0]).toBeCloseTo(terrainAt(moon, rock.x, rock.z).y + 0.92 * 1.5, 9);
    expect(rock.height[0]).toBeGreaterThan(2);
  });

  it('[R2] lets every car over every bridge from a standstill, both ways, without touching anything', () => {
    const ramps = ofKind(moon, 'ramp').filter((s) => !s.open);
    for (const ramp of ramps) {
      const other = ramps.find((r) => r !== ramp && r.thing === ramp.thing)!;
      const start = from(ramp, -ramp.length / 2 - 2);
      const end = from(other, -other.length / 2);
      for (const model of ALL_CARS) {
        const c = newCar(model, start.x, start.z, ramp.yaw);
        c.y = terrainAt(moon, start.x, start.z).y;
        expect(overlap(moon, c.x, c.z, c.y, tuning.cars[model].radius, stepUpHeight, bodyHeight), `car ${model} before ${ramp.thing}`).toBeLessThan(0);
        let highest = 0;
        let crashes = 0;
        const arrived = () => (c.x - end.x) * ramp.sin + (c.z - end.z) * ramp.cos > 0;
        const time = timeUntil(arrived, () => {
          crashes += step(c, { throttle: 1 }, moon).filter((e) => e.type === 'wall').length;
          highest = Math.max(highest, c.y);
        }, 8);
        expect(time, `car ${model} over ${lookOf(moon, ramp)} ${ramp.thing}`).toBeLessThan(8);
        expect(highest).toBeGreaterThanOrEqual(ramp.height - 1e-9);
        expect(crashes).toBe(0);
      }
    }
  });
});
