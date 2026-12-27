import { describe, expect, it } from 'vitest';
import { groundAt, overlap } from '../../src/game/arena';
import { groundSpeed, type CarInput, type CarState } from '../../src/game/car';
import { collideCars, stepPairs, type RamPair } from '../../src/game/collide';
import { control, give, has, slow, stepEffects } from '../../src/game/effects';
import type { SimEvent } from '../../src/game/events';
import { MINE_HEIGHT } from '../../src/game/mines';
import { dash, impulse, launch, settleDash, swapCars } from '../../src/game/moves';
import { DEFENSE, MOVE, TRAP, type GunSkill, type MineSkill, type SprintSkill, type WardSkill } from '../../src/game/tuning';
import { createWorld, stepWorld } from '../../src/game/world';
import { ALL_CARS, Stage, aimAt, aimTo, atTopSpeed, count, drive, flat, lay, moon, newCar, openField, random, spec, step, ticksUntil, timeUntil, track, tuning } from './helpers';

// [9] and [10] are criteria in design/systems/car-handling.md, section 11. [S1] and so on are in design/systems/skills.md, section 9.

const model = (id: string) => tuning.cars.findIndex((c) => c.id === id);
const [TOILET, LAVABO, PAN, FRIDGE] = ['toilet', 'lavabo', 'pan', 'refrigerator'].map(model);
const [, mine, ward, sprint] = tuning.cars[TOILET].kit as unknown as [GunSkill, MineSkill, WardSkill, SprintSkill];
const { rules, handling: h } = tuning;

// --- ramming ---

describe('ramming', () => {
  /** Damage in one crash along z between two cars that move at these speeds. */
  function crash(a: number, b: number, va: number, vb: number, prepare?: (a: CarState, b: CarState) => void) {
    const reach = tuning.cars[a].radius + tuning.cars[b].radius;
    const one = newCar(a, 0, 0);
    const two = { ...newCar(b, 0, reach - 0.01), id: 1 };
    one.vz = va;
    two.vz = vb;
    prepare?.(one, two);
    const events: SimEvent[] = [];
    collideCars(one, two, [], tuning, events);
    return { a: tuning.cars[a].hp - one.hp, b: tuning.cars[b].hp - two.hp, events };
  }

  it.each([
    ['a medium car at 18 m/s into a parked medium car', TOILET, PAN, 18, 0, 1.4, 7.0],
    ['Lavabo at 20 m/s into a parked heavy car', LAVABO, FRIDGE, 20, 0, 2.2, 6.3],
    ['Tủ Lạnh at 15 m/s into a parked light car', FRIDGE, LAVABO, 15, 0, 0.7, 6.5],
    ['Chảo at 1.7 times its top speed into a parked light car', PAN, LAVABO, 1.7 * 18.5, 0, 2.9, 18.4],
    ['two medium cars head-on', TOILET, PAN, 18, -18, 11.8, 11.8],
    ['Bồn Cầu into a parked Tủ Lạnh, the worked example', TOILET, FRIDGE, 18, 0, 1.7, 5.9],
  ])('[9] %s', (_, a, b, va, vb, hurtA, hurtB) => {
    const r = crash(a, b, va, vb);
    expect(Math.abs(r.a - hurtA)).toBeLessThan(0.1);
    expect(Math.abs(r.b - hurtB)).toBeLessThan(0.1);
  });

  it('[9] following a car the same way does not hurt, and nothing hurts more than 20', () => {
    for (const a of ALL_CARS) {
      for (const b of ALL_CARS) {
        const chase = crash(a, b, tuning.cars[a].topSpeed, 13);
        expect([chase.a, chase.b]).toEqual([0, 0]);
        const worst = crash(a, b, 45, -45);
        expect(worst.a).toBeLessThanOrEqual(20);
        expect(worst.b).toBeLessThanOrEqual(20);
      }
    }
  });

  it('[9] a dash hurts no more than driving flat out', () => {
    const top = crash(LAVABO, PAN, 20, 0);
    const dashing = crash(LAVABO, PAN, h.dashSpeed, 0, (a) => dash(a, 10, tuning));
    expect(dashing.b).toBeCloseTo(top.b, 9);
    expect(dashing.a).toBeCloseTo(top.a, 9);
    expect(dashing.b).toBeCloseTo(7.5, 1);
    expect(crash(LAVABO, PAN, h.dashSpeed, 0).b).toBe(20); // without that rule
  });

  it('[9] the same two cars hurt each other at most once a second', () => {
    const one = newCar(FRIDGE);
    const two = { ...newCar(TOILET), id: 1 };
    let pairs: RamPair[] = [];
    const hits: number[] = [];
    for (let i = 0; i < 300; i++) {
      Object.assign(one, { x: 0, z: 0, vx: 0, vz: 15 });
      Object.assign(two, { x: 0, z: 2.7, vx: 0, vz: 0, hp: 100 });
      const events: SimEvent[] = [];
      collideCars(one, two, pairs, tuning, events);
      pairs = stepPairs(pairs);
      if (events.some((e) => e.type === 'hurt')) hits.push(i);
    }
    expect(hits).toEqual([0, 60, 120, 180, 240]);
  });

  it('[9] is what two cars get when they really drive into each other', () => {
    const s = new Stage([[TOILET, 0, 0], [PAN, 0, 40, Math.PI]]);
    s.run(60 * 3, { throttle: 1 }, { throttle: 1 });
    const first = s.events.find((e) => e.type === 'hurt');
    expect(first).toMatchObject({ how: 'ram' });
    const hits = s.events.filter((e) => e.type === 'hurt');
    expect(hits.filter((e) => e.car === 0).length).toBeGreaterThan(0);
    expect(hits.filter((e) => e.car === 1).length).toBeGreaterThan(0);
  });
});

