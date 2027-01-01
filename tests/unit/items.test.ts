import { describe, expect, it } from 'vitest';
import { covers, levelAt, overlap } from '../../src/game/arena';
import { MAX_CARS, groundSpeed, neutralInput, setModel, type CarInput, type CarState } from '../../src/game/car';
import { has, strongest } from '../../src/game/effects';
import { dropItem, orderItem } from '../../src/game/items';
import { haul, swapCars } from '../../src/game/moves';
import { isWhirl, openWhirl } from '../../src/game/pools';
import { BARREL_SIDE } from '../../src/game/projectiles';
import {
  ATTACK, DEFENSE, FAN, GIANT, KINDS, MOVE, RAPID, THUNDER, TRAP, type GunSkill, type HurlSkill, type MineSkill, type ShieldSkill, type SprintSkill, type Tuning,
  type WardSkill,
} from '../../src/game/tuning';
import { createWorld, stepWorld, type World } from '../../src/game/world';
import { ALL_CARS, Stage, aimAt, aimTo, count, early, flat, ice, jupiter, lay, mix, moon, openField, rafts, spec, throwTrap, track, tuning } from './helpers';

// [I1] and so on are the acceptance criteria in design/systems/items.md, section 9.

const model = (id: string) => tuning.cars.findIndex((c) => c.id === id);
const [TOILET, LAVABO, PAN, FRIDGE, WASHER, TOASTER, BLENDER] = ['toilet', 'lavabo', 'pan', 'refrigerator', 'washingMachine', 'toaster', 'blender'].map(model);
const { drops, boostTime } = tuning;
const idle = (world: { cars: CarState[] }) => world.cars.map((c) => neutralInput(c.aimYaw));

/** Only what is for the skills of whoever finds it: the traps, what strikes everybody else and what a car keeps have tests of their own (fallingTraps.test.ts, powerItems.test.ts, gear.test.ts). */
const forSkills = (world: World): World => Object.assign(world, { hazardTime: 0, powerTime: 0, supplyTime: 0, goldTime: 0 });

/** An item of this kind lands on a car right now. TRAP, DEFENSE and MOVE have the same number as their slot. */
function give(s: Stage, i: number, kind: number): void {
  dropItem(s.world, kind, s.car(i), 1, flat, tuning);
  s.run(1);
  expect(s.car(i).slots[tuning.items[kind].slot]).toMatchObject({ boost: boostTime, kind });
}

describe('items falling', () => {
  /**
   * So many cars that touch nothing, for so many seconds. Returns when how many were announced, and when how many landed: [seconds, how
   * many]. `take` may take some of what lies there away on every tick.
   */
  function rain(cars: number, seconds: number, rules: Tuning = tuning, take: (world: World) => void = () => undefined) {
    const world = forSkills(createWorld(track, rules, 7, Array.from({ length: cars }, () => TOILET), cars, 'still'));
    const announced = new Map<number, number>();
    const landed = new Map<number, number>();
    for (let i = 1; i <= 60 * seconds; i++) {
      for (const c of world.cars) Object.assign(c, { y: 100, vy: 0 });
      take(world);
      const known = world.nextItem;
      const events = stepWorld(world, idle(world), track, rules);
      if (world.nextItem > known) announced.set(i / 60, world.nextItem - known);
      if (count(events, 'landed')) landed.set(i / 60, count(events, 'landed'));
      for (const item of world.items) expect(track.pads.some((p) => p.x === item.x && p.z === item.z)).toBe(true);
      expect(new Set(world.items.map((item) => `${item.x},${item.z}`)).size).toBe(world.items.length);
    }
    return { announced: [...announced], landed: [...landed] };
  }

  it('[I1] four are announced after 2 s and land 3 s later, then one for every four cars comes every 5 s, on pads of their own', () => {
    // There are eight pads, and what lies there goes after 20 s: that makes room for more.
    expect(track.pads).toHaveLength(8);
    expect(rain(2, 27)).toEqual({
      announced: [[2, 4], [7, 1], [12, 1], [17, 1], [22, 1], [27, 1]],
      landed: [[5, 4], [10, 1], [15, 1], [20, 1], [25, 1]],
    });
    expect(rain(5, 21).announced).toEqual([[2, 4], [7, 2], [12, 2]]); // and then every pad is taken
    expect(rain(10, 21).announced).toEqual([[2, 4], [7, 3], [12, 1]]);
    expect(rain(19, 21).announced).toEqual([[2, 5], [7, 3]]);
  });

  it('[I1] where the cars have been faster than that, every wave makes it four again', () => {
    const quick = (world: World) => void (world.items = world.items.filter((item) => item.fall > 0 || item.life > drops.life - 60)); // a second after it has landed
    for (const cars of [1, 2, 4, 8]) expect(rain(cars, 22, tuning, quick).announced, `${cars}`).toEqual([2, 7, 12, 17, 22].map((t) => [t, 4]));
    expect(rain(10, 12, { ...tuning, drops: { ...drops, least: 2 } }, quick).announced).toEqual([[2, 3], [7, 3], [12, 3]]);
    // Without it there is one for every four cars, as there once was.
    const { announced, landed } = rain(2, 40, { ...tuning, drops: { ...drops, first: 360, every: 720, least: 0 } }, quick);
    expect([announced, landed]).toEqual([[[6, 1], [18, 1], [30, 1]], [[9, 1], [21, 1], [33, 1]]]);
  });

  it('[I1] traps and what strikes everybody else do not count among the four', () => {
    const world = forSkills(createWorld(track, tuning, 3, [TOILET], 1, 'still'));
    for (const [i, kind] of [KINDS.length, KINDS.length + 1, KINDS.length + 2, THUNDER].entries()) dropItem(world, kind, { x: 3 * i, y: 0, z: 9 }, 1000, track, tuning);
    const known = world.nextItem;
    for (let i = 0; i < drops.first; i++) stepWorld(world, idle(world), track, tuning);
    expect(world.nextItem - known).toBe(4);
  });

  it('[I1] of every six there is one of each kind, in a different order every match', () => {
    const orders = [1, 2, 3, 4, 5].map((seed) => {
      const world = forSkills(createWorld(track, tuning, seed, [TOILET], 1));
      const kinds: number[] = [];
      for (let known = 0; kinds.length < 24;) {
        stepWorld(world, [], track, tuning);
        for (const { id, kind } of world.items) if (id > known) kinds.push(kind);
        known = world.nextItem - 1;
        world.items = world.items.filter((item) => item.fall > 0); // there is always room for more
      }
      for (let i = 0; i < 24; i += 6) expect(kinds.slice(i, i + 6).sort((a, b) => a - b)).toEqual([...KINDS.keys(), RAPID]);
      return kinds.join(' ');
    });
    expect(new Set(orders).size).toBe(5);
  });

  it('[I2] lies there for 20 s, and none fall when they are switched off', () => {
    const s = new Stage([[TOILET, 50, 0]]);
    dropItem(s.world, TRAP, { x: 0, y: 0, z: 0 }, 1, flat, tuning);
    s.run(drops.life);
    expect(s.world.items).toHaveLength(1);
    s.run(1);
    expect(s.world.items).toEqual([]);
    expect(count(s.events, 'taken')).toBe(0);

    const off = createWorld(track, tuning, 1, [TOILET, TOILET], 2, 'still', false);
    for (let i = 0; i < 60 * 40; i++) stepWorld(off, idle(off), track, tuning);
    expect(off.nextItem).toBe(1);
  });

  it.each([track, moon, jupiter, mix, ice])('[I2] every pad on $name is free ground with room for the biggest car', (arena) => {
    const { stepUpHeight, bodyHeight } = tuning.handling;
    expect(arena.pads).toHaveLength(8);
    for (const { x, z } of arena.pads) {
      expect(overlap(arena, x, z, levelAt(arena, x, z), 3, stepUpHeight, bodyHeight)).toBeLessThan(0);
      expect(arena.solids.some((s) => s.kind !== 'floor' && covers(s, x, z))).toBe(false); // nothing overhead that it would fall through
    }
  });
});

