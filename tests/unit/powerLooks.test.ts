import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Logger } from '@babylonjs/core/Misc/logger';
import { Scene } from '@babylonjs/core/scene';
import { describe, expect, it } from 'vitest';
import { SOUNDS } from '../../src/audio/sounds';
import { give, has, strongest } from '../../src/game/effects';
import type { SimEvent } from '../../src/game/events';
import { dropItem } from '../../src/game/items';
import { KINDS, RAPID, SHACKLE, THUNDER, powerOf } from '../../src/game/tuning';
import { createMaterials } from '../../src/render/materials';
import { BOLT, DANGER, KIND_COLORS, STORM, rgb } from '../../src/render/palette';
import { createShapes } from '../../src/render/shapes';
import { ALL_CARS, flat, spec, ticksUntil, tuning } from './helpers';
import { PAN, TOILET } from './nine';
import type { Drawn, ShapeName } from './paper';
import { Radio, names } from './radio';
import { Show, near } from './show';

// What the items that are not for one skill look and sound like ([I37] and [I38] in design/systems/items.md, section 9, and effects.md,
// 3.18). What they do is in powerItems.test.ts.

Logger.LogLevels = Logger.WarningLogLevel | Logger.ErrorLogLevel; // not the greeting of the engine

const { drops, powerRules } = tuning;
const [rapid, , shackle] = [RAPID, THUNDER, SHACKLE].map((kind) => powerOf(kind, tuning)!);
const { delay: DELAY } = powerRules;
const HERE = { x: 0, z: 0 };
const ALL = [['Sét Đánh', THUNDER], ['Trói Chân Tất Cả', SHACKLE]] as const;

type Fight = Show | Radio;
/** Send one down to the middle of the field: it lands after so many ticks. */
const send = (f: Fight, kind: number, fall = 1): void => dropItem(f.stage.world, kind, { x: 0, y: 0, z: 0 }, fall, flat, tuning);
/** Car `i` picks one up on this very tick. Returns what that shows or sounds like. */
function take(f: Show, i: number, kind: number): SimEvent[];
function take(f: Radio, i: number, kind: number): ReturnType<Radio['run']>;
function take(f: Fight, i: number, kind: number) {
  dropItem(f.stage.world, kind, f.car(i), 1, flat, tuning);
  return f.run(1);
}
const sameColor = (d: Drawn, color: string) => d.color.every((c, i) => Math.abs(c - rgb(color)[i]) < 1e-6);
/** What is drawn around a place, apart from sparks and smoke. */
const there = (show: Show, at: { x: number; z: number } = HERE, reach = 0.6): Drawn[] => show.lasting().filter((d) => near(d, at, reach));
const only = (list: Drawn[], shape: ShapeName): Drawn[] => list.filter((d) => d.shape === shape);

