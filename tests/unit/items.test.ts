import { describe, expect, it } from 'vitest';
import { covers, overlap, terrainAt } from '../../src/game/arena';
import { groundSpeed, neutralInput, setModel, type CarInput, type CarState } from '../../src/game/car';
import { has } from '../../src/game/effects';
import { dropItem, orderItem } from '../../src/game/items';
import { swapCars } from '../../src/game/moves';
import { ATTACK, DEFENSE, MOVE, TRAP, type HurlSkill, type MineSkill, type StealthSkill, type WardSkill } from '../../src/game/tuning';
import { createWorld, stepWorld } from '../../src/game/world';
import { ALL_CARS, Stage, aimAt, count, flat, moon, openField, spec, track, tuning } from './helpers';

// [I1] and so on are the acceptance criteria in design/systems/items.md, section 9.

const model = (id: string) => tuning.cars.findIndex((c) => c.id === id);
const [TOILET, LAVABO, PAN, SINK, FRIDGE, WASHER, MICROWAVE, TOASTER, COOKER, BLENDER] =
  ['toilet', 'lavabo', 'pan', 'sink', 'refrigerator', 'washingMachine', 'microwave', 'toaster', 'riceCooker', 'blender'].map(model);
const { drops, boostTime } = tuning;
const idle = (world: { cars: CarState[] }) => world.cars.map((c) => neutralInput(c.aimYaw));

/** An item for this slot lands on a car right now. */
function give(s: Stage, i: number, slot: number): void {
  dropItem(s.world, slot, s.car(i), 1, flat, tuning);
  s.run(1);
  expect(s.car(i).slots[slot].boost).toBe(boostTime);
}

