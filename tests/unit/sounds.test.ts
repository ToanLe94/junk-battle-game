import { describe, expect, it } from 'vitest';
import sfx from '../../tools/sfx.json' with { type: 'json' };
import { BattleSounds, type Cue } from '../../src/audio/battleSounds';
import { SoundPlayer, loudness, side } from '../../src/audio/soundPlayer';
import { RANGE, SOUNDS, SOUND_FILES, voiceOf, type Sound, type SoundId } from '../../src/audio/sounds';
import { has } from '../../src/game/effects';
import { ATTACK, DEFENSE, type MineSkill, type WardSkill } from '../../src/game/tuning';
import { Stage, aimAt, tuning, type Buttons } from './helpers';

// [A1] and so on are criteria in design/systems/effects.md, section 9. Nobody can listen in a test: what is checked
// here is which sound is asked for, when, where and for whom.

const model = (id: string) => tuning.cars.findIndex((c) => c.id === id);
const [TOILET, LAVABO] = ['toilet', 'lavabo'].map(model);
const [, mine, ward] = tuning.cars[TOILET].kit as unknown as [unknown, MineSkill, WardSkill];
const sounds: Record<string, Sound> = SOUNDS;

/** Cars on a stage, and what the player in car `me` would hear of them. */
class Radio {
  readonly stage: Stage;
  private readonly battle = new BattleSounds();

  constructor(cars: [model: number, x: number, z: number, yaw?: number][], private readonly me = 0) {
    this.stage = new Stage(cars);
  }

  car(i: number) {
    return this.stage.car(i);
  }

  run(count: number, ...buttons: Buttons[]): Cue[] {
    const cues: Cue[] = [];
    for (let i = 0; i < count; i++) cues.push(...this.battle.tick(this.stage.world, this.stage.run(1, ...buttons), tuning, this.me));
    return cues;
  }

  tap(i: number, button: 'attack' | 'trap' | 'defense' | 'move'): Cue[] {
    const buttons: Buttons[] = [];
    buttons[i] = { [button]: true };
    return [...this.run(1, ...buttons), ...this.run(1)];
  }

  hums() {
    return this.battle.hums(this.stage.world, tuning, this.me);
  }
}

const names = (cues: Cue[]): SoundId[] => cues.map((c) => c.sound);

describe('the sound files', () => {
  it('[A1] are all there: every sound has its files, and no file is left over', () => {
    const used = new Set(Object.values(sounds).flatMap((s) => s.files));
    for (const file of used) expect(SOUND_FILES[file], file).toBeTruthy();
    expect(Object.keys(SOUND_FILES).sort()).toEqual([...used].sort());
    for (const [id, s] of Object.entries(sounds)) {
      expect(s.volume, id).toBeGreaterThan(0);
      expect(s.volume, id).toBeLessThanOrEqual(1);
      expect(s.range ?? RANGE, id).toBeGreaterThan(20);
    }
  });

  it('[A1] are the ones tools/sfx.json knows how to make, and the ones that go round are made to go round', () => {
    expect(sfx.sounds.map((s) => s.name).sort()).toEqual(Object.keys(SOUND_FILES).sort());
    const loops = Object.values(sounds).flatMap((s) => (s.loop ? s.files : [])).sort();
    expect(sfx.sounds.filter((s) => 'loop' in s && s.loop).map((s) => s.name).sort()).toEqual(loops);
    for (const s of sfx.sounds) {
      expect(s.seconds, s.name).toBeGreaterThanOrEqual(0.5); // ElevenLabs makes nothing shorter
      expect(s.prompt, s.name).toMatch(/no music, no voice$/);
    }
  });
});

