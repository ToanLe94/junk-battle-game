import { describe, expect, it } from 'vitest';
import type { Arena } from '../../src/game/arena';
import { groundSpeed, neutralInput, setModel } from '../../src/game/car';
import { control, give, has, strongest } from '../../src/game/effects';
import type { SimEvent } from '../../src/game/events';
import { dropItem, hazardOf } from '../../src/game/items';
import { coolDown } from '../../src/game/kit';
import { swapCars } from '../../src/game/moves';
import { isTrail } from '../../src/game/pools';
import {
  DEFENSE, FAN, KINDS, MOVE, POWERS, RAPID, SHACKLE, SLOTS, THUNDER, TRAP, powerOf, strikesAll, type PowerId, type ShieldSkill, type Tuning,
} from '../../src/game/tuning';
import { createWorld, stepWorld, type World } from '../../src/game/world';
import { ALL_CARS, Stage, aimAt, count, flat, ice, jupiter, mix, moon, spec, track, tuning, type Buttons } from './helpers';
import { FRIDGE, LAVABO, PAN, TOASTER, TOILET, boost, lost } from './nine';

// The items that are not for one skill: every skill ready again in no time, and lightning or irons for everybody else. [I31] and so on
// are the acceptance criteria in design/systems/items.md, section 9. What they look and sound like is in powerLooks.test.ts.

const { powerRules, rules } = tuning;
const [rapid, thunder, shackle] = [RAPID, THUNDER, SHACKLE].map((kind) => powerOf(kind, tuning)!);
/** Ticks from the moment somebody picks one up until it comes down on the others. */
const { delay: DELAY } = powerRules;
const idle = (world: World) => world.cars.map((c) => neutralInput(c.aimYaw));
/** The same rules with other numbers of these items in the bag. */
const sharing = (shares: Partial<Record<PowerId, number>>): Tuning => ({ ...tuning, powers: tuning.powers.map((p) => ({ ...p, share: shares[p.id] ?? p.share })) });

/** An item of this kind lands on car `i` right now. */
function take(s: Stage, i: number, kind: number): SimEvent[] {
  dropItem(s.world, kind, s.car(i), 1, flat, tuning);
  const events = s.run(1);
  expect(events.filter((e) => e.type === 'taken')).toMatchObject([{ car: i, kind }]);
  return events;
}
type Struck = Extract<SimEvent, { type: 'struck' }>;
const struck = (events: SimEvent[]): Struck[] => events.filter((e) => e.type === 'struck');
/** Whom it came down on, and who was safe from it. */
const victims = (events: SimEvent[]) => struck(events).map(({ car, safe }) => [car, safe]);