describe('items falling', () => {
  it('[I1] the first is announced after 6 s and lands 3 s later, then one every 12 s for every four cars, on pads', () => {
    for (const cars of [2, 5, 10]) {
      const world = createWorld(track, tuning, 7, Array.from({ length: cars }, () => TOILET), cars, 'still');
      for (const c of world.cars) c.y = 100; // out of reach
      const announced: number[] = [];
      const landed: number[] = [];
      let known = 0;
      for (let i = 1; i <= 60 * 35; i++) {
        for (const c of world.cars) Object.assign(c, { y: 100, vy: 0 });
        const events = stepWorld(world, idle(world), track, tuning);
        for (; known < world.nextItem - 1; known++) announced.push(i / 60);
        for (const e of events) if (e.type === 'landed') landed.push(i / 60);
        for (const item of world.items) expect(track.pads.some((p) => p.x === item.x && p.z === item.z)).toBe(true);
        expect(new Set(world.items.map((item) => `${item.x},${item.z}`)).size).toBe(world.items.length);
      }
      const each = Math.ceil(cars / 4);
      expect(announced).toEqual([6, 18, 30].flatMap((t) => Array(each).fill(t)));
      expect(landed).toEqual([9, 21, 33].flatMap((t) => Array(each).fill(t)));
    }
  });

  it('[I1] of every four there is one of each kind, in a different order every match', () => {
    const orders = [1, 2, 3, 4, 5].map((seed) => {
      const world = createWorld(track, tuning, seed, [TOILET], 1);
      const kinds: number[] = [];
      for (let i = 0; i < 60 * 12 * 8; i++) {
        const known = world.nextItem;
        stepWorld(world, [], track, tuning);
        if (world.nextItem > known) kinds.push(world.items.at(-1)!.slot);
      }
      expect(kinds).toHaveLength(8);
      for (const part of [kinds.slice(0, 4), kinds.slice(4)]) expect([...part].sort()).toEqual([0, 1, 2, 3]);
      return kinds.join('');
    });
    expect(new Set(orders).size).toBeGreaterThan(2);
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

  it.each([track, moon])('[I2] every pad on $name is free ground with room for the biggest car', (arena) => {
    const { stepUpHeight, bodyHeight } = tuning.handling;
    expect(arena.pads).toHaveLength(8);
    for (const { x, z } of arena.pads) {
      expect(overlap(arena, x, z, terrainAt(arena, x, z).y, 3, stepUpHeight, bodyHeight)).toBeLessThan(0);
      expect(arena.solids.some((s) => covers(s, x, z))).toBe(false); // nothing overhead that it would fall through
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

  it('[I3] goes to the nearest car, and never to one that hides, is out, or is on a bridge above', () => {
    for (const [first, second] of [[2, -1.9], [1.9, -2]]) {
      const s = new Stage([[TOILET, first, 0], [TOILET, second, 0], [TOILET, 0, 60]]);
      dropItem(s.world, TRAP, { x: 0, y: 0, z: 0 }, 1, flat, tuning);
      s.run(1);
      expect(s.world.cars.map((c) => c.slots[TRAP].boost)).toEqual(first === 2 ? [0, boostTime, 0] : [boostTime, 0, 0]);
    }

    for (const away of [
      (c: CarState) => c.effects.push({ kind: 'stealth', time: 100, amount: 0, steer: 1 }),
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
      t.car(0).slots[ATTACK].boost = left;
      t.run(1, { attack: true });
      expect(t.world.projectiles[0].thing).toBe(giant ? TOILET : -1);
    }
  });

  it('[I4] is lost with the car, goes with it in a swap, and stays when the test track hands out another car', () => {
    const s = new Stage([[TOILET, 0, 0], [FRIDGE, 40, 0]]);
    give(s, 0, ATTACK);
    swapCars(s.car(0), s.car(1), tuning);
    expect([s.car(0).slots[ATTACK].boost, s.car(1).slots[ATTACK].boost]).toEqual([0, boostTime]);
    setModel(s.car(1), PAN, tuning);
    expect(s.car(1).slots[ATTACK].boost).toBe(boostTime);
    s.car(1).hp = 0;
    s.run(2 + tuning.rules.respawnDelay);
    expect(s.car(1)).toMatchObject({ alive: true });
    expect(s.car(1).slots.every((slot) => slot.boost === 0)).toBe(true);
  });

  it('[I5] a car without skills borrows them, and has nothing again afterwards', () => {
    const buttons: Partial<CarInput> = { attack: true, trap: true, defense: true };
    const s = new Stage([[SINK, 0, 0]]);
    s.run(30, buttons);
    s.run(1);
    expect(s.events).toEqual([]);
    for (const slot of [ATTACK, TRAP, DEFENSE]) s.car(0).slots[slot].boost = 60;
    s.run(1, buttons);
    expect(s.events.map((e) => e.type)).toEqual(['shot', 'mineSet', 'skill']);
    s.run(60 * 8);
    s.events.length = 0;
    s.run(60, buttons);
    s.run(1, { move: true });
    expect(s.events).toEqual([]);
  });
});

describe('attack: the giant thing of every car', () => {
  /** Car 0 throws one thing at car 1, which stands 14 m in front of it. Runs until just after the hit. */
  function hit(thrower: number, others: [number, number, number, number?][] = [[TOILET, 0, 14]], prepare?: (s: Stage) => void): Stage {
    const s = new Stage([[thrower, 0, 0], ...others]);
    give(s, 0, ATTACK);
    prepare?.(s);
    aimAt(s, 0, 1);
    s.run(1, { attack: true });
    expect(s.world.projectiles).toHaveLength(1);
    while (count(s.events, 'smash') === 0) s.run(1);
    return s;
  }
  const thing = (m: number) => tuning.cars[m].boosted[ATTACK] as HurlSkill;

  it('[I6] all ten throw their own one, once every 1.2 s, and it hits for its own damage', () => {
    for (const m of ALL_CARS) {
      const s = hit(m);
      expect(s.events.find((e) => e.type === 'smash')).toMatchObject({ thing: m, by: 0, car: 1 });
      expect(s.car(1).hp).toBe(100 - thing(m).damage);
      expect(s.events.find((e) => e.type === 'hurt')).toMatchObject({ how: 'thing', by: 0 });
    }
    const s = new Stage([[PAN, 0, 0]]);
    give(s, 0, ATTACK);
    s.run(boostTime + 60, { attack: true });
    expect(count(s.events, 'shot')).toBe(9); // 0, 1.2, ... 9.6 s
    expect(new Set(ALL_CARS.map((m) => thing(m).word)).size).toBe(10);
  });

  it('[I6] is wide: it hits where an ordinary shot flies past, and breaks in the air after 45 m', () => {
    for (const [boost, hits] of [[0, 0], [boostTime, 1]]) {
      const s = new Stage([[TOILET, 0, 0], [TOILET, 2.2, 20]]);
      s.car(0).slots[ATTACK].boost = boost;
      s.run(1, { attack: true });
      s.run(40);
      expect(Math.sign(100 - s.car(1).hp)).toBe(hits);
    }
    const s = new Stage([[TOILET, 0, 0]]);
    s.car(0).slots[ATTACK].boost = 60;
    s.run(1, { attack: true });
    s.run(60);
    const end = s.events.find((e) => e.type === 'smash');
    expect(end).toMatchObject({ car: -1 });
    expect(end?.type === 'smash' && end.z).toBeCloseTo(45, 5);
  });

  it('[I6] is as thick upwards as it is sideways: it hits a low car that a level shot flies over', () => {
    for (const [boost, hits] of [[0, 0], [boostTime, 1]]) {
      const s = new Stage([[TOILET, 0, 0], [LAVABO, 0, 20]]);
      s.car(0).slots[ATTACK].boost = boost;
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

  it('[I6] Bồn Cầu: the water throws everybody within 5 m away from it', () => {
    const s = hit(TOILET, [[TOILET, 0, 14], [TOILET, 4, 14], [TOILET, -9, 14]]);
    const { damage, impact } = thing(TOILET);
    expect(s.world.cars.map((c) => c.hp)).toEqual([100, 100 - damage, 100 - impact.splash, 100]);
    s.run(30);
    expect(s.car(1).z).toBeGreaterThan(16); // on along the flight
    expect(s.car(2).x).toBeGreaterThan(5);
    expect(s.car(2).z).toBeGreaterThan(14.5);
    expect(s.car(3)).toMatchObject({ x: -9, z: 14 });
    expect(s.car(0)).toMatchObject({ x: 0, z: 0 }); // never the one who threw it
  });

  it('[I6] Lavabo: no grip for 2 s', () => {
    const s = hit(LAVABO, [[TOILET, 0, 14]], ({ world }) => { world.cars[1].vx = 0; });
    expect(s.car(1).slipTime).toBe(120);
    let sliding = 1;
    while (s.car(1).slipTime > 0) {
      s.run(1, {}, { throttle: -1 });
      sliding++;
    }
    expect(sliding).toBe(121);
  });

  it('[I6] Chảo: sends it far away, the lighter the faster', () => {
    const { push } = thing(PAN).impact;
    for (const m of [LAVABO, TOILET, FRIDGE]) {
      const s = hit(PAN, [[m, 0, 14]]);
      expect(groundSpeed(s.car(1))).toBeCloseTo(push / tuning.cars[m].mass, 5);
      s.run(90);
      expect(s.car(1).z - 14).toBeGreaterThan(m === FRIDGE ? 8 : 14);
    }
  });

  it('[I6] Bồn Rửa: 40% slower for 2.5 s', () => {
    const s = hit(SINK);
    s.run(145, {}, { throttle: 1 });
    expect(groundSpeed(s.car(1))).toBeCloseTo(0.6 * 18, 1);
    s.run(90, {}, { throttle: 1 });
    expect(groundSpeed(s.car(1))).toBeGreaterThan(16);
  });

  it('[I6] Tủ Lạnh: frozen for 1.2 s, neither driving nor skills', () => {
    const s = hit(FRIDGE);
    s.events.length = 0;
    const all: Partial<CarInput> = { throttle: 1, attack: true, trap: true, defense: true, move: true };
    s.run(71, {}, all);
    expect(has(s.car(1), 'freeze')).toBe(true);
    expect(groundSpeed(s.car(1))).toBe(0);
    expect(s.events.filter((e) => e.type === 'shot' || e.type === 'mineSet' || e.type === 'skill')).toEqual([]);
    s.run(2, {}, all);
    expect(has(s.car(1), 'freeze')).toBe(false);
    expect(count(s.events, 'shot')).toBe(1);
  });

  it('[I6] Máy Giặt turns the controls around, Lò Vi Sóng takes the skills away, both for 3 s', () => {
    for (const [m, kind] of [[WASHER, 'invert'], [MICROWAVE, 'silence']] as const) {
      const s = hit(m);
      s.run(179);
      expect(has(s.car(1), kind)).toBe(true);
      s.run(1);
      expect(has(s.car(1), kind)).toBe(false);
    }
  });

  it('[I6] Lò Nướng Bánh: the blast hurts everybody within 6 m, even without a direct hit', () => {
    const s = new Stage([[TOASTER, 0, 0], [TOILET, 5, 45], [TOILET, 12, 45]]);
    give(s, 0, ATTACK);
    s.run(1, { attack: true });
    s.run(60);
    expect(s.world.cars.map((c) => c.hp)).toEqual([95, 100 - thing(TOASTER).impact.splash, 100]);
  });

  it('[I6] Nồi Cơm Điện: up in the air for 1.2 s', () => {
    const s = hit(COOKER);
    let air = 0;
    while (!s.car(1).grounded && air < 200) {
      s.run(1);
      air++;
    }
    expect(Math.abs(air - 72)).toBeLessThanOrEqual(3);
  });

  it('[I6] Máy Xay: 60% of the damage comes back as health, never above full', () => {
    const { damage, impact } = thing(BLENDER);
    const hurt = hit(BLENDER, undefined, (s) => { s.car(0).hp = 40; });
    expect(hurt.car(0).hp).toBeCloseTo(40 + damage * impact.heal, 9);
    expect(hurt.events.find((e) => e.type === 'healed')).toMatchObject({ car: 0 });
    expect(hit(BLENDER, undefined, (s) => { s.car(0).hp = 80; }).car(0).hp).toBe(85);
    // Only what the other one still had.
    expect(hit(BLENDER, undefined, (s) => { s.car(0).hp = 40; s.car(1).hp = 5; }).car(0).hp).toBeCloseTo(40 + 5 * impact.heal, 9);
  });

  it('[I6] a closed lid stops the damage and the effect of every one of them, but not the push', () => {
    for (const m of ALL_CARS) {
      const s = hit(m, undefined, ({ world }) => world.cars[1].effects.push({ kind: 'invulnerable', time: 600, amount: 0, steer: 1 }));
      expect(s.car(1).hp).toBe(100);
      expect(s.car(1).effects.map((e) => e.kind)).toEqual(['invulnerable']);
      expect(groundSpeed(s.car(1)) > 1).toBe(thing(m).impact.push > 0);
    }
  });
});

describe('trap, defense and move', () => {
  it('[I7] a giant mine: twice as big, reaches 3.9 m, 16 damage, roots for 2.1 s, ready again after 3.6 s', () => {
    const s = new Stage([[TOILET, 0, 0], [PAN, 60, 60]]);
    give(s, 0, TRAP);
    s.tap(0, 'trap');
    const [mine] = s.world.mines;
    expect(mine).toMatchObject({ size: 2, damage: 16, root: 126 });
    expect(mine.reach).toBeCloseTo(3.9, 9);
    expect(s.car(0).slots[TRAP].wait).toBe(216 - 1);
    expect(Math.hypot(mine.x, mine.z)).toBeCloseTo(1.3 + 1.8, 5); // further behind the tail than a small one
    s.run(tuning.rules.mineArmTime);
    Object.assign(s.car(1), { x: mine.x + spec(s.car(1)).radius + 3.88, z: mine.z });
    s.run(1);
    expect(s.car(1).hp).toBe(105 - 16);
    expect(has(s.car(1), 'root')).toBe(true);
    // A shot 2 m above the ground hits a giant one, and flies over an ordinary one.
    for (const [size, bursts] of [[2, 1], [1, 0]]) {
      const t = new Stage([[TOILET, 0, -12], [PAN, 60, 60]]);
      t.world.mines.push({ id: 99, owner: 1, x: 0, y: 0, z: 0, arm: 0, life: 100, damage: 8, root: 0, reach: 1, size });
      t.car(0).aimPitch = Math.atan2(2 - 3.25, 12);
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

  it('[I8] a golden lid: 3 s, and shots fly back and hurt whoever fired them', () => {
    const s = new Stage([[TOILET, 0, 0], [TOILET, 0, 20, Math.PI]]);
    give(s, 0, DEFENSE);
    s.tap(0, 'defense');
    aimAt(s, 1, 0);
    s.run(1, {}, { attack: true });
    s.run(60);
    expect(count(s.events, 'mirrored')).toBe(2);
    expect([s.car(0).hp, s.car(1).hp]).toEqual([100, 90]);
    expect(s.events.filter((e) => e.type === 'hurt')).toMatchObject([{ car: 1, by: 0 }, { car: 1, by: 0 }]);
    let closed = 63;
    while (has(s.car(0), 'invulnerable')) {
      s.run(1);
      closed++;
    }
    expect(closed - 1).toBe(180);
    expect(has(s.car(0), 'mirror')).toBe(false);
    expect(s.car(0).slots[DEFENSE].wait).toBe(Math.round(16 * 60 * 0.3));
  });

  it('[I8] sends a giant thing back too, and follows a shooter who has driven on', () => {
    const s = new Stage([[TOILET, 0, 0], [FRIDGE, 0, 25, Math.PI]]);
    give(s, 0, DEFENSE);
    give(s, 1, ATTACK);
    s.tap(0, 'defense');
    aimAt(s, 1, 0);
    s.run(1, {}, { attack: true });
    s.car(1).x += 9;
    s.run(90);
    expect(s.events.find((e) => e.type === 'smash')).toMatchObject({ thing: FRIDGE, by: 0, car: 1 });
    expect(s.car(1).hp).toBe(135 - (tuning.cars[FRIDGE].boosted[ATTACK] as HurlSkill).damage);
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

  it('[I9] hides faster, comes back ready to shoot, and hides again after a fifth of the wait', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    give(s, 0, MOVE);
    s.tap(0, 'move');
    s.run(178, { throttle: 1 });
    expect(groundSpeed(s.car(0))).toBeCloseTo(1.8 * 1.15 * 18, 1);
    const shots = s.run(1, { move: true, attack: true });
    expect(has(s.car(0), 'stealth')).toBe(false);
    expect(count(shots, 'shot')).toBe(1);
    expect(s.car(0).slots[MOVE].wait).toBe(Math.round(8 * 60 * 0.2) + Math.round(180 * 2 * 0.2));
  });

  it('[I9] what began while the item lasted also ends that way', () => {
    const s = new Stage([[LAVABO, 0, 0]]);
    s.car(0).slots[MOVE].boost = 30;
    s.tap(0, 'move');
    s.run(300, { throttle: 1 });
    expect(s.car(0).slots[MOVE].boost).toBe(0);
    expect(groundSpeed(s.car(0))).toBeCloseTo(1.8 * 1.15 * 20, 1);
    s.run(1, { move: true });
    expect(s.car(0).slots[MOVE]).toMatchObject({ active: 0 });
    expect(s.car(0).effects).toEqual([]);
    s.car(0).slots[MOVE].wait = 0;
    s.tap(0, 'move');
    expect(s.car(0).effects).toEqual([]); // it was only borrowed
  });

  it('every number of the strong versions is the base times its factor, in whole ticks', () => {
    const [, trap, ward, stealth] = tuning.cars[TOILET].boosted as unknown as [HurlSkill, MineSkill, WardSkill, StealthSkill];
    expect(trap).toMatchObject({ template: 'mine', cooldown: 216, root: 126 });
    expect(ward).toMatchObject({ template: 'ward', duration: 180, cooldown: 288, mirror: true });
    expect(stealth).toMatchObject({ template: 'stealth', maxTime: 600, recover: 0, cooldown: 96 });
    for (const { boosted } of tuning.cars) {
      expect(boosted.map((b) => b.template)).toEqual(['hurl', 'mine', 'ward', 'stealth']);
      for (const b of boosted) for (const v of Object.values(b)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
    }
  });
});

describe('bots and items', () => {
  it('[I10] a bot that fights goes for about half of the items near it and gets them, whether it has skills or not', () => {
    for (const m of [TOILET, LAVABO, FRIDGE]) {
      let wanted = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const world = createWorld(track, tuning, seed, [TOILET, m], 1, 'fight', false);
        const near = track.pads.filter((p) => Math.hypot(p.x - world.cars[1].x, p.z - world.cars[1].z) < 55);
        dropItem(world, seed % 4, { ...near[seed % near.length], y: 0 }, drops.warning, track, tuning);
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
    const world = createWorld(track, tuning, 2, [TOILET, PAN], 1, 'fight', false);
    let shots = 0;
    for (let i = 0; i < 60 * 30; i++) {
      world.cars[0].hp = 100;
      if (i === 60 * 10) world.cars[1].slots[ATTACK].boost = boostTime;
      for (const e of stepWorld(world, idle(world), track, tuning)) {
        if (e.type !== 'shot') continue;
        shots++;
        expect(i).toBeGreaterThanOrEqual(60 * 10);
        expect(i).toBeLessThan(60 * 20);
      }
    }
    expect(shots).toBeGreaterThan(2);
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
    s.car(0).slots[ATTACK].boost = 60;
    s.run(1, { attack: true });
    s.run(60);
    const end = s.events.find((e) => e.type === 'smash');
    expect(end).toMatchObject({ car: -1 });
    expect(end?.type === 'smash' && end.z).toBeCloseTo(9.5, 1);
    expect(s.car(1).hp).toBe(100);
  });
});
