import { describe, expect, it } from 'vitest';
import { covers, firmAt, levelAt, overlap, type Arena } from '../../src/game/arena';
import { groundSpeed, neutralInput, type CarState } from '../../src/game/car';
import { hurt } from '../../src/game/damage';
import { control, give, has } from '../../src/game/effects';
import { dropItem, hazardOf, orderItem, type Item } from '../../src/game/items';
import { HAZARDS, KINDS, TRAP, type HazardId } from '../../src/game/tuning';
import { createWorld, stepWorld, type World } from '../../src/game/world';
import { ALL_CARS, Stage, count, flat, ice, jupiter, mix, moon, openField, spec, track, tuning } from './helpers';
import { FRIDGE, PAN, TOILET } from './nine';

// The traps that fall from the sky: a bomb, and three things that tie a car up. [I18] and so on are the acceptance criteria in
// design/systems/items.md, section 9. What they look and sound like is in trapItems.test.ts.

const { hazards, hazardRules, drops } = tuning;
const kindOf = (id: HazardId): number => KINDS.length + HAZARDS.indexOf(id);
const BOMB = kindOf('bomb');
const TIES = (['gum', 'rope', 'chain'] as const).map(kindOf);
const bomb = hazardOf(BOMB, tuning)!;
const { area, splash } = bomb.blast!;
const idle = (world: World) => world.cars.map((c) => neutralInput(c.aimYaw));

/** A trap that lies on the ground of this stage since this very tick, unless it has landed on somebody. */
function put(s: Stage, kind: number, x = 0, z = 0): Item | undefined {
  dropItem(s.world, kind, { x, y: 0, z }, 1, flat, tuning);
  s.run(1);
  return s.world.items.at(-1);
}
/** A bomb goes off in the middle of this stage, because its time is over. */
function blow(s: Stage): void {
  put(s, BOMB)!.life = 1;
  s.run(1);
  expect(count(s.events, 'boom')).toBe(1);
}