// --- effects ---

describe('effects', () => {
  /** Drive with the effects running down as they do in the game. */
  function coast(c: CarState, input: Partial<CarInput>, seconds: number, arena = flat): CarState {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      step(c, input, arena);
      stepEffects(c, rules);
    }
    return c;
  }

  it('[10] root stops every car within 0.2 s, and it moves again when it is over', () => {
    for (const m of ALL_CARS) {
      const c = atTopSpeed(m);
      const from = c.z;
      expect(control(c, 'root', 90)).toBe(true);
      const time = timeUntil(() => groundSpeed(c) === 0, () => { step(c, { throttle: 1 }); stepEffects(c, rules); });
      expect(time).toBeLessThanOrEqual(0.2);
      expect(c.z - from).toBeLessThan(1.6);
      coast(c, { throttle: 1, steer: 1 }, 1.5 - time);
      expect(groundSpeed(c)).toBe(0);
      expect(has(c, 'root')).toBe(false);
      coast(c, { throttle: 1 }, 0.5);
      expect(groundSpeed(c)).toBeGreaterThan(4);
    }
  });

  it('[10] only the strongest slow counts, and never below 40% of the top speed', () => {
    const top = (...amounts: number[]) => {
      const c = newCar(TOILET);
      for (const a of amounts) slow(c, a, 1e9);
      return groundSpeed(drive(c, { throttle: 1 }, 8)) / spec(c).topSpeed;
    };
    expect(top(0.45)).toBeCloseTo(0.55, 3);
    expect(top(0.45, 0.2)).toBe(top(0.45));
    expect(top(0.2, 0.45)).toBe(top(0.45));
    expect(top(0.8)).toBeCloseTo(0.4, 3);
  });

  it('a strong slow that ends leaves the weaker one behind it', () => {
    const c = atTopSpeed(TOILET);
    slow(c, 0.2, 300);
    slow(c, 0.5, 60);
    coast(c, { throttle: 1 }, 1);
    expect(groundSpeed(c)).toBeLessThan(0.55 * 18);
    coast(c, { throttle: 1 }, 2);
    expect(groundSpeed(c)).toBeCloseTo(0.8 * 18, 1);
  });

  it('a speed skill and a slow multiply', () => {
    const c = newCar(TOILET);
    give(c, 'speed', 1e9, 1.7);
    slow(c, 0.45, 1e9);
    expect(groundSpeed(drive(c, { throttle: 1 }, 8)) / 18).toBeCloseTo(1.7 * 0.55, 3);
  });

  it.each([9, 20])('[10] launch(1.2) keeps a car in the air for 1.2 s at gravity %i', (gravity) => {
    const field = openField([], gravity);
    for (const m of ALL_CARS) {
      const c = newCar(m);
      expect(launch(c, 1.2, field, tuning)).toBe(true);
      const air = timeUntil(() => c.grounded, () => step(c, {}, field));
      expect(Math.abs(air - 1.2)).toBeLessThanOrEqual(0.05);
    }
  });

  it('inverted controls swap gas and steering, but not the aim', () => {
    const c = newCar(TOILET);
    control(c, 'invert', 600);
    coast(c, { throttle: 1, aimYaw: 1 }, 0.5);
    expect(c.vz).toBeLessThan(-3);
    expect(c.aimYaw).toBe(1);
    const d = atTopSpeed(TOILET);
    control(d, 'invert', 600);
    coast(d, { steer: 1 }, 0.3);
    expect(d.yaw).toBeLessThan(-0.2); // to the left
  });

  it('[S6] a car cannot be controlled again until 2.5 s after the last control', () => {
    const c = newCar(TOILET);
    expect(control(c, 'root', 60)).toBe(true);
    expect(control(c, 'invert', 60)).toBe(false); // not on top of each other
    const refused: number[] = [];
    let worked = -1;
    for (let i = 1; i <= 400 && worked < 0; i++) {
      stepEffects(c, rules);
      if (control(c, 'silence', 30)) worked = i;
      else refused.push(i);
    }
    expect(worked).toBe(60 + 150);
    // Slows and shoves are no controls.
    const d = newCar(TOILET);
    give(d, 'steady', 100);
    expect(slow(d, 0.3, 60)).toBe(true);
    impulse(d, 10, 0, 0, 20, tuning);
    expect(d.vx).toBe(10);
  });

  it('a dash covers its distance, then leaves at the top speed, and ends early against a wall', () => {
    const c = newCar(LAVABO);
    dash(c, 10, tuning);
    const used = ticksUntil(() => c.dashTime <= 0, () => {
      step(c, { throttle: -1, steer: 1 });
      settleDash(c, tuning);
    });
    expect(used).toBe(15);
    expect(Math.abs(c.z - 10)).toBeLessThan(0.1);
    expect(c.x).toBeCloseTo(0, 5);
    expect(groundSpeed(c)).toBeCloseTo(20, 5);

    const wall = openField([{ kind: 'box', x: 0, z: 6, width: 40, length: 1, height: 5 }]);
    const d = newCar(LAVABO);
    dash(d, 10, tuning);
    for (let i = 0; i < 15 && d.dashTime > 0; i++) {
      step(d, {}, wall);
      settleDash(d, tuning);
    }
    expect(d.z).toBeLessThan(5);
    expect(d.dashTime).toBe(0);
  });

  it('two drivers can trade cars, and a button one of them holds stays theirs', () => {
    const a = newCar(TOILET, 0, 0);
    const b = { ...newCar(FRIDGE, 20, 0), id: 1 };
    a.hp = 30;
    Object.assign(a.slots[TRAP], { wait: 400, down: true });
    slow(a, 0.3, 100);
    swapCars(a, b, tuning);
    expect(a).toMatchObject({ id: 0, model: FRIDGE, hp: 135, x: 0, effects: [] });
    expect(b).toMatchObject({ id: 1, model: TOILET, hp: 30, x: 20 });
    expect(b.effects).toHaveLength(1);
    expect(b.slots[TRAP]).toMatchObject({ wait: 400, down: false });
    expect(a.slots[TRAP]).toMatchObject({ wait: 0, down: true });
  });
});

