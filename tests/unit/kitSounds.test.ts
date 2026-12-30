import { describe, expect, it } from 'vitest';
import type { Cue } from '../../src/audio/battleSounds';
import { kitSound, type SkillSound } from '../../src/audio/skillSounds';
import { SOUNDS, voiceOf, type Sound, type SoundId } from '../../src/audio/sounds';
import { groundSpeed } from '../../src/game/car';
import { CONE_BITE } from '../../src/game/cone';
import { ignite } from '../../src/game/effects';
import { DT } from '../../src/game/math';
import {
  ATTACK, DEFENSE, FAN, GIANT, MOVE, TRAP, type ConeSkill, type GunSkill, type PoolSkill, type RushSkill, type ShieldSkill, type Skill,
} from '../../src/game/tuning';
import { aimAt, pour, ticksUntil, tuning } from './helpers';
import {
  BLENDER, BOARD, COOKER, FRIDGE, LAVABO, MICROWAVE, NINE, PAN, TOASTER, TOILET, WASHER, skillOf,
} from './nine';
import { Radio, names } from './radio';

// What the nine cars sound like whose kits come from the user's document. [A11] and so on are criteria in design/systems/effects.md,
// section 9. What all cars share is in sounds.test.ts. Nobody can listen in a test: this is about which sound, when, where and for whom.

const idOf = (car: number) => tuning.cars[car].id;
const volume = (id: SoundId) => (SOUNDS[id] as Sound).volume;
/** What an item makes of a sound that the skill has without it as well. */
const STRONG = { volume: 1.15, rate: 0.85 };
const PLAIN = { volume: 1, rate: 1 };
/** Every car twice: with its own skill, and with that of the item. */
const BOTH = NINE.flatMap(([name, car]) => [[name, car, false], [`${name} (Nộ)`, car, true]] as const);
const skill = <T>(car: number, slot: number, strong: boolean) => skillOf<T>(car, slot, strong ? slot : -1);
const count = (cues: Cue[], sound: SoundId | undefined) => cues.filter((c) => c.sound === sound).length;

describe('every car', () => {
  it('[A11] has a voice of its own: engine, gun, hits, its giant thing and its end', () => {
    expect(tuning.cars).toHaveLength(10);
    for (const slot of ['engine', 'shot', 'hit', 'hitWall', 'wreck'] as const) {
      const all = tuning.cars.map(({ id }) => voiceOf(id)[slot]);
      expect(all.every(Boolean), slot).toBe(true);
      expect(new Set(all).size, slot).toBe(10);
    }
    expect(new Set(tuning.cars.map(({ id }) => voiceOf(id).smash?.[0])).size).toBe(10);
    // A shot into the ground is quieter than one that lands on a car.
    for (const { id } of tuning.cars) expect(volume(voiceOf(id).hitWall!), id).toBeLessThan(volume(voiceOf(id).hit!));
  });

  it.each(NINE)('[A11] %s: whatever a skill of it does has a sound', (_, car) => {
    const { cone, trap, defense, move } = kitSound(idOf(car));
    const fan = skillOf<ConeSkill>(car, ATTACK, FAN);
    if (fan.template === 'cone') {
      expect(cone).toMatchObject({ on: expect.any(String), hum: expect.any(String), hit: expect.any(String) });
      expect([!!cone!.rises, !!cone!.blast]).toEqual([!!fan.windup, !!fan.blast]);
    } else expect(cone).toBeUndefined();

    const traps = [false, true].map((strong) => skill<PoolSkill>(car, TRAP, strong));
    const any = (has: (t: PoolSkill) => unknown) => traps.some((t) => !!has(t));
    expect([!!trap!.caught, !!trap!.frees, !!trap!.stab, !!trap!.blast, !!trap!.hum]).toEqual(
      [any((t) => t.root || t.spin), any((t) => t.root), any((t) => t.stab), any((t) => t.blast), any((t) => t.burn || t.pull)]);
    // Whatever does not hum, seize or stab is heard under the tyres.
    if (!trap!.hum && !trap!.caught && !trap!.stab) expect(trap!.enters).toBeTruthy();

    for (const [i, strong] of [false, true].entries()) {
      const shield = skill<ShieldSkill>(car, DEFENSE, strong);
      expect(defense[i].on, `defense ${i}`).toBeTruthy();
      expect([!!defense[i].hit || !!shield.mirror, !!defense[i].mirrors, !!defense[i].blast], `defense ${i}`).toEqual([true, !!shield.mirror, !!shield.blast]);
      const moves = skill<Skill>(car, MOVE, strong);
      expect(move[i].on, `move ${i}`).toBeTruthy();
      expect([!!move[i].hum, !!move[i].lands, !!move[i].rises], `move ${i}`).toEqual([moves.template !== 'leap', moves.template === 'leap', 'windup' in moves && !!moves.windup]);
    }
  });

  it('[A11] a car that has no sounds yet is silent, and breaks nothing', () => {
    expect(voiceOf('a new car')).toEqual({});
    expect(kitSound('a new car')).toEqual({ defense: [{}, {}], move: [{}, {}] });
  });

  it.each(NINE)('[A17] %s: a heavy launch, its giant thing breaks, and the car itself goes to pieces, each with a sound of its own', (_, car) => {
    const { smash, wreck } = voiceOf(idOf(car));
    const radio = new Radio([[car, 0, 0], [TOILET, 0, 20]]);
    aimAt(radio.stage, 0, 1);
    radio.give(0, GIANT);
    const cues = [...radio.run(1, { attack: true }), ...radio.run(40)];
    expect(names(cues)).toEqual(['hurl', ...smash!]);
    expect(cues[1].z).toBeGreaterThan(15);
    const end = new Radio([[TOILET, 0, 0], [car, 0, 20]]);
    aimAt(end.stage, 0, 1);
    end.car(1).hp = 3;
    expect(names([...end.run(1, { attack: true }), ...end.run(20)])).toEqual(['shot', 'shot', 'splat', wreck]);
  });
});