describe('traps from the sky: when and where', () => {
  it.each([track, moon, jupiter, mix, ice])('[I18] on $name the first is announced after 12 s, then one every 12 s for every five cars, on open ground near a car', (arena) => {
    const { stepUpHeight, bodyHeight } = tuning.handling;
    const ends = arena.roads?.bridges.flatMap((b) => b.ends) ?? [];
    for (const cars of [2, 5, 6, 10]) {
      const world = createWorld(arena, tuning, cars, Array.from({ length: cars }, () => TOILET), cars, 'still');
      const at = new Map<number, number>();
      for (let i = 1; i <= 60 * 62; i++) {
        const before = new Set(world.items.map((o) => o.id));
        const lying = world.items.map(({ x, z }) => ({ x, z }));
        stepWorld(world, idle(world), arena, tuning);
        for (const { id, kind, x, y, z, fall, life } of world.items) {
          if (before.has(id) || !hazardOf(kind, tuning)) continue;
          at.set(id, i / 60);
          expect([fall, life]).toEqual([drops.warning, 1800]);
          // It bars nothing that somebody has to get to, and nothing is above it.
          for (const p of [...arena.pads, ...arena.spawns, ...ends, ...lying]) expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThanOrEqual(5);
          expect(overlap(arena, x, z, y, 2, stepUpHeight, bodyHeight)).toBeLessThanOrEqual(0);
          expect(firmAt(arena, x, z, y, 2)).toBe(true);
          expect(y).toBeCloseTo(levelAt(arena, x, z), 9);
          expect(arena.solids.some((s) => s.kind !== 'floor' && covers(s, x, z))).toBe(false);
          const far = world.cars.map((c) => Math.hypot(c.x - x, c.z - z));
          expect(Math.min(...far)).toBeLessThanOrEqual(30);
        }
      }
      expect([...at.values()], `${cars} cars`).toEqual([12, 24, 36, 48, 60].flatMap((t) => Array(Math.ceil(cars / 5)).fill(t)));
    }
  });

  it('[I18] two of every five are bombs, and the other three are one of each, in a different order every match', () => {
    const orders = [1, 2, 3, 4, 5, 6].map((seed) => {
      const world = createWorld(track, tuning, seed, [TOILET], 1, 'still');
      const kinds: number[] = [];
      let known = 0;
      for (let i = 0; i < 60 * 12 * 10 + 1; i++) {
        stepWorld(world, idle(world), track, tuning);
        for (const { id, kind } of world.items) if (id > known && hazardOf(kind, tuning)) kinds.push(kind);
        known = world.nextItem - 1;
      }
      expect(kinds).toHaveLength(10);
      for (const part of [kinds.slice(0, 5), kinds.slice(5)]) expect([...part].sort()).toEqual([BOMB, BOMB, ...TIES]);
      return kinds.join('');
    });
    expect(new Set(orders).size).toBeGreaterThan(3);
  });

  it('[I18] none fall when they are switched off, nor on a bare field, and a kind of which there are none in the bag never comes', () => {
    const run = (arena: Arena, on: boolean, rules = tuning) => {
      const world = createWorld(arena, rules, 3, [TOILET, TOILET], 2, 'still', on);
      const kinds = new Set<number>();
      for (let i = 0; i < 60 * 130; i++) {
        stepWorld(world, idle(world), arena, rules);
        for (const { kind } of world.items) if (hazardOf(kind, rules)) kinds.add(kind);
      }
      return [...kinds].sort();
    };
    expect(run(track, false)).toEqual([]);
    expect(run(flat, true)).toEqual([]);
    expect(run(track, true)).toEqual([BOMB, ...TIES]);
    const without = (ids: HazardId[]) => ({ ...tuning, hazards: hazards.map((h) => (ids.includes(h.id) ? { ...h, share: 0 } : h)) });
    expect(run(track, true, without(['bomb']))).toEqual(TIES);
    expect(run(track, true, without([...HAZARDS]))).toEqual([]);
  });

  it('they leave the pads to the items: those fall as often as they would without any traps', () => {
    const landed = (hazardTime: number) => {
      const world = createWorld(track, tuning, 5, [TOILET, TOILET], 2, 'still');
      world.hazardTime = hazardTime;
      const at: number[] = [];
      for (let i = 0; i < 60 * 60; i++) {
        for (const c of world.cars) Object.assign(c, { y: 100, vy: 0 }); // nobody takes anything
        for (const e of stepWorld(world, idle(world), track, tuning)) if (e.type === 'landed' && !hazardOf(e.kind, tuning)) at.push(i);
      }
      return at;
    };
    expect(landed(hazardRules.first)).toEqual(landed(0));
    expect(landed(0).length).toBeGreaterThan(15);
  });

  it('one that is asked for comes down in front of the car, where its driver looks, and not in or behind a wall', () => {
    for (const aimYaw of [0, 1.2, -2.5]) {
      const s = new Stage([[TOILET, 3, -4]]);
      s.car(0).aimYaw = aimYaw;
      orderItem(s.world, BOMB, s.car(0), flat, tuning);
      const [{ x, z, fall }] = s.world.items;
      expect([x, z]).toEqual([expect.closeTo(3 + 14 * Math.sin(aimYaw), 5), expect.closeTo(-4 + 14 * Math.cos(aimYaw), 5)]);
      expect(fall).toBe(20);
      s.run(30);
      expect(s.world.items).toHaveLength(1); // it does not fall onto the car itself
    }
    const wall = openField([{ kind: 'box', x: 0, z: 10, width: 40, length: 1, height: 6 }]);
    const s = new Stage([[TOILET, 0, 0]], wall);
    orderItem(s.world, BOMB, s.car(0), wall, tuning);
    expect(s.world.items[0].z).toBeLessThan(9.5);
  });
});