describe('what a fight sounds like', () => {
  it('[A2] guns: a shot for each heap, and a splat where it lands on a car', () => {
    const radio = new Radio([[TOILET, 0, 0], [LAVABO, 0, 20]]);
    aimAt(radio.stage, 0, 1);
    const cues = [...radio.run(1, { attack: true }), ...radio.run(20)];
    expect(names(cues)).toEqual(['shot', 'shot', 'splat', 'splat']);
    expect(cues[0]).toMatchObject({ x: 0, z: 0, own: true, volume: 1, rate: 1 });
    expect(cues[2].own).toBe(false);
    expect(cues[2].z).toBeGreaterThan(17);
    expect(cues[2].z).toBeLessThan(20);
  });

  it('[A2] the one who is hit hears it in full, wherever the camera is', () => {
    const radio = new Radio([[TOILET, 0, 0], [LAVABO, 0, 20]], 1);
    aimAt(radio.stage, 0, 1);
    const cues = [...radio.run(1, { attack: true }), ...radio.run(20)];
    expect(cues.map((c) => [c.sound, c.own])).toEqual([['shot', false], ['shot', false], ['splat', true], ['splat', true]]);
  });

  it('[A2] a shot into the ground splats more quietly, and one that runs out of range makes no sound', () => {
    const radio = new Radio([[TOILET, 0, 0]]);
    radio.car(0).aimPitch = -0.3;
    expect(names([...radio.tap(0, 'attack'), ...radio.run(20)])).toEqual(['shot', 'shot', 'splatWall', 'splatWall']);
    expect(SOUNDS.splatWall.volume).toBeLessThan(SOUNDS.splat.volume);
    radio.run(60);
    radio.car(0).aimPitch = 0;
    expect(names([...radio.tap(0, 'attack'), ...radio.run(40)])).toEqual(['shot', 'shot']);
  });

  it('[A2] a mine: set, armed 0.7 s later, catching a car, and letting it go again', () => {
    const radio = new Radio([[TOILET, 0, 0], [LAVABO, 30, 0]]);
    expect(names(radio.tap(0, 'trap'))).toEqual(['mineSet']);
    expect(names(radio.run(tuning.rules.mineArmTime - 3))).toEqual([]);
    expect(names(radio.run(2))).toEqual(['mineArmed']);
    expect(names(radio.run(30))).toEqual([]);
    const [m] = radio.stage.world.mines;
    Object.assign(radio.car(1), { x: m.x + 1, z: m.z });
    const caught = radio.run(1);
    expect(names(caught)).toEqual(['mineCatch']);
    expect(caught[0]).toMatchObject({ x: m.x, z: m.z });
    expect(names(radio.run(mine.root - 1))).toEqual([]);
    expect(names(radio.run(1))).toEqual(['mineRelease']);
  });

  it('[A2] a mine that is shot before it is armed only breaks', () => {
    const radio = new Radio([[TOILET, 0, 0], [TOILET, 0, -20]]);
    radio.tap(0, 'trap');
    const [m] = radio.stage.world.mines;
    const shooter = radio.car(1);
    shooter.aimYaw = Math.atan2(m.x - shooter.x, m.z - shooter.z);
    shooter.aimPitch = Math.atan2(m.y + 0.6 - 3.25, Math.hypot(m.x - shooter.x, m.z - shooter.z));
    const cues = names([...radio.run(1, undefined, { attack: true }), ...radio.run(12)]);
    expect(cues).toContain('mineBreak');
    expect(cues).not.toContain('mineCatch');
    expect(cues).not.toContain('mineArmed');
  });

  it('[A2] the lid: shut, open again 1.5 s later, and a ting for everything it stops', () => {
    const radio = new Radio([[TOILET, 0, 0], [TOILET, 0, 20]]);
    aimAt(radio.stage, 0, 1);
    expect(names(radio.run(1, undefined, { defense: true }))).toEqual(['lidShut']);
    const stopped = [...radio.run(1, { attack: true }), ...radio.run(20)];
    expect(names(stopped)).toEqual(['shot', 'shot', 'deflect', 'deflect']);
    expect(stopped[2].z).toBeGreaterThan(17);
    expect(names(radio.run(ward.duration - 23))).toEqual([]);
    expect(names(radio.run(2))).toEqual(['lidOpen']);
  });

  it('[A2] a golden shield pings when it sends a shot back', () => {
    const radio = new Radio([[TOILET, 0, 0], [TOILET, 0, 20]]);
    aimAt(radio.stage, 0, 1);
    radio.car(1).slots[DEFENSE].boost = 600;
    radio.run(1, undefined, { defense: true });
    const cues = names([...radio.run(1, { attack: true }), ...radio.run(18)]);
    expect(cues.filter((c) => c === 'mirror')).toHaveLength(2);
    expect(cues).not.toContain('deflect');
  });

  it('[A2] Xả Nước: a flush going down and a geyser coming up', () => {
    const radio = new Radio([[TOILET, 0, 0]]);
    expect(names(radio.tap(0, 'move'))).toEqual(['flush']);
    expect(names(radio.run(60, { throttle: 1 }))).toEqual([]);
    const up = radio.tap(0, 'move');
    expect(names(up)).toEqual(['geyser']);
    expect(up[0]).toMatchObject({ x: radio.car(0).x, own: true });
  });

  it('[A2] Nộ: a heavy launch, and the giant toilet going to pieces where it lands', () => {
    const radio = new Radio([[TOILET, 0, 0], [LAVABO, 0, 20]]);
    aimAt(radio.stage, 0, 1);
    radio.car(0).slots[ATTACK].boost = 600;
    const cues = [...radio.run(1, { attack: true }), ...radio.run(40)];
    expect(names(cues)).toEqual(['hurl', 'smash']);
    expect(cues[1].z).toBeGreaterThan(15);
  });

  it('[A2] a Bồn Cầu that is knocked out goes to pieces; cars whose sounds are not made yet stay silent', () => {
    expect(voiceOf('toilet')).toMatchObject({ engine: 'engine', shot: 'shot', hit: 'splat', wreck: 'wreck' });
    expect(voiceOf('lavabo')).toEqual({});
    for (const [victim, last] of [[TOILET, ['shot', 'shot', 'splat', 'wreck']], [LAVABO, ['shot', 'shot', 'splat']]] as const) {
      const radio = new Radio([[TOILET, 0, 0], [victim, 0, 20]]);
      aimAt(radio.stage, 0, 1);
      radio.car(1).hp = 3;
      expect(names([...radio.run(1, { attack: true }), ...radio.run(20)])).toEqual(last);
      expect(radio.car(1).alive).toBe(false);
    }
    // And its giant thing is thrown with the same thump as any, but breaks without a sound of its own.
    const radio = new Radio([[LAVABO, 0, 0], [TOILET, 0, 20]]);
    aimAt(radio.stage, 0, 1);
    radio.car(0).slots[ATTACK].boost = 600;
    expect(names([...radio.run(1, { attack: true }), ...radio.run(40)])).toEqual(['hurl']);
  });
});

