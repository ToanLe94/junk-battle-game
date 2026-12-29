import { describe, expect, it } from 'vitest';
import { control, ignite, slow, type EffectKind } from '../../src/game/effects';
import { launch } from '../../src/game/moves';
import { sizeOf } from '../../src/game/pools';
import { ATTACK, DEFENSE, FAN, GIANT, MOVE, SLOTS, TRAP, type Skill } from '../../src/game/tuning';
import { AURA_TONES, rgb } from '../../src/render/palette';
import { aimAt, aimTo, aimTrapAt, flat, openField, ticksUntil, tuning, type Buttons } from './helpers';
import { FRIDGE, PAN, TOILET, skillOf } from './nine';
import type { Drawn } from './paper';
import { Show, auraOf, isAura } from './show';

// [E33] A description of everything that is on the screen of every skill, from the press of the button until the last bit of it is
// gone: one file for each car in tests/unit/looks. The other tests say what has to be right about a picture. This one notices when
// a part of it goes missing, and when the look of one car changes along with that of another.
//
// Did you change a look on purpose? Then `npx vitest run tests/unit/lookTable.test.ts -u` writes the files anew. Read what has
// changed in them: only the cars and the moments you meant.

/** What colour it has. An aura is told for which item it burns instead, and has four tones for each. */
const colorOf = (d: Drawn): readonly number[] => (isAura(d) ? rgb(AURA_TONES[auraOf(d).kind][2]) : d.color);

/** What is there at once at most, over so many ticks: how many copies of each shape, how big the biggest is (metres), and their colour on average. */
class Film {
  readonly lines: string[] = [];

  title(text: string): void {
    this.lines.push('', text);
  }

  /** Let the show run on and write down what is to be seen. `before` runs before each tick, and does what the test has to hold on to. */
  shoot(what: string, show: Show, ticks: number, buttons: Buttons[] = [], before: () => void = () => {}): void {
    const most = new Map<string, { count: number; size: number; color: number[]; seen: number }>();
    for (let i = 0; i < ticks; i++) {
      before();
      show.run(1, ...buttons);
      const now = new Map<string, Drawn[]>();
      for (const d of show.draw()) now.set(d.shape, [...(now.get(d.shape) ?? []), d]);
      for (const [shape, copies] of now) {
        const m = most.get(shape) ?? { count: 0, size: 0, color: [0, 0, 0], seen: 0 };
        m.count = Math.max(m.count, copies.length);
        for (const d of copies) {
          m.size = Math.max(m.size, d.width, d.height, d.length);
          colorOf(d).forEach((v, k) => (m.color[k] += v));
          m.seen++;
        }
        most.set(shape, m);
      }
    }
    const parts = [...most].sort(([a], [b]) => (a < b ? -1 : 1)).map(([shape, { count, size, color, seen }]) =>
      `${shape} ${count}×${size.toFixed(1)} #${color.map((v) => Math.min(15, Math.round((v / seen) * 15)).toString(16)).join('')}`);
    this.lines.push(`  ${what}: ${parts.join(', ') || 'nothing'}`);
  }
}

/** Car 0 of this model with an item of this kind (or none), and somebody 14 m in front of it whom it aims at. */
function meet(m: number, kind = -1, other = FRIDGE, arena = flat): Show {
  const show = new Show([[m, 0, 0], [other, 0, 14, Math.PI]], arena);
  if (kind >= 0) show.give(0, kind);
  aimAt(show.stage, 0, 1);
  return show;
}
/** Press a button for one tick. The fire of the item goes out then, so that only the skill is seen. */
function press(show: Show, film: Film, slot: number, ticks: number, rest: Buttons = {}): void {
  film.shoot('begins', show, 1, [{ ...rest, [SLOTS[slot]]: true }]);
  show.car(0).slots[slot].boost = 0;
  film.shoot('and then', show, ticks, [rest]);
}
const wall = openField([{ kind: 'box', x: 0, z: 7, width: 30, length: 1, height: 8 }]);

/** The other one holds up a pan, and car 0 has just fired at it. */
function shielded(m: number, kind: number, button: 'attack' | 'trap'): Show {
  const show = meet(m, kind, PAN);
  show.run(20, {}, { defense: true });
  show.run(1, { [button]: true });
  return show;
}