describe('the bomb', () => {
  it('[I19] goes off 30 s after it has landed, to the tick, and hurts everybody whose edge is within 8 m, once', () => {
    const edge = (m: number) => area + tuning.cars[m].radius;
    const s = new Stage([[TOILET, 5, 0], [PAN, 0, edge(PAN) - 0.01], [FRIDGE, -edge(FRIDGE) - 0.01, 0]]);
    put(s, BOMB);
    s.run(1799);
    expect(count(s.events, 'boom')).toBe(0);
    expect(s.world.items).toMatchObject([{ kind: BOMB, life: 1 }]);
    const events = s.run(1);
    expect(events.map((e) => e.type)).toEqual(['boom', 'hurt', 'hurt']);
    expect(events[0]).toMatchObject({ kind: BOMB, car: -1, x: 0, y: 0, z: 0 });
    expect(events.slice(1)).toMatchObject([{ car: 0, by: -1, how: 'bomb', amount: splash }, { car: 1, by: -1, how: 'bomb', amount: splash }]);
    expect(s.world.items).toEqual([]);
    expect(s.world.cars.map((c) => c.hp)).toEqual([100 - splash, 105 - splash, 135]);
    s.run(120);
    expect(count(s.events, 'boom')).toBe(1);
    expect(s.world.cars.map((c) => c.hp)).toEqual([100 - splash, 105 - splash, 135]);
  });

  it('[I20] goes off at once when the edge of a car comes within 0.8 m, however long it still had, and for everybody around', () => {
    const s = new Stage([[TOILET, 0, -6], [PAN, 4, 3], [FRIDGE, 40, 0]]);
    put(s, BOMB);
    const reach = spec(s.car(0)).radius + hazardRules.reach;
    s.run(60);
    s.until(() => count(s.events, 'boom') > 0, { throttle: 1 });
    expect(s.events.find((e) => e.type === 'boom')).toMatchObject({ car: 0 });
    expect(s.events.filter((e) => e.type === 'hurt').map((e) => [e.car, e.by, e.how])).toEqual([[0, -1, 'bomb'], [1, -1, 'bomb']]);
    expect(s.world.cars.map((c) => c.hp)).toEqual([100 - splash, 105 - splash, 135]);

    // To the centimetre, and not from above it.
    for (const [x, y, goes] of [[reach + 0.01, 0, 0], [reach - 0.01, 0, 1], [0, 1.6, 0]]) {
      const t = new Stage([[TOILET, 30, 0]]);
      put(t, BOMB);
      Object.assign(t.car(0), { x, y, vy: 0 });
      t.run(1);
      expect(count(t.events, 'boom'), `${x} ${y}`).toBe(goes);
    }
  });

  it('[I19] throws them away from it, the lighter the further, also the one that sits right on it', () => {
    const s = new Stage([[TOILET, 0, 4], [FRIDGE, -5, 0], [TOILET, 0, 0]]);
    put(s, BOMB); // it lands on the third one
    expect(count(s.events, 'boom')).toBe(1);
    const { push } = bomb.blast!;
    expect(groundSpeed(s.car(0))).toBeCloseTo(push / spec(s.car(0)).mass, 5);
    expect(groundSpeed(s.car(1))).toBeCloseTo(push / spec(s.car(1)).mass, 5);
    expect(s.car(0).vz).toBeGreaterThan(5);
    expect(s.car(1).vx).toBeLessThan(-5);
    expect(groundSpeed(s.car(2))).toBeGreaterThan(5);
    for (const c of s.world.cars) expect(c.vy).toBeGreaterThan(1);
  });

  it('[I22] does nothing to a car with its lid closed, and a shield takes the damage first', () => {
    const s = new Stage([[TOILET, 3, 0], [FRIDGE, -4, 0]]);
    give(s.car(0), 'invulnerable', 6000);
    s.run(1, {}, { defense: true });
    const armour = s.car(1).effects.find((e) => e.kind === 'shield')!.amount;
    expect(armour).toBeGreaterThan(splash);
    blow(s);
    expect(s.world.cars.map((c) => c.hp)).toEqual([100, 135]);
    expect(s.car(1).effects.find((e) => e.kind === 'shield')!.amount).toBe(armour - splash);
    expect(s.events.filter((e) => e.type === 'blocked')).toMatchObject([{ car: 0, by: -1 }]);
  });

  it('[I23] belongs to nobody: a knockout counts for whoever hurt that car in the last 5 s, and otherwise for nobody', () => {
    for (const [ago, by] of [[60, 1], [299, 1], [301, -1], [0, -1]]) {
      const s = new Stage([[TOILET, 3, 0], [PAN, 40, 0]]);
      if (ago) hurt(s.car(0), 5, 1, 'shot', s.car(0), tuning, []);
      s.car(0).hp = 10;
      s.run(Math.max(0, ago - 2));
      blow(s);
      expect(s.events.find((e) => e.type === 'knockout'), `${ago} ticks ago`).toMatchObject({ car: 0, by });
      expect(s.car(1).knockouts).toBe(by === 1 ? 1 : 0);
    }
    // Nobody gets a point for a car they have not touched, and a bomb wipes nobody's name off a car that lives on.
    const s = new Stage([[TOILET, 3, 0], [PAN, 40, 0]]);
    hurt(s.car(0), 5, 1, 'shot', s.car(0), tuning, []);
    blow(s);
    expect(s.car(0)).toMatchObject({ hitBy: 1, alive: true });
  });
});

