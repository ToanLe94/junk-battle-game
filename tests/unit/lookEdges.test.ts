import { describe, expect, it } from 'vitest';
import { groundAt } from '../../src/game/arena';
import { DEFENSE, FAN, MOVE } from '../../src/game/tuning';
import { EGG_BITS, FRUIT, SMOKE, SPARK, WATER, rgb } from '../../src/render/palette';
import { aimTo, flat, openField, ticksUntil, tuning } from './helpers';
import { BLENDER, BOARD, COOKER, FRIDGE, LAGS, LAVABO, MICROWAVE, PAN, TOILET, WASHER, apart } from './nine';
import { topOf, type Drawn } from './paper';
import { Show, near, puffs, stuck } from './show';

// The pictures of what happens now and then: a nose to a wall, a gun that points to the ground, a trail up a hill, a car that is
// knocked out in the middle of it. The numbers in brackets are criteria in design/systems/effects.md, section 9.

const gusts = (drawn: Drawn[]) => drawn.filter((d) => d.shape === 'gush' || d.shape === 'gale');
/** Where the end of something long and straight is. */
const endOf = (d: Drawn) => {
  const [x, y, z] = topOf(d);
  return { x: d.x + x * d.height, y: d.y + y * d.height, z: d.z + z * d.height };
};
/** Car 0 with the item for Nộ Cấp 2, and the others. */
function raging(car: number, others: [number, number, number][] = [], arena = flat): Show {
  const show = new Show([[car, 0, 0], ...others], arena);
  show.give(0, FAN);
  return show;
}

describe('shots', () => {
  it('[E22] the shot that opens a trap stays one, also when it is gone on its very first tick', () => {
    const near = tuning.cars[PAN].radius + tuning.cars[TOILET].radius;
    const show = new Show([[PAN, 0, 0], [TOILET, 0, near]]);
    const types = show.run(1, { trap: true }).map((e) => e.type);
    expect(types).toEqual(expect.arrayContaining(['sown', 'hit', 'laid']));
    const egg = EGG_BITS.map(rgb);
    expect(show.all('drop').filter((d) => egg.includes(d.color as (typeof egg)[number]))).toEqual([]);
    show.run(6);
    expect(stuck(show, 1)).toEqual([]); // no yolk on the car
  });

  it('[E26] one that glances off goes on from where the shield is, without a jump', () => {
    const show = new Show([[TOILET, 0, 0], [WASHER, 0, 12]]);
    show.give(1, DEFENSE);
    show.run(1, {}, { defense: true });
    show.run(4);
    aimTo(show.stage, 0, 0.6, 1.5, 12);
    const events = show.run(1, { attack: true });
    ticksUntil(() => events.some((e) => e.type === 'glanced'), () => events.push(...show.run(1)), 30);
    const [p] = show.world.projectiles;
    expect(p.flown).toBeLessThan(12); // it would still be on its way from the barrel to its line
    for (const lag of LAGS) {
      const at = { x: p.x - p.dx * p.speed * lag, y: p.y - p.dy * p.speed * lag, z: p.z - p.dz * p.speed * lag };
      expect(show.lasting(lag).filter((d) => d.shape === 'poo' && apart(d, at) < 1e-9)).toHaveLength(1);
    }
  });

  it('[E19] what flies out of a barrel rides along with a fast car', () => {
    const show = new Show([[PAN, -60, 0, Math.PI / 2]]);
    const car = show.car(0);
    const drive = () => Object.assign(car, { vx: 30, vz: 0, aimYaw: Math.PI / 2 });
    drive();
    show.run(1, { attack: true });
    for (let i = 0; i < 7; i++) {
      drive();
      show.run(1);
    }
    const smoke = show.draw().filter((d) => d.color === rgb(SMOKE) && d.y > 2);
    expect(smoke.length).toBeGreaterThan(0);
    for (const d of smoke) expect(d.x - car.x).toBeGreaterThan(-1);
  });

  it('[E19] the barrel of a shot is forgotten when the shot is gone', () => {
    const show = new Show([[TOILET, 0, 0]]);
    show.run(120, { attack: true });
    ticksUntil(() => show.world.projectiles.length === 0, () => show.run(1));
    expect(show['battle']['shots']['starts'].size).toBe(0);
  });

  it('[E5] a plunger drips on its way', () => {
    const show = new Show([[TOILET, 0, 0]]);
    aimTo(show.stage, 0, 0, 0, 25);
    show.run(1, { trap: true });
    let most = 0;
    ticksUntil(() => !show.world.mines.some((m) => m.flying), () => {
      show.run(1);
      const [m] = show.world.mines;
      // Behind it, and not at the gun where it has just been thrown
      if (m.z > 10) most = Math.max(most, show.draw().filter((d) => d.shape === 'drop' && d.z > 8 && d.z < m.z && Math.abs(d.x) < 1.5 && d.y > 0.3).length);
    });
    expect(most).toBeGreaterThan(1);
  });
});