describe('items for the whole arena: when and where', () => {
  /** What is announced in so many seconds, while nobody can take anything: [the second, its kind]. `clear` empties the pads all the time. */
  function announced(arena: Arena, cars: number, seconds: number, { seed = 1, rules = tuning, skills = false, clear = true, on = true } = {}): [number, number][] {
    const world = createWorld(arena, rules, seed, Array.from({ length: cars }, () => TOILET), cars, 'still', on);
    if (!skills) world.dropTime = 0;
    world.hazardTime = world.supplyTime = world.goldTime = 0;
    const found: [number, number][] = [];
    for (let i = 1; i <= 60 * seconds; i++) {
      for (const c of world.cars) Object.assign(c, { y: 100, vy: 0 });
      const known = world.nextItem;
      stepWorld(world, idle(world), arena, rules);
      for (const { id, kind, x, z, fall, life } of world.items) {
        if (id < known || !strikesAll(kind)) continue;
        found.push([i / 60, kind]);
        expect([fall, life]).toEqual([rules.drops.warning, rules.drops.life]);
        expect(arena.pads.filter((p) => p.x === x && p.z === z)).toHaveLength(1);
        expect(world.items.filter((o) => o.x === x && o.z === z)).toHaveLength(1);
      }
      if (clear) world.items = world.items.filter((o) => o.fall > 0);
    }
    return found;
  }

  it.each([track, moon, jupiter, mix, ice])('[I31] on $name the first is announced after 10 s and then one every 20 s, on a pad, however many cars there are', (arena) => {
    for (const cars of [1, 4, 19]) expect(announced(arena, cars, 71).map(([t]) => t), `${cars}`).toEqual([10, 30, 50, 70]);
    // The items for the skills take nothing away from them, nor the other way round.
    expect(announced(arena, 4, 71, { skills: true }).map(([t]) => t)).toEqual([10, 30, 50, 70]);
  });

  it('[I31] of every two there is one of each, in a different order every match', () => {
    const orders = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
      const kinds = announced(track, 1, 131, { seed }).map(([, kind]) => kind);
      expect(kinds).toHaveLength(7);
      for (const i of [0, 2, 4]) expect(kinds.slice(i, i + 2).sort()).toEqual([THUNDER, SHACKLE].sort());
      return kinds.join(' ');
    });
    expect(new Set(orders).size).toBeGreaterThan(3);
  });

  it('[I31] when there is something on every pad it waits for the first that gets free, and the next one comes 20 s after that', () => {
    const world = createWorld(track, tuning, 1, [TOILET], 1, 'still');
    Object.assign(world, { dropTime: 0, hazardTime: 0, supplyTime: 0, goldTime: 0 });
    for (const { x, z } of track.pads) dropItem(world, TRAP, { x, y: 0, z }, 1, track, tuning);
    for (const item of world.items) item.life = 1e6;
    const at: number[] = [];
    for (let i = 1; i <= 60 * 36; i++) {
      Object.assign(world.cars[0], { y: 100, vy: 0 });
      if (i === 60 * 14.5) world.items.splice(3, 1);
      const known = world.nextItem;
      stepWorld(world, idle(world), track, tuning);
      if (world.nextItem > known) at.push(i / 60);
      if (i === 60 * 20) world.items = world.items.filter((o) => !strikesAll(o.kind));
    }
    expect(at).toEqual([15, 35]);
  });

  it('[I31] none fall when they are switched off, nor on a bare field, and a kind of which there are none in the bag never comes', () => {
    const kinds = (arena: Arena, rules = tuning, on = true) => [...new Set(announced(arena, 2, 131, { rules, on }).map(([, kind]) => kind))].sort();
    expect(kinds(track, tuning, false)).toEqual([]);
    expect(kinds(flat)).toEqual([]);
    expect(kinds(track, sharing({ thunder: 0 }))).toEqual([SHACKLE]);
    expect(kinds(track, sharing({ shackle: 0 }))).toEqual([THUNDER]);
    expect(kinds(track, sharing({ thunder: 0, shackle: 0 }))).toEqual([]);
    /** How many of the first items for skills are of the first kind of these. */
    const rapids = (rules: Tuning, among: number) => {
      const world = Object.assign(createWorld(track, rules, 4, [TOILET], 1, 'still'), { supplyTime: 0, goldTime: 0 });
      let [n, known, found] = [0, 0, 0];
      while (n < among) {
        Object.assign(world.cars[0], { y: 100, vy: 0 });
        stepWorld(world, idle(world), track, rules);
        for (const { id, kind } of world.items) {
          if (id <= known || strikesAll(kind) || hazardOf(kind, rules)) continue;
          if (++n <= among && kind === RAPID) found++;
        }
        known = world.nextItem - 1;
        world.items.length = 0;
      }
      return found;
    };
    expect([rapids(tuning, 12), rapids(sharing({ rapid: 0 }), 10), rapids(sharing({ rapid: 3 }), 8)]).toEqual([2, 0, 3]);
  });
});

/** Traps of car 0 that lie there or fly as a mine. */
const lying = (s: Stage): number => s.world.mines.length + s.world.pools.filter((p) => !isTrail(p)).length;