describe('what ties a car up', () => {
  it.each([['gum', 3], ['rope', 4], ['chain', 5]] as const)('[I21] %s holds whoever touches it for %i s, and is gone then', (id, seconds) => {
    const kind = kindOf(id);
    for (const m of ALL_CARS) {
      const s = new Stage([[m, 0, -8], [TOILET, 30, 0]]);
      put(s, kind);
      s.until(() => count(s.events, 'snared') > 0, { throttle: 1 });
      expect(s.events.find((e) => e.type === 'snared')).toMatchObject({ kind, car: 0, held: true, x: 0, z: 0 });
      expect(s.world.items).toEqual([]);
      const [root] = s.car(0).effects;
      expect(root).toMatchObject({ kind: 'root', time: seconds * 60, amount: kind, by: -1 });
      expect(s.car(0).hp).toBe(spec(s.car(0)).hp); // it does not hurt
      s.run(60, { throttle: 1 });
      expect(groundSpeed(s.car(0)), tuning.cars[m].id).toBeLessThan(0.5);
      expect(s.until(() => !has(s.car(0), 'root'), { throttle: 1 })).toBe(seconds * 60 - 60);
      s.run(60, { throttle: 1 });
      expect(groundSpeed(s.car(0)), tuning.cars[m].id).toBeGreaterThan(5);
    }
  });

  it('[I21] whoever is tied up can still aim, shoot, throw a trap and close the lid, but not run', () => {
    const s = new Stage([[TOILET, 0, 0], [PAN, 0, 40]]);
    put(s, TIES[2]);
    expect(has(s.car(0), 'root')).toBe(true);
    s.run(1, { attack: true, aimYaw: 0.4 });
    s.run(1, { trap: true });
    s.run(1, { move: true });
    s.run(1, { defense: true });
    expect(s.car(0).aimYaw).toBeCloseTo(0.4, 9);
    expect(s.car(0).slots[3].active).toBe(0);
    expect(count(s.events, 'shot')).toBeGreaterThan(0);
    expect(count(s.events, 'mineThrown')).toBe(1);
    expect(has(s.car(0), 'invulnerable')).toBe(true);
  });

  it('[I21] nobody is tied up twice in a row: for 2.5 s after it, or while something else holds them, the next one only breaks', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    put(s, TIES[0]);
    s.run(180);
    expect(s.car(0).effects).toMatchObject([{ kind: 'steady' }]);
    put(s, TIES[1]);
    expect(s.events.filter((e) => e.type === 'snared').map((e) => e.held)).toEqual([true, false]);
    expect(has(s.car(0), 'root')).toBe(false);
    expect(s.world.items).toEqual([]);
    s.run(151);
    put(s, TIES[1]);
    expect(has(s.car(0), 'root')).toBe(true);

    for (const hold of [(c: CarState) => control(c, 'freeze', 60, -1), (c: CarState) => give(c, 'invulnerable', 60)]) {
      const t = new Stage([[TOILET, 0, 0]]);
      hold(t.car(0));
      put(t, TIES[1]);
      expect(t.events.find((e) => e.type === 'snared')).toMatchObject({ car: 0, held: false });
      expect(has(t.car(0), 'root')).toBe(false);
      expect(t.world.items).toEqual([]);
    }
  });

  it('[I21] nobody has touched it for 30 s: it is gone, without a sound', () => {
    for (const kind of TIES) {
      const s = new Stage([[TOILET, 6, 0]]);
      put(s, kind);
      s.run(1799);
      expect(s.world.items).toHaveLength(1);
      s.run(1);
      expect(s.world.items).toEqual([]);
      expect(s.events.map((e) => e.type)).toEqual(['landed']);
      expect(s.car(0)).toMatchObject({ hp: 100, effects: [] });
    }
  });

  it('takes the nearest of two, and nobody who flies or drives above it', () => {
    const s = new Stage([[TOILET, 2.0, 0], [TOILET, -1.9, 0]]);
    put(s, TIES[1]);
    expect(s.world.cars.map((c) => has(c, 'root'))).toEqual([false, true]);
    const t = new Stage([[TOILET, 0, 0]]);
    Object.assign(t.car(0), { y: 4 });
    dropItem(t.world, TIES[1], { x: 0, y: 0, z: 0 }, 1, flat, tuning);
    t.run(1);
    expect(t.world.items).toHaveLength(1);
  });

  it('does nothing good: no skill gets stronger, and a bot does not go for it', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    for (const kind of [BOMB, ...TIES]) put(s, kind);
    expect(s.car(0).slots.every((slot) => slot.boost === 0)).toBe(true);
    expect(s.car(0).slots[TRAP].kind).toBe(-1);
    expect(count(s.events, 'taken')).toBe(0);
  });
});

