import { describe, expect, it } from 'vitest';
import { groundAt, overlap } from '../../src/game/arena';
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

  it('[S24] Lavabo: when it is over the dishes in the water fly off, and throw away everybody within 8 m without hurting them', () => {
    const { duration, blast } = shield(LAVABO);
    expect(blast).toMatchObject({ area: 8, splash: 0, push: 18, lift: 3, slip: 48 });
    const far = tuning.cars[TOILET].radius + blast!.area;
    const s = behind(LAVABO, [[TOILET, 60, 60], [TOILET, 4, 0], [FRIDGE, 0, -5], [TOILET, far - 0.1, 0.01], [TOILET, -(far + 0.1), 0]]);
    s.run(duration - 2);
    expect(count(s.events, 'blast')).toBe(0);
    expect(s.world.cars.map(groundSpeed)).toEqual([0, 0, 0, 0, 0, 0]);
    s.run(2);
    expect(s.events.filter((e) => e.type === 'blast')).toMatchObject([{ car: 0, model: LAVABO, slot: 'defense', reach: blast!.area }]);
    expect(has(s.car(0), 'shield')).toBe(false);
    // Away from the car, the lighter the faster, and off their wheels.
    expect(s.car(2).vx).toBeCloseTo(blast!.push / spec(s.car(2)).mass, 9);
    expect(s.car(3).vz).toBeCloseTo(-blast!.push / spec(s.car(3)).mass, 9);
    expect(groundSpeed(s.car(4))).toBeCloseTo(blast!.push, 9);
    expect([2, 3, 4].map((i) => s.car(i).grounded)).toEqual([false, false, false]);
    expect([s.car(5).vx, s.car(0).vx, s.car(0).vz]).toEqual([0, 0, 0]); // out of reach, and never the car itself
    expect(s.events.some((e) => e.type === 'hurt')).toBe(false);
    s.run(120);
    expect(s.car(2).x).toBeGreaterThan(4 + 10);
    expect(s.world.cars.map((_, i) => lost(s, i))).toEqual([0, 0, 0, 0, 0, 0]);
    // The ordinary one just ends.
    const t = new Stage([[LAVABO, 0, 0], [TOILET, 4, 0]]);
    t.tap(0, 'defense');
    t.run(own<ShieldSkill>(LAVABO, DEFENSE).duration + 5);
    expect(count(t.events, 'blast')).toBe(0);
    expect(groundSpeed(t.car(1))).toBe(0);
  });

  it('[S24] Tủ Lạnh: shots freeze at the edge of the block, and it blows up when it is over', () => {
    const { radius = 0, duration, blast } = shield(FRIDGE);
    const s = behind(FRIDGE, [[TOILET, 60, 60], [TOILET, 5.5, 0], [TOILET, 14, 0]]);
    const [stop] = shoot(s, 0).filter((e) => e.type === 'stopped');
    expect(stop?.type === 'stopped' && stop.z).toBeGreaterThan(radius - 0.3);
    expect([lost(s, 0), lost(s, 2)]).toEqual([0, 0]);
    s.run(duration);
    expect(s.events.filter((e) => e.type === 'blast')).toMatchObject([{ car: 0, model: FRIDGE, slot: 'defense', reach: blast!.area }]);
    expect([lost(s, 2), lost(s, 3)]).toEqual([blast!.splash, 0]);
    expect(has(s.car(2), 'slow')).toBe(true);
    expect(s.car(2).x).toBeGreaterThan(5.8);
    expect(count(s.events, 'held')).toBe(0); // nobody has touched the ice
  });

  it('[S24] Tủ Lạnh: whoever touches the ice is held by the wheels for 1.2 s, and not again before 2.5 s more are over', () => {
    const { near = 0, root = 0, radius = 0, duration } = shield(FRIDGE);
    expect(root).toBe(72);
    expect(tuning.cars[FRIDGE].radius + near).toBe(radius); // the ice is where the shots stop
    const touch = radius + tuning.cars[TOILET].radius;
    const s = behind(FRIDGE, [[TOILET, 60, 60], [TOILET, touch - 0.05, 0], [TOILET, -(touch + 0.05), 0], [LAVABO, 0, 2.9]]);
    expect(s.events.filter((e) => e.type === 'held')).toMatchObject([{ car: 2, by: 0 }, { car: 4, by: 0 }]);
    expect([2, 3, 4].map((i) => strongest(s.car(i), 'root')?.time)).toEqual([root, undefined, root]);
    expect(strongest(s.car(2), 'root')).toMatchObject({ by: 0, amount: 0 });
    // It cannot drive away, but it can still shoot.
    s.run(30, {}, {}, { throttle: 1, attack: true });
    expect(groundSpeed(s.car(2))).toBe(0);
    expect(s.events.some((e) => e.type === 'shot' && e.car === 2)).toBe(true);
    expect(30 + s.until(() => !has(s.car(2), 'root'))).toBe(root);
    // Free, and safe from it for a while although it has not moved. Then the ice has it again.
    expect(has(s.car(2), 'steady')).toBe(true);
    expect(s.until(() => has(s.car(2), 'root'))).toBe(tuning.rules.controlImmunity);
    expect(s.events.filter((e) => e.type === 'held' && e.car === 2)).toHaveLength(2);
    expect(s.car(0).slots[DEFENSE].active).toBeGreaterThan(0);
    s.run(duration);
    expect(s.events.filter((e) => e.type === 'held' && e.car === 2)).toHaveLength(2);
    expect(count(s.events, 'tossed')).toBe(0);
    expect(s.events.some((e) => e.type === 'held' && e.car === 3)).toBe(false); // a hand's breadth away from the ice
    // Not from the floor above or below, nor the ordinary one.
    const t = stage(FRIDGE, DEFENSE, [[TOILET, 60, 60], [TOILET, touch - 0.5, 0]]);
    const u = new Stage([[FRIDGE, 0, 0], [TOILET, 60, 60], [TOILET, touch - 0.5, 0]]);
    for (const [on, high] of [[t, 4], [u, 0]] as const) {
      for (let k = 0; k < 20; k++) {
        Object.assign(on.car(2), { y: high, vy: 0, grounded: high === 0 });
        on.run(1, { defense: k === 0 });
      }
      expect(has(on.car(0), 'shield')).toBe(true);
      expect(count(on.events, 'held')).toBe(0);
    }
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

  it('[S24] Máy Giặt: the whirl turns shots away at its edge, although it drags in and throws out at the same time', () => {
    const { radius = 0, near = 0 } = shield(WASHER);
    const s = behind(WASHER, [[TOILET, 60, 60], [FRIDGE, 9, 0]]);
    const events = shoot(s, 0);
    const [glance] = events.filter((e) => e.type === 'glanced');
    expect(glance?.type === 'glanced' && glance.z).toBeGreaterThan(radius - 0.3);
    expect(lost(s, 0)).toBe(0);
    expect(s.car(2).x).toBeLessThan(9); // on its way in
    s.until(() => count(s.events, 'tossed') > 0);
    expect(s.car(2).x).toBeCloseTo(2 * tuning.cars[WASHER].radius + near, 0); // both are heavy: they are as wide
    s.run(60);
    expect(s.car(2).x).toBeGreaterThan(12);
    expect(s.world.cars.map((_, i) => lost(s, i))).toEqual([0, 0, 0]);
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

  // The tornado of the one and the whirl of the other go by the same rules.
  describe.each([BLENDER, WASHER].map((car) => ({ car, name: named(car) })))('$name: sucks in and throws out', ({ car }) => {
    it('[S24] it lets no shot through, drags in whoever is within 8 m, throws them far out again, and hurts nobody', () => {
      const { near = 0, reach = 0, pull = 0, fling = 0, lift = 0, slip = 0, duration } = shield(car);
      expect(shield(car)).toMatchObject({ near: car === WASHER ? 2.5 : 2.8, reach: 8, pull: 8, fling: 22, lift: 4, slip: 48 });
      expect(tuning.cars[car].radius + near).toBe(shield(car).radius); // whoever touches the tornado, where it stops shots
      expect(shield(car)).not.toHaveProperty('grind');
      const edges = tuning.cars[car].radius + tuning.cars[FRIDGE].radius;
      const s = behind(car, [[TOILET, 60, 60], [FRIDGE, edges + reach - 0.1, 0], [FRIDGE, -(edges + reach + 0.1), 0]]);
      expect(count(shoot(s), car === WASHER ? 'glanced' : 'stopped')).toBe(1);
      // Car 2 comes closer at 8 m/s without a speed of its own, car 3 is out of reach.
      const gap = () => s.car(2).x - edges;
      expect(gap()).toBeCloseTo(reach - 0.1 - pull * 13 * DT, 6);
      expect([groundSpeed(s.car(2)), s.car(3).x]).toEqual([0, -(edges + reach + 0.1)]);
      s.until(() => count(s.events, 'tossed') > 0);
      expect(s.events.find((e) => e.type === 'tossed')).toMatchObject({ car: 2, by: 0 });
      // Never dragged past the place where it is thrown out: from there it flies away from the car, and slides.
      expect(gap()).toBeGreaterThan(near - pull * DT - 1e-9);
      expect(gap()).toBeLessThanOrEqual(near + 1e-9);
      expect(s.car(2)).toMatchObject({ grounded: false, slipTime: slip, vz: 0 });
      expect(s.car(2).vx).toBeCloseTo(fling / spec(s.car(2)).mass, 9);
      expect(s.car(2).vy).toBeCloseTo(lift / spec(s.car(2)).mass, 1);
      s.run(duration);
      expect(count(s.events, 'tossed')).toBe(1); // what is on its way out is not dragged back
      expect(gap()).toBeGreaterThan(reach + 2);
      expect(s.events.some((e) => e.type === 'hurt')).toBe(false);
      expect(s.world.cars.map((_, i) => lost(s, i))).toEqual([0, 0, 0, 0]);
      expect(groundSpeed(s.car(0))).toBe(0);

      // From wherever it stands: a car that does nothing is thrown out as well, and not put down a hair in front of the tornado.
      for (const m of [LAVABO, TOILET, FRIDGE]) {
        for (let k = 0; k < 24; k++) {
          const [angle, from] = [0.3 + (k * Math.PI) / 12, near + 0.2 + ((k * 7) % 24) * ((reach - near - 0.4) / 23)];
          const far = tuning.cars[car].radius + tuning.cars[m].radius + from;
          // The tornado does not stand at a round number either.
          const t = new Stage([[car, -16.3, 41.7], [TOILET, 60, 60], [m, -16.3 + far * Math.sin(angle), 41.7 + far * Math.cos(angle), k]]);
          boost(t, 0, DEFENSE);
          t.tap(0, 'defense');
          t.run(Math.ceil((from - near) / (pull * DT)) + 2);
          expect(count(t.events, 'tossed'), `${named(m)} ${k}: from ${from.toFixed(2)} m`).toBe(1);
          t.run(duration);
          expect(Math.hypot(t.car(2).x - t.car(0).x, t.car(2).z - t.car(0).z), `${named(m)} ${k}`).toBeGreaterThan(reach + 2);
          expect(lost(t, 2)).toBe(0);
        }
      }
    });

    it('[S24] however fast a car comes, it leaves faster; pressed against a wall it is thrown again only when it is down', () => {
      const { near = 0, fling = 0, duration } = shield(car);
      for (const m of [LAVABO, TOILET, FRIDGE]) {
        const edges = tuning.cars[car].radius + tuning.cars[m].radius;
        const s = stage(car, DEFENSE, [[m, 40, 0, -Math.PI / 2]]);
        s.run(140, {}, { throttle: 1 });
        expect(-s.car(1).vx, named(m)).toBeGreaterThan(spec(s.car(1)).topSpeed - 0.5);
        s.tap(0, 'defense');
        let nearest = Infinity;
        for (let i = 0; i < 120; i++) {
          s.run(1, {}, { throttle: 1 });
          nearest = Math.min(nearest, s.car(1).x - edges);
        }
        const [toss] = s.events.filter((e) => e.type === 'tossed');
        expect(toss, named(m)).toBeDefined();
        expect(nearest, named(m)).toBeGreaterThan(near - 1.2); // a tick or two of its own speed at most
        expect(count(s.events, 'bump'), named(m)).toBe(0);
        expect(lost(s, 1), named(m)).toBe(0);
      }
      const t = behind(car, [[TOILET, 60, 60], [FRIDGE, 3, 0]]);
      let air = 0;
      for (let i = 0; i < duration - 3; i++) {
        Object.assign(t.car(2), { x: 3, z: 0, vx: 0, vz: 0 });
        t.run(1);
        if (!t.car(2).grounded) air++;
        expect(t.car(2).y).toBeLessThan(1);
      }
      const tosses = count(t.events, 'tossed');
      expect(tosses).toBeGreaterThan(3);
      expect(tosses).toBeLessThan(duration / 8);
      expect(air).toBeGreaterThan((duration * 2) / 3);
      expect(t.car(2).vx).toBeLessThanOrEqual(fling / spec(t.car(2)).mass + 1e-9);
      expect(lost(t, 2)).toBe(0);
    });

    it('[S24] it drags nobody who is in the air, nor anybody back whom it has thrown out', () => {
      const { near = 0, reach = 0 } = shield(car);
      // A car that hops by, well within its reach.
      const s = stage(car, DEFENSE, [[TOILET, 60, 60], [TOILET, tuning.cars[car].radius + tuning.cars[TOILET].radius + 0.5 * (near + reach), 0]]);
      const { x } = Object.assign(s.car(2), { y: 0.9, vy: 2, grounded: false });
      s.run(1, { defense: true });
      let air = 0;
      for (; !s.car(2).grounded; air++) {
        expect(s.car(2).x).toBe(x);
        s.run(1);
      }
      expect(air).toBeGreaterThan(15);
      s.run(2);
      expect(s.car(2).x).toBeLessThan(x); // on its wheels it is on its way in
      // A thrown car comes down within that reach, the heavy one after 5 m, and slides on as if the tornado were not there any more.
      for (const m of [LAVABO, TOILET, FRIDGE]) {
        const [stays, goes] = [false, true].map((gone) => {
          const t = behind(car, [[TOILET, 60, 60], [m, 5, 0]]);
          t.until(() => count(t.events, 'tossed') > 0);
          if (gone) t.car(0).x = -90;
          t.run(shield(car).duration - 20);
          expect(count(t.events, 'tossed'), named(m)).toBe(1);
          return t.car(2).x;
        });
        expect(stays, named(m)).toBe(goes);
        expect(stays, named(m)).toBeGreaterThan(5 + reach);
      }
    });

    it('[S24] it drags a car up to a wall between the two and not into it, for as long as it lasts', () => {
      const walled = openField([{ kind: 'box', x: 5.5, z: 0, width: 1, length: 30, height: 4 }]);
      const { stepUpHeight, bodyHeight } = tuning.handling;
      const { radius } = tuning.cars[FRIDGE];
      const s = stage(car, DEFENSE, [[TOILET, 60, 60], [FRIDGE, 8.5, 0]], walled);
      s.run(1, { defense: true });
      let deepest = -Infinity;
      for (let i = 0; i < shield(car).duration - 2; i++) {
        s.run(1);
        deepest = Math.max(deepest, overlap(walled, s.car(2).x, s.car(2).z, s.car(2).y, radius, stepUpHeight, bodyHeight));
      }
      expect(s.car(2).x).toBeCloseTo(6 + radius, 0);
      expect(s.car(2).x).toBeLessThan(8.5 - 0.5); // it has come closer
      expect(deepest).toBeLessThan(0.02);
      expect(count(s.events, 'tossed')).toBe(0);
    });
  });

  describe('Lò Nướng: giant slices that go off', () => {
    const { trip = 0, vent = 0, blast, duration } = shield(TOASTER);
    /** Metres from the middle of the car to the slices, and from there to the middle of another car that touches one. */
    const rim = tuning.cars[TOASTER].radius + trip;
    const touching = (m: number) => rim + tuning.cars[m].radius;
    const pops = (s: Stage) => s.events.flatMap((e) => (e.type === 'blast' && e.car === 0 ? [e] : []));
    /** One of these with its edge so far outside the slices, straight ahead. */
    const near = (m: number, gap: number): Others => [[TOILET, 60, 60], [m, 0, touching(m) + gap]];

    it('[S24] a car that touches one sets it off: it is thrown back and slowed down, and nobody is hurt', () => {
      for (const m of [BLENDER, TOILET, FRIDGE]) {
        const s = behind(TOASTER, near(m, 0.05));
        s.run(20);
        expect(pops(s), named(m)).toEqual([]); // close, but it has not touched them
        s.car(2).z -= 0.1;
        const news = s.run(1);
        expect(news.filter((e) => e.type === 'blast')).toMatchObject([{ car: 0, model: TOASTER, slot: 'defense', reach: blast!.area, x: 0, z: rim }]);
        const c = s.car(2);
        expect(c.vz, named(m)).toBeCloseTo(blast!.push / spec(c).mass, 6);
        expect(c.vx).toBeCloseTo(0, 6);
        expect(strongest(c, 'slow')).toMatchObject({ amount: blast!.slow, by: 0 });
        s.run(60);
        expect(c.z).toBeGreaterThan(touching(m) + 4);
        expect([lost(s, 0), lost(s, 2), count(s.events, 'hurt')]).toEqual([0, 0, 0]);
        expect(pops(s)).toHaveLength(1);
      }
    });

    it('[S24] however fast they come, they do not get to the car: it stays where it is, and they leave as fast as from a standstill', () => {
      for (const m of [BLENDER, TOILET, FRIDGE]) {
        const s = behind(TOASTER, near(m, 6));
        Object.assign(s.car(2), { yaw: Math.PI, vz: -26 });
        let least = Infinity;
        let thrown = 0;
        for (let i = 0; i < 90; i++) {
          s.run(1, {}, {}, { throttle: 1 });
          least = Math.min(least, s.car(2).z - spec(s.car(2)).radius - tuning.cars[TOASTER].radius);
          if (pops(s).length && !thrown) thrown = s.car(2).vz;
        }
        expect(thrown, named(m)).toBeCloseTo(blast!.push / spec(s.car(2)).mass, 6);
        expect(least, named(m)).toBeGreaterThan(0.6);
        expect(count(s.events, 'bump')).toBe(0);
        expect(s.car(0)).toMatchObject({ x: 0, z: 0 });
      }
    });

    it('[S24] whatever flies at it comes back, and sets off the slice on that side', () => {
      // From four sides, each time with the pause in between that a new one needs.
      const s = behind(TOASTER);
      for (const from of [0, 1.5, 3, -1.5]) {
        s.run(vent);
        const [e] = shoot(s, from).flatMap((o) => (o.type === 'blast' ? [o] : []));
        expect([e.x, e.z].map((v) => +v.toFixed(6))).toEqual([rim * Math.sin(from), rim * Math.cos(from)].map((v) => +v.toFixed(6)));
        expect(e.y).toBeCloseTo(1, 9);
      }
      expect(count(s.events, 'mirrored')).toBe(4);
      expect(lost(s, 0)).toBe(0);
      // Giant things, traps of both kinds and what blows out of a gun do too.
      const by = (m: number, press: Buttons, ticks = 60, kind = -1) => {
        const t = behind(TOASTER, [[m, 0, 9, Math.PI]]);
        if (kind >= 0) boost(t, 1, kind);
        aimAt(t, 1, 0);
        t.run(1, {}, press);
        t.run(ticks, {}, kind === FAN ? press : {});
        return t;
      };
      for (const [what, t] of Object.entries({
        giant: by(FRIDGE, { attack: true }, 40, GIANT), mine: by(TOILET, { trap: true }, 40), trap: by(LAVABO, { trap: true }, 40), cone: by(FRIDGE, { attack: true }, 90, FAN),
      })) {
        expect(pops(t).length, what).toBeGreaterThan(0);
        expect(pops(t)[0], what).toMatchObject({ x: expect.closeTo(0, 1), z: expect.closeTo(rim, 2) });
        expect(lost(t, 0), what).toBe(0);
      }
    });

    it('[S24] it reaches everybody within so many metres of that slice, and nobody on the far side', () => {
      const far = blast!.area + tuning.cars[TOILET].radius;
      /** So far from the slice, off to one side of the way the shot comes. */
      const beside = (side: number, d: number): [number, number, number] => [TOILET, side * d * Math.sin(0.8), rim + d * Math.cos(0.8)];
      const s = behind(TOASTER, [[TOILET, 60, -60], beside(-1, far - 0.1), beside(1, far + 0.1), [TOILET, 0, rim - far - 0.1]]);
      shoot(s, 0);
      expect(s.car(2).vx).toBeLessThan(-5);
      expect(s.car(2).vz).toBeGreaterThan(5);
      expect(strongest(s.car(2), 'slow')?.by).toBe(0);
      for (const i of [3, 4]) expect(s.car(i), `car ${i}`).toMatchObject({ vz: 0, effects: [] });
      expect(count(s.events, 'hurt')).toBe(0);
    });

    it('[S24] one at a time, and never more than there are: the next one needs a moment', () => {
      expect(vent).toBeGreaterThan(30); // or the news of the second one would be taken for the first one, see desk.ts
      const s = behind(TOASTER);
      s.run(2);
      const ticks: number[] = [];
      for (let i = 0; i < duration; i++) {
        pin(s, 1, 0, touching(TOILET) - 0.3);
        if (s.run(1).some((e) => e.type === 'blast')) ticks.push(i);
      }
      expect(ticks.length).toBe(Math.ceil((duration - 2) / vent));
      ticks.slice(1).forEach((t, i) => expect(t - ticks[i]).toBe(vent));
      expect(count(s.run(30), 'blast')).toBe(0); // and nothing more when it is over
    });

    it('[S24] of two who touch it the closest one sets it off; wrecks and whoever is on another level do not', () => {
      const both: Others = [[TOILET, touching(TOILET) - 0.1, 0], [TOILET, 0, touching(TOILET) - 0.4]];
      for (const two of [both, [both[1], both[0]]]) expect(pops(behind(TOASTER, [[TOILET, 60, 60], ...two]))).toMatchObject([{ x: 0, z: rim }]);
      const over = behind(TOASTER, [[TOILET, 60, 60], [TOILET, 0, 40]]);
      Object.assign(pin(over, 2, 0, 2), { y: 5, grounded: false, vy: 4 });
      over.run(20);
      expect(pops(over)).toEqual([]);
      const wreck = stage(TOASTER, DEFENSE, [[TOILET, 60, 60], [TOILET, 0, touching(TOILET) - 0.4]]);
      Object.assign(wreck.car(2), { alive: false, hp: 0, respawnTime: 1e6 });
      wreck.tap(0, 'defense');
      wreck.run(60);
      expect(pops(wreck)).toEqual([]);
    });

    it('[S24] without an item its slices only fall, and the mirror of Chảo goes off for nobody', () => {
      for (const [m, kind] of [[TOASTER, -1], [PAN, DEFENSE]] as const) {
        const s = stage(m, kind, [[TOILET, 60, 60], [TOILET, 0, touching(TOILET) - 0.3]]);
        s.tap(0, 'defense');
        for (const from of [1.5, 3]) shoot(s, from);
        s.run(60);
        expect(count(s.events, 'blast'), named(m)).toBe(0);
        expect(s.car(2).vz).toBe(0);
      }
    });
  });

  it('[S24] what goes off again and again leaves enough time in between for the news of it to be told apart', () => {
    // desk.ts takes two that follow each other within half a second for one and the same.
    for (const { name, boosted } of tuning.cars) {
      const { vent } = boosted[DEFENSE] as ShieldSkill;
      if (vent) expect(vent, name).toBeGreaterThan(30);
    }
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
    expect(s.events.filter((e) => e.type === 'blast').map((e) => e.type === 'blast' && e.reach)).toEqual([blast!.area, blast!.area]);
  });

  it('[S24] Nồi Cơm: when it is over the bubbles of steam burst: everybody within 7 m is thrown off, harder than by a vent, and nobody is hurt', () => {
    const { duration, blast, last } = shield(COOKER);
    expect(last).toMatchObject({ area: 7, splash: 0, push: 18, lift: 2, slip: 36 });
    expect(last!.push).toBeGreaterThan(blast!.push);
    const far = tuning.cars[TOILET].radius + last!.area;
    const s = behind(COOKER, [[TOILET, 60, 60], [FRIDGE, 4, 0], [TOILET, 0, far - 0.1], [TOILET, 0, -(far + 0.1)]]);
    s.run(duration - 2);
    expect(count(s.events, 'blast')).toBe(0); // nothing has hit it
    s.run(2);
    expect(s.events.filter((e) => e.type === 'blast')).toMatchObject([{ car: 0, model: COOKER, slot: 'defense', reach: last!.area }]);
    expect(s.car(0).slots[DEFENSE].active).toBe(0);
    expect(s.car(2).vx).toBeCloseTo(last!.push / spec(s.car(2)).mass, 9);
    expect(s.car(3).vz).toBeCloseTo(last!.push, 9);
    expect([s.car(2).grounded, s.car(3).grounded, s.car(4).vz]).toEqual([false, false, 0]);
    expect(s.events.some((e) => e.type === 'hurt')).toBe(false);
    // After vents it still comes, once. The ordinary one has neither.
    const t = behind(COOKER, [[TOILET, 60, 60], [FRIDGE, 4, 0]]);
    shoot(t);
    t.run(duration);
    expect(t.events.filter((e) => e.type === 'blast').map((e) => e.type === 'blast' && e.reach)).toEqual([blast!.area, last!.area]);
    expect(lost(t, 2)).toBe(blast!.splash);
    const u = new Stage([[COOKER, 0, 0], [TOILET, 0, 20, Math.PI], [FRIDGE, 4, 0]]);
    u.tap(0, 'defense');
    shoot(u);
    u.run(own<ShieldSkill>(COOKER, DEFENSE).duration);
    expect(count(u.events, 'blast')).toBe(0);
    expect(own<ShieldSkill>(COOKER, DEFENSE)).not.toHaveProperty('last');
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
    expect(count(s.events, 'tossed')).toBe(0);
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

  it('[S29] the spring of Chảo lets go only when its driver presses the button: once for every press, and never by itself', () => {
    const { height, distance } = strong<LeapSkill>(PAN, MOVE);
    const s = stage(PAN, MOVE);
    run(s, 120, { throttle: 1 }); // it is loaded, and nobody presses
    expect(s.car(0)).toMatchObject({ y: 0, grounded: true });
    const from = s.car(0).z;
    s.run(1, { move: true });
    const seen = run(s, 300, { move: true }); // the button stays down
    expect(Math.max(...seen.map((p) => p.y))).toBeCloseTo(height, 0);
    expect(s.events.filter((e) => e.type === 'skill').map((e) => e.type === 'skill' && e.on)).toEqual([true, false]);
    expect(count(s.events, 'land')).toBe(1);
    expect(seen.slice(120).every((p) => p.y === 0 && p.grounded)).toBe(true);
    expect(s.car(0).z - from).toBeGreaterThan(distance * 0.95);
    // A new press, and off it goes again.
    s.run(1);
    s.run(1, { move: true });
    expect(s.run(20).some((e) => e.type === 'land')).toBe(false);
    expect(s.car(0).y).toBeGreaterThan(3);
  });

  it('[S29] Chảo leaps twice as high as Lò Nướng: over fences, traps and the cars that stand behind them', () => {
    const [pan, toaster] = [PAN, TOASTER].map((m) => strong<LeapSkill>(m, MOVE));
    expect(pan.height).toBeGreaterThanOrEqual(2 * toaster.height);
    expect(pan.distance).toBeGreaterThan(toaster.distance);
    const s = stage(PAN, MOVE, [[TOILET, 0, 27]], openField([{ kind: 'box', x: 0, z: 14, width: 60, length: 6, height: 5.5 }]));
    pour(s, LAVABO, 0, 21, { owner: 1 });
    s.run(1, { move: true });
    s.until(() => s.car(0).grounded);
    for (const what of ['wall', 'caught', 'bump'] as const) expect(count(s.events, what), what).toBe(0);
    expect(s.car(0).z).toBeCloseTo(pan.distance, 0);
  });

  it('[S29] whatever stops them in the air, they go on pushing, and over it once they are high enough', () => {
    // Right in front of a box that is nearly as high as they leap: they run into it on the way up.
    for (const [m, height] of [[PAN, 7.2], [TOASTER, 3.5]] as const) {
      const s = stage(m, MOVE, [[TOILET, 60, 60]], openField([{ kind: 'box', x: 0, z: 4, width: 60, length: 2, height }]));
      s.run(1, { move: true });
      const seen = run(s, 100, {});
      expect(count(s.events, 'wall'), named(m)).toBeLessThanOrEqual(2); // it does not go on banging against it
      expect(Math.max(...seen.map((p) => p.y))).toBeGreaterThan(height);
      expect(s.car(0).z).toBeGreaterThan(8);
    }
  });

  it('[S29] both leap as long and as far as it says, and again as soon as they are down', () => {
    for (const m of [PAN, TOASTER]) {
      const { height, distance, cooldown } = strong<LeapSkill>(m, MOVE);
      const s = stage(m, MOVE);
      s.run(1, { move: true });
      const ticks = s.until(() => s.car(0).grounded);
      const seconds = 2 * Math.sqrt((2 * height) / 20);
      expect(Math.abs(ticks * DT - seconds), named(m)).toBeLessThan(0.05);
      expect(s.car(0).z).toBeCloseTo(distance, 0);
      expect(s.car(0).slots[MOVE]).toMatchObject({ active: 0, wait: cooldown });
      let leaps = 1;
      for (let i = 0; i < 600; i++) leaps += s.run(1, { move: i % 6 < 3 }).filter((e) => e.type === 'skill' && e.on).length;
      expect(leaps, named(m)).toBeGreaterThanOrEqual(Math.floor(10 / (seconds + 0.35)) + 1);
    }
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
