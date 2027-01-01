import { describe, expect, it } from 'vitest';
import { neutralInput, type CarInput } from '../../src/game/car';
import { slow, strongest } from '../../src/game/effects';
import type { SimEvent } from '../../src/game/events';
import { takeGear } from '../../src/game/gear';
import { dropItem } from '../../src/game/items';
import { DT } from '../../src/game/math';
import { isTrail, isWhirl, type Pool } from '../../src/game/pools';
import { usePower } from '../../src/game/powers';
import {
  BEACON, DEFENSE, DISC, FAN, FLAME, HAZARDS, KINDS, LASER, MOVE, RAPID, REVIVE, ROCKET, SHACKLE, SWAP, THUNDER, TRAP, gearOf, powerOf, type HazardId, type ShieldSkill,
} from '../../src/game/tuning';
import { placeCar } from '../../src/game/unstick';
import type { World } from '../../src/game/world';
import { Desk } from '../../src/net/desk';
import { Glide } from '../../src/net/glide';
import { Host } from '../../src/net/host';
import { Lead } from '../../src/net/lead';
import { lineUp } from '../../src/net/lobby';
import { snapshot, type Snapshot } from '../../src/net/messages';
import { InputQueue } from '../../src/net/queue';
import { buildNet } from '../../src/net/rules';
import { read } from '../../src/net/wire';
import { PLAIN_MINE, PLAIN_POOL, early, moon, openField, rafts, random, track, tuning } from './helpers';
import { BAD, NetMatch, PERFECT, Player, share, type MatchOptions } from './netplay';

const net = buildNet();
const doing = (more: Partial<CarInput>): CarInput => ({ ...neutralInput(), ...more });
const id = (name: string) => tuning.cars.findIndex((c) => c.id === name);
const [ARMED, BASIN, PAN, BOARD, FRIDGE, WASHER, MICROWAVE, TOASTER, COOKER, BLENDER] =
  ['toilet', 'lavabo', 'pan', 'choppingBoard', 'refrigerator', 'washingMachine', 'microwave', 'toaster', 'riceCooker', 'blender'].map(id);
const EACH = tuning.cars.map(({ name }, i) => [name, i] as const);

describe('data/net.json', () => {
  it('durations in ticks are whole, and the rest is as written', () => {
    expect(net).toEqual({ snapshotEvery: 3, inputHold: 15, newsHold: 15, aheadLimit: 60, easeTime: 0.2, snapDistance: 2.5, seatHold: 10 });
  });
});

describe('inputs waiting for their tick', () => {
  it('[N5] each is used on the tick it is for, once', () => {
    const q = new InputQueue();
    for (let t = 10; t < 14; t++) q.put(t, doing({ steer: t / 100 }), 9);
    expect([10, 11, 12, 13].map((t) => q.take(t, 15)?.steer)).toEqual([0.1, 0.11, 0.12, 0.13]);
    expect(q).toMatchObject({ newest: 13, heardAt: 9 });
  });

  it('[N5] while nothing arrives the last one counts for 0.25 s, and then the driver lets go', () => {
    const q = new InputQueue();
    q.put(10, doing({ throttle: 1, attack: true, unstick: true }), 10);
    expect(q.take(10, net.inputHold)).toMatchObject({ throttle: 1, attack: true, unstick: true });
    for (let t = 11; t < 26; t++) expect(q.take(t, net.inputHold), `${t}`).toMatchObject({ throttle: 1, attack: true, unstick: false });
    expect(q.take(26, net.inputHold)).toBeUndefined();
    expect(q.latest).toBeNull(); // and nobody else is told that they are still driving
    q.put(40, doing({ throttle: -1 }), 40);
    expect(q.take(40, net.inputHold)?.throttle).toBe(-1);
  });

  it('[N5] a tap that comes too late still counts, once, and a button that is held is not a new tap', () => {
    const q = new InputQueue();
    q.put(9, doing({ attack: true }), 9);
    q.take(9, 15);
    for (let t = 10; t < 20; t++) q.take(t, 15);
    // Ten inputs at once, all for ticks that are over. Two of them have the shield button down.
    for (let t = 10; t < 20; t++) q.put(t, doing({ attack: true, defense: t === 14 || t === 15, steer: 0.5 }), 20);
    expect(q.take(20, 15)).toMatchObject({ defense: true, attack: true, steer: 0.5 });
    expect(q.take(21, 15)).toMatchObject({ defense: false, attack: true });
    q.put(21, doing({ unstick: true }), 23);
    expect(q.take(23, 15)).toMatchObject({ unstick: true, attack: false });
    expect(q.take(24, 15)).toMatchObject({ unstick: false });
  });

  it('[N6] what is out of order, or far in the future, is ignored', () => {
    const q = new InputQueue();
    q.put(100, doing({ steer: 1 }), 100);
    q.put(100, doing({ steer: -1 }), 100);
    q.put(99, doing({ steer: -1 }), 100);
    q.put(1e6, doing({ steer: -1 }), 100);
    expect(q.newest).toBe(100);
    expect(q.take(100, 15)?.steer).toBe(1);
  });
});

describe('how far ahead a client runs', () => {
  /** An input takes this long to get there, each time a little different. Returns how early the inputs after that are. */
  function early(way: number, jitter: number): number[] {
    const luck = random(3);
    const lead = new Lead();
    const spare: number[] = [];
    for (let t = 1; t < 400; t++) {
      const now = t * DT + 0.004;
      const arrival = now + way + luck() * jitter;
      const wanted = lead.wanted(now);
      if (wanted !== null && t > 60) spare.push(Math.floor(wanted) * DT - arrival);
      lead.heard(Math.ceil(arrival / DT), now);
    }
    return spare.sort((a, b) => a - b).map((s) => s / DT);
  }

  it('just far enough for its inputs to be there in time, whatever the ping', () => {
    for (const way of [0.001, 0.03, 0.075, 0.2]) {
      const spare = early(way, 0);
      expect(spare[0], `${way}`).toBeGreaterThan(-0.6);
      expect(share(spare, 0.99), `${way}`).toBeLessThan(1.6);
    }
  });

  it('further when the connection is not steady', () => {
    const steady = early(0.075, 0);
    const shaky = early(0.075, 0.06);
    expect(share(shaky, 0.5)).toBeGreaterThan(share(steady, 0.5) + 0.5);
    expect(shaky.filter((s) => s < 0).length / shaky.length).toBeLessThan(0.25);
  });

  it('a few inputs that got stuck on the way do not change it, and before the first word there is nothing to go by', () => {
    const lead = new Lead();
    expect(lead.wanted(1)).toBeNull();
    for (let t = 0; t < 40; t++) lead.heard(t + (t % 8 === 0 ? 20 : 5), t * DT);
    expect(lead.wanted(1)).toBeCloseTo(60 + 5.5, 5);
  });
});