describe('every skill ready again in no time', () => {
  /** Car 0 of this model presses all four buttons again and again, for so many ticks. Returns how long each skill had to wait after each use: [slot, ticks]. */
  function waits(s: Stage, ticks: number): [slot: number, wait: number][] {
    const found: [number, number][] = [];
    for (let t = 0; t < ticks; t++) {
      const before = s.car(0).slots.map((slot) => slot.wait);
      const press = t % 4 < 2;
      s.car(0).effects = s.car(0).effects.filter((e) => e.kind !== 'steady');
      s.run(1, { attack: true, trap: press, defense: press, move: press, aimYaw: t / 50, aimPitch: 0.1 });
      s.car(0).slots.forEach(({ wait }, i) => {
        if (wait > before[i]) found.push([i, wait]);
      });
    }
    return found;
  }
  const worst = (list: [number, number][], slot: number): number => Math.max(...list.filter(([i]) => i === slot).map(([, wait]) => wait));

  it.each(ALL_CARS.map((m) => [tuning.cars[m].name, m] as const))('[I32] %s: all four are ready at once and again half a second after each use, for 10 s, and then as before', (_, m) => {
    const { kit, boosted } = tuning.cars[m];
    for (const strong of [false, true]) {
      const s = new Stage([[m, 0, 0], [PAN, 0, 400]]);
      if (strong) for (const kind of [FAN, TRAP, DEFENSE, MOVE]) Object.assign(s.car(0).slots[tuning.items[kind].slot], { boost: 1e6, kind });
      for (const slot of s.car(0).slots) slot.wait = 700;
      take(s, 0, RAPID);
      expect(s.car(0).slots.map((slot) => slot.wait)).toEqual([0, 0, 0, 0]);
      expect(strongest(s.car(0), 'rapid')).toMatchObject({ time: rapid.duration });
      const found = waits(s, rapid.duration - 1);
      const skills = SLOTS.map((_name, i) => (strong ? boosted[tuning.items.findIndex((item) => item.slot === i && item.name !== tuning.items[0].name)] : kit![i]));
      for (const [i, { cooldown, name }] of skills.entries()) {
        const uses = found.filter(([slot]) => slot === i);
        expect(uses.length, name).toBeGreaterThan(i === TRAP ? 15 : 1);
        // Whoever has to wait less than that anyway still does. What breaks off early never waits longer.
        expect(worst(found, i), name).toBe(Math.min(cooldown, rapid.cooldown));
      }
      // It is over: what is used from now on takes its time again.
      expect(has(s.car(0), 'rapid')).toBe(true);
      s.run(1);
      expect(has(s.car(0), 'rapid')).toBe(false);
      const later = waits(s, 900);
      for (const [i, { cooldown, name }] of skills.entries()) expect(worst(later, i), name).toBe(cooldown);
    }
  });

  it('[I32] it lasts for 600 ticks, and a skill that is used on the last of them still counts', () => {
    for (const [more, wait] of [[0, rapid.cooldown], [1, 720]]) {
      const s = new Stage([[TOILET, 0, 0]]);
      take(s, 0, RAPID); // the first tick
      s.run(rapid.duration - 2 + more);
      s.run(1, { trap: true });
      expect(s.car(0).slots[TRAP].wait).toBe(wait);
    }
  });

  it('[I32] no skill of any car has to wait longer with it than without it', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    take(s, 0, RAPID);
    for (const { kit, boosted } of tuning.cars) {
      for (const skill of [...kit!, ...boosted]) expect(coolDown(s.car(0), skill, tuning), skill.name).toBe(Math.min(skill.cooldown, 30));
    }
    // One of them never took that long: the leaps of Lò Nướng Bánh with Siêu Tốc.
    expect(tuning.cars[TOASTER].boosted[MOVE].cooldown).toBeLessThan(rapid.cooldown);
  });

  it.each([['Bồn Cầu', TOILET], ['Lavabo', LAVABO]] as const)('[I32] %s may have five traps out there instead of two, until it throws the first one afterwards', (_, m) => {
    const throwing = (t: number): Buttons => ({ trap: t % 4 < 2, aimYaw: t / 40, aimPitch: -0.12 });
    const s = new Stage([[m, 0, 0], [PAN, 0, 400]]);
    boost(s, 0, TRAP); // ready again so soon that the limit is what counts
    let most = 0;
    for (let t = 0; t < 1200; t++) {
      s.run(1, throwing(t));
      most = Math.max(most, lying(s));
    }
    expect(most).toBe(rules.mineLimit);
    s.world.mines.length = s.world.pools.length = 0;
    take(s, 0, RAPID);
    for (let t = 1; t < rapid.duration - 40; t++) {
      s.run(1, throwing(t));
      most = Math.max(most, lying(s));
    }
    expect([most, lying(s)]).toEqual([rapid.traps, rapid.traps]);
    // They stay when it is over.
    s.run(60);
    expect(has(s.car(0), 'rapid')).toBe(false);
    expect(lying(s)).toBe(rapid.traps);
    const thrown = m === TOILET ? 'mineThrown' : 'laid';
    const before = count(s.events, thrown);
    s.until(() => count(s.events, thrown) > before, { trap: true });
    expect(lying(s)).toBe(rules.mineLimit);
  });

  it('[I32] a second one starts the 10 s again, and two do not add up', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    take(s, 0, RAPID);
    s.run(300);
    expect(strongest(s.car(0), 'rapid')!.time).toBe(300);
    take(s, 0, RAPID);
    expect(s.car(0).effects).toEqual([{ kind: 'rapid', time: 600, amount: 0 }]);
  });

  it('[I32] is lost with the car, goes with it in a swap, and stays when the test track hands out another car', () => {
    const s = new Stage([[TOILET, 0, 0], [FRIDGE, 40, 0]]);
    take(s, 0, RAPID);
    swapCars(s.car(0), s.car(1), tuning);
    expect(s.world.cars.map((c) => has(c, 'rapid'))).toEqual([false, true]);
    setModel(s.car(1), PAN, tuning);
    expect(s.car(1).effects).toMatchObject([{ kind: 'rapid', time: 600 }]);
    s.car(1).hp = 0;
    s.run(2 + rules.respawnDelay);
    expect(s.car(1).alive).toBe(true);
    expect(has(s.car(1), 'rapid')).toBe(false);
  });

  it('[I32] does nothing to anybody else, and nothing holds or hurts less because of it', () => {
    const s = new Stage([[TOILET, 0, 0], [PAN, 20, 0]]);
    s.car(1).slots[TRAP].wait = 700;
    take(s, 0, RAPID);
    s.run(DELAY + 5);
    expect(s.car(1)).toMatchObject({ effects: [], hp: spec(s.car(1)).hp });
    expect(s.car(1).slots[TRAP].wait).toBeGreaterThan(600);
    expect(control(s.car(0), 'freeze', 60, 1)).toBe(true);
    s.run(1, { trap: true });
    expect(lying(s)).toBe(0); // whoever is frozen cannot use any skill, however ready it is
  });
});

