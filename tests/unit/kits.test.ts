import { describe, expect, it } from 'vitest';
import { muzzleHeight } from '../../src/game/aim';
import { MAX_CARS, groundSpeed, type CarState } from '../../src/game/car';
import { control, give, has, strongest } from '../../src/game/effects';
import { impulse, launch } from '../../src/game/moves';
import { SPREAD, inPool, openTrap, reachOf, sourceOf, type Pool, type Seed } from '../../src/game/pools';
import { SEED } from '../../src/game/projectiles';
import {
  ATTACK, DEFENSE, FAN, GIANT, KINDS, MOVE, SLOTS, TRAP,
  type GunSkill, type HurlSkill, type PoolSkill, type ShieldSkill, type SprintSkill,
} from '../../src/game/tuning';
import { PLAIN_POOL, Stage, aimAt, aimTo, count, flat, lay, openField, spec, throwTrap, tuning } from './helpers';
import { BLENDER, BOARD, COOKER, FRIDGE, LAVABO, MICROWAVE, NINE as EACH, PAN, TOASTER, TOILET, WASHER, lost, model, pin, shoot, skillOf as own, type Others } from './nine';

// The nine kits after the document "Define-Skills-9-Cars", without items. What an item makes of them is in strongKits.test.ts.
// [S15] and so on are the acceptance criteria in design/systems/skills.md, section 9. The kit of Bồn Cầu, and what all skills
// share, is in combat.test.ts.

const NINE = EACH.map(([, m]) => m);
const named = (m: number) => tuning.cars[m].name;

/** The trap of a car, spread out, at the origin. */
function trap(s: Stage, m: number, more: Partial<Pool> = {}): Pool {
  const p: Pool = { ...PLAIN_POOL, model: m, age: SPREAD, ...more };
  s.world.pools.push(p);
  return p;
}

describe('the document', () => {
  it('[S15] every skill has the name that is written there, for its own button', () => {
    const names = {
      pan: ['Phóng Trứng Ốp La', 'Bẫy Dầu Ăn', 'Khiên Chảo', 'Tăng Tốc Lò Xo', 'Chảo Khổng Lồ Bốc Lửa', 'Bão Trứng Ốp La'],
      lavabo: ['Pháo Nước', 'Bẫy Chén Đĩa Bẩn', 'Khiên Nước', 'Động Cơ Phản Lực Nước', 'Lavabo Khổng Lồ', 'Pháo Nước Hình Nón'],
      refrigerator: ['Pháo Thực Phẩm Đông Lạnh', 'Bẫy Mặt Băng', 'Khiên Tủ Lạnh', 'Tăng Tốc Băng Giá', 'Kem Khổng Lồ', 'Bão Tuyết'],
      washingMachine: ['Pháo Quần Áo', 'Bẫy Bong Bóng Xà Phòng', 'Khiên Xoáy Nước', 'Tăng Tốc Xoay', 'Bóng Quần Áo Khổng Lồ', 'Lốc Xoáy Máy Giặt'],
      microwave: ['Pháo Vi Sóng', 'Bẫy Mặt Nhiệt', 'Khiên Cửa Lò Vi Sóng', 'Tăng Tốc Quá Nhiệt', 'Bắp Rang Phát Nổ', 'Siêu Pháo Vi Sóng'],
      toaster: ['Pháo Bánh Mì Nướng', 'Bẫy Bơ Trơn Trượt', 'Giáp Vỏ Bánh Mì', 'Bật Bánh Mì', 'Bánh Mì Bơ Khổng Lồ', 'Súng Máy Bánh Mì'],
      blender: ['Pháo Trái Cây', 'Bẫy Lốc Xoáy', 'Khiên Lưỡi Dao Xoay', 'Tăng Tốc Máy Xay', 'Bom Trái Cây Khổng Lồ', 'Bão Trái Cây'],
      riceCooker: ['Pháo Cơm', 'Bẫy Cơm Dẻo', 'Khiên Hơi Nước', 'Tên Lửa Hơi Nước', 'Viên Cơm Dẻo Khổng Lồ', 'Nổ Áp Suất'],
      choppingBoard: ['Phóng Dao', 'Bẫy Dao Nhà Bếp', 'Khiên Thớt Xoay', 'Lao Tới Bằng Dao', 'Dao Đầu Bếp Khổng Lồ', 'Bão Dao'],
    };
    for (const [id, six] of Object.entries(names)) {
      const { kit, boosted } = tuning.cars[model(id)];
      expect([...kit!, boosted[GIANT], boosted[FAN]].map((skill) => skill.name)).toEqual(six);
      // The strong trap, shield and move are the same skill with rage in it.
      for (const slot of [TRAP, DEFENSE, MOVE]) expect(boosted[KINDS.indexOf(SLOTS[slot] as 'trap')].name).toBe(`${kit![slot].name} (Nộ)`);
    }
    expect(tuning.items.map((item) => item.name)).toEqual(['Nộ Cấp 1', 'Trap Khổng Lồ', 'Khiên Vàng', 'Siêu Tốc', 'Nộ Cấp 2']);
  });

  it('[S15] every one of the nine shoots, lays a trap, shields itself and gets faster', () => {
    for (const m of NINE) expect(tuning.cars[m].kit!.map((skill) => skill.template), named(m)).toEqual(['gun', 'pool', 'shield', 'sprint']);
  });
});

