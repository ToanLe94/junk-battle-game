import { describe, expect, it } from 'vitest';
import { neutralInput, type CarInput } from '../../src/game/car';
import { domeAt, domeOf, fromMiddle } from '../../src/game/dome';
import { give } from '../../src/game/effects';
import type { SimEvent } from '../../src/game/events';
import { DT, toTicks } from '../../src/game/math';
import { isLocked, phaseOf, ranking, referee } from '../../src/game/rounds';
import { placeCar } from '../../src/game/unstick';
import { createWorld, stepWorld, type World } from '../../src/game/world';
import { Host } from '../../src/net/host';
import { buildNet } from '../../src/net/rules';
import { count, ice, jupiter, mix, moon, track, tuning } from './helpers';
import { BAD, NetMatch } from './netplay';

const { match: rules, stages } = tuning;
const go: CarInput = { ...neutralInput(), throttle: 1 };

/** A match in which nobody does anything, unless they are told to. */
class Bout {
  readonly world: World;
  events: SimEvent[] = [];
  constructor(cars = 4, readonly arena = moon, readonly tune = tuning, drops = false) {
    this.world = createWorld(arena, tune, 1, Array(cars).fill(0) as number[], cars, 'still', drops, true);
    this.judge([]);
  }
  private judge(events: SimEvent[]): void {
    referee(this.world, events, () => true, (i) => this.world.cars[i].model, this.arena, this.tune);
  }
  step(inputs: CarInput[] = []): SimEvent[] {
    const events = stepWorld(this.world, inputs, this.arena, this.tune);
    this.judge(events);
    this.events.push(...events);
    return events;
  }
  run(ticks: number, inputs: CarInput[] = []): this {
    for (let i = 0; i < ticks; i++) this.step(inputs);
    return this;
  }
  /** Until the cars may go. */
  start(): this {
    while (isLocked(this.world)) this.step();
    return this;
  }
  /** These cars go out on the same tick, by the hand of `by`. */
  out(by: number, ...cars: number[]): this {
    for (const i of cars) Object.assign(this.world.cars[i], { hp: 0, hitBy: by, hitTime: by < 0 ? 0 : 60 });
    this.step();
    return this;
  }
  /** `winner` takes the round, everybody else goes out by themselves, the first car first. */
  winBy(winner: number): this {
    for (const c of this.world.cars) if (c.id !== winner) this.out(-1, c.id);
    return this;
  }
  get phase() { return phaseOf(this.world, this.tune); }
  get points() { return this.world.match!.scores.map((s) => s.points); }
  get places() { return this.world.match!.scores.map((s) => s.place); }
}

