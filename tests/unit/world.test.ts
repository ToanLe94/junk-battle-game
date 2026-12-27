import { describe, expect, it } from 'vitest';
import { groundAt, overlap, terrainAt, type Arena } from '../../src/game/arena';
import { createCar, groundSpeed, neutralInput, sanitizeInput, type CarInput } from '../../src/game/car';
import { control, give, has, slow } from '../../src/game/effects';
import type { SimEvent } from '../../src/game/events';
import { blink, dash, drag, impulse, jump, launch, swapCars } from '../../src/game/moves';
import { findFreeSpot } from '../../src/game/unstick';
import { createWorld, stepWorld, type World } from '../../src/game/world';
import { ALL_CARS, moon, random, track, tuning } from './helpers';

// The numbers in brackets are the acceptance criteria in design/systems/car-handling.md, section 11.

const { stepUpHeight, bodyHeight } = tuning.handling;
const ARENAS = { testTrack: track, moon };
/** One gunner, then one car that can only ram, and so on. */
const BRAWL = [0, 1, 0, 2, 0, 3, 0, 4, 0, 5];
const insideSolid = (arena: Arena, x: number, z: number, y: number, radius: number) => overlap(arena, x, z, y, radius, stepUpHeight, bodyHeight);

/** A person who keeps changing their mind and presses everything, the same way every run. */
function restlessDriver(seed: number): () => CarInput {
  const r = random(seed);
  let input = neutralInput();
  return () => {
    if (r() < 0.04) {
      input = {
        ...neutralInput(r() * 6 - 3, r() * 0.8 - 0.5), throttle: r() < 0.8 ? 1 : -1, steer: r() * 2 - 1, drift: r() < 0.3, unstick: r() < 0.1,
        attack: r() < 0.5, trap: r() < 0.2, defense: r() < 0.2, move: r() < 0.2,
      };
    }
    return input;
  };
}

/** Everything the skills of later milestones will do to cars, at random. */
function mischief(world: World, arena: Arena, r: () => number): void {
  if (r() > 0.05) return;
  const pick = () => world.cars[Math.floor(r() * world.cars.length)];
  const c = pick();
  if (!c.alive) return;
  const a = r() * 2 * Math.PI;
  const time = Math.round(r() * 120);
  const tricks = [
    () => control(c, 'root', time),
    () => control(c, 'invert', time),
    () => control(c, 'silence', time),
    () => slow(c, r(), time),
    () => give(c, 'speed', time, 1 + r(), r()),
    () => impulse(c, 25 * Math.sin(a), r() < 0.5 ? 0 : 8, 25 * Math.cos(a), 20, tuning),
    () => launch(c, 0.4 + r(), arena, tuning),
    () => jump(c, 6, 18, arena, tuning),
    () => dash(c, 8 + 12 * r(), tuning),
    () => blink(c, 12, world.cars, arena, tuning),
    () => drag(c, 6 * Math.sin(a), 6 * Math.cos(a)),
    () => swapCars(c, pick(), tuning),
  ];
  tricks[Math.floor(r() * tricks.length)]();
}