describe('guns', () => {
  it.each(EACH)('[S16] %s: as many shots as its card says, that far apart, that often, for that much', (_, m) => {
    const { shots, shotGap, cooldown, damage, spread = 0 } = own<GunSkill>(m, ATTACK);
    const s = new Stage([[m, 0, 0], [TOILET, 0, 9]]);
    const at: number[] = [];
    for (let i = 0; i < 2 * cooldown + 60; i++) {
      Object.assign(s.car(1), { hp: 100, x: 0, z: 9, vx: 0, vz: 0 });
      aimAt(s, 0, 1);
      for (let n = count(s.run(1, { attack: true }), 'shot'); n > 0; n--) at.push(i);
    }
    const salvo = Array.from({ length: shots }, (_, k) => (spread > 0 ? 0 : k * shotGap));
    expect(at.slice(0, 2 * shots)).toEqual([...salvo, ...salvo.map((t) => t + cooldown)]);
    const hits = s.events.flatMap((e) => (e.type === 'hurt' ? [[e.how, e.amount]] : []));
    expect(hits.length).toBeGreaterThanOrEqual(2 * shots);
    for (const hit of hits) expect(hit).toEqual(['shot', damage]);
  });

  it.each(EACH)('[S16] %s: reaches as far as its card says, and no further', (_, m) => {
    const { range } = own<GunSkill>(m, ATTACK);
    for (const [far, hits] of [[range - 1, true], [range + 3, false]] as const) {
      const s = new Stage([[m, 0, 0], [TOILET, 0, far]]);
      aimAt(s, 0, 1);
      s.run(1, { attack: true });
      s.run(100);
      expect(count(s.events, 'hit') > 0, `at ${far} m`).toBe(hits);
      expect(s.world.projectiles).toEqual([]);
    }
  });

  it('[S16] the eggs of Chảo fly a little apart: all three hit somebody near, and one somebody far away', () => {
    const hits = [10, 30].map((z) => {
      const s = new Stage([[PAN, 0, 0], [TOILET, 0, z]]);
      aimAt(s, 0, 1);
      s.run(1, { attack: true });
      s.run(60);
      return count(s.events, 'hit');
    });
    expect(hits).toEqual([3, 1]);
  });

  it('[S16] the water of Lavabo and the toast of Lò Nướng push whoever they hit, the lighter the further', () => {
    for (const m of [LAVABO, TOASTER]) {
      const pushed = [LAVABO, FRIDGE].map((other) => {
        const s = new Stage([[m, 0, 0], [other, 0, 10]]);
        aimAt(s, 0, 1);
        s.run(1, { attack: true });
        s.until(() => count(s.events, 'hit') > 0);
        expect(s.car(1)).toMatchObject({ slipTime: 0, effects: [] }); // its driver keeps control
        return s.car(1).vz;
      });
      expect(pushed[0]).toBeGreaterThan(1);
      expect(pushed[0] / pushed[1]).toBeCloseTo(tuning.cars[FRIDGE].mass / tuning.cars[LAVABO].mass, 0);
    }
    for (const m of [PAN, FRIDGE, WASHER, MICROWAVE, COOKER, BLENDER, BOARD]) expect(own<GunSkill>(m, ATTACK).push).toBeUndefined();
  });

  it('[S16] Thớt hits hardest and reaches least, and Lò Nướng reaches furthest', () => {
    const guns = NINE.map((m) => [m, own<GunSkill>(m, ATTACK)] as const);
    const by = (what: (g: GunSkill) => number) => [...guns].sort((a, b) => what(b[1]) - what(a[1])).map(([m]) => m);
    expect(by((g) => g.damage)[0]).toBe(BOARD);
    expect(by((g) => g.range)[0]).toBe(TOASTER);
    expect(by((g) => g.range).at(-1)).toBe(BOARD);
  });
});

