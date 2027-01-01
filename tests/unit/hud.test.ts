import { describe, expect, it, vi } from 'vitest';
import { GEAR, HAZARDS, KINDS, POWERS, SHACKLE, THUNDER, WEAPONS, isGold, type Skill } from '../../src/game/tuning';
import { control, give, ignite, slow } from '../../src/game/effects';
import { KIND_COLORS } from '../../src/render/palette';
import { effectText, hintText, powerText } from '../../src/ui/effectText';
import { ICONS, ITEM_ICONS } from '../../src/ui/icons';
import { Plates } from '../../src/ui/plates';
import { Stage, tuning } from './helpers';
import { FRIDGE, LAVABO, PAN, TOILET } from './nine';

// What the HUD says about skills in pictures and words. [E32] is a criterion in design/systems/effects.md, section 9. Where it stands
// on the page is checked in the browser: tests/e2e/combat.spec.ts.

const FIRST_GEAR = KINDS.length + HAZARDS.length + POWERS.length;

describe('the pictures of the skills', () => {
  it('[E32] every skill has one, and none is left over', () => {
    const skills: Skill[] = [...tuning.cars.flatMap((c) => [...c.kit!, ...c.boosted]), ...tuning.gear.flatMap((g) => g.skill ?? [])];
    for (const { name, icon } of skills) expect(ICONS[icon], `${name}: ${icon}`).toBeTruthy();
    const used = new Set(skills.map((s) => ICONS[s.icon]).concat(ITEM_ICONS.slice(0, KINDS.length)));
    expect(Object.keys(ICONS).filter((name) => !used.has(ICONS[name]))).toEqual([]);
  });

  it('[I28] whatever falls from the sky has one of its own, and so do the traps', () => {
    expect(ITEM_ICONS).toHaveLength(KINDS.length + HAZARDS.length + POWERS.length + GEAR.length + 1);
    expect(new Set(ITEM_ICONS).size).toBe(ITEM_ICONS.length);
    // What a car keeps is told apart by its colour in groups: a weapon, something golden, or the red of what falls on a car.
    expect(KIND_COLORS).toHaveLength(ITEM_ICONS.length);
    expect(new Set(KIND_COLORS.slice(0, FIRST_GEAR)).size).toBe(FIRST_GEAR);
    const gear = GEAR.map((_, i) => KIND_COLORS[FIRST_GEAR + i]);
    gear.forEach((color, i) => gear.forEach((other, j) => {
      const group = (k: number) => (WEAPONS.includes(FIRST_GEAR + k) ? 'weapon' : isGold(FIRST_GEAR + k) ? 'gold' : k);
      expect(color === other, `${GEAR[i]} and ${GEAR[j]}`).toBe(group(i) === group(j));
    }));
  });

  it('[E32] no two skills of one car look the same, and neither do the guns of two cars', () => {
    for (const { id, kit } of tuning.cars) expect(new Set(kit!.map((s) => ICONS[s.icon])).size, id).toBe(4);
    expect(new Set(tuning.cars.map((c) => ICONS[c.kit![0].icon])).size).toBe(tuning.cars.length);
  });
});

