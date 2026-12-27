import { describe, expect, it } from 'vitest';
import arenas from '../../data/arenas.json';
import camera from '../../data/camera.json';
import cars from '../../data/cars.json';
import handling from '../../data/handling.json';
import items from '../../data/items.json';
import skills from '../../data/skills.json';
import { castRay, overlap } from '../../src/game/arena';
import { DEG } from '../../src/game/math';
import { ATTACK, SLOTS, type HurlSkill, type Knob } from '../../src/game/tuning';
import { LOOKS } from '../../src/render/smashes';
import { PICKUPS, THINGS } from '../../src/render/things';
import { track, tuning } from './helpers';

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
    expect(tuning.cars[0].kit![3]).toMatchObject({ speed: 1.8, maxTime: 600, recover: 24, cooldown: 480, cooldownPerSecond: 2 });
  });

  it('every car has a giant thing: a shape, a way to break and every number from data/items.json', () => {
    const ids = tuning.cars.map((c) => c.id).sort();
    for (const table of [THINGS, LOOKS, items.things]) expect(Object.keys(table).sort()).toEqual(ids);
    expect(PICKUPS).toHaveLength(SLOTS.length);
    expect(tuning.items).toEqual(['Nộ', 'Trap Khổng Lồ', 'Khiên Vàng', 'Siêu Tốc']);
    for (const { id, boosted } of tuning.cars) {
      const { damage, impact } = boosted[ATTACK] as HurlSkill;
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

describe('the test track', () => {
  it('has slopes up to 25° and room under every deck', () => {
    for (const s of track.solids) {
      if (s.kind === 'ramp') expect(Math.atan2(s.height, s.length) / DEG).toBeLessThanOrEqual(25);
      if (s.kind === 'deck') expect(s.base).toBeGreaterThanOrEqual(4);
    }
    for (const b of track.bowls) expect(Math.atan((Math.PI * b.depth) / (2 * b.radius)) / DEG).toBeLessThanOrEqual(25);
  });

  it('bridge ramps meet their deck', () => {
    const decks = track.solids.filter((s) => s.kind === 'deck');
    expect(decks.length).toBe(2);
    for (const deck of decks) {
      const ends = track.solids
        .filter((s) => s.kind === 'ramp' && Math.hypot(s.x - deck.x, s.z - deck.z) < 15)
        .map((r) => ({ x: r.x + (r.sin * r.length) / 2, z: r.z + (r.cos * r.length) / 2 }));
      expect(ends.length).toBe(2);
      for (const end of ends) expect(Math.hypot(end.x - deck.x, end.z - deck.z)).toBeCloseTo(deck.length / 2, 5);
    }
  });

  it('every starting place is free and faces the centre', () => {
    const { stepUpHeight, bodyHeight } = tuning.handling;
    expect(track.spawns.length).toBe(10);
    expect(track.spawns[0]).toMatchObject({ x: 0, z: 48 });
    for (const s of track.spawns) {
      expect(overlap(track, s.x, s.z, 0, 1.5, stepUpHeight, bodyHeight)).toBeLessThan(0);
      const ahead = { x: s.x + 10 * Math.sin(s.yaw), z: s.z + 10 * Math.cos(s.yaw) };
      expect(Math.hypot(ahead.x, ahead.z)).toBeCloseTo(38, 5);
    }
  });

  it('rays stop at obstacles, at the ground and at the outer wall', () => {
    // Pillar at (20, 0), radius 2.5.
    expect(castRay(track, 0, 2, 0, 1, 0, 0, 100)).toBeCloseTo(17.5, 1);
    // Over the pillar (6 m high) to the outer wall.
    expect(castRay(track, 0, 7, 0, 1, 0, 0, 100)).toBeCloseTo(60, 1);
    // Straight down into the middle of the bowl, 2.5 m deep.
    expect(castRay(track, 0, 5, 0, 0, -1, 0, 100)).toBeCloseTo(7.5, 1);
    expect(castRay(track, 0, 7, 0, 0, 1, 0, 30)).toBe(Infinity);
    // Stops counting right at the end, not one stride before or after it.
    expect(castRay(track, 0, 2, 0, 1, 0, 0, 17.4)).toBe(Infinity);
    expect(castRay(track, 0, 2, 0, 1, 0, 0, 17.6)).toBeCloseTo(17.5, 1);
  });
});