// --- Súng Ray Đôi ---

describe('the attack slot: a gun', () => {
  it('[S1] fires two shots 5 ticks apart once a second for as long as the button is held', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    const shots: number[] = [];
    for (let i = 0; i < 200; i++) if (count(s.run(1, { attack: true }), 'shot')) shots.push(i);
    expect(shots).toEqual([0, 5, 60, 65, 120, 125, 180, 185]);
  });

  it('[S1] one short press is one whole salvo', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    s.tap(0, 'attack');
    s.run(200);
    expect(count(s.events, 'shot')).toBe(2);
  });

  it('[S1] each shot takes 5 health from the first car in its way, and only from that one', () => {
    const s = new Stage([[TOILET, 0, 0], [FRIDGE, 0, 15], [TOILET, 0, 25]]);
    aimAt(s, 0, 1);
    s.tap(0, 'attack');
    s.run(60);
    expect(s.car(1).hp).toBe(135 - 10);
    expect(s.car(2).hp).toBe(100);
    expect(s.car(0).hp).toBe(100);
  });

  it('[S1] reaches 45 m and not further', () => {
    for (const [z, hits] of [[44, 2], [46, 2], [47, 0], [60, 0]]) {
      const s = new Stage([[TOILET, 0, 0], [TOILET, 0, z]]);
      aimAt(s, 0, 1);
      s.tap(0, 'attack');
      s.run(60);
      expect(count(s.events, 'hurt'), `at ${z} m`).toBe(hits);
      expect(s.world.projectiles).toEqual([]);
    }
  });

  it('[S1] takes 13 to 14 s to beat a Tủ Lạnh when every shot hits', () => {
    const s = new Stage([[TOILET, 0, 0], [FRIDGE, 0, 20]]);
    aimAt(s, 0, 1);
    let time = 0;
    while (s.car(1).alive && time < 60 * 30) {
      s.run(1, { attack: true });
      time++;
    }
    expect(time / 60).toBeGreaterThan(13);
    expect(time / 60).toBeLessThan(14);
  });

  it('[S2] never flies through a fence 0.6 m thick, whatever the angle and the distance', () => {
    const fence = openField([{ kind: 'box', x: 0, z: 12, width: 200, length: 0.6, height: 6, thin: true }]);
    const r = random(5);
    for (let i = 0; i < 400; i++) {
      const s = new Stage([[TOILET, 0, r() * 8]], fence);
      s.car(0).aimYaw = (r() - 0.5) * 2.4;
      s.run(1, { attack: true });
      for (let k = 0; k < 40; k++) {
        s.run(1);
        for (const p of s.world.projectiles) expect(p.z).toBeLessThan(12.31);
      }
      expect(count(s.events, 'spark')).toBe(2);
    }
  });

  it('[S2] cannot shoot through a wall it stands against', () => {
    const wall = openField([{ kind: 'box', x: 0, z: 2, width: 40, length: 1, height: 6 }]);
    const s = new Stage([[TOILET, 0, 0.19], [TOILET, 0, 5]], wall);
    s.run(120, { attack: true });
    expect(s.car(1).hp).toBe(100);
  });

  it('[S2] sparks where it hits the ground', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    s.car(0).aimPitch = -0.3;
    s.tap(0, 'attack');
    s.run(60);
    const spark = s.events.find((e) => e.type === 'spark');
    expect(spark?.y).toBeCloseTo(0, 1);
    expect(spark?.z).toBeCloseTo(3.25 / Math.tan(0.3), 0);
    expect(spark).toMatchObject({ model: TOILET });
  });

  it('[E1] says how every shot ended, and whose car model fired it: on a car, on something solid, or in the air', () => {
    const s = new Stage([[TOILET, 0, 0], [TOILET, 0, 20]]);
    aimAt(s, 0, 1);
    s.tap(0, 'attack');
    expect(s.world.projectiles[0]).toMatchObject({ model: TOILET, thing: -1 });
    const first = s.run(20);
    // The hit is told before the harm it does, so whoever shows it knows what hit.
    expect(first.filter((e) => e.type === 'hit' || e.type === 'hurt').map((e) => e.type)).toEqual(['hit', 'hurt', 'hit', 'hurt']);
    expect(first.find((e) => e.type === 'hit')).toMatchObject({ car: 1, by: 0, model: TOILET });
    expect(count(first, 'spark') + count(first, 'spent')).toBe(0);

    // The lid of the other car is shut: still a hit, and then it is stopped.
    s.run(60);
    s.tap(1, 'defense');
    s.tap(0, 'attack');
    const stopped = s.run(20).filter((e) => e.type === 'hit' || e.type === 'hurt' || e.type === 'blocked').map((e) => e.type);
    expect(stopped).toEqual(['hit', 'blocked', 'hit', 'blocked']);

    // Past the other car, into the open: both shots end after 45 m, in the air.
    s.run(100);
    s.car(0).aimYaw = Math.PI / 2;
    s.car(0).aimPitch = 0;
    s.tap(0, 'attack');
    const open = s.run(40).filter((e) => e.type === 'spent');
    expect(open).toHaveLength(2);
    expect(open[0]).toMatchObject({ model: TOILET, dx: 1 });
    expect(Math.hypot(open[0].x, open[0].z)).toBeCloseTo(45, 0);
  });

  it('works in the air, while rooted and while driving, but not for a car without skills', () => {
    const s = new Stage([[TOILET, 0, 0], [LAVABO, 30, 0]]);
    launch(s.car(0), 1.2, flat, tuning);
    expect(count(s.run(10, { attack: true }, { attack: true }), 'shot')).toBe(2);
    control(s.car(1), 'root', 100);
    expect(count(s.run(60, {}, { attack: true, trap: true, defense: true, move: true }), 'shot')).toBe(0);
    const t = new Stage([[TOILET, 0, 0]]);
    control(t.car(0), 'root', 100);
    expect(count(t.run(10, { attack: true }), 'shot')).toBe(2);
  });
});