describe('lightning for everybody else', () => {
  it('[I33] strikes every other car 0.8 s after it was picked up, all of them on the same tick, once, and never whoever took it', () => {
    const s = new Stage([[TOILET, 0, 0], ...ALL_CARS.map((m, i): [number, number, number] => [m, 40 + 15 * i, 20 * i])]);
    const others = s.world.cars.slice(1);
    take(s, 0, THUNDER);
    expect(s.car(0).effects).toEqual([]);
    for (const c of others) expect(c.effects).toEqual([{ kind: 'doom', time: DELAY + 1, amount: THUNDER, by: 0 }]);
    expect(s.run(DELAY - 1)).toEqual([]);
    const events = s.run(1);
    expect(DELAY).toBe(48);
    expect(struck(events)).toEqual(others.map(({ id, x, z }) => ({ type: 'struck', kind: THUNDER, car: id, by: 0, safe: false, x, y: 0, z })));
    expect(events.filter((e) => e.type === 'hurt').map((e) => [e.car, e.by, e.how, e.amount])).toEqual(others.map(({ id }) => [id, 0, 'thunder', thunder.damage]));
    expect(s.world.cars.map((_, i) => lost(s, i))).toEqual([0, ...others.map(() => thunder.damage)]);
    for (const c of s.world.cars) expect(has(c, 'doom')).toBe(false);
    expect(s.run(300).filter((e) => e.type !== 'land')).toEqual([]);
  });

  it('[I33] a car on the ground keeps four tenths of its speed, one in the air all of it', () => {
    const drive = { throttle: 1 };
    const s = new Stage([[TOILET, 0, 0], [PAN, 60, 0], [PAN, 120, 0], [PAN, 180, 0]]);
    s.run(120, {}, drive, drive, drive);
    take(s, 0, THUNDER);
    s.run(DELAY - 1, {}, drive, drive, drive);
    Object.assign(s.car(2), { y: 6, vy: 0, grounded: false });
    give(s.car(3), 'fly', 600, 5);
    s.run(1, {}, drive, drive, drive);
    // They were as fast as each other: the last two show how fast.
    const fast = groundSpeed(s.car(2));
    expect(fast).toBeGreaterThan(12);
    expect(groundSpeed(s.car(1)) / fast).toBeCloseTo(thunder.keep, 1);
    expect(groundSpeed(s.car(3)) / fast).toBeGreaterThan(0.9);
    for (const i of [1, 2, 3]) expect(lost(s, i)).toBe(thunder.damage);
    // It goes on with full power: nothing holds it.
    s.run(60, {}, drive);
    expect(groundSpeed(s.car(1))).toBeGreaterThan(0.75 * fast);
  });

  it('[I33] a lid stops it, a shield takes the damage first, and whoever it does not get through to is not stopped either', () => {
    const drive = { throttle: 1 };
    const s = new Stage([[TOILET, 0, 0], [TOILET, 60, 0], [FRIDGE, 120, 0], [PAN, 180, 0]]);
    s.run(120, {}, drive, drive, drive);
    take(s, 0, THUNDER);
    s.run(DELAY - 10, {}, drive, drive, drive);
    s.run(9, {}, { ...drive, defense: true }, { ...drive, defense: true }, drive);
    const armour = strongest(s.car(2), 'shield')!.amount;
    expect(armour).toBeGreaterThan(thunder.damage);
    const before = s.world.cars.map(groundSpeed);
    const events = s.run(1, {}, drive, drive, drive);
    expect(victims(events)).toEqual([[1, true], [2, false], [3, false]]);
    expect(events.filter((e) => e.type === 'blocked')).toMatchObject([{ car: 1, by: 0 }]);
    expect(events.filter((e) => e.type === 'absorbed')).toMatchObject([{ car: 2, by: 0, left: armour - thunder.damage }]);
    expect([1, 2, 3].map((i) => lost(s, i))).toEqual([0, 0, thunder.damage]);
    for (const i of [1, 2]) expect(groundSpeed(s.car(i)) / before[i], `${i}`).toBeGreaterThan(0.95);
    expect(groundSpeed(s.car(3)) / before[3]).toBeLessThan(0.5);
    // A shield that takes a share of whatever comes takes its share of this as well.
    const t = new Stage([[TOILET, 0, 0], [LAVABO, 60, 0]]);
    boost(t, 1, DEFENSE);
    take(t, 0, THUNDER);
    t.run(DELAY - 5);
    t.run(5, {}, { defense: true });
    const { cut } = tuning.cars[LAVABO].boosted[DEFENSE] as unknown as Required<ShieldSkill>;
    expect(cut).toBeGreaterThan(0);
    expect(lost(t, 1)).toBeCloseTo(thunder.damage * (1 - cut), 9);
  });

  it('[I33] the knockouts belong to whoever picked it up, also when they are out themselves by then', () => {
    for (const out of [false, true]) {
      const s = new Stage([[TOILET, 0, 0], [PAN, 40, 0], [PAN, 80, 0]]);
      s.car(1).hp = thunder.damage;
      s.car(2).hp = thunder.damage + 1;
      take(s, 0, THUNDER);
      s.run(10);
      if (out) s.car(0).hp = 0;
      const events = s.run(DELAY - 10);
      expect(events.filter((e) => e.type === 'knockout')).toMatchObject([...(out ? [{ car: 0 }] : []), { car: 1, by: 0 }]);
      expect(s.car(0).knockouts).toBe(1);
      expect(s.car(2)).toMatchObject({ alive: true, hp: 1, hitBy: 0 });
    }
  });

  it('[I33] whoever is out has nothing to fear from it, not even if they come back before it is there', () => {
    const s = new Stage([[TOILET, 0, 0], [PAN, 40, 0], [PAN, 80, 0], [PAN, 120, 0]]);
    Object.assign(s.car(1), { alive: false, hp: 0, respawnTime: 20 });
    Object.assign(s.car(2), { alive: false, hp: 0, respawnTime: 500 });
    take(s, 0, THUNDER);
    expect(s.world.cars.map((c) => c.effects.length)).toEqual([0, 0, 0, 1]);
    s.run(10);
    s.car(3).hp = 0; // and this one is out before it comes down
    const events = s.run(DELAY);
    expect(s.car(1)).toMatchObject({ alive: true, hp: spec(s.car(1)).hp, effects: [] });
    expect(struck(events)).toEqual([]);
    expect(count(events, 'hurt')).toBe(0);
  });

  it('[I33] two at almost the same time: everybody gets what the others have picked up, each at its own time', () => {
    const s = new Stage([[TOILET, 0, 0], [PAN, 40, 0], [FRIDGE, 80, 0]]);
    take(s, 0, THUNDER);
    s.run(11);
    take(s, 1, SHACKLE);
    s.run(200);
    const first = s.events.findIndex((e) => e.type === 'struck');
    expect(struck(s.events.slice(first)).map(({ kind, by, car }) => [kind, by, car])).toEqual([[THUNDER, 0, 1], [THUNDER, 0, 2], [SHACKLE, 1, 0], [SHACKLE, 1, 2]]);
    expect([0, 1, 2].map((i) => [lost(s, i), has(s.car(i), 'root')])).toEqual([[0, true], [20, false], [20, true]]);
    // Two of the same kind on the same tick strike twice.
    const t = new Stage([[TOILET, 0, 0], [PAN, 40, 0], [FRIDGE, 80, 0]]);
    for (const i of [0, 1]) dropItem(t.world, THUNDER, t.car(i), 1, flat, tuning);
    t.run(DELAY + 1);
    expect([0, 1, 2].map((i) => lost(t, i))).toEqual([20, 20, 40]);
  });
});

