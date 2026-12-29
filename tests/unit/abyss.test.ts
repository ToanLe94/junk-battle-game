import { describe, expect, it } from 'vitest';
import { BOTTOM, buildArena, castRay, firmAt, groundAt, levelAt, march, overlap, type Arena, type Solid } from '../../src/game/arena';
import { neutralInput, type CarState } from '../../src/game/car';
import { give } from '../../src/game/effects';
import type { SimEvent } from '../../src/game/events';
import { dropItem } from '../../src/game/items';
import { landingOf } from '../../src/game/mines';
import { findFreeSpot } from '../../src/game/unstick';
import { createWorld, standAt, stepWorld } from '../../src/game/world';
import { CLOUD, PLAYER_COLORS, SOOT, rgb } from '../../src/render/palette';
import { SINKS, sunk } from '../../src/render/sinking';
import { ALL_CARS, Stage, count, flat, jupiter, moon, newCar, rafts, random, spec, step, ticksUntil, timeUntil, tuning } from './helpers';
import { PAN, TOILET } from './nine';
import { Radio } from './radio';
import { Show, puffs } from './show';

// An arena without ground: floors and bridges, and what becomes of whoever leaves them. [R1] to [R3] and [R13]:
// design/systems/arenas.md, section 7.

const { stepUpHeight, bodyHeight, fallDepth } = tuning.handling;
const { creditTime, respawnDelay } = tuning.rules;
const EAST = Math.PI / 2;
const gone = (events: SimEvent[]) => events.flatMap((e) => (e.type === 'knockout' ? [e] : []));
const floorsOf = (arena: Arena) => arena.solids.filter((s) => s.kind === 'floor');

/** Car 0 stands 4 m from the edge of the southern raft and looks out over it. */
const brink = (...others: [number, number, number, number?][]) => new Stage([[TOILET, 6, 0, EAST], ...others], rafts);

describe('floors and bridges', () => {
  it('[R13] are all the ground there is: everywhere else it is deeper than anything falls', () => {
    const ground = (x: number, z: number, from = 50) => groundAt(rafts, x, z, from, stepUpHeight).y;
    expect([ground(0, 0), ground(9.9, -9.9), ground(0, 40), ground(0, 20)]).toEqual([0, 0, 2, expect.closeTo(1, 9)]);
    expect([ground(10.1, 0), ground(5, 20), ground(0, 51)]).toEqual([BOTTOM, BOTTOM, BOTTOM]);
    expect(ground(0, 40, -5)).toBe(BOTTOM); // from below the floor
    expect([levelAt(rafts, 0, 40), levelAt(rafts, 30, 0)]).toEqual([2, 0]); // what only belongs to the ground goes on beside a floor
  });

  it('[R13] have an edge: a car is only on firm ground with some floor around it', () => {
    expect([firmAt(rafts, 0, 0, 0, 5), firmAt(rafts, 8, 0, 0, 1.9), firmAt(rafts, 8, 0, 0, 2.1), firmAt(rafts, 12, 0, 0, 1)]).toEqual([true, true, false, false]);
  });

  it('[R13] shots and eyes go past them and below their bridges, and nothing stops them in between', () => {
    expect(castRay(rafts, 0, 1, 0, 1, 0, 0, 80)).toBe(Infinity); // out over the edge
    expect(castRay(rafts, 20, 5, 0, 0, -1, 0, 80)).toBe(Infinity); // straight down beside the floor
    expect(castRay(rafts, 0, 5, 0, 0, -1, 0, 80)).toBeCloseTo(5, 1);
    expect(castRay(rafts, -30, -0.5, 20, 1, 0, 0, 60)).toBe(Infinity); // lower than its low end by more than it is thick
    expect(castRay(rafts, -30, 0.8, 20, 1, 0, 0, 60)).toBeCloseTo(26.5, 1);
    expect(castRay(rafts, 8, 1, 0, 0, 0, 1, 80)).toBeCloseTo(30, 1); // the higher floor shows its side
  });

  it('[R13] let nobody through from below: a car that flies up under a bridge stays there, level or not, until it is out beside it', () => {
    for (const arena of [rafts, jupiter]) {
      for (const { ends: [p, q] } of arena.roads!.bridges) {
        const [x, z] = [(p.x + q.x) / 2, (p.z + q.z) / 2];
        const deck = arena.solids.find((s) => !s.open && Math.hypot(s.x - x, s.z - z) < 1e-6)!;
        const c = Object.assign(newCar(TOILET, x, z), { y: -12, grounded: false });
        give(c, 'fly', 600, 6);
        const highest = (ticks: number, input = {}) => Math.max(...Array.from({ length: ticks }, () => (step(c, input, arena), c.y)));
        expect(highest(120), `${arena.name}, ${deck.kind}`).toBeCloseTo(deck.base - bodyHeight, 9);
        expect(Math.hypot(c.x - x, c.z - z)).toBeLessThan(0.01); // its roof below the bridge is no bump against the side of it
        expect(highest(180, { throttle: 1, aimYaw: deck.yaw + EAST })).toBeGreaterThan(5);
      }
    }
  });

  it('[R2] every car gets over the bridge from a standstill, both ways, without a bump', () => {
    for (const model of ALL_CARS) {
      for (const [z, yaw, end] of [[5, 0, 35], [35, Math.PI, 5]] as const) {
        const c = newCar(model, 0, z, yaw);
        c.y = standAt(rafts, 0, z, tuning);
        let bumps = 0;
        const time = timeUntil(() => (c.z - end) * Math.cos(yaw) > 0, () => { bumps += count(step(c, { throttle: 1 }, rafts), 'wall'); }, 8);
        expect(time, `car ${model}`).toBeLessThan(8);
        expect([bumps, c.grounded, c.y]).toEqual([0, true, standAt(rafts, 0, end, tuning)]);
      }
    }
  });

  it('[R2] the rails of a bridge hold a car that drives along them', () => {
    const c = newCar(TOILET, 0, 20, EAST);
    c.y = 1;
    timeUntil(() => false, () => step(c, { throttle: 1 }, rafts), 3);
    expect([c.y, c.x]).toEqual([expect.closeTo(1, 1), expect.closeTo(3.5 - 0.3 - spec(c).radius, 0)]);
  });
});