describe('pressing a skill', () => {
  it('[S3] counts when it comes up to 0.15 s too early, but not earlier', () => {
    const pressedAt = (early: number) => {
      const s = new Stage([[TOILET, 0, 0]]);
      s.car(0).slots[TRAP].wait = 30;
      s.run(30 - early - 1);
      s.tap(0, 'trap');
      s.run(60);
      return count(s.events, 'mineThrown');
    };
    expect(pressedAt(0)).toBe(1);
    expect(pressedAt(8)).toBe(1);
    expect(pressedAt(12)).toBe(0);
  });

  it('[S3] holding the button uses a skill once, apart from the attack', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    s.run(60 * 14, { trap: true });
    expect(count(s.events, 'mineThrown')).toBe(1);
  });

  it('[S3] silence stops every skill, and a salvo in the middle', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    s.run(1, { attack: true });
    control(s.car(0), 'silence', 60);
    s.run(59, { attack: true, trap: true, defense: true, move: true });
    expect(count(s.events, 'shot')).toBe(1);
    expect(s.events.filter((e) => e.type === 'mineThrown' || e.type === 'skill')).toEqual([]);
    s.run(10, { attack: true });
    expect(count(s.events, 'shot')).toBe(3);
  });
});

// --- Phao Thông Cống ---