describe('what a hidden car gives away', () => {
  it('[A3] where it went down and where it comes up, and nothing in between', () => {
    const radio = new Radio([[TOILET, 0, 0], [TOILET, 0, 30]]);
    // It shuts its lid and hides at once, with a mine of the player right in its way.
    radio.tap(0, 'trap');
    radio.run(tuning.rules.mineArmTime);
    const [m] = radio.stage.world.mines;
    Object.assign(radio.car(1), { x: m.x + 14, z: m.z });
    expect(names(radio.run(1, undefined, { defense: true }))).toEqual(['lidShut']);
    expect(names(radio.run(1, undefined, { move: true }))).toEqual(['flush']);
    expect(has(radio.car(1), 'stealth')).toBe(true);
    // Its lid opens while it hides: not a sound. Its engine is gone too.
    expect(names(radio.run(ward.duration + 2))).toEqual([]);
    expect(radio.hums().map((h) => h.key)).toEqual(['engine0']);

    // It runs into the mine: that is heard, and from then on it is no longer hidden.
    Object.assign(radio.car(1), { x: m.x + 1, z: m.z });
    expect(names(radio.run(1))).toEqual(['mineCatch', 'geyser']);
    expect(has(radio.car(1), 'stealth')).toBe(false);
    expect(radio.hums().map((h) => h.key)).toEqual(['engine0', 'engine1']);
  });

  it('[A3] the one who hides hears all of their own car', () => {
    const radio = new Radio([[TOILET, 0, 0], [TOILET, 0, 30]], 1);
    expect(names(radio.run(1, undefined, { defense: true }))).toEqual(['lidShut']);
    expect(names(radio.run(1, undefined, { move: true }))).toEqual(['flush']);
    expect(names(radio.run(ward.duration + 2))).toEqual(['lidOpen']);
    const hums = radio.hums();
    expect(hums.map((h) => h.key).sort()).toEqual(['drain', 'engine0', 'engine1']);
    // Their own engine sounds as from under water, the other one as always.
    expect(hums.map((h) => [h.key, h.muffled]).sort()).toEqual([['drain', false], ['engine0', false], ['engine1', true]]);
  });

  it('[A3] the mine of somebody else is heard only from where it can be seen', () => {
    for (const [far, heard] of [[tuning.rules.mineSight + 4, []], [tuning.rules.mineSight - 4, ['mineSet', 'mineArmed']]] as const) {
      const radio = new Radio([[TOILET, 0, 0], [TOILET, 0, far]], 1);
      expect(names([...radio.tap(0, 'trap'), ...radio.run(tuning.rules.mineArmTime + 2)])).toEqual(heard);
    }
    // Its owner always hears it.
    const owner = new Radio([[TOILET, 0, 0], [TOILET, 0, 60]]);
    expect(names([...owner.tap(0, 'trap'), ...owner.run(tuning.rules.mineArmTime + 2)])).toEqual(['mineSet', 'mineArmed']);
  });
});

