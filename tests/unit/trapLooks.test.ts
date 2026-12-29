import { describe, expect, it } from 'vitest';
import { groundAt } from '../../src/game/arena';
import { SPREAD } from '../../src/game/pools';
import { DEFENSE, MOVE, TRAP, type PoolSkill, type SprintSkill } from '../../src/game/tuning';
import { PLAYER_COLORS, rgb } from '../../src/render/palette';
import { BUTTER, FROST, GREASE, GRIME, HEAT, RICE, SCORCH, SLIDE, SOAP, WHIRL, WOOD, type PuddleKind } from '../../src/render/puddles';
import { aimAt, aimTrapAt, flat, openField, ticksUntil, tuning } from './helpers';
import { BLENDER, BOARD, FRIDGE, LAGS, LAVABO, MICROWAVE, NINE, PAN, TOILET, skillOf } from './nine';
import type { Drawn } from './paper';
import { Show, isAura, near } from './show';

// What the traps of the nine cars look like, and what some of them leave on the road. [E23] and so on are criteria in
// design/systems/effects.md, section 9. What each trap does is in kits.test.ts and strongKits.test.ts.

const MINE = rgb(PLAYER_COLORS[0]);
const idOf = (car: number) => tuning.cars[car].id;
const KINDS_ON_GROUND: Record<string, PuddleKind> = {
  lavabo: GRIME, pan: GREASE, choppingBoard: WOOD, refrigerator: FROST, washingMachine: SOAP, microwave: HEAT, toaster: BUTTER, riceCooker: RICE, blender: WHIRL,
};
/** Every trap there is: [its name, the car, the item for it or -1]. */
const TRAPS = NINE.flatMap(([, car]) => [-1, TRAP].map((kind) => [skillOf<{ name: string }>(car, TRAP, kind).name, car, kind] as const));

/** Car 0 has thrown its trap to the origin from 20 m away, where it has just opened. Car 1 watches from far away. */
function opened(car: number, kind: number): { show: Show; skill: PoolSkill } {
  const show = new Show([[car, 0, -20], [TOILET, 0, 70]], flat, 1);
  if (kind >= 0) show.give(0, kind);
  aimTrapAt(show.stage, 0, 0, 0);
  show.run(1, { trap: true });
  show.car(0).slots[TRAP].boost = 0; // its fire would burn on around the car
  ticksUntil(() => show.world.pools.length > 0, () => show.run(1), 120);
  return { show, skill: skillOf<PoolSkill>(car, TRAP, kind) };
}
/** What is drawn of the trap, without the line around it. */
const tops = (drawn: Drawn[]) => drawn.filter((d) => d.shape !== 'dashes' && Math.hypot(d.x, d.z) < 12);