describe('irons for everybody else', () => {
  it('[I34] all others are tied up 0.8 s after it was picked up, for 4 s, without being hurt, and drive on then', () => {
    const s = new Stage([[TOILET, 0, 0], ...ALL_CARS.map((m, i): [number, number, number] => [m, 40 + 15 * i, 20 * i])]);
    const drive = s.world.cars.map((_, i) => ({ throttle: i ? 1 : 0 }));
    take(s, 0, SHACKLE);
    s.run(DELAY - 1, ...drive);
    expect(struck(s.events)).toEqual([]);
    const events = s.run(1, ...drive);
    expect(victims(events)).toEqual(ALL_CARS.map((_, i) => [i + 1, false]));
    expect(struck(events).every((e) => e.kind === SHACKLE && e.by === 0)).toBe(true);
    expect(shackle.root).toBe(240);
    for (const c of s.world.cars.slice(1)) expect(strongest(c, 'root')).toMatchObject({ time: shackle.root, amount: SHACKLE, by: 0 });
    expect(has(s.car(0), 'root')).toBe(false);
    s.run(60, ...drive);
    for (const c of s.world.cars.slice(1)) expect(groundSpeed(c), spec(c).id).toBeLessThan(0.5);
    expect(s.until(() => !has(s.car(1), 'root'), ...drive)).toBe(shackle.root - 60);
    s.run(60, ...drive);
    for (const c of s.world.cars.slice(1)) {
      expect(has(c, 'root')).toBe(false);
      expect(groundSpeed(c), spec(c).id).toBeGreaterThan(5);
      expect(c.hp).toBe(spec(c).hp);
    }
  });

  it('[I34] they still aim, shoot, throw traps and raise their shields, and cannot run', () => {
    const s = new Stage([[PAN, 40, 0], [TOILET, 0, 0]]);
    take(s, 0, SHACKLE);
    s.run(DELAY);
    aimAt(s, 1, 0);
    const events = s.run(1, {}, { attack: true, trap: true, defense: true, move: true });
    expect([count(events, 'shot'), count(events, 'mineThrown'), has(s.car(1), 'invulnerable'), s.car(1).slots[MOVE].active]).toEqual([1, 1, true, 0]);
    s.run(30);
    expect(lost(s, 0)).toBeGreaterThan(0);
  });

  it('[I34] whoever flies, has their lid closed or has just been held is safe: the balls go to pieces', () => {
    const s = new Stage([[TOILET, 0, 0], [PAN, 40, 0], [PAN, 80, 0], [PAN, 120, 0], [PAN, 160, 0], [PAN, 200, 0]]);
    take(s, 0, SHACKLE);
    s.run(DELAY - 1);
    give(s.car(1), 'invulnerable', 60);
    give(s.car(2), 'fly', 60, 5);
    give(s.car(3), 'steady', 60);
    control(s.car(4), 'freeze', 60, 0);
    expect(victims(s.run(1))).toEqual([[1, true], [2, true], [3, true], [4, true], [5, false]]);
    expect(s.world.cars.map((c) => has(c, 'root'))).toEqual([false, false, false, false, false, true]);
    expect(has(s.car(2), 'fly')).toBe(true);
    // Whoever was held gets their time to run away, as after any other control.
    s.run(shackle.root);
    expect(s.car(5).effects).toMatchObject([{ kind: 'steady', time: rules.controlImmunity }]);
    take(s, 0, SHACKLE);
    s.run(DELAY);
    expect(victims(s.events).at(-1)).toEqual([5, true]);
  });
});

