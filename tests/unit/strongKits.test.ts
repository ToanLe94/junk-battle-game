import { describe, expect, it } from 'vitest';
import { groundAt } from '../../src/game/arena';
import { groundSpeed } from '../../src/game/car';
import { CONE_BITE } from '../../src/game/cone';
import { control, give, has, strongest } from '../../src/game/effects';
import { DEG, DT, wrapAngle } from '../../src/game/math';
import { SPREAD, reachOf } from '../../src/game/pools';
import { STRONG_SEED } from '../../src/game/projectiles';
import {
  ATTACK, DEFENSE, FAN, GIANT, KINDS, MOVE, SLOTS, TRAP,
  type ConeSkill, type FlySkill, type GunSkill, type HurlSkill, type LeapSkill, type PoolSkill, type RushSkill, type ShieldSkill, type Skill, type SprintSkill,
} from '../../src/game/tuning';
import { Stage, aimAt, count, flat, lay, openField, pour, spec, tuning, type Buttons } from './helpers';
import { BLENDER, BOARD, COOKER, FRIDGE, LAVABO, MICROWAVE, NINE as EACH, PAN, TOASTER, TOILET, WASHER, boost, lost, pin, shoot, skillOf as own, stage, type Others } from './nine';

// What an item makes of the nine kits ("Khi có Nộ", "Nộ cấp 1" and "Nộ cấp 2" in the document). [S17] and so on are the
// acceptance criteria in design/systems/skills.md, section 9.

const NINE = EACH.map(([, m]) => m);
const named = (m: number) => tuning.cars[m].name;
const strong = <T = Skill>(m: number, kind: number): T => own<T>(m, ATTACK, kind);

describe('Nộ Cấp 1: one giant thing', () => {
  /** Car 0 hurls it at car 1, 14 m in front of it. Runs until it has broken. */
  function hit(m: number, others: Others = [[TOILET, 0, 14]]): Stage {
    const s = stage(m, GIANT, others);
    aimAt(s, 0, 1);
    s.run(1, { attack: true });
    s.until(() => count(s.events, 'smash') > 0);
    return s;
  }
  const thing = (m: number) => strong<HurlSkill>(m, GIANT);

  it.each(EACH)('[S18] %s: hits one car hard, and whoever is near gets what its card says', (_, m) => {
    const { damage, blast } = thing(m);
    const s = hit(m, [[FRIDGE, 0, 14], [FRIDGE, 4, 14], [FRIDGE, 13, 14]]);
    const broken = s.events.find((e) => e.type === 'smash');
    if (broken?.type !== 'smash') throw new Error('It did not break');
    expect(broken).toMatchObject({ thing: m, by: 0, car: 1 });
    expect(lost(s, 0)).toBe(0);
    expect(lost(s, 1)).toBe(damage);
    expect(lost(s, 2)).toBe(Math.hypot(4 - broken.x, 14 - broken.z) - tuning.cars[FRIDGE].radius < blast.area ? blast.splash : 0);
    expect(lost(s, 3)).toBe(0);
    expect(damage).toBeGreaterThan(blast.splash);
  });

  it('[S18] all but the rice ball of Nồi Cơm burst over an area, which only sticks to the one it hits', () => {
    for (const m of NINE) expect(thing(m).blast.area > 0, named(m)).toBe(m !== COOKER);
    const { slow, slowTime } = thing(COOKER).blast;
    const s = hit(COOKER, [[TOILET, 0, 14], [TOILET, 3, 14]]);
    expect(s.car(1).effects).toEqual([{ kind: 'slow', amount: slow, time: slowTime, by: 0 }]);
    expect(s.car(2)).toMatchObject({ hp: 100, effects: [] });
    s.run(120, {}, { throttle: 1 });
    expect(groundSpeed(s.car(1))).toBeLessThan((1 - slow) * 18 + 0.1);
  });

  it('[S18] the ice cream of Tủ Lạnh slows everybody it reaches, and the laundry, the washbasin and the butter make them slide', () => {
    const slowed = hit(FRIDGE, [[TOILET, 0, 14], [TOILET, 4, 14]]);
    for (const i of [1, 2]) expect(strongest(slowed.car(i), 'slow')).toMatchObject({ amount: thing(FRIDGE).blast.slow, by: 0 });
    for (const m of [WASHER, LAVABO, TOASTER]) {
      const s = hit(m, [[TOILET, 0, 14], [TOILET, 4, 14]]);
      for (const i of [1, 2]) expect(s.car(i).slipTime, named(m)).toBeGreaterThanOrEqual(thing(m).blast.slip - 1);
      expect(thing(m).blast.slip).toBeGreaterThan(40);
    }
  });

  it('[S18] the knife of Thớt is the hardest of them, and throws the one it hits the furthest', () => {
    const far = NINE.map((m) => {
      const s = hit(m);
      const hurt = lost(s, 1);
      s.run(90);
      return { m, hurt, far: s.car(1).z - 14 };
    });
    const best = (what: (r: (typeof far)[number]) => number) => far.reduce((a, b) => (what(b) > what(a) ? b : a)).m;
    expect([best((r) => r.hurt), best((r) => r.far)]).toEqual([BOARD, BOARD]);
  });
});