describe('a round', () => {
  it('[R1] everybody starts on the circle, in another order each time, and nobody moves before the countdown is over', () => {
    const b = new Bout(10);
    const at = () => b.world.cars.map(({ x, z }) => `${x.toFixed(1)} ${z.toFixed(1)}`);
    const first = at();
    expect([...first].sort()).toEqual(moon.spawns.map(({ x, z }) => `${x.toFixed(1)} ${z.toFixed(1)}`).sort());
    const all = Array(10).fill({ ...go, attack: true, move: true, aimYaw: 1 }) as CarInput[];
    expect(b.phase).toBe('ready');
    b.run(rules.countdown, all);
    expect(b.phase).toBe('fight');
    expect(at()).toEqual(first);
    expect(count(b.events, 'shot') + count(b.events, 'skill')).toBe(0);
    expect(b.world.cars[0].aimYaw).toBe(1); // looking around is fine
    b.run(30, all);
    expect(b.world.cars.every((c) => Math.hypot(c.vx, c.vz) > 1)).toBe(true);
    b.winBy(0).run(rules.rest);
    expect(at()).not.toEqual(first);
  });

  it('[R2] whoever is out stays out until the next round, and then everybody is back, whole', () => {
    const b = new Bout(4).start().out(1, 0);
    b.run(tuning.rules.respawnDelay + 60);
    expect(b.world.cars.map((c) => c.alive)).toEqual([false, true, true, true]);
    b.world.cars[1].hp = 5;
    b.out(1, 2, 3);
    expect(b.phase).toBe('rest');
    b.run(rules.rest - 1);
    expect(b.world.match!.round).toBe(1);
    b.step();
    expect([b.world.match!.round, b.phase]).toEqual([2, 'ready']);
    expect(b.world.cars.every((c) => c.alive && c.hp === tuning.cars[0].hp)).toBe(true);
    expect(b.places).toEqual([0, 0, 0, 0]);
  });

  it('[R3] 1 point for everybody who goes out before, 2 for a knockout, 4 for the round', () => {
    const b = new Bout(4).start();
    b.out(1, 0); // 1, 2 and 3 are still in: a point each, and two for 1
    expect(b.points).toEqual([0, 3, 1, 1]);
    b.out(-1, 1); // nobody's doing
    expect(b.points).toEqual([0, 3, 2, 2]);
    b.out(0, 2); // by a trap of somebody who is out already
    expect(b.points).toEqual([2, 3, 2, 3 + 4]);
    expect(b.places).toEqual([4, 3, 2, 1]);
    expect(b.world.match!.scores.map((s) => s.wins)).toEqual([0, 0, 0, 1]);
    expect(ranking(b.world.match!, b.world.cars, tuning)).toEqual([3, 1, 0, 2]);
  });

  it('[R4] the last ones go out on the same tick: they share the points for the round, and nobody has won it', () => {
    const b = new Bout(4).start().out(-1, 0);
    expect(b.points).toEqual([0, 1, 1, 1]);
    b.out(-1, 1, 2, 3);
    expect(b.points).toEqual([0, 2, 2, 2]);
    expect(b.places).toEqual([4, 1, 1, 1]);
    expect(b.world.match!.scores.some((s) => s.wins > 0)).toBe(false);
    expect(b.phase).toBe('rest');
    const c = new Bout(2).start().out(-1, 0, 1);
    expect(c.points).toEqual([2, 2]);
  });

  it('[R5] a push that sends somebody out of the dome is a knockout, if it was not too long ago', () => {
    for (const [late, by] of [[false, 1], [true, -1]] as const) {
      const b = new Bout(3).start();
      const [c] = b.world.cars;
      b.world.match!.start -= toTicks(75); // the dome has closed in to 26 m
      placeCar(c, { ...moon.spawns[0], y: c.y });
      b.step();
      Object.assign(c, { hp: 1, hitBy: 1, hitTime: late ? 1 : tuning.rules.creditTime });
      b.run(40);
      expect(b.events.filter((e) => e.type === 'knockout')).toMatchObject([{ car: 0, by }]);
    }
  });

  it('[R6] what lies around is gone when the next round begins, and things fall again only after the start', () => {
    const b = new Bout(6, moon, tuning, true).start().run(tuning.hazardRules.first + 60);
    expect(b.world.items.length).toBeGreaterThan(0);
    b.winBy(2).run(rules.rest);
    const { items, mines, pools, projectiles, pairs, dropTime } = b.world;
    expect([items, mines, pools, projectiles, pairs].flat()).toEqual([]);
    expect(dropTime).toBe(rules.countdown + tuning.drops.first);
  });
});