describe('picking up', () => {
  it('[I3] happens when the edge of a car comes within 1.5 m, and not before it has landed', () => {
    const s = new Stage([[PAN, 0, 0]]);
    const edge = spec(s.car(0)).radius + drops.reach;
    dropItem(s.world, MOVE, { x: edge + 0.02, y: 0, z: 0 }, 30, flat, tuning);
    s.run(40);
    expect(s.world.items).toHaveLength(1);
    s.car(0).x += 0.04;
    s.run(1);
    expect(s.world.items).toEqual([]);

    dropItem(s.world, TRAP, s.car(0), 30, flat, tuning);
    s.run(29);
    expect(s.car(0).slots[TRAP].boost).toBe(0);
    s.run(1);
    expect(s.car(0).slots[TRAP].boost).toBe(boostTime);
  });

  it('[I3] goes to the nearest car, and never to one that is out or on a bridge above', () => {
    for (const [first, second] of [[2, -1.9], [1.9, -2]]) {
      const s = new Stage([[TOILET, first, 0], [TOILET, second, 0], [TOILET, 0, 60]]);
      dropItem(s.world, TRAP, { x: 0, y: 0, z: 0 }, 1, flat, tuning);
      s.run(1);
      expect(s.world.cars.map((c) => c.slots[TRAP].boost)).toEqual(first === 2 ? [0, boostTime, 0] : [boostTime, 0, 0]);
    }

    for (const away of [
      (c: CarState) => { c.alive = false; c.respawnTime = 1000; },
      (c: CarState) => { c.y = 4.5; },
    ]) {
      const t = new Stage([[TOILET, 0, 0]]);
      away(t.car(0));
      dropItem(t.world, TRAP, { x: 0, y: 0, z: 0 }, 1, flat, tuning);
      t.run(2);
      expect(t.world.items).toHaveLength(1);
    }
  });

  it('one that is asked for lands on a car that drives on, and never in or behind a wall', () => {
    for (const steer of [0, 1]) {
      const s = new Stage([[TOILET, 0, 0]]);
      s.run(120, { throttle: 1 });
      orderItem(s.world, MOVE, s.car(0), flat, tuning);
      s.run(20, { throttle: 1, steer });
      expect(s.car(0).slots[MOVE].boost).toBe(boostTime);
    }
    const wall = openField([{ kind: 'box', x: 0, z: 10, width: 40, length: 1, height: 6 }]);
    const s = new Stage([[TOILET, 0, 6]], wall);
    s.car(0).vz = 18;
    orderItem(s.world, MOVE, s.car(0), wall, tuning);
    expect(s.world.items[0].z).toBeGreaterThan(6);
    expect(s.world.items[0].z).toBeLessThan(9.5);
    s.car(0).alive = false;
    orderItem(s.world, MOVE, s.car(0), wall, tuning);
    expect(s.world.items).toHaveLength(1);
  });

  it('[I4] makes the skill ready at once and stronger for exactly 10 s; a second one starts the 10 s again', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    s.car(0).slots[TRAP].wait = 700;
    give(s, 0, TRAP);
    expect(s.car(0).slots[TRAP].wait).toBe(0);
    s.run(300);
    expect(s.car(0).slots[TRAP].boost).toBe(300);
    give(s, 0, TRAP);
    give(s, 0, MOVE); // another skill at the same time
    expect(s.car(0).slots.map((slot) => slot.boost)).toEqual([0, boostTime - 1, 0, boostTime]);

    // On the very last tick it still works, on the next one it does not.
    for (const [left, giant] of [[2, true], [1, false]] as const) {
      const t = new Stage([[TOILET, 0, 0]]);
      Object.assign(t.car(0).slots[ATTACK], { boost: left, kind: GIANT });
      t.run(1, { attack: true });
      expect(t.world.projectiles[0].thing).toBe(giant ? TOILET : -1);
    }
  });

  it('[I4] there are two for the attack: the one that was taken last counts, for its own 10 s', () => {
    for (const [first, second] of [[GIANT, FAN], [FAN, GIANT]]) {
      const s = new Stage([[TOILET, 0, 0]]);
      give(s, 0, first);
      s.run(400);
      give(s, 0, second);
      s.run(1, { attack: true });
      expect(s.world.projectiles.map((p) => p.thing)).toEqual(second === GIANT ? [TOILET] : Array(6).fill(-1));
      s.run(boostTime - 2);
      expect(s.car(0).slots[ATTACK].boost).toBe(1);
    }
    // Whatever is on its way already stays what it is.
    const s = new Stage([[TOILET, 0, 0]]);
    s.run(1, { attack: true });
    give(s, 0, FAN);
    expect(count(s.events, 'shot')).toBe(1);
    s.run(4);
    expect(s.events.filter((e) => e.type === 'shot').map((e) => e.together)).toEqual([1, 1]);
  });

  it('[I4] is lost with the car, goes with it in a swap, and stays when the test track hands out another car', () => {
    const s = new Stage([[TOILET, 0, 0], [FRIDGE, 40, 0]]);
    give(s, 0, FAN);
    swapCars(s.car(0), s.car(1), tuning);
    expect([s.car(0).slots[ATTACK].boost, s.car(1).slots[ATTACK].boost]).toEqual([0, boostTime]);
    setModel(s.car(1), PAN, tuning);
    expect(s.car(1).slots[ATTACK]).toMatchObject({ boost: boostTime, kind: FAN });
    s.car(1).hp = 0;
    s.run(2 + tuning.rules.respawnDelay);
    expect(s.car(1)).toMatchObject({ alive: true });
    expect(s.car(1).slots.every((slot) => slot.boost === 0)).toBe(true);
  });

  it('[I5] a car without skills borrows them, and has nothing again afterwards', () => {
    const buttons: Partial<CarInput> = { attack: true, trap: true, defense: true, move: true };
    const s = new Stage([[WASHER, 0, 0]], flat, early);
    s.run(30, buttons);
    s.run(1);
    expect(s.events).toEqual([]);
    KINDS.forEach((_, kind) => Object.assign(s.car(0).slots[tuning.items[kind].slot], { boost: 60, kind }));
    s.run(1, buttons);
    expect(s.events.map((e) => e.type)).toEqual([...Array(6).fill('shot'), 'mineThrown', 'skill', 'skill']);
    s.run(60 * 8);
    s.events.length = 0;
    s.run(60, buttons);
    expect(s.events).toEqual([]);
  });
});