describe('Nộ Cấp 2: guns that go on and on', () => {
  /** Hold the button for one press worth of shots. Returns the ticks they left on, and which way each of them flew. */
  function salvo(m: number) {
    const { shots, volleys = 1, shotGap, cooldown } = strong<GunSkill>(m, FAN);
    const s = stage(m, FAN);
    const at: number[] = [];
    const ways: { yaw: number; pitch: number }[] = [];
    for (let i = 0; i < cooldown; i++) {
      const events = s.run(1, { attack: i === 0 });
      if (!count(events, 'shot')) continue;
      at.push(i);
      expect(count(events, 'shot')).toBe(shots);
      for (const p of s.world.projectiles.slice(-shots)) ways.push({ yaw: Math.atan2(p.dx, p.dz), pitch: Math.asin(p.dy) });
    }
    expect(at).toEqual(Array.from({ length: volleys }, (_, k) => k * shotGap));
    return ways;
  }

  it('[S17] Chảo: a storm of eggs, one cone after the other, never twice the same', () => {
    const ways = salvo(PAN);
    const { shots, spread = 0 } = strong<GunSkill>(PAN, FAN);
    expect(ways.length).toBeGreaterThanOrEqual(15);
    expect(new Set(ways.map(({ yaw, pitch }) => `${yaw.toFixed(4)} ${pitch.toFixed(4)}`)).size).toBeGreaterThan(ways.length - ways.length / shots);
    expect(Math.max(...ways.map((w) => Math.abs(w.yaw)))).toBeGreaterThan(0.8 * spread);
    expect(Math.max(...ways.map((w) => Math.abs(w.yaw)))).toBeLessThanOrEqual(spread + 1e-9);
    expect(ways.filter((w) => w.yaw > 0.01).length - ways.filter((w) => w.yaw < -0.01).length).toBeLessThan(3); // not to one side
  });

  it('[S17] Lò Nướng and Thớt: level like a fan, over the whole width of it without a hole', () => {
    for (const m of [TOASTER, BOARD]) {
      const { spread = 0, shots } = strong<GunSkill>(m, FAN);
      const ways = salvo(m);
      for (const { pitch } of ways) expect(pitch).toBeCloseTo(0, 9);
      const yaws = ways.map((w) => w.yaw).sort((a, b) => a - b);
      expect(yaws[0], named(m)).toBeLessThan(-0.8 * spread);
      expect(yaws.at(-1)!).toBeGreaterThan(0.8 * spread);
      const gaps = yaws.slice(1).map((yaw, i) => yaw - yaws[i]);
      expect(Math.max(...gaps)).toBeLessThan((2.1 * spread) / (m === TOASTER ? 10 : shots));
    }
    expect(strong<GunSkill>(BOARD, FAN).spread).toBeGreaterThanOrEqual(25 * DEG);
  });

  it('[S17] each of them hits several cars that stand side by side', () => {
    for (const m of [PAN, TOASTER, BOARD]) {
      const s = stage(m, FAN, [[FRIDGE, 0, 14], [FRIDGE, 3.4, 13.6], [FRIDGE, -3.4, 13.6]]);
      aimAt(s, 0, 1);
      s.run(strong(m, FAN).cooldown - 1, { attack: true });
      for (const i of [1, 2, 3]) expect(lost(s, i), `${named(m)}, car ${i}`).toBeGreaterThan(0);
    }
  });

  it('[S17] ice in the middle of it: the rest is lost', () => {
    const s = stage(TOASTER, FAN);
    s.run(10, { attack: true });
    const before = count(s.events, 'shot');
    control(s.car(0), 'freeze', 30, 1);
    s.run(25);
    expect(count(s.events, 'shot')).toBe(before);
    expect(s.car(0).slots[ATTACK].active).toBe(0);
  });
});