function shots(film: Film, m: number, kind: number): void {
  const hit = meet(m, kind);
  press(hit, film, ATTACK, 3);
  film.shoot('on its way', hit, 6);
  film.shoot('on a car', hit, 14);
  film.shoot('after that', hit, 60);
  if (kind >= 0) return;
  const solid = meet(m, kind, FRIDGE, wall);
  solid.run(1, { attack: true });
  film.shoot('on a wall', solid, 20);
  const air = meet(m);
  air.car(0).aimPitch = 0.5;
  air.run(1, { attack: true });
  film.shoot('into the air', air, 60);
  film.shoot('on a shield', shielded(m, -1, 'attack'), 30);
  // On a shield of its own kind
  const other = meet(m, -1, m);
  other.give(1, DEFENSE);
  other.run(1, {}, { defense: true });
  other.car(1).slots[DEFENSE].boost = 0;
  other.run(20);
  other.run(1, { attack: true });
  film.shoot('on a strong shield like its own', other, 24);
}

function cone(film: Film, m: number, { windup = 0 }: { windup?: number }): void {
  const show = meet(m, FAN);
  const on: Buttons[] = [{ attack: true }];
  if (windup) film.shoot('the pressure rises', show, windup, on);
  film.shoot('begins', show, 3, on);
  film.shoot('goes on', show, 30, on);
  show.car(0).slots[ATTACK].boost = 0;
  ticksUntil(() => show.car(0).slots[ATTACK].active === 0, () => show.run(1));
  film.shoot('ends', show, 8);
  film.shoot('after that', show, 60);
}

function giant(film: Film, m: number): void {
  const show = meet(m, GIANT);
  film.shoot('on the roof', show, 20);
  const { boost } = show.car(0).slots[ATTACK];
  film.shoot('is hurled', show, 2, [{ attack: true }]);
  show.car(0).slots[ATTACK].boost = 0;
  expect(boost).toBeGreaterThan(0);
  film.shoot('on its way', show, 4);
  ticksUntil(() => show.stage.events.some((e) => e.type === 'smash'), () => show.run(1));
  film.shoot('has broken', show, 3);
  film.shoot('and then', show, 20);
  film.shoot('after that', show, 60);
}

function trap(film: Film, m: number, kind: number): void {
  const show = meet(m, kind);
  // It throws its trap, and this is where that comes down: 6 m in front of it.
  if (m === TOILET) aimTo(show.stage, 0, 0, 0, 6);
  else aimTrapAt(show.stage, 0, 0, 6);
  press(show, film, TRAP, 4);
  film.shoot('spreads', show, 24);
  film.shoot('lies there', show, 30);
  const [pool] = show.world.pools;
  if (!pool) { // Bồn Cầu throws a mine
    const [mine] = show.world.mines;
    film.shoot('has somebody in it', show, 40, [], () => void Object.assign(show.car(1), { x: mine.x, z: mine.z + 0.1, vx: 0, vz: 0 }));
    film.shoot('lets go', show, 80);
    film.shoot('on a shield', shielded(m, kind, 'trap'), 60);
    return;
  }
  film.shoot('has somebody in it', show, 40, [], () => void Object.assign(show.car(1), { x: pool.x + 1, z: pool.z + 0.5, vx: 0, vz: 0 }));
  Object.assign(show.car(1), { x: 0, z: 40 });
  const { life } = sizeOf(pool, tuning);
  show.run(Math.min(140, life - 50 - pool.age));
  pool.age = life - 50;
  film.shoot('its last second', show, 48);
  film.shoot('is over', show, 8);
  film.shoot('after that', show, 60);
  film.shoot('on a shield', shielded(m, kind, 'trap'), 60);
}