describe('a car that drives off an edge', () => {
  it('[R13] falls, and is out when it is 14 m down, whatever it had left', () => {
    const s = brink();
    s.car(0).hp = 63;
    const off = s.until(() => !s.car(0).grounded, { throttle: 1 });
    expect(off).toBeLessThan(90);
    const down = s.until(() => !s.car(0).alive, { throttle: 1 });
    expect(down / 60).toBeCloseTo(Math.sqrt((2 * fallDepth) / 20), 1); // 1.2 s of free fall
    expect(s.car(0)).toMatchObject({ hp: 0, deaths: 1, knockouts: 0 });
    const last = s.events.filter((e) => e.type === 'hurt' || e.type === 'knockout');
    expect(last).toEqual([
      expect.objectContaining({ type: 'hurt', how: 'fall', by: -1, amount: 63 }), expect.objectContaining({ type: 'knockout', by: -1 }),
    ]);
    expect(gone(s.events)[0].y).toBeLessThan(-fallDepth);
    expect(gone(s.events)[0].y).toBeGreaterThan(-fallDepth - 0.5);
  });

  it('[R13] no shield saves it', () => {
    for (const effect of [{ kind: 'invulnerable', time: 600, amount: 0 }, { kind: 'shield', time: 600, amount: 500 }] as const) {
      const s = brink();
      s.car(0).effects.push({ ...effect });
      s.run(180, { throttle: 1 });
      expect(count(s.events, 'knockout'), effect.kind).toBe(1);
      expect(count(s.events, 'blocked') + count(s.events, 'absorbed')).toBe(0);
    }
  });

  it('[R13] comes back on a floor, and at its height', () => {
    const s = brink();
    s.until(() => !s.car(0).alive, { throttle: 1 });
    expect(s.until(() => s.car(0).alive)).toBe(respawnDelay);
    expect(s.car(0)).toMatchObject({ x: 0, y: 0, z: 0, grounded: true, hp: spec(s.car(0)).hp });
    for (const { x, z } of jupiter.spawns) expect(firmAt(jupiter, x, z, standAt(jupiter, x, z, tuning), 3)).toBe(true);
  });

  it('[R13] is not out at the bottom of a crater, however deep that is', () => {
    const crater = buildArena('crater', {
      name: 'crater', gravity: { value: 20, min: 0, max: 100, step: 1 }, radius: 200, spawn: { count: 1, radius: 0 },
      bowls: [{ x: 0, z: 0, radius: 90, depth: 20, lip: 0 }],
    });
    const s = new Stage([[TOILET, 0, 0]], crater);
    s.car(0).y = -20;
    s.run(30, { throttle: 1 });
    expect(s.car(0)).toMatchObject({ alive: true, grounded: true });
    expect(s.car(0).y).toBeLessThan(-fallDepth - 2);
  });
});

