import { describe, expect, it } from 'vitest';
import gearJson from '../../data/gear.json';
import matchJson from '../../data/match.json';
import { neutralInput, setModel, type CarState } from '../../src/game/car';
import { hurt } from '../../src/game/damage';
import { domeAt } from '../../src/game/dome';
import { control, give, has } from '../../src/game/effects';
import { armAtRandom, takeGear } from '../../src/game/gear';
import { dropItem } from '../../src/game/items';
import { toTicks } from '../../src/game/math';
import { PLATE } from '../../src/game/projectiles';
import { isLocked, referee } from '../../src/game/rounds';
import { skillIn } from '../../src/game/kit';
import {
  ARMOR, ATTACK, BEACON, DEFENSE, DISC, FLAME, GEAR, GIANT, GOLD_KINDS, LASER, MOVE, OVERLOAD, REPAIR, REVIVE, ROCKET, STRIKE, SWAP, WEAPONS, buildTuning, gearOf, isGold,
  isWeapon, type BeaconSkill, type BeamSkill, type LauncherSkill, type MatchData,
} from '../../src/game/tuning';
import { createWorld, stepWorld, type World } from '../../src/game/world';
import { Host } from '../../src/net/host';
import { LocalMatch } from '../../src/match';
import { Guest } from '../../src/net/guest';
import { buildNet } from '../../src/net/rules';
import { Stage, aimAt, aimTo, count, flat, ice, jupiter, mix, moon, openField, rafts, track, tuning } from './helpers';

const [TOILET, LAVABO, PAN, FRIDGE] = [0, 1, 2, 4];
const gear = (kind: number, rules = tuning) => gearOf(kind, rules)!;
const launcher = (kind: number) => gear(kind).skill as LauncherSkill;
const full = (c: CarState) => tuning.cars[c.model].hp;
const fire = { attack: true };
/** The player at the south, an enemy so many metres north of them, both looking north. */
const duel = (far = 15, enemy = TOILET, arena = flat) => new Stage([[TOILET, 0, 0], [enemy, 0, far]], arena);
const arm = (s: Stage, kind: number, car = 0) => takeGear(s.car(car), kind, tuning);
const lost = (s: Stage, i: number) => full(s.car(i)) - s.car(i).hp;

describe('health and armour', () => {
  it('[G1] gives back 35, never more than a whole car has, and whoever has lost nothing leaves it lying', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    dropItem(s.world, REPAIR, { x: 0, y: 0, z: 0 }, 1, flat, tuning);
    s.run(30);
    expect([s.world.items.length, count(s.events, 'taken')]).toEqual([1, 0]);
    s.car(0).hp = 20;
    s.run(1);
    expect([s.car(0).hp, s.world.items.length, count(s.events, 'taken')]).toEqual([55, 0, 1]);
    s.car(0).hp = full(s.car(0)) - 5;
    arm(s, REPAIR);
    expect(s.car(0).hp).toBe(full(s.car(0)));
  });

  it('[G2] armour is hurt first, and does not add up', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    const c = s.car(0);
    arm(s, ARMOR);
    arm(s, ARMOR);
    expect(c.armor).toBe(30);
    hurt(c, 20, -1, 'shot', c, tuning, []);
    expect([c.armor, lost(s, 0)]).toEqual([10, 0]);
    hurt(c, 25, -1, 'shot', c, tuning, []);
    expect([c.armor, lost(s, 0)]).toEqual([0, 15]);
  });

  it('[G3] neither the dome nor a fall asks for it', () => {
    const s = new Stage([[TOILET, 0, 25]], rafts);
    s.car(0).x = 30;
    arm(s, ARMOR);
    s.until(() => !s.car(0).alive);
    expect(count(s.events, 'knockout')).toBe(1);
  });
});

