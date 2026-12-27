import { groundSpeed, type CarState } from '../game/car';
import { has } from '../game/effects';
import type { SimEvent } from '../game/events';
import { ATTACK, type Tuning } from '../game/tuning';
import type { World } from '../game/world';
import { voiceOf, type SoundId } from './sounds';

// What a fight sounds like, read from the simulation the same way battleView.ts reads what it looks like, and with the
// same rule: nothing gives a hidden car away. No sound is made in here: this only says what should be heard, and where.

/** One sound, once. */
export interface Cue {
  sound: SoundId;
  x: number;
  y: number;
  z: number;
  /** On top of how loud the sound is by itself. */
  volume: number;
  rate: number;
  /** It happens to the player's own car: heard in full, and in the middle. */
  own: boolean;
}

/** A sound that goes on. It stops when it is no longer asked for. */
export interface Hum extends Cue {
  /** The same from one frame to the next for the same thing. */
  key: string;
  /** Heard as from under water. */
  muffled: boolean;
}

/** Engines of other cars that are heard at once. The nearest win. */
const ENGINES = 4;

export class BattleSounds {
  /** Was each car held by a plunger a tick ago? */
  private held: boolean[] = [];
  /** The mines that have said they are armed. */
  private readonly armed = new Set<number>();
  /** A shot that has run into a car and waits to hear whether it hurt. */
  private struck: Extract<SimEvent, { type: 'hit' }> | null = null;

  /** What is to be heard of one tick. `me` is the car of the player at this screen: distances are measured from it. */
  tick(world: World, events: SimEvent[], tuning: Tuning, me: number): Cue[] {
    const { cars } = world;
    const ear = cars[me];
    const cues: Cue[] = [];
    const idOf = (model: number) => tuning.cars[model].id;
    /** What happens to a hidden car must not give its place away. */
    const secret = (id: number) => id !== me && has(cars[id], 'stealth');
    const say = (sound: SoundId | undefined, at: { x: number; y: number; z: number }, own = false, volume = 1, rate = 1) => {
      if (sound) cues.push({ sound, x: at.x, y: at.y, z: at.z, volume, rate, own });
    };
    /** Mines are only seen from near by, and only heard from there too. */
    const far = (owner: number, at: { x: number; z: number }) => owner !== me && Math.hypot(at.x - ear.x, at.z - ear.z) > tuning.rules.mineSight;
    this.struck = null;

    for (const e of events) {
      switch (e.type) {
        case 'shot': {
          const c = cars[e.car];
          const giant = world.projectiles.find((p) => p.id === e.shot)?.thing ?? (c.slots[ATTACK].strong ? c.model : -1);
          say(giant >= 0 ? 'hurl' : voiceOf(idOf(c.model)).shot, c, e.car === me);
          break;
        }
        case 'hit':
          this.struck = e;
          break;
        case 'hurt':
          if (e.how === 'shot' && this.struck?.car === e.car) say(voiceOf(idOf(this.struck.model)).hit, e, e.car === me);
          break;
        case 'blocked':
          say('deflect', e, e.car === me);
          break;
        case 'mirrored':
          say('mirror', e, e.car === me);
          break;
        case 'spark':
          say(voiceOf(idOf(e.model)).hitWall, e);
          break;
        case 'smash':
          say(voiceOf(idOf(e.thing)).smash, e, e.car === me);
          break;
        case 'mineSet':
          if (!far(e.owner, e)) say('mineSet', e, e.owner === me);
          break;
        case 'mineBurst':
          say(e.caught ? 'mineCatch' : 'mineBreak', e, false, 1, e.size > 1 ? 0.85 : 1); // a big one sounds deeper
          break;
        case 'skill': {
          // `boosted` and not `kit`: a car without skills may have borrowed this one.
          const { template } = tuning.cars[cars[e.car].model].boosted[e.slot];
          const own = e.car === me;
          if (template === 'stealth') say(e.on ? 'flush' : 'geyser', cars[e.car], own); // where a car goes down and comes up is for everybody
          if (template === 'ward' && !secret(e.car)) say(e.on ? 'lidShut' : 'lidOpen', cars[e.car], own);
          break;
        }
        case 'knockout':
          say(voiceOf(idOf(cars[e.car].model)).wreck, e, e.car === me);
          break;
      }
    }

    for (const m of world.mines) {
      if (m.arm > 0 || this.armed.has(m.id)) continue;
      this.armed.add(m.id);
      if (!far(m.owner, m)) say('mineArmed', m, m.owner === me);
    }
    if (this.armed.size > world.mines.length + 8) {
      const there = new Set(world.mines.map((m) => m.id));
      for (const id of this.armed) if (!there.has(id)) this.armed.delete(id);
    }
    for (const c of cars) {
      const held = c.alive && has(c, 'root');
      // No need to ask whether it hides: being caught gave it away, and it cannot hide while it is held.
      if (this.held[c.id] && !held && c.alive) say('mineRelease', c, c.id === me);
      this.held[c.id] = held;
    }
    return cues;
  }

  /** What hums on right now: the engines, and the drain the player's own hidden car swims in. */
  hums(world: World, tuning: Tuning, me: number): Hum[] {
    const { cars } = world;
    const ear = cars[me];
    const gap = (c: CarState) => Math.hypot(c.x - ear.x, c.z - ear.z);
    const others = cars
      .filter((c) => c.id !== me && c.alive && !has(c, 'stealth') && voiceOf(tuning.cars[c.model].id).engine)
      .sort((a, b) => gap(a) - gap(b))
      .slice(0, ENGINES);
    const hums: Hum[] = [];
    for (const c of ear.alive ? [ear, ...others] : others) {
      const spec = tuning.cars[c.model];
      const sound = voiceOf(spec.id).engine;
      if (!sound) continue;
      const pace = Math.min(1.4, groundSpeed(c) / spec.topSpeed);
      const own = c.id === me;
      hums.push({
        key: `engine${c.id}`, sound, x: c.x, y: c.y, z: c.z, own, muffled: own && has(c, 'stealth'),
        volume: 0.55 + 0.45 * Math.min(1, pace), rate: 0.8 + 0.7 * pace,
      });
    }
    if (ear.alive && has(ear, 'stealth')) hums.push({ key: 'drain', sound: 'drain', x: ear.x, y: ear.y, z: ear.z, own: true, muffled: false, volume: 1, rate: 1 });
    return hums;
  }
}