describe('traps: a shot carries them, and they open where it ends', () => {
  const { seedRange, seedDamage } = tuning.rules;
  /** A trap opens this far back from whatever its shot has run into. */
  const BACK = 0.4;
  const seedAt = (x: number, y: number, z: number): Seed => ({ id: 500, owner: 0, model: PAN, strong: false, x, y, z, dx: 0, dy: -1, dz: 0 });

  it.each(EACH)('[S20] %s: a small shot leaves the way the driver aims, and nothing opens before it has come down', (_, m) => {
    const s = new Stage([[m, 3, -4], [TOILET, 60, 60]]);
    Object.assign(s.car(0), { aimYaw: 2, aimPitch: 0.1 });
    const events = s.run(1, { trap: true });
    const [seed] = s.world.projectiles;
    expect(seed).toMatchObject({ owner: 0, model: m, thing: SEED });
    expect(Math.atan2(seed.dx, seed.dz)).toBeCloseTo(2, 9);
    expect(events.filter((e) => e.type === 'sown')).toEqual([{ type: 'sown', car: 0, shot: seed.id }]);
    expect([count(events, 'shot'), count(events, 'laid'), s.world.pools.length]).toEqual([0, 0, 0]); // no attack, and no trap yet
    expect(s.car(0).slots[TRAP].wait).toBe(own<PoolSkill>(m, TRAP).cooldown);

    // Up into the air: it flies as far as it can, and the trap opens on the ground below the end of that.
    s.until(() => s.world.pools.length > 0);
    const far = (seedRange - BACK) * Math.cos(0.1);
    const [p] = s.world.pools;
    expect(p).toMatchObject({ id: seed.id + MAX_CARS, owner: 0, model: m, slot: TRAP, strong: false, y: 0, age: 0 });
    expect(p.x).toBeCloseTo(3 + Math.sin(2) * far, 6);
    expect(p.z).toBeCloseTo(-4 + Math.cos(2) * far, 6);
    expect(s.events.filter((e) => e.type === 'laid')).toEqual([{ type: 'laid', car: 0, pool: p.id, shot: seed.id, model: m, strong: false, x: p.x, y: 0, z: p.z }]);
    expect([count(s.events, 'spent'), s.world.projectiles.length]).toEqual([1, 0]);
  });

  it('[S20] where the shot ends, there it opens: at the foot of a wall, on the ground it is aimed at, below the end of a flight', () => {
    const wall = openField([{ kind: 'box', x: 0, z: 8, width: 40, length: 1, height: 6 }]);
    const high = muzzleHeight(tuning.cars[PAN]);
    const cases = [
      [wall, 0, 'spark', 7.5 - BACK],
      [flat, -0.4, 'spark', high / Math.tan(0.4) - BACK * Math.cos(0.4)],
      [flat, 0.3, 'spent', (seedRange - BACK) * Math.cos(0.3)],
    ] as const;
    for (const [arena, pitch, end, z] of cases) {
      const s = new Stage([[PAN, 0, 0], [TOILET, 60, 60]], arena);
      s.car(0).aimPitch = pitch;
      s.tap(0, 'trap');
      s.run(90);
      expect([count(s.events, end), count(s.events, 'laid'), s.world.pools.length], end).toEqual([1, 1, 1]);
      const [p] = s.world.pools;
      expect([Math.abs(p.x), p.y]).toEqual([0, 0]);
      expect(p.z).toBeCloseTo(z, 3);
      expect(p.age).toBeLessThan(90); // it has been spreading since it came down, not since it was fired
    }
  });

  it.each(EACH)('[S20] %s: on a car it opens under that car and at once, so whoever is hit is in it', (_, m) => {
    const s = new Stage([[m, 0, 0], [TOILET, 2, 15]]);
    aimAt(s, 0, 1);
    s.tap(0, 'trap');
    s.until(() => s.world.pools.length > 0);
    const [p] = s.world.pools;
    expect(p).toMatchObject({ x: 2, y: 0, z: 15, age: SPREAD });
    expect(reachOf(p, tuning)).toBe(own<PoolSkill>(m, TRAP).radius);
    expect(s.events.filter((e) => e.type === 'hurt')).toMatchObject([{ car: 1, by: 0, how: 'shot', amount: seedDamage }]);
    expect(s.car(1).effects.length + s.car(1).slipTime).toBe(0);
    s.run(1);
    expect(s.car(1).effects.length + s.car(1).slipTime, 'the trap has it').toBeGreaterThan(0);
  });

  it('[S20] it lies on what is below: the bridge a car stands on or flies over, the ground under a bridge, the ground below a car in the air', () => {
    const bridge = openField([{ kind: 'bridge', x: 0, z: 20, width: 8, length: 12, height: 4.6, thick: 0.6, rampAngle: 24.5 }]);
    const s = new Stage([[PAN, 0, 0], [TOILET, 0, 20]], bridge);
    const lands = (seed: Seed, hit: Partial<CarState> | null, arena = bridge): Pool => {
      if (hit) Object.assign(s.car(1), hit);
      openTrap(s.world, seed, hit ? s.car(1) : null, arena, tuning, []);
      return s.world.pools.at(-1)!;
    };
    expect(lands(seedAt(0, 5, 19), { y: 4.6, grounded: true })).toMatchObject({ x: 0, y: 4.6, z: 20 });
    expect(lands(seedAt(0, 9, 19), { y: 8, grounded: false }).y).toBeCloseTo(4.6, 6);
    expect(lands(seedAt(0, 6, 19), { y: 6, grounded: false }, flat).y).toBe(0);
    expect(lands(seedAt(0, 4.6, 20), null).y).toBeCloseTo(4.6, 6);
    expect(lands(seedAt(0, 0, 20), null).y).toBe(0);
  });

  it('[S20] on the ground it spreads within 0.35 s, lies there as long as its card says, and does nothing to its owner', () => {
    for (const m of NINE) {
      const { radius, life } = own<PoolSkill>(m, TRAP);
      const s = new Stage([[m, 0, 0]]);
      s.car(0).aimPitch = -1; // right in front of its own wheels
      s.tap(0, 'trap');
      s.until(() => s.world.pools.length > 0);
      const [p] = s.world.pools;
      const reach = [reachOf(p, tuning)];
      for (let i = 0; i < SPREAD; i++) {
        s.run(1);
        reach.push(reachOf(p, tuning));
      }
      expect(reach[0]).toBe(0);
      expect(reach.at(-1)).toBe(radius);
      for (let i = 1; i < reach.length; i++) expect(reach[i]).toBeGreaterThan(reach[i - 1]);
      expect(inPool(p, s.car(0), tuning), named(m)).toBe(true);
      s.run(life - SPREAD);
      expect(s.world.pools, named(m)).toEqual([p]);
      s.run(1);
      expect(s.world.pools).toEqual([]);
      expect(s.car(0)).toMatchObject({ hp: spec(s.car(0)).hp, effects: [], slipTime: 0, x: 0, z: 0 });
    }
  });

  it('[S20] nobody has more than two of them, and the oldest goes first', () => {
    const s = new Stage([[PAN, 0, 0], [BOARD, 40, 0]]);
    throwTrap(s, 1, 40, 10);
    const ids: number[] = [];
    for (let i = 0; i < 3; i++) {
      s.car(0).slots[TRAP].wait = 0;
      ids.push(throwTrap(s, 0, 10 * i - 10, 12).id);
    }
    expect(s.world.pools.filter((p) => p.owner === 0).map((p) => p.id)).toEqual(ids.slice(1));
    expect(s.world.pools.filter((p) => p.owner === 1)).toHaveLength(1);
  });

  it('[S20] its number is the one after its shot, whatever else the car fires while that is on its way', () => {
    const s = new Stage([[BLENDER, 0, 0]]);
    s.car(0).aimPitch = 0.2;
    const [sown] = s.run(1, { trap: true }).flatMap((e) => (e.type === 'sown' ? [e] : []));
    s.until(() => s.world.pools.length > 0, { attack: true });
    const shots = s.events.flatMap((e) => (e.type === 'shot' ? [e.shot] : []));
    expect(shots.length).toBeGreaterThan(2);
    expect(s.world.pools[0].id).toBe(sown.shot + MAX_CARS);
    expect(shots).not.toContain(s.world.pools[0].id);
  });

  it('[S20] a shield that stops its shot stops the trap, and one that turns shots aside sends the trap somewhere else', () => {
    const s = new Stage([[LAVABO, 0, 0], [PAN, 0, 15, Math.PI]]);
    aimAt(s, 0, 1);
    s.tap(1, 'defense');
    s.tap(0, 'trap');
    s.run(90);
    expect([count(s.events, 'stopped'), count(s.events, 'laid'), s.world.pools.length]).toEqual([1, 0, 0]);
    expect(s.car(1)).toMatchObject({ hp: spec(s.car(1)).hp });

    const t = new Stage([[LAVABO, 0, 0], [COOKER, 0, 15]]);
    aimAt(t, 0, 1);
    t.tap(1, 'defense');
    t.tap(0, 'trap');
    t.run(90);
    expect([count(t.events, 'glanced'), count(t.events, 'laid'), t.world.pools.length]).toEqual([1, 1, 1]);
    const [p] = t.world.pools;
    expect(Math.hypot(p.x, p.z - 15)).toBeGreaterThan(10);
    expect(t.car(1)).toMatchObject({ hp: spec(t.car(1)).hp, effects: [expect.objectContaining({ kind: 'shield' })] });
  });

  it('[S20] it opens where its shot sets off a mine, and whether its owner is still there makes no difference', () => {
    const s = new Stage([[PAN, 0, 0], [TOILET, 60, 60]]);
    lay(s, { owner: 1, z: 12 });
    aimTo(s, 0, 0, 0.5, 12);
    s.tap(0, 'trap');
    s.run(30);
    expect([count(s.events, 'mineBurst'), s.world.mines.length, s.world.pools.length]).toEqual([1, 0, 1]);
    expect(s.world.pools[0].z).toBeGreaterThan(10);
    expect(s.world.pools[0].z).toBeLessThan(12);

    const t = new Stage([[PAN, 0, 0], [TOILET, 0, 20]]);
    aimAt(t, 0, 1);
    t.tap(0, 'trap');
    t.car(0).hp = 0;
    t.until(() => t.world.pools.length > 0);
    expect(t.car(0).alive).toBe(false);
    t.run(2);
    expect(has(t.car(1), 'slow')).toBe(true);
    expect(strongest(t.car(1), 'slow')).toMatchObject({ by: 0 });
  });

  it('[S20] the wheels have to get into it: not a car in the air, nor one on a bridge above, nor one that only leans over the edge', () => {
    const inside = (x: number, more: object = {}) => {
      const s = new Stage([[PAN, 80, 80], [TOILET, x, 0]]);
      trap(s, PAN);
      Object.assign(s.car(1), more);
      s.run(1);
      return has(s.car(1), 'slow');
    };
    const { radius } = own<PoolSkill>(PAN, TRAP);
    const wheels = 0.6 * tuning.cars[TOILET].radius;
    expect(inside(radius + wheels - 0.05)).toBe(true);
    expect(inside(radius + wheels + 0.05)).toBe(false);
    expect(inside(0, { y: 1, grounded: false })).toBe(false);
    const s = new Stage([[PAN, 80, 80], [TOILET, 0, 0]], openField([{ kind: 'bridge', x: 0, z: 0, width: 8, length: 12, height: 4.6, thick: 0.6, rampAngle: 24.5 }]));
    trap(s, PAN);
    s.car(1).y = 4.6;
    s.run(5);
    expect(s.car(1)).toMatchObject({ grounded: true, effects: [] });
  });
});