describe('cones', () => {
  it('[E21] the flood of Lavabo comes out of its nose', () => {
    const show = raging(LAVABO);
    const nose = { x: 0.3, y: 1.4, z: 1.7 };
    show.views[0].thrower = () => nose;
    show.run(10, { attack: true });
    const all = gusts(show.lasting());
    expect(all.length).toBeGreaterThan(4);
    for (const d of all) expect(apart(d, nose)).toBeLessThan(1e-9);
  });

  it('[E21] with its nose to a wall a car still shows that it fires, and which way', () => {
    // The mouth of the drum is 1.5 m ahead of the middle, and the wall not a hand further.
    const show = raging(WASHER, [], openField([{ kind: 'box', x: 0, z: 2.06, yaw: 0, width: 40, length: 1, height: 12 }] as never));
    show.run(45, { attack: true });
    const all = gusts(show.lasting());
    expect(all.length).toBeGreaterThan(4);
    for (const d of all) expect(topOf(d)[2]).toBeGreaterThan(0.98);
    expect(Math.max(...all.map((d) => d.height))).toBeGreaterThan(0.5);
  });

  it.each([['Lavabo', LAVABO], ['Tủ Lạnh', FRIDGE], ['Lò Vi Sóng', MICROWAVE]])('[E21] of %s that points to the ground runs on over it', (_, car) => {
    const show = raging(car);
    show.car(0).aimPitch = -0.35;
    let lowest = Infinity;
    for (let i = 0; i < 60; i++) {
      show.run(1, { attack: true });
      for (const d of gusts(show.lasting())) lowest = Math.min(lowest, endOf(d).y);
    }
    expect(lowest).toBeGreaterThan(0.2);
    expect(lowest).toBeLessThan(1);
  });

  it('[E21] of a car that is knocked out is over with the car', () => {
    const show = raging(LAVABO, [[TOILET, 0, 12]]);
    show.run(20, { attack: true });
    expect(gusts(show.lasting()).length).toBeGreaterThan(4);
    show.car(0).hp = 1;
    const back = { attack: true };
    aimTo(show.stage, 1, 0, 1.5, 0);
    ticksUntil(() => !show.car(0).alive, () => show.run(1, { attack: true }, back), 60);
    show.run(30, { attack: true });
    expect(show.car(0).alive).toBe(false);
    expect(gusts(show.lasting())).toEqual([]);
  });
});