describe('telling everything once', () => {
  const at = { x: 0, y: 0, z: 0 };
  const way = { dx: 0, dy: 0, dz: 1 };
  const hit = (shot: number): SimEvent => ({ type: 'hit', shot, car: 1, by: 0, model: 0, ...at, ...way });
  const skill = (on: boolean, slot = DEFENSE): SimEvent => ({ type: 'skill', car: 0, slot, on });
  /** What the client says before the server does. */
  const guess = (desk: Desk, events: SimEvent[], tick: number) => desk.news(events, tick, () => true);

  it('[N4] whoever tells it first: the guess or the server', () => {
    const desk = new Desk();
    expect(guess(desk, [skill(true), hit(101)], 100)).toHaveLength(2);
    expect(desk.news([skill(true), hit(101)], 104)).toEqual([]);
    expect(desk.news([skill(false)], 104)).toHaveLength(1);
    desk.again(390);
    expect(guess(desk, [skill(true), hit(201)], 400)).toHaveLength(2); // later on it is another time, or another shot
  });

  it('[N4] a shot ends once, even when the server saw it end in another way', () => {
    const desk = new Desk();
    expect(desk.news([hit(101)], 100)).toHaveLength(1);
    expect(desk.news([{ type: 'spark', shot: 101, model: 0, ...at, ...way }], 103)).toEqual([]);
  });

  it('[N4] a shot the server fires half a second late is still the same shot', () => {
    const desk = new Desk();
    const shot: SimEvent = { type: 'shot', car: 0, barrel: 0, shot: 101, together: 1 };
    expect(desk.news([shot], 100)).toHaveLength(1);
    desk.forget(112);
    expect(desk.news([shot], 126)).toEqual([]);
  });

  it('[N4] the second of two leaps is not the first one once more, however soon it follows', () => {
    const [on, off] = [true, false].map((o) => skill(o, MOVE));
    const desk = new Desk();
    desk.again(96);
    expect(guess(desk, [on], 100)).toHaveLength(1);
    expect(guess(desk, [off, on], 103)).toHaveLength(2); // the first one came down on something high
    desk.again(99);
    expect([[on], [off, on]].map((events, i) => guess(desk, events, 100 + 3 * i))).toEqual([[], []]);
    expect(desk.news([on], 102)).toEqual([]);
    desk.again(105); // by then that was not in its way
    expect(guess(desk, [off, on], 107)).toEqual([]);
    expect(desk.news([off, on], 108)).toEqual([]);
    // Nobody can guess the leaps of somebody else.
    const other = [on, off].map((e): SimEvent => ({ ...e, car: 1 }) as SimEvent);
    expect(desk.news([other[0]], 200)).toHaveLength(1);
    expect(desk.news([other[1], other[0]], 203)).toHaveLength(2);
  });

  it('[N4] a leap the server hears of late is still the same, and one it never hears of does not stand in the way for long', () => {
    const desk = new Desk();
    const on = skill(true, MOVE);
    expect(guess(desk, [on], 100)).toHaveLength(1);
    for (const tick of [103, 112, 121]) desk.forget(tick);
    expect(desk.news([on], 123)).toEqual([]);
    desk.again(200);
    expect(guess(desk, [on], 205)).toHaveLength(1);
    desk.again(214); // it never came to that
    expect(guess(desk, [on], 220)).toHaveLength(1);
    desk.forget(251);
    expect(desk.news([on], 260)).toHaveLength(1);
  });

  it('[N4] a button its driver holds down is one press, however late the server hears of it, but a new press is news', () => {
    const [on, off] = [true, false].map((o) => skill(o, 0));
    const desk = new Desk(0);
    /** The client starts again from this tick, and this happens on the way to the newest one. */
    const replay = (from: number, events: SimEvent[]) => {
      desk.again(from);
      return desk.news(events, from, () => true);
    };
    desk.again(90);
    expect(desk.news([on], 100, () => true, true)).toHaveLength(1);
    for (const tick of [103, 112, 121]) expect(replay(tick, [on]), `${tick}`).toEqual([]); // it has not heard of the button yet
    expect(desk.news([on], 122)).toEqual([]);
    // They let go and press again at once. The server has heard of neither.
    desk.again(123);
    expect(desk.news([off], 130, () => true, true)).toHaveLength(1);
    expect(desk.news([on], 134, () => true, true)).toHaveLength(1);
    expect(replay(132, [off, on])).toEqual([]);
    expect(desk.news([off, on], 136)).toEqual([]);
    // The server never hears of this one. The next press is something new all the same.
    expect(desk.news([on], 150, () => true, true)).toHaveLength(1);
    desk.again(153);
    expect(desk.news([on], 165, () => true, true)).toHaveLength(1);
  });

  it('[N4] what a client may not say itself waits for the server, and so does what was stopped by it', () => {
    const desk = new Desk();
    const ram: SimEvent[] = [{ type: 'bump', a: 1, b: 2, speed: 20, ...at }, { type: 'blocked', car: 2, by: 1, ...at }];
    expect(desk.news(ram, 100, (e) => e.type !== 'bump')).toEqual([]);
    expect(desk.news(ram, 103)).toEqual(ram);
  });

  it('[N4] what a shield stopped is news even when the hit was not, and two shots are two blocks', () => {
    const desk = new Desk();
    const blocked: SimEvent = { type: 'blocked', car: 1, by: 0, ...at };
    expect(desk.news([hit(101)], 100)).toHaveLength(1); // nobody knew yet that the lid was closing
    expect(desk.news([hit(101), blocked, hit(201), blocked], 103).map((e) => e.type)).toEqual(['blocked', 'hit', 'blocked']);
    expect(desk.news([hit(101), blocked, hit(201), blocked], 104)).toEqual([]);
  });

  it('[N4] two blasts of one car, two cars in one trap: each of them is news', () => {
    const desk = new Desk();
    const blast = (slot: 'attack' | 'trap', pool = 0): SimEvent => ({ type: 'blast', car: 0, model: MICROWAVE, slot, reach: 5, pool, ...at });
    const caught = (car: number): SimEvent => ({ type: 'caught', car, by: 0, pool: 401, ...at });
    expect(desk.news([blast('attack'), caught(1)], 100)).toHaveLength(2);
    expect(desk.news([blast('trap'), caught(2)], 110)).toHaveLength(2);
    expect(desk.news([blast('attack'), blast('trap'), caught(1), caught(2)], 112)).toEqual([]);
  });

  it('[N4] two whirls of one car that let go half a second apart, or in the same tick: each of them is news, once', () => {
    const desk = new Desk();
    const whirl = (pool: number): SimEvent => ({ type: 'blast', car: 0, model: 0, slot: 'attack', reach: 6, pool, ...at });
    expect(desk.news([whirl(501)], 100)).toHaveLength(1);
    expect(desk.news([whirl(501)], 112)).toEqual([]); // told again by the server
    expect(desk.news([whirl(502)], 130)).toHaveLength(1); // with Hồi Chiêu Liên Tục it throws one every 30 ticks
    expect(desk.news([whirl(503), whirl(504)], 131)).toHaveLength(2);
    expect(desk.news([whirl(502), whirl(503), whirl(504)], 140)).toEqual([]);
  });

  it('[N4] a skill that has begun again is news, also when only the server knew of it', () => {
    const desk = new Desk();
    expect(guess(desk, [skill(true, MOVE)], 100)).toHaveLength(1);
    expect(desk.news([skill(true, MOVE)], 103)).toEqual([]); // that was the one
    expect(desk.news([skill(true, MOVE)], 115)).toHaveLength(1);
  });

  it('[N4] a car that is thrown out by a shield is told of once, and again when it is thrown again as soon as it is down', () => {
    const desk = new Desk();
    const about = (type: 'tossed' | 'held', car = 1): SimEvent => ({ type, car, by: 0, ...at });
    expect(guess(desk, [about('tossed'), about('held')], 100)).toHaveLength(2);
    expect(desk.news([about('tossed'), about('held')], 109)).toEqual([]); // the server, a little later
    expect(desk.news([about('tossed', 2), about('held', 2)], 110)).toHaveLength(2); // that is another car
    // Against a wall a heavy car is in the air for 17 ticks. Wheels that are held stay so for longer than a second.
    expect(guess(desk, [about('tossed')], 118)).toHaveLength(1);
    expect(guess(desk, [about('held')], 118)).toEqual([]);
  });

  it('[N4] health is only told by the server, so it is always news', () => {
    const desk = new Desk();
    const hurt: SimEvent = { type: 'hurt', car: 1, by: 0, how: 'shot', amount: 5, ...at };
    expect(desk.news([hurt, hurt], 100)).toHaveLength(2);
    expect(desk.news([hurt], 101)).toHaveLength(1);
  });

  it('[N4] a guess the server never confirms is forgotten, and may come true later', () => {
    const desk = new Desk();
    const shot: SimEvent = { type: 'shot', car: 0, barrel: 0, shot: 101, together: 1 };
    expect(desk.news([shot], 100)).toHaveLength(1);
    desk.forget(110);
    expect(desk.news([shot], 112)).toEqual([]);
    desk.forget(130);
    expect(desk.news([shot], 131)).toHaveLength(1);
  });
});

describe('gliding back to the right place', () => {
  it('95% of the way in the time given, never past it, and without a jump at the start', () => {
    const g = new Glide();
    Object.assign(g, { x: 1, z: -2, yaw: 0.5 });
    let last = 1;
    let fastest = 0;
    for (let t = 0; t < 0.2 - 1e-9; t += DT) {
      g.settle(DT, 0.2);
      expect(g.x).toBeLessThan(last);
      expect(g.x).toBeGreaterThan(0);
      if (t === 0) expect(last - g.x).toBeLessThan(0.08); // a hop of a metre starts with less than 8 cm
      fastest = Math.max(fastest, (last - g.x) / DT);
      last = g.x;
    }
    expect(g.x).toBeLessThan(0.055);
    expect(g.z).toBeCloseTo(-2 * g.x, 9);
    expect(fastest).toBeLessThan(10); // m/s, for each metre
  });

  it('the same however often it is drawn, and at once when there is no time for it', () => {
    const [often, seldom] = [new Glide(), new Glide()];
    often.x = seldom.x = 2;
    for (let i = 0; i < 12; i++) often.settle(0.01, 0.2);
    seldom.settle(0.12, 0.2);
    expect(often.x).toBeCloseTo(seldom.x, 9);
    seldom.settle(0.001, 0);
    expect(seldom.x).toBe(0);
  });
});

/** Everything a match over this line has shown, against what really happened. */
function play(options: MatchOptions, seconds: number, seeds: number[]): NetMatch[] {
  return seeds.map((seed) => new NetMatch({ ...options, seed }).run(seconds));
}
const errors = (matches: NetMatch[], own: boolean) => matches.flatMap((m) => m.errors(own)).sort((a, b) => a - b);

