import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Logger } from '@babylonjs/core/Misc/logger';
import { Scene } from '@babylonjs/core/scene';
import { describe, expect, it } from 'vitest';
import { SOUNDS, type SoundId } from '../../src/audio/sounds';
import { control, give, has } from '../../src/game/effects';
import { dropItem, hazardOf } from '../../src/game/items';
import { HAZARDS, KINDS, type HazardId } from '../../src/game/tuning';
import { HURRY, PANIC, ticksLeft } from '../../src/render/fuse';
import { createMaterials } from '../../src/render/materials';
import { DANGER, KIND_COLORS, rgb } from '../../src/render/palette';
import { createShapes } from '../../src/render/shapes';
import { ALL_CARS, PLAIN_MINE, flat, lay, spec, ticksUntil, tuning } from './helpers';
import { LAVABO, PAN, TOILET } from './nine';
import type { Drawn, ShapeName } from './paper';
import { Radio, names } from './radio';
import { Show, around, near } from './show';

// What the traps from the sky look and sound like ([I26] and [I27] in design/systems/items.md, section 9, and effects.md, 3.17).
// What they do is in fallingTraps.test.ts.

Logger.LogLevels = Logger.WarningLogLevel | Logger.ErrorLogLevel; // not the greeting of the engine

const { hazards, hazardRules, drops } = tuning;
const kindOf = (id: HazardId): number => KINDS.length + HAZARDS.indexOf(id);
const BOMB = kindOf('bomb');
const TIES = ['gum', 'rope', 'chain'] as const;
const { area } = hazardOf(BOMB, tuning)!.blast!;
const HERE = { x: 0, z: 0 };

type Fight = Show | Radio;
/** Send a trap down to the middle of the field: it lands after so many ticks. */
const send = (f: Fight, kind: number, fall = 1): void => dropItem(f.stage.world, kind, { x: 0, y: 0, z: 0 }, fall, flat, tuning);
/** The last trap that came down, for a change of its time. */
const last = (f: Fight) => f.stage.world.items.at(-1)!;

/** What is drawn in the middle of the field. */
const there = (show: Show): Drawn[] => show.lasting().filter((d) => near(d, HERE, 0.6));
const one = (list: Drawn[], shape: ShapeName): Drawn => {
  const found = list.filter((d) => d.shape === shape);
  expect(found, shape).toHaveLength(1);
  return found[0];
};
const sameColor = (d: Drawn, color: string) => d.color.every((c, i) => Math.abs(c - rgb(color)[i]) < 1e-6);