describe('guns', () => {
  it.each(NINE)('[A12] %s: one bang for whatever leaves at once, and one for each shot that lands on a car', (_, car) => {
    const { shot, hit, hitWall } = voiceOf(idOf(car));
    const { shots, spread, shotGap } = skillOf<GunSkill>(car, ATTACK);
    const radio = new Radio([[car, 0, 0], [TOILET, 0, 12]]);
    aimAt(radio.stage, 0, 1);
    const cues = [...radio.run(1, { attack: true }), ...radio.run(12 + shots * shotGap)];
    const bangs = cues.filter((c) => c.sound === shot);
    expect(bangs).toHaveLength(spread ? 1 : shots);
    for (const bang of bangs) expect(bang).toMatchObject({ x: 0, own: true, ...PLAIN });
    expect(names(cues.filter((c) => c.sound !== shot))).toEqual(Array(shots).fill(hit));
    for (const c of cues.filter((c) => c.sound === hit)) expect([c.own, Math.round(c.z) >= 9]).toEqual([false, true]);
    // Into the ground, and into the air.
    const ground = new Radio([[car, 0, 0]]);
    ground.car(0).aimPitch = -0.3;
    const down = names([...ground.run(1, { attack: true }), ...ground.run(12 + shots * shotGap)]);
    expect([down.filter((c) => c === shot).length, down.filter((c) => c === hitWall).length, down.length]).toEqual([bangs.length, shots, bangs.length + shots]);
    ground.run(120);
    ground.car(0).aimPitch = 0.5;
    expect(new Set(names([...ground.run(1, { attack: true }), ...ground.run(60)]))).toEqual(new Set([shot]));
  });

  it.each([['Chảo', PAN], ['Lò Nướng', TOASTER], ['Thớt', BOARD]] as const)('[A12] Nộ Cấp 2 of %s: one bang for every volley, louder and deeper than a shot', (_, car) => {
    const { volleys = 1, shots, shotGap } = skillOf<GunSkill>(car, ATTACK, FAN);
    const radio = new Radio([[car, 0, 0]]);
    radio.car(0).aimPitch = 0.5;
    radio.give(0, FAN);
    const cues = [...radio.run(1, { attack: true }), ...radio.run(volleys * shotGap + 2)];
    expect(cues).toHaveLength(volleys);
    expect(volleys * shots).toBeGreaterThan(volleys);
    for (const cue of cues) expect(cue).toMatchObject({ sound: voiceOf(idOf(car)).shot, volume: 1.5, rate: 0.75, own: true });
    expect(radio.hum('gun0')).toBeUndefined();
    // Two cars that fire on the same tick are two bangs.
    const two = new Radio([[car, 0, 0], [car, 0, 80]]);
    two.give(0, FAN);
    two.give(1, FAN);
    expect(two.run(1, { attack: true }, { attack: true })).toHaveLength(2);
  });
});

/** The cars that blow instead of shooting. */
const CONES = NINE.filter(([, car]) => skillOf(car, ATTACK, FAN).template === 'cone');