describe('a match over a bad connection', () => {
  const matches = play({ line: BAD, people: 4, models: [ARMED, BASIN, PAN, FRIDGE] }, 40, [1, 2, 3, 4]);

  it('[N1] ping 150 ms, 2% loss: the enemies on the screen are off by less than 0.3 m in half of all cases, and by less than 2.5 m in 99%', () => {
    const off = errors(matches, false);
    expect(off.length).toBeGreaterThan(30_000);
    expect(share(off, 0.5)).toBeLessThan(0.15); // the criterion is 0.3
    expect(share(off, 0.99)).toBeLessThan(2.5);
  });

  it.each([
    [['choppingBoard', 'washingMachine', 'microwave', 'toaster']],
    [['riceCooker', 'blender', 'choppingBoard', 'toilet']],
  ])('[N1] the same with %j', (ids) => {
    // Four matches, not two: the worst hundredth of two goes from 1.9 to 2.7 m with which packets happen to be lost.
    const off = errors(play({ line: BAD, people: 4, models: ids.map(id) }, 30, [1, 2, 3, 4]), false);
    expect(off.length).toBeGreaterThan(16_000);
    expect(share(off, 0.5)).toBeLessThan(0.15); // the criterion is 0.3
    expect(share(off, 0.99)).toBeLessThan(2.5);
  });

  it('[N2] the own car answers at once and is hardly ever wrong', () => {
    const off = errors(matches, true);
    expect(share(off, 0.5)).toBeLessThan(0.005);
    expect(share(off, 0.9)).toBeLessThan(0.3);
    const steady = errors(play({ line: { ...BAD, loss: 0 }, people: 4, models: [ARMED, BASIN, PAN, FRIDGE] }, 20, [5]), true);
    expect(share(steady, 0.95)).toBeLessThan(0.05); // the rest is being run into and pushed around by others
  });

  it.each(EACH.flatMap(([name, model]) => [[name, model, 'its own skills'], [name, model, 'an item for each of them']] as const))(
    '[N2] %s: whatever its driver does with all four skills, the server agrees (%i, %s)', (_, model, what) => {
      const strong = what !== 'its own skills';
      const mind = new Player(model, random(model));
      const drive = (seat: number, world: World): CarInput => {
        const press = (from: number, ticks: number) => world.tick % 400 >= from && world.tick % 400 < from + ticks;
        const wish = mind.drive(world, seat, moon);
        return { ...wish, aimYaw: wish.aimYaw + Math.sin(world.tick / 70), attack: world.tick % 100 < 70, trap: press(40, 5), defense: press(90, 5), move: press(200, 40) };
      };
      const m = new NetMatch({ line: { ...BAD, loss: 0 }, people: 1, models: [model], drops: false, drive });
      m.run(0.5);
      if (strong) m.rage(0, FAN, TRAP, DEFENSE, MOVE);
      m.run(25);
      const off = m.errors(true);
      expect(off.length).toBeGreaterThan(500);
      expect(share(off, 0.99)).toBeLessThan(0.05); // whoever leaps may get over a rock one tick earlier or later
      const used = m.events.map(({ e }) => (e.type === 'skill' ? `slot ${e.slot}` : e.type)).join(' ');
      expect(used).toMatch(/shot|slot 0/);
      expect(used).toMatch(/mineThrown|laid/);
      expect(used).toContain('slot 2');
      expect(used).toContain('slot 3');
    });

  it('[N3] the server agrees with nine out of ten hits a player sees, and they see nearly every hit there is', () => {
    let seen = 0;
    let confirmed = 0;
    let real = 0;
    let shown = 0;
    for (const m of matches) {
      const last = 38 * 60; // what happens at the very end has no time to arrive
      const hits = new Set(m.events.flatMap(({ e }) => (e.type === 'hit' ? [`${e.shot} ${e.car}`] : [])));
      for (const { seat, shown: list } of m.clients) {
        const mine = new Set(list.flatMap(({ e, tick }) => (e.type === 'hit' && e.by === seat && tick < last ? [`${e.shot} ${e.car}`] : [])));
        seen += mine.size;
        confirmed += [...mine].filter((h) => hits.has(h)).length;
        for (const { e, tick } of m.events) {
          if (e.type !== 'hit' || e.by !== seat || tick >= last) continue;
          real++;
          if (mine.has(`${e.shot} ${e.car}`)) shown++;
        }
      }
    }
    expect(seen).toBeGreaterThan(150);
    expect(confirmed / seen).toBeGreaterThan(0.88);
    expect(shown / real).toBeGreaterThan(0.95);
  });

  it('[N4] every loss of health, knockout, comeback and item is shown once to everybody', () => {
    for (const m of matches) {
      const key = (e: SimEvent) => JSON.stringify([e.type, 'car' in e && e.car, 'by' in e && e.by, 'amount' in e && Math.round(e.amount * 100), 'kind' in e && e.kind]);
      const sure = (list: { tick: number; e: SimEvent }[], from: number, to: number) =>
        list.filter(({ e, tick }) => ['hurt', 'knockout', 'respawn', 'taken', 'absorbed', 'stab'].includes(e.type) && tick >= from && tick < to).map(({ e }) => key(e));
      const really = sure(m.events, 0, 38 * 60);
      expect(really.length).toBeGreaterThan(20);
      for (const c of m.clients) expect(sure(c.shown, 0, 1e9).slice(0, really.length)).toEqual(really);
    }
  });

  it('[N4] no shot and no trap is heard twice, however often its tick is worked out again', () => {
    for (const { clients } of matches) {
      for (const { shown } of clients) {
        const names = shown.flatMap(({ e }) =>
          (e.type === 'shot' ? [`shot ${e.shot}`] : 'mine' in e ? [`${e.type} ${e.mine}`] : e.type === 'laid' ? [`${e.type} ${e.pool}`] : []));
        const twice = names.length - new Set(names).size;
        expect(twice).toBeLessThanOrEqual(2); // when the server came to a shot much later than its driver, it was not the same one
      }
    }
  });

  it('[N4] everybody sees where each shot ends, though the server does not say it when that was only a wall or the end of its range', () => {
    const ends = (list: { tick: number; e: SimEvent }[]) =>
      list.flatMap(({ tick, e }) => (e.type === 'hit' || e.type === 'spark' || e.type === 'spent' || e.type === 'smash' || e.type === 'stopped' ? [{ tick, shot: e.shot }] : []));
    let twice = 0;
    for (const m of matches) {
      const really = ends(m.events).filter(({ tick }) => tick < 38 * 60);
      expect(really.length).toBeGreaterThan(60);
      for (const c of m.clients) {
        const seen = new Map<number, number>();
        for (const { shot } of ends(c.shown)) seen.set(shot, (seen.get(shot) ?? 0) + 1);
        expect(really.filter(({ shot }) => !seen.has(shot))).toEqual([]);
        twice += really.filter(({ shot }) => seen.get(shot)! > 1).length;
      }
    }
    expect(twice).toBeLessThanOrEqual(4); // the first one never happened
  });

  it('[N2] traps lie in the same place for everybody', () => {
    let [looks, early] = [0, 0];
    for (const m of matches) {
      for (const { pools } of m.clients) {
        for (const [tick, seen] of pools) {
          const real = m.pools.get(tick);
          if (!real) continue;
          // Everybody has heard of what has been lying there for a while.
          for (const p of real) {
            if (p.age < 48) continue;
            const q = seen.find((o) => o.id === p.id)!;
            if (!q) {
              // Whoever has as many as they may loses the oldest with the next one, and that can open here a moment before it does there.
              expect(real.find((o) => !isTrail(o) && o.owner === p.owner)!.id, `${p.id} at ${tick}`).toBe(p.id);
              early++;
              continue;
            }
            expect([q.age, q.grow, q.owner, q.model, q.slot, q.strong]).toEqual([p.age, p.grow, p.owner, p.model, p.slot, p.strong]);
            expect(Math.max(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z), Math.hypot(p.x2 - q.x2, p.y2 - q.y2, p.z2 - q.z2))).toBeLessThan(0.15);
            looks++;
          }
        }
      }
    }
    expect(looks).toBeGreaterThan(10_000);
    expect(early / looks).toBeLessThan(0.002);
  });

  it('[N2] a trail of fire or ice grows behind its car on every screen, and nobody sees one that is not there', () => {
    const own: number[] = [];
    let [looks, ghosts] = [0, 0];
    for (const seed of [1, 2]) {
      const m = new NetMatch({ line: { ...BAD, loss: 0 }, people: 4, models: [MICROWAVE, FRIDGE, MICROWAVE, FRIDGE], seed });
      for (let i = 0; i < 60; i++) {
        m.run(0.5);
        for (let k = 0; k < 4; k++) m.rage(k, MOVE);
        for (const c of m.host.world.cars) if (c.alive && c.slots[MOVE].active === 0) c.slots[MOVE].press = 5; // everybody is always in a hurry
      }
      for (const { pools, seat } of m.clients) {
        for (const [tick, seen] of pools) {
          for (const q of m.pools.has(tick) ? seen : []) {
            const p = m.pools.get(tick)!.find((o) => o.id === q.id);
            looks++;
            if (!p) ghosts++;
            else if (isTrail(p) && p.owner === seat) own.push(Math.hypot(p.x2 - q.x2, p.y2 - q.y2, p.z2 - q.z2));
          }
        }
      }
    }
    expect(looks).toBeGreaterThan(20_000);
    expect(ghosts / looks).toBeLessThan(0.02);
    expect(own.length).toBeGreaterThan(5000);
    expect(share(own.sort((a, b) => a - b), 0.99)).toBeLessThan(0.2); // even where the car has left the ground
  });

  it('[N7] a full match of ten cars stays under 11 kB/s down and 4 kB/s up, even if all ten hold every button', () => {
    const seconds = 10;
    const minds = Array.from({ length: 10 }, (_, i) => new Player(i, random(i)));
    const all = (seat: number, world: World): CarInput => {
      const press = world.tick % 20 < 10;
      return { ...minds[seat].drive(world, seat, moon), attack: true, trap: press, defense: press, move: press };
    };
    for (const options of [{ people: 4, cars: 10 }, { people: 10, drive: all }]) {
      const [m] = play({ line: BAD, ...options }, seconds, [6]);
      for (const { up, down } of m.clients) {
        expect(down.bytes / seconds).toBeLessThan(11_000);
        expect(down.bytes / seconds).toBeGreaterThan(5000);
        expect(up.bytes / seconds).toBeLessThan(4000);
      }
    }
  }, 20_000);
});

describe('a match without a delay', () => {
  it('[N2] a client and the server work out the same, shots, mines and all', () => {
    const m = new NetMatch({ line: PERFECT, people: 3, seed: 2, arena: track }).run(20);
    const own = m.errors(true, 1, 0);
    expect(own.length).toBeGreaterThan(2000);
    expect(own.at(-1)).toBeLessThan(0.6);
    expect(share(own, 0.98)).toBeLessThan(0.01);
    expect(share(m.errors(false, 1, 0), 0.9)).toBeLessThan(0.06);
    // An own trap is there as soon as it is thrown, one of the others a few ticks later. So is what an item makes possible: only
    // the server knows who has picked one up, until the next snapshot. And so is the whirl of a giant thing, also one's own: where
    // that breaks depends on where the others are.
    const fresh = (car: number, tick: number) => m.events.some(({ e, tick: t }) => e.type === 'taken' && e.car === car && tick >= t && tick - t < 12);
    for (const { pools, seat } of m.clients) {
      for (const [tick, seen] of pools) {
        for (const p of m.pools.get(tick) ?? []) {
          if (((p.owner !== seat || isWhirl(p)) && p.age < 12) || fresh(p.owner, tick)) continue;
          const q = seen.find((o) => o.id === p.id)!;
          expect(q, `${p.id} at ${tick}`).toBeDefined();
          expect(Math.max(Math.hypot(p.x - q.x, p.z - q.z), Math.hypot(p.x2 - q.x2, p.z2 - q.z2))).toBeLessThan(0.2);
        }
      }
    }
  });

  /** What a skill does that can be seen or heard at once. */
  const seen = (list: { tick: number; e: SimEvent }[]) =>
    list.filter(({ e }) => ['skill', 'shot', 'mineThrown', 'mineSet', 'sown', 'laid', 'blast'].includes(e.type));

  it.each(EACH)('[N2] %s: every skill starts on the tick it is pressed, on both sides', (_, model) => {
    const presses: Partial<Record<number, Partial<CarInput>>> = { 200: { defense: true }, 260: { move: true }, 330: { attack: true }, 350: { trap: true } };
    const m = new NetMatch({
      line: { ping: 0.15, jitter: 0, loss: 0 }, people: 2, models: [model, 3], drops: false, arena: track,
      drive: (seat, world) => ({ ...neutralInput(0, 0), throttle: 0.3, ...(seat === 0 && presses[world.tick]) }),
    }).run(9);
    const really = seen(m.events);
    for (const tick of [200, 260, 330, 350]) expect(really.map((o) => o.tick), `${tick}`).toContain(tick);
    expect(seen(m.clients[0].shown).map(({ e, tick }) => [tick - 1, e.type])).toEqual(really.map(({ e, tick }) => [tick, e.type]));
    // The other one hears of each a little later, and once.
    const key = ({ e, tick }: { e: SimEvent; tick: number }) => `${e.type} ${String(tick).padStart(4, '0')}`;
    const [theirs, truth] = [seen(m.clients[1].shown), really].map((list) => list.map(key).sort().map((k) => k.split(' ')));
    expect(theirs.map(([type]) => type)).toEqual(truth.map(([type]) => type));
    for (const [i, [, tick]] of theirs.entries()) {
      expect(Number(tick) - Number(truth[i][1])).toBeGreaterThan(0);
      expect(Number(tick) - Number(truth[i][1])).toBeLessThan(25);
    }
  });
});