describe('Nộ Cấp 2: a cone out of the front', () => {
  const CONES = [LAVABO, FRIDGE, WASHER, MICROWAVE, BLENDER, COOKER];
  const cone = (m: number) => strong<ConeSkill>(m, FAN);
  /** Aim at car 1 and hold the button for so many ticks. */
  function hold(m: number, ticks: number, others: Others = [[FRIDGE, 0, 10]], keep = true, arena = flat): Stage {
    const s = stage(m, FAN, others, arena);
    for (let i = 0; i < ticks; i++) {
      aimAt(s, 0, 1);
      s.run(1, { attack: true });
      if (keep) others.forEach(([, x, z], k) => pin(s, k + 1, x, z));
    }
    return s;
  }

  it.each(CONES.map((m) => [named(m), m] as const))('[S19] %s: hurts everybody in front of it at once, as much a second as its card says', (_, m) => {
    const { damage, duration, windup = 0, blast } = cone(m);
    const side = 0.6 * Math.tan(cone(m).angle) * 9;
    const s = hold(m, windup + duration + 2, [[FRIDGE, 0, 9], [FRIDGE, side + 1.6, 9], [FRIDGE, -side - 1.6, 9], [FRIDGE, 0, -9], [FRIDGE, 12, 0]]);
    const all = damage * duration * DT + (blast?.splash ?? 0);
    expect(Math.abs(lost(s, 1) - all)).toBeLessThanOrEqual(damage * CONE_BITE * DT + 1e-6);
    for (const i of [2, 3]) expect(lost(s, i), `car ${i}`).toBeGreaterThan(0.7 * (all - (blast?.splash ?? 0)));
    for (const i of [4, 5]) expect(lost(s, i), `car ${i}`).toBe(0);
    expect(s.events.filter((e) => e.type === 'hurt' && e.how === 'cone' && e.by === 0).length).toBeGreaterThan(2);
  });

  it('[S19] it ends as far out as its card says, and goes past nothing solid', () => {
    for (const m of CONES) {
      const { range, windup = 0 } = cone(m);
      const { radius } = tuning.cars[FRIDGE];
      for (const [far, hits] of [[range + radius - 0.3, true], [range + radius + 0.3, false]] as const) {
        expect(lost(hold(m, windup + 6, [[FRIDGE, 0, far]]), 1) > 0, `${named(m)} at ${far.toFixed(1)} m`).toBe(hits);
      }
      const wall = openField([{ kind: 'box', x: 0, z: 5, width: 10, length: 1, height: 6 }]);
      expect(lost(hold(m, windup + 6, [[FRIDGE, 0, 11]], true, wall), 1), named(m)).toBe(0);
    }
  });

  it('[S19] without pressure it runs for as long as the button is down, and whoever lets go early waits for less', () => {
    for (const m of CONES.filter((k) => !cone(k).windup)) {
      const { duration, cooldown } = cone(m);
      for (const held of [6, 60]) {
        const s = hold(m, held);
        s.run(1);
        expect(s.car(0).slots[ATTACK], named(m)).toMatchObject({ active: 0, wait: Math.ceil((cooldown * held) / duration) });
      }
      const s = hold(m, duration + 1);
      expect(s.car(0).slots[ATTACK]).toMatchObject({ active: 0, wait: cooldown });
    }
  });

  it('[S19] Lò Vi Sóng and Nồi Cơm build up pressure first, and then all of it comes out, whatever the driver does', () => {
    for (const m of [MICROWAVE, COOKER]) {
      const { windup = 0, duration, cooldown } = cone(m);
      expect(windup).toBeGreaterThan(20);
      const s = stage(m, FAN, [[FRIDGE, 0, 9]]);
      aimAt(s, 0, 1);
      s.run(windup, { attack: true });
      expect(lost(s, 1)).toBe(0);
      s.run(duration + 1); // the button is up
      expect(lost(s, 1)).toBeGreaterThan(cone(m).damage * duration * DT - 6);
      expect(s.car(0).slots[ATTACK]).toMatchObject({ active: 0, wait: cooldown });
      // Ice before it is out: all of it is lost, but no time.
      const t = stage(m, FAN, [[FRIDGE, 0, 9]]);
      t.run(10, { attack: true });
      control(t.car(0), 'freeze', 20, 1);
      t.run(2);
      expect(t.car(0).slots[ATTACK]).toMatchObject({ active: 0, wait: 0 });
    }
  });

  it('[S19] Lavabo and Nồi Cơm push everybody away, the lighter the further', () => {
    for (const m of [LAVABO, COOKER]) {
      const { windup = 0, duration } = cone(m);
      const far = [LAVABO, FRIDGE].map((other) => {
        const s = hold(m, windup + duration, [[other, 0, 8]], false);
        s.run(30);
        return s.car(1).z - 8;
      });
      expect(far[1], named(m)).toBeGreaterThan(3);
      expect(far[0]).toBeGreaterThan(far[1]);
    }
    for (const m of [FRIDGE, WASHER, MICROWAVE, BLENDER]) expect(cone(m).push).toBeUndefined();
  });

  it('[S19] Tủ Lạnh freezes them, once, and slows them all the while', () => {
    const { freeze, slow } = cone(FRIDGE);
    const s = hold(FRIDGE, 2);
    expect(strongest(s.car(1), 'freeze')).toMatchObject({ by: 0, time: freeze! - 1 });
    expect(strongest(s.car(1), 'slow')?.amount).toBe(slow);
    const t = hold(FRIDGE, cone(FRIDGE).duration);
    expect(has(t.car(1), 'freeze')).toBe(false); // it does not work twice in a row
  });

  it('[S19] Máy Giặt drags them in: from far out, from the side and from close by to the middle of the whirl', () => {
    const { range } = cone(WASHER);
    for (const [x, z] of [[0, range - 1], [5, 13], [-4, 9], [0, 3.5]]) {
      const s = stage(WASHER, FAN, [[TOILET, x, z]]);
      const middle = () => Math.hypot(s.car(1).x, s.car(1).z - range / 2);
      const before = middle();
      s.run(100, { attack: true });
      expect(middle(), `from ${x}, ${z}`).toBeLessThan(Math.min(1, before / 2));
    }
  });

  it('[S19] the heat of Lò Vi Sóng blows up on the first car it meets, or on a wall, and once', () => {
    const { windup = 0, blast } = cone(MICROWAVE);
    const s = hold(MICROWAVE, windup + 60, [[FRIDGE, 0, 10], [FRIDGE, 0, 15]]);
    const bangs = s.events.filter((e) => e.type === 'blast');
    expect(bangs).toMatchObject([{ car: 0, model: MICROWAVE, slot: 'attack', reach: blast!.area, x: 0, z: 10 - tuning.cars[FRIDGE].radius }]);
    const wall = stage(MICROWAVE, FAN, [[TOILET, 7, 8]], openField([{ kind: 'box', x: 0, z: 10, width: 4, length: 1, height: 6 }]));
    wall.car(0).aimYaw = 0;
    wall.run(windup + 2, { attack: true });
    const [bang] = wall.events.filter((e) => e.type === 'blast');
    expect(bang?.type === 'blast' && bang.z).toBeCloseTo(9.5, 1);
    // Nothing there: nothing blows up.
    const air = stage(MICROWAVE, FAN);
    air.run(windup + 60, { attack: true });
    expect(count(air.events, 'blast')).toBe(0);
  });

  it('[S19] a shield on that side of a car stops it, a mirror too, and mines in it go off', () => {
    for (const m of CONES) {
      const { windup = 0 } = cone(m);
      const s = stage(m, FAN, [[PAN, 0, 10, Math.PI], [TOILET, 0, 60]]);
      s.car(1).yaw = Math.PI;
      aimAt(s, 0, 1);
      s.run(1, {}, { defense: true });
      s.run(windup + 30, { attack: true });
      expect(lost(s, 1), named(m)).toBe(0);
      expect(count(s.events, 'blocked')).toBeGreaterThan(0);
      const behind = stage(m, FAN, [[PAN, 0, 10, 0]]);
      aimAt(behind, 0, 1);
      behind.run(1, {}, { defense: true });
      behind.run(windup + 30, { attack: true });
      expect(lost(behind, 1), named(m)).toBeGreaterThan(0);

      const mines = stage(m, FAN);
      lay(mines, { owner: 1, z: 8 });
      lay(mines, { owner: 1, z: -8, id: 88 });
      lay(mines, { owner: 1, z: strong<ConeSkill>(m, FAN).range + 3, id: 89 }); // straight ahead, but further than it reaches
      mines.run(windup + 8, { attack: true });
      expect(mines.world.mines.map((mine) => mine.id)).toEqual([88, 89]);
    }
  });
});