describe('cones', () => {
  it('[A13] six cars have one', () => {
    expect(CONES.map(([, car]) => car).sort()).toEqual([LAVABO, FRIDGE, WASHER, MICROWAVE, COOKER, BLENDER].sort());
  });

  it.each(CONES)('[A13] %s: it begins, roars for as long as it lasts, and drums on a car at most five times a second', (_, car) => {
    const { on, hum, hit, rises, blast } = kitSound(idOf(car)).cone!;
    const { duration, windup = 0 } = skillOf<ConeSkill>(car, ATTACK, FAN);
    const radio = new Radio([[car, 0, 0], [TOILET, 0, 9]]);
    aimAt(radio.stage, 0, 1);
    radio.give(0, FAN);
    radio.car(1).hp = 1e6;
    const stay = () => Object.assign(radio.car(1), { x: 0, z: 9, vx: 0, vz: 0 });
    let last = 0;
    for (let i = 0; i < windup; i++) { // the pressure sings higher and higher
      stay();
      expect(names(radio.run(1, { attack: true })), `tick ${i}`).toEqual([]);
      const tone = radio.hum('gun0')!;
      expect(tone, `tick ${i}`).toMatchObject({ sound: rises, own: true });
      expect(tone.rate).toBeGreaterThan(last);
      last = tone.rate;
    }
    const cues: Cue[] = [];
    const hits: number[] = [];
    for (let i = 0; i < duration; i++) {
      stay();
      const now = radio.run(1, { attack: true });
      cues.push(...now);
      if (names(now).includes(hit!)) hits.push(i);
      expect(radio.hum('gun0'), `tick ${i}`).toMatchObject({ sound: hum, x: 0, z: 0, own: true, ...PLAIN });
    }
    expect(count(cues, on)).toBe(1);
    expect(cues.find((c) => c.sound === on)).toMatchObject({ own: true, ...PLAIN });
    expect(count(cues, blast)).toBe(blast ? 1 : 0);
    // What it does to a car besides: the ice that grows on it and falls off again.
    expect(new Set(names(cues))).toEqual(new Set([on, hit, blast, ...(car === FRIDGE ? ['freeze', 'thaw'] : [])].filter(Boolean)));
    expect(hits.length).toBeGreaterThan(1);
    expect(hits[0]).toBeLessThan(CONE_BITE);
    for (const [i, tick] of hits.entries()) if (i > 0) expect(tick - hits[i - 1]).toBeGreaterThanOrEqual(12);
    // It is over, whatever the finger does.
    radio.run(1, { attack: true });
    expect(radio.hum('gun0')).toBeUndefined();
  });

  it('[A13] a jet stops with the button; pressure that has begun to rise comes out by itself', () => {
    for (const [, car] of CONES) {
      const { on, hum, rises } = kitSound(idOf(car)).cone!;
      const { windup = 0, duration } = skillOf<ConeSkill>(car, ATTACK, FAN);
      const radio = new Radio([[car, 0, 0]]);
      radio.give(0, FAN);
      const cues = [...radio.run(1, { attack: true }), ...radio.run(windup ? windup - 1 : 9, windup ? undefined : { attack: true })];
      if (!windup) {
        expect(names(cues), idOf(car)).toEqual([on]);
        radio.run(1);
        expect(radio.hum('gun0'), idOf(car)).toBeUndefined();
        continue;
      }
      expect([names(cues), radio.hum('gun0')?.sound], idOf(car)).toEqual([[], rises]);
      expect([names(radio.run(1)), radio.hum('gun0')?.sound], idOf(car)).toEqual([[on], hum]);
      expect(ticksUntil(() => !radio.hum('gun0'), () => radio.run(1)), idOf(car)).toBe(duration);
    }
  });
});