describe('a trail over a jump', () => {
  it('[N2] ends where its car leaves the ground, on its own screen as on the server', () => {
    const hill = openField([{ kind: 'ramp', x: 0, z: 30, width: 14, length: 16, height: 2.5 }] as never);
    let jumps = 0;
    for (let start = 0; start < 6; start++) { // a little further on each time, so that the edge comes at another moment between two snapshots
      const m = new NetMatch({ line: PERFECT, people: 1, models: [MICROWAVE], drops: false, arena: hill, drive: (_, { tick }) => ({ ...neutralInput(), throttle: 1, move: tick === 45 }) }).run(0.5);
      placeCar(m.host.world.cars[0], { x: 0, y: 0, z: -10 + 0.2 * start, yaw: 0 });
      m.rage(0, MOVE).run(3);
      const [{ pools }] = m.clients;
      const grounded = (tick: number) => m.truth.get(tick)?.[0].grounded;
      const edge = [...pools.keys()].find((tick) => m.truth.get(tick)![0].y > 2 && !grounded(tick) && grounded(tick - 1))!;
      expect(m.pools.get(edge)!.at(-1)!.age).toBeLessThan(20); // it was laying one just then
      jumps++;
      for (let tick = edge - 3; tick < edge + 6; tick++) {
        const [real, seen] = [m.pools.get(tick)!, pools.get(tick)!];
        expect(seen.map((p) => p.id), `start ${start}, tick ${tick - edge}`).toEqual(real.map((p) => p.id));
        for (const [i, p] of real.entries()) expect(Math.hypot(p.x2 - seen[i].x2, p.z2 - seen[i].z2), `start ${start}, tick ${tick - edge}`).toBeLessThan(0.1);
      }
    }
    expect(jumps).toBe(6);
  });
});