describe('traps with rage in them', () => {
  const trap = (m: number) => strong<PoolSkill>(m, TRAP);
  /** The strong trap of car model `m`, at the origin. */
  const open = (s: Stage, m: number, age = SPREAD) => pour(s, m, 0, 0, { strong: true, age });

  it.each(EACH)('[S22] %s: its shot carries the wider one, also when the item runs out on the way, and it is ready again much sooner', (_, m) => {
    const [a, b] = [own<PoolSkill>(m, TRAP), trap(m)];
    expect(b.radius).toBeGreaterThan(1.3 * a.radius);
    expect(b.cooldown).toBeLessThan(a.cooldown / 2);
    const s = stage(m, TRAP);
    s.car(0).aimPitch = -0.5;
    s.run(1, { trap: true });
    expect(s.world.projectiles).toMatchObject([{ thing: STRONG_SEED }]);
    expect(s.car(0).slots[TRAP].wait).toBe(b.cooldown);
    // The item is over before the shot has come down. It carries what it left with.
    Object.assign(s.car(0).slots[TRAP], { boost: 0 });
    s.until(() => s.world.pools.length > 0);
    const [p] = s.world.pools;
    expect(p).toMatchObject({ owner: 0, model: m, strong: true });
    expect(s.events.filter((e) => e.type === 'laid')).toMatchObject([{ car: 0, pool: p.id, model: m, strong: true }]);
    s.run(SPREAD);
    expect(reachOf(p, tuning)).toBe(b.radius);
  });

  it('[S22] a mirror sends the shot back with the trap in it: where that comes down it opens, as the trap of the car with the mirror', () => {
    // Chảo sends it straight back, Lò Nướng to where the car that threw it is by then.
    for (const [m, x] of [[PAN, 0], [TOASTER, 6]] as const) {
      const s = stage(m, DEFENSE, [[LAVABO, 0, 20, Math.PI]]);
      s.tap(0, 'defense');
      aimAt(s, 1, 0);
      s.tap(1, 'trap');
      pin(s, 1, x, 20);
      s.until(() => s.world.pools.length > 0);
      const [p] = s.world.pools;
      expect(count(s.events, 'mirrored'), named(m)).toBe(1);
      expect(p).toMatchObject({ owner: 0, model: LAVABO, strong: false, age: SPREAD }); // the dishes of Lavabo, and they are not its own any more
      expect([p.x, p.z].map(Math.round)).toEqual([x, 20]);
      expect(s.events.filter((e) => e.type === 'laid')).toMatchObject([{ car: 0, model: LAVABO, strong: false }]);
      s.run(2);
      expect(strongest(s.car(1), 'root')).toMatchObject({ by: 0 });
      expect(has(s.car(0), 'root')).toBe(false);
    }
  });

  it('[S22] all but the hot plate and the vortex lie there longer, and hold, slow or slide for longer', () => {
    for (const m of NINE.filter((k) => k !== MICROWAVE && k !== BLENDER)) expect(trap(m).life, named(m)).toBeGreaterThan(own<PoolSkill>(m, TRAP).life);
    const more = (m: number, key: 'slow' | 'slowTime' | 'slip' | 'root' | 'spin' | 'burn' | 'pull') =>
      expect(trap(m)[key] ?? 0, `${named(m)} ${key}`).toBeGreaterThan(own<PoolSkill>(m, TRAP)[key] ?? 0);
    more(PAN, 'slow'); more(PAN, 'slip'); // hard to steer
    more(LAVABO, 'root');
    more(FRIDGE, 'slip');
    more(WASHER, 'slow'); more(WASHER, 'slip'); more(WASHER, 'root'); // the big bubble
    more(TOASTER, 'slip'); more(TOASTER, 'spin');
    more(MICROWAVE, 'burn');
    more(BLENDER, 'pull'); more(BLENDER, 'slow');
    more(COOKER, 'slow'); more(COOKER, 'root');
  });

  it('[S22] the dishes of Lavabo hold whoever drives in for longer, and Máy Giặt and Nồi Cơm hold them too now', () => {
    for (const m of [LAVABO, WASHER, COOKER]) {
      const s = new Stage([[m, 80, 80], [TOILET, 0, 0]]);
      open(s, m);
      s.run(1);
      expect(s.events.filter((e) => e.type === 'caught')).toMatchObject([{ car: 1, by: 0 }]);
      expect(s.until(() => !has(s.car(1), 'root'), {}, { throttle: 1 }), named(m)).toBe(trap(m).root);
    }
  });

  it('[S22] the hot plate blows up when its time is over, and throws everybody in it up in the air', () => {
    const { life, blast } = trap(MICROWAVE);
    const s = new Stage([[MICROWAVE, 80, 80], [FRIDGE, 3, 0], [FRIDGE, 12, 0]]);
    open(s, MICROWAVE, 0);
    s.run(life);
    const burnt = lost(s, 1);
    expect(burnt).toBeGreaterThan(10);
    expect(count(s.events, 'blast')).toBe(0);
    s.run(1);
    expect(s.events.filter((e) => e.type === 'blast')).toMatchObject([{ car: 0, model: MICROWAVE, slot: 'trap', reach: blast!.area, x: 0, z: 0 }]);
    expect(lost(s, 1) - burnt).toBeCloseTo(blast!.splash, 9);
    expect(has(s.car(1), 'launch')).toBe(true);
    expect(s.car(1).grounded).toBe(false);
    expect(lost(s, 2)).toBe(0);
    expect(s.world.pools).toEqual([]);
    expect(Math.abs(s.until(() => s.car(1).grounded) - blast!.launch)).toBeLessThanOrEqual(3);
  });

  it('[S22] the vortex of Máy Xay throws them all away from it at the end', () => {
    const { life, blast } = trap(BLENDER);
    const s = new Stage([[BLENDER, 80, 80], [TOILET, 5, 0], [FRIDGE, 0, -5]]);
    open(s, BLENDER, 0);
    s.run(life);
    const close = [1, 2].map((i) => Math.hypot(s.car(i).x, s.car(i).z));
    for (const far of close) expect(far).toBeLessThan(3);
    s.run(60);
    for (const i of [1, 2]) {
      expect(Math.hypot(s.car(i).x, s.car(i).z)).toBeGreaterThan(6);
      expect(lost(s, i)).toBeGreaterThanOrEqual(blast!.splash);
    }
  });

  it('[S22] and not only those next to its middle: whoever stands there flies off with the same speed, along their nose', () => {
    const { life, blast } = trap(BLENDER);
    for (const m of [TOILET, FRIDGE]) {
      const s = new Stage([[BLENDER, 80, 80], [m, 3, 1, 0.7]]);
      open(s, BLENDER, 0);
      s.run(life);
      expect(Math.hypot(s.car(1).x, s.car(1).z)).toBeLessThan(1e-6); // it has been there for a while
      s.run(1);
      expect(count(s.events, 'blast')).toBe(1);
      const v = blast!.push / tuning.cars[m].mass;
      expect(s.car(1)).toMatchObject({ vx: expect.closeTo(v * Math.sin(0.7), 6), vz: expect.closeTo(v * Math.cos(0.7), 6), grounded: false });
    }
  });

  it('[S22] the knives of Thớt jump again and again for as long as somebody is in there', () => {
    const { stab = 0, stabGap = 0, life } = trap(BOARD);
    const s = new Stage([[BOARD, 80, 80], [FRIDGE, 1, 0]]);
    open(s, BOARD);
    const seconds = 4;
    for (let i = 0; i < 60 * seconds; i++) {
      pin(s, 1, 1, 0);
      s.run(1);
    }
    expect(count(s.events, 'stab')).toBe(Math.ceil((60 * seconds) / stabGap));
    expect(lost(s, 1)).toBe(count(s.events, 'stab') * stab);
    pin(s, 1, 40, 0);
    s.events.length = 0;
    s.run(life);
    expect(count(s.events, 'stab')).toBe(0);
  });
});

