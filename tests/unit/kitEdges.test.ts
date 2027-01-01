import { describe, expect, it } from 'vitest';
import { blast } from '../../src/game/blast';
import { groundSpeed } from '../../src/game/car';
import { CONE_BITE } from '../../src/game/cone';
import { control, give, has, ignite, slow, strongest } from '../../src/game/effects';
import type { SimEvent } from '../../src/game/events';
import { DT } from '../../src/game/math';
import { jump } from '../../src/game/moves';
import { SPREAD, isTrail } from '../../src/game/pools';
import { BARREL_SIDE, CONE_HEIGHT } from '../../src/game/projectiles';
import {
  ATTACK, DEFENSE, FAN, GIANT, MOVE, TRAP,
  type ConeSkill, type FlySkill, type GunSkill, type HurlSkill, type LeapSkill, type MineSkill, type RushSkill, type ShieldSkill, type SprintSkill,
} from '../../src/game/tuning';
import { PLAIN_SHOT, Stage, aimAt, aimTo, count, flat, lay, newCar, openField, pour, spec, tuning } from './helpers';
import { BLENDER, BOARD, COOKER, FRIDGE, LAVABO, MICROWAVE, NINE as EACH, PAN, TOASTER, TOILET, WASHER, boost, lost, pin, shoot, skillOf as own, stage, type Others } from './nine';

// The rare cases of the nine kits: what happens at the edge of a skill, on a bridge above it, to a wreck, or when two of them
// meet. What the skills are there for is in kits.test.ts and strongKits.test.ts. [S16] and so on are the acceptance criteria in
// design/systems/skills.md, section 9.

const NINE = EACH.map(([, m]) => m);
const named = (m: number) => tuning.cars[m].name;
const CONES = [LAVABO, FRIDGE, WASHER, MICROWAVE, BLENDER, COOKER];
const cone = (m: number) => own<ConeSkill>(m, ATTACK, FAN);
const shield = (m: number) => own<ShieldSkill>(m, DEFENSE, DEFENSE);
const bridge = openField([{ kind: 'bridge', x: 0, z: 0, width: 8, length: 12, height: 4.6, thick: 0.6, rampAngle: 24.5 }]);

const of = <T extends SimEvent['type']>(s: Stage, type: T) => s.events.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);
/** Out of the game for good, and still lying there. */
const wreck = (s: Stage, i: number) => Object.assign(s.car(i), { alive: false, hp: 0, respawnTime: 1e6 });
/** Car 0 with the shield of an item around it. */
function behind(m: number, others?: Others, arena = flat): Stage {
  const s = stage(m, DEFENSE, others, arena);
  s.tap(0, 'defense');
  return s;
}

describe('shots', () => {
  it('[S16] a gun that fires one shot at a time fires it from the middle of the car, the others from either side', () => {
    for (const m of NINE) {
      const { shots, spread } = own<GunSkill>(m, ATTACK);
      if (spread) continue;
      const s = stage(m, -1);
      s.run(1, { attack: true });
      expect(Math.abs(s.world.projectiles[0].x), named(m)).toBeCloseTo(shots > 1 ? BARREL_SIDE : 0, 9);
    }
  });

  it('[S17] every other volley of Chảo is narrower, so that they do not all leave the same hole', () => {
    const { shots, volleys = 1, shotGap, spread = 0 } = own<GunSkill>(PAN, ATTACK, FAN);
    const s = stage(PAN, FAN);
    const widths: number[] = [];
    for (let i = 0; i < volleys * shotGap; i++) {
      if (!count(s.run(1, { attack: i === 0 }), 'shot')) continue;
      const edge = s.world.projectiles.slice(-shots).map((p) => Math.hypot(Math.atan2(p.dx, p.dz), Math.asin(p.dy) / CONE_HEIGHT));
      widths.push(Math.max(...edge) / spread);
    }
    expect(widths).toHaveLength(volleys);
    widths.forEach((width, i) => expect(width, `volley ${i}`).toBeCloseTo(i % 2 ? 0.6 : 1, 6));
  });

  it('[S18] whoever a giant thing hits flies on the way it came, also when it has only caught their side', () => {
    const { blast } = own<HurlSkill>(BOARD, ATTACK, GIANT);
    const s = stage(BOARD, GIANT, [[TOILET, 1.2, 14]]);
    aimTo(s, 0, 0, 1, 14);
    s.run(1, { attack: true });
    s.until(() => count(s.events, 'smash') > 0);
    expect(of(s, 'smash')).toMatchObject([{ car: 1 }]);
    expect(s.car(1).vx).toBeCloseTo(0, 6);
    expect(s.car(1).vz).toBeCloseTo(blast.push / spec(s.car(1)).mass, 6);
  });

  it('[S18] a giant thing sets off the mine it breaks on', () => {
    const s = stage(PAN, GIANT);
    lay(s, { owner: 1, z: 12 });
    aimTo(s, 0, 0, 0.6, 12);
    s.run(1, { attack: true });
    s.until(() => count(s.events, 'smash') > 0);
    expect(s.world.mines).toEqual([]);
    expect(count(s.events, 'mineBurst')).toBe(1);
  });
});