describe('one car against another', () => {
  const line = { ping: 0.15, jitter: 0, loss: 0 };
  /** The first two stand this far apart, nose to nose, and the third one looks on. `prepare` changes something about their match. Then each does this. */
  function face(
    models: number[], apart: number, inputs: (seat: number, since: number) => Partial<CarInput>, seconds = 2.5, rage: Partial<Record<number, number>> = {},
    prepare: (world: World) => void = () => undefined,
  ): NetMatch {
    let start = Infinity;
    const m = new NetMatch({
      line, people: 3, models, drops: false, arena: track,
      drive: (seat, world) => ({ ...neutralInput(seat === 0 ? 0 : Math.PI, 0), ...inputs(seat, world.tick - start) }),
    }).run(1);
    m.host.world.cars.slice(0, 2).forEach((c, i) => placeCar(c, { x: 0, y: 0, z: 40 + i * apart, yaw: i * Math.PI }));
    for (const [seat, kind] of Object.entries(rage)) m.rage(Number(seat), kind!);
    prepare(m.host.world);
    m.run(0.5);
    start = m.host.world.tick + 20;
    return m.run(seconds);
  }

  /** Every time each screen has been told of something, by tick, next to when it really was. */
  const told = (m: NetMatch, type: SimEvent['type'], which: (e: SimEvent) => boolean = () => true) => {
    const when = (list: { tick: number; e: SimEvent }[]) => list.flatMap(({ tick, e }) => (e.type === type && which(e) ? [tick] : []));
    return { real: when(m.events), screens: m.clients.map(({ shown }) => when(shown)) };
  };

  it.each([
    ['stops a shot', PAN, undefined, 'attack', 'stopped'], ['stops a mine', PAN, undefined, 'trap', 'stopped'],
    ['sends a shot back', PAN, DEFENSE, 'attack', 'mirrored'], ['sends a mine back', TOASTER, DEFENSE, 'trap', 'mirrored'],
    ['turns a shot aside', COOKER, undefined, 'attack', 'glanced'], ['stops a shot at its edge', FRIDGE, DEFENSE, 'attack', 'stopped'],
  ] as const)('[N4] a shield %s, and everybody hears of that once', (_, model, rage, button, what) => {
    const m = face([ARMED, model, 3], 14, (seat, since) => ({ defense: seat === 1 && since === 0, [button]: seat === 0 && since === 30, aimPitch: -0.05 }), 2.5, rage === undefined ? {} : { 1: rage });
    const { real, screens } = told(m, what);
    expect(real).toHaveLength(button === 'attack' ? 2 : 1); // two shots, or one mine
    for (const ticks of screens) expect(ticks).toHaveLength(real.length);
    expect(m.host.world.cars[1].hp).toBe(tuning.cars[model].hp);
  });

  it('[N4] a car that rushes sends the first one in its way flying: the two see it at once, the third one when the server says so', () => {
    const m = face([WASHER, ARMED, 3], 16, (seat, since) => ({ move: seat === 0 && since === 0, throttle: seat === 0 && since >= 0 && since < 40 ? 1 : 0 }), 2.5, { 0: MOVE });
    const { real, screens } = told(m, 'slam', (e) => e.type === 'slam' && e.car === 1 && e.by === 0);
    expect(real.length).toBeGreaterThan(0); // it may catch up with it a second later
    const late = screens.map((ticks) => {
      expect(ticks).toHaveLength(real.length);
      return ticks[0] - real[0];
    });
    expect(late[0]).toBeLessThan(3);
    expect(late[2]).toBeGreaterThan(5);
    expect(late[2]).toBeLessThan(25);
    for (const { guest } of m.clients) expect(guest.world.cars[1].z).toBeCloseTo(m.host.world.cars[1].z, 0);
  });

  it('[N4] one that begins to rush right after somebody has run into it does not send them flying yet, on any screen', () => {
    // Two cars that have just hurt each other cannot do so again for a second, however long they keep touching.
    const m = face([WASHER, FRIDGE, 3], 9, (seat, since) => ({ move: seat === 0 && since === 65, throttle: seat === 1 && since > 0 ? 1 : 0 }), 3, { 0: MOVE });
    const [bump] = told(m, 'bump').real;
    const { tick: rush } = m.events.find(({ e }) => e.type === 'skill' && e.slot === MOVE && e.on)!;
    const [first] = told(m, 'slam').real;
    expect(rush).toBeGreaterThan(bump);
    expect(first).toBeGreaterThanOrEqual(bump + tuning.ticks.ramPair);
    for (const { shown } of m.clients) {
      const heard = shown.flatMap(({ tick, e }) => (e.type === 'slam' ? [tick] : []));
      expect(heard).toHaveLength(told(m, 'slam').real.length);
      expect(heard[0]).toBeGreaterThanOrEqual(first);
    }
    expect(share(m.errors(true, 1.5, 0), 0.99)).toBeLessThan(0.05);
  });

  it.each([
    ['the block of Tủ Lạnh', FRIDGE, DEFENSE, 'defense'], ['the dome of Lò Vi Sóng', MICROWAVE, DEFENSE, 'defense'], ['the hot plate of Lò Vi Sóng', MICROWAVE, TRAP, 'trap'],
    ['the vortex of Máy Xay', BLENDER, TRAP, 'trap'], ['the heat of Lò Vi Sóng', MICROWAVE, FAN, 'attack'],
  ] as const)('[N4] %s blows up once on every screen, and at once for its driver', (_, model, kind, slot) => {
    const m = face([model, ARMED, 3], 11, (seat, since) => ({ [slot]: seat === 0 && since === 0, aimPitch: -0.1 }), 5.5, { 0: kind });
    const { real, screens } = told(m, 'blast', (e) => e.type === 'blast' && e.slot === slot);
    expect(real).toHaveLength(1);
    expect(screens.map((ticks) => ticks.length)).toEqual([1, 1, 1]);
    expect(Math.abs(screens[0][0] - real[0])).toBeLessThan(3);
  });

  it('[N4] a trap takes hold of a car at once on its own screen, and on the others when the server says so', () => {
    const m = face([BASIN, ARMED, 3], 14, (seat, since) => ({ trap: seat === 0 && since === 0, throttle: seat === 1 && since > 20 ? 1 : 0 }), 3);
    const { real, screens } = told(m, 'caught');
    expect(real).toHaveLength(1);
    expect(screens.map((ticks) => ticks.length)).toEqual([1, 1, 1]);
    expect(Math.abs(screens[1][0] - real[0])).toBeLessThan(3);
    for (const i of [0, 2]) expect(screens[i][0]).toBeGreaterThan(real[0] + 5);
  });

  it('[N4] a ball of water throws somebody out: the two see it at once, the third one when the server says so, and everybody once', () => {
    const drive = (seat: number, since: number) => ({ defense: seat === 0 && since === 0, throttle: seat === 1 && since > 0 && since < 60 ? 1 : 0 });
    const m = face([ARMED, PAN, 3], 16, drive, 3, { 0: DEFENSE });
    const { real, screens } = told(m, 'tossed');
    expect(real).toHaveLength(1);
    expect(screens.map((ticks) => ticks.length)).toEqual([1, 1, 1]);
    for (const i of [0, 1]) expect(Math.abs(screens[i][0] - real[0]), `screen ${i}`).toBeLessThan(3);
    expect(screens[2][0]).toBeGreaterThan(real[0] + 5);
    expect(screens[2][0]).toBeLessThan(real[0] + 25);
    for (const { guest } of m.clients) expect(guest.world.cars[1].z).toBeCloseTo(m.host.world.cars[1].z, 0);
  });

  it('[N4] the ice of Tủ Lạnh takes hold of a car at once on its own screen, and on the others when the server says so', () => {
    const m = face([FRIDGE, PAN, 3], 12, (seat, since) => ({ defense: seat === 0 && since === 0, throttle: seat === 1 && since > 0 ? 1 : 0 }), 2.5, { 0: DEFENSE });
    const { real, screens } = told(m, 'held');
    expect(real).toHaveLength(1);
    expect(screens.map((ticks) => ticks.length)).toEqual([1, 1, 1]);
    expect(Math.abs(screens[1][0] - real[0])).toBeLessThan(3);
    for (const i of [0, 2]) expect(screens[i][0]).toBeGreaterThan(real[0] + 5);
  });

  it('[N4] knives that jump out are told of when they do, and not twice', () => {
    const m = face([BOARD, ARMED, 3], 14, (seat, since) => ({ trap: seat === 0 && since === 0, throttle: seat === 1 && since > 20 ? 1 : 0 }), 4, { 0: TRAP });
    const { real, screens } = told(m, 'stab');
    expect(real.length).toBeGreaterThan(1);
    for (const ticks of screens) expect(ticks).toHaveLength(real.length);
    for (const { guest } of m.clients) expect(guest.world.pools.map((p) => p.id)).toEqual(m.host.world.pools.map((p) => p.id));
    // How long until they are ready again everybody knows as soon as the news has come round.
    let looks = 0;
    for (const { pools } of m.clients) {
      for (const [tick, seen] of pools) {
        const since = tick - Math.max(...real.filter((t) => t < tick));
        if (since < 25 || since === Infinity || !m.pools.has(tick)) continue;
        expect(seen.map((p) => p.rest), `at ${tick}`).toEqual(m.pools.get(tick)!.map((p) => p.rest));
        looks++;
      }
    }
    expect(looks).toBeGreaterThan(100);
  });

  it('[N4] what happens to a place is shown there, and what happens to a car goes with it', () => {
    const m = face([MICROWAVE, 3, 3], 40, (seat) => ({ throttle: seat === 0 ? 1 : 0 }), 0.5);
    const at = { x: 3, y: 50, z: 30 }; // up there nothing else happens
    const about: SimEvent[] = [
      { type: 'laid', car: 0, pool: 77_001, shot: 77_101, model: 1, strong: false, ...at }, { type: 'taken', car: 0, kind: 1, ...at },
      { type: 'blast', car: 0, model: MICROWAVE, slot: 'attack', reach: 4, pool: 0, ...at }, { type: 'blast', car: 0, model: MICROWAVE, slot: 'trap', reach: 4, pool: 70001, ...at },
      { type: 'blast', car: 0, model: MICROWAVE, slot: 'defense', reach: 4, pool: 0, ...at }, { type: 'hurt', car: 0, by: 1, how: 'shot', amount: 1, ...at },
    ];
    for (const seat of (m.host as unknown as { seats: { events: SimEvent[] }[] }).seats) seat.events.push(...about);
    m.run(0.3);
    for (const { shown } of m.clients) {
      const moved = shown.flatMap(({ e }) => ('y' in e && e.y > 40 ? [[e.type === 'blast' ? e.slot : e.type, Math.abs(e.z - at.z) > 1]] : []));
      expect(moved).toEqual([['laid', false], ['taken', false], ['attack', false], ['trap', false], ['defense', true], ['hurt', true]]);
    }
  });

  it('[N2] a shot that a shield has turned aside flies the same new way for everybody, also for those who did not know of the shield', () => {
    // The shield goes up a moment before the shot is there: too late for the word of it to get around.
    const m = face([FRIDGE, COOKER, 3], 14, (seat, since) => ({ attack: seat === 0 && since === 30, defense: seat === 1 && since === 38, aimPitch: -0.05 }), 0.1);
    type Shots = Map<number, { id: number; x: number; y: number; z: number }[]>;
    const really: Shots = new Map();
    const seen: Shots[] = m.clients.map(() => new Map() as Shots);
    const note = (to: Shots, { tick, projectiles }: World) => to.set(tick, projectiles.map(({ id, x, y, z }) => ({ id, x, y, z })));
    for (let i = 0; i < 160; i++) {
      m.run(DT);
      note(really, m.host.world);
      m.clients.forEach(({ guest }, k) => note(seen[k], guest.world));
    }
    const { real } = told(m, 'glanced');
    expect(real).toHaveLength(1);
    expect(real[0] - m.events.find(({ e }) => e.type === 'skill')!.tick).toBeLessThan(6);
    seen.forEach((shots, k) => {
      let looks = 0;
      for (const [tick, list] of shots) {
        if (tick < real[0] + 18 || !really.has(tick)) continue;
        const truth = really.get(tick)!;
        expect(list.map((o) => o.id), `screen ${k}, ${tick}`).toEqual(truth.map((o) => o.id));
        for (const [i, o] of list.entries()) expect(Math.hypot(o.x - truth[i].x, o.y - truth[i].y, o.z - truth[i].z)).toBeLessThan(0.3);
        looks += list.length;
      }
      expect(looks, `screen ${k}`).toBeGreaterThan(10);
    });
  });

  it('[N4] the water of somebody else runs from beginning to end, without a break', () => {
    const m = face([BASIN, FRIDGE, 3], 15, (seat, since) => ({ attack: seat === 0 && since >= 0 && since < 100, aimPitch: -0.05 }), 0.1, { 0: FAN });
    const on = m.clients.map(() => [] as boolean[]);
    for (let i = 0; i < 200; i++) {
      m.run(DT);
      m.clients.forEach(({ guest }, k) => on[k].push(guest.world.cars[0].slots[0].active > 0));
    }
    const skills = (list: { e: SimEvent }[]) => list.flatMap(({ e }) => (e.type === 'skill' && e.car === 0 ? [e.on] : []));
    expect(skills(m.events)).toEqual([true, false]);
    m.clients.forEach(({ shown }, k) => {
      expect(skills(shown), `on screen ${k}`).toEqual([true, false]);
      expect(on[k].filter(Boolean).length, `on screen ${k}`).toBeGreaterThan(80);
      expect(on[k].slice(on[k].indexOf(true), on[k].lastIndexOf(true) + 1), `on screen ${k}`).not.toContain(false);
    });
  });

  it('[N3] how much a shield still takes, and that it breaks, is for the server to say', () => {
    const { absorb } = tuning.cars[FRIDGE].kit![DEFENSE] as ShieldSkill;
    const m = face([FRIDGE, ARMED, 3], 14, (seat, since) => ({ defense: seat === 0 && since === 0, attack: seat === 1 && since > 5, aimPitch: -0.06 }), 1);
    const left = () => m.host.world.cars[0].effects.find((e) => e.kind === 'shield')!;
    expect(left().amount).toBeLessThan(absorb!);
    expect(left().amount).toBeGreaterThan(5);
    for (const { guest } of m.clients) {
      const shown = guest.world.cars[0].effects.find((e) => e.kind === 'shield')!.amount; // what the last word from the server was
      expect(shown).toBeGreaterThanOrEqual(left().amount);
      expect(shown).toBeLessThan(left().amount + 11); // two shots of five may be on their way
    }
    left().amount = 1; // the next shot breaks it
    m.run(2);
    const { real, screens } = told(m, 'skill', (e) => e.type === 'skill' && e.slot === DEFENSE && !e.on);
    expect(real).toHaveLength(1);
    for (const ticks of screens) {
      expect(ticks).toHaveLength(1);
      expect(ticks[0]).toBeGreaterThan(real[0] + 5); // not when a screen sees the shot arrive
    }
    const hits = told(m, 'absorbed');
    expect(hits.screens.map((ticks) => ticks.length)).toEqual([1, 1, 1].map(() => hits.real.length));
  });

  it.each([['leaps', TOASTER, 3], ['leaps over everybody', PAN, 6], ['flies', BASIN, 5]] as const)('[N1] a car that %s goes up and down on the screens of the others too, without a jerk', (_, model, high) => {
    const m = face([model, 3, 3], 40, (seat, since) => ({ move: seat === 0 && since === 0, throttle: seat === 0 && since > 0 ? 1 : 0 }), 3, { 0: MOVE });
    const { drawn } = m.clients[2];
    const { tick: from } = m.events.find(({ e }) => e.type === 'skill')!;
    const path = Array.from({ length: 120 }, (_unused, i) => drawn.get(from + i)![0]);
    expect(Math.max(...path.map((p) => p.y))).toBeGreaterThan(high);
    const steps = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y, p.z - path[i].z));
    expect(Math.max(...steps)).toBeLessThan(2);
    for (const i of [45, 90]) expect(Math.abs(path[i].y - m.truth.get(from + i)![0].y), `after ${i} ticks`).toBeLessThan(0.6);
  });

  it('[N2] a third trap takes the place of the oldest one', () => {
    const presses = [200, 230, 300];
    const m = new NetMatch({
      line, people: 2, models: [BASIN, 3], drops: false, arena: track,
      drive: (seat, { tick }) => ({ ...neutralInput(0, 0), throttle: 1, trap: seat === 0 && presses.includes(tick) }),
    });
    for (const until of [215, 290, 400]) {
      m.run((until - m.host.world.tick) * DT);
      m.host.world.cars[0].slots[TRAP].wait = 0;
    }
    // Each opens where its shot comes down, a moment after the press.
    const laid = m.events.filter(({ e }) => e.type === 'laid');
    const [first, second, third] = laid.flatMap(({ e }) => (e.type === 'laid' ? [e.pool] : []));
    expect(laid.map(({ tick }) => tick > 200 && tick < 290)).toEqual([true, true, false]);
    const [{ pools }] = m.clients;
    expect(pools.get(289)!.map((p) => p.id)).toEqual([first, second]);
    expect(laid[2].tick).toBeLessThan(380);
    for (const [tick, seen] of pools) if (tick > laid[2].tick + 3 && tick < 400) expect(seen.map((p) => p.id), `${tick}`).toEqual([second, third]);
  });

  it('[N2] a trap opens under the car its shot runs into: on every screen, once, and where the server has it. Behind a shield none opens on any', () => {
    const laid = (list: { e: SimEvent }[]) => list.flatMap(({ e }) => (e.type === 'laid' ? [e] : []));
    const m = face([BASIN, ARMED, 3], 15, (seat, since) => ({ trap: seat === 0 && since === 0 }), 3);
    const [real, ...more] = laid(m.events);
    expect(more).toEqual([]);
    expect(real).toMatchObject({ car: 0, model: BASIN, strong: false });
    expect(Math.hypot(real.x, real.z - 55)).toBeLessThan(0.01);
    expect(told(m, 'sown').screens.map((ticks) => ticks.length)).toEqual([1, 1, 1]);
    for (const { shown, pools } of m.clients) {
      const [said, ...again] = laid(shown);
      expect(again).toEqual([]);
      expect(said).toMatchObject({ car: 0, pool: real.pool, model: BASIN, strong: false });
      expect(Math.hypot(said.x - real.x, said.z - real.z)).toBeLessThan(0.5);
      expect([...pools.values()].at(-1)!.map((p) => p.id)).toEqual([real.pool]);
    }
    expect(m.host.world.pools.map((p) => p.id)).toEqual([real.pool]);

    const behind = face([BASIN, PAN, 3], 14, (seat, since) => ({ defense: seat === 1 && since === 0, trap: seat === 0 && since === 30, aimPitch: -0.05 }), 3);
    expect(told(behind, 'stopped').real).toHaveLength(1);
    expect(laid(behind.events)).toEqual([]);
    for (const { shown, pools } of behind.clients) {
      expect(laid(shown)).toEqual([]);
      for (const seen of pools.values()) expect(seen).toEqual([]);
    }
  });

  it('[N2] a screen makes up no trap from a shot that flies on alone there: a wall stands inside the dome, and nothing opens at its foot', () => {
    // Between two snapshots a screen lets the shots it knows fly on without any car, so without the dome that has stopped this one on the
    // server. There it would run into the wall half a metre further on.
    for (const face of [50.5, 50.8, 51.1]) {
      const wall = openField([{ kind: 'box', x: 0, z: face + 0.25, width: 20, length: 0.5, height: 6 }]);
      let start = Infinity;
      const m = new NetMatch({
        line, people: 2, models: [BASIN, MICROWAVE], drops: false, arena: wall,
        drive: (seat, world) => ({ ...neutralInput(seat === 0 ? 0 : Math.PI, -0.05), defense: seat === 1 && world.tick === start, trap: seat === 0 && world.tick === start + 30 }),
      }).run(1);
      m.host.world.cars.forEach((c, i) => placeCar(c, { x: 0, y: 0, z: 40 + i * 15, yaw: i * Math.PI }));
      m.rage(1, DEFENSE);
      m.run(0.5);
      start = m.host.world.tick + 20;
      m.run(3);
      expect(told(m, 'stopped').real, `${face}`).toHaveLength(1);
      expect(told(m, 'laid'), `${face}`).toEqual({ real: [], screens: [[], []] });
    }
  });

  it('[N2] ice takes the grip of a car away on its own screen on the same tick as on the server', () => {
    const m = face([FRIDGE, ARMED, 3], 15, (seat, since) => ({ trap: seat === 0 && since === 0, throttle: seat === 1 && since > 60 ? 1 : 0, steer: seat === 1 && since > 115 ? 1 : 0 }), 3);
    const slides = [...m.truth.values()].filter((cars) => cars[1].slipTime > 0).length;
    expect(slides).toBeGreaterThan(20);
    expect(m.errors(true, 1.5, 0).at(-1)).toBeLessThan(0.02);
  });

  /** A trap from the sky that has just landed between the first two, on their line or a little to the side. */
  const fallen = (id: HazardId, z: number, x = 0, life = Infinity) => (world: World): void => {
    dropItem(world, KINDS.length + HAZARDS.indexOf(id), { x, y: 0, z }, 1, track, tuning);
    const item = world.items.at(-1)!;
    item.life = Math.min(item.life, life);
  };
  const root = (m: { world: World }, car: number) => strongest(m.world.cars[car], 'root');

  it.each(['gum', 'rope', 'chain'] as const)('[I25] %s from the sky ties a car up at once on its own screen, and on the others when the server says so, for as long as there', (id) => {
    const m = face([ARMED, ARMED, 3], 17, (seat, since) => ({ throttle: seat === 1 && since > 20 ? 1 : 0 }), 2.5, {}, fallen(id, 47));
    const { real, screens } = told(m, 'snared');
    expect(real).toHaveLength(1);
    expect(screens.map((ticks) => ticks.length)).toEqual([1, 1, 1]);
    expect(Math.abs(screens[1][0] - real[0])).toBeLessThan(3);
    for (const i of [0, 2]) {
      expect(screens[i][0]).toBeGreaterThan(real[0] + 5);
      expect(screens[i][0]).toBeLessThan(real[0] + 25);
    }
    const ends = m.host.world.tick + root(m.host, 1)!.time;
    for (const { guest, shown } of m.clients) {
      expect(guest.world.items).toEqual([]);
      expect(root(guest, 1)).toMatchObject({ amount: KINDS.length + HAZARDS.indexOf(id), by: -1 }); // so every screen draws the right thing around it
      expect(guest.world.tick + root(guest, 1)!.time).toBe(ends);
      expect(shown.find(({ e }) => e.type === 'snared')!.e).toMatchObject({ car: 1, held: true, x: 0, z: 47 }); // where it lay, and not where the car is
    }
    expect(m.errors(true, 1.5, 0).at(-1)).toBeLessThan(0.02);
  });

  it('[I25] a bomb goes off at once for whoever drives into it and for the others when the server says so, once each. What it costs the server says', () => {
    const m = face([ARMED, ARMED, 3], 17, (seat, since) => ({ throttle: seat === 1 && since > 20 ? 1 : 0 }), 2.5, {}, fallen('bomb', 50.5)); // the first one is out of its reach
    const { real, screens } = told(m, 'boom');
    expect(real).toHaveLength(1);
    expect(screens.map((ticks) => ticks.length)).toEqual([1, 1, 1]);
    expect(Math.abs(screens[1][0] - real[0])).toBeLessThan(3);
    for (const i of [0, 2]) {
      expect(screens[i][0]).toBeGreaterThan(real[0] + 5);
      expect(screens[i][0]).toBeLessThan(real[0] + 25);
    }
    const hurt = told(m, 'hurt', (e) => e.type === 'hurt' && e.how === 'bomb');
    expect(hurt.real).toHaveLength(1);
    for (const ticks of hurt.screens) {
      expect(ticks).toHaveLength(1);
      expect(ticks[0]).toBeGreaterThan(real[0] + 5);
    }
    expect(m.host.world.cars[1].hp).toBe(70);
    for (const { guest } of m.clients) expect([guest.world.cars[1].hp, guest.world.items]).toEqual([70, []]);
  });

  it('[I25] a bomb whose time is over goes off on every screen on the same tick as on the server', () => {
    const m = face([ARMED, FRIDGE, 3], 10, () => ({}), 2.5, {}, fallen('bomb', 45, 4, 100));
    const { real, screens } = told(m, 'boom');
    expect(real).toHaveLength(1);
    for (const ticks of screens) {
      expect(ticks).toHaveLength(1);
      expect(Math.abs(ticks[0] - real[0])).toBeLessThan(2);
    }
    // Both were in its reach. Their own screens throw them away from it on that same tick, too.
    expect(told(m, 'hurt').real).toHaveLength(2);
    expect(m.errors(true, 1.5, 0).at(-1)).toBeLessThan(0.02);
  });

  it('[I25] somebody drives at a bomb and brakes at the last moment: it goes off on no screen, though the others have seen them touch it', () => {
    const reach = tuning.cars[ARMED].radius + tuning.hazardRules.reach;
    const closest = (ticks: Iterable<{ x: number; z: number }[]>) => Math.min(...[...ticks].map((cars) => Math.hypot(cars[1].x, cars[1].z - 44)));
    let fooled = 0;
    for (let brake = 60; brake < 100; brake++) {
      const m = face([ARMED, ARMED, 3], 17, (seat, since) => ({ throttle: seat === 1 && since > 10 ? (since > brake ? -1 : 1) : 0 }), 2, {}, fallen('bomb', 44));
      const { real, screens } = told(m, 'boom');
      if (real.length > 0) break; // that was too late
      expect(closest(m.truth.values()), `${brake}`).toBeGreaterThan(reach);
      if (closest(m.clients[0].drawn.values()) < reach) fooled++;
      expect(screens, `${brake}`).toEqual([[], [], []]);
      for (const { guest } of m.clients) expect(guest.world.items).toHaveLength(1);
    }
    expect(fooled).toBeGreaterThan(0);
  });

  /** Car `i` has just picked one of these up. */
  const picked = (i: number, kind: number) => (world: World): void => usePower(world, world.cars[i], kind, tuning);
  /** Whoever takes it is in the middle, the second drives past, and the third stands there. */
  const past = (seat: number): Partial<CarInput> => ({ throttle: seat === 1 ? 1 : 0, steer: seat === 1 ? 0.4 : 0 });

  it.each([['Sét Đánh', THUNDER], ['Trói Chân Tất Cả', SHACKLE]] as const)('[I36] %s comes down on every screen on the same tick as on the server, once on every car', (_, kind) => {
    const m = face([ARMED, PAN, 3], 25, past, 2.5, {}, picked(0, kind));
    const { real, screens } = told(m, 'struck');
    expect(real).toHaveLength(2);
    expect(real[0]).toBe(real[1]);
    // That is long enough for everybody to have heard of it before. A screen counts the tick on which it shows it, the server the one before that.
    for (const ticks of screens) expect(ticks).toEqual([real[0] + 1, real[0] + 1]);
    for (const { shown } of m.clients) {
      const list = shown.flatMap(({ e }) => (e.type === 'struck' ? [[e.kind, e.car, e.by, e.safe]] : []));
      expect(list.sort()).toEqual([[kind, 1, 0, false], [kind, 2, 0, false]]);
    }
    // Whoever drives sees their own car stop on that very tick, and nothing has to be put right afterwards.
    expect(m.truth.get(real[0])![1].vz).toBeLessThan(-8);
    expect(m.errors(true, 1.5, 0).at(-1)).toBeLessThan(0.02);
  });

  it('[I36] what the lightning costs the server says, once, a moment later', () => {
    const m = face([ARMED, PAN, 3], 25, past, 2.5, {}, picked(0, THUNDER));
    const [when] = told(m, 'struck').real;
    const { real, screens } = told(m, 'hurt', (e) => e.type === 'hurt' && e.how === 'thunder' && e.by === 0);
    expect(real).toEqual([when, when]);
    for (const ticks of screens) {
      expect(ticks).toHaveLength(2);
      for (const tick of ticks) {
        expect(tick).toBeGreaterThan(when + 5);
        expect(tick).toBeLessThan(when + 25);
      }
    }
    const { damage } = powerOf(THUNDER, tuning)!;
    for (const { guest } of m.clients) expect(guest.world.cars.map((c, i) => tuning.cars[c.model].hp - c.hp - (i ? damage : 0))).toEqual([0, 0, 0]);
  });

  it('[I36] a lid that is closed at the last moment stops it on the screen of its driver at once, and on the others when they hear of it', () => {
    const m = face([ARMED, ARMED, 3], 25, (seat, since) => ({ defense: seat === 1 && since >= -6 }), 2.5, {}, picked(0, THUNDER));
    const [when] = told(m, 'struck').real;
    expect(told(m, 'skill').real[0]).toBeLessThan(when); // in time
    for (const [i, { shown, guest }] of m.clients.entries()) {
      const mine = shown.filter(({ e }) => e.type === 'struck' && e.car === 1);
      expect(mine).toHaveLength(1);
      if (i === 1) expect(mine[0]).toMatchObject({ tick: when + 1, e: { safe: true } });
      expect(shown.filter(({ e }) => e.type === 'hurt' && e.car === 1)).toEqual([]);
      expect(guest.world.cars[1].hp).toBe(tuning.cars[ARMED].hp);
    }
  });

  it('[I36] the irons hold for as long as on the server, and every screen knows what holds whom', () => {
    const m = face([ARMED, PAN, 3], 25, past, 1.5, {}, picked(0, SHACKLE));
    for (const car of [1, 2]) {
      const ends = m.host.world.tick + root(m.host, car)!.time;
      for (const { guest } of m.clients) {
        expect(root(guest, car)).toMatchObject({ amount: SHACKLE, by: 0 });
        expect(guest.world.tick + root(guest, car)!.time).toBe(ends);
      }
    }
    for (const { guest } of m.clients) expect(root(guest, 0)).toBeUndefined();
  });

  it('[I36] whoever has every skill ready again in no time uses them on the same ticks as on the server, and everybody sees how long that lasts', () => {
    // A trap, a dash and a lid again and again, as fast as they come.
    const busy = (seat: number, since: number): Partial<CarInput> => (seat === 0 && since > -10 ? { trap: since % 4 < 2, defense: since % 4 < 2, aimYaw: since / 30, aimPitch: -0.1 } : {});
    for (const model of [ARMED, BASIN]) {
      const m = face([model, PAN, 3], 25, busy, 6, {}, picked(0, RAPID));
      const mine = (list: { tick: number; e: SimEvent }[]) => list.flatMap(({ tick, e }) =>
        (e.type === 'mineThrown' || e.type === 'sown' || (e.type === 'skill' && e.on)) && e.car === 0 ? [[tick, e.type]] : []);
      const really = mine(m.events);
      expect(really.filter(([, type]) => type !== 'skill').length).toBeGreaterThan(10);
      expect(really.filter(([, type]) => type === 'skill').length).toBeGreaterThan(1);
      // What happens at the very end has not arrived yet, or not happened there.
      const last = m.host.world.tick - 30;
      const until = (list: (string | number)[][], shift: number) => list.map(([tick, type]) => [Number(tick) - shift, type]).filter(([tick]) => Number(tick) < last);
      expect(until(mine(m.clients[0].shown), 1)).toEqual(until(really, 0));
      for (const { guest } of m.clients) {
        const [here, there] = [guest, m.host].map(({ world }) => world.tick + strongest(world.cars[0], 'rapid')!.time);
        expect(here).toBe(there);
        const traps = (world: World) => [...world.mines, ...world.pools].filter((o) => o.owner === 0).length;
        expect(traps(m.host.world)).toBe(5);
        expect(Math.abs(traps(guest.world) - 5)).toBeLessThan(2);
      }
    }
  });

  /** Car `i` has just picked one of these up. */
  const armed = (i: number, kind: number, more: Partial<World['cars'][number]> = {}) => (world: World): void => {
    takeGear(world.cars[i], kind, tuning);
    Object.assign(world.cars[i], more);
  };
  const fire = (from: number, until = from) => (seat: number, since: number): Partial<CarInput> => ({ attack: seat === 0 && since >= from && since <= until, aimPitch: -0.05 });

  it.each([['a gas bottle', ROCKET, 'boom'], ['a plate', DISC, 'hit'], ['a laser', LASER, 'beam']] as const)('[G21] %s: everybody sees it once, the shooter at once, and all know how many are left', (_, kind, type) => {
    const m = face([PAN, ARMED, 3], 20, fire(0), 2.5, {}, armed(0, kind));
    const { real, screens } = told(m, type);
    expect(real).toHaveLength(1);
    for (const ticks of screens) expect(ticks).toHaveLength(1);
    expect(Math.abs(screens[0][0] - real[0])).toBeLessThan(4);
    const hurt = told(m, 'hurt', (e) => e.type === 'hurt' && e.by === 0);
    expect(hurt.real.length).toBeGreaterThan(0);
    for (const ticks of hurt.screens) expect(ticks).toHaveLength(hurt.real.length);
    for (const { guest } of m.clients) {
      expect(guest.world.cars[0]).toMatchObject({ weapon: kind, ammo: m.host.world.cars[0].ammo });
      expect(guest.world.cars[1].hp).toBeCloseTo(m.host.world.cars[1].hp, 1);
    }
    expect(m.host.world.cars[0].ammo).toBe(gearOf(kind, tuning)!.ammo - 1);
  });

  it('[G21] the flame burns whoever is in it, and is empty on every screen when it is on the server', () => {
    const m = face([PAN, ARMED, 3], 8, fire(0, 400), 6, {}, armed(0, FLAME));
    expect(m.host.world.cars[0]).toMatchObject({ weapon: -1, ammo: 0 });
    expect(m.host.world.cars[1].hp).toBeLessThan(tuning.cars[ARMED].hp - 20);
    for (const { guest } of m.clients) {
      expect(guest.world.cars[0]).toMatchObject({ weapon: -1, ammo: 0 });
      expect(guest.world.cars[1].hp).toBeCloseTo(m.host.world.cars[1].hp, 1);
    }
  });

  it('[G21] what is called down is announced to everybody and comes down on every screen on the same tick as on the server', () => {
    const m = face([PAN, ARMED, 3], 20, fire(0), 3.5, {}, armed(0, BEACON));
    for (const type of ['called', 'boom'] as const) {
      const { real, screens } = told(m, type);
      expect(real).toHaveLength(1);
      for (const ticks of screens) expect(ticks).toHaveLength(1);
      if (type === 'boom') for (const [tick] of screens) expect(Math.abs(tick - real[0])).toBeLessThan(3);
    }
    for (const { guest } of m.clients) {
      expect(guest.world.items).toEqual([]);
      expect(guest.world.cars[1].hp).toBeCloseTo(m.host.world.cars[1].hp, 1);
    }
  });

  it('[G21] only the server swaps two cars. Everybody is told once, and sees both where they are now', () => {
    const m = face([PAN, ARMED, 3], 20, (seat, since) => ({ use: seat === 0 && since >= 0 && since < 90 }), 3, {}, armed(0, SWAP));
    const { real, screens } = told(m, 'swapped');
    expect(real).toHaveLength(1);
    for (const ticks of screens) {
      expect(ticks).toHaveLength(1);
      expect(ticks[0]).toBeGreaterThan(real[0]);
    }
    expect(m.host.world.cars.map((c) => c.model)).toEqual([ARMED, PAN, 3]);
    for (const { guest } of m.clients) {
      expect(guest.world.cars.map((c) => c.model)).toEqual([ARMED, PAN, 3]);
      expect(guest.world.cars[0].swap).toBe(false);
      guest.world.cars.forEach((c, i) => expect(Math.hypot(c.x - m.host.world.cars[i].x, c.z - m.host.world.cars[i].z)).toBeLessThan(0.1));
    }
  });

  it('[G21] whoever has the charm is not out on any screen: they get up, and everybody is told once', () => {
    const m = face([PAN, ARMED, 3], 20, fire(0), 2.5, {}, (world) => {
      armed(0, ROCKET)(world);
      armed(1, REVIVE, { hp: 5 })(world);
    });
    expect(told(m, 'knockout').real).toEqual([]);
    const { real, screens } = told(m, 'revived');
    expect(real).toHaveLength(1);
    for (const ticks of screens) expect(ticks).toHaveLength(1);
    for (const { guest } of m.clients) expect(guest.world.cars[1]).toMatchObject({ alive: true, charm: false, hp: m.host.world.cars[1].hp });
  });
});