describe('shields with rage in them', () => {
  const shield = (m: number) => strong<ShieldSkill>(m, DEFENSE);
  function behind(m: number, others: Others = [[TOILET, 60, 60]]): Stage {
    const s = stage(m, DEFENSE, others);
    s.tap(0, 'defense');
    return s;
  }

  it('[S24] every one of them covers the car from all sides, and longer than the ordinary ones that stop shots all around', () => {
    for (const m of NINE) {
      const s = behind(m);
      for (const from of [0, 1.5, 3, -1.5]) shoot(s, from);
      expect(lost(s, 0), named(m)).toBe(0);
      expect(shield(m).duration).toBeGreaterThanOrEqual(own<ShieldSkill>(m, DEFENSE).duration);
      expect(shield(m).cooldown).toBeLessThan(own<ShieldSkill>(m, DEFENSE).cooldown / 2);
    }
  });

  it('[S24] Chảo sends a shot straight back the way it came, Lò Nướng to where the shooter is by then', () => {
    for (const [m, hits] of [[PAN, false], [TOASTER, true]] as const) {
      for (const moves of [false, true]) {
        const s = behind(m, [[TOILET, 0, 20, Math.PI]]);
        aimAt(s, 1, 0);
        s.run(8, {}, { attack: true }); // both shots of one salvo
        if (moves) s.car(1).x = 8;
        s.run(60);
        expect(count(s.events, 'mirrored')).toBe(2);
        expect(lost(s, 0)).toBe(0);
        expect(lost(s, 1) > 0, `${named(m)}, ${moves ? 'moving' : 'standing'}`).toBe(!moves || hits);
      }
    }
    // Giant things too, and whoever they hit then was hit by the car with the shield.
    const s = behind(PAN, [[FRIDGE, 0, 20, Math.PI]]);
    Object.assign(s.car(1).slots[ATTACK], { boost: 60, kind: GIANT });
    aimAt(s, 1, 0);
    s.run(1, {}, { attack: true });
    s.run(90);
    expect(s.events.find((e) => e.type === 'smash')).toMatchObject({ thing: FRIDGE, by: 0, car: 1 });
  });

  it('[S24] Lavabo: thick water stops shots, and takes most of everything else away too', () => {
    const s = behind(LAVABO);
    lay(s, { owner: 1, damage: 20, root: 0 });
    s.run(1);
    expect(lost(s, 0)).toBeCloseTo(20 * (1 - shield(LAVABO).cut!), 9);
    const t = new Stage([[LAVABO, 0, 0], [TOILET, 60, 60]]);
    t.tap(0, 'defense');
    lay(t, { owner: 1, damage: 20, root: 0 });
    t.run(1);
    expect(lost(t, 0)).toBe(20); // the ordinary one only stops shots
  });

  it('[S24] Tủ Lạnh: shots freeze at the edge of the block, and it blows up when it is over', () => {
    const { radius = 0, duration, blast } = shield(FRIDGE);
    const s = behind(FRIDGE, [[TOILET, 60, 60], [TOILET, 4, 0], [TOILET, 14, 0]]);
    const [stop] = shoot(s, 0).filter((e) => e.type === 'stopped');
    expect(stop?.type === 'stopped' && stop.z).toBeGreaterThan(radius - 0.3);
    expect([lost(s, 0), lost(s, 2)]).toEqual([0, 0]);
    s.run(duration);
    expect(s.events.filter((e) => e.type === 'blast')).toMatchObject([{ car: 0, model: FRIDGE, slot: 'defense', reach: blast!.area }]);
    expect([lost(s, 2), lost(s, 3)]).toEqual([blast!.splash, 0]);
    expect(has(s.car(2), 'slow')).toBe(true);
    expect(s.car(2).x).toBeGreaterThan(4.3);
  });

  it('[S24] what starts inside the edge of a shield gets through: that is how to fight it', () => {
    for (const m of [FRIDGE, WASHER, MICROWAVE, BLENDER]) {
      const { radius = 0 } = shield(m);
      expect(radius).toBeGreaterThan(tuning.cars[m].radius + 1);
      const s = behind(m);
      s.world.projectiles.push({
        id: 7000, owner: 1, model: TOILET, thing: -1, x: 0, y: 1.2, z: radius - 0.3, dx: 0, dy: 0, dz: -1, speed: 120, flown: 0, left: 45,
        thickness: 0.3, damage: 5, push: 0,
      });
      s.run(3);
      expect(lost(s, 0), named(m)).toBe(5);
    }
  });

  it('[S24] Máy Giặt: the whirl turns shots away at its edge, and pushes whoever comes near', () => {
    const { radius = 0, shove = 0 } = shield(WASHER);
    const s = behind(WASHER, [[TOILET, 60, 60], [FRIDGE, 3.6, 0]]);
    const events = shoot(s, 0);
    const [glance] = events.filter((e) => e.type === 'glanced');
    expect(glance?.type === 'glanced' && glance.z).toBeGreaterThan(radius - 0.3);
    expect(lost(s, 0)).toBe(0);
    expect(s.car(2).x).toBeGreaterThan(3.6 + shove * 0.1);
    expect(lost(s, 2)).toBe(0);
    s.run(60);
    const { x } = s.car(2);
    s.run(30);
    expect(s.car(2).x).toBeCloseTo(x, 5); // out of its reach
  });

  it('[S24] Lò Vi Sóng: the dome turns shots into energy, and lets go of all that at the end', () => {
    const { duration, gain = 0, most = 0, blast } = shield(MICROWAVE);
    const bang = (shots: number) => {
      const s = behind(MICROWAVE, [[TOILET, 60, 60], [FRIDGE, 6, 0]]);
      for (let i = 0; i < shots; i++) shoot(s, 0, 10);
      expect(strongest(s.car(0), 'shield')?.amount).toBeCloseTo(Math.min(most, shots * 10 * gain), 9);
      s.run(duration);
      expect(count(s.events, 'blast')).toBe(1);
      expect(lost(s, 0)).toBe(0);
      s.run(30);
      return { hurt: lost(s, 2), x: s.car(2).x };
    };
    const [empty, some, full] = [0, 2, 8].map(bang);
    expect(empty.hurt).toBe(blast!.splash);
    expect(some.hurt).toBeCloseTo(blast!.splash + 20 * gain, 9);
    expect(full.hurt).toBeCloseTo(blast!.splash + most, 9);
    for (const { x } of [empty, some, full]) expect(x).toBeGreaterThan(9); // everybody around is pushed away
  });

  it('[S24] Máy Xay: grinds shots, pushes whoever comes too close, and hurts them a little', () => {
    const { grind = 0, duration } = shield(BLENDER);
    const s = behind(BLENDER, [[TOILET, 60, 60], [FRIDGE, 3, 0]]);
    expect(count(shoot(s), 'stopped')).toBe(1);
    expect(s.car(2).x).toBeGreaterThan(3.5);
    // Pressed against a wall it cannot get away.
    const t = behind(BLENDER, [[TOILET, 60, 60], [FRIDGE, 3, 0]]);
    for (let i = 0; i < duration - 3; i++) {
      pin(t, 2, 3, 0);
      t.run(1);
    }
    expect(Math.abs(lost(t, 2) - (grind * duration) / 60)).toBeLessThanOrEqual(grind / 2 + 1e-9);
    expect(t.events.filter((e) => e.type === 'hurt').every((e) => e.type === 'hurt' && e.how === 'grind')).toBe(true);
  });

  it('[S24] Nồi Cơm: every time something hits the steam it blasts everybody away, but not again right away', () => {
    const { vent = 0, blast } = shield(COOKER);
    const s = behind(COOKER, [[TOILET, 60, 60], [FRIDGE, 4, 0]]);
    s.run(30);
    expect(count(s.events, 'blast')).toBe(0); // nobody has touched it
    shoot(s);
    expect(count(s.events, 'blast')).toBe(1);
    expect(lost(s, 2)).toBe(blast!.splash);
    expect(lost(s, 0)).toBe(0);
    shoot(s);
    expect(count(s.events, 'blast')).toBe(1);
    s.run(vent);
    shoot(s);
    expect(count(s.events, 'blast')).toBe(2);
    expect(s.car(2).x).toBeGreaterThan(6);
    s.run(shield(COOKER).duration);
    expect(count(s.events, 'blast')).toBe(2); // it does not go off by itself at the end
  });

  it('[S24] Thớt: boards all around stop shots, and their knives cut whoever is close', () => {
    const { grind = 0, near = 0 } = shield(BOARD);
    const s = behind(BOARD, [[TOILET, 60, 60], [FRIDGE, 3.2, 0], [FRIDGE, -(3 + near + 0.3), 0]]);
    for (let i = 0; i < 120; i++) {
      pin(s, 2, 3.2, 0);
      s.run(1);
    }
    expect(Math.abs(lost(s, 2) - 2 * grind)).toBeLessThanOrEqual(grind / 2 + 1e-9);
    expect(lost(s, 3)).toBe(0);
    expect(shield(BOARD).shove).toBeUndefined();
  });

  it('[S24] a car that is not hurt by anything is not pushed off course by ordinary shields', () => {
    for (const m of NINE) expect(own<ShieldSkill>(m, DEFENSE), named(m)).not.toHaveProperty('near');
  });
});