describe('traps', () => {
  /** Car 0 uses its trap aimed at car 1, which stands there. */
  function sown(car: number, strong: boolean, z = 14, me = 0): { radio: Radio; cues: Cue[] } {
    const radio = new Radio([[car, 0, 0], [TOILET, 0, z]], me);
    aimAt(radio.stage, 0, 1);
    if (strong) radio.give(0, TRAP);
    const cues = [...radio.tap(0, 'trap'), ...radio.run(60)];
    return { radio, cues };
  }

  it.each(BOTH)('[A14] %s: the throw is heard at the car, and the trap where it opens: under the car its shot has hit, on the ground, below the end of a flight', (_, car, strong) => {
    const { opens } = kitSound(idOf(car)).trap!;
    const { cues } = sown(car, strong);
    expect(names(cues).slice(0, 2)).toEqual(['toss', opens]);
    expect(names(cues)).not.toContain(voiceOf(idOf(car)).hit); // it is no shot of the gun
    expect(cues[0]).toMatchObject({ x: 0, z: 0, own: true });
    expect(cues[1]).toMatchObject({ x: 0, z: 14, own: false, ...(strong ? STRONG : PLAIN) });
    // Into the ground it opens there, and after a flight into the sky below the end of that. Once, and never at the car.
    for (const [pitch, far] of [[-0.3, 2], [0.4, 20]] as const) {
      const radio = new Radio([[car, 0, 0]]);
      if (strong) radio.give(0, TRAP);
      radio.car(0).aimPitch = pitch;
      const heard = [...radio.tap(0, 'trap'), ...radio.run(60)];
      expect(names(heard)).toEqual(['toss', opens]);
      expect(heard[1]).toMatchObject({ own: false, ...(strong ? STRONG : PLAIN) });
      expect(heard[1].z).toBeGreaterThan(far);
    }
  });

  it('[A14] a trap that a mirror has sent back opens and takes hold with its own sounds, whoever owns it by then', () => {
    const radio = new Radio([[PAN, 0, 0], [LAVABO, 0, 20, Math.PI]], 1);
    radio.give(0, DEFENSE);
    radio.tap(0, 'defense');
    aimAt(radio.stage, 1, 0);
    const heard = names([...radio.tap(1, 'trap'), ...radio.run(90)]);
    const { opens, caught } = kitSound('lavabo').trap!;
    expect(heard).toContain(kitSound('pan').defense[1].mirrors);
    expect(heard.filter((n) => n === opens)).toHaveLength(1);
    expect(heard).toContain(caught); // its own dishes have Lavabo by the wheels
    expect(heard).not.toContain(kitSound('pan').trap!.opens);
  });

  it('[A14] behind a shield that stops its shot there is no trap to hear, only the shield', () => {
    const radio = new Radio([[LAVABO, 0, 0], [PAN, 0, 14, Math.PI]]);
    aimAt(radio.stage, 0, 1);
    radio.tap(1, 'defense');
    const heard = names([...radio.tap(0, 'trap'), ...radio.run(60)]);
    expect(heard[0]).toBe('toss');
    expect(heard).not.toContain(kitSound('lavabo').trap!.opens);
    expect(heard).toContain(kitSound('pan').defense[0].hit);
  });

  it.each(BOTH)('[A3] %s: everybody hears it, also from far away: it lies there for all to see', (_, car, strong) => {
    const { opens } = kitSound(idOf(car)).trap!;
    const { cues } = sown(car, strong, 60, 1);
    expect(names(cues).slice(0, 2)).toEqual(['toss', opens]);
    expect(cues.every((c) => !c.own)).toBe(true);
  });

  it.each(BOTH)('[A14] %s: what it does to a car that drives in, and the end of it', (_, car, strong) => {
    const { enters, caught, frees, stab, hum, blast } = kitSound(idOf(car)).trap!;
    const { root = 0, spin = 0, stab: knives = 0, stabGap = 0, life, blast: bang } = skill<PoolSkill>(car, TRAP, strong);
    const radio = new Radio([[car, 0, 0], [TOILET, 60, 0]], 1);
    pour(radio.stage, car, 0, 0, { strong });
    Object.assign(radio.car(0), { x: -60 });
    radio.car(1).hp = 1e6;
    expect(names(radio.run(1))).toEqual([]);
    const pool = radio.stage.world.pools[0];
    const stay = () => Object.assign(radio.car(1), { x: 1, z: 0, y: 0, vx: 0, vz: 0 });
    stay();
    const first = radio.run(1);
    expect(names(first).sort()).toEqual([...(knives ? [stab] : []), ...(root || spin ? [caught] : []), ...(enters ? [enters] : [])].sort());
    for (const cue of first) expect(cue.own).toBe(cue.sound !== stab);
    // Once, and not all the time. Only the knives come again, and what holds a car lets go of it.
    const later: [number, SoundId][] = [];
    for (let i = 1; i <= 200 && pool.age < life; i++) {
      stay();
      for (const cue of radio.run(1)) later.push([i, cue.sound]);
    }
    const expected: [number, SoundId][] = [];
    if (root) expected.push([root, frees!]);
    const again = root + spin + tuning.rules.controlImmunity;
    if (root + spin > 0 && again <= 200) expected.push([again, caught!]); // the car is still in there when it can be seized again
    for (let i = stabGap; knives && i <= 200; i += stabGap) expected.push([i, stab!]);
    expect(later).toEqual(expected);
    if (!hum) expect(radio.hum(`trap${pool.id}`)).toBeUndefined();

    // It hums, and one that blows up gets higher until it does.
    pool.age = Math.round(life / 3);
    const early = radio.hum(`trap${pool.id}`);
    pool.age = life - 1;
    const late = radio.hum(`trap${pool.id}`);
    expect([early?.sound, late?.sound]).toEqual([hum, hum]);
    if (hum && bang) {
      expect(late!.rate).toBeGreaterThan(early!.rate + 0.4);
      expect(late!.volume).toBeGreaterThan(early!.volume);
    } else if (hum) expect(late).toMatchObject(PLAIN);
    Object.assign(radio.car(1), { x: 60 });
    const over = names(radio.run(3));
    expect(over.filter((c) => c !== 'thaw')).toEqual(bang ? [blast] : []);
    expect(radio.hum(`trap${pool.id}`)).toBeUndefined();
  });

  it('[A14] its owner drives through it in silence, and a car that is in the air does not touch it', () => {
    const { enters } = kitSound('pan').trap!;
    const radio = new Radio([[PAN, 0, 0], [TOILET, 0, 1]]);
    radio.car(1).y = 3;
    pour(radio.stage, PAN);
    expect(names(radio.run(5))).toEqual([]);
    expect(count([...Array(40)].flatMap(() => radio.run(1)), enters)).toBe(1); // when it is down again
  });

  it('[A5] of many traps the four nearest hum, and of all that burns behind the cars the nearest spot', () => {
    const radio = new Radio([[TOILET, 0, 0], [MICROWAVE, 0, -90]]);
    const far = [40, 10, 60, 20, 30, 50];
    far.forEach((x, i) => pour(radio.stage, i % 2 ? BLENDER : MICROWAVE, x, 0, { id: 200 + i }));
    pour(radio.stage, PAN, 5, 0, { id: 300 }); // oil says nothing
    expect(radio.hums().filter((h) => h.key.startsWith('trap')).map((h) => h.key)).toEqual(['trap201', 'trap203', 'trap204', 'trap200']);
    expect(radio.hum('ground')).toBeUndefined();
    // Beside the middle of a long strip of fire it is heard from there, and not from one of its ends.
    const strip = { slot: MOVE, strong: true, x: -20, x2: 20, z: 5, z2: 5 };
    pour(radio.stage, MICROWAVE, 0, 0, { ...strip, id: 301 });
    pour(radio.stage, MICROWAVE, 0, 0, { ...strip, id: 302, z: 30, z2: 30 });
    expect(radio.hums().filter((h) => h.key === 'ground')).toMatchObject([{ sound: 'fire', x: 0, z: 5, own: false }]);
    // Ice lies there without a sound.
    const ice = new Radio([[TOILET, 0, 0], [FRIDGE, 0, -90]]);
    pour(ice.stage, FRIDGE, 0, 0, { ...strip, id: 301 });
    expect(ice.hum('ground')).toBeUndefined();
  });

  it('[A14] what holds a car lets go with the sound of the trap it came from', () => {
    for (const [car, strong] of [[LAVABO, false], [WASHER, true], [COOKER, true]] as const) {
      const { caught, frees } = kitSound(idOf(car)).trap!;
      const radio = new Radio([[TOILET, 0, 0], [TOILET, 0, 60], [car, 0, 90]]);
      pour(radio.stage, car, 0, 0, { owner: 2, strong });
      expect(names(radio.run(1))).toContain(caught);
      radio.stage.world.pools = [];
      const { root } = skill<PoolSkill>(car, TRAP, strong);
      expect(names(radio.run(root! - 1)), idOf(car)).toEqual([]);
      expect(names(radio.run(1)), idOf(car)).toEqual([frees]);
    }
  });
});