describe('weapons', () => {
  it('[G4] takes the place of the gun until it is empty, then that is back; another one takes its place', () => {
    const s = duel(200);
    const own = skillIn(s.car(0), ATTACK, tuning)!.name;
    arm(s, ROCKET);
    expect(skillIn(s.car(0), ATTACK, tuning)!.name).toBe(gear(ROCKET).name);
    for (let left = launcher(ROCKET) && gear(ROCKET).ammo; left > 0; left--) {
      expect(s.car(0).ammo).toBe(left);
      s.run(launcher(ROCKET).cooldown, fire);
    }
    expect([s.car(0).weapon, s.car(0).ammo, skillIn(s.car(0), ATTACK, tuning)!.name]).toEqual([-1, 0, own]);
    arm(s, DISC);
    arm(s, LASER);
    expect([s.car(0).weapon, s.car(0).ammo]).toEqual([LASER, gear(LASER).ammo]);
  });

  it('[G5] Nộ goes first, and the weapon waits behind it', () => {
    const s = duel(200);
    arm(s, DISC);
    Object.assign(s.car(0).slots[ATTACK], { boost: 60, kind: GIANT });
    s.run(1, fire);
    expect(s.world.projectiles.map((p) => p.thing)).toEqual([TOILET]);
    expect(s.car(0).ammo).toBe(gear(DISC).ammo);
    s.run(200, fire);
    expect(s.car(0).ammo).toBeLessThan(gear(DISC).ammo);
  });

  it('[G6] a rocket hurts the car it hits most, and everybody next to it', () => {
    const s = new Stage([[TOILET, 0, 0], [TOILET, 0, 20], [TOILET, 4, 20], [TOILET, 14, 20]]);
    arm(s, ROCKET);
    aimAt(s, 0, 1);
    s.tap(0, 'attack');
    const took = s.until(() => count(s.events, 'boom') > 0);
    expect(took).toBeGreaterThan(30); // slow enough to get out of its way
    const { damage, blast } = launcher(ROCKET);
    expect([1, 2, 3].map((i) => lost(s, i))).toEqual([damage, blast!.splash, 0]);
    expect(lost(s, 0)).toBe(0);
  });

  it('[G7] a shield stops a rocket, and a mirror sends it back', () => {
    for (const mirror of [false, true]) {
      const s = duel(15, mirror ? TOILET : FRIDGE);
      arm(s, ROCKET);
      if (mirror) give(s.car(1), 'mirror', 1000);
      aimAt(s, 0, 1);
      if (!mirror) s.car(1).yaw = Math.PI;
      s.run(1, fire, { defense: !mirror });
      const ends = s.run(200);
      expect(lost(s, 1), `${mirror}`).toBe(0);
      expect(count(ends, 'mirrored')).toBe(mirror ? 1 : 0);
      expect(lost(s, 0)).toBe(mirror ? launcher(ROCKET).damage : 0);
    }
  });

  it('[G8] a plate bounces off walls three times and then breaks, and gets nobody twice', () => {
    const wall = (z: number) => ({ kind: 'box' as const, x: 0, z, yaw: 0, width: 40, length: 2, height: 6 });
    const arena = openField([wall(12), wall(-12)]);
    const s = new Stage([[TOILET, 0, 0]], arena);
    arm(s, DISC);
    s.run(1, fire);
    const [p] = s.world.projectiles;
    expect([p.thing, p.bounces]).toEqual([PLATE, 3]);
    s.run(1);
    expect(p.dz).toBe(1);
    s.until(() => p.bounces === 2);
    expect(p.dz).toBe(-1);
    s.until(() => s.world.projectiles.length === 0);
    expect(count(s.events, 'bounced')).toBe(3);
    expect(p.flown).toBeCloseTo(launcher(DISC).range, 0);
    expect(lost(s, 0)).toBe(0); // it has flown past its own car, and that does not count
  });

  it('[G8] around a corner a plate finds somebody whom a straight shot would not', () => {
    const arena = openField([{ kind: 'box', x: 0, z: 20, yaw: 45, width: 12, length: 1, height: 6 }]);
    for (const side of [-1, 1]) {
      const s = new Stage([[TOILET, 0, 0], [TOILET, side * 15, 20]], arena);
      arm(s, DISC);
      s.run(1, fire);
      s.run(90);
      expect(lost(s, 1) > 0, `${side}`).toBe(side === (s.events.some((e) => e.type === 'hit') ? side : 0));
      if (lost(s, 1) > 0) expect(count(s.events, 'bounced')).toBe(1);
    }
  });

  it('[G9] the laser loads first, for everybody to see, and then it is there at once', () => {
    const s = duel(70);
    const { windup, damage } = gear(LASER).skill as BeamSkill;
    arm(s, LASER);
    aimAt(s, 0, 1);
    s.run(1, fire);
    s.run(windup - 1);
    expect([lost(s, 1), s.car(0).ammo]).toEqual([0, gear(LASER).ammo]);
    const now = s.run(1);
    expect(now.find((e) => e.type === 'beam')).toMatchObject({ car: 0, hit: 1 });
    expect([lost(s, 1), s.car(0).ammo]).toEqual([damage, gear(LASER).ammo - 1]);
    // Whoever freezes the driver in the meantime keeps them from it.
    s.run(120);
    s.run(1, fire);
    control(s.car(0), 'freeze', 60, 1);
    s.run(120);
    expect([count(s.events, 'beam'), s.car(0).ammo]).toEqual([1, gear(LASER).ammo - 1]);
  });

  it('[G9] a wall stops it, and so does a shield', () => {
    const s = new Stage([[TOILET, 0, 0], [TOILET, 0, 30]], openField([{ kind: 'box', x: 0, z: 15, yaw: 0, width: 8, length: 2, height: 6 }]));
    arm(s, LASER);
    s.run(1, fire);
    const beam = s.run(40).find((e) => e.type === 'beam')!;
    expect(beam).toMatchObject({ hit: -1 });
    expect('z' in beam && beam.z).toBeCloseTo(14, 0);
    expect(lost(s, 1)).toBe(0);
    const t = duel(30);
    give(t.car(1), 'invulnerable', 1000);
    arm(t, LASER);
    aimAt(t, 0, 1);
    t.run(1, fire);
    expect(count(t.run(40), 'blocked')).toBe(1);
    expect(lost(t, 1)).toBe(0);
  });

  it('[G10] the flame lasts for four seconds of holding the button, however often it is let go, and sets on fire', () => {
    const s = duel(7, FRIDGE);
    s.car(1).hp = 1000;
    arm(s, FLAME);
    aimAt(s, 0, 1);
    let held = 0;
    for (let i = 0; s.car(0).weapon === FLAME && i < 2000; i++) {
      const on = i % 50 < 30;
      s.run(1, { attack: on });
      if (s.car(0).slots[ATTACK].strong === FLAME && s.car(0).slots[ATTACK].active > 0) held++;
      if (on && i === 20) expect(has(s.car(1), 'burn')).toBe(true);
    }
    expect(Math.abs(held - gear(FLAME).ammo)).toBeLessThan(12); // the tick on which the button goes down is free
    expect(s.events.some((e) => e.type === 'hurt' && e.how === 'flame' && e.by === 0)).toBe(true);
    expect(s.events.some((e) => e.type === 'hurt' && e.how === 'burn')).toBe(true);
  });

  it('[G11] the beacon calls something down that takes its time, and hurts most in the middle, but never whoever has called it', () => {
    const { delay, blast, range } = gear(BEACON).skill as BeaconSkill;
    const s = new Stage([[TOILET, 0, 0], [TOILET, 0, 20], [TOILET, 8, 20], [TOILET, 30, 20]]);
    arm(s, BEACON);
    aimTo(s, 0, 0, 0, 20);
    s.run(1, fire);
    const [item] = s.world.items;
    expect(item).toMatchObject({ kind: STRIKE, by: 0, y: 0 });
    expect(Math.hypot(item.x, item.z - 20)).toBeLessThan(1.5);
    expect(s.car(0).weapon).toBe(-1);
    const took = s.until(() => count(s.events, 'boom') > 0);
    expect(Math.abs(took - delay)).toBeLessThan(2);
    expect(lost(s, 1)).toBeCloseTo(blast.splash, 0);
    expect(lost(s, 2)).toBeLessThan(blast.splash);
    expect(lost(s, 2)).toBeGreaterThanOrEqual(blast.splash * 0.5);
    expect([lost(s, 3), lost(s, 0), s.world.items.length]).toEqual([0, 0, 0]);
    // Further away than it reaches it comes down where that ends, and its own caller may stand there.
    const t = new Stage([[TOILET, 0, 0]]);
    arm(t, BEACON);
    t.run(1, fire);
    expect(Math.hypot(t.world.items[0].x, t.world.items[0].z)).toBeCloseTo(range, 0);
  });
});

