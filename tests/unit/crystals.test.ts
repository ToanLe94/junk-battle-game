import { describe, expect, it } from 'vitest';
import { buildArena, castRay, firmAt, groundAt, overlap, slickAt, solidAt, type Arena, type ArenaData } from '../../src/game/arena';
import { groundSpeed, neutralInput } from '../../src/game/car';
import { standing, wholeCrystals } from '../../src/game/crystals';
import type { SimEvent } from '../../src/game/events';
import { DT } from '../../src/game/math';
import { takeGear } from '../../src/game/gear';
import { referee } from '../../src/game/rounds';
import { FLAME, LASER } from '../../src/game/tuning';
import { createWorld, stepWorld } from '../../src/game/world';
import { Host } from '../../src/net/host';
import { buildNet } from '../../src/net/rules';
import { snapshot, type Snapshot } from '../../src/net/messages';
import { read } from '../../src/net/wire';
import { ALL_CARS, ONE_PER_CLASS, Stage, aimTo, atTopSpeed, count, drive, ice, jupiter, lay, mix, moon, newCar, pour, random, spec, step, timeUntil, track, tuning } from './helpers';
import { NetMatch, PERFECT } from './netplay';
import { FRIDGE, TOILET } from './nine';
import { Radio, names } from './radio';
import { Show, near } from './show';

// The ice of Vệ tinh Băng: patches on which cars slide, and crystals that break. [R21] and [R22]: design/systems/arenas.md, section 7.

const knob = (value: number) => ({ value, min: 0, max: 1000, step: 1 });
/** Flat ground with one patch of slick ice, 20 m wide and 200 m long, around x = 100, and a crystal of two boxes with a crate beside it, 20 m ahead. */
const glacier = buildArena('glacier', {
  name: 'glacier', gravity: knob(20), radius: 300, spawn: { count: 1, radius: 0 }, bowls: [],
  slick: [{ x: 100, z: 0, yaw: 0, width: 10, length: 100 }],
  shapes: {
    gem: [{ kind: 'box', x: -1, z: 0, yaw: 0, width: 2, length: 3, height: 5 }, { kind: 'box', x: 1, z: 0, yaw: 20, width: 2, length: 2.4, height: 3 }],
    crate: [{ kind: 'box', x: 0, z: 0, yaw: 0, width: 1.6, length: 1.6, height: 1.6 }],
  },
  things: [{ shape: 'gem', look: 'gem', x: 0, z: 20, yaw: 0 }, { shape: 'crate', look: 'crate', x: 4, z: 20, yaw: 0 }, { shape: 'gem', look: 'gem', x: 0, z: -40, yaw: 90 }],
  crystals: { back: knob(5), ram: knob(6), keep: knob(0.8), health: { gem: 50 } },
} as unknown as ArenaData);
const SLICK = 100;
const { stepUpHeight, bodyHeight } = tuning.handling;
const broken = (events: SimEvent[]) => events.filter((e) => e.type === 'shattered');
const place = (s: Stage, x: number, z: number, more = {}) => Object.assign(s.car(0), { x, z, vx: 0, vz: 0, ...more });
/** Take the crystal straight ahead away, as if something had broken it. */
const smash = (s: Stage, i = 0, back = glacier.crystals.back) => Object.assign(s.world.crystals[i], { hp: 0, back });