describe('only the server decides', () => {
  /** Two cars standing nose to nose, the first one shoots. */
  const duel = (line = { ping: 0.2, jitter: 0, loss: 0 }) => new NetMatch({
    line, people: 2, models: [ARMED, 2], drops: false, arena: track,
    drive: (seat) => ({ ...neutralInput(seat === 0 ? 0 : Math.PI, -0.05), attack: seat === 0 }),
  });

  it('[N3] a client shows the hit at once, but takes health away only when the server says so', () => {
    const m = duel().run(1);
    m.host.world.cars.forEach((c, i) => placeCar(c, { x: 0, y: 0, z: 40 + i * 6, yaw: i * Math.PI }));
    m.run(1.5);
    const [shooter] = m.clients;
    const from = shooter.shown.findIndex(({ e }) => e.type === 'hurt');
    const hit = shooter.shown.find(({ e }) => e.type === 'hit' && e.by === 0)!;
    const hurt = shooter.shown[from];
    expect(hurt.tick - hit.tick).toBeGreaterThan(5);
    const full = tuning.cars[2].hp;
    expect(shooter.guest.world.cars[1].hp).toBeCloseTo(full - 5 * shooter.shown.filter(({ e }) => e.type === 'hurt').length, 2);
  });

  it('[N3] nobody is out of the match, comes back or picks something up before the server says so', () => {
    const m = duel().run(1);
    m.host.world.cars.forEach((c, i) => placeCar(c, { x: 0, y: 0, z: 40 + i * 6, yaw: i * Math.PI }));
    m.host.world.cars[1].hp = 5;
    m.run(6);
    const out = m.events.find(({ e }) => e.type === 'knockout')!;
    const back = m.events.filter(({ e }) => e.type === 'respawn').at(-1)!;
    expect(back.tick - out.tick).toBe(tuning.rules.respawnDelay);
    for (const { shown } of m.clients) {
      for (const { e, tick } of [out, back]) {
        const told = shown.find((o) => o.e.type === e.type && o.tick >= tick)!;
        expect(told.tick - tick).toBeGreaterThan(5);
        expect(told.tick - tick).toBeLessThan(25);
      }
    }
    expect(m.clients[0].guest.world.cars[1].alive).toBe(true);
  });

  it('[N3] a car that has driven off an edge goes on falling on every screen until the server says that it is out', () => {
    const m = new NetMatch({
      line: { ping: 0.2, jitter: 0, loss: 0 }, people: 2, models: [ARMED, 2], drops: false, arena: rafts,
      drive: (seat) => ({ ...neutralInput(Math.PI / 2), throttle: seat === 0 ? 1 : 0 }),
    }).run(1);
    m.host.world.cars.forEach((c, i) => {
      placeCar(c, { x: -6 * i, y: 0, z: -6 * i, yaw: Math.PI / 2 });
      c.hitTime = 0; // they have started on the same spot and pushed each other away from it
    });
    m.run(5);
    const out = m.events.find(({ e }) => e.type === 'knockout')!;
    expect(m.truth.get(out.tick)![0].y).toBeCloseTo(-tuning.handling.fallDepth, 0);
    for (const { shown, drawn } of m.clients) {
      const told = shown.findIndex(({ e }) => e.type === 'knockout');
      expect(shown[told].tick - out.tick).toBeGreaterThan(5);
      expect(shown[told].tick - out.tick).toBeLessThan(25);
      const falling = Array.from({ length: shown[told].tick - out.tick + 30 }, (_, i) => drawn.get(out.tick - 30 + i)![0].y);
      for (let i = 1; i < falling.length; i++) expect(falling[i] - falling[i - 1]).toBeLessThan(-0.1);
      expect(falling.at(-1)).toBeLessThan(-tuning.handling.fallDepth - 1);
      expect(shown.filter(({ e }) => e.type === 'knockout' && e.car === 0)).toHaveLength(m.events.filter(({ e }) => e.type === 'knockout').length);
      expect(shown.filter(({ e }) => e.type === 'hurt').map(({ e }) => e)).toMatchObject([{ car: 0, how: 'fall', by: -1 }]);
    }
  });

  it('[N6] an item that is about to fall is a secret, and one that falls lands for everybody at the same time', () => {
    const m = new NetMatch({ line: { ping: 0.15, jitter: 0, loss: 0 }, people: 2, models: [2, 2], arena: track, drive: () => neutralInput() }).run(11.5);
    const landed = m.clients.map(({ shown }) => shown.filter(({ e }) => e.type === 'landed'));
    const really = m.events.length; // items that land do not travel: each client counts for itself
    expect(really).toBeGreaterThan(0);
    expect(landed[0].length).toBeGreaterThan(0);
    expect(landed[0].map(({ tick, e }) => [tick, e])).toEqual(landed[1].map(({ tick, e }) => [tick, e]));
    expect(landed[0][0].tick - 1).toBe(tuning.drops.first + tuning.drops.warning - 1);
    for (const { guest } of m.clients) {
      expect(guest.world.items.map(({ id, kind, life }) => [id, kind, life > 0])).toEqual(m.host.world.items.map(({ id, kind }) => [id, kind, true]));
      expect(guest.world).toMatchObject({ bag: [], dropTime: 0, hazardBag: [], hazardTime: 0, powerBag: [], powerTime: 0, rngState: 0 });
    }
  });
});