function shield(film: Film, m: number, kind: number): void {
  const show = meet(m, kind);
  press(show, film, DEFENSE, 3);
  film.shoot('goes on', show, 30);
  const { x, y, z } = show.car(0);
  show.world.projectiles.push({
    id: 9001, owner: 1, model: FRIDGE, thing: -1, x, y: y + 1.4, z: z + 9, dx: 0, dy: 0, dz: -1, speed: 120, flown: 5, left: 40, thickness: 0.3, damage: 5, push: 0,
  });
  film.shoot('is hit', show, 16);
  film.shoot('until it ends', show, ticksUntil(() => show.car(0).slots[DEFENSE].active === 0, () => show.run(1)) && 2);
  film.shoot('is over', show, 8);
  film.shoot('after that', show, 60);
}

function move(film: Film, m: number, kind: number): void {
  const show = new Show([[m, 0, 0], [TOILET, 0, 90]]);
  if (kind >= 0) show.give(0, kind);
  show.run(40, { throttle: 1 });
  press(show, film, MOVE, 3, { throttle: 1 });
  film.shoot('goes on', show, 50, [{ throttle: 1 }]);
  Object.assign(show.car(1), { x: show.car(0).x, z: show.car(0).z + 5 });
  film.shoot('meets somebody', show, 12, [{ throttle: 1 }]);
  Object.assign(show.car(1), { x: 60, z: -60 });
  ticksUntil(() => show.car(0).slots[MOVE].active === 0, () => show.run(1, { throttle: 1 }));
  film.shoot('is over', show, 8, [{ throttle: 1 }]);
  film.shoot('after that', show, 60);
}

/** What else a car does to somebody, and what that looks like while it lasts and when it is over. */
function harm(film: Film, m: number): void {
  const DONE: [EffectKind, (show: Show) => void][] = [
    ['slow', (show) => slow(show.car(1), 0.3, 30, 0)],
    ['root', (show) => control(show.car(1), 'root', 30, 0)],
    ['freeze', (show) => control(show.car(1), 'freeze', 30, 0)],
    ['spin', (show) => control(show.car(1), 'spin', 30, 0)],
    ['burn', (show) => ignite(show.car(1), 5, 30, 0)],
    ['launch', (show) => launch(show.car(1), 0.5, 0, flat, tuning)],
  ];
  for (const [kind, hurt] of DONE) {
    const show = new Show([[m, 0, 0], [TOILET, 0, 30]]);
    hurt(show);
    film.shoot(kind, show, 29);
    film.shoot(`${kind} is over`, show, 12);
  }
  if (tuning.cars[m].kit![TRAP].template !== 'pool') return;
  const show = new Show([[m, 0, 0], [TOILET, 0, 30]]);
  show.world.pools.push({ id: 5, owner: 0, model: m, slot: TRAP, strong: true, x: 0, y: 0, z: 30, x2: 0, y2: 0, z2: 30, age: 40, grow: 0, rest: 0 });
  show.run(1);
  show.world.pools.length = 0;
  show.car(1).slipTime = 60;
  film.shoot('slides on out of its trap', show, 24, [{}, { throttle: 1 }]);
}

describe('everything that is on the screen', () => {
  it.each(tuning.cars.map(({ id }, m) => [id, m] as const))('[E33] of the skills of %s is there, and looks as it is written down', async (id, m) => {
    const film = new Film();
    const { name } = tuning.cars[m];
    film.lines.push(`${name}: what its skills look like, written by lookTable.test.ts. Most copies at once × size of the biggest (m), colour on average.`);
    const title = (slot: number, kind = -1): Skill => {
      const skill = skillOf<Skill>(m, slot, kind);
      film.title(skill.name);
      return skill;
    };
    title(ATTACK);
    shots(film, m, -1);
    title(ATTACK, GIANT);
    giant(film, m);
    const big = title(ATTACK, FAN);
    if (big.template === 'cone') cone(film, m, big);
    else shots(film, m, FAN);
    for (const kind of [-1, TRAP]) {
      title(TRAP, kind);
      trap(film, m, kind);
    }
    for (const kind of [-1, DEFENSE]) {
      title(DEFENSE, kind);
      shield(film, m, kind);
    }
    for (const kind of [-1, MOVE]) {
      title(MOVE, kind);
      move(film, m, kind);
    }
    film.title('What it does to others');
    harm(film, m);
    await expect(`${film.lines.join('\n')}\n`).toMatchFileSnapshot(`./looks/${id}.txt`);
  });
});