describe('unstick (R)', () => {
  it.each([track, moon])('[11] from 5000 random places on $name the new spot is always free and inside the dome', (arena) => {
    const r = random(7);
    const anywhere = (limit: number) => {
      const a = r() * 2 * Math.PI;
      const d = Math.sqrt(r()) * limit;
      return { x: d * Math.sin(a), z: d * Math.cos(a) };
    };
    let tried = 0;
    let missing = 0;
    while (tried < 5000) {
      const dome = [60, 60, 26, 12][tried % 4];
      const model = tried % 10;
      const { x, z } = anywhere(Math.min(dome + 4, 59));
      const car = createCar(0, model, tuning, x, z, r() * 6);
      car.y = groundAt(arena, x, z, terrainAt(arena, x, z).y, stepUpHeight).y;
      const { radius } = tuning.cars[model];
      if (insideSolid(arena, x, z, car.y, radius) > 0.05) continue; // collisions never leave a car this deep
      const others = Array.from({ length: 9 }, (_, i) => {
        const p = anywhere(dome);
        return createCar(i + 1, i, tuning, p.x, p.z);
      });
      tried++;
      const spot = findFreeSpot(car, [car, ...others], arena, dome, tuning);
      if (!spot) {
        if (dome === 60) missing++;
        continue;
      }
      expect(insideSolid(arena, spot.x, spot.z, spot.y, radius)).toBeLessThan(0);
      expect(Math.hypot(spot.x, spot.z) + radius).toBeLessThan(Math.max(dome, 3 + radius + 1e-9));
      for (const o of others) {
        expect(Math.hypot(o.x - spot.x, o.z - spot.z)).toBeGreaterThan(radius + tuning.cars[o.model].radius);
      }
    }
    expect(missing).toBe(0);
  });

  it('waits 0.6 s, then needs 5 s before it works again', () => {
    const world = createWorld(track, tuning, 1, [0]);
    const car = world.cars[0];
    const press = { ...neutralInput(), unstick: true };
    const moved: number[] = [];
    for (let i = 0; i < 60 * 12; i++) {
      if (stepWorld(world, [press], track, tuning).some((e) => e.type === 'unstick')) moved.push(i);
    }
    expect(moved[0]).toBe(36);
    expect(moved[1] - moved[0]).toBe(300 + 36);
    expect(car.teleports).toBe(moved.length);
  });

  it('driving off cancels it without using the cooldown', () => {
    const world = createWorld(track, tuning, 1, [0]);
    stepWorld(world, [{ ...neutralInput(), unstick: true }], track, tuning);
    expect(world.cars[0].unstickTime).toBeGreaterThan(0);
    for (let i = 0; i < 60; i++) stepWorld(world, [{ ...neutralInput(), throttle: 1 }], track, tuning);
    expect(world.cars[0]).toMatchObject({ unstickTime: 0, unstickWait: 0, teleports: 0 });
  });
});

describe('collisions between cars', () => {
  function headOn(modelA: number, modelB: number, vA: number, vB: number): { world: World; events: SimEvent[] } {
    const world = createWorld(track, tuning, 1, [modelA, modelB], 2);
    const [a, b] = world.cars;
    Object.assign(a, { x: 0, z: 40, yaw: 0, vx: 0, vz: vA });
    Object.assign(b, { x: 0, z: 40 + tuning.cars[modelA].radius + tuning.cars[modelB].radius - 0.05, yaw: 0, vx: 0, vz: vB });
    a.y = b.y = 0;
    return { world, events: stepWorld(world, [], track, tuning) };
  }

  it('a hard bump is reported with its closing speed and makes both cars slide', () => {
    const { world, events } = headOn(0, 4, 18, 0);
    const bump = events.find((e) => e.type === 'bump');
    expect(bump?.speed).toBeCloseTo(18, 0);
    expect(world.cars.every((c) => c.slipTime > 0)).toBe(true);
    // Bồn Cầu (1.0) into a parked Tủ Lạnh (1.4): the worked example in section 4.4.
    expect(world.cars[0].vz).toBeCloseTo(4.3, 0);
    expect(world.cars[1].vz).toBeCloseTo(9.8, 0);
  });

  it('following a car that drives the same way is not a hard bump', () => {
    expect(headOn(1, 4, 20, 15).events.filter((e) => e.type === 'bump')).toEqual([]);
  });

  it('heavy cars push light cars more than the other way round', () => {
    const heavy = headOn(4, 6, 15, 0).world.cars[1].vz;
    const light = headOn(6, 4, 15, 0).world.cars[1].vz;
    expect(heavy).toBeGreaterThan(light * 1.5);
  });
});

