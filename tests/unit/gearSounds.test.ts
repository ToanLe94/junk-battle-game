import { describe, expect, it } from 'vitest';
import { MatchSounds } from '../../src/audio/matchSounds';
import type { Cue } from '../../src/audio/battleSounds';
import { neutralInput } from '../../src/game/car';
import { hurt } from '../../src/game/damage';
import { takeGear } from '../../src/game/gear';
import { dropItem } from '../../src/game/items';
import { isLocked, phaseOf, referee } from '../../src/game/rounds';
import { ARMOR, BEACON, DISC, FLAME, LASER, OVERLOAD, REPAIR, REVIVE, ROCKET, SWAP, gearOf, type BeamSkill, type BeaconSkill, type Tuning } from '../../src/game/tuning';
import { createWorld, stepWorld, type World } from '../../src/game/world';
import { aimAt, aimTo, flat, moon, openField, tuning } from './helpers';
import { Radio, names } from './radio';

// [A19] and [A20] are criteria in design/systems/effects.md, section 9: what is heard of what cars pick up and keep, and of the rounds.

/** The player with this weapon, and somebody so many metres ahead whom they aim at. */
function armed(kind: number, far = 15, arena = flat): Radio {
  const radio = new Radio([[0, 0, 0], [4, 0, far]], 0, arena);
  takeGear(radio.car(0), kind, tuning);
  aimAt(radio.stage, 0, 1);
  return radio;
}
const fire = { attack: true };

describe('[A19] what a car picks up and keeps', () => {
  it.each([[REPAIR, 'heal'], [ARMOR, 'armorOn'], [ROCKET, 'weaponUp'], [FLAME, 'weaponUp'], [OVERLOAD, 'overload'], [REVIVE, 'goldUp'], [SWAP, 'goldUp']] as const)(
    'item %i says %s to whoever takes it, in full', (kind, sound) => {
      const radio = new Radio([[0, 0, 0], [0, 0, 40]]);
      radio.car(0).hp = 30;
      dropItem(radio.stage.world, kind, { x: 0, y: 0, z: 0 }, 1, flat, tuning);
      expect(radio.run(5).filter((c) => c.sound === sound).map((c) => c.own)).toEqual([true]);
    });

  it('something golden is heard by everybody when it appears, once, and a weapon is not', () => {
    const radio = new Radio([[0, 0, 0]]);
    dropItem(radio.stage.world, SWAP, { x: 50, y: 0, z: 0 }, 60, flat, tuning);
    dropItem(radio.stage.world, DISC, { x: -50, y: 0, z: 0 }, 60, flat, tuning);
    const cues = radio.run(100);
    expect(names(cues)).toEqual(['goldComes']);
    expect(cues[0].own).toBe(true);
  });

  it('a rocket leaves, and goes off where it ends: its own two sounds, and none of the gun of the car', () => {
    const cues = armed(ROCKET).run(60, fire);
    expect(names(cues).slice(0, 2)).toEqual(['rocket', 'rocketBlast']);
    expect(names(cues)).not.toContain('splat');
    expect(names(cues)).not.toContain('bombBlast');
  });

  it('a plate rings on the wall and breaks on a car', () => {
    const hit = armed(DISC);
    expect(names([...hit.run(1, fire), ...hit.run(30)])).toEqual(['disc', 'discHit']);
    const wall = armed(DISC, 60, openField([{ kind: 'box', x: 0, z: 12, width: 30, length: 1, height: 8 }]));
    wall.car(1).x = 40;
    aimTo(wall.stage, 0, 0, 1, 30);
    expect(names([...wall.run(1, fire), ...wall.run(40)]).slice(0, 2)).toEqual(['disc', 'discPing']);
  });

  it('the laser sings higher until it fires', () => {
    const radio = armed(LASER);
    const { windup } = gearOf(LASER, tuning)!.skill as BeamSkill;
    radio.run(2, fire);
    const [low] = radio.hums().filter((h) => h.key === 'gun0');
    expect(low.sound).toBe('charging');
    radio.run(windup - 4);
    expect(radio.hum('gun0')!.rate).toBeGreaterThan(low.rate);
    expect(names(radio.run(10))).toEqual(['laser', 'laserHit']);
    expect(radio.hum('gun0')).toBeUndefined();
  });

  it('the sprayer roars for as long as it sprays, and whoever burns is heard to burn', () => {
    const radio = armed(FLAME, 6);
    expect(names(radio.run(20, fire))).toContain('torch');
    expect(radio.hum('gun0')!.sound).toBe('roar');
    expect(radio.hum('burn1')!.sound).toBe('fire');
    radio.run(5);
    expect(radio.hum('gun0')).toBeUndefined();
  });

  it('what somebody has called whistles where it will come down, and then lands with a crash', () => {
    const radio = armed(BEACON, 20);
    aimTo(radio.stage, 0, 0, 0, 20);
    const called = radio.run(1, fire);
    expect(names(called)).toEqual(['beacon', 'orbitFall']);
    expect(called[1].z).toBeGreaterThan(15);
    const { delay } = gearOf(BEACON, tuning)!.skill as BeaconSkill;
    const rest = radio.run(delay + 5);
    expect(names(rest)).toContain('orbitBlast');
  });

  it('armour rings when it takes a knock, not at every one of many, and falls off with a clatter', () => {
    const radio = new Radio([[0, 0, 0]]);
    const c = radio.car(0);
    takeGear(c, ARMOR, tuning);
    radio.run(1);
    const cues: Cue[] = [];
    for (let i = 0; i < 10; i++) {
      hurt(c, 1, -1, 'shot', c, tuning, []);
      cues.push(...radio.run(1));
    }
    expect(names(cues)).toEqual(['armorTing']);
    hurt(c, 50, -1, 'shot', c, tuning, []);
    expect(names(radio.run(1))).toEqual(['armorOff']);
  });

  it('getting up again and swapping cars are heard in full by whom they happen to, and the swap is heard coming', () => {
    const risen = new Radio([[0, 0, 0], [0, 0, 20]]);
    takeGear(risen.car(0), REVIVE, tuning);
    hurt(risen.car(0), 999, 1, 'shot', risen.car(0), tuning, []);
    expect(risen.run(2).map((c) => [c.sound, c.own])).toEqual([['revive', true]]);

    for (const me of [0, 1]) {
      const radio = new Radio([[0, 0, 0], [4, 0, 15], [2, 60, 60]], me);
      takeGear(radio.car(0), SWAP, tuning);
      aimAt(radio.stage, 0, 1);
      const cues = radio.run(20, { use: true });
      const early = radio.hum('lock')!;
      cues.push(...radio.run(30, { use: true }));
      expect(radio.hum('lock')!.rate).toBeGreaterThan(early.rate);
      cues.push(...radio.run(30, { use: true }));
      expect(cues.map((c) => [c.sound, c.own])).toEqual([['swap', true]]);
      expect(radio.hum('lock')).toBeUndefined();
    }
  });
});