describe('a match', () => {
  it('[R7] three rounds won are the match, however many points the others have. Then a new one begins', () => {
    const b = new Bout(4);
    for (let round = 1; round <= 3; round++) {
      b.start().winBy(0);
      expect(b.phase).toBe(round < 3 ? 'rest' : 'finale');
      if (round < 3) b.run(rules.rest);
    }
    b.world.match!.scores[1].points = 99;
    expect(ranking(b.world.match!, b.world.cars, tuning)[0]).toBe(0);
    b.run(rules.finale);
    expect([b.world.match!.round, b.phase, ...b.points]).toEqual([1, 'ready', 0, 0, 0, 0]);
    expect(b.world.cars.every((c) => c.alive && c.deaths === 0)).toBe(true);
  });

  it('[R8] after five rounds the points decide, then the rounds won, then the knockouts', () => {
    const b = new Bout(5);
    for (let round = 1; round <= 5; round++) {
      expect(b.world.match!.round).toBe(round);
      b.start().winBy(round - 1);
      b.run(round < 5 ? rules.rest : 0);
    }
    expect(b.phase).toBe('finale');
    const { scores } = b.world.match!;
    scores.forEach((s, i) => Object.assign(s, { points: 10, wins: [0, 2, 1, 1, 0][i] }));
    b.world.cars.forEach((c, i) => { c.knockouts = [9, 0, 1, 2, 3][i]; });
    expect(ranking(b.world.match!, b.world.cars, tuning)).toEqual([1, 3, 2, 0, 4]);
  });

  it('[R9] alone there is no round: whoever is out comes back', () => {
    const b = new Bout(1);
    expect(b.phase).toBe('warmUp');
    b.run(10, [go]);
    expect(b.world.cars[0].vx ** 2 + b.world.cars[0].vz ** 2).toBeGreaterThan(0);
    b.out(-1, 0).run(tuning.rules.respawnDelay + 1);
    expect(b.world.cars[0].alive).toBe(true);
    expect(domeOf(b.world, moon, tuning)).toBeNull();
  });
});

describe('the dome', () => {
  const at = (s: number) => domeAt(toTicks(s), moon, tuning);

  it('[R10] stands, closes in and stands again, and is shut after 3:15', () => {
    expect([0, 29.9, 45, 60, 75, 90, 105, 120, 150, 165, 195, 300].map((s) => Math.round(at(s).radius))).toEqual([60, 60, 51, 42, 42, 34, 26, 26, 12, 12, 0, 0]);
    expect([10, 31, 70, 76, 121, 170].map((s) => at(s).burn)).toEqual([0, 4, 4, 8, 15, 25]);
    expect(at(20)).toMatchObject({ wait: toTicks(10), next: 42 });
    expect(at(40)).toMatchObject({ wait: 0, next: 42 });
  });

  it('[R11] whoever is outside loses that share of their full health, whatever protects them', () => {
    const b = new Bout(4).start();
    b.world.match!.start -= toTicks(60);
    const [a, c, d] = b.world.cars;
    for (const car of [a, c]) placeCar(car, { ...moon.spawns[0], y: car.y });
    placeCar(d, { x: 0, y: 0, z: 0, yaw: 0 });
    placeCar(c, { x: moon.spawns[5].x, y: 0, z: moon.spawns[5].z, yaw: 0 });
    give(c, 'invulnerable', 1000, 0);
    const full = tuning.cars[0].hp;
    b.run(60);
    for (const car of [a, c]) expect(car.hp).toBeCloseTo(full * 0.96, 5);
    expect(d.hp).toBe(full);
    expect(b.events.filter((e) => e.type === 'hurt').every((e) => e.type === 'hurt' && e.how === 'dome' && e.by === -1)).toBe(true);
  });

  it('[R12] it does nothing any more once the round is decided, and is whole again in the next one', () => {
    const b = new Bout(3).start();
    b.world.match!.start -= toTicks(200);
    b.world.cars[2].hp = 1e6;
    while (b.phase === 'fight') b.step();
    const { hp } = b.world.cars[2];
    b.run(rules.rest - 1);
    expect(b.world.cars[2].hp).toBe(hp);
    b.run(5);
    expect(b.world.domeRadius).toBe(moon.dome.sizes[0]);
  });

  it.each([track, moon, jupiter, mix, ice])('[R13] on $name everything is inside at first, and in the end there is room and an item in the middle', (arena) => {
    const { sizes } = arena.dome;
    expect(sizes).toHaveLength(stages.length);
    expect([...sizes].sort((a, b) => b - a)).toEqual(sizes);
    for (const { x, z } of [...arena.pads, ...arena.spawns]) expect(fromMiddle(arena, x, z)).toBeLessThan(sizes[0]);
    for (const size of sizes.slice(1, 3)) expect(arena.pads.some((p) => fromMiddle(arena, p.x, p.z) < size - 3)).toBe(true);
  });

  it.each([moon, jupiter, mix, ice])('[R14] bots on $name know about it: with nobody shooting they are hardly ever outside, and every round ends in time', (arena) => {
    const tough = { ...tuning, cars: tuning.cars.map((c) => ({ ...c, hp: c.hp * 20 })) }; // so it is the dome that decides
    const w = createWorld(arena, tough, 3, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 0, 'fight', true, true);
    const judge = (events: SimEvent[]) => referee(w, events, () => true, (i) => i, arena, tough);
    judge([]);
    let [inside, outside] = [0, 0];
    while (w.match!.end === 0) {
      judge(stepWorld(w, [], arena, tough));
      if (w.tick - w.match!.start > toTicks(120)) continue; // from then on it is a scramble
      for (const c of w.cars) if (c.alive) fromMiddle(arena, c.x, c.z) > w.domeRadius ? outside++ : inside++;
    }
    expect(outside / inside).toBeLessThan(0.1); // others throw them out, and some of them bring a trap
    expect((w.match!.end - w.match!.start) * DT).toBeLessThan(210);
  });

  it('[R15] nothing falls outside of it', () => {
    const w = createWorld(moon, tuning, 5, [0, 1, 2, 3], 4, 'still', true, true);
    const judge = (events: SimEvent[]) => referee(w, events, () => true, (i) => i, moon, tuning);
    judge([]);
    w.match!.start -= toTicks(110);
    for (const c of w.cars) placeCar(c, { x: 3 * c.id, y: 0, z: 0, yaw: 0 });
    for (const c of w.cars) c.hp = 1e6;
    let seen = 0;
    for (let i = 0; i < toTicks(40); i++) {
      judge(stepWorld(w, [], moon, tuning));
      for (const o of w.items) if (o.fall === tuning.drops.warning) {
        seen++;
        expect(fromMiddle(moon, o.x, o.z)).toBeLessThan(w.domeRadius);
      }
    }
    expect(seen).toBeGreaterThan(3);
  });
});