describe('an item for the whole arena, before anybody has it', () => {
  it.each(ALL)('[I37] %s shows from all over the arena, in its own colour, falling and lying there. Its light makes way for whoever comes near', (_, kind) => {
    const columns = (away: number, fall: number) => {
      const show = new Show([[TOILET, away, 0]]);
      send(show, kind, fall);
      show.run(60);
      return only(there(show), 'wall').filter((d) => d.height > 10);
    };
    for (const fall of [1, drops.warning]) {
      for (const away of [36, 60, 90]) {
        const [wide, bright, ...more] = columns(away, fall);
        expect(more).toEqual([]);
        expect([wide.height, bright.height]).toEqual([45, 45]);
        expect(sameColor(wide, KIND_COLORS[kind])).toBe(true);
        expect(wide.alpha).toBeGreaterThan(0.5);
      }
      expect(columns(12, fall)).toEqual([]);
      const alphas = [14, 20, 26, 34].map((away) => columns(away, fall)[0].alpha);
      for (let i = 1; i < alphas.length; i++) expect(alphas[i]).toBeGreaterThan(alphas[i - 1]);
    }
  });

  it('[I37] it is bigger than an item for whoever finds it, its light is wider, and rings run out from it over the ground', () => {
    const [mine, ...others] = [RAPID, THUNDER, SHACKLE].map((kind) => {
      const show = new Show([[TOILET, 60, 0]]);
      send(show, kind);
      show.run(60);
      const [item] = only(there(show), 'pickup');
      expect(item.kind).toBe(kind);
      const rings: number[][] = [];
      for (let i = 0; i < 40; i++) {
        show.run(1);
        rings.push(only(there(show), 'hoop').map((d) => d.width));
      }
      return { size: item.width, light: Math.max(...only(there(show), 'wall').filter((d) => d.height > 10).map((d) => d.width)), rings };
    });
    for (const all of others) {
      expect(all.size).toBeGreaterThan(1.4 * mine.size);
      expect(all.light).toBeGreaterThan(3 * mine.light);
      // Two at a time, and each of them only ever gets wider, until it starts again.
      for (const widths of all.rings) expect(widths).toHaveLength(2);
      const steps = all.rings.slice(1).flatMap((now, i) => now.map((w, k) => w - all.rings[i][k]));
      expect(steps.filter((s) => s < 0).length).toBeLessThan(4);
      expect(Math.max(...all.rings.flat())).toBeGreaterThan(drops.reach + 5);
    }
    expect(mine.rings.flat()).toEqual([]);
  });

  it('[I37] it is not taken for a trap: nothing around it is red, and it floats', () => {
    for (const [, kind] of ALL) {
      const show = new Show([[TOILET, 20, 0]]);
      send(show, kind);
      show.run(60);
      const now = there(show);
      expect(now.filter((d) => sameColor(d, DANGER))).toEqual([]);
      expect(only(now, 'pickup')[0].y).toBeGreaterThan(1.2);
      expect(only(now, 'dashes').every((d) => sameColor(d, KIND_COLORS[kind]))).toBe(true);
    }
  });

  it('[I37] when somebody takes it a wave runs out over the ground, much further than from any other', () => {
    const wave = (kind: number) => {
      const show = new Show([[TOILET, 0, 0], [PAN, 50, 0]]);
      take(show, 0, kind);
      let far = 0;
      for (let i = 0; i < 45; i++) {
        show.run(1);
        far = Math.max(far, ...show.draw().filter((d) => d.shape === 'hoop' && near(d, show.car(0), 1)).map((d) => d.width));
      }
      return far;
    };
    for (const [, kind] of ALL) expect(wave(kind)).toBeGreaterThan(18);
    expect(wave(RAPID)).toBeLessThan(8);
  });
});

/** Where a piece of lightning begins, and where it ends: it runs along its own length, and nothing may have turned that away. */
function ends({ x, y, z, length, yaw, pitch, roll }: Drawn): [Place, Place] {
  expect(roll).toBe(0);
  const flat = length * Math.cos(pitch);
  return [{ x, y, z }, { x: x + flat * Math.sin(yaw), y: y + length * Math.sin(pitch), z: z + flat * Math.cos(yaw) }];
}
type Place = { x: number; y: number; z: number };
/** Its clouds: the puffs of smoke high over a car. */
const storm = (show: Show, i: number): Drawn[] => {
  const c = show.car(i);
  return show.lasting().filter((d) => d.shape === 'ball' && near(d, c, 7) && d.y > c.y + 4);
};