describe('shields', () => {
  /** Car 1 has its shield up, and car 0 stands 20 m in front of it with a gun. */
  function shielded(car: number, strong: boolean, me = 1): { radio: Radio; sound: SkillSound; on: Cue[]; shield: ShieldSkill } {
    const radio = new Radio([[TOILET, 0, 0], [car, 0, 20, Math.PI]], me);
    aimAt(radio.stage, 0, 1);
    if (strong) radio.give(1, DEFENSE);
    const on = radio.run(1, undefined, { defense: true });
    return { radio, sound: kitSound(idOf(car)).defense[strong ? 1 : 0], on, shield: skill<ShieldSkill>(car, DEFENSE, strong) };
  }

  it.each(BOTH)('[A15] %s: it goes up, hums for as long as it is there, and comes down', (_, car, strong) => {
    const { radio, sound, on, shield } = shielded(car, strong);
    const pair = kitSound(idOf(car)).defense;
    expect(on).toMatchObject([{ sound: sound.on, own: true, ...(strong && pair[0].on === pair[1].on ? STRONG : PLAIN) }]);
    for (let i = 1; i < shield.duration; i++) {
      const hum = radio.hum('shield1');
      expect(hum?.sound, `tick ${i}`).toBe(sound.hum);
      if (hum) expect(hum, `tick ${i}`).toMatchObject(strong && pair[0].hum === pair[1].hum ? STRONG : PLAIN);
      expect(names(radio.run(1)), `tick ${i}`).toEqual([]);
    }
    // One that lets off steam when something hits it has a last burst of its own.
    expect(names(radio.run(1))).toEqual([sound.off, shield.vent ? sound.last : sound.blast].filter(Boolean));
    expect(!!sound.last).toBe(!!shield.last);
    expect(radio.hum('shield1')).toBeUndefined();
  });

  it.each(BOTH)('[A15] %s: a sound of its own for everything it stops, and not that of the shot', (_, car, strong) => {
    for (const me of [0, 1]) {
      const { radio, sound, shield } = shielded(car, strong, me);
      const cues = [...radio.run(1, { attack: true }), ...radio.run(14)];
      expect(names(cues).slice(0, 2)).toEqual(['shot', 'shot']);
      const met = cues.slice(2);
      expect(names(met.filter((c) => c.sound !== sound.blast))).toEqual(Array(2).fill(sound.mirrors ?? sound.hit));
      expect(count(met, sound.blast)).toBe(shield.vent ? 1 : 0); // steam comes out once, and not again right away
      for (const cue of met) expect([cue.own, cue.z > 12]).toEqual([me === 1, true]);
    }
  });

  it('[A15] from behind, a shot meets the car and not the pan it holds in front of itself', () => {
    const radio = new Radio([[TOILET, 0, 0], [PAN, 0, 20]]); // it looks the other way
    aimAt(radio.stage, 0, 1);
    radio.run(1, undefined, { defense: true });
    expect(names([...radio.run(1, { attack: true }), ...radio.run(20)])).toEqual(['shot', 'shot', 'splat', 'splat']);
  });

  it.each([['Tủ Lạnh', FRIDGE], ['Lò Nướng', TOASTER]] as const)('[A15] the armour of %s breaks with a deeper knock, and is gone', (_, car) => {
    const { radio, sound } = shielded(car, false);
    const shield = radio.car(1).effects.find((e) => e.kind === 'shield')!;
    shield.amount = 7; // the first shot leaves a little of it
    const cues = [...radio.run(1, { attack: true }), ...radio.run(20)].filter((c) => c.sound === sound.hit);
    expect(cues.map((c) => [c.volume, c.rate])).toEqual([[1, 1], [1.4, 0.75]]);
    expect(radio.hum('shield1')).toBeUndefined();
  });

  it('[A15] armour that a jet breaks is heard to break, also right after the last knock', () => {
    const radio = new Radio([[LAVABO, 0, 0], [FRIDGE, 0, 10, Math.PI]]);
    aimAt(radio.stage, 0, 1);
    radio.give(0, FAN);
    radio.run(20, undefined, { defense: true });
    const { damage } = skillOf<ConeSkill>(LAVABO, ATTACK, FAN);
    radio.car(1).effects.find((e) => e.kind === 'shield')!.amount = 1.5 * damage * CONE_BITE * DT; // enough for the first bite of it
    const cues: (Cue & { tick: number })[] = [];
    for (let tick = 0; tick < 40; tick++) cues.push(...radio.run(1, { attack: true }).map((c) => ({ ...c, tick })));
    const { hit } = kitSound('refrigerator').defense[0];
    const [first, second] = cues.filter((c) => c.sound === hit);
    expect([[first.volume, first.rate], [second.volume, second.rate]]).toEqual([[1, 1], [1.4, 0.75]]);
    expect(second.tick - first.tick).toBeLessThan(12);
  });

  it('[A15] the dome of Lò Vi Sóng sings higher the more it has taken in, and lets go of it at the end', () => {
    const { radio, sound, shield } = shielded(MICROWAVE, true);
    const rate = () => radio.hum('shield1')!.rate;
    expect(rate()).toBe(1);
    radio.run(1, { attack: true });
    radio.run(20);
    const some = rate();
    expect(some).toBeGreaterThan(1);
    radio.car(1).effects.find((e) => e.kind === 'shield')!.amount = shield.most!;
    expect(rate()).toBeCloseTo(1.4, 9);
    const cues: Cue[] = [];
    ticksUntil(() => !radio.hum('shield1'), () => cues.push(...radio.run(1)));
    expect(names(cues)).toEqual([sound.blast]);
  });

  it('[A15] whoever a shield throws out hears that as their own, and so does the driver of the car that did it, each time it happens', () => {
    for (const car of [BLENDER, TOILET]) {
      for (const me of [0, 1, 2]) {
        const radio = new Radio([[FRIDGE, 0, 0], [car, 0, 4.2, Math.PI], [PAN, 60, 60]], me);
        radio.give(1, DEFENSE);
        const cues: Cue[] = [];
        for (let i = 0; i < 90; i++) {
          Object.assign(radio.car(0), { x: 0, z: 0, vx: 0, vz: 0 }); // it cannot get away, and is thrown again when it is down
          cues.push(...radio.run(1, undefined, { defense: i === 0 }));
        }
        const flings = cues.filter((c) => c.sound === 'fling');
        expect(flings.length, idOf(car)).toBeGreaterThan(1);
        expect(flings.length, idOf(car)).toBeLessThan(9);
        for (const cue of flings) expect(cue).toMatchObject({ own: me < 2, x: 0 });
        expect(names(cues).filter((n) => n !== 'fling' && n !== kitSound(idOf(car)).defense[1].on)).toEqual([]); // and nobody is hurt
      }
    }
  });

  it('[A15] Tủ Lạnh (Nộ): whoever touches the ice hears it freeze around their wheels, and the car is silent about it otherwise', () => {
    for (const me of [0, 1]) {
      const radio = new Radio([[TOILET, 0, 0], [FRIDGE, 0, 4, Math.PI]], me);
      radio.give(1, DEFENSE);
      const cues = [...radio.run(1, undefined, { defense: true }), ...radio.run(30)];
      expect(names(cues)).toEqual(['armorUp', 'freeze']);
      expect(cues[1]).toMatchObject({ own: me === 0, x: 0, z: 0 });
      // And it lets go with the sound of ice that breaks, not with that of a plunger. Then the car is not held again.
      const after = radio.run(90);
      expect(names(after)).toEqual(['thaw']);
      expect(after[0]).toMatchObject({ own: me === 0 });
    }
    expect(kitSound('refrigerator').defense[0].holds).toBeUndefined();
    // No car holds with its trap and with what is around it: the two would be told apart by nothing.
    for (const car of tuning.cars) {
      const { trap, defense } = kitSound(car.id);
      expect(!!(trap?.caught || trap?.frees) && defense.some((d) => d.holds), car.id).toBe(false);
    }
  });

  it('[A15] Lavabo (Nộ): when its water is gone the dishes in it fly off with a crash; the ordinary one only falls', () => {
    for (const strong of [false, true]) {
      const { radio, shield } = shielded(LAVABO, strong);
      const cues = radio.run(shield.duration + 2);
      expect(names(cues)).toEqual(strong ? ['waterFalls', 'dishes'] : ['waterFalls']);
    }
  });

  it('[A15] Bồn Cầu: the whirl of its giant toilet hums higher and higher for as long as it stands, and lets go with a rush of water', () => {
    const radio = new Radio([[TOILET, 0, 0], [PAN, 0, 14]], 1);
    radio.give(0, GIANT);
    aimAt(radio.stage, 0, 1);
    const cues = radio.run(1, { attack: true });
    ticksUntil(() => radio.stage.world.pools.length > 0, () => cues.push(...radio.run(1)));
    const [pool] = radio.stage.world.pools;
    const key = `trap${pool.id}`;
    const tones: number[] = [];
    ticksUntil(() => radio.stage.world.pools.length === 0, () => {
      cues.push(...radio.run(1));
      const hum = radio.hum(key);
      if (hum) tones.push(hum.rate ?? 1);
      if (hum) expect(hum).toMatchObject({ sound: 'whirlpool', x: pool.x, z: pool.z });
    });
    expect(tones.length).toBeGreaterThan(40);
    expect(tones[tones.length - 1]).toBeGreaterThan(tones[0] + 0.1);
    expect(radio.hum(key)).toBeUndefined();
    expect(names(cues).filter((n) => n === 'whirlBurst')).toHaveLength(1);
    expect(cues.find((c) => c.sound === 'whirlBurst')).toMatchObject({ x: pool.x, z: pool.z, own: false });
  });

  it('[A15] Bồn Cầu: that rush is the dash of Lavabo a lot deeper, so that nobody takes one for the other', () => {
    const [burst, dash]: Sound[] = [SOUNDS.whirlBurst, SOUNDS.dash];
    expect(burst.files).toEqual(dash.files);
    expect((burst.rate ?? 1) / (dash.rate ?? 1)).toBeLessThan(0.85);
  });

  it('[A15] whoever comes close to blades that turn hears them all the time, but not more than five times a second', () => {
    for (const [car, strong] of [[BOARD, true]] as const) {
      const { radio, sound, shield } = shielded(car, strong, 0);
      const stay = () => Object.assign(radio.car(0), { x: 0, z: 17.2, vx: 0, vz: 0 });
      const at: number[] = [];
      for (let i = 0; i < 100; i++) {
        stay();
        for (const cue of radio.run(1)) {
          expect(cue).toMatchObject({ sound: sound.hit, own: true });
          at.push(i);
        }
      }
      expect(shield.grind).toBeGreaterThan(0);
      expect(at.length, idOf(car)).toBeGreaterThan(2);
      for (const [i, tick] of at.entries()) if (i > 0) expect(tick - at[i - 1]).toBeGreaterThanOrEqual(12);
    }
  });

  it('[A15] a jet on a shield is that shield, now and then, and not the jet', () => {
    const radio = new Radio([[LAVABO, 0, 0], [PAN, 0, 10, Math.PI]]);
    aimAt(radio.stage, 0, 1);
    radio.give(0, FAN);
    radio.run(1, undefined, { defense: true });
    const cues = Array.from({ length: 60 }, () => radio.run(1, { attack: true })).flat();
    const { hit } = kitSound('pan').defense[0];
    expect(count(cues, hit)).toBeGreaterThan(2);
    expect(count(cues, hit)).toBeLessThanOrEqual(5);
    expect(count(cues, kitSound('lavabo').cone!.hit)).toBe(0);
  });
});