describe('what a trap from the sky looks like', () => {
  it.each(HAZARDS.map((id) => [id, kindOf(id)] as const))('[I26] %s: red dashes close in on the spot and a red light blinks over it, for the 3 s until it lands', (_, kind) => {
    const show = new Show([[TOILET, 20, 0]]);
    send(show, kind, drops.warning);
    const wide: number[] = [];
    const bright: number[] = [];
    let seen = 0;
    ticksUntil(() => last(show).fall === 0, () => {
      const now = there(show);
      const dashes = one(now, 'dashes');
      const light = one(now, 'wall');
      expect([sameColor(dashes, DANGER), sameColor(light, DANGER), light.height]).toEqual([true, true, 45]);
      wide.push(dashes.width);
      bright.push(light.alpha);
      const trap = now.filter((d) => d.shape === 'pickup');
      // It comes into sight in its last second, out of the sky.
      expect(trap.map((d) => d.kind)).toEqual(last(show).fall > 60 ? [] : [kind]);
      if (trap.length) expect(trap[0].y).toBeCloseTo(0.75 * last(show).fall, 5);
      seen += trap.length;
      show.run(1);
    });
    for (let i = 1; i < wide.length; i++) expect(wide[i]).toBeLessThan(wide[i - 1]);
    expect(wide[0]).toBeGreaterThan(hazardRules.reach + 6);
    expect(bright.filter((a, i) => i > 0 && a > bright[i - 1]).length).toBeGreaterThanOrEqual(8); // like an alarm, and not like the light over an item
    expect(new Set(bright).size).toBe(2);
    expect(seen).toBe(60);
  });

  it.each(HAZARDS.map((id) => [id, kindOf(id)] as const))('[I26] %s stands on the ground without a light over it, in red dashes: whoever stays outside them is safe', (id, kind) => {
    const show = new Show([[TOILET, 20, 0]]);
    send(show, kind);
    show.run(60);
    const now = there(show);
    const trap = one(now, 'pickup');
    expect(trap).toMatchObject({ kind, x: 0, y: 0, z: 0 });
    expect(trap.width).toBeGreaterThan(1.1); // it has to be seen from a car that comes at it
    const dashes = one(now, 'dashes');
    expect(sameColor(dashes, DANGER)).toBe(true);
    expect(dashes.width).toBeGreaterThan(hazardRules.reach);
    // An item has a column of light, a trap has not. The bomb's zone has a low wall around it, as wide as it reaches.
    expect(now.filter((d) => d.shape === 'wall').map((d) => [d.width, d.height < 1])).toEqual(id === 'bomb' ? [[area, true]] : []);

    // A car whose edge has just come up to the dashes has not touched it yet.
    const t = new Show([[TOILET, spec(show.car(0)).radius + dashes.width, 0]]);
    send(t, kind);
    t.run(10);
    expect(t.world.items).toHaveLength(1);
  });

  it('[I26] an item is still what it was: it floats and turns in a column of light in its own colour, without dashes', () => {
    const show = new Show([[TOILET, 20, 0]]);
    for (let kind = 0; kind < KINDS.length; kind++) {
      send(show, kind);
      show.run(60);
      const now = there(show);
      const item = one(now, 'pickup');
      expect(item.kind).toBe(kind);
      expect(item.y).toBeGreaterThan(0.9);
      const column = now.filter((d) => d.shape === 'wall' && d.height > 10);
      expect(column).toHaveLength(1);
      expect(sameColor(column[0], KIND_COLORS[kind])).toBe(true);
      expect(now.filter((d) => d.shape === 'dashes')).toEqual([]);
      show.world.items.length = 0;
    }
  });

  it('[I26] what ties a car up flickers in its last 4 s, and a bomb never does', () => {
    for (const id of HAZARDS) {
      const show = new Show([[TOILET, 20, 0]]);
      send(show, kindOf(id));
      show.run(1);
      const gaps = (left: number) => {
        last(show).life = left;
        let missing = 0;
        for (let i = 0; i < 64; i++) {
          show.run(1);
          if (!there(show).some((d) => d.shape === 'pickup')) missing++;
        }
        return missing;
      };
      expect(gaps(600), id).toBe(0);
      expect(gaps(200) > 0, id).toBe(id !== 'bomb');
    }
  });

  it('[I26] a bomb shows how far it reaches for as long as it lies there, and a second ring creeps out to that until its time is over', () => {
    const show = new Show([[TOILET, 20, 0]]);
    send(show, BOMB);
    show.run(1);
    const crept: number[] = [];
    for (let i = 0; i < 1799; i++) {
      show.run(1);
      if (i % 20 && i < 1700) continue;
      const now = there(show);
      const zone = one(now, 'rim');
      expect([zone.width, zone.length]).toEqual([area, area]);
      expect(sameColor(zone, DANGER)).toBe(true);
      crept.push(one(now, 'hoop').width);
    }
    for (let i = 1; i < crept.length; i++) expect(crept[i]).toBeGreaterThanOrEqual(crept[i - 1]);
    expect(crept[0]).toBeLessThan(0.3);
    expect(crept.at(-1)).toBeGreaterThan(0.99 * area);
    expect(crept.at(-1)).toBeLessThanOrEqual(area);
    show.run(1);
    expect(show.world.items).toEqual([]);
    expect(there(show)).toEqual([]);
  });

  it('[I26] a bomb rocks to the other side with every tick: once a second, twice in its last 10, five times in its last 3. It swells at the end', () => {
    const show = new Show([[TOILET, 20, 0]]);
    send(show, BOMB);
    show.run(1);
    /** How often it changes sides, and how big it is, while it has so many seconds left. */
    const rocks = (from: number, to: number) => {
      last(show).life = from * 60;
      let [turns, side, size] = [0, 0, 0];
      for (let i = 0; i < (from - to) * 60; i++) {
        show.run(1);
        const { roll, pitch, width } = one(there(show), 'pickup');
        const now = Math.sign(pitch || roll);
        if (side && now && now !== side) turns++;
        side = now || side;
        size = Math.max(size, width);
      }
      return { turns, size };
    };
    const [calm, hurried, mad] = [rocks(20, 14), rocks(9, 5), rocks(3, 0.05)];
    expect(calm.turns).toBeGreaterThanOrEqual(5);
    expect(calm.turns).toBeLessThanOrEqual(6);
    expect(hurried.turns).toBeGreaterThanOrEqual(7);
    expect(hurried.turns).toBeLessThanOrEqual(8);
    expect(mad.turns).toBeGreaterThanOrEqual(13);
    expect(mad.size).toBeGreaterThan(1.2 * calm.size);
  });

  it('[I26] it goes off with fire as far as it hurts, a cloud that rises over it, and a black spot on the ground', () => {
    const show = new Show([[TOILET, 25, 0]]);
    send(show, BOMB);
    show.run(1);
    last(show).life = 1;
    show.run(1);
    const spread = (shape: ShapeName) => Math.max(0, ...show.draw().filter((d) => d.shape === shape).map((d) => Math.hypot(d.x, d.z)));
    let [fire, high] = [0, 0];
    for (let i = 0; i < 60; i++) {
      show.run(1);
      fire = Math.max(fire, spread('flame'));
      high = Math.max(high, ...show.draw().filter((d) => d.shape === 'ball' && near(d, HERE, 6)).map((d) => d.y));
    }
    expect(fire).toBeGreaterThan(0.5 * area);
    expect(high).toBeGreaterThan(6);
    const [spot] = show.all('splat').filter((d) => near(d, HERE, 0.1));
    expect(spot.y).toBeLessThan(0.3);
    expect(spot.width).toBeGreaterThan(2);
    show.run(400);
    expect(show.draw().filter((d) => near(d, HERE, 15))).toEqual([]);
  });
});