describe('bots and the items for the whole arena', () => {
  /** How many of so many bots go for an item of this kind that lies so far away. */
  function eager(kind: number, distance: number, bots = 200): number {
    let n = 0;
    for (let seed = 1; seed <= bots; seed++) {
      const world = createWorld(flat, tuning, seed, [TOILET, PAN], 1, 'fight', false);
      Object.assign(world.cars[0], { x: 0, z: -40 });
      Object.assign(world.cars[1], { x: 0, z: 0 });
      dropItem(world, kind, { x: distance, y: 0, z: 0 }, tuning.drops.warning, flat, tuning);
      stepWorld(world, idle(world), flat, tuning);
      if (world.bots[1]!.item === 1) n++;
    }
    return n / bots;
  }

  it('[I35] seven in ten go for one that strikes everybody else, from up to 90 m, and five in ten for the others, from up to 60 m', () => {
    for (const kind of [THUNDER, SHACKLE]) {
      expect(eager(kind, 40)).toBeCloseTo(0.7, 1);
      expect(eager(kind, 80)).toBeCloseTo(0.7, 1);
      expect(eager(kind, 95)).toBe(0);
    }
    for (const kind of [RAPID, TRAP]) {
      expect(Math.abs(eager(kind, 40) - 0.5)).toBeLessThan(0.1);
      expect(eager(kind, 80)).toBe(0);
    }
  });

  it('[I35] on their way to one they only turn around for one that is nearer, or that strikes everybody else', () => {
    const goal = (first: [kind: number, x: number], second: [kind: number, x: number]): Set<number> => {
      const found = new Set<number>();
      for (let seed = 1; seed <= 60; seed++) {
        const world = createWorld(flat, tuning, seed, [TOILET, PAN], 1, 'fight', false);
        Object.assign(world.cars[0], { x: 0, z: -40 });
        Object.assign(world.cars[1], { x: 0, z: 0 });
        dropItem(world, first[0], { x: first[1], y: 0, z: 0 }, 180, flat, tuning);
        stepWorld(world, idle(world), flat, tuning);
        if (world.bots[1]!.item !== 1) continue; // this one does not care for the first
        dropItem(world, second[0], { x: second[1], y: 0, z: 0 }, 180, flat, tuning);
        stepWorld(world, idle(world), flat, tuning);
        found.add(world.bots[1]!.item);
      }
      return found;
    };
    expect(goal([TRAP, 20], [MOVE, 50])).toEqual(new Set([1]));
    expect(goal([TRAP, 50], [MOVE, 20])).toEqual(new Set([1, 2]));
    expect(goal([TRAP, 20], [THUNDER, 50])).toEqual(new Set([1, 2]));
  });

  it('[I35] one in three raises its shield when it sees the lightning coming, and none before that', () => {
    for (const [kind, safe] of [[THUNDER, 6], [SHACKLE, 0]]) {
      const world = createWorld(flat, tuning, 1, Array(19).fill(TOILET), 1, 'roam', false);
      world.cars.forEach((c, i) => Object.assign(c, { x: 60 * i, z: 0 }));
      dropItem(world, kind, world.cars[0], 1, flat, tuning);
      const all: SimEvent[] = [];
      const lids: number[] = [];
      for (let t = 0; t <= DELAY; t++) {
        const events = stepWorld(world, idle(world), flat, tuning);
        for (const e of events) if (e.type === 'skill' && e.slot === DEFENSE && e.on) lids.push(DELAY - t);
        all.push(...events);
      }
      expect(struck(all)).toHaveLength(18);
      expect(struck(all).filter((e) => e.safe)).toHaveLength(safe);
      expect(lids).toHaveLength(safe);
      for (const left of lids) expect(left).toBeLessThanOrEqual(25); // no better than a person
    }
  });

  it('[I35] a bot that has all its skills ready again in no time uses them: more traps, more shields, more running', () => {
    /** What bot 1 does in ten seconds of a fight. */
    const does = (fast: boolean): number[] => {
      const n = [0, 0, 0];
      for (let seed = 1; seed <= 12; seed++) {
        const world = createWorld(track, tuning, seed, [TOILET, TOILET], 0, 'fight', false);
        for (let i = 0; i < 60 * 4; i++) stepWorld(world, [], track, tuning);
        if (fast) dropItem(world, RAPID, world.cars[1], 1, track, tuning);
        for (let i = 0; i < 600; i++) {
          for (const c of world.cars) c.hp = spec(c).hp;
          for (const e of stepWorld(world, [], track, tuning)) {
            if (e.type === 'mineThrown' && e.car === 1) n[0]++;
            if (e.type === 'skill' && e.car === 1 && e.on && e.slot !== 0) n[e.slot - 1]++;
          }
        }
      }
      return n;
    };
    const [slow, fast] = [does(false), does(true)];
    expect(fast[0]).toBeGreaterThan(2.5 * slow[0]);
    expect(fast[1]).toBeGreaterThan(1.5 * slow[1]);
    expect(fast[2]).toBeGreaterThan(1.2 * slow[2]);
  });
});

it('the three of them come after the items for the skills and the traps, and only two of them strike everybody else', () => {
  expect([RAPID, THUNDER, SHACKLE]).toEqual([9, 10, 11]);
  expect(POWERS.map((id) => tuning.powers.findIndex((p) => p.id === id))).toEqual([0, 1, 2]);
  expect(Array.from({ length: 12 }, (_, kind) => kind).filter(strikesAll)).toEqual([THUNDER, SHACKLE]);
  expect([RAPID, THUNDER, SHACKLE].some((kind) => kind < KINDS.length || hazardOf(kind, tuning))).toBe(false);
});