describe('traps on the ground', () => {
  it('[E23] every car has a ground of its own', () => {
    expect(Object.keys(KINDS_ON_GROUND).sort()).toEqual(NINE.map(([, car]) => idOf(car)).sort());
    expect(new Set(Object.values(KINDS_ON_GROUND)).size).toBe(NINE.length);
  });

  it.each(TRAPS)('[E23] %s opens where its shot has come down, as far as it works, for everybody to see, with a line around it in the colour of its owner', (_, car, kind) => {
    const { show, skill } = opened(car, kind);
    const grown: number[] = [];
    for (let i = 0; i <= SPREAD; i++) {
      const [p, ...others] = show.puddles();
      expect(others).toEqual([]);
      expect(p).toMatchObject({ kind: KINDS_ON_GROUND[idOf(car)], radius: skill.radius, left: 1, color: MINE, bursts: !!skill.blast });
      expect(Math.hypot(p.at.x, p.at.z)).toBeLessThan(0.01);
      grown.push(p.grown);
      const [line, ...more] = show.all('dashes');
      expect(more).toEqual([]);
      expect(line.color).toEqual(MINE);
      expect(line.width).toBeCloseTo(skill.radius * p.grown + 0.28, 9);
      if (i === 3) expect(show.draw().filter((d) => near(d, { x: 0, z: 0 }, skill.radius + 2)).length).toBeGreaterThan(20); // it bursts open
      show.run(1);
    }
    grown.slice(1).forEach((g, i) => expect(g).toBeGreaterThan(grown[i]));
    expect(grown.at(-1)).toBe(1);

    // What stands on it: inside the line, and so low that it hides no car.
    show.run(40);
    for (let i = 0; i < 60; i += 4) {
      show.run(4);
      for (const lag of LAGS) {
        const on = tops(show.lasting(lag));
        expect(on.length).toBeGreaterThan(4);
        for (const d of on) {
          expect(Math.hypot(d.x, d.z), d.shape).toBeLessThan(skill.radius + 0.3);
          expect(d.y, d.shape).toBeLessThan(1.9);
          expect(d.y, d.shape).toBeGreaterThan(-0.7);
          if (d.shape === 'whirl') expect(d.height).toBeLessThan(2.8); // one can see through it
        }
      }
    }
  });

  it.each(TRAPS)('[E23] %s dries up at the end of its time, and nothing of it stays', (_, car, kind) => {
    const { show, skill } = opened(car, kind);
    const [pool] = show.world.pools;
    show.run(skill.life - pool.age - 16);
    const big = () => tops(show.lasting()).reduce((sum, d) => sum + d.width ** 2, 0);
    const full = big();
    show.run(1);
    const [p] = show.puddles();
    if (skill.blast) expect(p.left).toBeCloseTo(0.25, 1);
    else {
      expect(p.left).toBeCloseTo(0.5, 1);
      show.run(9);
      expect(big()).toBeLessThan(0.75 * full);
      show.run(6);
    }
    show.run(skill.blast ? 16 : 1);
    expect(show.world.pools).toEqual([]);
    expect(show.puddles()).toEqual([]);
    expect(show.lasting()).toEqual([]);
    show.run(200);
    expect(show.draw()).toEqual([]);
  });

  it('[E23] a bigger trap has more on it', () => {
    for (const [, car] of NINE) {
      const [plain, strong] = [-1, TRAP].map((kind) => {
        const { show } = opened(car, kind);
        show.run(60);
        return tops(show.lasting()).length;
      });
      expect(strong, idOf(car)).toBeGreaterThanOrEqual(plain);
    }
  });

  it('[E23] on a slope everything stands on the ground, uphill as well as downhill', () => {
    const ramp = openField([{ kind: 'ramp', x: 0, z: 0, yaw: 0.6, width: 60, length: 60, height: 20 }] as never);
    const high = (x: number, z: number) => groundAt(ramp, x, z, 60, 100).y;
    for (const [, car] of NINE) {
      const show = new Show([[car, 2, 1], [TOILET, 0, 200]], ramp, 1);
      show.car(0).y = high(2, 1);
      show.give(0, TRAP);
      show.throwTrap(0);
      show.run(50);
      const [pool] = show.world.pools;
      const on = show.lasting().filter((d) => near(d, pool, 8) && !isAura(d) && !['dashes', 'whirl'].includes(d.shape));
      expect(on.length).toBeGreaterThan(4);
      const heights = on.map((d) => high(d.x, d.z));
      expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(1); // it is a real slope
      for (const d of on) {
        expect(d.y - high(d.x, d.z), `${idOf(car)} ${d.shape}`).toBeLessThan(1.9);
        expect(d.y - high(d.x, d.z), `${idOf(car)} ${d.shape}`).toBeGreaterThan(-0.8);
      }
    }
  });

  it('[E23] at the edge of a bridge nothing hangs in the air, and nothing lies on the ground far below', () => {
    const deck = openField([{ kind: 'box', x: 0, z: 0, yaw: 0, width: 6, length: 60, height: 5 }] as never);
    for (const [, car] of NINE) {
      const show = new Show([[car, 1.5, 0], [TOILET, 0, 200]], deck, 1);
      show.car(0).y = 5;
      show.give(0, TRAP);
      show.throwTrap(0);
      show.run(50);
      expect(show.world.pools[0].y).toBeCloseTo(5, 6);
      const on = show.lasting().filter((d) => near(d, { x: 1.5, z: 0 }, 9) && !isAura(d) && !['dashes', 'whirl'].includes(d.shape));
      expect(on.length).toBeGreaterThan(4);
      for (const d of on) {
        expect(Math.abs(d.x), `${idOf(car)} ${d.shape}`).toBeLessThan(3.3);
        expect(Math.abs(d.y - 5), `${idOf(car)} ${d.shape}`).toBeLessThan(2);
      }
    }
  });

  it('[E23] the knives of Thớt lie in wait with only their tips out, jump up at whoever drives over them, and go down again', () => {
    const { show, skill } = opened(BOARD, -1);
    show.run(60);
    // Upright: the one that then sticks in a tyre is not one of them.
    const tip = () => Math.max(...show.lasting().filter((d) => d.shape === 'knife' && d.pitch > 1).map((d) => d.y + 0.5 * d.width));
    const down = tip();
    expect(down).toBeLessThan(0.6);
    Object.assign(show.car(1), { x: 1, z: 1 });
    const stabs = () => show.stage.events.filter((e) => e.type === 'stab').length;
    ticksUntil(() => stabs() > 0, () => show.run(1), 10);
    let up = 0;
    for (let i = 0; i < 12; i++) {
      show.run(1);
      up = Math.max(up, tip());
    }
    expect(up).toBeGreaterThan(down + 0.8);
    show.run(40);
    expect(tip()).toBeLessThan(down + 0.1);
    expect(stabs()).toBe(1); // not again before its time
    expect(skill.stabGap).toBeGreaterThan(60);
  });

  it('[E23] a trap that a mirror has sent back opens as what it is, the dishes of Lavabo, with the line of its new owner around it', () => {
    const show = new Show([[PAN, 0, 0], [LAVABO, 0, 20, Math.PI], [TOILET, 0, 90]], flat, 2);
    show.give(0, DEFENSE);
    show.tap(0, 'defense');
    show.car(0).slots[DEFENSE].boost = 0;
    aimAt(show.stage, 1, 0);
    const events = show.tap(1, 'trap');
    ticksUntil(() => events.some((e) => e.type === 'laid'), () => events.push(...show.run(1)), 120);
    expect(events.filter((e) => e.type === 'mirrored')).toHaveLength(1);
    show.run(3);
    const [p, ...more] = show.puddles();
    expect(more).toEqual([]);
    expect(p).toMatchObject({ kind: KINDS_ON_GROUND.lavabo, color: MINE }); // car 0 has it now, and that is the colour of its player
    expect(Math.hypot(p.at.x, p.at.z - 20)).toBeLessThan(0.5);
    // It bursts open there with dishes, not with the oil of the car that owns it now.
    const burst = show.draw().filter((d) => near(d, { x: 0, z: 20 }, 5));
    expect(burst.filter((d) => ['dish', 'pot', 'cutlery'].includes(d.shape)).length).toBeGreaterThan(3);
    expect(burst.filter((d) => d.shape === 'splash')).toEqual([]); // the splash of oil belongs to the trap of Chảo
    // The trap of Chảo itself does open with that splash: the look goes by whose trap it is, not by who owns it.
    const own = new Show([[PAN, 0, 0], [TOILET, 0, 90]], flat, 1);
    own.throwTrap(0, 0, 12);
    own.run(3);
    expect(own.draw().filter((d) => d.shape === 'splash' && near(d, { x: 0, z: 12 }, 5)).length).toBeGreaterThan(0);
  });

  it('[E23] lightning runs between the dirty dishes of Lavabo', () => {
    const { show, skill } = opened(LAVABO, -1);
    show.run(60);
    let seen = 0;
    for (let i = 0; i < 30; i++) {
      show.run(2);
      const arcs = show.lasting().filter((d) => d.shape === 'arc');
      seen += arcs.length;
      for (const d of arcs) {
        const end = { x: d.x + d.length * Math.sin(d.yaw), z: d.z + d.length * Math.cos(d.yaw) };
        expect(Math.hypot(end.x, end.z)).toBeLessThan(skill.radius);
      }
    }
    expect(seen).toBeGreaterThan(60);
  });
});