describe('rounds on a server', () => {
  const host = (seats = 6, fill = seats) => new Host(moon, tuning, buildNet(), 1, Array.from({ length: seats }, (_, i) => i), fill, 'fight', false, true);
  const run = (h: Host, ticks: number) => {
    for (let i = 0; i < ticks; i++) h.step();
  };
  const phase = (h: Host) => phaseOf(h.world, tuning);

  it('[R16] a match begins anew when the first person comes, and whoever comes before the start is in it', () => {
    const h = host();
    run(h, 1000);
    expect(h.join(3)).toBe(0);
    h.step();
    expect([h.world.match!.round, phase(h)]).toEqual([1, 'ready']);
    expect(h.world.cars[0]).toMatchObject({ model: 3, alive: true });
    run(h, 30);
    expect(h.join(4)).toBe(1);
    h.choose(0, 5); // changed their mind
    h.step();
    expect(h.world.cars.slice(0, 2)).toMatchObject([{ model: 5, alive: true, hp: tuning.cars[5].hp }, { model: 4, alive: true }]);
    expect(h.world.match!.scores.map((s) => s.place)).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('[R17] whoever comes in the middle of a round watches until the next one. A bot that is out makes room for them', () => {
    const h = host();
    h.join(3);
    run(h, rules.countdown + 1);
    h.world.botMode = 'still';
    h.world.cars[4].hp = 0;
    h.step();
    const { points } = h.world.match!.scores[1];
    expect(h.join(7)).toBe(4);
    run(h, 200);
    expect(h.world.cars.map((c) => c.alive)).toEqual([true, true, true, true, false, true]);
    expect(h.world.match!.scores[4]).toMatchObject({ points: 0, place: -1 });
    h.choose(0, 8);
    expect(h.world.cars[0].model).toBe(3);
    for (const i of [1, 2, 3, 5]) h.world.cars[i].hp = 0;
    h.step();
    expect(phase(h)).toBe('rest');
    run(h, rules.rest);
    expect(h.world.cars.map((c) => [c.alive, c.model])).toEqual([[true, 8], [true, 1], [true, 2], [true, 3], [true, 7], [true, 5]]);
    expect(h.world.match!.scores[1].points).toBeGreaterThanOrEqual(points);
  });

  it('[R18] the last two can finish their fight: somebody new gets an empty place then', () => {
    const h = host(4, 2);
    h.join(3);
    run(h, rules.countdown + 1);
    expect(h.join(7)).toBe(2);
    h.world.botMode = 'still';
    run(h, 60);
    expect(h.world.cars.map((c) => c.alive)).toEqual([true, true, false, false]);
    expect(phase(h)).toBe('fight');
  });

  it('[R19] whoever leaves goes out like any other, and a bot takes their place in the next round, without their points', () => {
    const h = host();
    h.join(3);
    h.join(4);
    run(h, rules.countdown + 1);
    h.world.botMode = 'still';
    h.world.match!.scores[1].points = 20;
    h.leave(1);
    h.step();
    expect(h.world.cars[1].alive).toBe(false);
    expect(h.world.match!.scores[1]).toMatchObject({ points: 0, place: 6 });
    expect(h.world.match!.scores[0].points).toBe(1);
    for (const i of [2, 3, 4, 5]) h.world.cars[i].hp = 0;
    run(h, rules.rest + 1);
    expect([h.driver(1), h.world.cars[1].alive, h.world.cars[1].model]).toEqual(['bot', true, 1]);
  });

  it('[R20] with one person and no bots they drive around alone until somebody comes, and again when that one is gone', () => {
    const h = host(6, 1);
    h.join(3);
    run(h, 400);
    expect(phase(h)).toBe('warmUp');
    h.join(4);
    h.step();
    expect([phase(h), h.world.cars.filter((c) => c.alive).length]).toEqual(['ready', 2]);
    run(h, rules.countdown);
    h.leave(1);
    h.step();
    expect([phase(h), h.world.match!.scores[0].wins]).toEqual(['rest', 1]);
    run(h, rules.rest + 2);
    expect([phase(h), h.world.cars.map((c) => c.alive)]).toEqual(['warmUp', [true, false, false, false, false, false]]);
    run(h, 400);
    expect(h.world.cars.filter((c) => c.alive)).toHaveLength(1);
  });

  it('[R21] over a bad connection every screen knows how the match stands, sees the same dome, and starts on the same tick', () => {
    const m = new NetMatch({ line: BAD, people: 3, cars: 6, rounds: true, seed: 3 });
    const { world } = m.host;
    const starts = new Set<number>();
    for (let i = 0; i < 400 && world.match!.round < 3; i++) {
      m.run(0.5);
      for (const { guest } of m.clients) {
        if (!guest.ready || !guest.world) continue;
        starts.add(guest.world.match!.start);
        // Unless the round has just changed, and they have not heard of it yet.
        if (guest.world.match!.end > 0 || guest.world.match!.start !== world.match!.start || world.match!.end > 0) continue;
        expect(Math.abs(guest.world.domeRadius - world.domeRadius)).toBeLessThan(0.3);
      }
    }
    m.run(1);
    expect(world.match!.round).toBe(3);
    expect(starts.size).toBeLessThanOrEqual(4); // and the 0 of the moment before the first round
    for (const { guest } of m.clients) {
      expect(guest.world.match).toEqual({ ...world.match, drops: false });
      expect(guest.world.cars.map((c) => c.alive)).toEqual(world.cars.map((c) => c.alive));
    }
    // Nobody has moved before the start, on any screen.
    for (const { drawn } of m.clients) for (const start of starts) {
      const from = drawn.get(start - 60);
      const to = drawn.get(start - 1);
      if (start > 0 && from && to) to.forEach((p, i) => expect(Math.hypot(p.x - from[i].x, p.z - from[i].z)).toBeLessThan(0.1));
    }
  });
});