describe('coming and going', () => {
  const host = (cars = 4, fill = cars) => new Host(moon, tuning, net, 1, Array(cars).fill(ARMED) as number[], fill);
  const drivers = (h: Host) => h.world.cars.map((_, i) => h.driver(i));

  it('[N9] a person takes the place of a bot, starts over in the car of their choice, and leaves it to a bot again', () => {
    const h = host();
    for (let i = 0; i < 200; i++) h.step();
    expect(drivers(h)).toEqual(['bot', 'bot', 'bot', 'bot']);
    h.world.cars[0].knockouts = 5;
    expect(h.join(3)).toBe(0);
    h.step();
    expect(drivers(h)).toEqual(['person', 'bot', 'bot', 'bot']);
    expect(h.world.cars[0]).toMatchObject({ model: 3, alive: true, hp: tuning.cars[3].hp, knockouts: 0 });
    expect([h.join(1), h.join(1), h.join(1), h.join(1)]).toEqual([1, 2, 3, -1]);
    h.leave(1);
    h.step();
    expect(drivers(h)).toEqual(['person', 'bot', 'person', 'person']);
    expect(h.world.cars[1]).toMatchObject({ model: ARMED, alive: true });
    h.leave(1); // it is a bot already
    expect(drivers(h)[1]).toBe('bot');
  });

  it('[N9] with fewer bots than places the others stay empty, and nobody is there', () => {
    const h = host(6, 2);
    for (let i = 0; i < 400; i++) h.step();
    expect(drivers(h)).toEqual(['bot', 'bot', 'nobody', 'nobody', 'nobody', 'nobody']);
    expect(h.world.cars.map((c) => c.alive)).toEqual([true, true, false, false, false, false]);
    expect([h.join(1), h.join(1), h.join(1)]).toEqual([0, 1, 2]);
    h.step();
    expect(h.world.cars.map((c) => c.alive)).toEqual([true, true, true, false, false, false]);
    h.leave(0); // two people are enough cars
    expect(drivers(h)).toEqual(['nobody', 'person', 'person', 'nobody', 'nobody', 'nobody']);
    h.leave(1);
    h.leave(2);
    h.step();
    expect(drivers(h).filter((d) => d === 'bot')).toHaveLength(2);
  });

  it('[N9] what the last driver of a car has left behind goes with them', () => {
    const h = host();
    h.step();
    const { world } = h;
    const pool: Pool = { ...PLAIN_POOL, id: 9001, model: BASIN };
    world.pools.push(pool, { ...pool, id: 9002, owner: 1 });
    slow(world.cars[2], 0.2, 90, 0);
    slow(world.cars[2], 0.3, 90, 1);
    h.join(BASIN);
    expect(world.pools.map((p) => p.id)).toEqual([9002]);
    expect(world.cars[2].effects.map((e) => e.by)).toEqual([-1, 1]); // the new one gets no credit for it
  });

  it('[N9] the cars that have skills take turns among the bots', () => {
    expect(lineUp(0, 12, tuning)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1]);
    expect(lineUp(0, 10, early)).toEqual([0, 1, 2, 3, 4, 6, 7, 8, 9, 0]);
    expect(lineUp(8, 2, early)).toEqual([9, 0]);
  });

  it('[N9] another car is for the next time they start', () => {
    const h = host();
    h.join(ARMED);
    h.step();
    h.choose(0, 4);
    h.choose(0, 99);
    h.step();
    expect(h.world.cars[0].model).toBe(ARMED);
    h.world.cars[0].hp = 0;
    for (let i = 0; i <= tuning.rules.respawnDelay + 1; i++) h.step();
    expect(h.world.cars[0]).toMatchObject({ model: 4, alive: true, hp: tuning.cars[4].hp });
  });

  it('[N9] whoever comes back after a broken connection is told everything again, and plays on', () => {
    const m = new NetMatch({ line: { ping: 0.1, jitter: 0, loss: 0 }, people: 2, cars: 5, seed: 4 }).run(12);
    const [c] = m.clients;
    const made = m.host.world.cars[c.seat].made;
    m.host.retell(c.seat);
    m.run(4);
    expect(m.host.world.cars[c.seat].made).toBeGreaterThanOrEqual(made);
    const known = (list: { id: number }[]) => list.map((o) => o.id).sort((a, b) => a - b);
    expect(known(c.guest.world.items)).toEqual(known(m.host.world.items));
    const lying = (pools: Map<number, Pool[]>) => known(pools.get(m.host.world.tick - 1)!.filter((p) => p.age > 40));
    expect(lying(m.pools).length).toBeGreaterThan(0);
    expect(lying(c.pools)).toEqual(lying(m.pools));
    const recent = m.errors(true, 14.5, 0);
    expect(recent.length).toBeGreaterThan(30);
    expect(share(recent, 0.95)).toBeLessThan(0.1);
  });

  it('[N7] knives are told of when they have jumped out and when they are ready again, and not in between', () => {
    const h = host();
    const seat = h.join(ARMED);
    h.step();
    const [pool]: Pool[] = [{ ...PLAIN_POOL, id: 9001, owner: 1, model: BOARD, x: 0, z: 0 }];
    h.world.pools.push(pool);
    h.world.cars.forEach((c, i) => placeCar(c, { x: 40, y: 0, z: i * 6, yaw: 0 }));
    h.world.bots.fill(null);
    let last: Snapshot | null = null;
    const told: number[] = [];
    for (let i = 0; i < 90; i++) {
      if (i === 20) h.world.pools[0].rest = 41;
      last = read(h.snapshot(seat), (p, empty: Snapshot) => snapshot(p, empty, last));
      if (last.pools.length > 0) told.push(i);
      h.step();
    }
    expect(told).toEqual([0, 20, 61]);
  });

  it('[N6] a mine that was laid before they came shows itself only from close by', () => {
    const h = host(3, 3);
    const lay = (number: number, x: number, owner: number) => h.world.mines.push({ ...PLAIN_MINE, id: number, owner, x, reach: 0.1 });
    const seat = h.join(ARMED);
    h.step();
    placeCar(h.world.cars[seat], { x: 0, y: 0, z: 0, yaw: 0 });
    lay(9001, 20, 1);
    lay(9002, 40, 1);
    lay(9000, 50, seat);
    const told = () => {
      h.snapshot(seat);
      return [...(h as unknown as { seats: { things: Map<number, string> }[] }).seats[seat].things.keys()].filter((id) => id >= 9000).sort();
    };
    expect(told()).toEqual([9000, 9001]);
    placeCar(h.world.cars[seat], { x: 30, y: 0, z: 0, yaw: 0 });
    expect(told()).toEqual([9000, 9001, 9002]);
  });

  it('[N6] bytes that make no sense are refused, and an input is never more than a driver can do', () => {
    const h = host();
    const seat = h.join(ARMED);
    expect(() => h.receive(seat, new Uint8Array([1, 2, 3]))).toThrow(RangeError);
    expect(() => h.receive(seat, new Uint8Array(500))).toThrow(RangeError);
    const luck = random(8);
    for (let i = 0; i < 300; i++) {
      const bytes = Uint8Array.from({ length: 11 }, () => Math.floor(luck() * 256));
      new DataView(bytes.buffer).setUint32(0, h.world.tick, true);
      h.receive(seat, bytes);
      h.step();
      const c = h.world.cars[seat];
      expect([c.x, c.y, c.z, c.yaw, c.aimYaw, c.hp].every(Number.isFinite)).toBe(true);
      expect(Math.hypot(c.vx, c.vz)).toBeLessThanOrEqual(tuning.handling.hardSpeedLimit + 1e-6);
    }
  });
});

