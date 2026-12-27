import { describe, expect, it } from 'vitest';
import arenas from '../../data/arenas.json';
import camera from '../../data/camera.json';
import cars from '../../data/cars.json';
import handling from '../../data/handling.json';
import items from '../../data/items.json';
import skills from '../../data/skills.json';
import { GIANT, KINDS, SLOTS, type HurlSkill, type Knob } from '../../src/game/tuning';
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
    const all = knobs({ handling, cars, camera, arenas, skills, items });
    expect(all.length).toBeGreaterThan(120);
    const wrong = all.filter(([, k]) => !(k.min <= k.value && k.value <= k.max && k.step > 0));
    expect(wrong.map(([path]) => path)).toEqual([]);
  });

  it('every number of every skill arrives in the simulation', () => {
    const cooked = tuning.cars.filter((c) => c.kit);
    expect(cooked.map((c) => c.id)).toEqual(Object.keys(skills.kits));
    for (const { id, kit } of cooked) {
      const raw = skills.kits[id as keyof typeof skills.kits];
      SLOTS.forEach((slot, i) => {
        const { name, text, template, icon, ...numbers } = kit![i];
        expect({ name, text, template }).toEqual({ name: raw[slot].name, text: raw[slot].text, template: raw[slot].template });
        expect(icon).toBe('icon' in raw[slot] ? raw[slot].icon : undefined);
        expect(Object.keys(numbers)).toEqual(Object.keys(raw[slot].knobs));
        expect(Object.values(numbers).every(Number.isFinite)).toBe(true);
      });
    }
    // Durations are whole ticks.
    expect(tuning.rules).toMatchObject({ controlImmunity: 150, creditTime: 300, pressBuffer: 9, mineLife: 1200, mineLimit: 2, mineSight: 25 });
    expect(tuning.cars[0].kit![0]).toMatchObject({ icon: 'poo', damage: 5, shots: 2, shotGap: 5, speed: 120, range: 45, cooldown: 60 });
    expect(tuning.cars[0].kit![1]).toMatchObject({ damage: 8, root: 90, reach: 1.5, speed: 34, range: 28, cooldown: 720 });
    expect(tuning.cars[0].kit![3]).toMatchObject({ speed: 1.8, duration: 180, cooldown: 540 });
  });

  it('every car has a giant thing: a shape, a way to break and every number from data/items.json', () => {
    const ids = tuning.cars.map((c) => c.id).sort();
    for (const table of [THINGS, LOOKS, items.things]) expect(Object.keys(table).sort()).toEqual(ids);
    expect(Object.keys(items.kinds)).toEqual([...KINDS]);
    expect(PICKUPS).toHaveLength(KINDS.length);
    expect(tuning.items).toEqual([
      { name: 'Nộ Khổng Lồ', slot: 0 }, { name: 'Trap Khổng Lồ', slot: 1 }, { name: 'Khiên Vàng', slot: 2 }, { name: 'Siêu Tốc', slot: 3 }, { name: 'Nộ Chùm', slot: 0 },
    ]);
    for (const { id, boosted } of tuning.cars) {
      const { damage, impact } = boosted[GIANT] as HurlSkill;
      const raw: Record<string, Knob> = items.things[id as keyof typeof items.things].knobs;
      const arrived: Record<string, number> = { damage, ...impact };
      const seconds = ['slip', 'slowTime', 'freeze', 'invert', 'silence', 'launch'];
      for (const [name, knob] of Object.entries(raw)) expect(arrived[name], `${id} ${name}`).toBe(seconds.includes(name) ? Math.round(knob.value * 60) : knob.value);
      for (const [name, value] of Object.entries(arrived)) if (!(name in raw)) expect(value, `${id} ${name}`).toBe(0);
    }
    expect(tuning.drops).toEqual({ first: 360, every: 720, carsPerItem: 4, warning: 180, life: 1200, reach: 1.5 });
    expect(tuning.boostTime).toBe(600);
  });

  it('there are ten different cars', () => {
    expect(new Set(tuning.cars.map((c) => c.id)).size).toBe(10);
  });

  it('the speed limit keeps every car from skipping over a wall in one tick', () => {
    const perTick = tuning.handling.hardSpeedLimit / 60;
    for (const c of tuning.cars) expect(perTick).toBeLessThan(c.radius);
  });
});