describe('the trap slot: a mine that is thrown', () => {
  /** Runs until the mine of car 0 has come down, or has gone off. Returns how many ticks that took. */
  function land(s: Stage): number {
    let time = 0;
    while (s.world.mines.some((m) => m.flying) && time < 600) {
      s.run(1);
      time++;
    }
    return time;
  }

  /** Car 0 throws a mine to the middle of the field and leaves. Car 1 is parked far off. */
  function withMine(other = PAN) {
    const s = new Stage([[TOILET, 0, -12], [other, 60, 60]]);
    aimTo(s, 0, 0, 0, 0);
    s.tap(0, 'trap');
    land(s);
    Object.assign(s.car(0), { x: -60, z: -60 });
    return s;
  }

  it('[S4] comes down where the driver aims, at 34 m a second, and the wait starts with the throw', () => {
    for (const [x, z] of [[0, 20], [-9, 12], [3, -25], [0, 4]]) {
      const s = new Stage([[TOILET, 0, 0]]);
      aimTo(s, 0, x, 0, z);
      s.tap(0, 'trap');
      expect(s.events).toEqual([{ type: 'mineThrown', car: 0, mine: 1 }]);
      expect(s.car(0).slots[TRAP].wait).toBe(mine.cooldown - 1);
      const time = land(s) + 1;
      const [m] = s.world.mines;
      expect(Math.hypot(m.x - x, m.z - z), `${x}, ${z}`).toBeLessThan(0.02);
      expect(m).toMatchObject({ owner: 0, y: 0, flying: false, vx: 0, vy: 0, vz: 0 });
      expect(time).toBe(Math.ceil((Math.hypot(x, z) / mine.speed) * 60 - 1e-9));
      expect(s.events.at(-1)).toMatchObject({ type: 'mineSet', owner: 0, mine: 1, x: m.x, z: m.z });
    }
  });

  it('[S4] goes 28 m at most, and comes down there when nothing is in sight', () => {
    for (const pitch of [-0.05, 0, 0.3]) {
      const s = new Stage([[TOILET, 0, 0]]);
      Object.assign(s.car(0), { aimYaw: 1, aimPitch: pitch });
      s.tap(0, 'trap');
      land(s);
      const [m] = s.world.mines;
      expect(Math.hypot(m.x, m.z)).toBeCloseTo(mine.range * Math.cos(pitch), 1);
      expect(Math.atan2(m.x, m.z)).toBeCloseTo(1, 5);
      expect(m.y).toBe(0);
    }
    // Nor does it get any further when the driver aims at a car out there.
    const s = new Stage([[TOILET, 0, 0], [PAN, 0, 40]]);
    aimAt(s, 0, 1);
    s.tap(0, 'trap');
    land(s);
    expect(s.world.mines[0].z).toBeCloseTo(mine.range, 1);
  });

  it('[S4] takes no notice of wrecks, neither of those it is aimed at nor of those in its way', () => {
    const s = new Stage([[TOILET, 0, 0], [PAN, 0, 12]]);
    Object.assign(s.car(1), { alive: false, respawnTime: 1e6 });
    aimAt(s, 0, 1);
    s.tap(0, 'trap');
    land(s);
    expect(count(s.events, 'mineBurst')).toBe(0);
    expect(s.world.mines[0].z).toBeGreaterThan(20);
  });

  it('[S4] falls right there when the guns are up against something, or in it', () => {
    // So low that the car just fits below it, but not its roof.
    const bridge = openField([{ kind: 'bridge', x: 0, z: 0, width: 8, length: 12, height: 3.7, thick: 0.6, rampAngle: 24.5 }]);
    const s = new Stage([[TOILET, 0, 0]], bridge);
    s.tap(0, 'trap');
    expect(land(s)).toBeLessThan(60);
    const [m] = s.world.mines;
    expect(m.y).toBe(0);
    expect(Math.hypot(m.x, m.z)).toBeLessThan(0.01);
  });

  it('[S4] never gets past a fence: it drops at the foot of it', () => {
    const fence = openField([{ kind: 'box', x: 0, z: 12, width: 200, length: 0.6, height: 20, thin: true }]);
    const r = random(6);
    for (let i = 0; i < 300; i++) {
      const s = new Stage([[TOILET, 0, r() * 10]], fence);
      Object.assign(s.car(0), { aimYaw: (r() - 0.5) * 3, aimPitch: r() - 0.6 });
      s.tap(0, 'trap');
      land(s);
      expect(s.world.mines).toHaveLength(1);
      const [m] = s.world.mines;
      expect(m.z).toBeLessThan(11.7 - 0.3); // and does not stick in it
      expect(m.y).toBe(0);
    }
  });

  it('[S4] comes down on top of a bridge, and not on top of one it hits from below', () => {
    const bridge = openField([{ kind: 'bridge', x: 0, z: 16, width: 8, length: 12, height: 4.6, thick: 0.6, rampAngle: 24.5 }]);
    const over = new Stage([[TOILET, 0, 0]], bridge);
    over.car(0).y = 6;
    over.car(0).grounded = false;
    aimTo(over, 0, 0, 4.6, 16);
    over.tap(0, 'trap');
    land(over);
    expect(over.world.mines[0].y).toBeCloseTo(4.6, 5);
    // It stands under the bridge and aims at the deck over its head.
    const under = new Stage([[TOILET, 0, 13]], bridge);
    Object.assign(under.car(0), { aimYaw: 0, aimPitch: 1 });
    under.tap(0, 'trap');
    land(under);
    expect(under.world.mines[0]).toMatchObject({ x: 0, y: 0 });
    expect(under.world.mines[0].z).toBeCloseTo(13 + (4 - 3.25) / Math.tan(1), 1); // straight down from there
  });

  it.each([['the test track', track], ['the Moon', moon]])('[S4] thrown any way from anywhere on %s, it ends up in the open, on the ground or on top of something', (_, arena) => {
    const r = random(5);
    let beyond = 0;
    for (let thrown = 0; thrown < 1500;) {
      const [a, d] = [r() * 2 * Math.PI, Math.sqrt(r()) * 57];
      const [x, z] = [d * Math.sin(a), d * Math.cos(a)];
      const { y } = groundAt(arena, x, z, r() < 0.3 ? 6 : 0.3, h.stepUpHeight);
      if (overlap(arena, x, z, y, 1.3, h.stepUpHeight, h.bodyHeight) > 0) continue; // no car can stand here
      thrown++;
      const s = new Stage([[TOILET, x, z]], arena);
      Object.assign(s.car(0), { y, aimYaw: r() * 2 * Math.PI, aimPitch: r() * 0.9 - 0.6 });
      s.tap(0, 'trap');
      expect(land(s)).toBeLessThan(150);
      const [m] = s.world.mines;
      const from = `from ${x.toFixed(1)}, ${z.toFixed(1)} to ${m.x.toFixed(1)}, ${m.z.toFixed(1)}`;
      expect(Math.abs(groundAt(arena, m.x, m.z, m.y + 0.01, h.stepUpHeight).y - m.y), from).toBeLessThan(0.02);
      expect(overlap(arena, m.x, m.z, m.y, 0.3, h.stepUpHeight, MINE_HEIGHT), from).toBeLessThan(0.25);
      expect(Math.hypot(m.x, m.z), from).toBeLessThan(arena.radius);
      if (Math.hypot(m.x - x, m.z - z) > mine.range + 0.3) beyond++;
    }
    expect(beyond).toBeLessThan(10); // it skimmed over the edge of something, and went on down behind it
  });

  it('[S4] a car in its way is caught at once, and so is everybody within reach of that spot', () => {
    const s = new Stage([[TOILET, 0, 0], [PAN, 0, 15], [LAVABO, 2.4, 14], [PAN, 12, 15]]);
    aimAt(s, 0, 1);
    s.tap(0, 'trap');
    expect(land(s)).toBeLessThan(30);
    expect(count(s.events, 'mineSet')).toBe(0);
    expect(s.events.find((e) => e.type === 'mineBurst')).toMatchObject({ owner: 0, caught: 2 });
    expect(s.world.cars.map((c) => c.hp)).toEqual([100, 105 - 8, 85 - 8, 105]);
    expect(s.world.cars.map((c) => has(c, 'root'))).toEqual([false, true, true, false]);
    expect(s.events.find((e) => e.type === 'hurt')).toMatchObject({ how: 'mine', by: 0 });
    // A closed lid stops both.
    const t = new Stage([[TOILET, 0, 0], [PAN, 0, 15]]);
    give(t.car(1), 'invulnerable', 100);
    aimAt(t, 0, 1);
    t.tap(0, 'trap');
    land(t);
    expect(t.car(1).hp).toBe(105);
    expect(has(t.car(1), 'root')).toBe(false);
    expect(t.world.mines).toEqual([]);
  });

  it('[S4] nobody can shoot it out of the air', () => {
    const s = new Stage([[TOILET, 0, 0], [PAN, 60, 60]]);
    lay(s, { flying: true, x: 0, y: 3, z: 10, vy: 1, owner: 1 });
    s.run(4, { attack: true });
    expect(s.world.projectiles[0].z).toBeLessThan(10);
    s.run(6);
    expect(s.world.projectiles[0].z).toBeGreaterThan(12);
    expect(count(s.events, 'mineBurst')).toBe(0);
  });

  it('[S4] roots for 1.5 s and takes 8 health when the edge of an enemy comes within 1.5 m', () => {
    const s = withMine();
    s.run(rules.mineArmTime);
    const c = s.car(1);
    Object.assign(c, { x: spec(c).radius + mine.reach + 0.02, z: 0 });
    s.run(10);
    expect(count(s.events, 'mineBurst')).toBe(0);
    c.x -= 0.04;
    s.run(1);
    expect(s.world.mines).toEqual([]);
    expect(c.hp).toBe(105 - 8);
    expect(has(c, 'root')).toBe(true);
    expect(s.until(() => !has(c, 'root'), {}, { throttle: 1 })).toBe(mine.root);
  });

  it('[S4] waits 0.7 s on the ground before it is armed', () => {
    const s = withMine();
    Object.assign(s.car(1), { x: 1, z: 0 });
    let time = 0;
    while (s.world.mines.length && time < 300) {
      s.run(1);
      time++;
    }
    expect(time).toBe(rules.mineArmTime);
  });

  it('[S4] catches a car that drives over it at any speed', () => {
    for (const speed of [5, 18, 32, 45]) {
      const s = withMine(LAVABO);
      s.run(rules.mineArmTime);
      Object.assign(s.car(1), { x: 0, z: -30, vz: speed });
      for (let i = 0; i < 600 && s.world.mines.length; i++) {
        s.car(1).vz = Math.max(s.car(1).vz, speed);
        s.run(1, {}, { throttle: 1 });
      }
      expect(s.car(1).hp, `at ${speed} m/s`).toBe(85 - 8);
    }
  });

  it('[S4] never harms its owner, and lasts 20 s', () => {
    const s = withMine();
    Object.assign(s.car(0), { x: 0, z: 0 });
    s.run(rules.mineLife - 1);
    expect(s.world.mines).toHaveLength(1);
    expect(s.car(0)).toMatchObject({ hp: 100, effects: [] });
    s.run(1);
    expect(s.world.mines).toEqual([]);
  });

  it('[S4] a third mine replaces the oldest of the same owner only, even in the air', () => {
    const s = new Stage([[TOILET, 0, 0], [TOILET, 50, 0]]);
    s.tap(1, 'trap');
    const ids: number[] = [];
    for (let i = 0; i < 3; i++) {
      s.car(0).slots[TRAP].wait = 0;
      s.tap(0, 'trap');
      ids.push(s.world.nextId - 1);
    }
    expect(s.world.mines.every((m) => m.flying)).toBe(true);
    expect(s.world.mines.filter((m) => m.owner === 0).map((m) => m.id)).toEqual(ids.slice(1));
    expect(s.world.mines.filter((m) => m.owner === 1)).toHaveLength(1);
  });

  it('[S4] goes off when anybody shoots it, but only breaks before it is armed', () => {
    for (const armed of [true, false]) {
      const s = new Stage([[TOILET, 0, -12], [PAN, 2.6, 0]]);
      const m = lay(s, { arm: armed ? 0 : 1000, reach: 0.5 }); // the pan is too far to set it off itself
      aimTo(s, 0, 0, 0.6, 0);
      m.reach = armed ? 0.5 : 5;
      s.run(1);
      if (armed) m.reach = 5; // from here on it would catch the pan
      m.arm = armed ? 2 : 1000;
      s.run(2, { attack: true });
      m.arm = armed ? 0 : 1000;
      for (let i = 0; i < 20 && s.world.mines.length; i++) s.run(1);
      const burst = s.events.find((e) => e.type === 'mineBurst');
      expect(burst).toMatchObject({ owner: 0, caught: armed ? 1 : 0 });
      expect(s.car(1).hp).toBe(armed ? 105 - 8 : 105);
    }
  });

  it('[S4] a car on a bridge does not set off a mine below it', () => {
    const s = withMine();
    s.run(rules.mineArmTime);
    Object.assign(s.car(1), { x: 0, z: 0, y: 4.5, vy: 0 });
    s.car(1).grounded = false;
    s.run(1);
    expect(count(s.events, 'mineBurst')).toBe(0);
  });
});