describe('moves with rage in them', () => {
  const run = (s: Stage, ticks: number, ...buttons: Buttons[]) => {
    const seen: { y: number; speed: number; grounded: boolean }[] = [];
    for (let i = 0; i < ticks; i++) {
      s.run(1, ...buttons);
      const c = s.car(0);
      seen.push({ y: c.y, speed: groundSpeed(c), grounded: c.grounded });
    }
    return seen;
  };

  it('[S29] Chảo hops on and on for as long as it lasts, over traps and what stands on the ground', () => {
    const { height, distance, duration = 0, cooldown } = strong<LeapSkill>(PAN, MOVE);
    const s = stage(PAN, MOVE);
    s.run(1, { move: true });
    const seen = run(s, duration + 90, { throttle: 1 });
    expect(Math.max(...seen.map((p) => p.y))).toBeCloseTo(height, 0);
    const hops = count(s.events, 'land');
    expect(hops).toBeGreaterThanOrEqual(3);
    expect(s.car(0).z).toBeGreaterThan(hops * distance * 0.9);
    expect(s.car(0).slots[MOVE].active).toBe(0);
    expect(s.car(0).slots[MOVE].wait).toBeLessThan(cooldown);
    // A fence in its way, and a trap behind it.
    const t = stage(PAN, MOVE, [[TOILET, 60, 60]], openField([{ kind: 'box', x: 0, z: 14, width: 60, length: 1, height: 1.6 }]));
    pour(t, LAVABO, 0, 18, { owner: 1 });
    t.run(1, { move: true });
    run(t, 60, {});
    expect(count(t.events, 'wall')).toBe(0);
    expect(count(t.events, 'caught')).toBe(0);
    expect(t.car(0).z).toBeGreaterThan(22);
  });

  it('[S29] whatever stops them in the air, they go on pushing, and over it once they are high enough', () => {
    // Right in front of a box that is nearly as high as they leap: they run into it on the way up.
    for (const [m, height] of [[PAN, 2.5], [TOASTER, 3.5]] as const) {
      const s = stage(m, MOVE, [[TOILET, 60, 60]], openField([{ kind: 'box', x: 0, z: 4, width: 60, length: 2, height }]));
      s.run(1, { move: true });
      const seen = run(s, 60, {});
      expect(count(s.events, 'wall'), named(m)).toBeLessThanOrEqual(2); // it does not go on banging against it
      expect(Math.max(...seen.map((p) => p.y))).toBeGreaterThan(height);
      expect(s.car(0).z).toBeGreaterThan(8);
    }
  });

  it('[S29] Lò Nướng leaps once for every press, and again as soon as it is down', () => {
    const { height, distance, cooldown } = strong<LeapSkill>(TOASTER, MOVE);
    const s = stage(TOASTER, MOVE);
    s.run(1, { move: true });
    const ticks = s.until(() => s.car(0).grounded);
    expect(Math.abs(ticks * DT - 2 * Math.sqrt((2 * height) / 20))).toBeLessThan(0.05);
    expect(s.car(0).z).toBeCloseTo(distance, 0);
    expect(s.car(0).slots[MOVE]).toMatchObject({ active: 0, wait: cooldown });
    let leaps = 1;
    for (let i = 0; i < 300; i++) leaps += s.run(1, { move: i % 6 < 3 }).filter((e) => e.type === 'skill' && e.on).length;
    expect(leaps).toBeGreaterThanOrEqual(4);
  });

  it('[S29] both can be steered in the air, and a shove in the air still throws them off course', () => {
    for (const m of [PAN, TOASTER]) {
      const s = stage(m, MOVE);
      s.run(1, { move: true });
      s.run(30, { steer: 1 });
      const c = s.car(0);
      expect(c.grounded).toBe(false);
      expect(c.yaw).toBeGreaterThan(0.2);
      expect(Math.abs(wrapAngle(Math.atan2(c.vx, c.vz) - c.yaw))).toBeLessThan(0.05);
      Object.assign(c, { vx: -10, slipTime: 30 });
      s.run(1);
      expect(c.vx).toBeCloseTo(-10, 5);
    }
  });

  it('[S28] Lavabo and Nồi Cơm rise up in the air, stay there and come down again', () => {
    for (const m of [LAVABO, COOKER]) {
      const { height, duration, windup = 0, cooldown, speed } = strong<FlySkill>(m, MOVE);
      const s = stage(m, MOVE);
      s.run(1, { move: true });
      if (windup) {
        run(s, windup - 1, {});
        expect(s.car(0).y, 'before the pressure is up').toBe(0);
      }
      const seen = run(s, duration + 1 - (windup ? 0 : 1), { throttle: 1 });
      const up = seen.slice(75, duration - 5);
      for (const p of up) {
        expect(p.grounded).toBe(false);
        expect(Math.abs(p.y - height), named(m)).toBeLessThan(0.6);
      }
      expect(seen.at(-1)!.speed / spec(s.car(0)).topSpeed).toBeCloseTo(speed, 1);
      expect(s.car(0).slots[MOVE]).toMatchObject({ active: 0 });
      expect(s.car(0).slots[MOVE].wait).toBeGreaterThan(cooldown - 3);
      run(s, 60, {});
      expect(s.car(0)).toMatchObject({ grounded: true, y: 0 });
      expect(lost(s, 0)).toBe(0);
    }
  });

  it('[S28] up there nothing on the ground touches them: traps, mines, boxes and cars below', () => {
    for (const m of [LAVABO, COOKER]) {
      const s = stage(m, MOVE, [[FRIDGE, 0, 34], [TOILET, 60, 60]], openField([{ kind: 'box', x: 0, z: 26, width: 60, length: 2, height: 5 }]));
      s.run(75, { move: true });
      pour(s, LAVABO, 0, 18, { owner: 1, strong: true });
      lay(s, { owner: 1, z: 22 });
      run(s, 110, { throttle: 1 });
      expect(s.car(0).z, named(m)).toBeGreaterThan(36);
      expect(s.car(0).effects.filter((e) => e.kind === 'root')).toEqual([]);
      expect([count(s.events, 'wall'), count(s.events, 'bump'), count(s.events, 'mineBurst')]).toEqual([0, 0, 0]);
    }
  });

  it('[S28] over a slope that rises faster than they do they slide up along it, never into the ground', () => {
    const ramp = openField([{ kind: 'ramp', x: 0, z: 30, width: 30, length: 14, height: 8 }]);
    const s = new Stage([[LAVABO, 0, 14], [TOILET, 60, 60]], ramp);
    const c = s.car(0);
    give(c, 'speed', 200, 1.6);
    give(c, 'fly', 200, 2);
    c.vz = 36;
    let highest = 0;
    for (let i = 0; i < 90; i++) {
      s.run(1, { throttle: 1 });
      const { y } = groundAt(ramp, c.x, c.z, c.y, tuning.handling.stepUpHeight);
      expect(c.y, `after ${i} ticks at z ${c.z.toFixed(1)}`).toBeGreaterThanOrEqual(y);
      highest = Math.max(highest, y);
    }
    expect(highest).toBeGreaterThan(7.5); // it did fly over all of it
    expect(count(s.events, 'wall')).toBe(0);
  });

  it('[S28] they fly any way they are pushed, with their nose where they aim, and a shot still finds them', () => {
    const s = stage(LAVABO, MOVE);
    s.run(1, { move: true });
    run(s, 60, { steer: 1 });
    const c = s.car(0);
    expect(c.vx).toBeGreaterThan(20);
    expect(Math.abs(c.vz)).toBeLessThan(0.5);
    s.run(40, { aimYaw: 1.5 });
    expect(c.yaw).toBeCloseTo(1.5, 1);
    const t = stage(LAVABO, MOVE, [[TOILET, 0, 20, Math.PI]]);
    t.run(80, { move: true });
    aimAt(t, 1, 0);
    t.run(1, {}, { attack: true });
    t.run(20);
    expect(lost(t, 0)).toBe(10);
    control(t.car(0), 'root', 90, 1);
    t.run(60);
    expect(t.car(0).grounded).toBe(true); // whoever is held falls down
  });

  it('[S26] Máy Giặt and Thớt send everybody flying they run into, and are not slowed down by that', () => {
    for (const m of [WASHER, BOARD]) {
      const { speed, damage, duration } = strong<RushSkill>(m, MOVE);
      const s = stage(m, MOVE, [[TOILET, 0, 16]]);
      s.car(0).vz = spec(s.car(0)).topSpeed;
      s.run(1, { move: true });
      s.until(() => count(s.events, 'slam') > 0, { throttle: 1 });
      expect(lost(s, 1), named(m)).toBe(damage);
      expect(lost(s, 0)).toBe(0);
      const c = s.car(0);
      expect(s.car(1).vz).toBeGreaterThan(c.vz);
      s.run(20, { throttle: 1 });
      expect(groundSpeed(c)).toBeGreaterThan(0.8 * speed * spec(c).topSpeed);
      expect(s.events.find((e) => e.type === 'hurt')).toMatchObject({ how: 'ram', by: 0, car: 1 });
      s.run(duration);
      expect(c.effects).toEqual([]);
    }
  });

  it('[S26] a touch is enough, even of a car that stands still, but not twice within a second', () => {
    const close = tuning.cars[BOARD].radius + tuning.cars[FRIDGE].radius - 0.05;
    const s = stage(BOARD, MOVE, [[FRIDGE, 0, close]]);
    s.run(1, { move: true });
    for (let i = 0; i < 50; i++) {
      pin(s, 1, 0, close);
      pin(s, 0, 0, 0);
      s.run(1);
    }
    expect(count(s.events, 'slam')).toBe(1);
    expect(lost(s, 1)).toBe(strong<RushSkill>(BOARD, MOVE).damage);
  });

  it('[S26] Máy Xay throws them to the side they are on, and drives on between them', () => {
    const s = stage(BLENDER, MOVE, [[TOILET, 0.9, 14], [TOILET, -0.9, 20]]);
    s.car(0).vz = 20;
    s.run(1, { move: true });
    s.run(75, { throttle: 1 });
    expect(count(s.events, 'slam')).toBe(2);
    expect(s.car(1).x).toBeGreaterThan(6);
    expect(s.car(2).x).toBeLessThan(-6);
    expect(groundSpeed(s.car(0))).toBeGreaterThan(30);
  });

  it('[S26] two that rush into each other both fly', () => {
    const s = stage(WASHER, MOVE, [[BOARD, 0, 24, Math.PI]]);
    boost(s, 1, MOVE);
    s.run(1, { move: true, throttle: 1 }, { move: true, throttle: 1 });
    s.until(() => count(s.events, 'slam') > 0, { throttle: 1 }, { throttle: 1 });
    expect(count(s.events, 'slam')).toBe(2);
    expect([lost(s, 0), lost(s, 1)]).toEqual([strong<RushSkill>(BOARD, MOVE).damage, strong<RushSkill>(WASHER, MOVE).damage]);
  });

  it('[S25] Tủ Lạnh leaves ice behind it, and Lò Vi Sóng fire: a line without gaps, on which only others slide or burn', () => {
    for (const m of [FRIDGE, MICROWAVE]) {
      const { speed, trailLife = 0, burn } = strong<SprintSkill>(m, MOVE);
      const s = stage(m, MOVE, [[TOILET, 60, 60]]);
      s.car(0).vz = spec(s.car(0)).topSpeed;
      s.run(1, { move: true, throttle: 1 });
      s.run(90, { throttle: 1 });
      const pieces = [...s.world.pools].sort((a, b) => a.z - b.z);
      expect(pieces.length).toBeGreaterThan(5);
      expect(new Set(pieces.map((p) => p.id)).size).toBe(pieces.length);
      for (const [i, p] of pieces.slice(1).entries()) expect(p.z).toBeLessThanOrEqual(pieces[i].z2 + 1e-9);
      expect(pieces.at(-1)!.z2).toBeCloseTo(s.car(0).z, 0);
      expect(groundSpeed(s.car(0)) / spec(s.car(0)).topSpeed).toBeCloseTo(speed, 1);
      expect(s.car(0)).toMatchObject({ slipTime: 0 });
      expect(lost(s, 0)).toBe(0);
      const middle = pieces[3];
      pin(s, 1, middle.x, middle.z);
      s.run(35);
      if (burn) expect(lost(s, 1)).toBeGreaterThan(0);
      else expect([lost(s, 1), s.car(1).slipTime > 20]).toEqual([0, true]);
      s.run(trailLife + 200);
      expect(s.world.pools).toEqual([]);
    }
  });

  it('[S25] there is no trail where the car was in the air', () => {
    const s = stage(MICROWAVE, MOVE);
    s.run(1, { move: true });
    Object.assign(s.car(0), { y: 3, vy: 6, grounded: false });
    const before = s.world.pools.length;
    s.run(20, { throttle: 1 });
    expect(s.world.pools.length).toBe(before);
  });
});