describe('slick ice', () => {
  it('[R21] lies where the arena says, on the bare ground only', () => {
    expect([slickAt(glacier, 100, 0, 0), slickAt(glacier, 109, 0, 0), slickAt(glacier, 111, 0, 0), slickAt(glacier, 100, 99, 0), slickAt(glacier, 100, 101, 0), slickAt(glacier, 0, 0, 0)])
      .toEqual([true, true, false, true, false, false]);
    expect(slickAt(glacier, 100, 0, 1)).toBe(false); // in the air, or on top of something
    for (const arena of [track, moon, jupiter, mix]) expect([arena.slick, arena.crystals.all]).toEqual([[], []]);
  });

  it('[R21] every patch of Vệ tinh Băng lies on open ground where cars drive, not in a pit and not under a rock', () => {
    expect(ice.slick.length).toBeGreaterThan(6);
    for (const o of ice.slick) {
      expect(slickAt(ice, o.x, o.z, groundAt(ice, o.x, o.z, 0, stepUpHeight).y), `${o.x}, ${o.z}`).toBe(true);
      expect(overlap(ice, o.x, o.z, 0, 1.2, stepUpHeight, bodyHeight), `${o.x}, ${o.z}`).toBeLessThanOrEqual(0);
      expect(firmAt(ice, o.x, o.z, 0, 1.5), `${o.x}, ${o.z}`).toBe(true);
    }
    for (const { x, z } of ice.spawns) expect(slickAt(ice, x, z, 0)).toBe(false); // nobody begins by sliding
  });

  it.each(ONE_PER_CLASS)('[R21] car %i needs two to four times as far to stop, and is as fast as ever', (model) => {
    const stop = (x: number) => {
      const c = Object.assign(atTopSpeed(model), { x, z: -60 });
      const from = c.z;
      while (groundSpeed(c) > 0.5) step(c, { throttle: -1 }, glacier);
      return c.z - from;
    };
    const share = stop(SLICK) / stop(0);
    expect(share).toBeGreaterThan(2);
    expect(share).toBeLessThan(4);
    const c = drive(Object.assign(newCar(model), { x: SLICK, z: -90 }), { throttle: 1 }, 6, glacier);
    expect(groundSpeed(c)).toBeGreaterThan(0.98 * spec(c).topSpeed);
  });

  it.each(ONE_PER_CLASS)('[R21] car %i gets going on it from standing still, and slides on when it turns', (model) => {
    const c = Object.assign(newCar(model), { x: SLICK, z: 0 });
    expect(timeUntil(() => groundSpeed(c) > 5, () => step(c, { throttle: 1 }, glacier))).toBeLessThan(1.2);
    /** How far it has come to the side half a second after the wheel was turned all the way. */
    const aside = (x: number) => {
      const o = Object.assign(atTopSpeed(model), { x, z: -60 });
      drive(o, { throttle: 1, steer: 1 }, 0.5, glacier);
      return o.x - x;
    };
    expect(aside(SLICK)).toBeLessThan(0.6 * aside(0));
    expect(aside(SLICK)).toBeGreaterThan(0.15 * aside(0)); // it still answers
  });

  it('[R21] half a second after it is over the car holds the road again', () => {
    const c = Object.assign(atTopSpeed(TOILET), { x: 107, z: -60, yaw: Math.PI / 2 }); // sideways, right before the edge
    drive(c, {}, 0.3, glacier);
    c.x = 130;
    drive(c, {}, 0.7, glacier);
    expect(Math.abs(c.vx * Math.cos(c.yaw) - c.vz * Math.sin(c.yaw))).toBeLessThan(0.5);
    expect(c.grip).toBeCloseTo(spec(c).classGrip, 1);
  });

  it('[R21] bots brake earlier before an edge with ice in front of it', () => {
    // A pit right behind a patch of ice: of 200 drives at random nobody who can still stop falls in more often than without the ice.
    const falls = (arena: Arena) => {
      const w = createWorld(arena, tuning, 4, ALL_CARS, 0, 'roam');
      let [n, before] = [0, w.cars.map(() => false)];
      for (let i = 0; i < 60 * 120; i++) {
        stepWorld(w, [], arena, tuning);
        const down = w.cars.map((c) => c.alive && c.y < -1.2);
        n += down.filter((d, k) => d && !before[k]).length;
        before = down;
      }
      return n;
    };
    expect(falls(ice)).toBeLessThanOrEqual(falls({ ...ice, slick: [] }) + 12);
  });
});