describe('golden ones', () => {
  it('[G12] with Quá Tải everything hurts half as much again, and nothing takes hold of the car', () => {
    const shots = (loaded: boolean) => {
      const s = duel(12);
      if (loaded) arm(s, OVERLOAD);
      aimAt(s, 0, 1);
      s.run(60, fire);
      return lost(s, 1);
    };
    expect(shots(true) / shots(false)).toBeCloseTo(1.5);
    const s = duel();
    control(s.car(0), 'root', 300, 1);
    arm(s, OVERLOAD);
    expect(has(s.car(0), 'root')).toBe(false);
    expect(control(s.car(0), 'freeze', 60, 1)).toBe(false);
    s.run(gear(OVERLOAD).time + 1);
    expect(control(s.car(0), 'freeze', 60, 1)).toBe(true);
  });

  it('[G13] with the charm a car gets up once where it is, and whoever did it still has the credit', () => {
    const s = duel();
    arm(s, REVIVE);
    s.car(0).x = 3;
    Object.assign(s.car(0).slots[MOVE], { active: 10 });
    hurt(s.car(0), 999, 1, 'shot', s.car(0), tuning, []);
    const now = s.run(1);
    expect(now.find((e) => e.type === 'revived')).toMatchObject({ car: 0, by: 1 });
    expect(count(now, 'knockout')).toBe(0);
    const c = s.car(0);
    expect([c.alive, c.hp, c.charm, c.x, s.car(1).knockouts]).toEqual([true, full(c) / 2, false, 3, 1]);
    expect(hurt(c, 10, 1, 'shot', c, tuning, [])).toBe(false); // for a moment
    s.run(gear(REVIVE).time + 1);
    hurt(c, 999, 1, 'shot', c, tuning, []);
    expect(count(s.run(1), 'knockout')).toBe(1);
  });

  it.each([jupiter, mix, moon, ice])('[G13] on $name whoever falls, burns or is out of the dome gets up somewhere safe', (arena) => {
    const world = createWorld(arena, tuning, 1, [TOILET, TOILET], 2, 'still', false, true);
    referee(world, [], () => true, () => TOILET, arena, tuning);
    while (isLocked(world)) stepWorld(world, [], arena, tuning);
    world.tick = world.match!.start + tuning.stages[0].hold + tuning.stages[0].shrink; // the first ring is closed
    const [c] = world.cars;
    takeGear(c, REVIVE, tuning);
    const { x, z } = arena.dome;
    Object.assign(c, { x: x + arena.dome.sizes[0], z, y: arena.abyss ? -tuning.handling.fallDepth - 1 : 0, hp: arena.abyss ? c.hp : 0 });
    const events = stepWorld(world, [], arena, tuning);
    expect(count(events, 'revived')).toBe(1);
    expect(Math.hypot(c.x - x, c.z - z)).toBeLessThan(world.domeRadius);
    for (let i = 0; i < 240; i++) stepWorld(world, [], arena, tuning);
    expect(c.hp).toBe(full(c) / 2);
  });

  it('[G14] a bot that has it looks straight at a better car than its own until it has that', () => {
    const swaps = [1, 2, 3, 4].map((seed) => {
      const world = createWorld(moon, tuning, seed, [0, 1, 2, 3, 4, 5], 0, 'fight', false);
      for (const c of world.cars) takeGear(c, SWAP, tuning);
      let n = 0;
      for (let t = 0; t < 1200; t++) n += count(stepWorld(world, [], moon, tuning), 'swapped');
      return n;
    });
    expect(Math.min(...swaps)).toBeGreaterThan(0);
  });

  it('[G14] F held on a car for a second swaps all of it, but not who they are and where', () => {
    const s = duel(20, LAVABO);
    arm(s, SWAP);
    arm(s, ROCKET, 1);
    arm(s, ARMOR, 1);
    arm(s, REVIVE, 1);
    s.car(0).hp = 10;
    s.car(0).effects.push({ kind: 'doom', time: 9999, amount: 10, by: 1 });
    Object.assign(s.car(1).slots[DEFENSE], { wait: 300 });
    aimAt(s, 0, 1);
    s.run(30, { use: true });
    expect(has(s.car(0), 'lock')).toBe(true);
    s.run(1); // let go: from the start again
    expect(has(s.car(0), 'lock')).toBe(false);
    const took = s.until(() => count(s.events, 'swapped') > 0, { use: true });
    expect(Math.abs(took - gear(SWAP).time)).toBeLessThan(3);
    const [a, b] = s.world.cars;
    expect([a.model, b.model, b.hp, a.hp]).toEqual([LAVABO, TOILET, 10, tuning.cars[LAVABO].hp]);
    expect([a.weapon, a.ammo, a.armor, b.weapon, b.armor]).toEqual([ROCKET, gear(ROCKET).ammo, 30, -1, 0]);
    expect([a.charm, b.charm, a.swap, a.id, a.z, b.z]).toEqual([false, true, false, 0, 0, 20]);
    expect(a.slots[DEFENSE].wait).toBeGreaterThan(200);
    expect([has(a, 'doom'), has(b, 'doom')]).toEqual([true, false]);
    // Not again for a while
    takeGear(b, SWAP, tuning);
    aimAt(s, 1, 0);
    s.run(120, {}, { use: true });
    expect(count(s.events, 'swapped')).toBe(1);
  });

  it('[G14] not through a wall, not too far, not with somebody whom nothing can hurt', () => {
    const tries: [string, Stage, (s: Stage) => void][] = [
      ['wall', duel(20, LAVABO, openField([{ kind: 'box', x: 0, z: 10, yaw: 0, width: 8, length: 2, height: 6 }])), () => undefined],
      ['far', duel(gear(SWAP).range + 2, LAVABO), () => undefined],
      ['safe', duel(20, LAVABO), (s) => give(s.car(1), 'invulnerable', 999)],
      ['beside', duel(20, LAVABO), (s) => { s.car(0).aimYaw += 0.5; }],
    ];
    for (const [name, s, set] of tries) {
      arm(s, SWAP);
      aimAt(s, 0, 1);
      set(s);
      s.run(150, { use: true });
      expect(count(s.events, 'swapped'), name).toBe(0);
    }
  });
});