describe('what is on its way to everybody else', () => {
  it.each(ALL)('[I37] %s: a ring in its colour closes around every other car until it comes down', (_, kind) => {
    const show = new Show([[TOILET, 0, 0], [PAN, 30, 0], [PAN, 0, 60]]);
    take(show, 0, kind);
    for (const i of [1, 2]) expect(only(there(show, show.car(i)), 'dashes')).toHaveLength(1);
    const wide: number[] = [];
    for (let t = 0; t < DELAY; t++) {
      const [ring, ...more] = only(there(show, show.car(1)), 'dashes');
      expect(more).toEqual([]);
      expect(sameColor(ring, KIND_COLORS[kind])).toBe(true);
      wide.push(ring.width);
      expect(only(there(show, show.car(0)), 'dashes')).toEqual([]); // nothing threatens whoever took it
      show.run(1);
    }
    for (let i = 1; i < wide.length; i++) expect(wide[i]).toBeLessThan(wide[i - 1]);
    const { radius } = spec(show.car(1));
    expect(wide[0]).toBeGreaterThan(radius + 5);
    expect(wide.at(-1)).toBeCloseTo(radius + 0.6, 1);
    // What is left is the ring around whoever is tied up, whatever it was that did it.
    expect(only(there(show, show.car(1)), 'dashes').map((d) => d.width < radius + 0.6)).toEqual(kind === SHACKLE ? [true] : []);
  });

  it('[I37] a storm gathers over every other car, goes along with it, lights up from inside and feels for it with lightning', () => {
    const show = new Show([[TOILET, 0, 0], [PAN, 30, 0]]);
    show.run(60, {}, { throttle: 1 });
    take(show, 0, THUNDER);
    let [lit, feelers] = [0, 0];
    const size: number[] = [];
    for (let t = 1; t < DELAY; t++) {
      show.run(1, {}, { throttle: 1 });
      const clouds = storm(show, 1);
      size.push(clouds.reduce((sum, d) => sum + d.width, 0));
      lit += clouds.filter((d) => sameColor(d, BOLT[1])).length;
      expect(clouds.every((d) => [BOLT[1], ...STORM].some((color) => sameColor(d, color)))).toBe(true);
      feelers += show.all('arc').filter((d) => near(d, show.car(1), 4) && d.y > 3).length;
      expect(storm(show, 0)).toEqual([]);
    }
    expect(show.car(1).z).toBeGreaterThan(15); // it has gone a long way with it
    expect(storm(show, 1)).toHaveLength(7);
    // They have come together over its roof by then, not all around it.
    for (const d of storm(show, 1)) expect(near(d, show.car(1), 2)).toBe(true);
    expect(size[25]).toBeGreaterThan(2 * size[3]);
    expect([lit > 10, feelers > 10]).toEqual([true, true]);
    // What feels for it comes out of the cloud, and has reached its roof by then.
    const feeling = show.all('arc').filter((d) => near(d, show.car(1), 4)).map(ends);
    expect(feeling).toHaveLength(2);
    for (const [from, to] of feeling) {
      expect(from.y).toBeGreaterThan(5);
      expect(to.y).toBeLessThan(2);
      expect(Math.hypot(to.x - show.car(1).x, to.z - show.car(1).z)).toBeLessThan(0.5);
    }
    show.run(1);
    expect(storm(show, 1)).toEqual([]);
  });

  it('[I37] four balls of iron drop out of the sky, faster and faster, right to the wheels of every other car', () => {
    const show = new Show([[TOILET, 0, 0], [PAN, 30, 0]]);
    show.run(60, {}, { throttle: 1 });
    take(show, 0, SHACKLE);
    const high: number[] = [];
    for (let t = 1; t < DELAY; t++) {
      show.run(1, {}, { throttle: 1 });
      const falling = show.all('fetter');
      expect(falling).toHaveLength(4);
      const feet = show.views[1].feet(show.car(1));
      falling.forEach((d, w) => expect(Math.hypot(d.x - feet[w].x, d.z - feet[w].z)).toBeLessThan(1e-6));
      expect(new Set(falling.map((d) => d.y)).size).toBe(1);
      high.push(falling[0].y);
    }
    expect(high[0]).toBeGreaterThan(17);
    expect(high.at(-1)).toBeLessThan(1);
    for (let i = 2; i < high.length; i++) expect(high[i - 1] - high[i]).toBeGreaterThan(high[i - 2] - high[i - 1]);
  });
});

