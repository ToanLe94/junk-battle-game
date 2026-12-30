import { describe, expect, it } from 'vitest';
import type { ArenaData } from '../../src/game/arena';
import type { BotMode } from '../../src/game/bots';
import { neutralInput, type CarInput } from '../../src/game/car';
import { hurt } from '../../src/game/damage';
import { control, give, has } from '../../src/game/effects';
import type { SimEvent } from '../../src/game/events';
import { wrapAngle } from '../../src/game/math';
import { ATTACK, DEFENSE, FAN, MOVE, TRAP } from '../../src/game/tuning';
import { createWorld, stepWorld, type World } from '../../src/game/world';
import { ALL_CARS, early, flat, openField, ticksUntil, timeUntil, track, tuning } from './helpers';

// [S9] and [S27]: design/systems/skills.md, section 9.

const TOILET = 0;
const WASHER = 5;

/** One person against one bot. `drive` is the person. */
function match(mode: BotMode, botModel: number, seconds: number, seed: number, drive: (tick: number, world: World) => Partial<CarInput>, rules = tuning) {
  const world = createWorld(track, rules, seed, [TOILET, botModel], 1, mode, false);
  const events: SimEvent[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    events.push(...stepWorld(world, [{ ...neutralInput(world.cars[0].aimYaw), ...drive(i, world) }], track, rules));
  }
  return { world, events };
}
const weave = (i: number) => ({ throttle: 1, steer: Math.sin(i / 25) });