/** What each of them leaves on a car, and how many of it. */
const TIED: Record<(typeof TIES)[number], Partial<Record<ShapeName, number>>> = {
  gum: { gummy: 4 }, rope: { rope: 3, bow: 2 }, chain: { chain: 2, lock: 2 },
};
const WORN = ['gummy', 'rope', 'bow', 'chain', 'lock', 'plunger'] as const;
/** How many of each of these are on the screen, apart from what lies around as a trap or flies through the air. */
const worn = (show: Show) => Object.fromEntries(WORN.flatMap((shape) => {
  const n = show.lasting().filter((d) => d.shape === shape).length;
  return n ? [[shape, n]] : [];
}));

describe('a car that is tied up', () => {
  it.each(TIES)('[I26] %s: is seen on the car for as long as it holds it, looks like nothing else, and flies off when it lets go', (id) => {
    const show = new Show([[TOILET, 0, 0], [PAN, 20, 0]]);
    send(show, kindOf(id));
    show.run(1);
    expect(has(show.car(0), 'root')).toBe(true);
    const { root } = hazardOf(kindOf(id), tuning)!;
    show.run(30);
    for (let t = 31; t < root; t += 10) {
      expect(worn(show), `${t}`).toEqual(TIED[id]);
      show.run(10);
    }
    ticksUntil(() => !has(show.car(0), 'root'), () => show.run(1));
    expect(worn(show)).toEqual({});
    // Whatever it was tied with goes to pieces, and those are gone soon. Blots of gum take the longest.
    expect(show.draw().filter((d) => near(d, show.car(0), 4)).length).toBeGreaterThan(12);
    show.run(200);
    expect(show.draw().filter((d) => near(d, show.car(0), 12))).toEqual([]);
  });

  it('[I26] a plunger holds whoever was caught by a mine, before and after a trap from the sky did', () => {
    const show = new Show([[TOILET, 0, 0], [PAN, 20, 0]]);
    lay(show.stage, { owner: 1 });
    show.run(2);
    expect(worn(show)).toEqual({ plunger: 1 });
    show.car(0).effects.length = 0;
    show.run(1);
    send(show, kindOf('rope'));
    show.run(30);
    expect(worn(show)).toEqual(TIED.rope);
    show.car(0).effects.length = 0;
    show.run(1);
    lay(show.stage, { ...PLAIN_MINE, id: 98, owner: 1 });
    show.run(2);
    expect(worn(show)).toEqual({ plunger: 1 });
  });

  it.each(TIES)('[I26] %s fits every car: it goes around it, not through the ground and not over its roof', (id) => {
    for (const m of ALL_CARS) {
      const show = new Show([[m, 0, 0, 0.7], [PAN, 60, 0]]);
      send(show, kindOf(id));
      show.run(40);
      const { size } = spec(show.car(0));
      const parts = around(show, 0).filter((d) => (WORN as readonly string[]).includes(d.shape));
      expect(parts.length, spec(show.car(0)).id).toBeGreaterThanOrEqual(4);
      for (const d of parts) {
        if (d.shape === 'rope' || d.shape === 'chain') {
          expect(d.width).toBeGreaterThan(size.width / 2);
          expect(d.length).toBeGreaterThan(size.length / 2);
          // The loop is as wide as the car, so when it is tilted its ends go up and down by so much.
          expect(d.y - Math.abs(Math.sin(d.pitch)) * d.length, spec(show.car(0)).id).toBeGreaterThan(-0.05);
          expect(d.y + Math.abs(Math.sin(d.pitch)) * d.length).toBeLessThan(size.height);
        } else {
          expect(d.y).toBeGreaterThanOrEqual(0);
          expect(d.y).toBeLessThan(0.5 * size.height);
          expect(Math.abs(d.z)).toBeGreaterThan(0.25 * size.length); // at its ends or its wheels
        }
      }
    }
  });

  it('[I26] a car that is safe from it tears it to pieces, and nothing of it stays on the car', () => {
    for (const id of TIES) {
      const show = new Show([[TOILET, 0, 0]]);
      give(show.car(0), 'invulnerable', 60);
      send(show, kindOf(id));
      show.run(1);
      expect(show.world.items).toEqual([]);
      expect(worn(show)).toEqual({});
      expect(show.draw().filter((d) => near(d, HERE, 4)).length).toBeGreaterThan(12);
    }
  });

  it('[I26] all ten at once, by any of them, with as many traps as can lie around: no shape runs out of copies, none is drawn inside out', () => {
    const scene = new Scene(new NullEngine());
    const shapes = createShapes(scene, createMaterials(scene), flat) as unknown as Record<string, { limit: number }>;
    const { limit } = (shapes.pickups as unknown as { limit: number }[])[BOMB];
    for (const id of TIES) {
      const show = new Show(ALL_CARS.map((m, i) => [m, 14 * Math.sin(i * 0.628), 14 * Math.cos(i * 0.628), i]));
      // Two fall every 12 s and lie there for 30.
      for (let i = 0; i < 8; i++) dropItem(show.world, [BOMB, ...TIES.map(kindOf)][i % 4], { x: 60 + 10 * i, y: 0, z: 0 }, 1, flat, tuning);
      for (const c of show.world.cars) control(c, 'root', 120, -1, kindOf(id));
      const most = new Map<string, number>();
      for (let t = 0; t < 100; t++) {
        show.run(1);
        const now = new Map<string, number>();
        for (const { shape, width, height, length } of show.lasting()) {
          expect(width * height * length, `${shape} ${t}`).toBeGreaterThanOrEqual(0);
          now.set(shape, (now.get(shape) ?? 0) + 1);
        }
        for (const [shape, n] of now) most.set(shape, Math.max(most.get(shape) ?? 0, n));
      }
      // The chains that lie around have their padlocks, too.
      for (const [shape, n] of Object.entries(TIED[id])) expect(most.get(shape), shape).toBe(10 * n + (shape === 'lock' ? 2 : 0));
      expect(most.get('pickup')).toBe(8);
      expect(limit).toBeGreaterThanOrEqual(8);
      for (const [shape, n] of most) if (shapes[shape]?.limit) expect(n, shape).toBeLessThanOrEqual(shapes[shape].limit);
    }
  });
});

