import { describe, expect, it } from 'vitest';
import type { ArenaData } from '../../src/game/arena';
import type { BotMode } from '../../src/game/bots';
import { neutralInput, type CarInput } from '../../src/game/car';
import { control } from '../../src/game/effects';
import type { SimEvent } from '../../src/game/events';
import { wrapAngle } from '../../src/game/math';
import { createWorld, stepWorld, type World } from '../../src/game/world';
import { ALL_CARS, flat, openField, ticksUntil, timeUntil, track, tuning } from './helpers';

// [S9]: design/systems/skills.md, section 9.

const TOILET = 0;
const LAVABO = 1;

/** One person against one bot. `drive` is the person. */
function match(mode: BotMode, botModel: number, seconds: number, seed: number, drive: (tick: number, world: World) => Partial<CarInput>) {
  const world = createWorld(track, tuning, seed, [TOILET, botModel], 1, mode, false);
  const events: SimEvent[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    events.push(...stepWorld(world, [{ ...neutralInput(world.cars[0].aimYaw), ...drive(i, world) }], track, tuning));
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
    const { events } = match('fight', LAVABO, 60, 1, weave);
    const hits = events.filter((e) => e.type === 'hurt' && e.car === 0);
    expect(hits.length).toBeGreaterThan(3);
    expect(hits.every((e) => e.type === 'hurt' && e.how === 'ram')).toBe(true);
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
      control(bot, 'root', 1e6);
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