// What it does apart from that is up to the car: tests/unit/strongKits.test.ts.
describe('attack: the giant thing of every car', () => {
  /** Car 0 throws one thing at car 1, which stands 14 m in front of it. Runs until just after the hit. */
  function hit(thrower: number, others: [number, number, number, number?][] = [[TOILET, 0, 14]], prepare?: (s: Stage) => void): Stage {
    const s = new Stage([[thrower, 0, 0], ...others]);
    give(s, 0, GIANT);
    prepare?.(s);
    aimAt(s, 0, 1);
    s.run(1, { attack: true });
    expect(s.world.projectiles).toHaveLength(1);
    s.until(() => count(s.events, 'smash') > 0);
    return s;
  }
  const thing = (m: number) => tuning.cars[m].boosted[GIANT] as HurlSkill;

  it('[I6] all ten throw their own one, once every 1.2 s, and it hits for its own damage', () => {
    for (const m of ALL_CARS) {
      const s = hit(m);
      expect(s.events.find((e) => e.type === 'smash')).toMatchObject({ thing: m, by: 0, car: 1 });
      expect(s.car(1).hp).toBe(100 - thing(m).damage);
      expect(s.events.find((e) => e.type === 'hurt')).toMatchObject({ how: 'thing', by: 0 });
    }
    const s = new Stage([[WASHER, 0, 0]], flat, early); // one without a gun of its own
    give(s, 0, GIANT);
    s.run(boostTime + 60, { attack: true });
    expect(count(s.events, 'shot')).toBe(9); // 0, 1.2, ... 9.6 s
    expect(new Set(ALL_CARS.map((m) => thing(m).word)).size).toBe(10);
  });

  it('[I6] is wide: it hits where an ordinary shot flies past, and breaks in the air after 45 m', () => {
    for (const [boost, hits] of [[0, 0], [boostTime, 1]]) {
      const s = new Stage([[TOILET, 0, 0], [TOILET, 2.2, 20]]);
      Object.assign(s.car(0).slots[ATTACK], { boost, kind: GIANT });
      s.run(1, { attack: true });
      s.run(40);
      expect(Math.sign(100 - s.car(1).hp)).toBe(hits);
    }
    const s = new Stage([[TOILET, 0, 0]]);
    Object.assign(s.car(0).slots[ATTACK], { boost: 60, kind: GIANT });
    s.run(1, { attack: true });
    s.run(60);
    const end = s.events.find((e) => e.type === 'smash');
    expect(end).toMatchObject({ car: -1 });
    expect(end?.type === 'smash' && end.z).toBeCloseTo(45, 5);
  });

  it('[I6] is as thick upwards as it is sideways: it hits a low car that a level shot flies over', () => {
    for (const [boost, hits] of [[0, 0], [boostTime, 1]]) {
      const s = new Stage([[TOILET, 0, 0], [LAVABO, 0, 20]]);
      Object.assign(s.car(0).slots[ATTACK], { boost, kind: GIANT });
      s.run(1, { attack: true });
      s.run(60);
      expect(count(s.events, 'hurt')).toBe(hits);
    }
  });

  it('[I6] never harms the one who threw it, not even right in front of it', () => {
    for (const m of [TOILET, TOASTER]) {
      const s = hit(m, [[FRIDGE, 0, 5]]);
      expect(Math.hypot(s.car(0).x, s.car(0).z)).toBe(0);
      expect(s.car(0)).toMatchObject({ hp: spec(s.car(0)).hp, effects: [], slipTime: 0, vx: 0, vz: 0 });
      expect(s.car(1).hp).toBe(135 - thing(m).damage);
    }
  });

  /** How far a car is from the middle of the whirl that stands at x 0, z 14. */
  const off = (c: CarState) => Math.hypot(c.x, c.z - 14);

  it('[I6] Bồn Cầu: where it breaks a whirl stands, takes everybody within 6 m off their wheels and carries them around its eye', () => {
    const s = hit(TOILET, [[TOILET, 0, 14], [TOILET, 4, 14], [TOILET, -9, 14]]);
    const { damage, blast, whirl } = thing(TOILET);
    expect(whirl).toMatchObject({ template: 'pool', radius: 6, life: 54, pull: 12, turns: 0.5, lifts: 1, blast: { area: 6, splash: 0, push: blast.push, lift: blast.lift, slip: blast.slip } });
    // The damage is done at once, to everybody the water reaches. Nobody is sent off yet.
    expect(s.world.cars.map((c) => c.hp)).toEqual([100, 100 - damage, 100 - blast.splash, 100]);
    expect(s.world.cars.map(groundSpeed)).toEqual([0, 0, 0, 0]);
    const [pool] = s.world.pools;
    expect(s.world.pools).toHaveLength(1);
    expect(pool).toMatchObject({ owner: 0, model: TOILET, slot: ATTACK, x: 0, y: 0, z: 14, age: 0 }); // under the car it broke on
    expect(isWhirl(pool)).toBe(true);
    s.run(1);
    expect([1, 2, 3].map((i) => strongest(s.car(i), 'launch')?.time)).toEqual([whirl!.life - 1, whirl!.life - 1, undefined]);
    expect([s.car(1).grounded, s.car(2).grounded, s.car(3).grounded]).toEqual([false, false, true]);
    // It goes round, and in as far as the eye. The one in the very middle goes out to there.
    const turned: number[] = [];
    let last = Math.atan2(s.car(2).x, s.car(2).z - 14);
    let high = 0;
    for (let i = 0; i < whirl!.life - 2; i++) {
      s.run(1);
      const now = Math.atan2(s.car(2).x, s.car(2).z - 14);
      turned.push(Math.atan2(Math.sin(now - last), Math.cos(now - last)));
      last = now;
      high = Math.max(high, s.car(2).y);
    }
    expect(turned.every((a) => a < 0) || turned.every((a) => a > 0)).toBe(true);
    const round = Math.abs(turned.reduce((sum, a) => sum + a, 0)) / (whirl!.turns! * 2 * Math.PI * (whirl!.life - 2) * (1 / 60));
    expect(round).toBeGreaterThan(0.97); // a little more than the clock says, because it comes closer on the way
    expect(round).toBeLessThan(1.08);
    expect(off(s.car(2))).toBeLessThan(3.2); // as far in as the eye, where the other one is in its way
    expect(off(s.car(1))).toBeGreaterThan(1.7);
    expect(off(s.car(1))).toBeLessThan(1.9);
    expect(high).toBeGreaterThan(1.5); // up, and down again just when it lets go
    expect(high).toBeLessThan(2.5);
    expect(s.world.cars.map(groundSpeed)).toEqual([0, 0, 0, 0]); // carried, not driven
    expect(s.car(3)).toMatchObject({ x: -9, z: 14, effects: [] }); // out of its reach
    expect(s.car(0)).toMatchObject({ x: 0, z: 0, effects: [] }); // never the one who threw it
    expect(count(s.events, 'blast')).toBe(0);
  });

  it('[I6] Bồn Cầu: when the whirl is over it throws them all out, away from its middle, and hurts nobody again', () => {
    const s = hit(TOILET, [[TOILET, 0, 14], [TOILET, 4, 14], [TOILET, -9, 14]]);
    const { damage, blast, whirl } = thing(TOILET);
    expect(s.until(() => count(s.events, 'blast') > 0)).toBe(whirl!.life + 1);
    expect(s.events.find((e) => e.type === 'blast')).toMatchObject({ car: 0, model: TOILET, slot: 'attack', reach: whirl!.radius, x: 0, z: 14 });
    expect(s.world.pools).toEqual([]);
    expect(s.world.cars.map((c) => c.hp)).toEqual([100, 100 - damage, 100 - blast.splash, 100]);
    expect(s.events.filter((e) => e.type === 'hurt')).toHaveLength(2);
    // Straight away from the middle, each to its own side, and both slide.
    const [a, b] = [s.car(1), s.car(2)];
    for (const c of [a, b]) {
      expect(groundSpeed(c)).toBeCloseTo(blast.push, 9);
      expect((c.vx * c.x + c.vz * (c.z - 14)) / off(c)).toBeCloseTo(blast.push, 9);
      expect(c.slipTime).toBe(blast.slip);
      expect(c.vy).toBeGreaterThan(0);
    }
    expect(a.vx * b.vx + a.vz * b.vz).toBeLessThan(0);
    expect(s.car(3)).toMatchObject({ x: -9, z: 14, vx: 0, vz: 0 }); // out of its reach
    expect(s.car(0)).toMatchObject({ x: 0, z: 0, vx: 0, vz: 0 });
    s.run(90);
    expect(off(a)).toBeGreaterThan(8);
    expect(off(b)).toBeGreaterThan(8);
  });

  it('[I6] Bồn Cầu: a car in the very middle of the whirl is carried out to its eye the way its nose points, and around; it is thrown straight out from there', () => {
    for (const yaw of [1, -2]) {
      const s = hit(TOILET, [[TOILET, 0, 14, yaw]]);
      const { blast, whirl } = thing(TOILET);
      const c = s.car(1);
      const angle = () => Math.atan2(c.x, c.z - 14);
      expect(off(c)).toBe(0);
      s.run(1);
      expect(off(c)).toBeCloseTo(whirl!.pull! / 60, 9);
      expect(angle()).toBeCloseTo(yaw, 9);
      s.until(() => count(s.events, 'blast') > 0);
      expect(off(c)).toBeGreaterThan(1.75);
      expect(off(c)).toBeLessThan(1.85);
      // Round by a little less than half a turn: half a turn a second, for the 0.9 s that the whirl stands.
      const turned = Math.abs(Math.atan2(Math.sin(angle() - yaw), Math.cos(angle() - yaw))) / (2 * Math.PI);
      expect(turned).toBeGreaterThan(0.4);
      expect(turned).toBeLessThan(0.46);
      // Out it goes, away from the middle and not where its nose points.
      expect(groundSpeed(c)).toBeCloseTo(blast.push, 9);
      expect((c.vx * c.x + c.vz * (c.z - 14)) / off(c)).toBeCloseTo(blast.push, 9);
    }
  });

  it('[I6] Bồn Cầu: a car that is hit while it stands a hair off the middle goes round like every other, and not off in the direction of that hair', () => {
    const ends = [0, 1e-3, -1e-3].map((hair) => {
      const s = hit(TOILET, [[TOILET, 0, 14, 0.5]]);
      Object.assign(s.car(1), { x: s.car(1).x + hair });
      s.until(() => count(s.events, 'blast') > 0);
      return Math.atan2(s.car(1).vx, s.car(1).vz);
    });
    for (const end of ends) expect(Math.abs(Math.atan2(Math.sin(end - ends[0]), Math.cos(end - ends[0])))).toBeLessThan(0.05);
  });

  it('[I6] Bồn Cầu: the whirl throws a light car out faster than a heavy one', () => {
    for (const m of [LAVABO, TOILET, FRIDGE]) {
      const s = hit(TOILET, [[m, 0, 14]]);
      expect(groundSpeed(s.car(1))).toBe(0);
      s.until(() => count(s.events, 'blast') > 0);
      expect(groundSpeed(s.car(1))).toBeCloseTo(thing(TOILET).blast.push / tuning.cars[m].mass, 5);
    }
  });

  it('[I6] Bồn Cầu: a car that drives into the whirl later is caught as well, and one that flies over it too', () => {
    const s = hit(TOILET, [[TOILET, 0, 14], [TOILET, 9.5, 14, -Math.PI / 2], [LAVABO, 3, 16]]);
    Object.assign(s.car(2), { vx: -18 });
    Object.assign(s.car(3), { y: 6, vy: 0, grounded: false });
    s.run(12, {}, {}, { throttle: 1 });
    expect(has(s.car(2), 'launch')).toBe(true);
    expect(has(s.car(3), 'launch')).toBe(true);
    s.until(() => count(s.events, 'blast') > 0, {}, {}, { throttle: 1 });
    for (const i of [2, 3]) expect((s.car(i).vx * s.car(i).x + s.car(i).vz * (s.car(i).z - 14)) / off(s.car(i)), `${i}`).toBeGreaterThan(8);
  });

  it('[I6] Bồn Cầu: the whirl presses nobody into a wall: a car that cannot be lifted is carried along the wall, never into it', () => {
    // A long wall 3 m beside the place where the whirl will stand, and a car between the two that nothing can take hold of.
    const walled = openField([{ kind: 'box', x: 4.6, z: 14, width: 1, length: 30, height: 4 }]);
    const s = new Stage([[TOILET, 0, 0], [TOILET, 0, 14], [FRIDGE, 2.4, 17]], walled);
    give(s, 0, GIANT);
    s.car(2).effects.push({ kind: 'steady', time: 600, amount: 0 });
    aimAt(s, 0, 1);
    s.run(1, { attack: true });
    s.until(() => count(s.events, 'smash') > 0);
    const { radius } = spec(s.car(2));
    let [deepest, moved] = [0, 0];
    const from = { x: s.car(2).x, z: s.car(2).z };
    s.until(() => {
      deepest = Math.max(deepest, overlap(walled, s.car(2).x, s.car(2).z, s.car(2).y, radius, tuning.handling.stepUpHeight, tuning.handling.bodyHeight));
      moved = Math.max(moved, Math.hypot(s.car(2).x - from.x, s.car(2).z - from.z));
      return count(s.events, 'blast') > 0;
    });
    expect(has(s.car(2), 'launch')).toBe(false);
    expect(moved).toBeGreaterThan(1.5); // it has it all the same
    expect(deepest).toBeLessThan(0.05);
  });

  it('[I6] Bồn Cầu: the whirl stands on the ground below where the thing broke, and has the number after the thing', () => {
    // In the air at the end of its flight: on the ground below.
    const s = new Stage([[TOILET, 0, 0], [PAN, 3, 80]]);
    give(s, 0, GIANT);
    Object.assign(s.car(0), { aimYaw: 0, aimPitch: 0 });
    const made = s.car(0).made;
    s.run(1, { attack: true });
    const [thrown] = s.world.projectiles;
    expect(s.car(0).made).toBe(made + 2); // one number is kept for the whirl
    s.until(() => count(s.events, 'smash') > 0);
    expect(s.world.pools).toHaveLength(1);
    expect(s.world.pools[0]).toMatchObject({ id: thrown.id + MAX_CARS, x: 0, y: 0, owner: 0, slot: ATTACK });
    expect(s.world.pools[0].z).toBeCloseTo(45 - 0.4, 1);
    // The next thing its car makes has another number.
    s.car(0).slots[ATTACK].wait = 0;
    s.run(1, { attack: true });
    expect(s.world.projectiles[0].id).toBe(thrown.id + 2 * MAX_CARS);
  });

  it('[I6] Bồn Cầu: a whirl is no trap: it takes the place of none, and none takes its place', () => {
    const s = new Stage([[PAN, 0, 0], [TOILET, 60, 60]]);
    const first = throwTrap(s, 0, 0, 12);
    s.car(0).slots[TRAP].wait = 0;
    const second = throwTrap(s, 0, 0, 16);
    // A giant toilet that a mirror has sent back breaks as the thing of the car with the mirror.
    expect(openWhirl(s.world, { id: 7000, owner: 0, model: TOILET, x: 0, y: 2, z: 30, dx: 0, dy: 0, dz: 1 }, null, flat, tuning)).toBe(true);
    expect(s.world.pools.map((p) => p.id)).toEqual([first.id, second.id, 7000 + MAX_CARS]);
    s.car(0).slots[TRAP].wait = 0;
    const third = throwTrap(s, 0, 0, 20);
    expect(s.world.pools.map((p) => p.id).sort()).toEqual([second.id, third.id, 7000 + MAX_CARS].sort());
    expect(s.world.pools.filter(isWhirl)).toHaveLength(1);
  });

  it('[I6] Bồn Cầu: over an abyss there is nothing for a whirl to stand on, and the water throws them off at once', () => {
    // Car 1 hangs in the air beside the bridge.
    const s = new Stage([[TOILET, 0, 0], [TOILET, 8, 14]], rafts);
    give(s, 0, GIANT);
    Object.assign(s.car(1), { y: 1.5, vy: 0, grounded: false });
    aimAt(s, 0, 1);
    s.run(1, { attack: true });
    s.until(() => {
      Object.assign(s.car(1), { y: 1.5, vy: 0 });
      return count(s.events, 'smash') > 0;
    });
    expect(s.events.find((e) => e.type === 'smash')).toMatchObject({ car: 1 });
    expect(s.world.pools).toEqual([]);
    expect(groundSpeed(s.car(1))).toBeCloseTo(thing(TOILET).blast.push, 5);
    expect(s.car(1).hitBy).toBe(0);
    // On the bridge it opens as anywhere.
    const t = new Stage([[TOILET, 0, 0], [TOILET, 0, 14]], rafts);
    t.run(30);
    give(t, 0, GIANT);
    aimAt(t, 0, 1);
    t.run(1, { attack: true });
    t.until(() => count(t.events, 'smash') > 0);
    expect(t.world.pools).toHaveLength(1);
    expect(groundSpeed(t.car(1))).toBeLessThan(1);
  });

  it('[I6] Bồn Cầu: whoever gets into the whirl in its last moment is not lifted any more, nor safe from the next trap for it, but thrown out all the same', () => {
    const { blast, whirl } = thing(TOILET);
    for (const [left, lifted] of [[20, true], [8, false], [3, false]] as const) {
      const s = new Stage([[TOILET, 0, 0], [TOILET, 60, 60]]);
      openWhirl(s.world, { id: 7000, owner: 0, model: TOILET, x: 0, y: 1, z: 14, dx: 0, dy: 0, dz: 1 }, null, flat, tuning);
      s.run(whirl!.life - left);
      Object.assign(s.car(1), { x: 3, z: 14 });
      s.run(1);
      expect(has(s.car(1), 'launch'), `${left} ticks before its end`).toBe(lifted);
      s.until(() => s.world.pools.length === 0);
      expect(has(s.car(1), 'steady'), `${left} ticks before its end`).toBe(lifted);
      expect(groundSpeed(s.car(1))).toBeCloseTo(blast.push, 5);
    }
  });

  it('[I6] Bồn Cầu: a whirl that stands on a bridge has whoever is up there, and not who drives below it', () => {
    const bridge = openField([{ kind: 'bridge', x: 0, z: 0, width: 8, length: 12, height: 4.6, thick: 0.6, rampAngle: 24.5 }]);
    const s = new Stage([[PAN, 80, 80], [TOILET, 0, 0.5], [TOILET, 1, 2]], bridge);
    Object.assign(s.car(2), { y: 4.6 });
    expect(openWhirl(s.world, { id: 7000, owner: 0, model: TOILET, x: 0, y: 6, z: 0, dx: 0, dy: -1, dz: 0 }, null, bridge, tuning)).toBe(true);
    expect(s.world.pools[0].y).toBeCloseTo(4.6, 9);
    s.run(3);
    expect([has(s.car(1), 'launch'), has(s.car(2), 'launch')]).toEqual([false, true]);
    expect(s.car(1)).toMatchObject({ x: 0, z: 0.5 });
  });

  it('[I6] what holds a car for a while hauls it along a wall and away from it, and never deeper into it than it is', () => {
    const { radius } = tuning.cars[TOILET];
    const walled = openField([{ kind: 'box', x: 3, z: 0, width: 1, length: 30, height: 4 }]);
    const { stepUpHeight, bodyHeight } = tuning.handling;
    for (const deep of [0, 0.1]) { // side by side with the wall, and pressed into it a little, as a bump may leave a car
      const x = 2.5 - radius + deep;
      const hauled = (vx: number, vz: number) => {
        const c = { ...new Stage([[TOILET, x, 0]], walled).car(0) };
        haul(c, vx, vz, walled, tuning);
        expect(overlap(walled, c.x, c.z, c.y, radius, stepUpHeight, bodyHeight)).toBeLessThan(deep + 1e-9);
        return [c.x - x, c.z];
      };
      expect(hauled(6, 6), `${deep} m deep`).toEqual([0, expect.closeTo(0.1, 9)]);
      expect(hauled(6, 0), `${deep} m deep`).toEqual([0, 0]);
      expect(hauled(-6, 6), `${deep} m deep`).toEqual([expect.closeTo(-0.1, 9), expect.closeTo(0.1, 9)]);
    }
  });

  it('[I6] when it breaks in the air it only does harm to whoever is near that spot', () => {
    const s = new Stage([[TOASTER, 0, 0], [TOILET, 5, 45], [TOILET, 12, 45]]);
    give(s, 0, GIANT);
    s.run(1, { attack: true });
    s.run(60);
    expect(s.world.cars.map((c) => c.hp)).toEqual([95, 100 - thing(TOASTER).blast.splash, 100]);
  });

  it('[I6] a closed lid stops the damage and the effect of every one of them, but not the push', () => {
    for (const m of ALL_CARS) {
      const s = hit(m, undefined, ({ world }) => world.cars[1].effects.push({ kind: 'invulnerable', time: 600, amount: 0 }));
      if (thing(m).whirl) s.until(() => count(s.events, 'blast') > 0); // the whirl cannot lift it either, but throws it out at the end
      expect(s.car(1).hp).toBe(100);
      expect(s.car(1).effects.map((e) => e.kind)).toEqual(['invulnerable']);
      expect(groundSpeed(s.car(1)) > 1).toBe(thing(m).blast.push > 0);
    }
  });
});