describe('who gets the credit for a fall', () => {
  /** Car 0 falls, and this is who has knocked it out. */
  const by = (s: Stage) => {
    s.until(() => !s.car(0).alive);
    return gone(s.events).map((e) => e.by);
  };

  it('[R13] whoever has pushed it over the edge, however gently', () => {
    const s = brink([PAN, 2, 0, EAST]);
    s.until(() => !s.car(0).grounded, {}, { throttle: 0.4 });
    expect(count(s.events, 'hurt')).toBe(0);
    expect(by(s)).toEqual([1]);
    expect([s.car(1).knockouts, s.car(0).deaths]).toEqual([1, 1]);
  });

  it('[R13] whoever has hurt it last, for 5 s, and nobody after that', () => {
    for (const [time, credit] of [[creditTime, 1], [90, 1], [30, -1]] as const) {
      const s = brink([PAN, -8, -8]);
      Object.assign(s.car(0), { x: 14, y: -0.5, grounded: false, hitBy: 1, hitTime: time });
      expect(by(s), `${time} ticks before`).toEqual([credit]);
      expect(s.car(1).knockouts).toBe(credit === 1 ? 1 : 0);
    }
  });

  it('[R13] where nobody can fall off, a push that does not hurt is nothing', () => {
    for (const [arena, credit] of [[rafts, 1], [flat, -1]] as const) {
      const s = new Stage([[TOILET, 0, 0, EAST], [PAN, -3.5, 0, EAST]], arena);
      s.run(60, {}, { throttle: 0.4 });
      expect(s.car(0).x).toBeGreaterThan(0.3);
      expect(count(s.events, 'hurt')).toBe(0);
      expect(s.car(0).hitTime > 0 ? s.car(0).hitBy : -1, arena.id).toBe(credit);
    }
  });
});

describe('what else falls', () => {
  it('[R13] a mine that misses the floor is gone, and nothing says that it lies somewhere', () => {
    const s = brink();
    s.car(0).aimPitch = 0;
    s.tap(0, 'trap');
    const [mine] = s.world.mines;
    expect(landingOf(mine, rafts, tuning)).toBeNull();
    s.until(() => s.world.mines.length === 0);
    expect(mine.y).toBeLessThan(-15);
    expect([count(s.events, 'mineSet'), count(s.events, 'mineBurst')]).toEqual([0, 0]);
  });

  it('[R13] a trap whose shot misses the floor opens nowhere', () => {
    for (const [pitch, opens] of [[-1, 1], [0, 0]]) {
      const s = new Stage([[PAN, 6, 0, EAST]], rafts);
      s.car(0).aimPitch = pitch;
      s.tap(0, 'trap');
      s.run(120);
      expect([count(s.events, 'sown'), count(s.events, 'laid'), s.world.pools.length]).toEqual([1, opens, opens]);
      expect(s.world.projectiles).toEqual([]);
    }
  });

  it('[R13] an item only comes down where there is something for it to land on', () => {
    const s = brink();
    dropItem(s.world, 0, { x: 15, y: 1, z: 0 }, 10, rafts, tuning);
    expect(s.world.items).toEqual([]);
    dropItem(s.world, 0, { x: 5, y: 1, z: 0 }, 10, rafts, tuning);
    expect(s.world.items).toMatchObject([{ x: 5, y: 0, z: 0 }]);
  });

  it('[R13] nobody is put next to an edge when they ask to be freed', () => {
    const r = random(5);
    let found = 0;
    for (let i = 0; i < 300; i++) {
      const [x, z] = [120 * r() - 60, 120 * r() - 60];
      const y = groundAt(jupiter, x, z, levelAt(jupiter, x, z), stepUpHeight).y;
      if (y === BOTTOM) continue;
      const c: CarState = { ...newCar(TOILET, x, z), y };
      const spot = findFreeSpot(c, [c], jupiter, jupiter.radius, tuning);
      if (!spot) continue;
      found++;
      expect(firmAt(jupiter, spot.x, spot.z, spot.y, spec(c).radius + 1)).toBe(true);
    }
    expect(found).toBeGreaterThan(80);
  });
});