describe('lightning', () => {
  /** Where it is seen, tick by tick, from the one on which it strikes. */
  function bolts(calm: boolean, safe = false): { show: Show; seen: Drawn[][]; at: { x: number; z: number } } {
    const show = new Show([[TOILET, 0, 0], [PAN, 30, 0]]);
    if (calm) show.calm();
    show.run(60, {}, { throttle: 1 });
    take(show, 0, THUNDER);
    show.run(DELAY - 1, {}, { throttle: 1 });
    if (safe) give(show.car(1), 'invulnerable', 60);
    const e = show.run(1, {}, { throttle: 1 }).find((o) => o.type === 'struck')!;
    const seen: Drawn[][] = [];
    for (let t = 0; t < 40; t++) {
      seen.push(show.all('thunder'));
      show.run(1, {}, { throttle: 1 });
    }
    return { show, seen, at: { x: e.x, z: e.z } };
  }
  /** How often it comes, and for how many ticks from the first to the last. */
  const strokes = (seen: Drawn[][]) => {
    const on = seen.map((list) => list.length > 0);
    return { times: on.filter((now, i) => now && !on[i - 1]).length, ticks: on.lastIndexOf(true) + 1 };
  };

  it('[I37] comes down from the sky to the ground where the car was, three times within half a second, each time another way', () => {
    const { show, seen, at } = bolts(false);
    expect(strokes(seen)).toEqual({ times: 3, ticks: 27 });
    const all = seen.flat();
    for (const d of all) {
      expect(d.height).toBe(45);
      expect(d.y).toBeCloseTo(0.1, 9);
      expect(Math.hypot(d.x - at.x, d.z - at.z)).toBeLessThan(1e-6); // it stays where it struck
      expect(d.width).toBeGreaterThan(5);
    }
    expect(new Set(all.map((d) => d.yaw)).size).toBe(3);
    expect(Math.hypot(show.car(1).x - at.x, show.car(1).z - at.z)).toBeGreaterThan(3); // and the car is somewhere else by then
  });

  it('[I37] strikes once, without a flicker, for whoever has asked for that, and no cloud lights up', () => {
    expect(strokes(bolts(true).seen)).toEqual({ times: 1, ticks: 27 });
    const show = new Show([[TOILET, 0, 0], [PAN, 30, 0]]).calm();
    take(show, 0, THUNDER);
    for (let t = 1; t < DELAY; t++) {
      show.run(1);
      expect(storm(show, 1).filter((d) => sameColor(d, BOLT[1]))).toEqual([]);
    }
  });

  it('[I37] it crackles over the car for a moment longer, and leaves a black spot. On a closed lid it ends, and does neither', () => {
    for (const safe of [false, true]) {
      const { show, seen, at } = bolts(false, safe);
      expect(seen[0][0].y > 1).toBe(safe);
      const spots = show.draw().filter((d) => d.shape === 'splat' && near(d, at, 0.5));
      expect(spots).toHaveLength(safe ? 0 : 1);
    }
    const show = new Show([[TOILET, 0, 0], [PAN, 30, 0]]);
    take(show, 0, THUNDER);
    show.run(DELAY);
    const crackles: number[] = [];
    for (let t = 0; t < 100; t++) {
      const arcs = show.all('arc').filter((d) => near(d, show.car(1), 3)).map(ends);
      crackles.push(arcs.length);
      const { radius, size } = spec(show.car(1));
      for (const at of arcs.flat()) {
        expect(Math.hypot(at.x - 30, at.z)).toBeLessThan(radius); // it runs over the car, and does not fly away from it
        expect(Math.abs(at.y - size.height / 2)).toBeLessThan(0.7 * size.height);
      }
      show.run(1);
    }
    expect(crackles[0]).toBeGreaterThanOrEqual(4);
    expect(crackles[70]).toBeGreaterThan(0);
    for (let i = 1; i < crackles.length; i++) expect(crackles[i]).toBeLessThanOrEqual(crackles[i - 1]);
    expect(crackles.slice(79)).toEqual(Array(21).fill(0));
  });
});