describe('where a sound comes from', () => {
  it('[A4] it is full near by, fades with the distance and is gone at the end of its range', () => {
    expect(loudness(0, 80)).toBe(1);
    expect(loudness(9, 80)).toBe(1);
    expect(loudness(18, 80)).toBeCloseTo(0.5, 9);
    expect(loudness(36, 80)).toBeCloseTo(0.25, 9);
    expect(loudness(80, 80)).toBe(0);
    expect(loudness(300, 80)).toBe(0);
    let before = 1;
    for (let d = 0; d <= 80; d += 0.5) {
      const now = loudness(d, 80);
      expect(now).toBeLessThanOrEqual(before);
      expect(before - now).toBeLessThan(0.06); // no step anywhere, also not at the far end
      before = now;
    }
  });

  it('[A4] left and right go by the way the camera looks, and what is right beside the car is in the middle', () => {
    const ahead = { x: 0, y: 0, z: 0, yaw: 0 };
    expect(side(ahead, 20, 0)).toBeCloseTo(1, 9);
    expect(side(ahead, -20, 0)).toBeCloseTo(-1, 9);
    expect(side(ahead, 0, 20)).toBeCloseTo(0, 9);
    expect(side(ahead, 0, -20)).toBeCloseTo(0, 9);
    expect(side(ahead, 0, 0)).toBe(0);
    expect(Math.abs(side(ahead, 1, 0))).toBeLessThan(0.2);
    // The camera looks along +x: what lies along +z is now on the left.
    const turned = { x: 5, y: 0, z: 5, yaw: Math.PI / 2 };
    expect(side(turned, 5, 25)).toBeCloseTo(-1, 9);
    expect(side(turned, 5, -15)).toBeCloseTo(1, 9);
    expect(side(turned, 25, 5)).toBeCloseTo(0, 9);
  });
});

describe('what hums on', () => {
  it('[A5] the engine of the player and of the four nearest other cars, higher the faster they go', () => {
    // The others stand in a row to the side, out of the way of the player.
    const cars: [number, number, number][] = [[TOILET, 0, 0], ...[50, 10, 40, 20, 30, 60].map((x): [number, number, number] => [TOILET, x, 0])];
    const radio = new Radio(cars);
    expect(radio.hums().map((h) => h.key)).toEqual(['engine0', 'engine2', 'engine4', 'engine5', 'engine3']);
    const still = radio.hums()[0];
    expect(still).toMatchObject({ own: true, muffled: false, sound: 'engine' });
    radio.run(240, { throttle: 1 });
    const fast = radio.hums()[0];
    expect(radio.car(0).z).toBeGreaterThan(50);
    expect(fast.rate).toBeGreaterThan(still.rate + 0.5);
    expect(fast.volume).toBeGreaterThan(still.volume);
    expect(fast.rate).toBeLessThanOrEqual(0.8 + 0.7 * 1.4);
  });

  it('[A5] nothing for a car that is out, or whose sounds are not made yet', () => {
    const radio = new Radio([[TOILET, 0, 0], [LAVABO, 0, 20], [TOILET, 0, 30]]);
    expect(radio.hums().map((h) => h.key)).toEqual(['engine0', 'engine2']);
    radio.car(2).alive = false;
    expect(radio.hums().map((h) => h.key)).toEqual(['engine0']);
    radio.car(0).alive = false;
    expect(radio.hums()).toEqual([]);
  });
});

describe('the player of sounds', () => {
  it('[A6] without a browser it plays nothing and breaks nothing, and still says what was asked for', async () => {
    const player = new SoundPlayer();
    await player.load();
    player.unlock();
    player.setVolume(0.5);
    player.setPaused(true);
    const ear = { x: 0, y: 0, z: 0, yaw: 0 };
    player.play([{ sound: 'shot', x: 0, y: 0, z: 0, volume: 1, rate: 1, own: true }, { sound: 'splat', x: 5, y: 0, z: 5, volume: 1, rate: 1, own: false }], ear);
    player.hum([{ key: 'engine0', sound: 'engine', x: 0, y: 0, z: 0, volume: 1, rate: 1, own: true, muffled: false }], ear);
    expect(player.heard).toEqual(['shot', 'splat']);
    expect(player.ready).toBe(0);
    for (let i = 0; i < 100; i++) player.play([{ sound: 'shot', x: 0, y: 0, z: 0, volume: 1, rate: 1, own: true }], ear);
    expect(player.heard).toHaveLength(64); // it does not remember for ever
  });
});