describe('what a fall looks and sounds like', () => {
  const near = (color: readonly number[]) => (d: { color: readonly number[] }) => d.color === color;

  /** Car 1 falls while the player looks on from car 0, or the other way around. */
  const watch = (me: number) => {
    const show = new Show([[TOILET, 0, 0], [PAN, 6, 0, EAST]], rafts, me);
    ticksUntil(() => !show.car(1).alive, () => show.run(1, {}, { throttle: 1 }));
    return show;
  };

  it('[R13] goes on for a moment: nothing bursts, and the others see its light rise over the edge', () => {
    const show = watch(0);
    expect(show.sinking).toEqual([1]);
    expect(show.flashes).toEqual([]);
    expect(show.all('star')).toEqual([]);
    expect(show.draw().filter(near(rgb(SOOT)))).toEqual([]);
    const [light] = show.all('wall').filter(near(rgb(PLAYER_COLORS[1])));
    expect(light.y).toBeLessThan(-1);
    expect(light.y + light.height).toBeGreaterThan(8);
    expect(watch(1).all('wall')).toEqual([]); // whoever falls sees the clouds
  });

  it('[R13] ends in the clouds: they close over it deep below', () => {
    const show = watch(0);
    const { x, z } = show.car(1);
    const clouds = () => puffs(show).filter((d) => CLOUD.map(rgb).includes(d.color as (typeof CLOUD)[number] & never));
    show.run(Math.round(SINKS * 60) - 2);
    expect(clouds()).toEqual([]);
    show.run(6);
    expect(clouds().length).toBeGreaterThan(15);
    for (const d of clouds()) {
      expect(Math.hypot(d.x - x, d.z - z)).toBeLessThan(4);
      expect(d.y).toBeLessThan(-30);
    }
    show.run(120);
    expect(clouds()).toEqual([]);
  });

  it('[R13] what is left of the car falls on as fast as it was falling', () => {
    const s = brink();
    s.until(() => !s.car(0).alive, { throttle: 1 });
    expect(sunk(rafts, tuning, 0)).toBe(0);
    expect(sunk(rafts, tuning, 1 / 60) * 60).toBeCloseTo(-s.car(0).vy, 0);
    expect(sunk(rafts, tuning, SINKS)).toBeGreaterThan(20);
  });

  it('[R13] is heard when the clouds close over the car, and not as a wreck', () => {
    const radio = new Radio([[TOILET, 0, 0], [PAN, 6, 0, EAST]], 0, rafts);
    const cues: { tick: number; sound: string }[] = [];
    const listen = (ticks: number) => {
      for (let i = 0; i < ticks; i++) cues.push(...radio.run(1, {}, { throttle: 1 }).map(({ sound }) => ({ tick: radio.stage.world.tick, sound })));
    };
    ticksUntil(() => !radio.car(1).alive, () => listen(1));
    const out = radio.stage.world.tick;
    listen(100);
    expect(cues.filter(({ sound }) => /wreck/i.test(sound))).toEqual([]);
    expect(cues.filter(({ sound }) => sound === 'plunge')).toEqual([{ tick: expect.closeTo(out + SINKS * 60, -1), sound: 'plunge' }]);
  });
});