describe('irons', () => {
  it('[I37] a ball and chain at every wheel for as long as they hold, on every car, and then they fly off', () => {
    const show = new Show([[TOILET, 0, 0], ...ALL_CARS.map((m, i): [number, number, number, number] => [m, 30 + 14 * i, 10, i])]);
    take(show, 0, SHACKLE);
    show.run(DELAY);
    for (let t = 0; t < shackle.root; t += 10) {
      const irons = show.all('fetter');
      expect(irons, `${t}`).toHaveLength(40);
      if (t > 60) for (const d of irons) expect(d.y).toBeCloseTo(0, 2); // they hopped when they came down
      show.run(10);
    }
    for (const c of show.world.cars.slice(1)) {
      const irons = show.all('fetter').filter((d) => near(d, c, 3));
      if (has(c, 'root')) expect(irons).toHaveLength(4);
    }
    ticksUntil(() => !has(show.car(1), 'root'), () => show.run(1));
    show.run(1);
    expect(show.all('fetter')).toEqual([]);
    for (const c of show.world.cars.slice(1)) expect(show.draw().filter((d) => near(d, c, 5) && d.shape === 'scrap').length, spec(c).id).toBeGreaterThan(5);
  });

  it('[I37] every ball lies beside its car and not under it, and their chains do not cross', () => {
    const show = new Show([[TOILET, 0, 0], [PAN, 30, 0]]);
    take(show, 0, SHACKLE);
    show.run(DELAY + 60);
    const balls = show.all('fetter').map((d) => ({ x: d.x + 1.02 * d.width * Math.sin(d.yaw) - 30, z: d.z + 1.02 * d.width * Math.cos(d.yaw) }));
    const { size } = spec(show.car(1));
    balls.forEach(({ x }) => expect(Math.abs(x)).toBeGreaterThan(size.width / 2));
    expect(balls.map(({ x, z }) => [Math.sign(x), Math.sign(z)])).toEqual([[-1, 1], [1, 1], [-1, -1], [1, -1]]);
    for (const a of balls) for (const b of balls) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.5);
  });

  it('[I37] on a car that nothing can hold they go to pieces, and none of them stays', () => {
    const show = new Show([[TOILET, 0, 0], [PAN, 30, 0]]);
    take(show, 0, SHACKLE);
    show.run(DELAY - 1);
    expect(show.all('fetter')).toHaveLength(4);
    give(show.car(1), 'invulnerable', 60);
    show.run(1);
    expect(show.all('fetter')).toEqual([]);
    expect(show.draw().filter((d) => near(d, show.car(1), 5) && d.shape === 'scrap').length).toBeGreaterThan(8);
  });
});

describe('every skill ready again in no time', () => {
  /** The minutes of the clock around a car, and its hands. */
  const clock = (show: Show, i: number) => there(show, show.car(i)).filter((d) => d.shape === 'rim' || d.shape === 'crescent');

  it('[I37] a clock runs around whoever has it for as long as it lasts, flickers in the last 2 s, and nobody else has one', () => {
    const show = new Show([[TOILET, 0, 0], [PAN, 30, 0]]);
    take(show, 0, RAPID);
    const dim: number[] = [];
    for (let left = rapid.duration; left > 1; left--) {
      const now = clock(show, 0);
      expect(now.map((d) => d.shape).sort(), `${left}`).toEqual(['crescent', 'crescent', 'rim']);
      expect(clock(show, 1)).toEqual([]);
      if (now[0].alpha < 0.5) dim.push(left);
      show.run(1);
    }
    expect(Math.max(...dim)).toBeLessThanOrEqual(120);
    expect(dim.length).toBeGreaterThan(30);
    show.run(1);
    expect(clock(show, 0)).toEqual([]);
  });

  it('[I37] its hands chase each other around the car', () => {
    const show = new Show([[TOILET, 0, 0]]);
    take(show, 0, RAPID);
    const turns = Array.from({ length: 30 }, () => {
      show.run(1);
      return only(clock(show, 0), 'crescent').map((d) => d.roll);
    });
    for (const [a, b] of turns) expect(Math.abs(b - a)).toBeCloseTo(Math.PI, 9);
    for (let i = 1; i < turns.length; i++) expect(turns[i][0]).toBeGreaterThan(turns[i - 1][0]);
    expect(turns.at(-1)![0] - turns[0][0]).toBeGreaterThan(3); // round and round, not like a clock that has time
  });
});

