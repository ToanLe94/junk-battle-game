import { describe, expect, it } from 'vitest';
import arenas from '../../data/arenas.json';
import camera from '../../data/camera.json';
import cars from '../../data/cars.json';
import handling from '../../data/handling.json';
import items from '../../data/items.json';
import net from '../../data/net.json';
import skills from '../../data/skills.json';
import { DEG } from '../../src/game/math';
import {
  FAN, GEAR, GIANT, HAZARDS, KINDS, POWERS, RAPID, SHACKLE, SLOTS, THUNDER, powerOf, type HurlSkill, type Impact, type Knob, type Skill,
} from '../../src/game/tuning';
import { LOOKS } from '../../src/render/smashes';
import { PICKUPS, THINGS } from '../../src/render/things';
import { tuning } from './helpers';

/** Every { value, min, max, step } in a JSON file, with its path. */
function knobs(node: unknown, path = ''): [string, Knob][] {
  if (typeof node !== 'object' || node === null) return [];
  if ('value' in node && 'min' in node) return [[path, node as Knob]];
  return Object.entries(node).flatMap(([key, child]) => knobs(child, path ? `${path}.${key}` : key));
}

describe('data/*.json', () => {
  it('every number sits inside its own range', () => {
    const all = knobs({ handling, cars, camera, arenas, skills, items, net });
    expect(all.length).toBeGreaterThan(120);
    const wrong = all.filter(([, k]) => !(k.min <= k.value && k.value <= k.max && k.step > 0));
    expect(wrong.map(([path]) => path)).toEqual([]);
  });

  /** The numbers of a group as the simulation should have them: in whole ticks and in radians. The label says what each of them is written down in. */
  const cooked = (group: Record<string, Knob>) => Object.fromEntries(Object.entries(group).map(([key, { value, label }]) =>
    [key, label!.endsWith('(s)') ? Math.round(value * 60) : label!.endsWith('(độ)') ? value * DEG : value]));
  const NOTHING: Impact = { area: 0, splash: 0, push: 0, lift: 0, slip: 0, slow: 0, slowTime: 0, launch: 0 };
  type Raw = { name: string; text: string; template: string; icon?: string; knobs: Record<string, Knob>; blast?: Record<string, Knob>; last?: Record<string, Knob> };

  it('every number of every skill arrives in the simulation', () => {
    const cars = tuning.cars.filter((c) => c.kit);
    expect(cars.map((c) => c.id).sort()).toEqual(Object.keys(skills.kits).sort());
    const same = (skill: Skill, raw: Raw, where: string) => {
      const { name, text, template, icon, blast, last, ...numbers } = skill as Skill & { blast?: Impact; last?: Impact };
      expect({ name, text, template, icon }, where).toEqual({ name: raw.name, text: raw.text, template: raw.template, icon: raw.icon });
      // A gun that says nothing about salvos fires one shot at a time.
      expect(numbers, where).toEqual({ ...(template === 'gun' ? { shots: 1, shotGap: 5 } : {}), ...cooked(raw.knobs) });
      expect(blast, where).toEqual(raw.blast && { ...NOTHING, ...cooked(raw.blast) });
      expect(last, where).toEqual(raw.last && { ...NOTHING, ...cooked(raw.last) });
    };
    for (const { id, kit, boosted } of cars) {
      const raw = skills.kits[id as keyof typeof skills.kits];
      SLOTS.forEach((slot, i) => same(kit![i], raw[slot], `${id} ${slot}`));
      KINDS.forEach((kind, i) => kind !== 'giant' && same(boosted[i], raw.strong[kind], `${id} ${kind}`));
    }
    // Durations are whole ticks.
    expect(tuning.rules).toMatchObject({ controlImmunity: 150, creditTime: 300, pressBuffer: 9, mineLife: 1200, mineLimit: 2, mineSight: 25, seedSpeed: 60 });
    expect(tuning.cars[0].kit![0]).toMatchObject({ icon: 'poo', damage: 5, shots: 2, shotGap: 5, speed: 120, range: 45, cooldown: 60 });
    expect(tuning.cars[0].kit![1]).toMatchObject({ damage: 8, root: 90, reach: 1.5, speed: 34, range: 28, cooldown: 720 });
    expect(tuning.cars[0].kit![3]).toMatchObject({ speed: 1.8, duration: 180, cooldown: 540 });
    const cooker = tuning.cars.find((c) => c.id === 'riceCooker')!;
    expect(cooker.boosted[FAN]).toMatchObject({ windup: 36, duration: 36 });
    expect(cooker.boosted[2]).toMatchObject({ angle: Math.PI, blast: { slip: 24 }, last: { area: 7, push: 18, slip: 36 } });
    // Only the one of Nồi Cơm has something that goes off at the end besides what goes off in between.
    expect(tuning.cars.flatMap((c) => [...c.kit!, ...c.boosted].filter((s) => 'last' in s).map(() => c.id))).toEqual(['riceCooker']);
  });

  it('every car has a giant thing: a shape, a way to break and every number from data/items.json', () => {
    const ids = tuning.cars.map((c) => c.id).sort();
    for (const table of [THINGS, LOOKS, items.things]) expect(Object.keys(table).sort()).toEqual(ids);
    expect(Object.keys(items.kinds)).toEqual([...KINDS]);
    expect(PICKUPS).toHaveLength(KINDS.length + HAZARDS.length + POWERS.length + GEAR.length + 1);
    expect(tuning.items).toEqual([
      { name: 'Nộ Cấp 1', slot: 0 }, { name: 'Trap Khổng Lồ', slot: 1 }, { name: 'Khiên Vàng', slot: 2 }, { name: 'Siêu Tốc', slot: 3 }, { name: 'Nộ Cấp 2', slot: 0 },
    ]);
    for (const { id, boosted } of tuning.cars) {
      const { damage, blast, name, word, whirl } = boosted[GIANT] as Skill & HurlSkill;
      const raw: { name: string; word: string; knobs: Record<string, Knob>; whirl?: Record<string, Knob> } = items.things[id as keyof typeof items.things];
      expect({ name, word }).toEqual({ name: raw.name, word: raw.word });
      expect({ damage, ...blast }, id).toEqual({ damage: 0, ...NOTHING, ...cooked(raw.knobs) });
      // A whirl is a pool with the numbers written there. What it does at its end is what the thing does to send cars off.
      expect(whirl, id).toEqual(raw.whirl && {
        template: 'pool', cooldown: 0, lifts: 1, ...cooked(raw.whirl),
        blast: { ...NOTHING, area: raw.whirl.radius.value, push: blast.push, lift: blast.lift, slip: blast.slip },
      });
    }
    expect(tuning.cars.filter((c) => (c.boosted[GIANT] as HurlSkill).whirl).map((c) => c.id)).toEqual(['toilet']);
    expect(tuning.drops).toEqual({ first: 120, every: 300, least: 4, carsPerItem: 4, warning: 180, life: 1200, reach: 1.5 });
    expect(tuning.boostTime).toBe(600);
  });

  it('so does every number of the items that are not for one skill', () => {
    const { kinds } = items.powers;
    expect(Object.keys(kinds)).toEqual([...POWERS]);
    const none = { word: '', share: 0, duration: 0, cooldown: 0, traps: 0, damage: 0, keep: 0, root: 0 };
    POWERS.forEach((id, i) => {
      const { knobs, ...said } = kinds[id];
      expect(tuning.powers[i], id).toEqual({ ...none, id, ...said, ...cooked(knobs) });
    });
    expect(tuning.powerRules).toEqual({ first: 600, every: 1200, delay: 48 });
    // What the user has asked for: 0.5 s for every skill, for 10 s, and tied up for 3 to 5 s.
    expect(powerOf(RAPID, tuning)).toMatchObject({ id: 'rapid', cooldown: 30, duration: 600 });
    expect(powerOf(THUNDER, tuning)).toMatchObject({ id: 'thunder', word: 'ĐOÀNG!' });
    const { root } = powerOf(SHACKLE, tuning)!;
    expect([root >= 180, root <= 300]).toEqual([true, true]);
    for (let kind = 0; kind < RAPID; kind++) expect(powerOf(kind, tuning), `${kind}`).toBeUndefined();
  });

  it('there are ten different cars', () => {
    expect(new Set(tuning.cars.map((c) => c.id)).size).toBe(10);
  });

  it('the speed limit keeps every car from skipping over a wall in one tick', () => {
    const perTick = tuning.handling.hardSpeedLimit / 60;
    for (const c of tuning.cars) expect(perTick).toBeLessThan(c.radius);
  });
});