describe('when and where they fall', () => {
  /** What has fallen of these, and when it was announced, in seconds. */
  function watch(cars: number, seconds: number, arena = track, seed = 1, alone = false): { at: number; kind: number; x: number; z: number }[] {
    const world: World = createWorld(arena, tuning, seed, Array(cars).fill(TOILET) as number[], cars, 'still');
    if (alone) Object.assign(world, { dropTime: 0, powerTime: 0, supplyTime: 0 });
    const found: { at: number; kind: number; x: number; z: number }[] = [];
    for (let i = 1; i <= seconds * 60; i++) {
      const known = world.nextItem;
      stepWorld(world, [], arena, tuning);
      for (const { id, kind, x, z } of world.items) if (id >= known && gearOf(kind, tuning)) found.push({ at: i / 60, kind, x, z });
      world.items = world.items.filter((o) => o.fall > 0);
      for (const c of world.cars) if (c.alive) c.hp = full(c);
    }
    return found;
  }

  it('[G15] one for every four cars every 12 s from 0:10, more weapons than anything else', () => {
    const list = watch(10, 47).filter(({ kind }) => !isGold(kind));
    expect([10, 22, 34, 46].map((t) => list.filter(({ at }) => at === t).length)).toEqual([3, 3, 3, 3]);
    expect(list).toHaveLength(12);
    const many = [1, 2, 3].flatMap((seed) => watch(20, 180, track, seed)).filter(({ kind }) => !isGold(kind));
    const share = (test: (kind: number) => boolean) => many.filter(({ kind }) => test(kind)).length / many.length;
    expect(share(isWeapon)).toBeGreaterThan(0.45);
    expect(share(isWeapon)).toBeLessThan(0.65);
    expect(share((k) => k === REPAIR)).toBeGreaterThan(share((k) => k === ARMOR));
    expect(new Set(many.map(({ kind }) => kind)).size).toBe(WEAPONS.length + 2);
  });

  it.each([track, moon, jupiter, mix, ice])('[G16] on $name the golden ones come at 0:50 and 1:50, on the free pad nearest to the middle, each kind once in three', (arena) => {
    const list = watch(2, 171, arena, 1, true).filter(({ kind }) => isGold(kind));
    expect(list.map(({ at }) => at)).toEqual([50, 110, 170]);
    expect(list.map(({ kind }) => kind).sort()).toEqual(GOLD_KINDS);
    const near = Math.min(...arena.pads.map((p) => Math.hypot(p.x - arena.dome.x, p.z - arena.dome.z)));
    for (const { x, z } of list) expect(Math.hypot(x - arena.dome.x, z - arena.dome.z)).toBeCloseTo(near, 3);
  });

  it('[G17] from the second round on, with five cars or more, the last two of the table begin with a weapon', () => {
    for (const cars of [4, 5]) {
      const world = createWorld(track, tuning, 1, Array(cars).fill(TOILET) as number[], cars, 'still', true, true);
      const judge = (events = stepWorld(world, [], track, tuning)) => referee(world, events, () => true, () => TOILET, track, tuning);
      judge([]);
      expect(world.cars.every((c) => c.weapon === -1)).toBe(true);
      while (isLocked(world)) judge();
      // The first car goes out first, and so on.
      for (const c of world.cars.slice(0, -1)) {
        c.hp = 0;
        judge();
      }
      for (let i = 0; world.match!.round === 1 && i < 2000; i++) judge();
      expect(world.match!.round).toBe(2);
      expect(world.cars.filter((c) => c.weapon >= 0).map((c) => c.id)).toEqual(cars < 5 ? [] : [0, 1]);
    }
  });
});