describe('attack: a cone of shots', () => {
  /** One pull of the trigger, straight ahead. */
  function volley(others: [number, number, number, number?][] = []): Stage {
    const s = new Stage([[TOILET, 0, 0], ...others]);
    give(s, 0, FAN);
    if (others.length) aimAt(s, 0, 1);
    s.run(1, { attack: true });
    return s;
  }

  it('[I16] six shots leave at once, one where the driver aims and five around it, 12 degrees wide and a third as high', () => {
    const s = volley();
    // What flies to the right comes out of the right barrel, and the two in the middle take one each.
    expect(s.events.filter((e) => e.type === 'shot')).toMatchObject([0, 1, 1, 1, 0, 0].map((barrel) => ({ car: 0, barrel, together: 6 })));
    const angles = s.world.projectiles.map((p) => [Math.atan2(p.dx, p.dz), Math.asin(p.dy)].map((a) => (a * 180) / Math.PI));
    expect(angles[0]).toEqual([0, 0]);
    const [right, up] = [angles.map((a) => a[0]), angles.map((a) => a[1])];
    for (const list of [right, up]) expect(list.reduce((a, b) => a + b)).toBeCloseTo(0, 6); // it does not pull to one side
    expect(Math.max(...right)).toBeCloseTo(12 * Math.sin((72 * Math.PI) / 180), 6);
    expect(Math.min(...right)).toBeCloseTo(-Math.max(...right), 6);
    expect(Math.max(...up)).toBeCloseTo(4, 6);
    // Nothing crosses over: what goes left starts on the left.
    for (const p of s.world.projectiles) expect(p.x - p.dx * p.flown).toBeCloseTo(BARREL_SIDE * Math.sign(Math.round(p.dx * 100)), 9);
    expect(s.world.projectiles.every((p) => p.thing === -1 && p.damage === 7 && p.owner === 0)).toBe(true);
  });

  it('[I16] once a second for as long as the button is held', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    give(s, 0, FAN);
    const at: number[] = [];
    for (let i = 0; i < 200; i++) if (count(s.run(1, { attack: true }), 'shot') === 6) at.push(i);
    expect(at).toEqual([0, 60, 120, 180]);
  });

  it('[I16] hurts more the closer it is: all six hit at 6 m, four at 11 m, two at 20 m, one at 44 m', () => {
    for (const [z, hits] of [[6, 6], [11, 4], [20, 2], [44, 1]]) {
      const s = volley([[TOILET, 0, z]]);
      s.run(60);
      expect((100 - s.car(1).hp) / 7, `at ${z} m`).toBe(hits);
    }
    // It covers what one shot would miss: two cars side by side.
    const s = volley([[TOILET, 0, 12], [TOILET, 2.7, 12]]);
    s.run(60);
    expect(s.car(1).hp).toBeLessThan(100);
    expect(s.car(2).hp).toBeLessThan(100);
  });

  it('[I16] a car without skills borrows it with the gun of Bồn Cầu', () => {
    expect(early.cars[WASHER].kit).toBeNull();
    expect(early.cars[WASHER].boosted[FAN]).toEqual(tuning.cars[TOILET].boosted[FAN]);
  });
});