describe('what a trap from the sky sounds like', () => {
  it('[I27] every one lands with a thud where it comes down, and an item without a sound', () => {
    for (let kind = 0; kind < KINDS.length + HAZARDS.length; kind++) {
      const radio = new Radio([[TOILET, 20, 0]]);
      send(radio, kind, 30);
      expect(names(radio.run(29))).toEqual([]);
      const cues = radio.run(1);
      expect(names(cues), `${kind}`).toEqual(kind < KINDS.length ? [] : ['trapLands']);
      if (cues.length) expect(cues[0]).toMatchObject({ x: 0, y: 0, z: 0, own: false });
    }
  });

  it('[I27] a bomb ticks once a second, twice a second in its last 10 s, five times in its last 3 s, louder and higher, and goes off with a bang', () => {
    const radio = new Radio([[TOILET, 20, 0]]);
    send(radio, BOMB);
    radio.run(1);
    const heard: { left: number; volume: number; rate: number }[] = [];
    for (let i = 1; i < 1800; i++) {
      for (const { sound, volume, rate, own, x, z } of radio.run(1)) {
        expect([sound, own, x, z]).toEqual(['tick', false, 0, 0]);
        heard.push({ left: (1800 - i) / 60, volume, rate });
      }
    }
    const between = (from: number, to: number) => heard.filter(({ left }) => left <= from + 1e-9 && left > to + 1e-9);
    expect(between(30, HURRY.from).length).toBeGreaterThanOrEqual(19);
    expect(between(30, HURRY.from).length).toBeLessThanOrEqual(20);
    expect(between(HURRY.from, PANIC.from)).toHaveLength(HURRY.rate * (HURRY.from - PANIC.from));
    expect(between(PANIC.from, 0)).toHaveLength(PANIC.rate * PANIC.from);
    // Tick, tock
    const calm = between(29, 12).map((t) => t.rate);
    for (let i = 1; i < calm.length; i++) expect(calm[i]).not.toBe(calm[i - 1]);
    expect(new Set(calm).size).toBe(2);
    expect(Math.max(...between(PANIC.from, 0).map((t) => t.rate))).toBeGreaterThan(1.2);
    for (let i = 1; i < heard.length; i++) expect(heard[i].volume).toBeGreaterThanOrEqual(heard[i - 1].volume);
    expect(heard.at(-1)!.volume).toBeGreaterThan(1.4 * heard[0].volume);

    const cues = radio.run(1);
    expect(names(cues)).toEqual(['bombBlast']);
    expect(cues[0]).toMatchObject({ x: 0, z: 0, own: false });
    expect(names(radio.run(120))).toEqual([]);
  });

  it('[I27] what is seen, heard and read of a bomb keeps the same time: the beat runs without a gap from 30 s to nothing', () => {
    expect([ticksLeft(30), ticksLeft(HURRY.from), ticksLeft(PANIC.from), ticksLeft(0)]).toEqual([49, 29, 15, 0]);
    for (let t = 1; t <= 1800; t++) expect(ticksLeft(t / 60)).toBeGreaterThan(ticksLeft((t - 1) / 60));
  });

  it('[I27] in a match on a server its time may jump back a little: no beat is heard twice', () => {
    const radio = new Radio([[TOILET, 20, 0]]);
    send(radio, BOMB);
    radio.run(1);
    last(radio).life = 600;
    let ticks = 0;
    for (let i = 0; radio.stage.world.items.length > 0; i++) {
      if (i % 7 === 6 && last(radio).life > 6) last(radio).life += 4;
      ticks += names(radio.run(1)).filter((s) => s === 'tick').length;
      expect(i).toBeLessThan(2000);
    }
    expect(ticks).toBe(ticksLeft(10));
  });

  it('[I27] a car that drives into a bomb hears the bang at once, and then no tick any more', () => {
    const radio = new Radio([[TOILET, 0, 0], [PAN, 40, 0]]);
    send(radio, BOMB);
    const cues = radio.run(1);
    expect(names(cues)).toEqual(['trapLands', 'bombBlast']);
    expect(names(radio.run(1800)).filter((s) => s === 'tick' || s === 'bombBlast')).toEqual([]);
  });

  const SOUNDS_OF: Record<(typeof TIES)[number], [caught: SoundId, frees: SoundId]> = {
    gum: ['gumCatch', 'gumPop'], rope: ['ropeCatch', 'ropeSnap'], chain: ['chainLock', 'chainBreak'],
  };
  it.each(TIES)('[I27] %s: one sound when it takes hold of a car and another when it lets go, heard in full by the driver', (id) => {
    for (const me of [0, 1]) {
      const radio = new Radio([[TOILET, 0, 0], [PAN, 20, 0]], me);
      send(radio, kindOf(id));
      const [caught, frees] = SOUNDS_OF[id];
      const cues = radio.run(1);
      expect(cues.map((c) => [c.sound, c.own])).toEqual([['trapLands', false], [caught, me === 0]]);
      const { root } = hazardOf(kindOf(id), tuning)!;
      expect(names(radio.run(root - 1))).toEqual([]);
      expect(radio.run(2).map((c) => [c.sound, c.own])).toEqual([[frees, me === 0]]);
    }
    expect(new Set(Object.values(SOUNDS_OF).flat().map((s) => SOUNDS[s].files.join())).size).toBe(6);
  });

  it('[I27] a car that is safe from it is heard to tear it, and not to be caught', () => {
    for (const id of TIES) {
      const radio = new Radio([[TOILET, 0, 0]]);
      give(radio.car(0), 'invulnerable', 60);
      send(radio, kindOf(id));
      expect(names(radio.run(1))).toEqual(['trapLands', SOUNDS_OF[id][1]]);
      expect(names(radio.run(300))).toEqual([]);
    }
  });

  it('[I27] whoever was held by the trap of a car is let go of with the sound of that trap, also right after one from the sky', () => {
    const radio = new Radio([[TOILET, 0, 0], [LAVABO, 20, 0]]);
    send(radio, kindOf('rope'));
    radio.run(5);
    radio.car(0).effects.length = 0;
    expect(names(radio.run(1))).toEqual(['ropeSnap']);
    control(radio.car(0), 'root', 30, 1);
    radio.run(5);
    radio.car(0).effects.length = 0;
    expect(names(radio.run(1))).toEqual(['dishesOff']);
  });

  it('[I27] nothing of all this is heard of a trap nobody has touched when its time is over, except of a bomb', () => {
    for (const id of TIES) {
      const radio = new Radio([[TOILET, 20, 0]]);
      send(radio, kindOf(id));
      radio.run(1);
      last(radio).life = 5;
      expect(names(radio.run(60))).toEqual([]);
    }
    expect(hazards.filter((h) => h.blast).map((h) => h.id)).toEqual(['bomb']);
  });
});