describe('the world', () => {
  it('[12] same seed and inputs give exactly the same state', () => {
    const run = () => {
      const world = createWorld(track, tuning, 99, BRAWL, 1, 'fight');
      const driver = restlessDriver(3);
      for (let i = 0; i < 3600; i++) stepWorld(world, [driver()], track, tuning);
      return JSON.stringify(world);
    };
    expect(run()).toBe(run());
  });

  it('can be saved as JSON in the middle of a fight and continued without a difference', () => {
    const world = createWorld(track, tuning, 5, BRAWL, 1, 'fight');
    const driver = restlessDriver(4);
    const busy = () => world.projectiles.length > 0 && world.mines.length > 0 && world.pairs.length > 0 && world.cars.some((c) => !c.alive);
    for (let i = 0; i < 20000 && !(i > 600 && busy()); i++) stepWorld(world, [driver()], track, tuning);
    expect(busy()).toBe(true);
    const copy: World = JSON.parse(JSON.stringify(world));
    const input = driver();
    for (let i = 0; i < 600; i++) {
      stepWorld(world, [input], track, tuning);
      stepWorld(copy, [input], track, tuning);
    }
    expect(copy).toEqual(world);
  });

  it.each([
    ['testTrack', 1, 'roam'], ['testTrack', 2, 'roam'], ['testTrack', 3, 'fight'], ['testTrack', 4, 'fight'], ['testTrack', 5, 'fight'],
    ['moon', 6, 'roam'], ['moon', 7, 'roam'], ['moon', 8, 'fight'], ['moon', 9, 'fight'], ['moon', 10, 'fight'],
  ] as const)('[13] ten cars drive on the %s for 3 minutes without breaking a rule (seed %i, bots that %s)', (id, seed, mode) => {
    const arena = ARENAS[id];
    const world = createWorld(arena, tuning, seed, mode === 'fight' ? BRAWL : ALL_CARS, 1, mode);
    const driver = restlessDriver(seed);
    const r = random(seed + 100);
    const below = world.cars.map(() => 0);
    const inside = world.cars.map(() => 0);
    const stuck = world.cars.map(() => 0);
    const worst = { outside: -Infinity, below: 0, inside: 0, stuck: 0 };
    for (let i = 0; i < 60 * 180; i++) {
      mischief(world, arena, r);
      stepWorld(world, [driver()], arena, tuning);
      world.cars.forEach((c, j) => {
        const { radius } = tuning.cars[c.model];
        if (![c.x, c.y, c.z, c.vx, c.vy, c.vz, c.yaw, c.hp, c.aimYaw].every(Number.isFinite)) throw new Error(`car ${j} is NaN at tick ${i}`);
        if (c.hp < 0 || c.hp > 135) throw new Error(`car ${j} has ${c.hp} health`);
        worst.outside = Math.max(worst.outside, Math.hypot(c.x, c.z) + radius - arena.radius);
        below[j] = c.y < groundAt(arena, c.x, c.z, c.y + 0.5, stepUpHeight).y - 0.4 ? below[j] + 1 : 0;
        inside[j] = c.alive && insideSolid(arena, c.x, c.z, c.y, radius) > 0.3 ? inside[j] + 1 : 0; // a wreck stays where it was hit
        // The first car has a driver who may hold the brake, so only bots count as stuck.
        stuck[j] = world.bots[j] && c.alive && groundSpeed(c) < 1 && !has(c, 'root') ? stuck[j] + 1 : 0;
        worst.below = Math.max(worst.below, below[j]);
        worst.inside = Math.max(worst.inside, inside[j]);
        worst.stuck = Math.max(worst.stuck, stuck[j]);
      });
    }
    expect(worst.outside).toBeLessThan(0.8);
    expect(worst.below).toBeLessThanOrEqual(2);
    expect(worst.inside).toBeLessThanOrEqual(30);
    expect(worst.stuck).toBeLessThanOrEqual(300);
  });

  it.each([
    ['testTrack', 'roam'], ['testTrack', 'fight'], ['moon', 'roam'], ['moon', 'fight'],
  ] as const)('[14] ten cars on the %s cost less than 0.1 ms per tick on average (bots that %s)', (id, mode) => {
    const arena = ARENAS[id];
    const world = createWorld(arena, tuning, 1, mode === 'fight' ? ALL_CARS.map(() => 0) : ALL_CARS, 0, mode);
    for (let i = 0; i < 1200; i++) stepWorld(world, [], arena, tuning); // warm up
    const start = performance.now();
    for (let i = 0; i < 6000; i++) stepWorld(world, [], arena, tuning);
    const perTick = (performance.now() - start) / 6000;
    console.log(`ten cars on the ${id}, ${mode}: ${perTick.toFixed(4)} ms per tick`);
    expect(perTick).toBeLessThan(0.1);
  });

  it('cleans up broken input instead of trusting it', () => {
    const dirty = { throttle: NaN, steer: 7, drift: 1, aimYaw: Infinity, aimPitch: NaN, unstick: 'yes' } as unknown as CarInput;
    expect(sanitizeInput({ ...dirty, attack: 'now' as unknown as boolean, move: true })).toEqual({ ...neutralInput(), steer: 1, move: true });
    expect(sanitizeInput({} as CarInput)).toEqual(neutralInput());
    expect(sanitizeInput({ ...neutralInput(), aimYaw: 1e300 }).aimYaw).toBeLessThanOrEqual(Math.PI);
  });
});