describe('traps that blow up', () => {
  it.each([['Lò Vi Sóng', MICROWAVE], ['Máy Xay', BLENDER]])('[E24] the strong one of %s warns for a second, and its blast is as wide as it hurts', (_, car) => {
    const { show, skill } = opened(car, TRAP);
    const { area } = skill.blast!;
    show.run(skill.life - show.world.pools[0].age - 62);
    expect(show.puddles()[0]).toMatchObject({ left: 1, bursts: true });
    const left: number[] = [];
    let blast: { reach: number } | undefined;
    ticksUntil(() => show.world.pools.length === 0, () => {
      const events = show.run(1);
      blast = events.find((e) => e.type === 'blast') as typeof blast;
      if (show.world.pools.length) left.push(show.puddles()[0].left);
    });
    expect(left.length).toBeGreaterThan(55);
    left.slice(1).forEach((l, i) => expect(l).toBeLessThanOrEqual(left[i]));
    expect(left.at(-1)).toBeLessThan(0.05);
    expect(blast).toMatchObject({ reach: area });
    let [widest, most] = [0, 0];
    for (let i = 0; i < 30; i++) {
      show.run(1);
      widest = Math.max(widest, ...show.all('hoop').filter((d) => near(d, { x: 0, z: 0 }, 0.1)).map((d) => d.width));
      most = Math.max(most, show.draw().filter((d) => near(d, { x: 0, z: 0 }, 1.5 * area)).length);
    }
    expect(widest).toBeGreaterThan(0.95 * area);
    expect(widest).toBeLessThan(1.25 * area);
    expect(most).toBeGreaterThan(40);
  });
});