describe('nineteen cars at once', () => {
  const scene = new Scene(new NullEngine());
  const shapes = createShapes(scene, createMaterials(scene), flat) as unknown as Record<string, { limit: number }>;

  it.each(ALL)('[I37] %s: no shape runs out of copies, none is drawn inside out, and nobody is left without sparks', (_, kind) => {
    const show = new Show(Array.from({ length: 20 }, (_, i) => [i % 10, 25 * Math.sin(i * 0.314), 25 * Math.cos(i * 0.314), i]));
    take(show, 0, kind);
    const most = new Map<string, number>();
    let bits = 0;
    for (let t = 0; t < DELAY + 90; t++) {
      show.run(1);
      const now = new Map<string, number>();
      for (const { shape, width, height, length } of show.lasting()) {
        // Lightning may go the other way round: it has no inside.
        if (shape !== 'arc') expect(width * height * length, `${shape} ${t}`).toBeGreaterThanOrEqual(0);
        now.set(shape, (now.get(shape) ?? 0) + 1);
      }
      for (const [shape, n] of now) most.set(shape, Math.max(most.get(shape) ?? 0, n));
      bits = Math.max(bits, (show.particles as unknown as { list: unknown[] }).list.length);
    }
    expect(most.get(kind === THUNDER ? 'thunder' : 'fetter')).toBe(kind === THUNDER ? 19 : 76);
    for (const [shape, n] of most) if (shapes[shape]?.limit) expect(n, shape).toBeLessThanOrEqual(shapes[shape].limit);
    expect(bits).toBeGreaterThan(100);
    expect(bits).toBeLessThan(700); // more than that, and the first of them would be gone again
  });
});