describe('Sao Mộc', () => {
  const floors = floorsOf(jupiter);
  /** Which floor is this, or -1. */
  const floorAt = (x: number, z: number) => floors.findIndex((f) => f.sides.every((e) => (x - e.x) * e.nx + (z - e.z) * e.nz <= 0));

  it('[R1] has seven floors, and a bridge without a step at the ends of each of its twelve links', () => {
    expect(floors).toHaveLength(7);
    const roads = jupiter.roads!.bridges;
    expect(roads).toHaveLength(12);
    for (const { a, b, ends } of roads) {
      const [from, to] = [floors[a], floors[b]];
      const long = Math.hypot(ends[1].x - ends[0].x, ends[1].z - ends[0].z);
      const [dx, dz] = [(ends[1].x - ends[0].x) / long, (ends[1].z - ends[0].z) / long];
      let y = from.height;
      for (let d = -1; d <= long + 1; d += 0.05) {
        const next = groundAt(jupiter, ends[0].x + dx * d, ends[0].z + dz * d, y, stepUpHeight).y;
        expect(Math.abs(next - y), `from floor ${a} to ${b}, ${d.toFixed(2)} m`).toBeLessThan(0.05);
        y = next;
      }
      expect(y).toBeCloseTo(to.height, 9);
    }
  });

  it('[R2] lets every car over every bridge from a standstill, both ways, without touching anything', () => {
    for (const { a, b, ends } of jupiter.roads!.bridges) {
      for (const [from, to, near, end] of [[a, b, ends[0], ends[1]], [b, a, ends[1], ends[0]]] as const) {
        const yaw = Math.atan2(end.x - near.x, end.z - near.z);
        for (const model of ALL_CARS) {
          const c = newCar(model, near.x, near.z, yaw);
          c.y = floors[from].height;
          let bumps = 0;
          const past = () => (c.x - end.x) * Math.sin(yaw) + (c.z - end.z) * Math.cos(yaw) > 1;
          const time = timeUntil(past, () => { bumps += count(step(c, { throttle: 1 }, jupiter), 'wall'); }, 8);
          expect([time < 8, bumps, floorAt(c.x, c.z)], `car ${model} from floor ${from} to ${to}`).toEqual([true, 0, to]);
        }
      }
    }
  });

  it('[R1] gives everybody 8 m of free road at the start, on firm ground, and every item 3 m of room', () => {
    for (const { x, z, yaw } of jupiter.spawns) {
      const y = standAt(jupiter, x, z, tuning);
      expect(march(jupiter, { x, z, y }, yaw, 8, 1.5, stepUpHeight, bodyHeight).distance).toBe(8);
    }
    expect(jupiter.pads).toHaveLength(8);
    for (const { x, z } of jupiter.pads) {
      const y = standAt(jupiter, x, z, tuning);
      expect([firmAt(jupiter, x, z, y, 3), overlap(jupiter, x, z, y, 3, stepUpHeight, bodyHeight) < 0]).toEqual([true, true]);
    }
  });

  it('[R13] bots get around on all of it, and hardly ever fall by themselves', () => {
    const world = createWorld(jupiter, tuning, 3, ALL_CARS, 0, 'roam');
    const seen = new Set<number>();
    let falls = 0;
    for (let i = 0; i < 3600; i++) {
      falls += count(stepWorld(world, [], jupiter, tuning), 'knockout');
      if (i % 30 === 0) for (const c of world.cars) seen.add(floorAt(c.x, c.z));
    }
    expect(falls).toBeLessThanOrEqual(2);
    expect([...seen].filter((f) => f >= 0)).toHaveLength(7);
  });

  it('[R13] a bot that fights stops at an edge, also when its enemy is on the other side of the gap', () => {
    const world = createWorld(rafts, tuning, 1, [TOILET, PAN], 1, 'fight', false);
    Object.assign(world.cars[0], { x: 40, y: 0, z: 0 });
    const still: Solid[] = floorsOf(rafts);
    expect(still).toHaveLength(2);
    for (let i = 0; i < 1200; i++) {
      Object.assign(world.cars[0], { x: 40, y: 0, z: 0, vx: 0, vy: 0, vz: 0, hp: 100 }); // hangs in the air out there
      stepWorld(world, [neutralInput()], rafts, tuning);
      expect(world.cars[1].y).toBeGreaterThan(-1);
    }
    expect(world.cars[1].alive).toBe(true);
  });

  it('is the only arena of the two that one can fall off', () => {
    expect([jupiter.abyss, moon.abyss]).toEqual([true, false]);
  });
});
