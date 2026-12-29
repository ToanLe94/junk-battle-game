import { describe, expect, it } from 'vitest';
import { KINDS, type Skill } from '../../src/game/tuning';
import { control, give, ignite, slow } from '../../src/game/effects';
import { effectText } from '../../src/ui/effectText';
import { ICONS, ITEM_ICONS } from '../../src/ui/icons';
import { Stage, tuning } from './helpers';
import { FRIDGE, PAN, TOILET } from './nine';

// What the HUD says about skills in pictures and words. [E32] is a criterion in design/systems/effects.md, section 9. Where it stands
// on the page is checked in the browser: tests/e2e/combat.spec.ts.

describe('the pictures of the skills', () => {
  it('[E32] every skill has one, and none is left over', () => {
    const skills: Skill[] = tuning.cars.flatMap((c) => [...c.kit!, ...c.boosted]);
    for (const { name, icon } of skills) expect(ICONS[icon], `${name}: ${icon}`).toBeTruthy();
    const used = new Set(skills.map((s) => ICONS[s.icon]).concat(ITEM_ICONS));
    expect(Object.keys(ICONS).filter((name) => !used.has(ICONS[name]))).toEqual([]);
    expect(ITEM_ICONS).toHaveLength(KINDS.length);
    expect(new Set(ITEM_ICONS).size).toBe(KINDS.length);
  });

  it('[E32] no two skills of one car look the same, and neither do the guns of two cars', () => {
    for (const { id, kit } of tuning.cars) expect(new Set(kit!.map((s) => ICONS[s.icon])).size, id).toBe(4);
    expect(new Set(tuning.cars.map((c) => ICONS[c.kit![0].icon])).size).toBe(tuning.cars.length);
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
});