describe('what each trap does', () => {
  /** Drive through the trap of `m` at the origin, from 12 m before it. Returns the stage when the car is out again, or the time is up. */
  function through(m: number, more: Partial<Pool> = {}, seconds = 4): { s: Stage; slowest: number; time: number } {
    const s = new Stage([[m, 80, 80], [TOILET, 0, -12]]);
    trap(s, m, more);
    s.car(1).vz = 18;
    let slowest = Infinity;
    let time = 0;
    for (; s.car(1).z < 12 && time < seconds * 60; time++) {
      s.run(1, {}, { throttle: 1 });
      slowest = Math.min(slowest, groundSpeed(s.car(1)));
    }
    return { s, slowest, time };
  }

  it('[S21] Chảo, oil: 40% slower in it, and for a moment after it', () => {
    const { slow, slowTime, slip } = own<PoolSkill>(PAN, TRAP);
    const s = new Stage([[PAN, 80, 80], [TOILET, 0, 0]]);
    trap(s, PAN);
    s.run(20, {}, { throttle: 1, steer: 1 });
    expect(strongest(s.car(1), 'slow')).toMatchObject({ amount: slow, by: 0 });
    expect(slow).toBe(0.4);
    expect([lost(s, 1), s.car(1).slipTime]).toEqual([0, 0]); // the tyres still hold
    expect(slip).toBeUndefined();
    pin(s, 1, 30, 0);
    expect(s.until(() => !has(s.car(1), 'slow'))).toBe(slowTime);
    expect(through(PAN).slowest).toBeLessThan(0.65 * 18);
  });

  it('[S21] Lavabo, dirty dishes: whoever drives in is rooted, cannot drive for a while, and then gets out', () => {
    const { root } = own<PoolSkill>(LAVABO, TRAP);
    const { s, slowest } = through(LAVABO);
    expect(slowest).toBe(0);
    const caught = s.events.filter((e) => e.type === 'caught');
    expect(caught).toMatchObject([{ car: 1, by: 0, pool: PLAIN_POOL.id }]);
    expect(s.car(1).z).toBeGreaterThan(11.9); // the dishes do not hold it a second time right away
    expect(lost(s, 1)).toBe(0);

    const t = new Stage([[LAVABO, 80, 80], [TOILET, 0, 0]]);
    trap(t, LAVABO);
    t.run(1);
    expect(strongest(t.car(1), 'root')).toMatchObject({ by: 0 });
    let still = 0;
    while (has(t.car(1), 'root')) {
      t.run(1, {}, { throttle: 1 });
      still++;
      if (has(t.car(1), 'root')) expect(groundSpeed(t.car(1))).toBe(0);
    }
    expect(still).toBe(root);
  });

  it('[S21] Tủ Lạnh, ice: no slower, but it slides and hardly turns', () => {
    const { slip } = own<PoolSkill>(FRIDGE, TRAP);
    const turned = [false, true].map((icy) => {
      const s = new Stage([[FRIDGE, 80, 80], [TOILET, 0, -8]]);
      if (icy) trap(s, FRIDGE);
      s.car(1).vz = 18;
      s.run(45, {}, { throttle: 1, steer: 1 });
      expect(s.car(1)).toMatchObject({ hp: 100, effects: [] }); // it is no control, and it does not hurt
      return Math.atan2(s.car(1).vx, s.car(1).vz);
    });
    expect(turned[1]).toBeLessThan(0.7 * turned[0]);
    const s = new Stage([[FRIDGE, 80, 80], [TOILET, 0, 0]]);
    trap(s, FRIDGE);
    s.run(1);
    expect(s.car(1).slipTime).toBe(slip);
  });

  it('[S21] Máy Giặt, suds: slower and sliding', () => {
    const { slow } = own<PoolSkill>(WASHER, TRAP);
    const s = new Stage([[WASHER, 80, 80], [TOILET, 0, 0]]);
    trap(s, WASHER);
    s.run(1);
    expect(strongest(s.car(1), 'slow')?.amount).toBe(slow);
    expect(s.car(1).slipTime).toBeGreaterThan(0);
    expect(controlFree(s)).toBe(true);
  });
  const controlFree = (s: Stage) => !['root', 'freeze', 'spin', 'launch'].some((kind) => has(s.car(1), kind as 'root'));

  it('[S21] Lò Vi Sóng, heat: damage for as long as somebody is in it, and a moment longer', () => {
    const { burn = 0, burnTime = 0 } = own<PoolSkill>(MICROWAVE, TRAP);
    const s = new Stage([[MICROWAVE, 80, 80], [FRIDGE, 0, 0]]);
    trap(s, MICROWAVE);
    s.run(181);
    expect(Math.abs(lost(s, 1) - 3 * burn)).toBeLessThanOrEqual(burn / 2 + 1e-9);
    expect(s.events.filter((e) => e.type === 'hurt').every((e) => e.type === 'hurt' && e.how === 'burn' && e.by === 0)).toBe(true);
    pin(s, 1, 30, 0);
    const before = lost(s, 1);
    s.run(300);
    expect(lost(s, 1) - before).toBeLessThanOrEqual((burn * burnTime) / 60 + burn / 2 + 1e-9);
    expect(lost(s, 1)).toBeGreaterThan(before);
  });

  it('[S21] Lò Nướng, butter: it turns around once, whatever its driver does, and slides on', () => {
    const { spin } = own<PoolSkill>(TOASTER, TRAP);
    const s = new Stage([[TOASTER, 80, 80], [TOILET, 0, 0]]);
    trap(s, TOASTER);
    s.run(1);
    expect(strongest(s.car(1), 'spin')).toMatchObject({ by: 0 });
    const { yaw } = s.car(1);
    pin(s, 1, 30, 0); // out of it, so that only the spin is left
    const ticks = s.until(() => !has(s.car(1), 'spin'), {}, { steer: -1, throttle: 1 });
    expect(ticks).toBe(spin);
    expect(s.car(1).yaw - yaw).toBeCloseTo(2 * Math.PI, 5);
    expect(s.car(1).slipTime).toBeGreaterThan(0);
    expect(count(s.events, 'caught')).toBe(1);
  });

  it('[S21] Máy Xay, vortex: pulls everybody to its middle and slows them, and a car flat out gets away', () => {
    const { pull = 0, radius } = own<PoolSkill>(BLENDER, TRAP);
    const s = new Stage([[BLENDER, 80, 80], [TOILET, radius, 0]]);
    trap(s, BLENDER);
    s.run(30);
    expect(s.car(1).x).toBeCloseTo(radius - pull / 2, 5);
    expect(has(s.car(1), 'slow')).toBe(true);
    s.run(60);
    expect(s.car(1)).toMatchObject({ x: expect.closeTo(0, 5), hp: 100 }); // to the middle, and not past it
    const { time } = through(BLENDER, { x: 2 });
    expect(time).toBeLessThan(3 * 60);
  });

  it('[S21] Nồi Cơm, sticky rice: the slowest of all of them, with nothing else', () => {
    const { slow = 0, slowTime } = own<PoolSkill>(COOKER, TRAP);
    for (const m of NINE) if (m !== COOKER) expect(own<PoolSkill>(m, TRAP).slow ?? 0).toBeLessThan(slow);
    const s = new Stage([[COOKER, 80, 80], [TOILET, 0, 0]]);
    trap(s, COOKER);
    s.run(1);
    expect(s.car(1)).toMatchObject({ slipTime: 0, effects: [{ kind: 'slow', amount: slow, time: slowTime, by: 0 }] });
  });

  it('[S21] Thớt, knives: they jump at whoever drives in, hurt and slow them, and need a while until the next time', () => {
    const { stab, stabGap = 0, slow } = own<PoolSkill>(BOARD, TRAP);
    const s = new Stage([[BOARD, 80, 80], [TOILET, 30, 0]]);
    const p = trap(s, BOARD);
    s.run(100);
    expect(count(s.events, 'stab')).toBe(0); // they wait for somebody
    pin(s, 1, 0, 0);
    const at: number[] = [];
    for (let i = 0; i < 2 * stabGap + 10; i++) {
      pin(s, 1, 0, 0);
      if (count(s.run(1), 'stab')) at.push(i);
    }
    expect(at).toEqual([0, stabGap, 2 * stabGap]);
    expect(lost(s, 1)).toBe(3 * stab!);
    expect(s.events.find((e) => e.type === 'hurt')).toMatchObject({ how: 'stab', by: 0, car: 1 });
    expect(strongest(s.car(1), 'slow')?.amount).toBe(slow);
    expect(s.events.find((e) => e.type === 'stab')).toMatchObject({ pool: p.id, owner: 0, x: 0, z: 0 });
  });

  it('[S21] nothing that cannot be hurt is caught, slowed, burnt or stabbed in any of them', () => {
    for (const m of NINE) {
      const s = new Stage([[m, 80, 80], [TOILET, 0, 0]]);
      trap(s, m);
      give(s.car(1), 'invulnerable', 1e6);
      s.run(60);
      expect(s.car(1).hp, named(m)).toBe(100);
      expect(s.car(1).effects.map((e) => e.kind)).toEqual(['invulnerable']);
    }
  });

  it('[S21] a trap knows what it is made of from the car model, whatever its owner drives by now', () => {
    const s = new Stage([[PAN, 0, 0], [TOILET, 60, 0]]);
    s.tap(0, 'trap');
    s.car(0).model = BOARD; // while its shot is still on its way
    s.until(() => s.world.pools.length > 0);
    expect(sourceOf(s.world.pools[0], tuning)).toBe(own(PAN, TRAP));
  });
});

