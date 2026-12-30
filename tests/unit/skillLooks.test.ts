import { describe, expect, it } from 'vitest';
import { control, has, ignite, slow } from '../../src/game/effects';
import type { SimEvent } from '../../src/game/events';
import {
  ATTACK, DEFENSE, GIANT, MOVE, type FlySkill, type HurlSkill, type LeapSkill, type RushSkill, type ShieldSkill, type SprintSkill,
} from '../../src/game/tuning';
import { ICE, KIND_COLORS, PLAYER_COLORS, WAVES, rgb } from '../../src/render/palette';
import { WARNING, shieldAt } from '../../src/render/skillKit';
import { aimAt, flat, ticksUntil, tuning } from './helpers';
import { BLENDER, BOARD, COOKER, FRIDGE, LAVABO, MICROWAVE, NINE, PAN, TOASTER, TOILET, WASHER, model, skillOf } from './nine';
import { topOf, type Drawn, type ShapeName } from './paper';
import { Show, around, isAura, near } from './show';

// What goes around the nine cars, carries them along, and is done to others: shields, moves, harm and giant things. [E26] and so on
// are criteria in design/systems/effects.md, section 9. The rules of the same skills are in kits.test.ts and strongKits.test.ts.

const idOf = (car: number) => tuning.cars[car].id;
/** Every skill for this button: [its name, the car, the item for it or -1]. */
const skills = (slot: number) => NINE.flatMap(([, car]) => [-1, slot].map((kind) => [skillOf<{ name: string }>(car, slot, kind).name, car, kind] as const));
const BUTTON = { [DEFENSE]: 'defense', [MOVE]: 'move' } as const;
/** Car 0 has pressed that button a tick ago. The fire of its item is out, so that only the skill is seen. */
function using(slot: typeof DEFENSE | typeof MOVE, car: number, kind: number, others: [number, number, number, number?][] = [], throttle = 0): Show {
  const show = new Show([[car, 0, 0], ...others]);
  if (throttle) show.run(60, { throttle });
  if (kind >= 0) show.give(0, kind);
  show.run(1, { [BUTTON[slot]]: true, throttle });
  show.car(0).slots[slot].boost = 0;
  return show;
}
/** Everything that stays there as long as the skill does, seen from the car: x to its right, z to its nose. */
function lasting(show: Show): Drawn[] {
  const { x, y, z, yaw } = show.car(0);
  return show.lasting().filter((d) => near(d, { x, z }, 9)).map((d) => ({
    ...d, y: d.y - y, x: (d.x - x) * Math.cos(yaw) - (d.z - z) * Math.sin(yaw), z: (d.x - x) * Math.sin(yaw) + (d.z - z) * Math.cos(yaw),
  }));
}
const looksLike = (drawn: Drawn[]) => [...new Set(drawn.map((d) => `${d.shape} ${d.color.map((v) => v.toFixed(2))}`))].sort().join(' | ');
/** Rings in the light of a shield tell only how far it reaches. */
const isRing = (d: Drawn) => d.shape === 'hoop' || d.shape === 'wall';

// --- skills for the defense ---

const SHIELDS = skills(DEFENSE);
/** These stand in front of the car, and nowhere else. */
const FRONT: Partial<Record<string, ShapeName>> = { pan: 'skillet', microwave: 'door', choppingBoard: 'board' };