describe('crystals', () => {
  it('[R22] the arena without some of them is the same arena with nothing in their place', () => {
    const r = random(5);
    const state = wholeCrystals(ice);
    expect(standing(ice, state)).toBe(ice);
    for (const i of [0, 3, 12]) state[i].hp = 0;
    const now = standing(ice, state);
    expect(standing(ice, state.map((c) => ({ ...c })))).toBe(now); // the same one again
    const gone = new Set([0, 3, 12].map((i) => ice.crystals.all[i].thing));
    expect(now.solids).toEqual(ice.solids.filter((s) => !gone.has(s.thing)));
    for (let i = 0; i < 5000; i++) {
      const [x, z] = [(2 * r() - 1) * 60, (2 * r() - 1) * 60];
      const y = 3 * r();
      const solid = solidAt(ice, x, y, z);
      const then = solidAt(now, x, y, z);
      expect(then && gone.has(then.thing)).toBeFalsy();
      if (!solid || !gone.has(solid.thing)) expect(then).toBe(solid);
    }
    for (const i of [0, 3]) {
      const { x, z } = ice.crystals.all[i];
      const near = { x: x + 7, z: z + 1 };
      const way = (arena: Arena) => castRay(arena, near.x, 1.2, near.z, -7 / Math.hypot(7, 1), 0, -1 / Math.hypot(7, 1), 7);
      expect(way(ice), `${i}`).toBeLessThan(7);
      expect(way(now), `${i}`).toBe(Infinity);
    }
  });

  it('[R22] thirteen stand on Vệ tinh Băng, the big ones take more, and a car that comes down where one was is not in anything', () => {
    const { all } = ice.crystals;
    expect(all).toHaveLength(13);
    for (const { hp, radius } of all) {
      expect(hp).toBeGreaterThanOrEqual(30);
      expect(hp).toBeLessThanOrEqual(130);
      expect(radius).toBeGreaterThan(0.8);
    }
    const none = standing(ice, all.map(() => ({ hp: 0, back: 1 })));
    const crate = ice.solids.find((s) => s.thing === ice.things - 1)!; // it stands between the two halves of one, and stays
    for (const { x, z } of all) {
      if (Math.hypot(x - crate.x, z - crate.z) > 2) expect(overlap(none, x, z, groundAt(none, x, z, 0, stepUpHeight).y, 0.9, stepUpHeight, bodyHeight)).toBeLessThanOrEqual(0);
    }
  });

  it('[R22] shots break one, everybody is told once, and the next shots fly on', () => {
    const s = new Stage([[TOILET, 0, 0], [FRIDGE, 0, 30]], glacier);
    aimTo(s, 0, -0.5, 1.2, 18);
    const took = s.until(() => s.world.crystals[0].hp <= 0, { attack: true });
    expect(took * DT).toBeGreaterThan(1);
    expect(took * DT).toBeLessThan(8);
    expect(broken(s.events)).toEqual([expect.objectContaining({ crystal: 0, by: 0, x: 0, y: 0, z: 20 })]);
    expect(s.car(1).hp).toBe(spec(s.car(1)).hp); // until then it was safe behind it
    s.until(() => s.car(1).hp < spec(s.car(1)).hp, { attack: true });
    expect(s.world.crystals[2 - 1].hp).toBe(50); // the other one is as it was
    expect(solidAt(standing(glacier, s.world.crystals), 4, 1, 20)).not.toBeNull(); // and so is the crate beside it
  });

  it('[R22] a car that runs into one hard goes through it, slower; slowly, or into a crate, it does not', () => {
    for (const model of ONE_PER_CLASS) {
      const s = new Stage([[model, 0, 0]], glacier);
      Object.assign(s.world.crystals[0], { hp: 20 });
      place(s, -1, 0, { vz: spec(s.car(0)).topSpeed });
      const fast = spec(s.car(0)).topSpeed;
      s.until(() => broken(s.events).length > 0, { throttle: 1 });
      expect(groundSpeed(s.car(0)), `${model}`).toBeGreaterThan(0.7 * fast);
      expect(groundSpeed(s.car(0)), `${model}`).toBeLessThan(0.9 * fast);
      s.run(60, { throttle: 1 });
      expect(s.car(0).z, `${model}`).toBeGreaterThan(24);
      expect(s.car(0).hp).toBe(spec(s.car(0)).hp);
    }
    const s = new Stage([[TOILET, 0, 0]], glacier);
    place(s, 0, 15, { vz: 7 });
    s.run(120);
    expect([broken(s.events).length, s.world.crystals[0].hp]).toEqual([0, 50]);
    expect(s.car(0).z).toBeLessThan(19);
    place(s, 4, 0, { vz: 15 });
    s.run(120, { throttle: 1 });
    expect(s.car(0).z).toBeLessThan(19.5);
  });

  it('[R22] what goes off beside one, a laser and a breath do it harm too; a mine nobody steps on does not', () => {
    const s = new Stage([[FRIDGE, 0, 12]], glacier);
    aimTo(s, 0, 0, 1, 20);
    s.run(60, { attack: true });
    expect(s.world.crystals[0].hp).toBeLessThan(50);
    for (const kind of [LASER, FLAME]) {
      const t = new Stage([[TOILET, 0, 12]], glacier);
      takeGear(t.car(0), kind, tuning);
      aimTo(t, 0, -0.5, 1, 18);
      t.run(90, { attack: true });
      expect(t.world.crystals[0].hp, `${kind}`).toBeLessThan(50);
    }
    const m = new Stage([[TOILET, 60, 60]], glacier);
    lay(m, { z: 17.5 });
    m.run(120);
    expect(m.world.crystals[0].hp).toBe(50);
  });

  it('[R22] what lay on top of it comes down, and a puddle up there is gone', () => {
    const s = new Stage([[TOILET, 60, 60], [TOILET, 0, 0]], glacier);
    const up = lay(s, { id: 3, x: -1, z: 20, y: 5, arm: 1e6 });
    const beside = lay(s, { id: 4, x: 8, z: 20, arm: 1e6 });
    pour(s, TOILET, 1, 20, { id: 5, y: 3, y2: 3 });
    Object.assign(s.world.crystals[0], { hp: 0.5 });
    aimTo(s, 1, -0.5, 1.2, 18);
    s.until(() => broken(s.events).length > 0, undefined, { attack: true });
    expect(s.world.pools.filter((p) => p.id === 5)).toEqual([]);
    s.run(90);
    const find = (id: number) => s.world.mines.find((m) => m.id === id)!;
    expect(find(up.id).y).toBeCloseTo(0, 1);
    expect(find(beside.id)).toMatchObject({ x: 8, y: 0 });
  });

  it('[R22] it grows back when its time is over, but not under a car, and every round begins with all of them', () => {
    const s = new Stage([[TOILET, 60, 60]], glacier);
    smash(s);
    expect(s.until(() => s.world.crystals[0].hp > 0)).toBe(5 * 60);
    expect(s.world.crystals[0]).toEqual({ hp: 50, back: 0 });
    smash(s);
    place(s, 0, 21);
    s.run(8 * 60);
    expect(s.world.crystals[0].hp).toBe(0);
    place(s, 0, 30);
    s.run(1);
    expect(s.world.crystals[0].hp).toBe(50);

    const w = createWorld(ice, tuning, 1, [0, 1], 2, 'still', true, true);
    w.crystals.forEach((c) => Object.assign(c, { hp: 0, back: 900 }));
    referee(w, [], () => true, (i) => i, ice, tuning);
    expect(w.match!.round).toBe(1);
    expect(w.crystals).toEqual(wholeCrystals(ice));
  });

  it('[R22] bots break some in a fight, and no car is ever shut in by one that grows back', () => {
    const arena = { ...ice, crystals: { ...ice.crystals, back: 300 } };
    const w = createWorld(arena, tuning, 9, ALL_CARS, 0, 'fight');
    let [shattered, grown, inside] = [0, 0, 0];
    for (let i = 0; i < 60 * 120; i++) {
      const before = w.crystals.map((c) => c.hp);
      shattered += count(stepWorld(w, [], arena, tuning), 'shattered');
      w.crystals.forEach((c, k) => {
        if (before[k] > 0 || c.hp <= 0) return;
        grown++;
        const now = standing(arena, w.crystals);
        for (const o of w.cars) if (o.alive && overlap(now, o.x, o.z, o.y, spec(o).radius, stepUpHeight, bodyHeight) > 0.1 && Math.hypot(o.x - arena.crystals.all[k].x, o.z - arena.crystals.all[k].z) < 6) inside++;
      });
    }
    expect(shattered).toBeGreaterThan(3);
    expect(grown).toBeGreaterThan(1);
    expect(inside).toBe(0);
  });
});