describe('cars', () => {
  it('[E30] one that is hurt a little many times a second does not blink', () => {
    const show = raging(FRIDGE, [[TOILET, 0, 8]]);
    const hurts = show.run(180, { attack: true }).filter((e) => e.type === 'hurt');
    expect(hurts.length).toBeGreaterThan(15);
    expect(show.flashes[1]).toBeGreaterThan(4);
    expect(show.flashes[1]).toBeLessThan(9);
  });

  it.each([['Máy Xay', BLENDER, FRUIT], ['Bồn Cầu', TOILET, WATER]] as const)('[E27] where the shield of %s throws a car out it lights up, and what it is made of flies off with the car', (_, car, colors) => {
    const close = tuning.cars[car].radius + tuning.cars[LAVABO].radius + 1;
    const show = new Show([[car, 0, 0], [LAVABO, 0, close]]);
    show.give(0, DEFENSE);
    const events = [...show.run(1, { defense: true }), ...show.run(1)];
    const toss = events.find((e) => e.type === 'tossed');
    if (toss?.type !== 'tossed') throw new Error('Nobody was thrown out');
    // Rings that face the way it goes, a splash on the ground under it, and drops that fly on ahead of it.
    const rings = show.all('hoop').filter((d) => apart(d, toss) < 0.05);
    expect(rings.length).toBeGreaterThan(1);
    expect(show.all('splash').filter((d) => near(d, toss, 0.05))).toHaveLength(1);
    show.run(6);
    const drops = show.all('drop').filter((d) => colors.map((c) => rgb(c)).includes(d.color as never));
    expect(drops.filter((d) => d.z > toss.z).length).toBeGreaterThan(8);
    expect(events.some((e) => e.type === 'hurt')).toBe(false);
  });

  it('[E26] the steam of Nồi Cơm Điện is a closed ring around the car; with an item there is more of it, and it closes over the car for everybody but its driver', () => {
    const { height } = tuning.cars[COOKER].size;
    const steam = (me: number, strong: boolean): Drawn[] => {
      const show = new Show([[COOKER, 0, 0], [TOILET, 0, 40]], flat, me);
      if (strong) show.give(0, DEFENSE);
      show.run(1, { defense: true });
      show.run(40);
      return puffs(show).filter((d) => d.width > 0.4);
    };
    /** The puffs together, metres across. */
    const thick = (all: Drawn[]) => all.reduce((sum, d) => sum + d.width, 0);
    for (const strong of [false, true]) {
      // From above, no two of them leave a gap that one could see the car through.
      const low = steam(1, strong).filter((d) => d.y < 0.5 * height).map((d) => ({ a: Math.atan2(d.x, d.z), half: d.width / 2 / Math.hypot(d.x, d.z) })).sort((p, q) => p.a - q.a);
      for (let turn = 0; turn < 36; turn++) {
        const a = (turn / 36) * 2 * Math.PI - Math.PI;
        expect(low.some((p) => Math.abs(Math.atan2(Math.sin(p.a - a), Math.cos(p.a - a))) < p.half), `${strong} ${turn}`).toBe(true);
      }
    }
    expect(thick(steam(1, true))).toBeGreaterThan(1.4 * thick(steam(1, false)));
    const over = (me: number) => steam(me, true).filter((d) => d.y > 0.55 * height && Math.hypot(d.x, d.z) < 2.2);
    expect(over(1).length).toBeGreaterThan(4);
    expect(over(0)).toEqual([]);
  });

  const WARE = ['dish', 'pot', 'skillet', 'cutlery'];
  /** Car 0, a Lavabo with the item for its shield, as whoever drives car `me` sees it. */
  const sink = (me: number): Show => {
    const show = new Show([[LAVABO, 0, 0], [TOILET, 0, 40]], flat, me);
    show.give(0, DEFENSE);
    show.run(1, { defense: true });
    show.run(30);
    return show;
  };

  it('[E27] what is in the sink goes round the shield of Lavabo with an item, on all sides and right outside the water; its driver sees over it', () => {
    const { height } = tuning.cars[LAVABO].size;
    for (const me of [0, 1]) {
      const show = sink(me);
      const water = Math.max(...show.all('shell').map((d) => d.width)) / 2;
      const ware = show.draw().filter((d) => WARE.includes(d.shape));
      expect(new Set(ware.map((d) => d.shape)), `${me}`).toEqual(new Set(WARE));
      expect(ware.length).toBe(me === 0 ? 8 : 15);
      for (const d of ware) {
        expect(Math.hypot(d.x, d.z)).toBeGreaterThan(water);
        expect(Math.hypot(d.x, d.z)).toBeLessThan(water + 0.6);
        expect(d.y).toBeGreaterThan(0.2);
        expect(d.y).toBeLessThan((me === 0 ? 0.5 : 0.95) * height);
      }
      // Nowhere is there a gap of more than a sixth of the way around.
      const angles = ware.map((d) => Math.atan2(d.x, d.z)).sort((a, b) => a - b);
      const gaps = angles.map((a, i) => (i ? a - angles[i - 1] : a - angles[angles.length - 1] + 2 * Math.PI));
      expect(Math.max(...gaps), `${me}`).toBeLessThan(Math.PI / 3);
    }
    // Without an item there is only water.
    const plain = new Show([[LAVABO, 0, 0]]);
    plain.run(1, { defense: true });
    plain.run(30);
    expect(plain.draw().filter((d) => WARE.includes(d.shape))).toEqual([]);
  });

  it('[E27] and when the water is gone all of it flies off from where it was, straight out to all sides, and comes down where the shield still throws cars', () => {
    const show = sink(1);
    const events = show.run(1);
    ticksUntil(() => events.some((e) => e.type === 'blast'), () => events.push(...show.run(1)), 260);
    const flung = () => show.draw().filter((d) => WARE.includes(d.shape));
    const first = flung();
    expect(new Set(first.map((d) => d.shape))).toEqual(new Set(WARE)); // a pan among them
    expect(first).toHaveLength(12);
    for (const d of first) expect(Math.hypot(d.x, d.z)).toBeGreaterThan(1.8); // outside the car from the start
    const quarters = new Set(first.map((d) => Math.floor((Math.atan2(d.x, d.z) + Math.PI) / (Math.PI / 2))));
    expect(quarters.size).toBeGreaterThanOrEqual(4);
    show.run(24);
    const later = flung();
    expect(later).toHaveLength(12);
    for (const d of later) {
      expect(Math.hypot(d.x, d.z)).toBeGreaterThan(5);
      expect(Math.hypot(d.x, d.z)).toBeLessThan(10);
    }
    show.run(60);
    expect(flung()).toEqual([]);
  });

  it.each([['Thớt', BOARD]])('[E27] sparks fly where the shield of %s grinds a car', (_, car) => {
    const close = tuning.cars[car].radius + tuning.cars[TOILET].radius + 0.1;
    const show = new Show([[car, 0, 0], [TOILET, 0, close]]);
    show.give(0, DEFENSE);
    const events = show.run(1, { defense: true });
    ticksUntil(() => events.some((e) => e.type === 'hurt' && e.how === 'grind'), () => {
      Object.assign(show.car(1), { x: 0, z: close, vx: 0, vz: 0 }); // it is pushed away
      events.splice(0, events.length, ...show.run(1));
    }, 90);
    const at = events.find((e) => e.type === 'hurt')! as { x: number; y: number; z: number };
    // A flash right there, and bits
    const light = show.all('star').filter((d) => apart(d, at) < 0.05);
    expect(light.length).toBeGreaterThan(0);
    expect(show.all('glint').filter((d) => apart(d, at) < 0.6 && [rgb(SPARK), rgb('#ffffff')].includes(d.color as never)).length).toBeGreaterThan(2);
  });
});