describe('trap, defense and move', () => {
  it('[I7] a giant mine: three times as big, reaches 5.5 m, 16 damage, roots for 2.1 s, ready again after 3.6 s', () => {
    const s = new Stage([[TOILET, 0, 0], [PAN, 60, 60]]);
    give(s, 0, TRAP);
    aimTo(s, 0, 0, 0, 12);
    s.tap(0, 'trap');
    const [mine] = s.world.mines;
    expect(mine).toMatchObject({ size: 3, damage: 16, root: 126 });
    expect(mine.reach).toBeCloseTo(5.5, 9);
    expect(s.car(0).slots[TRAP].wait).toBe(216 - 1);
    s.until(() => !mine.flying);
    expect(mine.z).toBeCloseTo(12, 1);
    s.run(tuning.rules.mineArmTime);
    Object.assign(s.car(1), { x: mine.x + spec(s.car(1)).radius + 5.52, z: mine.z });
    s.run(1);
    expect(s.car(1).hp).toBe(105); // not yet
    Object.assign(s.car(1), { x: mine.x + spec(s.car(1)).radius + 5.48, z: mine.z });
    s.run(1);
    expect(s.car(1).hp).toBe(105 - 16);
    expect(has(s.car(1), 'root')).toBe(true);
    // A shot 3 m above the ground hits a giant one, and flies over an ordinary one and one twice as big.
    for (const [size, bursts] of [[3, 1], [2, 0], [1, 0]]) {
      const t = new Stage([[TOILET, 0, -12], [PAN, 60, 60]]);
      lay(t, { owner: 1, reach: 1, size });
      t.car(0).aimPitch = Math.atan2(3 - 3.25, 12);
      t.run(1, { attack: true });
      t.run(5);
      expect(count(t.events, 'mineBurst')).toBe(bursts);
    }
    // Used up once the item is over: the next one is small again.
    s.run(boostTime);
    s.car(0).slots[TRAP].wait = 0;
    s.tap(0, 'trap');
    expect(s.world.mines[0]).toMatchObject({ size: 1, damage: 8 });
    expect((tuning.cars[TOILET].kit![TRAP] as MineSkill).reach).toBe(1.5);
  });

  it('[I7] in the air a giant mine is wider too: it runs into a car that an ordinary one flies past', () => {
    for (const giant of [false, true]) {
      const s = new Stage([[TOILET, 0, 0], [PAN, 0, 10]]);
      s.car(1).x = spec(s.car(1)).radius + 0.75;
      if (giant) give(s, 0, TRAP);
      aimTo(s, 0, 0, 0, 20);
      s.tap(0, 'trap');
      s.until(() => !s.world.mines.some((m) => m.flying));
      expect(count(s.events, 'mineBurst'), giant ? 'giant' : 'ordinary').toBe(giant ? 1 : 0);
    }
  });

  it('[I8] the ball of water: nothing hurts the car for 3 s, and shots fly back and hurt whoever fired them', () => {
    const s = new Stage([[TOILET, 0, 0], [TOILET, 0, 20, Math.PI]]);
    give(s, 0, DEFENSE);
    s.tap(0, 'defense');
    aimAt(s, 1, 0);
    s.run(1, {}, { attack: true });
    s.run(60);
    expect(count(s.events, 'mirrored')).toBe(2);
    expect([s.car(0).hp, s.car(1).hp]).toEqual([100, 90]);
    expect(s.events.filter((e) => e.type === 'hurt')).toMatchObject([{ car: 1, by: 0 }, { car: 1, by: 0 }]);
    expect(62 + s.until(() => !has(s.car(0), 'invulnerable'))).toBe(180);
    expect(has(s.car(0), 'mirror')).toBe(false);
    expect(s.car(0).slots[DEFENSE].wait).toBe(Math.round(16 * 60 * 0.3));
  });

  it('[I8] the ball of water throws out whoever comes within 2.2 m, the lighter the further, and hurts nobody', () => {
    const { near = 0, reach = 0, fling = 0, lift = 0, slip = 0, duration } = tuning.cars[TOILET].boosted[DEFENSE] as WardSkill;
    for (const m of [LAVABO, TOILET, FRIDGE]) {
      const edges = spec({ model: TOILET } as CarState).radius + tuning.cars[m].radius;
      const s = new Stage([[TOILET, 0, 0], [m, edges + near - 0.05, 0], [m, 0, -(edges + reach + 0.05)]]);
      give(s, 0, DEFENSE);
      s.tap(0, 'defense');
      expect(s.events.filter((e) => e.type === 'tossed')).toMatchObject([{ car: 1, by: 0 }]);
      expect(s.car(1)).toMatchObject({ grounded: false, slipTime: slip, vz: 0 });
      expect(s.car(1).vx).toBeCloseTo(fling / tuning.cars[m].mass, 9);
      expect(s.car(1).vy).toBeGreaterThan(lift / tuning.cars[m].mass - 1);
      s.run(duration + 60);
      expect(count(s.events, 'tossed')).toBe(1);
      expect(s.car(1).x - edges - near).toBeGreaterThan({ [LAVABO]: 18, [TOILET]: 13, [FRIDGE]: 9 }[m]!);
      expect(s.car(2)).toMatchObject({ x: 0, z: -(edges + reach + 0.05), vz: 0, hp: tuning.cars[m].hp }); // a hand's breadth too far away to be drawn in
      expect(s.car(1).hp).toBe(tuning.cars[m].hp);
      expect(s.events.some((e) => e.type === 'hurt' || e.type === 'blocked')).toBe(false);
      expect(s.car(0)).toMatchObject({ x: 0, z: 0, vx: 0, vz: 0 });
    }
    // The ordinary lid leaves them where they are.
    const t = new Stage([[TOILET, 0, 0], [LAVABO, 2.6, 0]]);
    t.tap(0, 'defense');
    t.run(60);
    expect(count(t.events, 'tossed')).toBe(0);
    expect(t.car(1)).toMatchObject({ x: 2.6, vx: 0 });
  });

  it('[I8] the ball of water draws in whoever stands within 6 m of it, wherever that is, and then throws them out: without hurting them', () => {
    const { near = 0, reach = 0, pull = 0, duration } = tuning.cars[TOILET].boosted[DEFENSE] as WardSkill;
    expect([reach, pull]).toEqual([6, 7]);
    const tornado = tuning.cars[BLENDER].boosted[DEFENSE] as ShieldSkill;
    expect([tornado.reach! > reach, tornado.pull! > pull]).toEqual([true, true]); // drawing in is what Máy Xay does best
    for (const m of [LAVABO, TOILET, FRIDGE]) {
      const edges = tuning.cars[TOILET].radius + tuning.cars[m].radius;
      for (let k = 0; k < 12; k++) {
        const [angle, from] = [0.4 + (k * Math.PI) / 6, near + 0.2 + ((k * 5) % 12) * ((reach - near - 0.3) / 11)];
        const s = new Stage([[TOILET, -16.3, 41.7], [m, -16.3 + (edges + from) * Math.sin(angle), 41.7 + (edges + from) * Math.cos(angle), k]]);
        give(s, 0, DEFENSE);
        const gap = () => Math.hypot(s.car(1).x - s.car(0).x, s.car(1).z - s.car(0).z) - edges;
        s.tap(0, 'defense');
        expect(gap()).toBeCloseTo(Math.max(near, from - pull / 60), 1); // on its way in, without a speed of its own
        s.run(Math.ceil((from - near) / (pull / 60)) + 2);
        expect(count(s.events, 'tossed'), `${m} ${k}: from ${from.toFixed(2)} m`).toBe(1);
        s.run(duration);
        expect(gap(), `${m} ${k}`).toBeGreaterThan(reach + 1);
        expect(s.car(1).hp).toBe(tuning.cars[m].hp);
      }
    }
  });

  it('[I8] the ball of water: a car that rushes at it at full speed never gets to touch it, and one above or below is left alone', () => {
    const { near = 0, fling = 0 } = tuning.cars[TOILET].boosted[DEFENSE] as WardSkill;
    for (const m of [LAVABO, FRIDGE]) {
      const edges = tuning.cars[TOILET].radius + tuning.cars[m].radius;
      const s = new Stage([[TOILET, 0, 0], [m, 40, 0, -Math.PI / 2]]);
      give(s, 0, DEFENSE);
      s.run(140, {}, { throttle: 1 });
      s.tap(0, 'defense');
      let nearest = Infinity;
      let fastest = 0;
      for (let i = 0; i < 100; i++) {
        s.run(1, {}, { throttle: 1 });
        nearest = Math.min(nearest, s.car(1).x - edges);
        fastest = Math.max(fastest, s.car(1).vx);
      }
      expect(nearest).toBeGreaterThan(near - 1);
      expect(fastest).toBeCloseTo(fling / tuning.cars[m].mass, 0); // whatever it came with is gone
      expect(count(s.events, 'bump')).toBe(0);
      expect(s.car(0)).toMatchObject({ x: 0, z: 0, hp: 100 });
    }
    // It moves with the car: whoever stands in the way of a fast one is thrown ahead of it, faster than it comes.
    const u = new Stage([[TOILET, 0, 0], [TOILET, 0, 60]]);
    give(u, 0, DEFENSE);
    u.run(120, { throttle: 1 });
    u.tap(0, 'defense');
    u.until(() => count(u.events, 'tossed') > 0, { throttle: 1 });
    expect(u.car(1).vz).toBeGreaterThan(u.car(0).vz + fling - 0.5);
    u.run(60, { throttle: 1 });
    expect(count(u.events, 'bump')).toBe(0);
    // On a bridge above it, or in the air: nothing.
    const t = new Stage([[TOILET, 0, 0], [TOILET, 2.6 + near - 0.5, 0]]);
    give(t, 0, DEFENSE);
    t.tap(0, 'defense');
    t.car(1).vx = 0;
    const v = new Stage([[TOILET, 0, 0], [TOILET, 2.6 + near - 0.5, 0]]);
    give(v, 0, DEFENSE);
    Object.assign(v.car(1), { y: 4, vy: 0, grounded: false });
    v.tap(0, 'defense');
    expect(count(v.events, 'tossed')).toBe(0);
    expect(count(t.events, 'tossed')).toBe(1);
  });

  it('[I8] the ball of water: whoever drives off fast enough as it is, is left alone. How fast that is counts from the ball, not from the ground', () => {
    const { near = 0, fling = 0 } = tuning.cars[TOILET].boosted[DEFENSE] as WardSkill;
    const { radius } = tuning.cars[TOILET];
    const gap = 1;
    expect(gap).toBeLessThan(near);
    const EAST = Math.PI / 2;
    for (const [speed, thrown] of [[0.1, true], [0.45, true], [0.55, false], [0.9, false]] as const) {
      const s = new Stage([[TOILET, 0, 0], [TOILET, 2 * radius + gap, 0, EAST]]);
      give(s, 0, DEFENSE);
      s.car(1).vx = speed * fling;
      s.tap(0, 'defense');
      expect(count(s.events, 'tossed'), `${speed}`).toBe(thrown ? 1 : 0);
      if (thrown) expect(s.car(1).vx, `${speed}`).toBeGreaterThan(fling - 1e-9);
      else expect(s.car(1), `${speed}`).toMatchObject({ grounded: true, slipTime: 0 });
    }
    // The ball comes up behind a car that drives as fast as it does. Seen from the ground that one is leaving, seen from the ball it stands still.
    const s = new Stage([[TOILET, 0, 0], [TOILET, 0, 2 * radius + gap]]);
    give(s, 0, DEFENSE);
    s.car(0).vz = s.car(1).vz = 0.9 * fling;
    s.run(2, { defense: true, throttle: 1 }, { throttle: 1 });
    const [toss] = s.events.filter((e) => e.type === 'tossed');
    expect(toss).toMatchObject({ car: 1, by: 0 });
    expect(s.car(1).vz - s.car(0).vz).toBeGreaterThan(fling - 0.5);
    // It is seen and heard where the ball has touched the car: at its near side, and not in its middle.
    const [me, other] = [s.car(0), s.car(1)];
    expect(toss.type === 'tossed' && toss.z - me.z).toBeLessThan(other.z - me.z - radius + 0.5);
    expect(toss.type === 'tossed' && toss.z - me.z).toBeGreaterThan(radius);
  });

  it('[I8] throws a mine back to where its owner is by then, and it is a mine of the car with the lid from there on', () => {
    const s = new Stage([[TOILET, 0, 0], [TOILET, 0, 20, Math.PI]]);
    give(s, 0, DEFENSE);
    s.tap(0, 'defense');
    aimAt(s, 1, 0);
    s.tap(1, 'trap');
    s.until(() => count(s.events, 'mirrored') > 0);
    expect(s.world.mines).toHaveLength(1);
    expect(s.world.mines[0]).toMatchObject({ owner: 0, flying: true });
    s.until(() => s.world.mines.length === 0);
    expect(s.events.find((e) => e.type === 'mineBurst')).toMatchObject({ owner: 0, caught: 1 });
    expect([s.car(0).hp, s.car(1).hp]).toEqual([100, 92]);
    expect(has(s.car(1), 'root')).toBe(true);
  });

  it('[I8] sends a giant thing back too, and follows a shooter who has driven on', () => {
    const s = new Stage([[TOILET, 0, 0], [FRIDGE, 0, 25, Math.PI]]);
    give(s, 0, DEFENSE);
    give(s, 1, GIANT);
    s.tap(0, 'defense');
    aimAt(s, 1, 0);
    s.run(1, {}, { attack: true });
    s.car(1).x += 9;
    s.run(90);
    expect(s.events.find((e) => e.type === 'smash')).toMatchObject({ thing: FRIDGE, by: 0, car: 1 });
    expect(s.car(1).hp).toBe(135 - (tuning.cars[FRIDGE].boosted[GIANT] as HurlSkill).damage);
    expect(s.car(0).hp).toBe(100);
  });

  it('[I8] an item that arrives while an ordinary lid is closed makes the wait after it short', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    s.tap(0, 'defense');
    s.run(30);
    give(s, 0, DEFENSE);
    s.run(60);
    expect(has(s.car(0), 'invulnerable')).toBe(false);
    expect(s.car(0).slots[DEFENSE].wait).toBeLessThanOrEqual(288);
    expect(s.car(0).slots[DEFENSE].wait).toBeGreaterThan(280);
  });

  it('[I9] runs even faster, and again after a fifth of the wait', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    give(s, 0, MOVE);
    s.tap(0, 'move');
    s.run(178, { throttle: 1 });
    expect(groundSpeed(s.car(0))).toBeCloseTo(1.8 * 1.15 * 18, 1);
    s.run(1);
    expect(s.car(0).slots[MOVE]).toMatchObject({ active: 0, wait: Math.round(9 * 60 * 0.2) });
  });

  it('[I9] and nobody sees it for those 3 s: it is hidden while it runs, shoots and uses its other skills, and can be hit all the same', () => {
    const s = new Stage([[TOILET, 0, 0], [TOILET, 0, 30, Math.PI]]);
    give(s, 0, MOVE);
    expect(has(s.car(0), 'cloak')).toBe(false);
    s.tap(0, 'move');
    expect(strongest(s.car(0), 'cloak')?.time).toBe(180 - 1);
    // Shooting, the trap and the lid do not bring it back.
    aimAt(s, 0, 1);
    s.run(1, { attack: true, trap: true, defense: true });
    s.run(30, { attack: true });
    expect(has(s.car(0), 'cloak')).toBe(true);
    expect(s.world.mines).toHaveLength(1);
    expect(has(s.car(0), 'invulnerable')).toBe(true);
    expect(s.car(1).hp).toBeLessThan(100);
    // Nor does a hit, which hurts as always once the lid is open again.
    s.run(90);
    expect(has(s.car(0), 'invulnerable')).toBe(false);
    aimAt(s, 1, 0);
    s.run(1, {}, { attack: true });
    s.run(30);
    expect(s.car(0).hp).toBeLessThan(100);
    expect(has(s.car(0), 'cloak')).toBe(true);
    s.until(() => !has(s.car(0), 'cloak'));
    expect(s.world.tick).toBe(1 + 1 + 180); // the item, the press, and three seconds
    expect(has(s.car(0), 'speed')).toBe(false);
    // Without the item it only runs.
    const t = new Stage([[TOILET, 0, 0]]);
    t.tap(0, 'move');
    expect(t.car(0).effects.map((e) => e.kind)).toEqual(['speed']);
  });

  it('[I9] what began while the item lasted also ends that way', () => {
    const s = new Stage([[WASHER, 0, 0]], flat, early); // it has no skills
    Object.assign(s.car(0).slots[MOVE], { boost: 30, kind: MOVE });
    s.tap(0, 'move');
    s.run(170, { throttle: 1 });
    expect(s.car(0).slots[MOVE].boost).toBe(0);
    expect(groundSpeed(s.car(0))).toBeCloseTo(1.8 * 1.15 * spec(s.car(0)).topSpeed, 1);
    s.run(9, { throttle: 1 });
    expect(s.car(0).slots[MOVE]).toMatchObject({ active: 0, wait: 108 });
    expect(s.car(0).effects).toEqual([]);
    s.car(0).slots[MOVE].wait = 0;
    s.tap(0, 'move');
    expect(s.car(0).effects).toEqual([]); // it was only borrowed
  });

  it('what every item does for Bồn Cầu, in whole ticks', () => {
    const [, trap, ward, sprint, fan] = tuning.cars[TOILET].boosted as unknown as [HurlSkill, MineSkill, WardSkill, SprintSkill, GunSkill];
    expect(trap).toMatchObject({ template: 'mine', cooldown: 216, root: 126, size: 3, reach: 5.5 });
    expect(ward).toMatchObject({ template: 'ward', duration: 180, cooldown: 288, mirror: 1, near: 2.2, fling: 20, lift: 4, slip: 48, pull: 7, reach: 6 });
    expect(ward).not.toHaveProperty('grind');
    expect(sprint).toMatchObject({ template: 'sprint', duration: 180, cooldown: 108, cloak: 1 });
    expect(tuning.cars[TOILET].kit![MOVE]).not.toHaveProperty('cloak');
    expect(tuning.cars[TOILET].kit![DEFENSE]).not.toHaveProperty('near');
    expect(sprint.speed).toBeCloseTo(1.8 * 1.15, 9);
    expect(fan).toMatchObject({ template: 'gun', shots: 6, damage: 7, cooldown: 60 });
    expect(fan.spread).toBeCloseTo((12 * Math.PI) / 180, 9);
  });
});