describe('what there is to see and to hear of it', () => {
  /** One shot that breaks it. */
  const last = { crystal: 0, hp: 0.5 };

  it('[R22] splinters fly off a crystal that is hit, and it comes down as many more, as high as it was', () => {
    const show = new Show([[TOILET, 0, 0]], glacier);
    aimTo(show.stage, 0, -0.5, 1.2, 18);
    ticks(show, 'spark');
    const few = show.all('spike');
    expect(few.length).toBeGreaterThan(0);
    expect(few.length).toBeLessThan(5);
    show.world.crystals[last.crystal].hp = last.hp;
    ticks(show, 'shattered');
    const many = show.all('spike');
    expect(many.length).toBeGreaterThan(25);
    expect(many.every((d) => near(d, { x: 0, z: 20 }, 8))).toBe(true);
    expect(Math.max(...many.map((d) => d.y))).toBeGreaterThan(3);
    show.run(150);
    expect(show.all('spike')).toEqual([]);
  });

  it('[R22] shots on the crate beside it throw no splinters', () => {
    const show = new Show([[TOILET, 0, 0]], glacier);
    aimTo(show.stage, 0, 4, 0.8, 18);
    ticks(show, 'spark');
    expect(show.all('spike')).toEqual([]);
  });

  it('[R21] a car that slides sideways on the ice throws up snow, and one that rolls over it does not', () => {
    const puffs = (vx: number, vz: number, x = SLICK) => {
      const show = new Show([[TOILET, x, 0]], glacier);
      Object.assign(show.car(0), { vx, vz });
      show.run(8);
      return show.all('drop').length + show.all('ball').length;
    };
    expect(puffs(8, 8)).toBeGreaterThan(4);
    expect(puffs(0, 11)).toBe(0);
    expect(puffs(8, 8, 0)).toBe(0); // on the road the tyres hold
  });

  it('[R22] it breaks with a crash and a hiss, once', () => {
    const radio = new Radio([[TOILET, 0, 0]], 0, glacier);
    aimTo(radio.stage, 0, -0.5, 1.2, 18);
    radio.stage.world.crystals[last.crystal].hp = last.hp;
    const heard = names(radio.run(60, { attack: true })).filter((name) => name.startsWith('crystal'));
    expect(heard).toEqual(['crystalBreak', 'crystalDust']);
  });
});