describe('trails', () => {
  const TRAILS = [['Lò Vi Sóng', MICROWAVE, SCORCH, 'flame'], ['Tủ Lạnh', FRIDGE, SLIDE, 'spike']] as const;

  it.each(TRAILS)('[E25] of %s have no gaps: every strip goes on where the last one stopped, and the newest reaches its car', (_, car, kind, shape) => {
    const trail = skillOf<SprintSkill>(car, MOVE, MOVE);
    const show = new Show([[car, 0, 0]]);
    show.give(0, MOVE);
    show.run(40, { throttle: 1 });
    show.run(1, { throttle: 1, move: true });
    const flat2 = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
    let lowest = 1;
    let stood = 0;
    for (let i = 0; i < Math.max(trail.duration, trail.trailLife!) + 25; i++) {
      show.run(1, { throttle: 1, steer: Math.sin(i / 20) });
      const c = show.car(0);
      const running = c.slots[MOVE].active > 0;
      if (running) expect(flat2(show.puddles(LAGS[1]).at(-1)!.to!, show.poses(LAGS[1])[0])).toBeLessThan(1e-9);
      const strips = show.puddles();
      lowest = Math.min(lowest, strips[0].left);
      expect(strips.every((p) => p.kind === kind && p.radius === trail.trailWidth! / 2 && p.color === MINE)).toBe(true);
      expect(new Set(strips.map((p) => p.id)).size).toBe(strips.length);
      strips.slice(1).forEach((p, k) => {
        expect(flat2(p.at, strips[k].to!)).toBeLessThan(1e-9);
        expect(p.left).toBeCloseTo(strips[k].leftThere!, 5); // it goes along its whole length, not piece by piece
      });
      if (running) expect(flat2(strips.at(-1)!.to!, c)).toBeLessThan(1e-9);
      // Flames stand on it, or crystals along its edges.
      for (const d of show.lasting().filter((f) => f.shape === shape && Math.abs(f.y - 0.07) < 1e-6)) {
        stood++;
        const off = Math.min(...strips.map(({ at, to }) => {
          const [dx, dz] = [to!.x - at.x, to!.z - at.z];
          const t = Math.min(1, Math.max(0, ((d.x - at.x) * dx + (d.z - at.z) * dz) / (dx * dx + dz * dz || 1)));
          return Math.hypot(d.x - at.x - dx * t, d.z - at.z - dz * t);
        }));
        expect(off).toBeLessThan(trail.trailWidth! / 2);
      }
    }
    expect(stood).toBeGreaterThan(200);
    expect(lowest).toBeLessThan(0.1); // it does not go out at full height
    show.run(trail.trailLife! + 12);
    expect(show.puddles()).toEqual([]);
    expect(show.lasting().filter((d) => d.shape === shape && Math.abs(d.y - 0.07) < 1e-6)).toEqual([]);
  });

  it.each(TRAILS)('[E25] ten of them at once, from cars of the kind of %s, have no more on them than there are copies', (_, car, __, shape) => {
    const trail = skillOf<SprintSkill>(car, MOVE, MOVE);
    const show = new Show(Array.from({ length: 10 }, (_, i): [number, number, number] => [car, i * 9, 0]));
    for (let i = 0; i < 10; i++) show.give(i, MOVE);
    const all = (buttons: object) => show.world.cars.map(() => buttons);
    show.run(120, ...all({ throttle: 1 }));
    show.run(1, ...all({ throttle: 1, move: true }));
    show.run(Math.min(trail.trailLife!, trail.duration) - 10, ...all({ throttle: 1 }));
    const metres = show.world.pools.reduce((sum, p) => sum + Math.hypot(p.x2 - p.x, p.z2 - p.z), 0);
    expect(metres).toBeGreaterThan(300);
    const on = show.lasting().filter((d) => d.shape === shape && Math.abs(d.y - 0.07) < 1e-6).length;
    expect(on).toBeGreaterThan(80);
    expect(on).toBeLessThan(230);
  });
});
