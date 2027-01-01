import { describe, expect, it } from 'vitest';
import { neutralInput, type CarState } from '../../src/game/car';
import { give, ignite, slow } from '../../src/game/effects';
import type { SimEvent } from '../../src/game/events';
import type { Mine } from '../../src/game/mines';
import type { Pool } from '../../src/game/pools';
import { SEED, STRONG_SEED, type Projectile } from '../../src/game/projectiles';
import { MOVE, TRAP } from '../../src/game/tuning';
import { createWorld } from '../../src/game/world';
import { inputMail, snapshot, travels, type Snapshot } from '../../src/net/messages';
import { Pipe, read } from '../../src/net/wire';
import { PLAIN_MINE, PLAIN_POOL, PLAIN_SHOT, moon, random, tuning } from './helpers';

/** Send it, and return what arrives. */
function over<T>(message: T, format: (p: Pipe, m: T) => T): { sent: T; got: T; bytes: number } {
  const p = new Pipe();
  const sent = format(p, message);
  const bytes = p.bytes();
  return { sent, got: read(bytes, format), bytes: bytes.length };
}

describe('the bytes of a message', () => {
  it('[N8] whoever sends a number knows what arrives', () => {
    const luck = random(1);
    const numbers = Array.from({ length: 300 }, () => (luck() - 0.5) * 200);
    const format = (p: Pipe, m: { list: number[] }) => ({ list: p.list(m.list ?? [], (v) => p.fix(v, 256) + p.angle(v) + p.f32(v) + p.unit(v / 100) + p.uint(Math.abs(Math.round(v * 1e6)))) });
    const { sent, got } = over({ list: numbers }, format);
    expect(got).toEqual(sent);
  });

  it.each([
    ['u8', 255, 255], ['u8', 300, 255], ['u8', -3, 0], ['i8', -127, -127], ['u16', 65535, 65535], ['u32', 4e9, 4e9],
    ['uint', 0, 0], ['uint', 127, 127], ['uint', 128, 128], ['uint', 4_000_000_000, 4_000_000_000], ['int', 0, 0], ['int', -1, -1], ['int', 100_003, 100_003], ['int', -500_000_002, -500_000_002], ['unit', 1, 1], ['unit', -1, -1], ['unit', 0, 0],
  ] as const)('%s takes %d as %d', (kind, v, expected) => {
    const { sent, got } = over({ v }, (p, m) => ({ v: p[kind](m.v) }) as { v: typeof v });
    expect(got.v).toBe(expected);
    expect(sent.v).toBe(expected);
  });

  it('a place in the arena is right to 2 mm and an angle to a tenth of a milliradian', () => {
    for (let v = -60; v < 60; v += 0.37) {
      const { got } = over({ at: v, yaw: v }, (p, m) => ({ at: p.fix(m.at, 256), yaw: p.angle(m.yaw) }));
      expect(Math.abs(got.at - v)).toBeLessThan(0.002);
      expect(Math.abs(Math.sin(got.yaw - v))).toBeLessThan(1e-4);
      expect(Math.abs(got.yaw)).toBeLessThanOrEqual(Math.PI + 1e-6);
    }
  });

  it('grows with what is written, and says so when bytes are missing or left over', () => {
    const format = (p: Pipe, m: { list: number[] }) => ({ list: p.list(m.list ?? [], (v) => p.f32(v)) });
    const p = new Pipe();
    format(p, { list: Array.from({ length: 5000 }, (_, i) => i) });
    const bytes = p.bytes();
    expect(read(bytes, format).list).toHaveLength(5000);
    expect(() => read(bytes.slice(0, -1), format)).toThrow(RangeError);
    expect(() => read(new Uint8Array([...bytes, 0]), format)).toThrow(RangeError);
    expect(() => read(new Uint8Array(), format)).toThrow(RangeError);
  });
});