describe('bots', () => {
  it('[S9] one that fights is a fair opponent: it hits a moving player, but not all the time', () => {
    let damage = 0;
    let shots = 0;
    let hits = 0;
    for (const seed of [1, 2, 3, 4]) {
      const { events } = match('fight', TOILET, 60, seed, weave);
      for (const e of events) {
        if (e.type === 'shot') shots++;
        if (e.type !== 'hurt' || e.car !== 0) continue;
        damage += e.amount;
        if (e.how === 'shot') hits++;
      }
      // It never closes its lid or runs away without a reason.
      expect(events.some((e) => e.type === 'skill')).toBe(false);
    }
    // With a perfect aim it would land about 90% of them.
    expect(hits / shots).toBeGreaterThan(0.5);
    expect(hits / shots).toBeLessThan(0.8);
    expect(damage / 240).toBeGreaterThan(1.5);
    expect(damage / 240).toBeLessThan(4);
  });

  it('[S9] one without skills rams', () => {
    const { events } = match('fight', WASHER, 60, 1, weave, early);
    const hits = events.filter((e) => e.type === 'hurt' && e.car === 0);
    expect(hits.length).toBeGreaterThan(3);
    expect(hits.every((e) => e.type === 'hurt' && e.how === 'ram')).toBe(true);
  });

  it.each(tuning.cars.map((c) => c.id).filter((id) => id !== 'toilet'))('[S27] one with the kit of %s hurts a moving player and uses all four skills', (id) => {
    const m = tuning.cars.findIndex((c) => c.id === id);
    const used = [0, 0, 0, 0];
    let damage = 0;
    for (const seed of [1, 2, 3, 4]) {
      const busy = [false, false, false, false];
      const { events } = match('fight', m, 60, seed, (i, w) => {
        w.cars[0].hp = 100; // it goes on for the whole minute
        // The player shoots back now and then, or the bot would never need its shield.
        const [me, bot] = w.cars;
        bot.slots.forEach((slot, k) => {
          const now = slot.active > 0 || slot.wait > 0;
          if (now && !busy[k]) used[k]++;
          busy[k] = now;
        });
        if (i % 90 === 0) hurt(bot, 12, 0, 'shot', bot, tuning, []);
        if (bot.hp < 20) bot.hp = tuning.cars[m].hp;
        return { ...weave(i), aimYaw: Math.atan2(bot.x - me.x, bot.z - me.z) };
      });
      for (const e of events) if (e.type === 'hurt' && e.car === 0) damage += e.amount;
    }
    for (const n of used) expect(n).toBeGreaterThan(3);
    expect(damage / 240).toBeGreaterThan(1);
    expect(damage / 240).toBeLessThan(8);
  });

  /** A bot that cannot get away, and an enemy that stands still in front of it. Returns what happens within six seconds. */
  function facing(model: number, distance: number, prepare: (world: World) => void = () => {}) {
    const world = createWorld(flat, tuning, 1, [TOILET, model], 1, 'fight', false);
    const [enemy, bot] = world.cars;
    Object.assign(enemy, { x: 0, z: distance });
    Object.assign(bot, { x: 0, z: 0, yaw: 0, aimYaw: 0 });
    prepare(world);
    control(bot, 'root', 1e6, 0);
    const events: SimEvent[] = [];
    for (let i = 0; i < 360; i++) {
      Object.assign(enemy, { hp: 100, x: 0, z: distance, vx: 0, vz: 0 });
      events.push(...stepWorld(world, [neutralInput()], flat, tuning));
    }
    return { world, events, count: (type: SimEvent['type']) => events.filter((e) => e.type === type).length };
  }
  const model = (id: string) => tuning.cars.findIndex((c) => c.id === id);

  const NINE = ALL_CARS.filter((m) => m !== TOILET);
  /** What the bot of `facing` made stronger for as long as this lasts. */
  const rage = (slot: number) => (world: World) => void Object.assign(world.cars[1].slots[slot], { boost: 1e6, kind: slot });

  it('[S27] they throw their trap at the feet of an enemy its shot can reach, and at nobody who is too far away for that', () => {
    const { seedRange } = tuning.rules;
    const far = 0.6 * seedRange;
    for (const m of NINE) {
      const { id } = tuning.cars[m];
      const { events, count } = facing(m, far);
      expect(count('sown'), id).toBeGreaterThan(0);
      // Neither short of the car nor beyond it, and no further to the side than a bot is ever off.
      const [first] = events.flatMap((e) => (e.type === 'laid' ? [e] : []));
      expect(Math.abs(Math.hypot(first.x, first.z) - far), id).toBeLessThan(2);
      expect(Math.abs(Math.atan2(first.x, first.z)), id).toBeLessThan(0.55);
      expect(facing(m, 0.9 * seedRange).count('sown'), id).toBe(0);
    }
  });

  it('[S27] they throw it to where a car that drives across will be by then: in front of it, not behind', () => {
    for (const side of [1, -1]) {
      const world = createWorld(flat, tuning, 1, [TOILET, model('pan')], 1, 'fight', false);
      const [enemy, bot] = world.cars;
      control(bot, 'root', 1e6, 0);
      const laid: number[] = [];
      for (let i = 0; i < 3600; i++) {
        // It is put back all the time: what the bot can go by is how fast it drives.
        Object.assign(enemy, { hp: 100, x: 0, z: 20, yaw: (side * Math.PI) / 2, vx: side * 15, vz: 0 });
        Object.assign(bot, { x: 0, z: 0, yaw: 0 });
        if (world.projectiles.length === 0) bot.slots[TRAP].wait = 0; // one after the other, to see where most of them go
        for (const e of stepWorld(world, [neutralInput()], flat, tuning)) if (e.type === 'laid') laid.push(e.x * side);
      }
      expect(laid.length).toBeGreaterThan(20);
      const middle = laid.sort((a, b) => a - b)[Math.floor(laid.length / 2)];
      expect(middle).toBeCloseTo(15 * (20 / tuning.rules.seedSpeed), 0);
    }
  });

  it('[S27] a shield in front of the car is only for what comes from there', () => {
    for (const [id, sides] of [['pan', 1], ['choppingBoard', 1], ['microwave', 1], ['lavabo', 2], ['riceCooker', 2]] as const) {
      const used = [12, -12].map((distance) => {
        const worn = (world: World) => Object.assign(world.cars[1], { hp: 30 });
        const { events } = facing(model(id), distance, (world) => {
          worn(world);
          Object.assign(world.cars[1], { hitBy: 0, hitTime: 1e6 });
        });
        return events.some((e) => e.type === 'skill' && e.slot === DEFENSE && e.on);
      });
      expect(used, id).toEqual([true, sides === 2]);
    }
  });

  it('[S27] one that can run people over does that, one that can leap comes closer that way, and neither turns its back on them for it', () => {
    for (const [id, near, far] of [['washingMachine', true, false], ['choppingBoard', true, false], ['blender', true, false], ['toaster', false, true]] as const) {
      const moves = [12, 30].map((distance) => {
        // It is not held in place here, or it could not use this skill.
        const world = createWorld(flat, tuning, 1, [TOILET, model(id)], 1, 'fight', false);
        const [enemy, bot] = world.cars;
        rage(MOVE)(world);
        for (let i = 0; i < 90; i++) {
          Object.assign(enemy, { hp: 100, x: 0, z: distance, vx: 0, vz: 0 });
          Object.assign(bot, { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, y: 0, grounded: true });
          if (stepWorld(world, [neutralInput()], flat, tuning).some((e) => e.type === 'skill' && e.car === 1 && e.slot === MOVE)) return true;
        }
        return false;
      });
      expect(moves, id).toEqual([near, far]);
    }
  });

  it('[S27] a strong shield is there to be used: they put it up at the first hit, the ordinary one only when they are worse off', () => {
    const shot = (world: World) => void Object.assign(world.cars[1], { hitBy: 0, hitTime: 1e6 });
    for (const m of NINE) {
      const used = [false, true].map((item) => facing(m, 12, (world) => {
        shot(world);
        if (item) rage(DEFENSE)(world);
      }).events.some((e) => e.type === 'skill' && e.slot === DEFENSE && e.on));
      expect(used, tuning.cars[m].id).toEqual([false, true]);
    }
  });

  /** A bot with an endless blizzard, which reaches 18 m. Without the item its gun reaches further. */
  function snowy(item: boolean, seed = 1): World {
    const world = createWorld(flat, tuning, seed, [TOILET, model('refrigerator')], 1, 'fight', false);
    if (item) Object.assign(world.cars[1].slots[ATTACK], { boost: 1e6, kind: FAN });
    return world;
  }

  it('[S27] one that cannot reach its enemy from here sprints closer', () => {
    const sprints = (item: boolean, distance: number) => {
      const world = snowy(item);
      const [enemy, bot] = world.cars;
      for (let i = 0; i < 90; i++) {
        Object.assign(enemy, { hp: 100, x: 0, z: distance, vx: 0, vz: 0 });
        Object.assign(bot, { x: 0, z: 0, yaw: 0, vx: 0, vz: 0 });
        if (stepWorld(world, [neutralInput()], flat, tuning).some((e) => e.type === 'skill' && e.car === 1 && e.slot === MOVE)) return true;
      }
      return false;
    };
    expect([sprints(true, 25), sprints(true, 12), sprints(false, 25)]).toEqual([true, false, false]);
  });

  it('[S27] and it circles closer to them than it would with a gun that reaches further', () => {
    const [near, far] = [true, false].map((item) => {
      const world = snowy(item);
      const [enemy, bot] = world.cars;
      const mind = world.bots[1]!;
      Object.assign(bot, { x: 0, z: 0 });
      const places = new Set<number>();
      for (let i = 0; i < 2400; i++) {
        Object.assign(enemy, { hp: 100, x: 0, z: 30, vx: 0, vz: 0 });
        stepWorld(world, [neutralInput()], flat, tuning);
        if (mind.enemy === 0) places.add(Math.hypot(mind.targetX - enemy.x, mind.targetZ - enemy.z));
      }
      expect(places.size).toBeGreaterThan(8);
      return [...places];
    });
    expect(Math.max(...near)).toBeLessThan(9.01);
    expect(Math.min(...far)).toBeGreaterThan(8.99);
    expect(Math.max(...far)).toBeGreaterThan(15);
  });

  it('[S27] once it rushes it drives straight at them', () => {
    for (const id of ['washingMachine', 'choppingBoard', 'blender']) {
      const world = createWorld(flat, tuning, 1, [TOILET, model(id)], 1, 'fight', false);
      const [enemy, bot] = world.cars;
      Object.assign(bot, { x: 0, z: 0, yaw: 0 });
      rage(MOVE)(world);
      let rushing = 0;
      let hits = 0;
      for (let i = 0; i < 90; i++) {
        Object.assign(enemy, { hp: 100, x: 3, z: 20, vx: 0, vz: 0 });
        hits += stepWorld(world, [neutralInput()], flat, tuning).filter((e) => e.type === 'slam').length;
        if (bot.slots[MOVE].active < 2) continue;
        rushing++;
        expect(world.bots[1], `${id} after ${i} ticks`).toMatchObject({ targetX: 3, targetZ: 20 });
      }
      expect(rushing).toBeGreaterThan(30);
      expect(hits, id).toBe(1);
    }
  });

  it('[S27] with a cone of water or snow they hold on for as long as they reach somebody', () => {
    for (const id of ['lavabo', 'refrigerator', 'washingMachine', 'microwave', 'blender', 'riceCooker']) {
      const attack = (world: World) => void Object.assign(world.cars[1].slots[0], { boost: 1e6, kind: 4 });
      const near = facing(model(id), 9, attack).events.filter((e) => e.type === 'hurt' && e.car === 0 && e.how === 'cone').length;
      expect(near, id).toBeGreaterThan(6);
      expect(facing(model(id), 30, attack).count('skill'), id).toBe(0);
    }
  });

  it('[S27] one that flies goes straight to where it wants to be while it looks at its enemy', () => {
    const world = createWorld(flat, tuning, 1, [TOILET, model('lavabo')], 1, 'fight', false);
    const [enemy, bot] = world.cars;
    Object.assign(enemy, { x: 0, z: 30 });
    Object.assign(bot, { x: 0, z: 0, yaw: 0, aimYaw: 0 });
    const mind = world.bots[1]!;
    give(bot, 'speed', 1e6, 1.4);
    give(bot, 'fly', 1e6, 6.5);
    let [way, steady, sideways] = [0, 0, 0];
    for (let i = 0; i < 3600; i++) {
      stepWorld(world, [neutralInput()], flat, tuning);
      Object.assign(enemy, { hp: 100, x: 0, z: 30, vx: 0, vz: 0 });
      steady = Math.abs(wrapAngle(mind.way - way)) < 0.1 ? steady + 1 : 0;
      if (steady === 0) way = mind.way;
      if (steady < 45 || Math.hypot(bot.vx, bot.vz) < 10 || Math.abs(wrapAngle(way - bot.yaw)) < 0.6) continue;
      sideways++; // it has had time enough to be on its way, and its nose points somewhere else
      expect(Math.abs(wrapAngle(Math.atan2(bot.vx, bot.vz) - way)), `after ${i} ticks`).toBeLessThan(0.3);
    }
    expect(sideways).toBeGreaterThan(20);
  });

  it('[S9] throws its mine when somebody is near enough, and about every second one catches', () => {
    let thrown = 0;
    let caught = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { events } = match('fight', TOILET, 60, seed, (i, w) => {
        for (const c of w.cars) c.hp = 100;
        return weave(i);
      });
      for (const e of events) {
        if (e.type === 'mineThrown') thrown++;
        if (e.type === 'mineBurst' && e.caught) caught++;
      }
    }
    expect(thrown).toBeGreaterThan(15);
    expect(caught / thrown).toBeGreaterThan(0.3);
    expect(caught / thrown).toBeLessThan(0.7);
  });

  it('[S9] turns its guns to where the enemy will be when the mine comes down, and only then throws, four times less exactly than it shoots', () => {
    const speed = 18;
    for (let seed = 1; seed <= 12; seed++) {
      // It stands still and looks the other way. The enemy drives past, from its left to its right.
      const world = createWorld(flat, tuning, seed, [TOILET, TOILET], 1, 'fight', false);
      const [enemy, bot] = world.cars;
      Object.assign(bot, { x: 0, z: 0, yaw: 0, aimYaw: Math.PI });
      control(bot, 'root', 1e6, 0);
      Object.assign(enemy, { x: -22, z: 14, yaw: Math.PI / 2 });
      ticksUntil(() => world.mines.length > 0, () => {
        Object.assign(enemy, { vx: speed, vz: 0, hp: 100 });
        stepWorld(world, [neutralInput()], flat, tuning);
      });
      const [m] = world.mines;
      const [vx, vz] = [m.vx, m.vz].map((v) => v / Math.hypot(m.vx, m.vz));
      const there = enemy.x + speed * (enemy.z / vz / m.speed); // where the enemy is when the mine crosses its way
      const off = wrapAngle(Math.atan2(vx, vz) - Math.atan2(there, enemy.z));
      expect(Math.abs(off - 4 * world.bots[1]!.error), `seed ${seed}`).toBeLessThan(0.15);
    }
  });

  it('[S9] one that is badly hurt uses its lid and runs', () => {
    let lids = 0;
    let runs = 0;
    for (const seed of [1, 2, 3]) {
      const { events, world } = match('fight', TOILET, 60, seed, (i, w) => {
        const [me, bot] = w.cars;
        if (i % 30 === 0 && bot.alive && bot.hp > 5) Object.assign(bot, { hp: Math.min(bot.hp, 40), hitBy: 0, hitTime: tuning.rules.creditTime });
        me.hp = 100;
        return weave(i);
      });
      const on = (slot: number, yes: boolean) => events.filter((e) => e.type === 'skill' && e.slot === slot && e.on === yes).length;
      lids += on(2, true);
      runs += on(3, true);
      expect(on(3, true) - on(3, false)).toBeLessThanOrEqual(1);
      expect(world.cars[1].slots.every((s) => s.wait >= 0)).toBe(true);
    }
    expect(lids).toBeGreaterThan(3);
    expect(runs).toBeGreaterThan(3);
  });

  it('[S9] cannot see a car that hides: they have no enemy and do not shoot until it shows again', () => {
    const hidden = (i: number) => i >= 600 && i < 900;
    let [seen, unseen] = [0, 0];
    for (const seed of [1, 2, 3]) {
      const world = createWorld(track, tuning, seed, [TOILET, TOILET], 1, 'fight', false);
      for (let i = 0; i < 1200; i++) {
        const [me, bot] = world.cars;
        me.hp = 100;
        me.effects = me.effects.filter((e) => e.kind !== 'cloak');
        if (hidden(i)) give(me, 'cloak', 2);
        const shots = stepWorld(world, [{ ...neutralInput(me.aimYaw), ...weave(i) }], track, tuning).filter((e) => e.type === 'shot' && e.car === 1).length;
        // The salvo that was on its way out still leaves. After that there is nothing to shoot at.
        if (hidden(i) && i > 620) {
          unseen += shots;
          expect(world.bots[1]!.enemy).toBe(-1);
        } else if (!hidden(i)) seen += shots;
        expect(has(bot, 'cloak')).toBe(false);
      }
      expect(world.bots[1]!.enemy).toBe(0); // and it has found it again
    }
    expect(unseen).toBe(0);
    expect(seen).toBeGreaterThan(20);
  });

  it('do nothing when they are targets, and never shoot when they only drive around', () => {
    const still = match('still', TOILET, 20, 1, weave);
    expect(still.events.some((e) => e.type === 'shot')).toBe(false);
    const { x, z } = still.world.cars[1];
    expect(Math.hypot(x, z)).toBeCloseTo(48, 1);
    const roam = match('roam', TOILET, 60, 1, weave);
    expect(roam.events.some((e) => e.type === 'shot' || e.type === 'mineThrown' || e.type === 'skill')).toBe(false);
  });

  /** One alone in an open field, on its way to a place straight ahead. */
  function trip(model: number, far: number, solids: ArenaData['solids']) {
    const arena = openField(solids);
    const world = createWorld(arena, tuning, 1, [model], 0, 'roam', false);
    const [c] = world.cars;
    c.yaw = 0;
    Object.assign(world.bots[0]!, { targetX: 0, targetZ: far, patience: 1e6 });
    let crashes = 0;
    let highest = 0;
    const seconds = timeUntil(() => c.z > far - 10, () => {
      crashes += stepWorld(world, [], arena, tuning).filter((e) => e.type === 'wall').length;
      highest = Math.max(highest, c.y);
    }, 15);
    return { seconds, crashes, highest };
  }

  it('brake for a wall and drive around it', () => {
    for (const model of ALL_CARS) {
      const { seconds, crashes } = trip(model, 90, [{ kind: 'box', x: 0, z: 40, width: 20, length: 2, height: 5 }]);
      expect(seconds, `car ${model}`).toBeLessThan(10);
      expect(crashes, `car ${model}`).toBe(0);
    }
  });

  it('take a bridge for a road like any other', () => {
    for (const model of ALL_CARS) {
      const { seconds, highest } = trip(model, 70, [{ kind: 'bridge', x: 0, z: 30, width: 7.5, length: 12, height: 4.6, thick: 0.6, rampAngle: 24.5 }]);
      expect(seconds, `car ${model}`).toBeLessThan(7);
      expect(highest, `car ${model}`).toBeGreaterThan(4.5);
    }
  });
});