describe('shields', () => {
  it.each(SHIELDS)('[E26] %s jumps up at once, stays below the eyes of its driver, and is gone when it is over', (_, car, kind) => {
    const { duration } = skillOf<ShieldSkill>(car, DEFENSE, kind);
    const show = using(DEFENSE, car, kind);
    expect(show.draw().length).toBeGreaterThan(9); // bits, rings and light
    show.run(11);
    const early = lasting(show).filter((d) => !isRing(d));
    expect(early.length).toBeGreaterThan(0);
    show.run(20);
    const all = lasting(show);
    expect(looksLike(all.filter((d) => !isRing(d)))).toBe(looksLike(early.filter((d) => !isRing(d))));
    const { height } = tuning.cars[car].size;
    for (const d of all) {
      if (d.shape === 'shell' || d.shape === 'ice' || d.shape === 'whirl') continue; // one can see through these
      expect(d.y, d.shape).toBeLessThan(0.5 * height + 0.1);
    }
    ticksUntil(() => show.car(0).slots[DEFENSE].active === 0, () => show.run(1));
    expect(show.stage.world.tick).toBeGreaterThanOrEqual(duration - 1);
    show.run(1);
    expect(lasting(show)).toEqual([]);
    show.run(200);
    expect(show.draw()).toEqual([]);
  });

  it('[E26] a shield that only covers the front stands in front, any other one all around', () => {
    for (const [name, car, kind] of SHIELDS) {
      const show = using(DEFENSE, car, kind);
      Object.assign(show.car(0), { yaw: 0.7 });
      show.run(20);
      const all = lasting(show);
      const front = kind < 0 ? FRONT[idOf(car)] : undefined;
      if (front) {
        const [plate, ...more] = all.filter((d) => d.shape === front);
        expect(more, name).toEqual([]);
        expect([plate.x, plate.z], name).toEqual([expect.closeTo(0, 6), expect.closeTo(shieldAt(tuning.cars[car]), 1)]);
        for (const d of all) expect(d.z, `${name} ${d.shape}`).toBeGreaterThan(1);
        expect(skillOf<ShieldSkill>(car, DEFENSE).angle!).toBeLessThan(Math.PI / 2);
      } else {
        // A ring on the ground around the car, and something on each of its four sides or all around its middle.
        expect(all.some((d) => d.shape === 'hoop' && Math.hypot(d.x, d.z) < 0.01 && d.width > tuning.cars[car].radius), name).toBe(true);
        const parts = all.filter((d) => !isRing(d));
        const whole = parts.some((d) => Math.hypot(d.x, d.z) < 0.35 && d.width > 1.5 * tuning.cars[car].radius);
        const sides = new Set(parts.filter((d) => Math.hypot(d.x, d.z) > 0.8).map((d) => Math.round((2 * Math.atan2(d.x, d.z)) / Math.PI + 4) % 4));
        expect(whole || sides.size === 4, `${name} ${[...sides]}`).toBe(true);
      }
    }
  });

  it('[E26] no two cars have the same shield, and with an item it is bigger, or there is more of it', () => {
    const looks = SHIELDS.map(([, car, kind]) => {
      const show = using(DEFENSE, car, kind);
      show.run(20);
      const all = lasting(show);
      return { car, look: looksLike(all), much: [all.length, all.reduce((sum, d) => sum + d.width * d.length, 0), Math.max(...all.filter(isRing).map((d) => d.width))] };
    });
    for (const a of looks) for (const b of looks) if (a.car !== b.car) expect(a.look).not.toBe(b.look);
    for (let i = 0; i < looks.length; i += 2) expect(Math.max(...looks[i + 1].much.map((m, k) => m / looks[i].much[k])), idOf(looks[i].car)).toBeGreaterThan(1.4);
  });

  it.each(SHIELDS)('[E26] %s flickers for the last moment, and not before', (_, car, kind) => {
    const show = using(DEFENSE, car, kind);
    show.run(20);
    // The ring on the ground, or the one around what stands in front
    const light = () => Math.max(...lasting(show).filter((d) => d.shape === 'hoop').map((d) => d.alpha));
    const { slots } = show.car(0);
    const seen: { left: number; alpha: number }[] = [];
    const { duration } = skillOf<ShieldSkill>(car, DEFENSE, kind);
    ticksUntil(() => slots[DEFENSE].active === 0, () => {
      seen.push({ left: duration - slots[DEFENSE].active, alpha: light() });
      show.run(1);
    });
    const late = seen.filter((s) => s.left < WARNING * 60 - 1 && s.left > 8).map((s) => s.alpha);
    const before = seen.filter((s) => s.left > WARNING * 60 + 2).map((s) => s.alpha);
    expect(late.length).toBeGreaterThan(12);
    // Now bright, now dim: at least twice
    const [low, high] = [Math.min(...late), Math.max(...late)];
    expect(low).toBeLessThan(0.55 * high);
    const dips = late.filter((a, i) => i > 0 && a < 0.6 * high && late[i - 1] >= 0.6 * high).length;
    expect(dips).toBeGreaterThanOrEqual(2);
    expect(Math.min(...before)).toBeGreaterThan(low);
  });

  it.each(SHIELDS)('[E26] %s lights up where it stops something', (_, car, kind) => {
    const show = using(DEFENSE, car, kind, [[TOILET, 0, 15, Math.PI]]);
    show.run(15);
    aimAt(show.stage, 1, 0);
    show.run(1, {}, { attack: true });
    const types = ['mirrored', 'glanced', 'stopped', 'absorbed', 'blocked', 'hurt'];
    let stop: SimEvent | undefined;
    ticksUntil(() => !!stop, () => (stop = show.run(1).find((e) => types.includes(e.type))));
    const at = stop as unknown as { x: number; y: number; z: number };
    expect(at.z).toBeGreaterThan(0.5); // on the side it came from
    show.run(2);
    const light = show.draw().filter((d) => (d.shape === 'star' || d.shape === 'hoop') && Math.hypot(d.x - at.x, d.y - at.y, d.z - at.z) < 0.6);
    expect(light.length).toBeGreaterThan(1);
  });

  it.each([['Tủ Lạnh', FRIDGE, 'cube'], ['Lò Nướng Bánh', TOASTER, 'toast']] as const)('[E26] the armour of %s has a piece less for every bit of damage it has taken', (_, car, shape) => {
    const show = using(DEFENSE, car, -1);
    show.run(20);
    const { absorb } = skillOf<ShieldSkill>(car, DEFENSE);
    const effect = show.car(0).effects.find((e) => e.kind === 'shield')!;
    expect(effect.amount).toBe(absorb);
    const left = [1, 0.75, 0.5, 0.25, 0.05].map((share) => {
      effect.amount = share * absorb!;
      return lasting(show).filter((d) => d.shape === shape).length;
    });
    left.slice(1).forEach((n, i) => expect(n).toBeLessThanOrEqual(left[i]));
    expect(new Set(left).size).toBeGreaterThanOrEqual(4);
    expect(left.at(-1)).toBeGreaterThan(0); // there is still something to see
  });

  it('[E27] with an item the ring on the ground is exactly as far out as the shield works', () => {
    let checked = 0;
    for (const [name, car, kind] of SHIELDS) {
      const skill = skillOf<ShieldSkill>(car, DEFENSE, kind);
      const radius = skill.trip ? tuning.cars[car].radius + skill.trip : skill.radius;
      if (!radius) continue;
      checked++;
      const show = using(DEFENSE, car, kind);
      show.run(25);
      const rings = lasting(show).filter((d) => d.shape === 'hoop' && Math.abs(d.y - 0.07) < 0.01 && Math.hypot(d.x, d.z) < 0.01).map((d) => d.width);
      expect(Math.max(...rings) / radius, name).toBeGreaterThan(0.96);
      expect(Math.max(...rings) / radius, name).toBeLessThan(1.04);
    }
    expect(checked).toBe(5);
  });

  it('[E27] Lò Nướng (Nộ): giant slices go round it, as many as can go off, and the one that was hit jumps out and is gone', () => {
    const { duration, vent = 0, trip = 0 } = skillOf<ShieldSkill>(TOASTER, DEFENSE, DEFENSE);
    const { radius, size } = tuning.cars[TOASTER];
    const all = Math.ceil(duration / vent);
    const turnOf = ({ x, z }: { x: number; z: number }) => Math.atan2(x, z);
    /** From one direction to another, radians. */
    const between = (a: number, b: number) => Math.abs(((a - b + 5 * Math.PI) % (2 * Math.PI)) - Math.PI);
    for (const me of [0, 1]) {
      const show = new Show([[TOASTER, 0, 0], [TOILET, 0, 15, Math.PI]], flat, me);
      show.give(0, DEFENSE);
      show.run(1, { defense: true });
      show.run(24);
      const slabs = () => show.lasting().filter((d) => d.shape === 'slab');
      expect(slabs()).toHaveLength(all);
      for (const d of slabs()) {
        expect(Math.hypot(d.x, d.z)).toBeCloseTo(radius + trip, 1);
        expect(between(d.yaw, turnOf(d))).toBeLessThan(0.01); // the butter is on the outside
        expect(d.height).toBeGreaterThan((me ? 0.7 : 0.55) * size.height); // giant, but its own driver looks over them
        expect(d.y - 0.5 * d.height).toBeGreaterThan(-0.1);
      }
      const [first] = slabs();
      show.run(20);
      const turned = between(turnOf(first), turnOf(slabs()[0]));
      expect(turned).toBeGreaterThan(0.5);
      expect(turned).toBeLessThan(1.2);
      // Every shot from in front takes one away, on that side.
      for (let gone = 1; gone <= 3; gone++) {
        aimAt(show.stage, 1, 0);
        const before = () => slabs().map(turnOf).sort((a, b) => between(a, 0) - between(b, 0))[0];
        let [next, blast]: [number, SimEvent | undefined] = [before(), undefined];
        ticksUntil(() => !!blast, () => {
          next = before();
          blast = show.run(1, {}, { attack: true }).find((e) => e.type === 'blast');
        });
        const jumps = slabs().filter((d) => d.color[0] > 1.5);
        expect(jumps).toHaveLength(1);
        expect(between(turnOf(jumps[0]), next)).toBeLessThan(0.1);
        show.run(3);
        expect(Math.hypot(slabs().find((d) => d.color[0] > 1.5)!.x, slabs().find((d) => d.color[0] > 1.5)!.z)).toBeGreaterThan(Math.hypot(jumps[0].x, jumps[0].z) + 0.3); // out it goes
        show.run(6);
        const left = slabs().map(turnOf);
        expect(left, `${gone}`).toHaveLength(all - gone);
        // The gap goes round with the others.
        show.run(vent - 9);
        for (const turn of left) expect(Math.min(...slabs().map((d) => between(turnOf(d), turn + (turned * (vent - 9)) / 20)))).toBeLessThan(0.1);
      }
      // The next time all of them are there again.
      ticksUntil(() => show.car(0).slots[DEFENSE].active === 0, () => show.run(1));
      show.run(1);
      expect(slabs()).toEqual([]);
      Object.assign(show.car(0).slots[DEFENSE], { wait: 0, boost: 60, kind: DEFENSE });
      show.run(1, { defense: true });
      show.run(24);
      expect(slabs()).toHaveLength(all);
    }
  });

  it('[E27] a slice that goes off throws bread and butter away from the car, so its driver still sees', () => {
    const show = using(DEFENSE, TOASTER, DEFENSE, [[TOILET, 0, 15, Math.PI]]);
    show.run(70); // the crumbs of the beginning have fallen
    aimAt(show.stage, 1, 0);
    let blast: SimEvent | undefined;
    ticksUntil(() => !!blast, () => (blast = show.run(1, {}, { attack: true }).find((e) => e.type === 'blast')));
    const at = blast as Extract<SimEvent, { type: 'blast' }>;
    show.run(9);
    const bits = show.draw().filter((d) => ['toast', 'scrap', 'drop'].includes(d.shape) && near(d, at, 7) && d.y > 0.1);
    for (const shape of ['toast', 'scrap', 'drop'] as const) expect(bits.filter((d) => d.shape === shape).length, shape).toBeGreaterThan(shape === 'toast' ? 1 : 6);
    expect(bits.reduce((sum, d) => sum + d.z, 0) / bits.length).toBeGreaterThan(at.z + 0.4);
    expect(show.all('splash').some((d) => near(d, at, 0.1))).toBe(true);
  });

  it('[E27] Lavabo (Nộ): everything from the sink goes round and round with the water, all of it clear of the car', () => {
    const show = using(DEFENSE, LAVABO, DEFENSE);
    const { size: { width, length } } = tuning.cars[LAVABO];
    const ware = () => show.lasting().filter((d) => ['pot', 'dish', 'cutlery', 'skillet'].includes(d.shape));
    show.run(30);
    const [before, after] = [0, 30].map((ticks) => {
      show.run(ticks);
      const all = ware();
      for (const d of all) expect(Math.hypot(d.x, d.z), d.shape).toBeGreaterThan(Math.hypot(width, length) / 2 + 0.3);
      return all;
    });
    expect(new Set(before.map((d) => d.shape)).size).toBe(4);
    const turned = before.map((d, i) => {
      const [from, to] = [d, after[i]].map(({ x, z }) => Math.atan2(x, z));
      return (to - from + 4 * Math.PI) % (2 * Math.PI);
    });
    for (const angle of turned) {
      expect(angle).toBeGreaterThan(0.4); // in half a second
      expect(angle).toBeLessThan(2);
    }
  });

  it('[E27] Nồi Cơm (Nộ): in its last second bubbles of steam swell around it until they burst, and its driver still looks over them', () => {
    const show = using(DEFENSE, COOKER, DEFENSE);
    const { duration } = skillOf<ShieldSkill>(COOKER, DEFENSE, DEFENSE);
    const { height } = tuning.cars[COOKER].size;
    /** How wide they are on average with so many ticks left, or 0. */
    const wide = (left: number) => {
      ticksUntil(() => duration - show.car(0).slots[DEFENSE].active <= left, () => show.run(1));
      const bubbles = lasting(show).filter((d) => d.shape === 'suds');
      for (const d of bubbles) expect(d.y).toBeLessThan(0.5 * height + 0.1);
      return bubbles.reduce((sum, d) => sum + d.width, 0) / (bubbles.length || 1);
    };
    expect(wide(80)).toBe(0);
    const widths = [60, 40, 20, 2].map(wide);
    expect(widths[0]).toBeGreaterThan(0.2);
    for (let i = 1; i < widths.length; i++) expect(widths[i], `${i}`).toBeGreaterThan(widths[i - 1] + 0.15);
    expect(widths[3]).toBeGreaterThan(3 * widths[0]);
  });

  it.each([['Máy Xay', BLENDER], ['Máy Giặt', WASHER]])('[E27] %s (Nộ): for its own driver the tornado is another one, open in the middle and no higher than the car', (_, car) => {
    const { height } = tuning.cars[car].size;
    for (const me of [0, 1]) {
      const show = new Show([[car, 0, 0], [TOILET, 40, 40]], flat, me);
      show.give(0, DEFENSE);
      show.run(1, { defense: true });
      show.run(20);
      const [tornado, ...more] = show.all('cyclone');
      expect(more).toEqual([]);
      expect(tornado.alpha).toBeGreaterThanOrEqual(64); // it stays, and flows by itself
      expect(Math.floor(tornado.alpha) % 64 >= 32).toBe(me === 0);
      expect(tornado.height > height).toBe(me === 1);
      // Torn and whole by turns in its last moment, and never before.
      const { duration } = skillOf<ShieldSkill>(car, DEFENSE, DEFENSE);
      const holes: [left: number, torn: boolean][] = [];
      while (show.car(0).slots[DEFENSE].active > 0) {
        const [now] = show.all('cyclone');
        if (now) holes.push([duration - show.car(0).slots[DEFENSE].active, now.alpha % 1 > 0.5]);
        show.run(1);
      }
      expect(holes.some(([left, torn]) => torn && left > WARNING * 60 + 2)).toBe(false);
      const late = holes.filter(([left]) => left < WARNING * 60 - 1 && left > 8).map(([, torn]) => torn);
      expect(new Set(late).size).toBe(2);
    }
  });

  it('[E27] Máy Giặt (Nộ): laundry comes in from as far as it drags cars, all the way into the whirl', () => {
    const { radius = 0, reach = 0 } = skillOf<ShieldSkill>(WASHER, DEFENSE, DEFENSE);
    const from = tuning.cars[WASHER].radius + reach;
    const show = using(DEFENSE, WASHER, DEFENSE);
    show.run(30);
    const laundry = () => lasting(show).filter((d) => d.shape === 'shirt' || d.shape === 'bundle').map((d) => ({ x: d.x, z: d.z, far: Math.hypot(d.x, d.z) }));
    let [furthest, checked] = [0, 0];
    for (let i = 0; i < 120; i++) {
      const before = laundry();
      show.run(1);
      const after = laundry();
      expect(after.some((d) => d.far < 0.9 * radius)).toBe(true);
      for (const d of before) {
        furthest = Math.max(furthest, d.far);
        if (d.far < radius) continue;
        // The same piece a tick later: it is closer to the car.
        const [same] = after.map((e) => ({ ...e, off: Math.hypot(e.x - d.x, e.z - d.z) })).sort((p, q) => p.off - q.off);
        expect(same.off).toBeLessThan(0.6);
        expect(same.far).toBeLessThan(d.far);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(300);
    expect(furthest).toBeGreaterThan(0.9 * from);
    expect(furthest).toBeLessThanOrEqual(from);
  });

  it('[E27] whoever Máy Giặt (Nộ) throws out leaves in a gush of water with some of its laundry', () => {
    const show = using(DEFENSE, WASHER, DEFENSE, [[TOILET, 0, 9]]);
    let toss: SimEvent | undefined;
    ticksUntil(() => !!toss, () => (toss = show.run(1).find((e) => e.type === 'tossed')));
    const at = toss as unknown as { x: number; z: number };
    show.run(1);
    const there = show.draw().filter((d) => near(d, at, 1));
    expect(there.some((d) => d.shape === 'splash' && d.width > 1.2)).toBe(true); // more than what a shot that skids off leaves
    expect(there.filter((d) => d.shape === 'drop').length).toBeGreaterThan(5);
    expect(there.filter((d) => d.shape === 'shirt').length).toBeGreaterThanOrEqual(3);
  });

  it('[E27] the dome of Lò Vi Sóng goes from yellow to red with what it has drunk, and a ball of it grows over the roof', () => {
    const { most } = skillOf<ShieldSkill>(MICROWAVE, DEFENSE, DEFENSE);
    const show = using(DEFENSE, MICROWAVE, DEFENSE);
    show.run(20);
    const effect = show.car(0).effects.find((e) => e.kind === 'shield')!;
    const seen = [0, 0.5, 1].map((share) => {
      effect.amount = share * most!;
      const all = lasting(show);
      return { color: all.find((d) => d.shape === 'shell')!.color, ball: Math.max(0, ...all.filter((d) => d.shape === 'suds').map((d) => d.width)) };
    });
    expect(seen.map((s) => s.color)).toEqual([WAVES[0], WAVES[1], WAVES[2]].map(rgb));
    expect(seen[0].ball).toBe(0);
    expect(seen[1].ball).toBeGreaterThan(0.5);
    expect(seen[2].ball).toBeGreaterThan(seen[1].ball + 0.2);
  });

  it.each([['Tủ Lạnh', FRIDGE], ['Lò Vi Sóng', MICROWAVE], ['Nồi Cơm Điện', COOKER], ['Lò Nướng Bánh', TOASTER]])('[E27] what goes off with the strong shield of %s runs out as far as it hurts', (_, car) => {
    const { area } = skillOf<ShieldSkill>(car, DEFENSE, DEFENSE).blast!;
    const show = using(DEFENSE, car, DEFENSE, [[TOILET, 0, 15, Math.PI]]);
    show.run(15);
    aimAt(show.stage, 1, 0);
    let blast: SimEvent | undefined;
    ticksUntil(() => !!blast, () => (blast = show.run(1, {}, { attack: true }).find((e) => e.type === 'blast')));
    expect(blast).toMatchObject({ car: 0, slot: 'defense', reach: area });
    let widest = 0;
    for (let i = 0; i < 26; i++) {
      show.run(1);
      widest = Math.max(widest, ...show.all('hoop').filter((d) => near(d, blast as unknown as { x: number; z: number }, 0.6)).map((d) => d.width));
    }
    expect(widest).toBeGreaterThan(0.9 * area);
    expect(widest).toBeLessThan(1.3 * area);
  });

  it.each([['Xe Chảo', PAN], ['Lò Nướng Bánh', TOASTER]])('[E27] a shot that the strong shield of %s sends back keeps its look and gets the rings of its new owner', (_, car) => {
    const show = using(DEFENSE, car, DEFENSE, [[BLENDER, 0, 15, Math.PI]]);
    show.run(15);
    aimAt(show.stage, 1, 0);
    show.run(1, {}, { attack: true });
    let back = false;
    ticksUntil(() => back, () => (back = show.run(1).some((e) => e.type === 'mirrored')));
    show.run(4);
    const [p] = show.world.projectiles.filter((q) => q.owner === 0);
    const drawn = show.lasting();
    expect(drawn.some((d) => ['strawberry', 'banana', 'apple'].includes(d.shape) && Math.hypot(d.x - p.x, d.y - p.y, d.z - p.z) < 1e-6)).toBe(true);
    expect(drawn.filter((d) => d.shape === 'hoop' && d.color === rgb(PLAYER_COLORS[1]))).toEqual([]);
  });
});

// --- skills for moving ---

const MOVES = skills(MOVE);
const template = (car: number, kind: number) => skillOf<{ template: string }>(car, MOVE, kind).template;

describe('moves', () => {
  it.each(MOVES)('[E28] %s: its driver sees the road the whole time, and nothing of it stays', (_, car, kind) => {
    const show = using(MOVE, car, kind, [], 1);
    const { size, radius } = tuning.cars[car];
    let [shown, ticks, hidden] = [0, 0, 0];
    ticksUntil(() => show.car(0).slots[MOVE].active === 0, () => {
      ticks++;
      let covered = false;
      for (const d of lasting(show)) {
        shown++;
        // Whatever is ahead of the car lies low, or is no more than a piece of fruit that flies past. What jumps out of its roof is soon at its side.
        if (d.z > size.length / 2 + 0.4 && d.shape !== 'dashes') expect(d.y, d.shape).toBeLessThan(d.width < 1.1 ? 2 : 1.35);
        if (Math.hypot(d.x, d.z) < radius + 2) expect(d.y, d.shape).toBeLessThan(size.height * 1.35);
        covered ||= Math.abs(d.x) < 0.8 && d.y > 0.7 * size.height;
      }
      if (covered) hidden++;
      show.run(1, { throttle: 1 });
    });
    expect(shown).toBeGreaterThan(20);
    expect(hidden / ticks).toBeLessThan(0.12);
    show.run(1);
    ticksUntil(() => show.car(0).grounded && show.world.pools.length === 0, () => show.run(1));
    show.run(260);
    expect(show.lasting()).toEqual([]);
  });

  it('[E28] no two moves of all cars look alike', () => {
    const looks = MOVES.map(([, car, kind]) => {
      const show = using(MOVE, car, kind, [], 1);
      // All that is seen in the first two seconds, sparks and smoke too
      const seen = new Set<string>();
      for (let i = 0; i < 60; i++) {
        show.run(1, { throttle: 1 });
        for (const d of show.draw()) seen.add(`${d.shape} ${d.color.map((v) => v.toFixed(2))}`);
      }
      return [...seen].sort().join(' | ');
    });
    expect(new Set(looks).size).toBe(MOVES.length);
  });

  it.each(NINE)('[E28] the sprint of %s shoots out of both exhausts, backwards', (_, car) => {
    const { duration } = skillOf<SprintSkill>(car, MOVE);
    const show = using(MOVE, car, -1, [], 1);
    const { length } = tuning.cars[car].size;
    let burning = 0;
    for (let i = 0; i < duration - 4; i++) {
      show.run(1, { throttle: 1, steer: 0.4 });
      const { yaw } = show.car(0);
      const jets = lasting(show).filter((d) => (d.shape === 'jet' || d.shape === 'flame') && Math.abs(d.y - 0.72) < 0.01);
      expect(jets).toHaveLength(2);
      expect(jets.map((d) => Math.sign(d.x)).sort()).toEqual([-1, 1]);
      for (const d of jets) {
        expect(Math.abs(d.x)).toBeCloseTo(0.6, 6);
        expect(d.z).toBeCloseTo(0.15 - length / 2, 6);
        expect(topOf({ yaw: d.yaw - yaw, pitch: d.pitch })[2]).toBeLessThan(-0.9);
        if (d.height > 1.5) burning++;
      }
    }
    expect(burning).toBeGreaterThan(duration);
  });

  it('[E28] with an item one more ring runs out from under the car, in the colour of that item', () => {
    for (const [name, car, kind] of MOVES) {
      const windup = kind >= 0 ? skillOf<FlySkill>(car, MOVE, kind).windup ?? 0 : 0;
      const show = using(MOVE, car, kind);
      let rings = 0;
      for (let i = 0; i < windup + 10; i++) {
        show.run(1);
        rings = Math.max(rings, show.all('hoop').filter((d) => d.color === rgb(KIND_COLORS[MOVE])).length);
      }
      expect(rings, name).toBe(kind >= 0 ? 1 : 0);
    }
  });

  it('[E29] the rushes: a ball of the size of the car, a knife with its point ahead, and a whirl around the car', () => {
    expect([WASHER, BOARD, BLENDER].map((car) => template(car, MOVE))).toEqual(['rush', 'rush', 'rush']);
    const [ball, knife, whirl] = [WASHER, BOARD, BLENDER].map((car) => {
      const show = using(MOVE, car, MOVE, [], 1);
      show.run(20, { throttle: 1 });
      return lasting(show);
    });
    const roller = ball.filter((d) => d.shape === 'roller');
    expect(roller).toHaveLength(1);
    expect(Math.hypot(roller[0].x, roller[0].z)).toBeLessThan(0.01);
    const { size } = tuning.cars[WASHER];
    expect(roller[0].height).toBeGreaterThan(0.8 * size.height);
    expect(roller[0].y).toBeCloseTo(roller[0].height / 2, 1); // it rolls on the ground
    const blade = knife.filter((d) => d.shape === 'thing');
    expect(blade).toHaveLength(1);
    expect(Math.hypot(blade[0].x, blade[0].z)).toBeLessThan(1);
    expect(whirl.filter((d) => d.shape === 'whirl' && Math.hypot(d.x, d.z) < 0.01).length).toBeGreaterThanOrEqual(2);
    expect(whirl.filter((d) => ['banana', 'strawberry', 'apple'].includes(d.shape)).length).toBeGreaterThan(3);
  });

  it.each([['Máy Giặt', WASHER], ['Thớt', BOARD], ['Máy Xay', BLENDER]])('[E29] whoever is in the way of the rush of %s is sent off with a bang', (_, car) => {
    const show = using(MOVE, car, MOVE, [[TOILET, 0, 12]]);
    const { push } = skillOf<RushSkill>(car, MOVE, MOVE);
    let slam: Extract<SimEvent, { type: 'slam' }> | undefined;
    ticksUntil(() => !!slam, () => (slam = show.run(1, { throttle: 1 }).find((e) => e.type === 'slam') as typeof slam));
    const before = show.draw().filter((d) => near(d, slam!, 3)).length;
    expect(before).toBeGreaterThan(20);
    show.run(1, { throttle: 1 });
    expect(show.all('star').some((d) => near(d, slam!, 0.5) && d.width > 1)).toBe(true);
    expect(Math.hypot(show.car(1).vx, show.car(1).vz)).toBeGreaterThan(0.3 * push);
  });

  /** The spring of Chảo, with the end that is fixed to the car: from the car, like everything in `lasting`. */
  function coilOf(show: Show): (Drawn & { top: { x: number; y: number; z: number } }) | undefined {
    const [coil, ...more] = lasting(show).filter((d) => d.shape === 'spring');
    expect(more).toEqual([]);
    if (!coil) return undefined;
    const [x, y, z] = topOf(coil);
    return { ...coil, top: { x: coil.x + x * coil.height, y: coil.y + y * coil.height, z: coil.z + z * coil.height } };
  }

  it('[E29] with an item the spring of Chảo waits under its tail, pressed together, until its driver lets go of it', () => {
    const { size } = tuning.cars[PAN];
    for (const me of [0, 1]) {
      const show = new Show([[PAN, 0, 0], [TOILET, 40, 40]], flat, me);
      show.run(5);
      expect(coilOf(show)).toBeUndefined();
      show.give(0, MOVE);
      for (let i = 0; i < 40; i++) {
        show.run(1, { throttle: i > 20 ? 1 : 0 });
        const coil = coilOf(show)!;
        expect(coil.x).toBeCloseTo(0, 6);
        expect(coil.z).toBeLessThan(-0.3 * size.length); // under the tail and not around the car
        expect(coil.width).toBeLessThan(0.6 * size.width);
        expect(coil.top.y).toBeLessThan(0.25 * size.height);
        expect(coil.y).toBeGreaterThan(0);
        expect(coil.height).toBeLessThan(0.5);
      }
      // Of a car that hides nobody else sees it.
      show.car(0).effects.push({ kind: 'cloak', amount: 0, time: 60, by: 0 });
      expect(coilOf(show) === undefined).toBe(me === 1);
    }
  });

  it('[E29] let go, the spring pushes Chảo off the ground, hangs under its tail, and catches it when it comes down; a ring shows where', () => {
    const show = new Show([[PAN, 0, 0], [TOILET, 40, 40]]);
    const { height, cooldown } = skillOf<LeapSkill>(PAN, MOVE, MOVE);
    show.give(0, MOVE);
    show.run(30);
    const still = coilOf(show)!;
    show.run(1, { move: true });
    const from = { x: 0, z: show.car(0).z + still.z };
    const long: number[] = [];
    let top = 0;
    for (let i = 0; !show.car(0).grounded; i++) {
      const [car, coil] = [show.car(0), coilOf(show)!];
      top = Math.max(top, car.y);
      long.push(coil.height);
      expect(coil.top.y, `tick ${i}`).toBeCloseTo(still.top.y, 6); // it stays where it is fixed to the car
      expect(coil.top.z, `tick ${i}`).toBeCloseTo(still.top.z, 6);
      expect(coil.y, `tick ${i}`).toBeGreaterThan(-car.y - 0.1); // and never goes into the ground
      if (i < 8) { // as long as it pushes, its foot is where the car took off
        expect(car.y + coil.y, `tick ${i}`).toBeLessThan(0.3);
        expect(Math.abs(car.z + coil.z - from.z), `tick ${i}`).toBeLessThan(0.75);
      } else expect(coil.y, `tick ${i}`).toBeLessThan(coil.top.y - 0.3); // always under it
      const [mark] = lasting(show).filter((d) => d.shape === 'dashes');
      expect(mark.y).toBeCloseTo(-car.y + 0.07, 1);
      show.run(1);
    }
    expect(top).toBeGreaterThan(0.95 * height);
    const [pushed, calm] = [Math.max(...long.slice(0, 12)), long.slice(30, 50)];
    expect(pushed).toBeGreaterThan(3);
    for (const l of calm) expect(l).toBeLessThan(0.5 * pushed);
    const caught = Math.max(...long.slice(70));
    expect(caught).toBeGreaterThan(1.5 * calm.at(-1)!); // it reaches for the ground
    expect(long.at(-1)).toBeLessThan(0.5 * caught); // and is pressed together again
    // Back on the ground it winds itself up, and waits.
    const winding = Array.from({ length: cooldown + 2 }, () => {
      show.run(1);
      return coilOf(show)!.height;
    });
    expect(winding[0]).toBeGreaterThan(winding.at(-1)! + 0.05);
    expect(winding.at(-1)).toBeCloseTo(still.height, 1);
  });

  it('[E29] at every leap of Lò Nướng two giant slices jump out of its slots, one to each side', () => {
    const show = using(MOVE, TOASTER, MOVE);
    let widest = 0;
    const sides = new Set<number>();
    for (let i = 0; i < 30; i++) {
      show.run(1, { throttle: 1 });
      for (const d of around(show, 0).filter((o) => o.shape === 'toast' && o.width > 1)) {
        widest = Math.max(widest, d.width);
        if (Math.abs(d.x) > 0.8) sides.add(Math.sign(d.x));
      }
    }
    expect(widest).toBeGreaterThan(1.7);
    expect([...sides].sort()).toEqual([-1, 1]);
  });

  it.each([['Lavabo', LAVABO], ['Nồi Cơm Điện', COOKER]])('[E29] %s flies on a column that reaches down to the ground, with a ring where it meets that', (_, car) => {
    const { windup = 0 } = skillOf<FlySkill>(car, MOVE, MOVE);
    const show = using(MOVE, car, MOVE, [], 0);
    // The pressure rises first, if it has to: at both exhausts, and the car stays on the ground.
    for (let i = 1; i < windup; i++) {
      show.run(1);
      expect(show.car(0).grounded).toBe(true);
      expect(lasting(show).filter((d) => d.shape === 'ball' && Math.abs(d.y - 0.72) < 0.01)).toHaveLength(2);
    }
    show.run(50);
    const { y } = show.car(0);
    expect(y).toBeGreaterThan(2);
    const all = lasting(show);
    // From the car down to the ground without a gap: one long thing, or many on the way
    const column = all.filter((d) => ['jet', 'flame', 'ball', 'splash'].includes(d.shape) && Math.hypot(d.x, d.z) < 1);
    const lowest = Math.min(...column.map((d) => (d.shape === 'jet' && d.y < -1 ? d.y : topOf(d)[1] < -0.9 ? d.y - d.height : d.y)));
    expect(lowest).toBeLessThan(-0.85 * y);
    expect(Math.max(...column.map((d) => (d.shape === 'jet' && d.y < -1 ? d.y + d.height : d.y)))).toBeGreaterThan(-0.4);
    const [mark] = all.filter((d) => d.shape === 'dashes');
    expect(mark.y + y).toBeLessThan(0.2);
    ticksUntil(() => show.car(0).grounded, () => show.run(1));
    show.run(2);
    expect(lasting(show).filter((d) => d.shape === 'dashes')).toEqual([]);
  });
});

describe('water that stays at the foot of something', () => {
  it.each([
    ['Khiên Nước', DEFENSE, -1], ['Khiên Nước with an item', DEFENSE, DEFENSE], ['Động Cơ Phản Lực Nước with an item', MOVE, MOVE],
  ] as const)('[E35] stands there at its highest for as long as %s lasts, and does not go through a life of its own', (_, slot, kind) => {
    const show = using(slot, LAVABO, kind);
    for (let i = 0; i < 6; i++) {
      show.run(8);
      const [{ alpha }, ...more] = lasting(show).filter((d) => d.shape === 'splash');
      expect(more).toEqual([]);
      expect(alpha).toBeGreaterThanOrEqual(64); // packStill in liquid.ts
      expect(alpha % 1).toBeGreaterThan(0.2);
      expect(alpha % 1).toBeLessThan(0.4);
    }
  });
});

// --- what others have done to a car ---

describe('a car in trouble', () => {
  /** [what it is, whose work it is, how to do it] */
  const HARM: [string, number, (show: Show) => void][] = [
    ...[PAN, FRIDGE, WASHER, COOKER, BLENDER, BOARD, TOASTER, TOILET].map((car): [string, number, (show: Show) => void] => ['slow', car, (show) => slow(show.car(1), 0.3, 60, 0)]),
    ...[TOILET, LAVABO, WASHER, COOKER].map((car): [string, number, (show: Show) => void] => ['root', car, (show) => control(show.car(1), 'root', 60, 0)]),
    ['freeze', FRIDGE, (show) => control(show.car(1), 'freeze', 60, 0)],
    ['spin', TOASTER, (show) => control(show.car(1), 'spin', 60, 0)],
    ['burn', MICROWAVE, (show) => ignite(show.car(1), 5, 60, 0)],
  ];

  it('[E30] the same harm looks different from every car, is on the car it was done to, and goes when that is over', () => {
    const looks = HARM.map(([kind, by, hurt]) => {
      const show = new Show([[by, 0, 0], [TOILET, 0, 30]]);
      hurt(show);
      show.run(3);
      const on = show.lasting().filter((d) => near(d, show.car(1), 4));
      expect(on.length, `${kind} ${idOf(by)}`).toBeGreaterThanOrEqual(kind === 'root' && by === TOILET ? 3 : 4);
      for (const d of on) expect(d.y, `${kind} ${idOf(by)} ${d.shape}`).toBeLessThan(3.8);
      expect(show.lasting().filter((d) => near(d, show.car(0), 4))).toEqual([]);
      show.run(62);
      expect(show.lasting(), `${kind} ${idOf(by)}`).toEqual([]);
      return `${looksLike(on)}`;
    });
    expect(new Set(looks).size).toBe(HARM.length);
  });

  it('[E30] butter clings to its wheels once, also when it makes the car slide on top of that', () => {
    const butter = (...harm: ((show: Show) => void)[]) => {
      const show = new Show([[TOASTER, 0, 0], [TOILET, 0, 30]]);
      for (const hurt of harm) hurt(show);
      show.run(3);
      return show.lasting().filter((d) => d.shape === 'drop' && near(d, show.car(1), 4)).length; // stars and rings are for a car that slides
    };
    const clings = (show: Show) => slow(show.car(1), 0.3, 60, 0);
    const slides = (show: Show) => control(show.car(1), 'spin', 60, 0);
    expect(butter(slides)).toBeGreaterThan(0);
    expect(butter(clings, slides)).toBe(butter(clings));
  });

  it('[E30] a car held by dirty dishes has rings around all four wheels and lightning between them', () => {
    const show = new Show([[LAVABO, 0, 0], [TOILET, 0, 30]]);
    control(show.car(1), 'root', 90, 0);
    show.run(3);
    const { width, length } = tuning.cars[TOILET].size;
    const rings = around(show, 1).filter((d) => d.shape === 'hoop' && Math.abs(topOf(d)[1]) < 0.01);
    expect(rings).toHaveLength(4);
    expect(new Set(rings.map((d) => `${Math.sign(d.x)}${Math.sign(d.z)}`)).size).toBe(4);
    for (const d of rings) {
      expect(Math.abs(d.x)).toBeGreaterThan(0.45 * width);
      expect(Math.abs(d.z)).toBeLessThan(0.5 * length);
    }
    let arcs = 0;
    for (let i = 0; i < 30; i++) {
      show.run(1);
      arcs += show.all('arc').length;
    }
    expect(arcs).toBeGreaterThan(20);
  });

  it('[E30] where the block of Tủ Lạnh (Nộ) takes hold of a car, ice shoots up around it, in a ring in the colour of whoever holds it', () => {
    const show = new Show([[FRIDGE, 0, 0], [TOILET, 0, 4.2]], flat, 1);
    show.give(0, DEFENSE);
    const events = show.run(2, { defense: true });
    expect(events.filter((e) => e.type === 'held')).toMatchObject([{ car: 1, by: 0 }]);
    const colors = show.all('hoop').filter((d) => near(d, show.car(1), 0.1)).map((d) => d.color);
    for (const color of ['#ffffff', PLAYER_COLORS[0], ICE[2]]) expect(colors, color).toContain(rgb(color));
    // Four wheels in ice with three crystals each, and for a moment a ring of them that shoots out of the ground further out.
    const crystals = () => show.all('spike').filter((d) => near(d, show.car(1), 2)).length;
    expect(crystals()).toBeGreaterThan(12 + 5);
    show.run(65);
    expect(has(show.car(1), 'root')).toBe(true);
    expect(crystals()).toBeLessThan(12 + 4); // one or two are of the block itself
    expect(crystals()).toBeGreaterThanOrEqual(12);
  });

  it('[E30] burning, the wind of driving bends the flames back, and the car does not blink all the time', () => {
    const show = new Show([[MICROWAVE, 0, 0], [TOILET, 0, 20]]);
    const burn = () => ignite(show.car(1), 7, 30, 0);
    burn();
    show.run(4);
    const lean = () => {
      const flames = show.all('flame').filter((d) => near(d, show.car(1), 3));
      expect(flames.length).toBeGreaterThanOrEqual(6); // and one that has come loose now and then
      return flames.map((d) => topOf(d)[2]).sort((a, b) => a - b)[flames.length >> 1];
    };
    expect(Math.abs(lean())).toBeLessThan(0.01);
    show.car(1).vz = 18;
    expect(lean()).toBeLessThan(-0.4);
    show.car(1).vz = 0;
    for (let i = 0; i < 120; i++) {
      burn();
      show.run(1);
    }
    expect(show.car(1).hp).toBeLessThan(tuning.cars[TOILET].hp - 10);
    expect(show.flashes[1]).toBeLessThan(6);
  });

  it('[E30] what is under the wheels of a car that slides is what lies there: oil, soap, butter or ice, and water for the rest', () => {
    const looks = [model('pan'), WASHER, TOASTER, FRIDGE, TOILET].map((car) => {
      const show = new Show([[car, 0, 0], [TOILET, 0, 30]]);
      const c = show.car(1);
      c.slipTime = 90;
      if (car !== TOILET) {
        show.world.pools.push({ id: 5, owner: 0, model: car, slot: car === FRIDGE ? MOVE : 1, strong: car === FRIDGE, x: 0, y: 0, z: 30, x2: 0, y2: 0, z2: 30, age: 40, grow: 0, rest: 0 });
      }
      show.run(1);
      show.world.pools.length = 0;
      const seen = new Set<string>();
      for (let i = 0; i < 24; i++) {
        show.run(1);
        for (const d of show.draw()) if (near(d, c, 4) && d.width > 0.05) seen.add(`${d.shape} ${d.color.map((v) => v.toFixed(2))}`);
      }
      expect(seen.size).toBeGreaterThan(0);
      return [...seen].sort().join(' | ');
    });
    expect(new Set(looks).size).toBe(looks.length);
  });
});

// --- giant things ---

describe('giant things', () => {
  it.each(tuning.cars.map(({ name }, i) => [name, i] as const))('[E31] that of %s waits on the roof, grows up in flight, and breaks in its own way, as far as it hurts', (_, car) => {
    const show = new Show([[car, 0, 0], [TOILET, 0, 26]]);
    show.give(0, GIANT);
    show.run(10);
    const [small, ...more] = show.all('thing');
    expect(more).toEqual([]);
    expect(small.y).toBeGreaterThan(2.2);
    aimAt(show.stage, 0, 1);
    show.run(1, { attack: true });
    let biggest = 0;
    let smash: SimEvent | undefined;
    ticksUntil(() => !!smash, () => {
      for (const p of show.world.projectiles) biggest = Math.max(biggest, ...show.all('thing').filter((d) => Math.hypot(d.x - p.x, d.z - p.z) < 0.01).map((d) => d.width));
      smash = show.run(1).find((e) => e.type === 'smash');
    });
    expect(biggest).toBeGreaterThan(2.2 * small.width);
    const { blast: { area }, whirl } = tuning.cars[car].boosted[GIANT] as HurlSkill;
    // One that leaves a whirl shows how far that reaches, around the place where it stands.
    const [pool] = show.world.pools;
    expect(!!pool).toBe(!!whirl);
    let [widest, most] = [0, 0];
    for (let i = 0; i < 28; i++) {
      show.run(1);
      const at = pool ?? (smash as unknown as { x: number; z: number });
      const bits = show.draw().filter((d) => near(d, at, 12));
      most = Math.max(most, bits.length);
      widest = Math.max(widest, ...bits.filter((d) => d.shape === 'hoop' && near(d, at, 0.1)).map((d) => d.width));
    }
    expect(most).toBeGreaterThan(40);
    expect(widest).toBeGreaterThan(1.1 * Math.max(area, 2.6));
    expect(widest).toBeLessThan(1.35 * Math.max(area, 2.6));
    show.car(0).slots[ATTACK].boost = 0;
    show.run(300);
    expect(show.draw().filter((d) => !isAura(d))).toEqual([]);
  });

  it('[E35] Bồn Cầu: the tornado of the whirl grows up with it, stands for as long as it has hold of the cars, and is about to break when it lets go', () => {
    const show = new Show([[TOILET, 0, 0], [PAN, 0, 20]], flat, 1);
    show.give(0, GIANT);
    aimAt(show.stage, 0, 1);
    show.run(1, { attack: true });
    ticksUntil(() => show.world.pools.length > 0, () => show.run(1));
    const pictures: Drawn[] = [];
    while (show.world.pools.length) {
      const [tornado, ...more] = show.lasting().filter((d) => d.shape === 'tornado');
      expect(more).toEqual([]);
      pictures.push(tornado);
      show.run(1);
    }
    expect(show.all('tornado')).toEqual([]);
    expect(new Set(pictures.map(({ alpha }) => Math.floor(alpha))).size).toBe(1); // one and the same
    const lives = pictures.map(({ alpha }) => alpha % 1);
    expect(lives[0]).toBeLessThan(0.05);
    for (let i = 1; i < lives.length; i++) expect(lives[i]).toBeGreaterThan(lives[i - 1]);
    // Up there it has a waist that is about to tear (tornado.ts). Further on it would be gone before the cars fly.
    expect(lives[lives.length - 1]).toBeGreaterThan(0.7);
    expect(lives[lives.length - 1]).toBeLessThan(0.9);
  });

  it('[E31] no two of them break alike', () => {
    const looks = tuning.cars.map((_, car) => {
      const show = new Show([[car, 0, 0], [TOILET, 0, 26]], flat, 1);
      show.give(0, GIANT);
      aimAt(show.stage, 0, 1);
      show.run(1, { attack: true });
      show.car(0).slots[ATTACK].boost = 0;
      ticksUntil(() => show.stage.events.some((e) => e.type === 'smash'), () => show.run(1));
      show.run(4);
      return looksLike(show.draw().filter((d) => near(d, show.car(1), 12)));
    });
    expect(new Set(looks).size).toBe(tuning.cars.length);
  });
});
