import { describe, expect, it } from 'vitest';
import { voiceOf } from '../../src/audio/sounds';
import { control, type EffectKind } from '../../src/game/effects';
import { sizeOf } from '../../src/game/pools';
import { ATTACK, DEFENSE, FAN, GIANT, MOVE, TRAP, type Skill } from '../../src/game/tuning';
import { aimAt, aimTo, aimTrapAt, flat, openField, tuning, type Buttons } from './helpers';
import { FRIDGE, TOILET, skillOf } from './nine';
import { Radio } from './radio';

// [A18] A description of everything that is heard of every skill, from the press of the button until the end: one file for each car
// in tests/unit/sounds. The other tests say what has to be right about a sound. This one notices when one goes missing, and when
// the sounds of one car change along with those of another.
//
// Did you change a sound on purpose? Then `npx vitest run tests/unit/soundTable.test.ts -u` writes the files anew. Read what has
// changed in them: only the cars and the moments you meant.

const number = (v: number) => (Math.round(v * 100) / 100).toString();
const span = (list: number[]) => [...new Set([Math.min(...list), Math.max(...list)].map(number))].join('–');

/** What is heard for so long: how often each sound begins, and what hums on, with how loud and how high it is. */
class Tape {
  readonly lines: string[] = [];

  title(text: string): void {
    this.lines.push('', text);
  }

  /**
   * Let the fight go on for so many ticks, or until something is over, and write down what is heard of it. `before` runs before
   * each tick, and does what the test has to hold on to.
   */
  record(what: string, radio: Radio, until: number | (() => boolean), buttons: Buttons[] = [], before: () => void = () => {}): void {
    const heard = new Map<string, { times: number; volumes: number[]; rates: number[] }>();
    const hear = (name: string, { volume, rate }: { volume: number; rate: number }) => {
      const h = heard.get(name) ?? { times: 0, volumes: [], rates: [] };
      h.times++;
      h.volumes.push(volume);
      h.rates.push(rate);
      heard.set(name, h);
    };
    const done = typeof until === 'number' ? (i: number) => i === until : until;
    for (let i = 0; !done(i); i++) {
      if (i === 1000) throw new Error(`${this.lines[0].slice(0, 40)}, ${what}: does not end`);
      before();
      for (const cue of radio.run(1, ...buttons)) hear(cue.sound + (cue.own ? '' : ' (away)'), cue);
      for (const hum of radio.hums()) if (!hum.key.startsWith('engine')) hear(`~${hum.sound}${hum.own ? '' : ' (away)'}`, hum);
    }
    const parts = [...heard].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, { times, volumes, rates }]) =>
      `${name}${name.startsWith('~') || times === 1 ? '' : ` ${times}×`} ${span(volumes)}/${span(rates)}`);
    this.lines.push(`  ${what}: ${parts.join(', ') || 'nothing'}`);
  }
}

/** Car 0 of this model with an item of this kind (or none), and somebody 14 m in front of it whom it aims at. */
function meet(m: number, kind = -1, other = FRIDGE, arena = flat): Radio {
  const radio = new Radio([[m, 0, 0], [other, 0, 14, Math.PI]], 0, arena);
  if (kind >= 0) radio.give(0, kind);
  aimAt(radio.stage, 0, 1);
  return radio;
}
const wall = openField([{ kind: 'box', x: 0, z: 7, width: 30, length: 1, height: 8 }]);
/** Until the skill in this slot of car 0 is over, and what is still heard after it. */
function toTheEnd(tape: Tape, radio: Radio, slot: number, buttons: Buttons[] = []): void {
  tape.record('until it is over', radio, () => radio.car(0).slots[slot].active === 0, buttons);
  tape.record('after that', radio, 60);
}

function shots(tape: Tape, m: number, kind: number): void {
  const hit = meet(m, kind);
  tape.record('begins', hit, 1, [{ attack: true }]);
  tape.record('on a car', hit, 40);
  if (kind >= 0) return;
  const solid = meet(m, kind, FRIDGE, wall);
  solid.run(1, { attack: true });
  tape.record('on a wall', solid, 40);
  const air = meet(m);
  air.car(0).aimPitch = 0.5;
  air.run(1, { attack: true });
  tape.record('into the air', air, 60);
  // On a shield of its own kind
  const other = meet(m, -1, m);
  other.give(1, DEFENSE);
  other.run(20, {}, { defense: true });
  other.run(1, { attack: true });
  tape.record('on a strong shield like its own', other, 40);
}

function cone(tape: Tape, m: number, { windup = 0 }: { windup?: number }): void {
  const radio = meet(m, FAN);
  const on: Buttons[] = [{ attack: true }];
  if (windup) tape.record('the pressure rises', radio, windup, on);
  tape.record('begins', radio, 3, on);
  tape.record('goes on', radio, 30, on);
  toTheEnd(tape, radio, ATTACK);
}