describe('the name and the health over a car', () => {
  /** As much of an element of a page as a plate asks for. */
  class Part {
    hidden = false;
    textContent = '';
    readonly style: Record<string, string> = {};
    readonly classList = { toggle: () => undefined };
    readonly firstElementChild = null;
    children: Part[] = [];
    append(...more: Part[]): void {
      this.children.push(...more);
    }
    replaceChildren(...all: Part[]): void {
      this.children = all;
    }
  }

  it('[E36] a car that hides has neither for anybody else, and both again when it shows. Its own driver still reads that its wheels are held', () => {
    vi.stubGlobal('document', { createElement: () => new Part() });
    try {
      const s = new Stage([[LAVABO, 0, 0], [TOILET, 0, 12]]);
      const { cars } = s.world;
      const plates = new Plates();
      plates.reset(['Bạn', 'BOT 1'], ['#ff8a3d', '#4aa8ff']);
      const over = plates.element as unknown as Part;
      /** Is there a plate over the car of the other one, on the screen of the driver of car `me`? */
      const shows = (me: number, i: number) => {
        plates.update(cars, cars, me, me, tuning, 1 / 60, () => true, () => ({ x: 100, y: 50 }));
        return !over.children[i].hidden;
      };
      expect([shows(0, 1), shows(1, 1)]).toEqual([true, false]);
      give(cars[1], 'cloak', 60);
      expect([shows(0, 1), shows(1, 1)]).toEqual([false, false]);
      expect(control(cars[1], 'root', 30, 0)).toBe(true); // in the dirty dishes of Lavabo
      expect([shows(0, 1), shows(1, 1)]).toEqual([false, true]);
      s.run(61);
      expect([shows(0, 1), shows(1, 1)]).toEqual([true, false]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('what a car can do that does not get on', () => {
  it('[R17] is told in the lava to look for a way up, and about `R` as soon as it is stuck there too', () => {
    const c = new Stage([[TOILET, 0, 0]]).car(0);
    expect(hintText(c, false, false)).toBe('');
    expect(hintText(c, true, false)).toContain('Bấm R');
    expect(hintText(c, false, true)).toContain('Dung nham');
    expect(hintText(c, true, true)).toContain('Bấm R');
    c.unstickWait = 90;
    expect(hintText(c, true, false)).toContain('2 giây');
    c.unstickTime = 30;
    expect(hintText(c, false, true)).toContain('đứng yên');
    Object.assign(c, { alive: false, unstickTime: 0, unstickWait: 0 });
    expect(hintText(c, true, true)).toBe('');
  });
});

describe('what is stuck to a car, in words', () => {
  const read = (s: Stage, i = 0) => effectText(s.car(i), tuning).map((e) => [e.name, e.good, Math.round(e.seconds * 10) / 10]);

  it('[E32] whatever an enemy does to it is bad, whatever it has done itself is good', () => {
    const s = new Stage([[TOILET, 0, 0], [PAN, 0, 40]]);
    const c = s.car(0);
    const bad = [['root', 'Bị trói bánh'], ['freeze', 'Đóng băng'], ['launch', 'Bị hất tung'], ['spin', 'Bị quay vòng']] as const;
    for (const [kind, name] of bad) {
      c.effects = [];
      expect(control(c, kind, 60, 1)).toBe(true);
      expect(read(s)[0]).toEqual([name, false, 1]);
      s.run(61);
      expect(read(s).map(([name]) => name)).toEqual(['Miễn khống chế']);
      expect(read(s)[0][1]).toBe(true);
    }
    c.effects = [];
    slow(c, 0.3, 90, 1);
    ignite(c, 5, 60, 1);
    expect(read(s)).toEqual([['Bị chậm', false, 1.5], ['Bỏng', false, 1]]);
    c.effects = [];
    const good = [['speed', 'Tăng tốc'], ['invulnerable', 'Bất tử'], ['mirror', 'Phản đạn'], ['shield', 'Khiên'], ['rush', 'Lao húc'], ['fly', 'Đang bay']] as const;
    for (const [kind] of good) give(c, kind, 120, 1);
    expect(read(s)).toEqual(good.map(([, name]) => [name, true, 2]));
  });

  it('[E36] a car that hides says so to its own driver, as something good', () => {
    const s = new Stage([[TOILET, 0, 0]]);
    Object.assign(s.car(0).slots[3], { boost: 600, kind: 3 });
    s.tap(0, 'move');
    expect(read(s)).toContainEqual(['Tàng hình', true, 3]);
  });

  it('[E32] each kind is said once, with the time of the one that lasts longest', () => {
    const s = new Stage([[TOILET, 0, 0], [PAN, 0, 40]]);
    for (const [first, second] of [[30, 90], [90, 30]]) {
      s.car(0).effects = [];
      slow(s.car(0), 0.3, first, 1);
      slow(s.car(0), 0.5, second, 1);
      expect(s.car(0).effects).toHaveLength(2);
      expect(read(s)).toEqual([['Bị chậm', false, 1.5]]);
    }
  });

  it('[E32] armour says how much of it is left, and other shields do not', () => {
    const s = new Stage([[FRIDGE, 0, 0], [PAN, 0, 40]]);
    s.run(1, { defense: true }, { defense: true });
    expect(read(s, 0)[0][0]).toBe('Khiên 35');
    expect(read(s, 1)[0][0]).toBe('Khiên');
    s.car(0).effects.find((e) => e.kind === 'shield')!.amount = 12.3;
    expect(read(s, 0)[0][0]).toBe('Khiên 13'); // the last bit counts too
  });

  it('[I39] what somebody else has sent is bad and says what it is, even both at once; every skill ready in no time is good', () => {
    const s = new Stage([[TOILET, 0, 0], [PAN, 0, 40]]);
    s.car(0).effects = [
      { kind: 'doom', time: 30, amount: SHACKLE, by: 1 }, { kind: 'doom', time: 48, amount: THUNDER, by: 1 }, { kind: 'rapid', time: 600, amount: 0 },
    ];
    expect(read(s)).toEqual([['Sắp bị trói', false, 0.5], ['Sét sắp đánh', false, 0.8], ['Hồi chiêu liên tục', true, 10]]);
  });

  it('[I39] an item that is not for one skill is told in the numbers of data/items.json', () => {
    expect(tuning.powers.map(powerText)).toEqual(['hồi chiêu 0.5 giây, trong 10 giây', '20 sát thương mỗi xe', 'trói 4 giây']);
  });
});