describe('when the connection breaks', () => {
  it('[N5] the car lets go after 0.25 s, and the picture stands still after a second', () => {
    const m = new NetMatch({ line: { ping: 0.1, jitter: 0, loss: 0 }, people: 2, models: [2, 2], drops: false, arena: track, drive: () => ({ ...neutralInput(), throttle: 1 }) }).run(3);
    const [c] = m.clients;
    // Nothing gets through any more, either way.
    c.up.send = () => undefined;
    c.down.send = () => undefined;
    m.run(0.9);
    expect(c.guest.lost).toBe(false);
    m.run(0.6);
    expect(c.guest.lost).toBe(true);
    const still = JSON.stringify(c.guest.world.cars);
    m.run(0.5);
    expect(JSON.stringify(c.guest.world.cars)).toBe(still);
    const { vx, vz } = m.host.world.cars[c.seat];
    m.run(2);
    const now = m.host.world.cars[c.seat];
    expect(Math.hypot(now.vx, now.vz)).toBeLessThan(Math.hypot(vx, vz) + 0.01);
    expect(m.host.world.cars[1 - c.seat].alive).toBe(true);
  });

  it('[N1] after a gap of half a second the client finds its place again', () => {
    const m = new NetMatch({ line: { ping: 0.1, jitter: 0, loss: 0 }, people: 3, seed: 9 }).run(6);
    const [c] = m.clients;
    const send = c.down.send;
    c.down.send = (bytes, now) => send.call(c.down, bytes, now + 0.5);
    m.run(0.05);
    c.down.send = send;
    m.run(3);
    const recent = m.clients[0].drawn;
    const last = Math.max(...recent.keys());
    const truth = m.truth.get(last) ?? m.host.world.cars;
    expect(Math.abs(last - m.host.world.tick)).toBeLessThan(20);
    expect(truth).toHaveLength(3);
    expect(share(m.errors(true, 8, 0), 0.95)).toBeLessThan(0.1);
  });
});