describe('rage', () => {
  it('[S30] an item for any slot changes only that slot, and every strong version has its own numbers', () => {
    for (const m of [TOILET, ...NINE]) {
      const { kit, boosted } = tuning.cars[m];
      expect(boosted).toHaveLength(KINDS.length);
      SLOTS.forEach((slot, i) => {
        if (i === ATTACK) return;
        expect(boosted[KINDS.indexOf(slot as 'trap')].cooldown, `${named(m)} ${slot}`).toBeLessThan(kit![i].cooldown);
      });
      for (const skill of boosted) for (const v of Object.values(skill)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('[S30] a shot in the dark: ten cars that press everything with every item, and nothing is ever NaN or goes on for ever', () => {
    const s = new Stage(tuning.cars.map((_, i) => [i, 7 * Math.cos(i), 7 * Math.sin(i), i]));
    for (let i = 0; i < 60 * 40; i++) {
      if (i % 300 === 0) for (const c of s.world.cars) for (const kind of [i % 600 ? GIANT : FAN, TRAP, DEFENSE, MOVE]) boost(s, c.id, kind);
      for (const c of s.world.cars) if (c.alive && c.hp < 30) c.hp = spec(c).hp;
      s.run(1, ...s.world.cars.map((c, k) => ({
        throttle: 1, steer: Math.sin(i / 20 + k), aimYaw: c.yaw + Math.sin(i / 50), attack: i % 90 < 60, trap: i % 40 === k, defense: i % 50 === k, move: i % 60 === k,
      })));
      for (const c of s.world.cars) if (![c.x, c.y, c.z, c.vx, c.vy, c.vz, c.yaw, c.hp].every(Number.isFinite)) throw new Error(`${named(c.model)} is NaN at tick ${i}`);
    }
    expect(s.world.pools.length).toBeLessThan(90);
    s.run(60 * 30);
    expect([s.world.pools, s.world.projectiles, s.world.mines]).toEqual([[], [], []]);
    for (const c of s.world.cars) expect(c.effects).toEqual([]);
    expect(s.world.cars.every((c) => c.slots.every((slot) => slot.active === 0))).toBe(true);
  });
});