/** A match in rounds in which cars only stand there, and what the player in car 0 hears of it. */
class Bout {
  readonly world: World;
  readonly sounds = new MatchSounds();
  constructor(cars: number, readonly tune: Tuning = tuning, private readonly eye = 0) {
    this.world = createWorld(moon, tune, 1, Array(cars).fill(0) as number[], cars, 'still', false, true);
  }
  run(ticks: number): string[] {
    const heard: string[] = [];
    for (let i = 0; i < ticks; i++) {
      const events = stepWorld(this.world, [], moon, this.tune);
      referee(this.world, events, () => true, (k) => this.world.cars[k].model, moon, this.tune);
      heard.push(...this.sounds.tick(this.world, moon, this.tune, 0, this.eye).map((c) => c.sound));
    }
    return heard;
  }
  start(): string[] {
    const heard = this.run(1);
    while (isLocked(this.world)) heard.push(...this.run(1));
    return heard;
  }
  out(...cars: number[]): string[] {
    for (const i of cars) this.world.cars[i].hp = 0;
    return this.run(1);
  }
}

describe('[A20] a match in rounds', () => {
  it('counts down 3, 2, 1, and off they go', () => {
    const b = new Bout(4);
    const heard = b.start();
    expect(heard.filter((s) => s === 'count').length).toBeGreaterThanOrEqual(2); // who comes into a match does not hear what was already there
    b.out(1, 2, 3);
    const again = b.run(tuning.match.rest + tuning.match.countdown + 5);
    expect(again).toEqual(['count', 'count', 'count', 'go']);
  });

  it('a bell for the last two, but not where there were never more', () => {
    const many = new Bout(4);
    many.start();
    expect(many.out(1)).toEqual([]);
    expect(many.out(2)).toEqual(['duel']);
    const two = new Bout(2);
    two.start();
    expect(two.run(30)).not.toContain('duel');
  });

  it('a fanfare for whoever has won the round, and something less for everybody else', () => {
    const won = new Bout(3);
    won.start();
    expect(won.out(1, 2)).toEqual(['roundWin']);
    const lost = new Bout(3);
    lost.start();
    lost.out(0);
    expect(lost.out(1)).toEqual(['roundOver']);
  });

  it('the bell rings deeper when somebody can end the match, and its winner gets the big fanfare', () => {
    const b = new Bout(3);
    b.start();
    for (let round = 1; round < tuning.match.wins; round++) {
      b.out(1, 2);
      const heard = [...b.run(tuning.match.rest), ...b.start()];
      expect(heard.includes('duel')).toBe(round === tuning.match.wins - 1);
    }
    b.run(5);
    expect(b.out(1, 2)).toEqual(['victory']);
    expect(phaseOf(b.world, tuning)).toBe('finale');
  });

  it('an alarm each time the dome begins to close, and a hum for as long as the player is outside', () => {
    const b = new Bout(2);
    b.start();
    for (const c of b.world.cars) Object.assign(c, { x: moon.dome.x + 3 * c.id, z: moon.dome.z });
    const [first] = tuning.stages;
    expect(b.run(first.hold - 10)).toEqual([]);
    expect(b.sounds.hums(b.world, moon, tuning, 0)).toEqual([]);
    expect(b.run(20)).toEqual(['domeAlarm']);
    b.world.cars[0].x = moon.dome.x + moon.dome.sizes[0] + 1;
    expect(b.sounds.hums(b.world, moon, tuning, 0).map((h) => h.sound)).toEqual(['domeBurn']);
    expect(b.sounds.hums(b.world, moon, tuning, 1)).toEqual([]);
  });

  it('without rounds there is nothing of all this', () => {
    const world = createWorld(flat, tuning, 1, [0, 0], 2);
    const sounds = new MatchSounds();
    for (let i = 0; i < 60; i++) {
      stepWorld(world, world.cars.map(() => neutralInput()), flat, tuning);
      expect(sounds.tick(world, flat, tuning, 0, 0)).toEqual([]);
    }
    expect(sounds.hums(world, flat, tuning, 0)).toEqual([]);
  });
});