describe('the ground', () => {
  it('[E23] the line around a trap lies on the ground, where everybody sees it', () => {
    const show = new Show([[PAN, 0, 0]]);
    show.throwTrap(0, 0, 12);
    show.run(30);
    const [line] = show.all('dashes');
    expect(line.y).toBeGreaterThan(0.02);
    expect(line.y).toBeLessThan(0.2);
  });

  it.each([['Lò Vi Sóng', MICROWAVE, 'flame'], ['Tủ Lạnh', FRIDGE, 'spike']] as const)('[E25] what stands on the trail of %s climbs a hill with it', (_, car, shape) => {
    const hill = openField([{ kind: 'ramp', x: 0, z: 30, width: 30, length: 60, height: 12 }] as never);
    const show = new Show([[car, 0, 4]], hill);
    show.give(0, MOVE);
    show.car(0).slots[MOVE].boost = 6; // its fire would burn on around the car
    show.run(1, { throttle: 1, move: true });
    let stood = 0;
    for (let i = 0; i < 60; i++) {
      show.run(1, { throttle: 1 });
      const c = show.car(0);
      const on = show.lasting().filter((d) => d.shape === shape && !near(d, c, 3.5) && d.z > 8);
      for (const d of on) expect(Math.abs(d.y - groundAt(hill, d.x, d.z, 20, 0).y)).toBeLessThan(0.3);
      stood += on.length;
    }
    expect(show.car(0).y).toBeGreaterThan(2.5);
    expect(stood).toBeGreaterThan(10);
  });

  it('[E23] the ring of a trap under a car on a hill lies along the hill', () => {
    const hill = openField([{ kind: 'ramp', x: 0, z: 30, width: 30, length: 60, height: 12 }] as never);
    const show = new Show([[PAN, 0, 30]], hill);
    show.car(0).y = 6.1;
    show.run(10);
    show.run(1, { trap: true });
    show.run(30);
    const [line] = show.all('dashes');
    const [x, y, z] = topOf(line);
    expect(z / y).toBeCloseTo(-0.2, 1); // it climbs 12 m in 60
    expect(x).toBeCloseTo(0, 2);
  });
});