function giant(tape: Tape, m: number): void {
  const radio = meet(m, GIANT);
  tape.record('is hurled', radio, 1, [{ attack: true }]);
  tape.record('breaks', radio, 60);
}

function trap(tape: Tape, m: number, kind: number): void {
  const radio = meet(m, kind);
  const { world } = radio.stage;
  // It throws its trap, and this is where that comes down: 6 m in front of it.
  if (m === TOILET) aimTo(radio.stage, 0, 0, 0, 6);
  else aimTrapAt(radio.stage, 0, 0, 6);
  tape.record('begins', radio, 1, [{ trap: true }]);
  tape.record('its shot ends', radio, 60);
  const [pool] = world.pools;
  const at = pool ? { x: pool.x + 1, z: pool.z + 0.5 } : { x: world.mines[0].x, z: world.mines[0].z + 0.1 };
  tape.record('has somebody in it', radio, 40, [], () => void Object.assign(radio.car(1), { ...at, vx: 0, vz: 0 }));
  Object.assign(radio.car(1), { x: 0, z: 40 });
  if (!pool) return tape.record('lets go', radio, 140); // the mine of Bồn Cầu is gone by then
  const { life } = sizeOf(pool, tuning);
  tape.record('lets go', radio, Math.min(140, life - 50 - pool.age));
  pool.age = life - 50;
  tape.record('its last second', radio, 48);
  tape.record('is over', radio, 8);
}

function shield(tape: Tape, m: number, kind: number): void {
  const radio = meet(m, kind);
  tape.record('begins', radio, 1, [{ defense: true }]);
  tape.record('goes on', radio, 30);
  const { x, y, z } = radio.car(0);
  radio.stage.world.projectiles.push({
    id: 9001, owner: 1, model: FRIDGE, thing: -1, x, y: y + 1.4, z: z + 9, dx: 0, dy: 0, dz: -1, speed: 120, flown: 5, left: 40, thickness: 0.3, damage: 5, push: 0,
  });
  tape.record('is hit', radio, 16);
  toTheEnd(tape, radio, DEFENSE);
}

function move(tape: Tape, m: number, kind: number): void {
  const gas: Buttons = { throttle: 1 };
  const radio = new Radio([[m, 0, 0], [TOILET, 0, 90]]);
  if (kind >= 0) radio.give(0, kind);
  radio.run(40, gas);
  tape.record('begins', radio, 1, [{ ...gas, move: true }]);
  tape.record('goes on', radio, 50, [gas]);
  Object.assign(radio.car(1), { x: radio.car(0).x, z: radio.car(0).z + 5 });
  tape.record('meets somebody', radio, 12, [gas]);
  Object.assign(radio.car(1), { x: 60, z: -60 });
  toTheEnd(tape, radio, MOVE, [gas]);
}

/** What takes hold of a car in the name of this one, and the end of this one. */
function rest(tape: Tape, m: number): void {
  for (const kind of ['root', 'freeze', 'spin'] satisfies EffectKind[]) {
    const radio = new Radio([[m, 0, 0], [TOILET, 0, 30]], 1);
    tape.record(`${kind} for half a second`, radio, 40, [], () => void (radio.stage.world.tick === 0 && control(radio.car(1), kind, 30, 0)));
  }
  const radio = new Radio([[m, 0, 0], [TOILET, 0, 30]]);
  radio.car(0).hp = 0;
  tape.record('is out', radio, 2);
}

describe('everything that is heard', () => {
  it.each(tuning.cars.map(({ id }, m) => [id, m] as const))('[A18] of the skills of %s is there, and is as it is written down', async (id, m) => {
    const tape = new Tape();
    const { name } = tuning.cars[m];
    tape.lines.push(
      `${name}: what its skills sound like, written by soundTable.test.ts. How often a sound begins, its volume/rate; ~ hums on; (away): not at the own car.`,
      `Its engine: ${voiceOf(id).engine}`);
    const title = (slot: number, kind = -1): Skill => {
      const skill = skillOf<Skill>(m, slot, kind);
      tape.title(skill.name);
      return skill;
    };
    title(ATTACK);
    shots(tape, m, -1);
    title(ATTACK, GIANT);
    giant(tape, m);
    const big = title(ATTACK, FAN);
    if (big.template === 'cone') cone(tape, m, big);
    else shots(tape, m, FAN);
    for (const kind of [-1, TRAP]) {
      title(TRAP, kind);
      trap(tape, m, kind);
    }
    for (const kind of [-1, DEFENSE]) {
      title(DEFENSE, kind);
      shield(tape, m, kind);
    }
    for (const kind of [-1, MOVE]) {
      title(MOVE, kind);
      move(tape, m, kind);
    }
    tape.title('What it does to others, and its end');
    rest(tape, m);
    await expect(`${tape.lines.join('\n')}\n`).toMatchFileSnapshot(`./sounds/${id}.txt`);
  });
});