describe('bots and items', () => {
  it('[I10] a bot that fights goes for about half of the items near it and gets them, whether it has skills or not', () => {
    for (const m of [TOILET, LAVABO, WASHER]) {
      let wanted = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const world = createWorld(track, tuning, seed, [TOILET, m], 1, 'fight', false);
        const near = track.pads.filter((p) => Math.hypot(p.x - world.cars[1].x, p.z - world.cars[1].z) < 55);
        dropItem(world, seed % KINDS.length, { ...near[seed % near.length], y: 0 }, drops.warning, track, tuning);
        let taken = false;
        for (let i = 0; i < drops.warning + drops.life && !taken; i++) {
          world.cars[0].hp = 100;
          const events = stepWorld(world, idle(world), track, tuning);
          if (i === 0 && world.bots[1]!.item < 0) break;
          taken = events.some((e) => e.type === 'taken' && e.car === 1);
        }
        if (world.bots[1]!.news && taken) wanted++;
        else expect(world.bots[1]!.item).toBe(-1);
      }
      expect(wanted).toBeGreaterThan(12);
      expect(wanted).toBeLessThan(28);
    }
  });

  it('[I10] one that comes past at full speed slows down for an item instead of driving circles around it', () => {
    for (const [x, z] of [[6, 3], [-6, 3], [9, 0], [-9, 6], [7, -4]]) {
      const world = createWorld(flat, tuning, 1, [TOILET, FRIDGE], 1, 'fight', false);
      Object.assign(world.cars[0], { x: 0, z: 500 });
      const bot = world.cars[1];
      Object.assign(bot, { x: 0, z: 0, yaw: 0, vz: 15 });
      dropItem(world, MOVE, { x, y: 0, z }, 1, flat, tuning);
      Object.assign(world.bots[1]!, { item: 1, news: 1, targetX: x, targetZ: z, way: Math.atan2(x, z) });
      let time = 0;
      while (world.items.length > 0 && time < 60 * 20) {
        stepWorld(world, idle(world), flat, tuning);
        time++;
      }
      expect(time / 60, `item at ${x}, ${z}`).toBeLessThan(3.5);
    }
  });

  it('[I10] one without skills shoots once it has something to shoot with', () => {
    for (const seed of [2, 3]) {
      const world = createWorld(track, early, seed, [TOILET, WASHER], 1, 'fight', false);
      let shots = 0;
      for (let i = 0; i < 60 * 30; i++) {
        world.cars[0].hp = 100;
        if (i === 60 * 10) Object.assign(world.cars[1].slots[ATTACK], { boost: boostTime, kind: seed % 2 ? GIANT : FAN });
        for (const e of stepWorld(world, idle(world), track, early)) {
          if (e.type !== 'shot') continue;
          shots++;
          expect(i).toBeGreaterThanOrEqual(60 * 10);
          expect(i).toBeLessThan(60 * 20);
        }
      }
      expect(shots).toBeGreaterThan(2);
    }
  });

  it('[I10] targets and those that only drive around do not go for items', () => {
    for (const mode of ['still', 'roam'] as const) {
      const world = createWorld(track, tuning, 3, [TOILET, TOILET], 1, mode);
      for (let i = 0; i < 60 * 60; i++) stepWorld(world, idle(world), track, tuning);
      expect(world.bots[1]).toMatchObject({ item: -1 });
    }
  });
});

describe('a wall between', () => {
  it('stops a giant thing, which breaks there', () => {
    const wall = openField([{ kind: 'box', x: 0, z: 10, width: 40, length: 1, height: 6 }]);
    const s = new Stage([[PAN, 0, 0], [TOILET, 0, 20]], wall);
    Object.assign(s.car(0).slots[ATTACK], { boost: 60, kind: GIANT });
    s.run(1, { attack: true });
    s.run(60);
    const end = s.events.find((e) => e.type === 'smash');
    expect(end).toMatchObject({ car: -1 });
    expect(end?.type === 'smash' && end.z).toBeCloseTo(9.5, 1);
    expect(s.car(1).hp).toBe(100);
  });
});