describe('cones', () => {
  /** Hold the button and let the cone out for so many ticks. The driver aims straight ahead, this much up. */
  function spray(m: number, others: Others, ticks: number, pitch = 0, prepare: (s: Stage) => void = () => {}): Stage {
    const s = stage(m, FAN, others);
    s.car(0).aimPitch = pitch;
    prepare(s);
    s.run((cone(m).windup ?? 0) + ticks, { attack: true });
    return s;
  }

  it('[S19] aimed up it does not reach as far along the ground', () => {
    for (const m of CONES) {
      const edge = cone(m).range * Math.cos(0.4) + tuning.cars[FRIDGE].radius;
      expect(lost(spray(m, [[FRIDGE, 0, edge - 0.3]], 2, 0.4), 1), named(m)).toBeGreaterThan(0);
      expect(lost(spray(m, [[FRIDGE, 0, edge + 0.3]], 2, 0.4), 1), named(m)).toBe(0);
    }
  });

  it('[S19] nobody high above it gets any of it, nor anybody on the ground when it goes up steeply', () => {
    for (const m of CONES) {
      expect(lost(spray(m, [[FRIDGE, 0, 8]], 2, 0, (s) => Object.assign(s.car(1), { y: 25, grounded: false })), 1), named(m)).toBe(0); // still falling
      expect(lost(spray(m, [[FRIDGE, 0, 6]], 2, 1.1), 1), named(m)).toBe(0);
      expect(lost(spray(m, [[FRIDGE, 0, 6]], 2), 1), named(m)).toBeGreaterThan(0);
    }
  });

  it('[S19] a push is worth less for a heavy car, exactly by its weight, and their tyres slide until the next one', () => {
    for (const m of [LAVABO, COOKER]) {
      for (const other of [LAVABO, TOILET, FRIDGE]) {
        const s = spray(m, [[other, 0, 8]], 1);
        expect(s.car(1).vz, `${named(m)} at ${named(other)}`).toBeCloseTo((cone(m).push! * CONE_BITE * DT) / tuning.cars[other].mass, 9);
        for (let i = 1; i < 20; i++) {
          s.run(1, { attack: true });
          expect(s.car(1).slipTime, `after ${i} ticks`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('[S19] the golden lid of Bồn Cầu is not moved by it', () => {
    for (const m of CONES) {
      const s = spray(m, [[TOILET, 0, 9]], 30, 0, (t) => {
        boost(t, 1, DEFENSE);
        t.tap(1, 'defense');
      });
      expect(s.car(1), named(m)).toMatchObject({ x: 0, z: 9, vx: 0, vz: 0, hp: 100 });
      expect(count(s.events, 'blocked')).toBeGreaterThan(0);
    }
  });

  it('[S19] it makes the steam of Nồi Cơm go off, like anything else that touches that', () => {
    for (const m of CONES.filter((k) => k !== COOKER)) {
      const s = spray(m, [[COOKER, 0, 4.5]], 3, 0, (t) => {
        boost(t, 1, DEFENSE);
        t.tap(1, 'defense');
      });
      expect(of(s, 'blast').filter((e) => e.slot === 'defense'), named(m)).toMatchObject([{ car: 1 }]);
      expect(lost(s, 0)).toBe(shield(COOKER).blast!.splash);
    }
  });

  it('[S19] the whirl of Máy Giặt stands halfway out, whichever way it points, and holds whoever is in it right there', () => {
    const { range } = cone(WASHER);
    for (const yaw of [Math.PI / 2, 2.4, -1]) {
      const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
      for (const far of [range - 1.04, 4.03]) {
        const s = stage(WASHER, FAN, [[TOILET, dx * far, dz * far]]);
        s.car(0).aimYaw = yaw;
        s.run(120, { attack: true });
        expect(s.car(1).x, `${yaw}, from ${far} m`).toBeCloseTo((dx * range) / 2, 6);
        expect(s.car(1).z).toBeCloseTo((dz * range) / 2, 6);
      }
    }
  });

  it('[S19] mines in the air and on a bridge above it do not go off, and wrecks stay where they are', () => {
    for (const m of CONES) {
      const s = spray(m, [[TOILET, 1, 9], [TOILET, 60, 60]], 1, 0, (t) => {
        lay(t, { id: 71, owner: 2, z: 8, y: 4.6 });
        wreck(t, 1);
      });
      lay(s, { id: 72, owner: 2, z: 8, y: 2.5, flying: true });
      s.run(CONE_BITE, { attack: true });
      expect(s.world.mines.map((mine) => mine.id), named(m)).toEqual([71, 72]);
      expect(s.car(1)).toMatchObject({ x: 1, z: 9, vx: 0, vz: 0, effects: [] });
    }
  });
});

describe('traps and trails', () => {
  it('[S20] a trap that has just opened is still small, and takes 0.35 s to spread', () => {
    expect(SPREAD).toBe(21);
  });

  it('[S25] a new trap leaves the trail of the same car alone', () => {
    const s = stage(MICROWAVE, MOVE);
    s.run(50, { move: true, throttle: 1 });
    const before = s.world.pools.length;
    expect(before).toBeGreaterThan(3);
    s.car(0).aimPitch = -0.5;
    s.run(1, { trap: true, throttle: 1 });
    s.until(() => s.world.pools.some((p) => !isTrail(p)), { throttle: 1 });
    expect(s.world.pools.filter(isTrail).length).toBeGreaterThanOrEqual(before);
    expect(s.world.pools.filter((p) => !isTrail(p))).toHaveLength(1);
  });

  it('[S25] a trail works from one end to the other, as wide as its card says, and no further', () => {
    for (const m of [FRIDGE, MICROWAVE]) {
      const wide = own<SprintSkill>(m, MOVE, MOVE).trailWidth! / 2 + 0.6 * tuning.cars[TOILET].radius; // the wheels have to get into it
      const inside = (x: number, z: number) => {
        const s = new Stage([[m, 80, 80], [TOILET, x, z]]);
        pour(s, m, 0, 0, { slot: MOVE, strong: true, z2: 10 });
        s.run(1);
        return s.car(1).slipTime > 0 || has(s.car(1), 'burn');
      };
      for (const [x, z] of [[0, 0], [0, 5], [0, 9.5], [0, 10 + wide - 0.05], [0, 0.05 - wide], [wide - 0.05, 5]]) expect(inside(x, z), `${named(m)} at ${x}, ${z}`).toBe(true);
      for (const [x, z] of [[0, 10.05 + wide], [0, -0.05 - wide], [wide + 0.05, 5], [-wide - 0.05, 5]]) expect(inside(x, z), `${named(m)} at ${x}, ${z}`).toBe(false);
    }
  });

  it('[S25] it begins right where the sprint does', () => {
    for (const m of [FRIDGE, MICROWAVE]) {
      const s = stage(m, MOVE);
      s.run(1, { move: true });
      expect(s.world.pools, named(m)).toMatchObject([{ owner: 0, model: m, slot: MOVE, strong: true, x: 0, y: 0, z: 0, age: 0 }]);
    }
  });

  it('[S25] it ends where the car leaves the ground, and stays that way when the car is down again', () => {
    const s = stage(MICROWAVE, MOVE);
    const c = s.car(0);
    c.vz = 18;
    s.run(1, { move: true, throttle: 1 });
    s.run(4, { throttle: 1 });
    const [piece] = s.world.pools;
    const { z } = c;
    expect(piece.z2).toBe(z);
    Object.assign(c, { y: 1, vy: 3, grounded: false });
    s.run(2, { throttle: 1 });
    expect(piece).toMatchObject({ y2: 0, z2: z });
    Object.assign(c, { y: 0, vy: 0, grounded: true });
    s.run(2, { throttle: 1 });
    expect(c.z).toBeGreaterThan(z + 1);
    expect(piece).toMatchObject({ y2: 0, z2: z });
  });

  it('[S21] the vortex of Máy Xay holds whoever is in it in the very middle', () => {
    const s = new Stage([[BLENDER, 80, 80], [TOILET, 1.234, 0]]);
    pour(s, BLENDER);
    for (let i = 0; i < 60; i++) {
      s.run(1);
      expect(s.car(1).x, `after ${i} ticks`).toBeGreaterThan(-1e-9);
    }
    expect(s.car(1).x).toBeCloseTo(0, 9);
  });

  it('[S21] four of them together do not pull anybody through a barrier, but along it they do', () => {
    const barrier = openField([{ kind: 'box', x: 0, z: 0, width: 12, length: 1.2, height: 1.65 }]);
    for (const m of [TOILET, FRIDGE]) {
      const { radius } = tuning.cars[m];
      const s = new Stage([[BLENDER, 80, 80], [m, 0, -0.6 - radius]], barrier);
      for (const x of [1.5, 2, 2.5, 3]) pour(s, BLENDER, x, 1.2);
      s.run(90);
      expect(s.car(1).x, named(m)).toBeGreaterThan(1.4);
      expect(s.car(1).z, named(m)).toBeLessThan(-0.6 - radius + 0.05);
    }
  });

  it('[S21] the knives of Thớt wait until their board has spread', () => {
    for (const strong of [false, true]) {
      const s = new Stage([[BOARD, 80, 80], [FRIDGE, 0.5, 0]]);
      pour(s, BOARD, 0, 0, { strong, age: 0 });
      expect(s.until(() => count(s.events, 'stab') > 0)).toBe(SPREAD);
    }
  });
});

describe('blasts', () => {
  it('[S18] a blast reaches as far up as it reaches sideways, and no further: a car that flies higher than that is out of it', () => {
    const impact = own<HurlSkill>(PAN, ATTACK, GIANT).blast;
    const s = new Stage([[PAN, 0, 0], [TOILET, 3, 0], [TOILET, -3, 0]]);
    Object.assign(s.car(1), { y: impact.area - 0.5, grounded: false });
    Object.assign(s.car(2), { y: impact.area + 0.5, grounded: false });
    blast(s.world, { x: 0, y: 0, z: 0 }, 0, impact, 'thing', flat, tuning, []);
    expect([lost(s, 1) > 0, lost(s, 2)]).toEqual([true, 0]);
  });
});

describe('harm that lasts', () => {
  it('[S21] the same harm from the same car once more makes it last, but never piles up and never ends sooner for that', () => {
    for (const [kind, harm] of [['slow', slow], ['burn', ignite]] as const) {
      const c = newCar(TOILET);
      harm(c, 0.4, 100, 1);
      harm(c, 0.4, 30, 1);
      expect(c.effects).toEqual([{ kind, amount: 0.4, time: 100, by: 1 }]);
      harm(c, 0.4, 150, 1);
      expect(c.effects).toEqual([{ kind, amount: 0.4, time: 150, by: 1 }]);
      harm(c, 0.4, 30, 2);
      expect(c.effects).toHaveLength(2); // somebody else gets the credit for that one
    }
  });

  it('[S21] the tyres of whoever spins do not hold, and those of whoever is held or frozen do', () => {
    for (const [kind, slides] of [['spin', 40], ['root', 0], ['freeze', 0]] as const) {
      const c = newCar(TOILET);
      control(c, kind, 40, 1);
      expect(c.slipTime, kind).toBe(slides);
    }
  });

  it('[S21] a fire goes on under a lid, but does nothing there, and nobody hears of it', () => {
    const s = new Stage([[MICROWAVE, 80, 80], [TOILET, 0, 0]]);
    ignite(s.car(1), 6, 300, 0);
    give(s.car(1), 'invulnerable', 120);
    s.run(119);
    expect(lost(s, 1)).toBe(0);
    expect(s.events).toEqual([]);
    s.run(60);
    expect(lost(s, 1)).toBeGreaterThan(0);
  });
});

describe('shields', () => {
  it('[S19] a cone wears down a shield that takes harm at the rate it hurts, not with all of a second at every bite', () => {
    const cone = own<ConeSkill>(LAVABO, ATTACK, FAN);
    const { absorb = 0 } = own<ShieldSkill>(FRIDGE, DEFENSE);
    const s = stage(LAVABO, FAN, [[FRIDGE, 0, 8, Math.PI]]);
    aimAt(s, 0, 1);
    s.tap(1, 'defense');
    s.run(30, { attack: true });
    const left = strongest(s.car(1), 'shield')?.amount ?? 0;
    expect(left).toBeGreaterThan(absorb - cone.damage * 0.5 - cone.damage * CONE_BITE * DT);
    expect(left).toBeLessThan(absorb);
    expect(lost(s, 1)).toBe(0);
  });

  it('[S24] what the dome of one car has stopped is not sent back by the mirror of another car just behind its edge', () => {
    const { radius = 0 } = own<ShieldSkill>(MICROWAVE, DEFENSE, DEFENSE);
    const inside = radius - 0.4 - tuning.cars[PAN].radius; // the whole pan is under the dome, its nose just behind the edge
    expect(inside - tuning.cars[PAN].radius).toBeGreaterThan(tuning.cars[MICROWAVE].radius);
    const s = stage(MICROWAVE, DEFENSE, [[TOILET, 0, 30, Math.PI], [PAN, 0, inside]]);
    boost(s, 2, DEFENSE);
    s.tap(0, 'defense');
    s.tap(2, 'defense');
    s.world.projectiles.push({ ...PLAIN_SHOT, id: 7001, owner: 1, x: 0, y: 1.2, z: radius + 1.5, dz: -1, speed: 120 });
    s.run(3);
    expect([count(s.events, 'stopped'), count(s.events, 'mirrored')]).toEqual([1, 0]);
  });

  it('[S24] whoever cannot send a shot back to a car that is out sends it back the way it came', () => {
    const s = behind(TOASTER, [[TOILET, 40, 40]]);
    wreck(s, 1);
    shoot(s);
    const [p] = s.world.projectiles;
    expect(p.owner).toBe(0);
    expect(p.dx).toBeCloseTo(0, 9);
    expect(p.dz).toBeCloseTo(1, 9);
  });

  it('[S23] steam turns a shot away to the side it was going to pass on anyhow', () => {
    for (const side of [1, -1]) {
      const s = stage(COOKER, -1);
      s.tap(0, 'defense');
      s.world.projectiles.push({
        id: 7000, owner: 1, model: TOILET, thing: -1, x: side, y: 1.5, z: 14, dx: 0, dy: 0, dz: -1, speed: 120, flown: 0, left: 45,
        thickness: 0.3, damage: 5, push: 0,
      });
      s.run(12);
      const [p] = s.world.projectiles;
      expect(count(s.events, 'glanced')).toBe(1);
      expect(p.dx * side).toBeGreaterThan(0.5);
    }
  });

  it('[S23] and once only, however fast the car drives after it', () => {
    for (const m of [COOKER, WASHER]) {
      for (const from of [0, 0.6, -0.6]) {
        const s = stage(m, m === COOKER ? -1 : DEFENSE);
        s.tap(0, 'defense');
        Object.assign(s.car(0), { x: 0, z: 0, vz: 1.7 * spec(s.car(0)).topSpeed });
        shoot(s, from);
        expect(count(s.events, 'glanced'), `${named(m)} from ${from}`).toBe(1);
        const [p] = s.world.projectiles;
        expect(Math.hypot(p.x - s.car(0).x, p.z - s.car(0).z)).toBeGreaterThan(5);
        expect(lost(s, 0)).toBe(0);
      }
    }
  });

  it('[S24] no shot slips through a dome because its car drives over it between two ticks', () => {
    for (const m of [FRIDGE, WASHER, MICROWAVE, BLENDER]) {
      for (let k = 0; k < 20; k++) {
        const s = behind(m);
        Object.assign(s.car(0), { x: 0, z: 0, vz: 1.7 * spec(s.car(0)).topSpeed });
        s.world.projectiles.push({ ...PLAIN_SHOT, id: 7000, owner: 1, z: 14 + k / 10, y: 1.5, dz: -1, speed: 60 });
        s.run(20);
        expect([lost(s, 0), count(s.events, 'stopped') + count(s.events, 'glanced')], `${named(m)}, ${k}`).toEqual([0, 1]);
      }
    }
  });

  it('[S24] a giant thing is a blow like any other: it charges the dome of Lò Vi Sóng and sets off the steam of Nồi Cơm', () => {
    const hurled = (m: number) => {
      const s = behind(m, [[FRIDGE, 0, 14, Math.PI]]);
      boost(s, 1, GIANT);
      aimAt(s, 1, 0);
      s.run(1, {}, { attack: true });
      s.run(40);
      expect(lost(s, 0), named(m)).toBe(0);
      return s;
    };
    const { damage } = own<HurlSkill>(FRIDGE, ATTACK, GIANT);
    const { gain = 0, most = 0 } = shield(MICROWAVE);
    expect(strongest(hurled(MICROWAVE).car(0), 'shield')?.amount).toBeCloseTo(Math.min(most, damage * gain), 9);
    expect(of(hurled(COOKER), 'blast')).toMatchObject([{ car: 0, slot: 'defense' }]);
  });

  it('[S24] a mine that flies at a wide shield ends at the edge of it, and counts as a blow too', () => {
    const { damage } = own<MineSkill>(TOILET, TRAP);
    const thrown = (m: number) => {
      const s = behind(m, [[TOILET, 0, 14, Math.PI]]);
      aimAt(s, 1, 0);
      s.tap(1, 'trap');
      s.run(40);
      expect([s.world.mines, count(s.events, 'mineBurst'), lost(s, 0)], named(m)).toEqual([[], 0, 0]);
      return s;
    };
    for (const m of [FRIDGE, WASHER, MICROWAVE, BLENDER]) {
      const [{ x, y, z }] = of(thrown(m), 'stopped');
      expect(Math.hypot(x, y - 1, z), named(m)).toBeCloseTo(shield(m).radius!, 6);
    }
    expect(strongest(thrown(MICROWAVE).car(0), 'shield')?.amount).toBeCloseTo(damage * shield(MICROWAVE).gain!, 9);
    expect(count(thrown(COOKER).events, 'blast')).toBe(1);
  });

  it('[S24] of two domes in a line the one that a shot reaches first stops it, and what is behind the edge is safe', () => {
    for (const first of [0, 2]) {
      // Both edges are in the way of one single step of the shot.
      const others: Others = [[TOILET, 60, 60], [MICROWAVE, 0, 0]];
      const s = stage(MICROWAVE, DEFENSE, others);
      boost(s, 2, DEFENSE);
      s.run(1, { defense: true }, {}, { defense: true });
      pin(s, first, 3.4, 0.9);
      pin(s, 2 - first, 0, 0);
      s.world.projectiles.push({
        id: 7000, owner: 1, model: TOILET, thing: -1, x: 1.7, y: 1.5, z: 14, dx: 0, dy: 0, dz: -1, speed: 120, flown: 0, left: 45,
        thickness: 0.3, damage: 5, push: 0,
      });
      s.run(8);
      expect(of(s, 'stopped')).toMatchObject([{ car: first }]);
    }
    // Somebody with a mirror right behind the edge: the dome has the shot, the mirror never sees it.
    const s = behind(MICROWAVE, [[TOILET, 60, 60], [PAN, 0, 2.6]]);
    boost(s, 2, DEFENSE);
    s.run(1, {}, {}, { defense: true });
    pin(s, 0, 0, 0);
    pin(s, 2, 0, 2.6);
    s.world.projectiles.push({
      id: 7000, owner: 1, model: TOILET, thing: -1, x: 0, y: 1.5, z: 6.4, dx: 0, dy: 0, dz: -1, speed: 120, flown: 0, left: 45,
      thickness: 0.3, damage: 5, push: 0,
    });
    s.run(3);
    expect([count(s.events, 'stopped'), count(s.events, 'mirrored')]).toEqual([1, 0]);
  });

  it('[S24] a shield lets the shots of its own car in', () => {
    const s = behind(MICROWAVE);
    s.world.projectiles.push({
      id: 7000, owner: 0, model: MICROWAVE, thing: -1, x: 0, y: 1.5, z: 14, dx: 0, dy: 0, dz: -1, speed: 120, flown: 0, left: 45,
      thickness: 0.3, damage: 5, push: 0,
    });
    s.run(12);
    expect(count(s.events, 'stopped')).toBe(0);
    expect(s.world.projectiles[0].z).toBeLessThan(-5);
  });

  it('[S24] whatever turns around a car leaves those on a bridge above it alone, and wrecks too', () => {
    for (const m of [WASHER, BLENDER, BOARD]) {
      const s = behind(m, [[TOILET, 60, 60], [TOILET, 2.5, 0], [TOILET, 0, 3.2]], bridge);
      Object.assign(pin(s, 2, 2.5, 0), { y: 4.6, grounded: true });
      pin(s, 3, 0, 3.2);
      wreck(s, 3);
      s.run(60);
      expect(lost(s, 2), named(m)).toBe(0);
      expect(s.car(2)).toMatchObject({ x: 2.5, z: 0, y: 4.6 });
      expect(s.car(3)).toMatchObject({ x: 0, z: 3.2 });
    }
  });
});

describe('moves', () => {
  it('[S29] a car that is faster than its leap stays that fast, and gets further', () => {
    for (const m of [PAN, TOASTER]) {
      const { distance } = own<LeapSkill>(m, MOVE, MOVE);
      const s = stage(m, MOVE);
      const c = s.car(0);
      c.vz = 34;
      s.run(1, { move: true });
      const from = c.z;
      expect(c.vz, named(m)).toBeGreaterThan(33);
      s.until(() => count(s.events, 'land') > 0);
      expect(c.z - from).toBeGreaterThan(distance + 5);
    }
  });

  it('[S29] a leap up a slope is no higher than one from level ground, and ends a drift', () => {
    const { height, distance } = own<LeapSkill>(TOASTER, MOVE, MOVE);
    const [level, uphill] = [0, 7].map((vy) => {
      const c = Object.assign(newCar(TOASTER), { vy, drifting: true, charge: 30 });
      jump(c, height, distance, flat, tuning);
      return c;
    });
    expect(uphill.vy).toBe(level.vy);
    expect(uphill).toMatchObject({ drifting: false, charge: 0 });
  });

  it('[S29] ice in the air: Chảo comes down with it, and cannot leap again before it has melted', () => {
    const s = stage(PAN, MOVE);
    s.run(1, { move: true });
    s.run(20);
    control(s.car(0), 'freeze', 160, 1);
    s.until(() => s.car(0).grounded);
    for (let i = 0; i < 30; i++) s.run(1, { move: i % 6 < 3 });
    expect(s.car(0)).toMatchObject({ grounded: true, y: 0 });
    expect(s.car(0).slots[MOVE].active).toBe(0);
    expect(count(s.events, 'land')).toBe(1);
  });

  it('[S26] whoever is run over flies off by their weight: up a little, and ahead or straight to one side', () => {
    for (const m of [WASHER, BOARD, BLENDER]) {
      const { push, lift, apart } = own<RushSkill>(m, MOVE, MOVE);
      for (const other of [LAVABO, FRIDGE]) {
        const s = stage(m, MOVE, [[other, 0.9, 14]]);
        const [a, b] = s.world.cars;
        a.vz = 20;
        s.run(1, { move: true });
        s.until(() => count(s.events, 'slam') > 0, { throttle: 1 });
        const { mass } = spec(b);
        const what = `${named(m)} into ${named(other)}`;
        expect(b.grounded, what).toBe(false);
        expect(b.vy, what).toBeCloseTo(lift / mass, 6);
        if (apart) {
          expect(b.vz, what).toBeCloseTo(0, 6);
          expect(b.vx, what).toBeCloseTo(push / mass, 6);
        } else {
          const [nx, nz] = [b.x - a.x, b.z - a.z].map((v) => v / Math.hypot(b.x - a.x, b.z - a.z));
          expect(groundSpeed(b), what).toBeCloseTo(a.vx * nx + a.vz * nz + push / mass, 6); // as fast as it was hit, and then some
          expect(b.vx / b.vz, what).toBeCloseTo(nx / nz, 6);
        }
      }
    }
  });

  it('[S26] it does not matter which of the two comes first in the list of cars', () => {
    const paths = [0, 1].map((rusher) => {
      const cars: [number, number, number][] = [[BOARD, 0, 0], [FRIDGE, 0.4, 9]];
      const s = new Stage(rusher ? [cars[1], cars[0]] : cars);
      boost(s, rusher, MOVE);
      const [a, b] = [s.car(rusher), s.car(1 - rusher)];
      a.vz = 20;
      const seen: number[][] = [];
      for (let i = 0; i < 60; i++) {
        const buttons = [{}, {}];
        buttons[rusher] = { move: i === 0, throttle: 1 };
        s.run(1, ...buttons);
        seen.push([a.x, a.z, a.vz, b.x, b.z, b.vz]);
      }
      expect(count(s.events, 'slam')).toBe(1);
      return seen;
    });
    paths[0].forEach((row, i) => row.forEach((v, k) => expect(paths[1][i][k], `tick ${i}, number ${k}`).toBeCloseTo(v, 6)));
  });

  it('[S28] they fly no faster at an angle, and always clear what stands below them', () => {
    for (const m of [LAVABO, COOKER]) {
      const { speed, height, windup = 0 } = own<FlySkill>(m, MOVE, MOVE);
      const s = stage(m, MOVE);
      s.run(windup + 90, { move: true, throttle: 1, steer: 1 });
      expect(groundSpeed(s.car(0)) / spec(s.car(0)).topSpeed, named(m)).toBeCloseTo(speed, 2);
      // On top of something nearly as high as they fly.
      const roof = height - 0.5;
      const t = stage(m, MOVE, undefined, openField([{ kind: 'box', x: 0, z: 0, width: 40, length: 40, height: roof }]));
      Object.assign(t.car(0), { y: roof, grounded: true });
      t.run(windup + 120, { move: true });
      expect(t.car(0).y, named(m)).toBeCloseTo(roof + 1, 1);
    }
  });
});