describe('moves', () => {
  it.each(BOTH)('[A16] %s: a start, a sound for as long as it goes, and an end', (_, car, strong) => {
    const pair = kitSound(idOf(car)).move;
    const sound = pair[strong ? 1 : 0];
    const spec = skill<Skill>(car, MOVE, strong);
    const radio = new Radio([[car, 0, 0], [TOILET, 0, -40]], 1);
    if (strong) radio.give(0, MOVE);
    const first = radio.run(1, { move: true, throttle: 1 });
    const windup = 'windup' in spec ? spec.windup ?? 0 : 0;
    const begun = [{ sound: sound.on, own: false, ...(strong && pair[0].on === pair[1].on ? STRONG : PLAIN) }];
    if (windup) { // it rises before the car does
      expect(names(first)).toEqual([]);
      let last = 0;
      for (let i = 1; i < windup; i++) {
        const tone = radio.hum('rush0')!;
        expect(tone.sound).toBe(sound.rises);
        expect(tone.rate).toBeGreaterThan(last);
        last = tone.rate;
        expect(names(radio.run(1, { throttle: 1 }))).toEqual([]);
      }
      expect(radio.run(1, { throttle: 1 })).toMatchObject(begun);
    } else expect(first).toMatchObject(begun);
    if (spec.template === 'leap') return; // below
    const long = ticksUntil(() => !radio.hum('rush0'), () => {
      const { x, z } = radio.car(0);
      expect(radio.hum('rush0')).toMatchObject({ sound: sound.hum, x, z, own: false, ...(strong && pair[0].hum === pair[1].hum ? STRONG : PLAIN) });
      const cues = names(radio.run(1, { throttle: 1 }));
      expect(cues).toEqual(radio.hum('rush0') ? [] : [sound.off].filter(Boolean));
    });
    expect(long).toBe((spec as RushSkill).duration);
    expect(groundSpeed(radio.car(0))).toBeGreaterThan(5);
  });

  it('[A16] a leap of Chảo or Lò Nướng: a spring when it leaves the ground, and a stomp when it comes down, once for every press', () => {
    for (const m of [PAN, TOASTER]) {
      const radio = new Radio([[m, 0, 0]]);
      radio.give(0, MOVE);
      expect(names([...radio.run(1, { move: true }), ...radio.run(200)]), idOf(m)).toEqual(['spring', 'stomp']);
      expect(names([...radio.run(1, { move: true }), ...radio.run(200)]), idOf(m)).toEqual(['spring', 'stomp']);
      // A car that only drives off a ledge does not stomp.
      radio.car(0).y = 2;
      radio.car(0).grounded = false;
      expect(names(radio.run(60)), idOf(m)).toEqual([]);
    }
  });

  it('[A16] every slice of Lò Nướng that goes off is heard, by whoever set it off and from where that was', () => {
    const radio = new Radio([[TOASTER, 0, 0], [TOILET, 0, 5]]);
    radio.give(0, DEFENSE);
    radio.run(1, { defense: true });
    radio.run(20);
    radio.car(1).z = 3.4;
    const bursts = radio.run(1).filter((c) => c.sound === 'breadBurst');
    expect(bursts).toHaveLength(1);
    expect(Math.hypot(bursts[0].x!, bursts[0].z!)).toBeCloseTo(2.5, 1);
  });

  it('[A16] a rush throws whoever is in the way, and both of them hear it in full', () => {
    for (const car of [WASHER, BOARD, BLENDER]) {
      for (const me of [0, 1, 2]) {
        const radio = new Radio([[car, 0, 0], [TOILET, 0, 12], [TOILET, 60, 0]], me);
        radio.give(0, MOVE);
        const cues = [...radio.run(1, { move: true, throttle: 1 }), ...radio.run(60, { throttle: 1 })];
        expect(names(cues), idOf(car)).toEqual([kitSound(idOf(car)).move[1].on, 'fling']);
        expect(cues[1].own).toBe(me < 2);
      }
    }
  });

  it('[A16] what Lò Vi Sóng leaves behind burns on after it, and burns whoever drives through', () => {
    const radio = new Radio([[MICROWAVE, 0, 0], [TOILET, 30, 0]], 1);
    radio.give(0, MOVE);
    radio.run(1, { move: true, throttle: 1 });
    radio.run(60, { throttle: 1 });
    const ground = radio.hum('ground')!;
    expect(ground).toMatchObject({ sound: 'fire', own: false });
    const { x, z } = radio.car(1);
    const ends = radio.stage.world.pools.flatMap((p) => [[p.x, p.z], [p.x2, p.z2]]);
    expect(Math.hypot(ground.x - x, ground.z - z)).toBeLessThanOrEqual(Math.min(...ends.map(([a, b]) => Math.hypot(a - x, b - z))) + 1e-9);
    expect(radio.hum('burn1')).toBeUndefined();
    Object.assign(radio.car(1), { x: 0, z: 0 });
    expect(radio.run(1)).toEqual([]); // the tyres still hold: they do not squeal
    expect(radio.hum('burn1')).toMatchObject({ sound: 'fire', own: true });
    Object.assign(radio.car(1), { x: 60 });
    ticksUntil(() => !radio.hum('ground') && !radio.hum('burn1'), () => radio.run(1));
    expect(radio.stage.world.pools).toEqual([]);
  });

  it('[A16] tyres on the ice behind Tủ Lạnh squeal once', () => {
    const radio = new Radio([[FRIDGE, 0, 0], [TOILET, 30, 0]], 1);
    radio.give(0, MOVE);
    radio.run(1, { move: true, throttle: 1 });
    radio.run(60, { throttle: 1 });
    Object.assign(radio.car(1), { x: 0, z: 2 });
    const cues = Array.from({ length: 30 }, () => radio.run(1)).flat();
    expect(cues).toMatchObject([{ sound: 'slip', own: true }]);
  });
});