describe('what they sound like', () => {
  it.each(ALL)('[I38] %s announces itself all over the arena when it appears, and again, deeper, when somebody has it', (_, kind) => {
    for (const taker of [0, 1]) {
      const radio = new Radio([[TOILET, 80, 0], [PAN, 40, 0]]);
      send(radio, kind, 30);
      const cues = radio.run(60);
      expect(names(cues)).toEqual(['signal']); // once, and it lands without a sound
      expect(cues[0].own).toBe(true); // however far away it is
      const [taken, ...more] = take(radio, taker, kind);
      expect(more).toEqual([]);
      expect(taken).toMatchObject({ sound: 'signal', own: true, volume: 1, rate: 1 });
      expect(cues[0].rate).toBeGreaterThan(taken.rate);
      expect(cues[0].volume).toBeLessThan(taken.volume);
    }
  });

  it('[I38] an item for whoever finds it comes without a sound, and the alarm clock goes off when it is taken', () => {
    const radio = new Radio([[TOILET, 20, 0], [PAN, 40, 0]]);
    send(radio, RAPID, 30);
    expect(names(radio.run(60))).toEqual([]);
    for (const i of [0, 1]) expect(take(radio, i, RAPID).map((c) => [c.sound, c.own])).toEqual([['rapidUp', i === 0], ['bell', i === 0]]);
    for (let kind = 0; kind < KINDS.length; kind++) expect(names(take(radio, 0, kind))).not.toContain('bell');
  });

  it('[I38] lightning is one bang, however many it strikes: on the car of the player, or else the nearest', () => {
    for (const me of [0, 1, 3]) {
      const radio = new Radio([[TOILET, 0, 0], [PAN, 50, 0], [PAN, 20, 0], [PAN, 30, 0]], me);
      take(radio, 0, THUNDER);
      expect(names(radio.run(DELAY - 1))).toEqual([]);
      const cues = radio.run(1).filter(({ sound }) => sound.startsWith('thunder'));
      expect(names(cues)).toEqual(['thunderClap', 'thunderRoll', 'thunderFizz']);
      const at = radio.car(me === 0 ? 2 : me);
      for (const cue of cues) expect(cue).toMatchObject({ x: at.x, z: at.z, own: me !== 0 });
      expect(names(radio.run(120))).toEqual([]);
    }
  });

  it('[I38] before that something charges over the cars, louder and higher and higher, and stops when it strikes', () => {
    const radio = new Radio([[TOILET, 0, 0], [PAN, 20, 0], [PAN, 40, 0]]);
    take(radio, 0, THUNDER);
    expect(radio.hum('storm0')).toBeUndefined();
    let last = { volume: 0, rate: 0 };
    for (let t = 1; t < DELAY; t++) {
      radio.run(1);
      const [first, second] = [radio.hum('storm1')!, radio.hum('storm2')!];
      expect([first.sound, first.x, second.x]).toEqual(['storm', 20, 40]);
      expect(first.volume!).toBeGreaterThan(last.volume);
      expect(first.rate!).toBeGreaterThan(last.rate);
      last = { volume: first.volume!, rate: first.rate! };
    }
    expect(last.rate).toBeGreaterThan(1.6);
    radio.run(1);
    expect(radio.hums().filter((h) => h.key.startsWith('storm'))).toEqual([]);
  });

  it('[I38] irons: one crash and one lock for all of them, and a break for each car that comes free or was safe from them', () => {
    for (const me of [0, 1]) {
      const radio = new Radio([[TOILET, 0, 0], [PAN, 20, 0], [PAN, 40, 0]], me);
      take(radio, 0, SHACKLE);
      expect(names(radio.run(DELAY - 1))).toEqual([]);
      expect(radio.run(1).map((c) => [c.sound, c.x, c.own])).toEqual([['ironFalls', 20, me === 1], ['ironLock', 20, me === 1]]);
      expect(names(radio.run(shackle.root - 1))).toEqual([]);
      const free = radio.run(2);
      expect(names(free)).toEqual(['chainBreak', 'chainBreak']);
      expect(free.map((c) => c.x).sort()).toEqual([20, 40]);
    }
    const radio = new Radio([[TOILET, 0, 0], [PAN, 20, 0]]);
    take(radio, 0, SHACKLE);
    radio.run(DELAY - 1);
    give(radio.car(1), 'invulnerable', 60);
    expect(names(radio.run(1))).toEqual(['ironFalls', 'chainBreak']);
    expect(names(radio.run(300))).toEqual([]);
  });

  it('[I38] the clock ticks twice a second for the last 3 s, only for the player who has it, and never twice for one beat', () => {
    for (const me of [0, 1]) {
      const radio = new Radio([[TOILET, 0, 0], [PAN, 20, 0]], me);
      take(radio, 0, RAPID);
      const beats: number[] = [];
      let effect = strongest(radio.car(0), 'rapid');
      for (let t = 1; effect; t++, effect = strongest(radio.car(0), 'rapid')) {
        // In a match on a server its time may jump back a little, right after a beat as well.
        if (t % 31 === 0 && effect.time > 10) effect.time += 4;
        const { time } = effect;
        for (const { sound, own } of radio.run(1)) {
          expect([sound, own]).toEqual(['hurry', true]);
          beats.push(time - 1);
        }
      }
      expect(beats).toHaveLength(me === 1 ? 0 : 6);
      beats.forEach((left, i) => expect(Math.abs(left - (180 - 30 * i)), `${i}`).toBeLessThanOrEqual(1));
    }
  });

  it('[I38] none of them is an old sound that has only been given another name: whatever is shared sounds higher or lower here', () => {
    const NEW = ['signal', 'storm', 'thunderClap', 'thunderRoll', 'thunderFizz', 'ironFalls', 'ironLock', 'rapidUp', 'bell', 'hurry'] as const;
    for (const id of NEW) {
      const { files, rate = 1 } = SOUNDS[id] as { files: string[]; rate?: number };
      for (const [other, sound] of Object.entries(SOUNDS)) {
        if (other === id || !(sound.files as string[]).some((file) => files.includes(file))) continue;
        expect(Math.abs(((sound as { rate?: number }).rate ?? 1) - rate), `${id} and ${other}`).toBeGreaterThan(0.02);
      }
    }
  });
});