describe('the quick knobs', () => {
  const withQuick = (values: Partial<Record<keyof MatchData['quick']['knobs'], number>>) => {
    const data = structuredClone(matchJson);
    for (const [key, value] of Object.entries(values)) data.quick.knobs[key as 'first'].value = value;
    return buildTuning(undefined, undefined, undefined, undefined, data);
  };

  it('[G18] say when the dome begins to close in, and how fast', () => {
    expect(domeAt(0, moon, tuning).wait).toBe(toTicks(30));
    const soon = withQuick({ first: 5, pace: 2 });
    expect(domeAt(0, moon, soon).wait).toBe(toTicks(5));
    expect(domeAt(toTicks(5) + toTicks(15), moon, soon).radius).toBeCloseTo(moon.dome.sizes[1], 5);
    expect(domeAt(0, moon, withQuick({ first: 0 }))).toMatchObject({ wait: 0 });
  });

  it('[G19] give every car more health, in the middle of a match as well', () => {
    const more = withQuick({ health: 2 });
    expect(more.cars.map((c) => c.hp)).toEqual(tuning.cars.map((c) => c.hp * 2));
    const match = new LocalMatch(flat, tuning, 1, [TOILET, PAN], 'still', false, false);
    match.world.cars[1].hp = tuning.cars[PAN].hp / 4;
    match.retune(more);
    expect(match.world.cars.map((c) => c.hp)).toEqual([more.cars[TOILET].hp, more.cars[PAN].hp / 4]);
    match.retune(tuning);
    expect(match.world.cars[0].hp).toBe(tuning.cars[TOILET].hp);
  });

  it('[G19] a car with five times its health travels as it is', () => {
    const more = withQuick({ health: 5 });
    const host = new Host(moon, more, buildNet(), 1, [FRIDGE, FRIDGE], 2, 'still', false);
    const guest = new Guest(moon, more, buildNet(), () => undefined);
    const me = host.join(FRIDGE);
    for (let i = 0; i < 4; i++) host.step();
    Object.assign(host.world.cars[me], { hp: 712.5, armor: 12.25, weapon: FLAME, ammo: 140, charm: true });
    guest.receive(host.snapshot(me));
    guest.tick(neutralInput(), 0);
    expect(guest.world.cars[me]).toMatchObject({ hp: 712.5, armor: 12.25, weapon: FLAME, ammo: 140, charm: true, swap: false });
  });
});

it('[G20] another car keeps what has been picked up, and every number of these has a name', () => {
  const s = duel();
  arm(s, ROCKET);
  arm(s, REVIVE);
  setModel(s.car(0), PAN, tuning);
  expect([s.car(0).weapon, s.car(0).charm]).toEqual([ROCKET, true]);
  for (const id of GEAR) for (const knob of Object.values(gearJson.kinds[id].knobs)) expect(knob.label.length, id).toBeGreaterThan(3);
  const world = createWorld(track, tuning, 1, [TOILET], 1);
  const seen = new Set<number>();
  for (let i = 0; i < 60; i++) {
    armAtRandom(world.cars[0], world, tuning);
    seen.add(world.cars[0].weapon);
  }
  expect([...seen].sort()).toEqual(WEAPONS);
});