describe('shields', () => {
  /** Car 0 puts its shield up. */
  function behind(m: number, others: Others = [[TOILET, 60, 60]]): Stage {
    const s = new Stage([[m, 0, 0], ...others]);
    s.tap(0, 'defense');
    return s;
  }

  it.each([PAN, MICROWAVE, BOARD].map((m) => [named(m), m] as const))('[S23] %s: something stands in front of it and stops shots from there, but not from behind', (_, m) => {
    const { angle = 0 } = own<ShieldSkill>(m, DEFENSE);
    expect(angle).toBeLessThan(Math.PI / 2);
    for (const [from, stops] of [[0, true], [angle - 0.05, true], [-angle + 0.05, true], [angle + 0.05, false], [Math.PI, false]] as const) {
      const s = behind(m);
      const events = shoot(s, from);
      expect(count(events, 'stopped'), `from ${from}`).toBe(stops ? 1 : 0);
      expect(lost(s, 0)).toBe(stops ? 0 : 5);
    }
    // It turns with the car.
    const s = behind(m);
    s.car(0).yaw = Math.PI;
    shoot(s, Math.PI);
    expect(lost(s, 0)).toBe(0);
  });

  it('[S23] Lavabo and Máy Xay: all around the car, but not for long', () => {
    for (const m of [LAVABO, BLENDER]) {
      const s = behind(m);
      for (const from of [0, 1.5, 3, -1.5]) shoot(s, from);
      expect(lost(s, 0)).toBe(0);
      expect(s.events.filter((e) => e.type === 'stopped')).toHaveLength(4);
      expect(own<ShieldSkill>(m, DEFENSE).duration).toBeLessThan(own<ShieldSkill>(PAN, DEFENSE).duration);
    }
  });

  it('[S23] Tủ Lạnh and Lò Nướng: ice and crust take damage for the car, of any kind, until they break', () => {
    for (const m of [FRIDGE, TOASTER]) {
      const { absorb = 0 } = own<ShieldSkill>(m, DEFENSE);
      const s = behind(m);
      shoot(s);
      expect(lost(s, 0)).toBe(0);
      expect(s.events.find((e) => e.type === 'absorbed')).toMatchObject({ car: 0, by: 1, left: absorb - 5 });
      lay(s, { owner: 1, damage: absorb, root: 0 });
      s.run(1);
      expect(lost(s, 0)).toBe(5); // the rest goes through
      expect(has(s.car(0), 'shield')).toBe(false);
      expect(s.car(0).slots[DEFENSE]).toMatchObject({ active: 0, wait: own<ShieldSkill>(m, DEFENSE).cooldown });
      shoot(s);
      expect(lost(s, 0)).toBe(10);
    }
  });

  it('[S23] Máy Giặt: the whirl takes away the same share of every damage', () => {
    const { cut = 0 } = own<ShieldSkill>(WASHER, DEFENSE);
    const s = behind(WASHER);
    shoot(s, 2);
    expect(lost(s, 0)).toBeCloseTo(5 * (1 - cut), 9);
    lay(s, { owner: 1, damage: 20, root: 0 });
    s.run(1);
    expect(lost(s, 0)).toBeCloseTo(25 * (1 - cut), 9);
    expect(count(s.events, 'hit')).toBe(1); // it does not stop them
  });

  it('[S23] Nồi Cơm: steam turns shots away, and they fly on: somewhere else, and still as shots of whoever fired them', () => {
    for (const from of [0, 0.7, 2, -2.5]) {
      const s = behind(COOKER);
      const events = shoot(s, from);
      expect(events.filter((e) => e.type === 'glanced')).toMatchObject([{ car: 0, by: 1 }]);
      const [p] = s.world.projectiles;
      expect(p).toMatchObject({ owner: 1, damage: 5, speed: 120 });
      s.run(30);
      expect(lost(s, 0)).toBe(0);
      expect(Math.hypot(p.x, p.z)).toBeGreaterThan(10); // away from the car, not through it
      expect(p.dy).toBeGreaterThan(0);
    }
    // Whoever is in the way of it then gets it after all.
    const s = behind(COOKER, [[TOILET, 60, 60], [TOILET, -60, 60]]);
    shoot(s);
    const [p] = s.world.projectiles;
    Object.assign(s.car(2), { x: p.x + p.dx * 5, y: p.y, z: p.z + p.dz * 5, grounded: false }); // it goes up a little, over the heads of those close by
    s.run(10);
    expect(lost(s, 2)).toBe(5);
  });

  it.each(EACH)('[S23] %s: it is up for as long as its card says, and the wait begins when it is over', (_, m) => {
    const { duration, cooldown } = own<ShieldSkill>(m, DEFENSE);
    const s = new Stage([[m, 0, 0]]);
    s.run(1, { defense: true });
    expect(has(s.car(0), 'shield')).toBe(true);
    s.run(duration - 1, { defense: true });
    expect(s.car(0).slots[DEFENSE]).toMatchObject({ active: duration, wait: 0 });
    s.run(1, { defense: true });
    expect(s.car(0)).toMatchObject({ effects: [] });
    expect(s.car(0).slots[DEFENSE]).toMatchObject({ active: 0, wait: cooldown });
    expect(s.events.filter((e) => e.type === 'skill').map((e) => e.on)).toEqual([true, false]);
    expect(count(s.events, 'blast')).toBe(0); // it only bursts with an item
  });

  it('[S23] a giant thing breaks on a shield without harm to the car behind it, but the one next to it is not safe', () => {
    for (const m of [PAN, LAVABO, BLENDER, MICROWAVE, BOARD]) {
      const s = behind(m, [[TOILET, 0, 14, Math.PI], [TOILET, 3.5, 0]]);
      Object.assign(s.car(1).slots[ATTACK], { boost: 60, kind: GIANT });
      aimAt(s, 1, 0);
      s.run(1, {}, { attack: true });
      s.run(40);
      expect(s.events.filter((e) => e.type === 'smash' || e.type === 'blocked'), named(m)).toMatchObject([{ car: -1, by: 1 }, { type: 'blocked', car: 0, by: 1 }]);
      expect([lost(s, 0), groundSpeed(s.car(0))]).toEqual([0, 0]);
      expect(lost(s, 2)).toBe((tuning.cars[TOILET].boosted[GIANT] as HurlSkill).blast.splash);
    }
  });

  it('[S23] stops a mine that is flying at it too, and nothing of it is left', () => {
    for (const m of [PAN, LAVABO, COOKER]) {
      const s = behind(m, [[TOILET, 0, 14, Math.PI]]);
      aimAt(s, 1, 0);
      s.tap(1, 'trap');
      s.run(40);
      expect(s.world.mines).toEqual([]);
      expect(count(s.events, 'mineBurst')).toBe(0);
      expect(count(s.events, 'stopped')).toBe(1);
      expect(s.car(0)).toMatchObject({ hp: spec(s.car(0)).hp });
      expect(has(s.car(0), 'root')).toBe(false);
    }
  });
});