// --- Đậy Nắp ---

describe('the defense slot: a lid', () => {
  it('[S5] nothing takes health for exactly 1.5 s, and the car goes on shooting as if nothing was', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    const c = s.car(0);
    const safe: number[] = [];
    const shots: number[] = [];
    for (let i = 0; i < 120; i++) {
      const events = s.run(1, { defense: true, attack: true });
      if (has(c, 'invulnerable')) safe.push(i);
      if (count(events, 'shot')) shots.push(i);
    }
    expect([safe[0], safe.length]).toEqual([0, ward.duration]);
    expect(shots).toEqual([0, 5, 60, 65]);
  });

  it('[S5] the other two skills work under it too', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    s.tap(0, 'defense');
    s.run(1, { trap: true, move: true });
    expect(has(s.car(0), 'invulnerable')).toBe(true);
    expect(has(s.car(0), 'speed')).toBe(true);
    expect(count(s.events, 'mineThrown')).toBe(1);
  });

  it('[S5] stops shots, mines and ramming, but not the push', () => {
    const s = new Stage([[TOILET, 0, 20, Math.PI], [FRIDGE, 0, 0]]);
    const [me, fridge] = s.world.cars;
    give(me, 'invulnerable', 300);
    fridge.vz = 15;
    s.run(90, {}, { throttle: 1 });
    expect(count(s.events, 'blocked')).toBeGreaterThan(0);
    expect(me.hp).toBe(100);
    expect(fridge.hp).toBeLessThan(135); // the one who rams still pays
    expect(me.z).toBeGreaterThan(20.5);
    expect(control(me, 'root', 60)).toBe(false);
    expect(slow(me, 0.5, 60)).toBe(false);
  });

  it('[S5] cools down for 16 s, counted from the moment it opens', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    const opened: number[] = [];
    const closed: number[] = [];
    for (let i = 0; i < 60 * 20; i++) {
      for (const e of s.run(1, { defense: i % 2 === 0 })) if (e.type === 'skill') (e.on ? closed : opened).push(i);
    }
    expect(closed[0]).toBe(0);
    expect(opened[0]).toBe(ward.duration);
    expect(closed[1] - opened[0]).toBeGreaterThanOrEqual(ward.cooldown);
    expect(closed[1] - opened[0]).toBeLessThanOrEqual(ward.cooldown + 1);
  });
});