/** Car 0 fires until this happens. */
const ticks = (show: Show, type: SimEvent['type']) => {
  for (let i = 0; i < 120; i++) if (show.run(1, { attack: true }).some((e) => e.type === type)) return;
  throw new Error(`no ${type}`);
};

describe('crystals on the network', () => {
  const same = (m: NetMatch) => m.clients.every(({ guest }) => guest.world.crystals.every((c, i) => (c.hp > 0) === (m.host.world.crystals[i].hp > 0)));

  it('[N10] everybody sees the same ones standing, hears each break once, and nobody is thrown back by one that is gone', () => {
    const m = new NetMatch({ arena: ice, people: 3, cars: 8, seed: 6 });
    let [apart, seen] = [0, 0];
    for (let i = 0; i < 60 * 40; i++) {
      if (i % 600 === 300) m.host.world.crystals[(i / 300) % 13].hp = 1;
      m.run(DT);
      if (m.clients.some(({ guest }) => !guest.ready || !guest.world)) continue;
      seen++;
      if (!same(m)) apart++;
    }
    const truth = m.events.filter(({ e }) => e.type === 'shattered');
    expect(truth.length).toBeGreaterThan(1);
    expect(apart / seen).toBeLessThan(0.05); // only while the news is on its way
    for (const { shown } of m.clients) {
      const told = shown.filter(({ e }) => e.type === 'shattered');
      expect(told.length).toBeGreaterThanOrEqual(truth.length - 1);
      expect(told.length).toBeLessThanOrEqual(truth.length);
    }
  });

  it('[N10] who rams one sees it break at once and drives on', () => {
    const drive = (seat: number) => ({ ...neutralInput(), throttle: seat === 0 ? 1 : 0 });
    const m = new NetMatch({ arena: glacier, people: 2, cars: 2, models: [TOILET, TOILET], drive, line: { ...PERFECT, ping: 0.15 }, drops: false });
    m.run(0.5);
    Object.assign(m.host.world.cars[0], { x: -1, z: -10, yaw: 0, vx: 0, vz: 0 });
    Object.assign(m.host.world.cars[1], { x: 60, z: 60 });
    m.host.world.crystals[0].hp = 15;
    const [me] = m.clients;
    let mine = 0;
    for (let i = 1; i < 240; i++) {
      m.run(DT);
      if (!mine && me.shown.some(({ e }) => e.type === 'shattered')) mine = m.host.world.tick;
    }
    const server = m.events.find(({ e }) => e.type === 'shattered')!;
    expect(mine).toBeGreaterThan(0);
    expect(mine).toBeLessThanOrEqual(server.tick); // it did not wait for the server
    expect(me.shown.filter(({ e }) => e.type === 'shattered')).toHaveLength(1);
    expect(me.guest.world.cars[0].z).toBeGreaterThan(24);
  });

  it('[N10] somebody who comes in later finds them as they are', () => {
    const host = new Host(ice, tuning, buildNet(), 1, [0, 1], 2, 'still', false, false);
    host.world.crystals[4].hp = 0;
    host.world.crystals[7].hp = 12.34;
    for (const first of [host.join(0), host.join(1)]) {
      const s = read(host.snapshot(first), (p, empty: Snapshot) => snapshot(p, empty, null));
      expect(s.crystals).toEqual([{ id: 4, hp: 0 }, { id: 7, hp: expect.closeTo(12.34, 2) }]);
    }
  });
});