describe('getting faster', () => {
  it.each(EACH)('[S25] %s: that many times its top speed, for so long, and nothing stays on the ground', (_, m) => {
    const { speed, duration, cooldown } = own<SprintSkill>(m, MOVE);
    const s = new Stage([[m, 0, 0]]);
    s.car(0).vz = spec(s.car(0)).topSpeed;
    s.tap(0, 'move');
    s.run(duration - 2, { throttle: 1 });
    expect(groundSpeed(s.car(0)) / spec(s.car(0)).topSpeed).toBeCloseTo(speed, 1);
    s.run(1, { throttle: 1 });
    expect(s.car(0).slots[MOVE]).toMatchObject({ active: 0, wait: cooldown });
    expect(s.car(0).effects).toEqual([]);
    expect(s.world.pools).toEqual([]);
    expect(speed).toBeGreaterThan(1.5);
  });
});

describe('every kit', () => {
  it.each(EACH)('[S30] %s: its own skills never stand in the way of each other', (_, m) => {
    const s = new Stage([[m, 0, 0]]);
    const events = s.run(1, { attack: true, trap: true, defense: true, move: true });
    expect([count(events, 'shot') > 0, count(events, 'sown'), count(events, 'skill')]).toEqual([true, 1, 2]);
    expect(has(s.car(0), 'shield') && has(s.car(0), 'speed')).toBe(true);
  });

  it('[S30] ice stops all four of them, held wheels only the move, and a shove none', () => {
    for (const m of NINE) {
      const press = (prepare: (s: Stage) => void) => {
        const s = new Stage([[m, 0, 0]]);
        prepare(s);
        s.run(1, { attack: true, trap: true, defense: true, move: true });
        return SLOTS.map((_, i) => s.car(0).slots[i].wait > 0 || s.car(0).slots[i].active > 0);
      };
      expect(press((s) => control(s.car(0), 'freeze', 60, -1))).toEqual([false, false, false, false]);
      expect(press((s) => control(s.car(0), 'root', 60, -1))).toEqual([true, true, true, false]);
      expect(press((s) => control(s.car(0), 'spin', 60, -1))).toEqual([true, true, true, true]);
      expect(press((s) => launch(s.car(0), 1, -1, flat, tuning))).toEqual([true, true, true, true]);
      expect(press((s) => impulse(s.car(0), 10, 0, 0, 30, tuning))).toEqual([true, true, true, true]);
    }
  });

  it('[S30] every card says what its numbers do, and no number is left out by mistake', () => {
    for (const { name, kit, boosted } of tuning.cars) {
      for (const skill of [...kit!, ...boosted]) {
        expect(skill.text.length, `${name}: ${skill.name}`).toBeGreaterThan(15);
        expect(skill.text.length, `${name}: ${skill.name}`).toBeLessThan(96);
        if (skill.template !== 'shield') continue;
        // A shield does something about shots in exactly one way, and not two that get in each other's way.
        expect([skill.angle, skill.radius, skill.absorb, skill.cut].filter(Boolean).length, skill.name).toBeGreaterThan(0);
        expect(skill.radius && skill.angle, skill.name).toBeFalsy();
        expect([skill.absorb, skill.gain, skill.vent].filter(Boolean).length, skill.name).toBeLessThan(2);
        if (skill.gain) expect(skill.most).toBeGreaterThan(0);
        if (skill.mirror) expect(skill.radius).toBeUndefined();
      }
    }
  });
});