describe('bots and the traps from the sky', () => {
  /** The number of a trap that the bot in car 1 overlooks, and of one that it notices. */
  const [UNSEEN, SEEN] = [3, 1];

  /** A bot drives from one side to the other with a trap right in its way. Returns how often it runs into that. */
  function crossings(kind: number, id: number): number {
    let caught = 0;
    for (let i = 0; i < 40; i++) {
      const world = createWorld(flat, tuning, i + 1, [TOILET, i % 10], 1, 'roam', false);
      Object.assign(world.cars[0], { x: 0, z: 500 });
      Object.assign(world.cars[1], { x: 0, z: 0, yaw: 0, vz: 12 });
      world.nextItem = id;
      dropItem(world, kind, { x: ((i * 7) % 5) * 0.4 - 0.8, y: 0, z: 34 }, 1, flat, tuning);
      Object.assign(world.bots[1]!, { targetX: 0, targetZ: 70, way: 0, patience: 1e6 });
      for (let t = 0; t < 60 * 8 && world.cars[1].z < 60; t++) {
        const bot = world.bots[1]!;
        if (Math.hypot(bot.targetX - world.cars[1].x, bot.targetZ - world.cars[1].z) < 8) break;
        for (const e of stepWorld(world, idle(world), flat, tuning)) if (e.type === 'snared' || e.type === 'boom') caught++;
      }
      expect(world.cars[1].z + caught * 100, `${i}`).toBeGreaterThan(40); // it does get past
    }
    return caught;
  }

  it('[I24] they drive around a trap that they have noticed, and into one that they have overlooked', () => {
    for (const kind of [BOMB, TIES[1]]) {
      expect(crossings(kind, SEEN)).toBeLessThan(3);
      expect(crossings(kind, UNSEEN)).toBeGreaterThan(30);
    }
  });

  it('[I24] of four traps every bot overlooks one, and of four bots one overlooks the same trap', () => {
    const blind = (car: number, id: number) => {
      const world = createWorld(flat, tuning, 1, Array(car + 1).fill(TOILET), 0, 'roam', false);
      for (const c of world.cars) Object.assign(c, { x: 500 + 20 * c.id });
      Object.assign(world.cars[car], { x: 0, z: 0, yaw: 0 });
      world.nextItem = id;
      dropItem(world, TIES[0], { x: 0, y: 0, z: 12 }, 1, flat, tuning);
      Object.assign(world.bots[car]!, { targetX: 0, targetZ: 60, way: 0, patience: 1e6 });
      for (let t = 0; t < 12; t++) stepWorld(world, [], flat, tuning);
      return Math.abs(world.bots[car]!.way) < 0.01; // straight at it
    };
    for (let k = 0; k < 4; k++) {
      expect([1, 2, 3, 4].filter((id) => blind(k, id))).toHaveLength(1);
      expect([0, 1, 2, 3].filter((car) => blind(car, k + 5))).toHaveLength(1);
    }
  });

  it('[I24] they keep away from a bomb in its last seconds, whatever they are up to, unless they have overlooked it', () => {
    // The enemy stands 6 m from the bomb, so a bot that goes on with its fight stays around there as well.
    const caught = (id: number) => {
      let n = 0;
      for (let i = 0; i < 40; i++) {
        const world = createWorld(flat, tuning, i + 1, [TOILET, i % 10], 1, 'fight', false);
        Object.assign(world.cars[0], { x: 0, z: 6 });
        Object.assign(world.cars[1], { x: 7 * Math.sin(i), z: 7 * Math.cos(i), yaw: i + Math.PI });
        world.nextItem = id;
        dropItem(world, BOMB, { x: 0, y: 0, z: 0 }, 1, flat, tuning);
        for (let t = 0; t < 60 * 6 || world.items.length > 0; t++) {
          if (t === 60 * 3 && world.items.length > 0) world.items[0].life = 180;
          Object.assign(world.cars[0], { x: 0, z: 6, vx: 0, vz: 0, hp: 100 });
          for (const e of stepWorld(world, idle(world), flat, tuning)) if (e.type === 'hurt' && e.car === 1 && e.how === 'bomb') n++;
        }
      }
      return n;
    };
    expect(caught(SEEN)).toBeLessThan(14);
    expect(caught(UNSEEN)).toBeGreaterThan(20);
  });

  it('[I24] they never go for one, however near', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const world = createWorld(track, tuning, seed, [TOILET, PAN], 1, 'fight', false);
      dropItem(world, TIES[0], { ...track.pads[0], y: 0 }, drops.warning, track, tuning);
      for (let i = 0; i < 60; i++) stepWorld(world, idle(world), track, tuning);
      expect(world.bots[1]).toMatchObject({ item: -1, news: 1 });
    }
  });
});