describe('what hums on', () => {
  it('[A5] of ten cars that burn, blow, glow and roar at once, the own one and the four nearest others are heard of each kind', () => {
    const cars = Array.from({ length: 10 }, (_, i): [number, number, number] => [i % 2 ? BLENDER : MICROWAVE, i * 12, 0]);
    const radio = new Radio(cars);
    cars.forEach((_, i) => [FAN, DEFENSE, MOVE].forEach((kind) => radio.give(i, kind)));
    for (const c of radio.stage.world.cars) ignite(c, 1, 100, -1);
    radio.run(1, ...cars.map(() => ({ attack: true, move: true, defense: true })));
    radio.run(40, ...cars.map(() => ({ attack: true })));
    const keys = radio.hums().map((h) => h.key);
    expect(new Set(keys).size).toBe(keys.length);
    const nearest = radio.stage.world.cars.slice(1).sort((a, b) => Math.hypot(a.x - radio.car(0).x, a.z - radio.car(0).z) - Math.hypot(b.x - radio.car(0).x, b.z - radio.car(0).z));
    for (const kind of ['engine', 'gun', 'shield', 'rush', 'burn']) {
      expect(keys.filter((k) => k.startsWith(kind)), kind).toEqual([0, ...nearest.slice(0, 4).map((c) => c.id)].map((id) => `${kind}${id}`));
    }
    expect(keys.length).toBeLessThanOrEqual(26);
  });
});