// --- Xả Nước ---

describe('the move slot: a sprint', () => {
  it('[S7] drives at 1.8 times the top speed for 3 s, then costs 9 s', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    s.tap(0, 'move');
    s.run(sprint.duration - 2, { throttle: 1 });
    expect(groundSpeed(s.car(0))).toBeCloseTo(1.8 * 18, 1);
    expect(s.car(0).slots[MOVE]).toMatchObject({ active: sprint.duration, wait: 0 });
    s.run(1, { throttle: 1 });
    expect(s.car(0)).toMatchObject({ effects: [] });
    expect(s.car(0).slots[MOVE]).toMatchObject({ active: 0, wait: sprint.cooldown });
    expect(s.events.filter((e) => e.type === 'skill').map((e) => e.on)).toEqual([true, false]);
    s.run(60, { throttle: 1 });
    expect(groundSpeed(s.car(0))).toBeCloseTo(18, 1);
    expect([sprint.duration, sprint.cooldown]).toEqual([180, 540]);
  });

  it('[S7] everything else goes on working, and pressing again changes nothing', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    s.tap(0, 'move');
    const shots: number[] = [];
    for (let i = 0; i < 70; i++) if (count(s.run(1, { attack: true, throttle: 1, move: i % 2 === 0 }), 'shot')) shots.push(i);
    expect(shots).toEqual([0, 5, 60, 65]);
    s.run(1, { trap: true, defense: true });
    expect(count(s.events, 'mineThrown')).toBe(1);
    expect(has(s.car(0), 'invulnerable')).toBe(true);
    expect(s.car(0).effects.filter((e) => e.kind === 'speed')).toHaveLength(1);
    expect(s.car(0).slots[MOVE].active).toBe(73);
  });

  it('[S7] others can hit it, hold it, and crash into it like any other car', () => {
    const s = new Stage([[TOILET, 0, 0], [TOILET, 0, 12]]);
    s.tap(1, 'move');
    aimAt(s, 0, 1);
    s.run(1, { attack: true });
    s.run(30);
    expect(s.car(1).hp).toBe(90);
    expect(s.car(1).slots[MOVE].active).toBeGreaterThan(0); // a hit does not end it

    const caught = new Stage([[TOILET, -40, 0], [TOILET, 0, -20]]);
    lay(caught);
    caught.tap(1, 'move');
    caught.until(() => caught.world.mines.length === 0, {}, { throttle: 1 });
    caught.run(25, {}, { throttle: 1 });
    expect(caught.car(1).hp).toBe(92);
    expect(groundSpeed(caught.car(1))).toBe(0);

    // At that speed ramming hurts more than twice as much.
    const damage = (fast: boolean) => {
      const t = new Stage([[TOILET, 0, 0], [PAN, 0, 40]]);
      if (fast) t.tap(0, 'move');
      t.until(() => count(t.events, 'hurt') > 0, { throttle: 1 });
      return 105 - t.car(1).hp;
    };
    expect(damage(false)).toBeCloseTo(7, 0);
    expect(damage(true)).toBeCloseTo(17, 0);
  });

  it('[S7] a rooted car cannot start it', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    control(s.car(0), 'root', 60);
    s.tap(0, 'move');
    expect(has(s.car(0), 'speed')).toBe(false);
    s.run(1, { trap: true, defense: true });
    expect(s.world.mines).toHaveLength(1);
    expect(s.car(0).slots[DEFENSE].active).toBe(1);
  });
});

