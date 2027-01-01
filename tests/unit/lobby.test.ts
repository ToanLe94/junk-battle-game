import { describe, expect, it } from 'vitest';
import { groundAt } from '../../src/game/arena';
import type { SimEvent } from '../../src/game/events';
import { ATTACK, DEFENSE, KINDS, MOVE, SLOTS, TRAP, type CarSpec } from '../../src/game/tuning';
import { Showroom } from '../../src/showroom';
import { firepower, reach, skillFacts, statsOf } from '../../src/ui/carStats';
import { ice, jupiter, mix, moon, track, tuning } from './helpers';

const { cars } = tuning;
/** The car that has the most of something, or the least. */
const most = (of: (c: CarSpec) => number) => [...cars].sort((a, b) => of(b) - of(a))[0].id;
const damage = (c: CarSpec) => (c.kit![ATTACK] as { damage: number }).damage;

describe('what the lobby says about the cars', () => {
  it('every car has a role of its own and a description that fits the panel', () => {
    expect(new Set(cars.map((c) => c.role)).size).toBe(cars.length);
    for (const { id, text } of cars) {
      expect(text.length, id).toBeGreaterThan(60);
      expect(text.length, id).toBeLessThan(135);
    }
  });

  it('what the descriptions claim is still true: change the words together with the numbers', () => {
    expect(most((c) => c.hp)).toBe('refrigerator');
    expect(most((c) => -c.topSpeed)).toBe('refrigerator');
    expect(most((c) => -c.hp)).toBe('microwave');
    expect(most(reach)).toBe('toaster');
    expect(most(firepower)).toBe('blender');
    expect(most(damage)).toBe('choppingBoard');
    const fastest = Math.max(...cars.map((c) => c.topSpeed));
    expect(cars.find((c) => c.id === 'lavabo')!.topSpeed).toBe(fastest);
    const kit = (id: string) => cars.find((c) => c.id === id)!.kit!;
    expect(kit('washingMachine')[DEFENSE]).toMatchObject({ cut: 0.6 }); // more than half
    expect(kit('riceCooker')[TRAP]).toMatchObject({ slow: 0.45 }); // almost half
    expect(kit('pan')[ATTACK]).toMatchObject({ shots: 3 });
  });

  it('the bars are full for the best car, a quarter for the last one, and say the number', () => {
    for (let i = 0; i < 6; i++) {
      const shares = cars.map((c) => statsOf(c, cars)[i].share);
      expect([Math.min(...shares), Math.max(...shares)]).toEqual([0.25, 1]);
    }
    expect(statsOf(cars[0], cars).map((s) => `${s.label} ${s.text}`)).toEqual(
      ['Máu 100', 'Hỏa lực 10/giây', 'Tầm bắn 45 m', 'Tốc độ 18 m/s', 'Tăng tốc 16 m/s²', 'Sức húc ×1']);
  });

  it('a skill is told in the numbers of data/skills.json', () => {
    expect(cars[0].kit!.map(skillFacts)).toEqual([
      ['2 × 5 sát thương', 'tầm 45 m', 'hồi 1 giây'], ['8 sát thương', 'tầm 28 m', 'trói 1.5 giây', 'hồi 12 giây'],
      ['kéo dài 1.5 giây', 'hồi 16 giây'], ['kéo dài 3 giây', 'hồi 9 giây'],
    ]);
    for (const { kit } of cars) for (const skill of kit!) expect(skillFacts(skill).join(), skill.name).not.toMatch(/NaN|undefined/);
  });
});

describe('the car in the middle of the lobby', () => {
  it('stands on the ground in every arena, and stays in its place whatever skill it shows', () => {
    for (const arena of [track, moon, jupiter, mix, ice]) {
      const show = new Showroom(arena, tuning, 0);
      const { x, y, z } = show.car;
      expect(groundAt(arena, x, z, y, tuning.handling.stepUpHeight).y).toBeCloseTo(y, 1);
      // And all around it as well: no wheel hangs over the edge of a pit or a floor.
      for (let i = 0; i < 16; i++) {
        const way = (i * Math.PI) / 8;
        expect(Math.abs(groundAt(arena, x + 2.6 * Math.sin(way), z + 2.6 * Math.cos(way), y, 1).y - y), `${i} of 16`).toBeLessThan(0.6);
      }
      for (let model = 0; model < cars.length; model++) {
        show.choose(model, tuning, true);
        for (let slot = 0; slot < SLOTS.length; slot++) {
          show.use(slot);
          for (let t = 0; t < 30; t++) show.tick();
          expect([show.car.x, show.car.z, show.car.alive]).toEqual([x, z, true]);
        }
      }
    }
  });

  it('does each skill, as it is and as every item makes it, right away and again', () => {
    const show = new Showroom(moon, tuning, 0);
    const used = (slot: number, kind: number) => {
      show.use(slot, kind);
      const events: SimEvent[] = [];
      for (let t = 0; t < 40; t++) events.push(...show.tick());
      return events.some((e) => e.type === 'skill' || e.type === 'shot') || show.car.slots[slot].wait > 0 || show.car.slots[slot].active > 0;
    };
    for (const [model, { name }] of cars.entries()) {
      show.choose(model, tuning, true);
      for (let slot = 0; slot < SLOTS.length; slot++) for (const _ of [1, 2]) expect(used(slot, -1), `${name} ${SLOTS[slot]}`).toBe(true);
      KINDS.forEach((kind, i) => expect(used(tuning.items[i].slot, i), `${name} ${kind}`).toBe(true));
    }
  });

  it('clears up after itself: nothing is left of a show, and it stands on the ground again', () => {
    const show = new Showroom(moon, tuning, cars.findIndex((c) => c.id === 'riceCooker'));
    const { y } = show.car;
    show.use(MOVE, KINDS.indexOf('move')); // it flies
    let highest = y;
    for (let t = 0; t < 400; t++) {
      show.tick();
      highest = Math.max(highest, show.car.y);
    }
    expect(highest).toBeGreaterThan(y + 1);
    expect(show.car.y).toBeCloseTo(y, 1);
    expect(show.world).toMatchObject({ projectiles: [], mines: [], pools: [], items: [] });
    expect(show.car.effects).toEqual([]);
  });

  it('turns as far as it is dragged', () => {
    const show = new Showroom(moon, tuning, 0);
    const from = show.car.yaw;
    show.turn(0.5);
    show.tick();
    expect(show.car.yaw - from).toBeCloseTo(0.5, 5);
  });
});