describe('what a client sends', () => {
  it('is 11 bytes for each input, and full gas stays full gas', () => {
    const { got, sent, bytes } = over({ tick: 123456, input: { ...neutralInput(2.5, -0.3), throttle: 1, steer: -1, drift: true, defense: true } }, inputMail);
    expect(bytes).toBe(11);
    expect(got).toEqual(sent);
    expect(got).toMatchObject({ tick: 123456, input: { throttle: 1, steer: -1, drift: true, defense: true, attack: false, trap: false, move: false, unstick: false } });
    expect(got.input.aimYaw).toBeCloseTo(2.5, 3);
  });
});

describe('what the server sends', () => {
  /** A match in which a lot is going on at once. */
  function busy(): Snapshot {
    const { cars } = createWorld(moon, tuning, 1, [0, 1, 0, 4], 4);
    const [me, other, third] = cars;
    Object.assign(me, { x: 1.23456, vx: -20.5, yaw: 40, hp: 88.5, made: 712, knockouts: 3, unstickWait: 200, airTime: 4, grounded: false });
    Object.assign(me.slots[TRAP], { wait: 700, press: 5, down: true, boost: 480, kind: 1, strong: 1 });
    Object.assign(other, { x: -58.2, z: 12.75, vz: 19.25, yaw: -1, steer: 0.5, drifting: true, charge: 30, boostTime: 12, slipTime: 9, made: 31, teleports: 300, deaths: 2 });
    Object.assign(other.slots[0], { wait: 55, press: 3, down: true, active: 2, boost: 599, kind: 4, strong: 4 });
    give(other, 'speed', 100, 1.9);
    give(other, 'fly', 100, 14.5);
    other.effects.push({ kind: 'spin', time: 6, amount: 62.83, by: 3 }); // once around in a tenth of a second: more than any share or factor
    slow(me, 0.2, 90, 1);
    ignite(me, 7, 120, 2);
    slow(me, 0.45, 30, -1);
    Object.assign(third, { alive: false, respawnTime: 100, hp: 0 });
    give(third, 'shield', 200, 140.25);
    const at = { x: 1, y: 2, z: 3 };
    const trap: Pool = { ...PLAIN_POOL, id: 0, owner: 2, ...at, x2: 1, y2: 2, z2: 3 };
    const piece: Pool = { ...trap, owner: 1, model: 6, slot: MOVE, strong: true, age: 2, grow: 10 };
    const shot: Projectile = { ...PLAIN_SHOT, ...at };
    const mine: Mine = { ...PLAIN_MINE, owner: 2, ...at };
    return {
      tick: 5000, fresh: true, me: 0, newest: 4999, since: 1, cars,
      held: cars.map(() => ({ ...neutralInput(1.5, 0.2), throttle: 1, attack: true, defense: true, unstick: true })),
      shots: [
        { ...shot, id: 201, owner: 1, dx: 0.6, dz: 0.8, flown: 4, left: 41 },
        { ...shot, id: 301, model: 4, dy: -0.6, dz: -0.8, speed: 70, flown: 1.25, left: 48.75, thickness: 0.45, damage: 14 },
        { ...shot, id: 401, owner: 1, model: 1, dx: -1, dz: 0, speed: 60, left: 28, thickness: 0.5, damage: 1.5, push: 1.6 },
        { ...shot, id: 501, owner: 1, model: 1, thing: 1, speed: 45, flown: 9, left: 36, thickness: 1.6, damage: 12 },
        { ...shot, id: 601, owner: 2, model: 5, thing: SEED, speed: 60, left: 39, thickness: 0.4 },
        { ...shot, id: 701, owner: 3, model: 5, thing: STRONG_SEED, speed: 60, left: 12, thickness: 0.4 },
      ],
      mines: [
        { ...mine, id: 302, flying: true, vx: 20, vy: 3, vz: -20, arm: 42 }, { ...mine, id: 303, root: 0 }, { ...mine, id: 304, size: 2, reach: 3.9, root: 126 },
      ],
      pools: [
        { ...trap, id: 402, model: 9, age: 9 }, { ...trap, id: 502, owner: 3, model: 3, strong: true, rest: 41 },
        { ...piece, id: -499_701 }, { ...piece, id: -498_501, x2: 5, y2: 2.5, z2: -7, age: 14, grow: 0 },
      ],
      items: [{ id: 7, kind: 4, ...at, fall: 180, life: 1200 }],
      pairs: [{ a: 1, b: 3, wait: 55 }], crystals: [{ id: 2, hp: 0 }, { id: 11, hp: 61.25 }],
      gone: [101, 100_003, -480_001], goneItems: [6],
      events: [
        { type: 'shot', car: 1, barrel: 0, shot: 201, together: 1 }, { type: 'hurt', car: 0, by: -1, how: 'cone', amount: 2.1, ...at },
        { type: 'smash', shot: 101, thing: 3, by: 1, car: -1, ...at }, { type: 'skill', car: 1, slot: 3, on: true }, { type: 'mineBurst', mine: 302, owner: 2, caught: 2, size: 2, ...at },
      ],
      match: { round: 2, start: 4000, end: 0, drops: false, scores: cars.map((_, i) => ({ points: 3 * i, gained: i, wins: i % 2, place: i - 1 })) },
    };
  }

  it('[N8] arrives the way the server thinks it does', () => {
    const { sent, got } = over(busy(), (p, m) => snapshot(p, m, null));
    expect(got).toEqual(sent);
    expect(got.cars).toHaveLength(4);
    expect(Object.keys(got.cars[0]).sort()).toEqual(Object.keys(busy().cars[0]).sort());
  });

  it('[N8] the own car arrives as exactly as numbers of 32 bits can say it, the others to 2 mm', () => {
    const s = busy();
    const { got } = over(s, (p, m) => snapshot(p, m, null));
    for (const key of ['x', 'z', 'vx', 'yaw', 'grip'] as const) expect(got.cars[0][key]).toBe(Math.fround(s.cars[0][key]));
    expect(got.cars[0].slots).toEqual(s.cars[0].slots);
    expect(got.cars[0]).toMatchObject({ made: 712, knockouts: 3, unstickWait: 200, airTime: 4, hp: 88.5 });
    expect(got.cars[1]).toMatchObject({ x: -58.19921875, z: 12.75, vz: 19.25, drifting: true, charge: 30, boostTime: 12, slipTime: 9, teleports: 300, deaths: 2 });
    expect(got.cars[1].effects.map(({ kind, by }) => [kind, by])).toEqual([['speed', undefined], ['fly', undefined], ['spin', 3]]);
    for (const [i, e] of s.cars[1].effects.entries()) expect(got.cars[1].effects[i].amount).toBeCloseTo(e.amount, 2);
    expect(got.cars[1].slots[0]).toMatchObject({ active: 2, boost: 599, kind: 4, strong: 4 });
    expect(got.cars[2].alive).toBe(false);
  });

  it('[N8] shots, traps and what lies on the ground arrive as they are, to 2 mm and a tenth of a milliradian', () => {
    const s = busy();
    const { got } = over(s, (p, m) => snapshot(p, m, null));
    const close = (list: object[]) => list.map((o) => Object.fromEntries(Object.entries(o).map(([key, v]) => [key, typeof v === 'number' ? Math.round(v * 100) / 100 + 0 : v]))); // + 0: there is no -0 here
    // Only the server takes health away. As long as a trail grows, its far end is wherever its car is.
    expect(close(got.shots)).toEqual(close(s.shots.map((o) => ({ ...o, damage: 1 }))));
    expect(close(got.mines)).toEqual(close(s.mines.map((o) => ({ ...o, damage: 1 }))));
    expect(s.pools.map((o) => o.grow)).toEqual([0, 0, 10, 0]);
    expect(close(got.pools)).toEqual(close(s.pools));
    expect(got.cars[2].effects).toEqual(s.cars[2].effects); // more than any share or factor: this one is counted in damage
    expect(got.items).toEqual(s.items);
    expect(got.gone).toEqual(s.gone);
    expect(got.pairs).toEqual(s.pairs);
    for (const { dx, dy, dz } of got.shots) expect(Math.hypot(dx, dy, dz)).toBeCloseTo(1, 12);
    expect(got.cars[0].effects).toEqual(s.cars[0].effects);
    expect(got.cars[0].effects.map((e) => e.by)).toEqual([1, 2, -1]);
  });

  it('[N6] nobody is told what only the driver may know: when the skills of others are ready, and which buttons they press', () => {
    const { got } = over(busy(), (p, m) => snapshot(p, m, null));
    for (const c of got.cars.slice(1)) {
      expect(c).toMatchObject({ made: 0, boostWait: 0, unstickTime: 0, unstickWait: 0, respawnTime: 0 });
      for (const slot of c.slots) expect(slot).toMatchObject({ wait: 0, press: 0, down: slot.active > 0 }); // water that comes out says that the button is down
    }
    for (const { attack, trap, defense, move, unstick } of got.held) expect([attack, trap, defense, move, unstick]).toEqual([false, false, false, false, false]);
    expect(got.held[1].throttle).toBe(1);
    expect(got.cars[1].aimYaw).toBeCloseTo(1.5, 3); // the way its guns point
  });

  it('what seldom changes is left out when it has not changed', () => {
    const first = over(busy(), (p, m) => snapshot(p, m, null));
    const next: Snapshot = { ...busy(), tick: 5003, fresh: false };
    const second = over(next, (p, m) => snapshot(p, m, first.got));
    expect(second.bytes).toBeLessThan(first.bytes);
    expect(second.got).toEqual({ ...first.got, tick: 5003, fresh: false });
    next.cars[1].teleports++;
    next.cars[3].model = 2;
    const third = over(next, (p, m) => snapshot(p, m, second.got)).got;
    expect(third.cars.map((c) => [c.model, c.teleports])).toEqual([[0, 0], [1, 301], [0, 0], [2, 0]]);
  });

  it('[N10] what is left of the crystals is told once, and again when it changes', () => {
    const first = over(busy(), (p, m) => snapshot(p, m, null)).got;
    const size = (crystals: Snapshot['crystals'], old: Snapshot | null, fresh = false) => over({ ...busy(), fresh, crystals }, (p, m) => snapshot(p, m, old));
    const same = size(first.crystals, first);
    expect(same.got.crystals).toEqual([{ id: 2, hp: 0 }, { id: 11, hp: 61.25 }]);
    const hurt = size([{ id: 2, hp: 0 }, { id: 11, hp: 40 }], first);
    expect(hurt.got.crystals).toEqual([{ id: 2, hp: 0 }, { id: 11, hp: 40 }]);
    expect(hurt.bytes - same.bytes).toBeLessThan(10);
    expect(size([], first).got.crystals).toEqual([]); // all of them have grown back
    expect(size([], null, true).got.crystals).toEqual([]);
  });

  it('every kind of event either travels as it is, or is left for each client to find out', () => {
    const at = { x: 1, y: 2, z: 3 };
    const way = { dx: 0, dy: 0.6, dz: 0.8 };
    // One of each kind: a new kind of event does not compile until it is in here.
    const all: { [T in SimEvent['type']]: Omit<Extract<SimEvent, { type: T }>, 'type'> } = {
      bump: { a: 0, b: 1, speed: 12, ...at }, wall: { car: 1, speed: 5, nx: 1, nz: 0 }, land: { car: 1, speed: 6 }, boost: { car: 1 }, unstick: { car: 1 },
      shot: { car: 1, barrel: 1, shot: 101, together: 5 }, spark: { shot: 101, model: 2, ...at, ...way }, hit: { shot: 101, car: 2, by: 1, model: 0, ...at, ...way },
      spent: { shot: 101, model: 0, ...at, ...way }, hurt: { car: 1, by: 2, how: 'thing', amount: 12.5, ...at }, blocked: { car: 1, by: -1, ...at },
      mirrored: { car: 1, by: 2, shot: 202, ...at }, glanced: { car: 1, by: 2, shot: 202, ...at }, stopped: { car: 1, by: 2, shot: 202, model: 7, ...at, ...way },
      smash: { shot: 101, thing: 4, by: 1, car: 2, ...at },
      landed: { kind: 1, ...at }, taken: { car: 1, kind: 3, ...at }, boom: { item: 12, kind: 5, car: -1, ...at }, snared: { item: 13, kind: 8, car: 2, held: true, ...at },
      struck: { kind: 10, car: 1, by: 2, safe: true, ...at }, skill: { car: 1, slot: 2, on: false }, mineThrown: { car: 1, mine: 303 },
      mineSet: { owner: 1, mine: 303, ...at }, mineBurst: { mine: 303, owner: 1, caught: 1, size: 2, ...at }, sown: { car: 1, shot: 504 },
      laid: { car: 1, pool: 404, shot: 504, model: 6, strong: true, ...at },
      caught: { car: 1, by: 2, pool: 404, ...at }, stab: { pool: 404, owner: 1, ...at }, blast: { car: 1, model: 6, slot: 'defense', reach: 7, pool: 70404, ...at },
      slam: { car: 1, by: 2, ...at }, tossed: { car: 1, by: 2, ...at }, held: { car: 2, by: 1, ...at }, absorbed: { car: 1, by: 2, left: 140.25, ...at }, knockout: { car: 1, by: -1, ...at }, respawn: { car: 9 },
      bounced: { shot: 101, left: 2, ...at }, beam: { car: 1, shot: 505, hit: -1, ...at }, called: { car: 1, item: 1000605, ...at }, revived: { car: 1, by: -1, ...at },
      swapped: { car: 1, by: 2, ...at }, shattered: { crystal: 12, by: -1, ...at },
    };
    const harms = ['shot', 'mine', 'blast', 'ram', 'burn', 'cone', 'stab', 'grind', 'fall', 'bomb', 'thunder', 'rocket', 'disc', 'laser', 'flame', 'orbit'] as const;
    const events = [...Object.entries(all).map(([type, e]) => ({ type, ...e }) as SimEvent), ...harms.map((how): SimEvent => ({ type: 'hurt', ...all.hurt, how }))];
    expect(events.filter((e) => !travels(e)).map((e) => e.type)).toEqual(['wall', 'land', 'boost', 'landed', 'bounced']);
    const travelling = events.filter(travels);
    const { got } = over({ ...busy(), events: travelling }, (p, m) => snapshot(p, m, null));
    const close = (e: SimEvent) => Object.entries(e).map(([key, v]) => [key, typeof v === 'number' ? +v.toFixed(3) : v]);
    expect(got.events.map(close).map((list) => list.sort())).toEqual(travelling.map(close).map((list) => list.sort()));
    expect(() => over({ ...busy(), events: [events[1]] }, (p, m) => snapshot(p, m, null))).toThrow(RangeError);
  });

  it('a car takes 22 bytes when nothing special happens to it', () => {
    const quiet = (n: number): Snapshot => {
      const { cars } = createWorld(moon, tuning, 1, Array(n).fill(0) as number[], n);
      return { ...busy(), fresh: false, cars: cars.map((c: CarState) => ({ ...c })), held: cars.map(() => neutralInput()), shots: [], mines: [], pools: [], items: [], pairs: [], gone: [], goneItems: [], events: [] };
    };
    const size = (n: number) => {
      const old = over({ ...quiet(n), fresh: true }, (p, m) => snapshot(p, m, null)).got;
      return over(quiet(n), (p, m) => snapshot(p, m, old)).bytes;
    };
    expect(size(10) - size(9)).toBe(22);
  });
});