// --- health and knockouts ---

describe('knockouts', () => {
  it('[S8] go to whoever did damage last, within 5 s', () => {
    for (const [delay, by] of [[rules.creditTime - 2, 1], [rules.creditTime + 2, -1]]) {
      const s = new Stage([[TOILET, 0, 0], [TOILET, 0, 15]]);
      s.car(0).hp = 11;
      aimAt(s, 1, 0);
      s.tap(1, 'attack');
      s.until(() => count(s.events, 'hurt') > 1);
      expect(s.car(0).hp).toBe(1);
      s.run(delay);
      s.car(0).hp = 0; // something nobody did, like the dome
      s.run(1);
      expect(s.events.find((e) => e.type === 'knockout')).toMatchObject({ car: 0, by });
      expect(s.car(1).knockouts).toBe(by === 1 ? 1 : 0);
      expect(s.car(0)).toMatchObject({ alive: false, deaths: 1 });
    }
  });

  it('[S8] go to the shot that takes the last bit, not to one that comes after it on the same tick', () => {
    const s = new Stage([[TOILET, -12, 0], [TOILET, 0, -12], [TOILET, 0, 0]]);
    aimAt(s, 0, 2);
    aimAt(s, 1, 2);
    s.car(2).hp = 5;
    s.run(30, { attack: true }, { attack: true });
    expect(s.events.filter((e) => e.type === 'hurt')).toHaveLength(1);
    expect(s.world.cars.map((c) => c.knockouts)).toEqual([1, 0, 0]);
  });

  it('[S8] two cars can take each other out on the same tick', () => {
    const s = new Stage([[TOILET, 0, 0], [TOILET, 0, 12, Math.PI]]);
    aimAt(s, 0, 1);
    aimAt(s, 1, 0);
    s.car(0).hp = s.car(1).hp = 5;
    s.run(30, { attack: true }, { attack: true });
    const outs = s.events.filter((e) => e.type === 'knockout');
    expect(outs).toHaveLength(2);
    expect(s.world.cars.map((c) => c.knockouts)).toEqual([1, 1]);
  });

  it('[S8] a car that is out does nothing and is not in the way', () => {
    const s = new Stage([[TOILET, 0, 0], [TOILET, 0, 10]]);
    s.car(1).hp = 0;
    s.run(1);
    s.events.length = 0;
    s.run(60, { throttle: 1 }, { attack: true, throttle: 1, trap: true });
    expect(s.events.filter((e) => e.type !== 'land')).toEqual([]);
    expect(s.car(1)).toMatchObject({ alive: false, z: 10 });
  });

  it('[S8] on the test track it comes back after 3 s, far from the others, as good as new', () => {
    const world = createWorld(track, tuning, 1, [TOILET, TOILET], 2);
    const [a, b] = world.cars;
    Object.assign(a, { x: 0, z: 40, hp: 0 });
    Object.assign(b, { x: 0, z: 30 });
    slow(a, 0.5, 1e6);
    a.slots[MOVE].wait = 999;
    const teleports = a.teleports;
    stepWorld(world, [], track, tuning);
    expect(a.alive).toBe(false);
    let time = 0;
    while (!a.alive && time < 1000) {
      stepWorld(world, [], track, tuning);
      time++;
    }
    expect(time).toBe(rules.respawnDelay);
    expect(a).toMatchObject({ hp: 100, effects: [], teleports: teleports + 1 });
    expect(a.slots.map((slot) => slot.wait)).toEqual([0, 0, 0, 0]);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(70);
  });

  it('a mine keeps working when its owner is out', () => {
    const s = new Stage([[TOILET, 0, -12], [PAN, 40, 0]]);
    aimTo(s, 0, 0, 0, 0);
    s.tap(0, 'trap');
    s.car(0).hp = 0; // while it is still in the air
    s.run(60 + rules.mineArmTime);
    Object.assign(s.car(1), { x: 2, z: 0 });
    s.run(1);
    expect(s.car(1).hp).toBe(97);
  });
});
