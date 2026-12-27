import { groundSpeed, type CarState } from '../game/car';
import { has } from '../game/effects';
import type { SimEvent } from '../game/events';
import { lastIn, sprintOf } from '../game/skills';
import { ATTACK, GIANT, MOVE, type Tuning } from '../game/tuning';
import type { World } from '../game/world';
import { voiceOf, type SoundId } from './sounds';

// What a fight sounds like, read from the simulation the same way battleView.ts reads what it looks like, and with the
// same rule: a mine that cannot be seen is not heard either. No sound is made in here: this only says what should be
// heard, and where.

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
}

/** Engines of other cars that are heard at once. The nearest win. */
const ENGINES = 4;
/** All shots of a cone are one bang: the sound of a single shot, louder and deeper. */
const VOLLEY = { volume: 1.7, rate: 0.7 };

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
    /** The car whose cone of shots has been heard on this tick. */
    let volley = -1;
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
          const { shot } = voiceOf(idOf(c.model));
          if (c.slots[ATTACK].strong === GIANT) say('hurl', c, e.car === me);
          else if (e.together === 1) say(shot, c, e.car === me);
          else if (volley !== e.car) say(shot, c, e.car === me, VOLLEY.volume, VOLLEY.rate);
          volley = e.car;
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
        case 'mineThrown':
          say('toss', cars[e.car], e.car === me, 1, (world.mines.find((m) => m.id === e.mine)?.size ?? 1) > 1 ? 0.75 : 1);
          break;
        case 'mineSet':
          if (!far(e.owner, e)) say('mineSet', e, e.owner === me);
          break;
        case 'mineBurst':
          say(e.caught ? 'mineCatch' : 'mineBreak', e, false, 1, e.size > 1 ? 0.85 : 1); // a big one sounds deeper
          break;
        case 'skill': {
          const c = cars[e.car];
          const template = lastIn(c, e.slot, tuning)?.template;
          if (template === 'sprint' && e.on) say(c.slots[MOVE].strong >= 0 ? 'geyser' : 'flush', c, e.car === me);
          if (template === 'ward') say(e.on ? 'lidShut' : 'lidOpen', c, e.car === me);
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
      if (this.held[c.id] && !held && c.alive) say('mineRelease', c, c.id === me);
      this.held[c.id] = held;
    }
    return cues;
  }

  /** What hums on right now: the engines, and the water that pushes a car along. */
  hums(world: World, tuning: Tuning, me: number): Hum[] {
    const { cars } = world;
    const ear = cars[me];
    const gap = (c: CarState) => Math.hypot(c.x - ear.x, c.z - ear.z);
    const others = cars
      .filter((c) => c.id !== me && c.alive && voiceOf(tuning.cars[c.model].id).engine)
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
        key: `engine${c.id}`, sound, x: c.x, y: c.y, z: c.z, own, volume: 0.55 + 0.45 * Math.min(1, pace), rate: 0.8 + 0.7 * pace,
      });
    }
    for (const c of cars) {
      if (c.alive && sprintOf(c, tuning)) hums.push({ key: `water${c.id}`, sound: 'water', x: c.x, y: c.y, z: c.z, own: c.id === me, volume: 1, rate: 1 });
    }
    return hums;
  }
}
