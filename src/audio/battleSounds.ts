import { groundSpeed, type CarState } from '../game/car';
import { STEADY } from '../game/damage';
import { culprit, has, strongest } from '../game/effects';
import type { SimEvent } from '../game/events';
import { hazardOf } from '../game/items';
import { lastIn, pressureOf, runningIn, shieldOf } from '../game/kit';
import { DT, clamp, lerp } from '../game/math';
import { inPool, isTrail, isWhirl, sizeOf, sourceOf, type Pool } from '../game/pools';
import { PLATE, isSeed } from '../game/projectiles';
import {
  ARMOR, ATTACK, DEFENSE, FAN, GIANT, MOVE, OVERLOAD, RAPID, REPAIR, ROCKET, SLOTS, STRIKE, SWAP, THUNDER, gearOf, isGold, isWeapon, powerOf, strikesAll,
  type Skill, type SlotName, type Tuning,
} from '../game/tuning';
import type { World } from '../game/world';
import { HURRY, ticksLeft } from '../render/fuse';
import { SINKS, fell } from '../render/sinking';
import { GEAR_SOUNDS, kitSound, tieSound, type SkillSound, type TrapSound } from './skillSounds';
import { voiceOf, type SoundId } from './sounds';

// What a fight sounds like, read from the simulation the same way battleView.ts reads what it looks like, and with the
// same rule: a mine that cannot be seen is not heard either. No sound is made in here: this only says what should be
// heard, and where.

interface Place {
  x: number;
  y: number;
  z: number;
}

/** One sound, once. */
export interface Cue extends Place {
  sound: SoundId;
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

/** A sound that goes on, and how loud and how high it is by now. */
interface Tone {
  sound: SoundId;
  volume?: number;
  rate?: number;
}

/** How many other cars are heard at once of everything that hums: engines, jets, fires. The nearest win, and so do the nearest traps. */
const OTHERS = 4;
/** Everything Nộ Cấp 2 fires at once is one bang: the sound of a single shot, louder and deeper. */
const VOLLEY = { volume: 1.5, rate: 0.75 };
/** The same sound for a skill that an item has made stronger. */
const STRONG = { volume: 1.15, rate: 0.85 };
/** What hurts many times a second is heard only once in so many ticks: on the car, and on its shield. */
const KNOCKS = 12;
/** What will go off at the end sings this much higher by then. */
const TENSE = 0.7;
/** Every other tick of a bomb is a tock, this much lower. In its last seconds it gets louder and higher by up to so much. */
const TOCK = 0.84;
const NERVOUS = { volume: 0.6, rate: 0.35 };
/** An item for the whole arena announces itself this much higher, and more quietly, than when somebody takes it. */
const COMING = { volume: 0.6, rate: 1.5 };
/** In its last seconds Hồi Chiêu Liên Tục ticks for the player who has it, so many times a second. */
const ENDING = { from: 3, rate: 2 };
/** All of them at once are lightning. */
const THUNDERCLAP = ['thunderClap', 'thunderRoll', 'thunderFizz'] as const;
/** What each slot has to say while it is at work: the slot, and what its hums are called. */
const SLOT_HUMS = [[ATTACK, 'gun'], [DEFENSE, 'shield'], [MOVE, 'rush']] as const;

/** What somebody who picks something up hears of it. */
const TAKES: Partial<Record<number, SoundId>> = { [REPAIR]: 'heal', [ARMOR]: 'armorOn', [OVERLOAD]: 'overload' };

/** What the skill used last in a slot sounds like. */
function soundIn(c: CarState, slot: number, tuning: Tuning): SkillSound {
  const { cone, defense, move } = kitSound(tuning.cars[c.model].id);
  const { strong } = c.slots[slot];
  if (isWeapon(strong)) return GEAR_SOUNDS[strong] ?? {};
  const pair = slot === DEFENSE ? defense : slot === MOVE ? move : null;
  if (pair) return pair[strong >= 0 ? 1 : 0];
  return (lastIn(c, slot, tuning)?.template === 'cone' && cone) || {};
}

/** Is it the sound that the same skill has without an item? Then the item has to be heard some other way. */
function deeper(c: CarState, slot: number, what: 'on' | 'hum', tuning: Tuning): { volume: number; rate: number } {
  const { defense, move } = kitSound(tuning.cars[c.model].id);
  const pair = slot === DEFENSE ? defense : slot === MOVE ? move : null;
  return pair && c.slots[slot].strong >= 0 && pair[0][what] === pair[1][what] ? STRONG : { volume: 1, rate: 1 };
}

/** Every slot has one thing to say for as long as it is at work, or nothing. */
function toneOf(c: CarState, slot: number, tuning: Tuning): Tone | null {
  const { rises, hum } = soundIn(c, slot, tuning);
  const pressure = pressureOf(c, slot, tuning);
  if (pressure !== null) return rises ? { sound: rises, volume: 0.5 + 0.6 * pressure, rate: 0.75 + 0.75 * pressure } : null;
  const skill = runningIn(c, slot, tuning);
  if (!skill || !hum) return null;
  const { volume, rate } = deeper(c, slot, 'hum', tuning);
  // The more a shield has stored, the higher it sings.
  const stored = skill.template === 'shield' && skill.gain ? (strongest(c, 'shield')?.amount ?? 0) / skill.most! : 0;
  return { sound: hum, volume, rate: rate * (1 + 0.4 * stored) };
}

const windupOf = (skill: Skill | null): number => (skill && 'windup' in skill ? skill.windup ?? 0 : 0);

export class BattleSounds {
  /** What had each car in its grip a tick ago, and whose trap that was: that of a car, or one from the sky. And what was it driving through? */
  private grip: ({ kind: 'root' | 'freeze'; by: string } | null)[] = [];
  private readonly under: (SoundId | undefined)[] = [];
  /** The mines that have said they are armed. */
  private armed = new Set<number>();
  /** A shot that has run into a car and waits to hear whether it was stopped there. */
  private struck: Extract<SimEvent, { type: 'hit' }> | null = null;
  /** The little shots that carry a trap: they do not sound like what else their car fires. Where one ends, its trap is heard to open. */
  private readonly seeds = new Set<number>();
  /** Which skills were building up pressure a tick ago, by car and slot, and whose cone was on. */
  private readonly rising = new Set<string>();
  /** The tick on which something last knocked on each car, and on its shield. */
  private readonly hurting: number[] = [];
  private readonly knocked: number[] = [];
  /** Cars that have fallen off the arena, and in how many seconds the clouds close over them. */
  private sinking: (Place & { car: number; left: number })[] = [];
  /** The bombs that lie there, and how often each was still going to tick. */
  private readonly fuses = new Map<number, number>();
  /** The items for the whole arena, and the golden ones, that have announced themselves. */
  private readonly signalled = new Set<number>();
  /** How much armour each car had a tick ago, and when that was last heard to take a knock. */
  private armor: number[] = [];
  private readonly rung: number[] = [];
  /** How often the clock of the player's car was still going to tick. */
  private ending = 0;

  /** What is to be heard of one tick. `me` is the car of the player at this screen: distances are measured from it. */
  tick(world: World, events: SimEvent[], tuning: Tuning, me: number): Cue[] {
    const { cars } = world;
    const cues: Cue[] = [];
    const idOf = (model: number) => tuning.cars[model].id;
    const say = (sound: SoundId | undefined, { x, y, z }: Place, own = false, volume = 1, rate = 1) => {
      if (sound) cues.push({ sound, x, y, z, volume, rate, own });
    };
    /** The car whose gun has been heard on this tick: whatever leaves it at once is one bang. */
    let banged = -1;
    /** What has come down from the sky on whom. */
    const strikes: Extract<SimEvent, { type: 'struck' }>[] = [];
    const trapOf = (model: number): TrapSound | undefined => kitSound(idOf(model)).trap;
    /** Whose kind of trap this is. A mirror can have made it the trap of another car than the one it came from. */
    const trapModel = (pool: number, owner: number): number => world.pools.find((p) => p.id === pool)?.model ?? cars[owner].model;
    const land = () => {
      const { struck } = this;
      this.struck = null;
      if (!struck) return;
      const own = struck.car === me;
      if (!this.seeds.has(struck.shot)) say(struck.thing === PLATE ? 'discHit' : voiceOf(idOf(struck.model)).hit, struck, own);
    };
    /** What hurts without a pause is only heard now and then. */
    const due = (last: number[], car: number): boolean => {
      if (world.tick - (last[car] ?? -KNOCKS) < KNOCKS) return false;
      last[car] = world.tick;
      return true;
    };
    /** Something has met what is around a car. A shot always says so. */
    const knocks = (car: number): boolean => {
      const shot = this.struck?.car === car;
      if (!shot) return due(this.knocked, car);
      this.struck = null;
      this.knocked[car] = world.tick;
      return true;
    };
    /** What is around a car says something, also when it is gone by the end of the tick. */
    const shield = (e: Place & { car: number }, volume = 1, rate = 1) =>
      say(soundIn(cars[e.car], DEFENSE, tuning).hit, e, e.car === me, volume, rate);
    const begins = (c: CarState, slot: number) => {
      const { volume, rate } = deeper(c, slot, 'on', tuning);
      say(soundIn(c, slot, tuning).on, c, c.id === me, volume, rate);
    };

    for (const p of world.projectiles) if (isSeed(p)) this.seeds.add(p.id);
    for (const e of events) {
      switch (e.type) {
        case 'shot': {
          const c = cars[e.car];
          const { strong } = c.slots[ATTACK];
          if (strong === GIANT) say('hurl', c, e.car === me);
          else if (isWeapon(strong)) say(GEAR_SOUNDS[strong]?.shot, c, e.car === me);
          else if (banged !== c.id) {
            const { volume, rate } = strong === FAN ? VOLLEY : { volume: 1, rate: 1 };
            say(voiceOf(idOf(c.model)).shot, c, e.car === me, volume, rate);
          }
          banged = c.id;
          break;
        }
        case 'hit':
          land();
          this.struck = e;
          break;
        case 'hurt':
          if (!STEADY.has(e.how) && shieldOf(cars[e.car], tuning)?.cut) { // its shield has taken most of that
            if (knocks(e.car)) shield(e);
          } else if ((e.how === 'shot' || e.how === 'disc') && this.struck?.car === e.car) land();
          else if (e.how === 'laser') say('laserHit', e, e.car === me);
          else if (e.how === 'cone' && due(this.hurting, e.car)) say(kitSound(idOf(cars[e.by].model)).cone?.hit, e, e.car === me);
          else if (e.how === 'grind' && due(this.hurting, e.car)) say(soundIn(cars[e.by], DEFENSE, tuning).hit, e, e.car === me);
          break;
        case 'blocked':
          if (knocks(e.car)) shield(e);
          break;
        case 'absorbed': {
          const breaks = e.left === 0;
          if (knocks(e.car) || breaks) shield(e, breaks ? 1.4 : 1, breaks ? 0.75 : 1);
          break;
        }
        case 'stopped':
        case 'glanced':
          shield(e);
          break;
        case 'mirrored':
          say(soundIn(cars[e.car], DEFENSE, tuning).mirrors, e, e.car === me);
          break;
        case 'spark':
          if (!this.seeds.has(e.shot)) say(e.thing === PLATE ? 'discWall' : voiceOf(idOf(e.model)).hitWall, e);
          break;
        case 'bounced':
          say('discPing', e);
          break;
        case 'shattered':
          for (const sound of ['crystalBreak', 'crystalDust'] as const) say(sound, e, e.by === me);
          break;
        case 'beam':
          say('laser', cars[e.car], e.car === me);
          break;
        case 'called': // and what comes is heard where it will come down
          say('beacon', cars[e.car], e.car === me);
          say('orbitFall', e);
          break;
        case 'smash':
          for (const sound of voiceOf(idOf(e.thing)).smash ?? []) say(sound, e, e.car === me);
          break;
        case 'mineThrown': // a big one is thrown with a deeper sound
          say('toss', cars[e.car], e.car === me, 1, (world.mines.find((m) => m.id === e.mine)?.size ?? 1) > 1 ? 0.75 : 1);
          break;
        case 'mineSet':
          if (!this.unseen(e.owner, e, world, tuning, me)) say('mineSet', e, e.owner === me);
          break;
        case 'mineBurst':
          say(e.caught ? 'mineCatch' : 'mineBreak', e, false, 1, e.size > 1 ? 0.85 : 1);
          break;
        case 'sown':
          this.seeds.add(e.shot);
          say('toss', cars[e.car], e.car === me);
          break;
        // Everybody sees a trap that lies on the ground, so everybody hears it open: there, not at the car that threw it.
        case 'laid':
          say(trapOf(e.model)?.opens, e, false, e.strong ? STRONG.volume : 1, e.strong ? STRONG.rate : 1);
          break;
        case 'caught':
          say(trapOf(trapModel(e.pool, e.by))?.caught, e, e.car === me);
          break;
        case 'stab':
          say(trapOf(trapModel(e.pool, e.owner))?.stab, e);
          break;
        case 'blast':
          say(this.blastOf(idOf(e.model), e.slot, !runningIn(cars[e.car], SLOTS.indexOf(e.slot), tuning)), e, e.car === me);
          break;
        // What is around a car throws another one out, or takes hold of its wheels.
        case 'tossed':
          say('fling', e, e.car === me || e.by === me);
          break;
        case 'held':
          say(soundIn(cars[e.by], DEFENSE, tuning).holds, e, e.car === me);
          break;
        case 'skill': {
          const c = cars[e.car];
          if (!e.on) say(soundIn(c, e.slot, tuning).off, c, e.car === me);
          else if (windupOf(lastIn(c, e.slot, tuning)) === 0) begins(c, e.slot); // or its pressure has to rise first
          break;
        }
        case 'land': { // with that a leap is over
          const c = cars[e.car];
          const leapt = c.slots[MOVE].active > 0 || events.some((o) => o.type === 'skill' && o.car === e.car && o.slot === MOVE && !o.on);
          if (leapt) say(soundIn(c, MOVE, tuning).lands, c, e.car === me);
          break;
        }
        case 'slam':
          say('fling', e, e.car === me || e.by === me);
          break;
        case 'landed':
          if (hazardOf(e.kind, tuning)) say('trapLands', e);
          break;
        case 'taken':
          if (strikesAll(e.kind)) say('signal', e, true); // whoever it is: it goes for everybody
          else if (e.kind === RAPID) for (const sound of ['rapidUp', 'bell'] as const) say(sound, e, e.car === me);
          else say(TAKES[e.kind] ?? (isWeapon(e.kind) ? 'weaponUp' : isGold(e.kind) ? 'goldUp' : undefined), e, e.car === me);
          break;
        case 'revived':
          say('revive', e, e.car === me);
          break;
        case 'swapped':
          say('swap', e, e.car === me || e.by === me);
          break;
        case 'struck':
          strikes.push(e);
          break;
        case 'boom':
          say(e.kind === ROCKET ? 'rocketBlast' : e.kind === STRIKE ? 'orbitBlast' : 'bombBlast', e, e.car === me);
          break;
        case 'snared': { // a car that is safe from it tears it to pieces
          const { caught, frees } = tieSound(hazardOf(e.kind, tuning)!.id);
          say(e.held ? caught : frees, e, e.car === me);
          break;
        }
        case 'knockout':
          if (fell(e.car, events)) this.sinking.push({ car: e.car, x: e.x, y: e.y, z: e.z, left: SINKS });
          else say(voiceOf(idOf(cars[e.car].model)).wreck, e, e.car === me);
          break;
      }
    }

    // It strikes everybody on the same tick, and that is one bang: the nearest, or that on the car of the player.
    const gap = ({ car, x, z }: { car: number; x: number; z: number }) => (car === me ? -1 : Math.hypot(x - cars[me].x, z - cars[me].z));
    const [nearest] = strikes.sort((a, b) => gap(a) - gap(b));
    if (nearest?.kind === THUNDER) for (const sound of THUNDERCLAP) say(sound, nearest, nearest.car === me);
    else if (nearest) {
      const { caught, frees } = tieSound(powerOf(nearest.kind, tuning)!.id);
      say('ironFalls', nearest, nearest.car === me);
      say(nearest.safe ? frees : caught, nearest, nearest.car === me);
    }
    land(); // in a match on a server, the health it costs is only known a little later
    this.sinking = this.sinking.filter((at) => {
      at.left -= DT;
      if (at.left <= 0) say('plunge', at, at.car === me);
      return at.left > 0;
    });
    for (const id of this.seeds) if (!world.projectiles.some((p) => p.id === id)) this.seeds.delete(id);
    for (const m of world.mines) {
      if (m.arm > 0 || this.armed.has(m.id)) continue;
      this.armed.add(m.id);
      if (!this.unseen(m.owner, m, world, tuning, me)) say('mineArmed', m, m.owner === me);
    }
    for (const id of this.armed) if (!world.mines.some((m) => m.id === id)) this.armed.delete(id);
    for (const item of world.items) {
      if (item.fall > 0 || !hazardOf(item.kind, tuning)?.blast) continue;
      const left = item.life * DT;
      const ticks = Math.ceil(ticksLeft(left));
      const were = this.fuses.get(item.id) ?? ticks;
      this.fuses.set(item.id, Math.min(were, ticks)); // in a match on a server, its time can jump back a little
      const nerves = clamp(1 - left / HURRY.from, 0, 1);
      if (ticks < were) say('tick', item, false, 1 + NERVOUS.volume * nerves, (ticks % 2 ? TOCK : 1) * (1 + NERVOUS.rate * nerves));
    }
    for (const id of this.fuses.keys()) if (!world.items.some((i) => i.id === id)) this.fuses.delete(id);
    for (const item of world.items) {
      if (!(strikesAll(item.kind) || isGold(item.kind)) || this.signalled.has(item.id)) continue;
      this.signalled.add(item.id);
      if (isGold(item.kind)) say('goldComes', item, true);
      else say('signal', item, true, COMING.volume, COMING.rate);
    }
    for (const id of this.signalled) if (!world.items.some((i) => i.id === id)) this.signalled.delete(id);
    for (const c of cars) {
      const had = this.armor[c.id] ?? 0;
      const swaps = events.some((e) => e.type === 'swapped' && (e.car === c.id || e.by === c.id)); // then it is the armour of another car
      if (!c.alive || swaps || c.armor >= had) continue;
      if (c.armor === 0) say('armorOff', c, c.id === me);
      else if (due(this.rung, c.id)) say('armorTing', c, c.id === me);
    }
    this.armor = cars.map((c) => c.armor);
    const left = (cars[me].alive ? strongest(cars[me], 'rapid')?.time ?? 0 : 0) * DT;
    const beats = Math.ceil(ENDING.rate * left);
    if (beats < this.ending && beats > 0 && left <= ENDING.from) say('hurry', cars[me], true);
    if (beats < this.ending || beats > this.ending + 1) this.ending = beats; // on a server its time may jump back a little: that is no new beat
    for (const c of cars) {
      for (const slot of [ATTACK, MOVE]) {
        const key = `${c.id} ${slot}`;
        const rises = c.alive && pressureOf(c, slot, tuning) !== null;
        if (!rises && this.rising.has(key) && runningIn(c, slot, tuning)) begins(c, slot);
        if (rises) this.rising.add(key);
        else this.rising.delete(key);
      }
      this.watch(c, world, tuning, (sound) => say(sound, c, c.id === me));
    }
    return cues;
  }

  /** What takes hold of a car and lets go of it, and what it drives into. */
  private watch(c: CarState, world: World, tuning: Tuning, say: (sound: SoundId | undefined) => void): void {
    const was = this.grip[c.id];
    const kind = !c.alive ? null : has(c, 'root') ? 'root' : has(c, 'freeze') ? 'freeze' : null;
    if (kind === 'freeze' && was?.kind !== 'freeze') say('freeze');
    if (was && was.kind !== kind && c.alive) say(was.kind === 'freeze' ? 'thaw' : was.by === '' ? undefined : tieSound(was.by).frees ?? 'mineRelease');
    const holder = () => {
      const from = strongest(c, 'root')?.amount ?? 0;
      return (hazardOf(from, tuning) ?? powerOf(from, tuning))?.id ?? tuning.cars[culprit(c, kind!, world.cars)]?.id ?? '';
    };
    this.grip[c.id] = kind ? { kind, by: was?.kind === kind ? was.by : holder() } : null;

    // The tyres say so once, when they get into something.
    let under: SoundId | undefined;
    for (const p of c.alive ? world.pools : []) {
      if (p.owner === c.id || !inPool(p, c, tuning)) continue;
      under = isTrail(p) ? (sourceOf(p, tuning).slip ? 'slip' : undefined) : kitSound(tuning.cars[p.model].id).trap?.enters;
      if (under) break;
    }
    if (under && under !== this.under[c.id]) say(under);
    this.under[c.id] = under;
  }

  /** `over`: the skill it comes from has ended with it. */
  private blastOf(car: string, slot: SlotName, over: boolean): SoundId | undefined {
    const { cone, trap, defense, whirl } = kitSound(car);
    if (slot === 'defense') return (over && defense[1].last) || defense[1].blast;
    return slot === 'trap' ? trap?.blast : cone?.blast ?? whirl?.blast;
  }

  /** Mines are only seen from near by, and only heard from there too. */
  private unseen(owner: number, at: Place, { cars }: World, tuning: Tuning, me: number): boolean {
    return owner !== me && Math.hypot(at.x - cars[me].x, at.z - cars[me].z) > tuning.rules.mineSight;
  }

  /** What hums on right now: engines, guns, shields, what pushes a car along, fire, and what lies on the ground and says so. */
  hums(world: World, tuning: Tuning, me: number): Hum[] {
    const { cars } = world;
    const ear = cars[me];
    const gap = ({ x, z }: { x: number; z: number }) => Math.hypot(x - ear.x, z - ear.z);
    const hums: Hum[] = [];
    const hum = (key: string, { x, y, z }: Place, tone: Tone, own = false) => hums.push({ key, x, y, z, own, volume: 1, rate: 1, ...tone });
    /** The player's own car and the nearest others, of those where there is something to hear. */
    const each = (key: string, what: (c: CarState) => Tone | null) => {
      const heard = cars.flatMap((c) => {
        const tone = c.alive ? what(c) : null;
        return tone ? [{ c, tone }] : [];
      }).sort((a, b) => gap(a.c) - gap(b.c));
      const own = heard.filter(({ c }) => c.id === me);
      for (const { c, tone } of [...own, ...heard.filter(({ c }) => c.id !== me).slice(0, OTHERS)]) hum(`${key}${c.id}`, c, tone, c.id === me);
    };

    each('engine', (c) => {
      const { id, topSpeed } = tuning.cars[c.model];
      const pace = Math.min(1.4, groundSpeed(c) / topSpeed);
      const sound = voiceOf(id).engine;
      return sound ? { sound, volume: 0.55 + 0.45 * Math.min(1, pace), rate: 0.8 + 0.7 * pace } : null;
    });
    for (const [slot, key] of SLOT_HUMS) each(key, (c) => toneOf(c, slot, tuning));
    each('burn', (c) => (has(c, 'burn') ? { sound: 'fire' } : null));
    each('storm', (c) => { // the nearer the lightning, the higher
      const doom = c.effects.find((e) => e.kind === 'doom' && e.amount === THUNDER);
      const t = doom ? clamp(1 - doom.time / Math.max(1, tuning.powerRules.delay), 0, 1) : 0;
      return doom ? { sound: 'storm', volume: 0.6 + 0.9 * t, rate: 0.8 + 0.9 * t } : null;
    });

    // Somebody is about to take a car: both drivers hear how near that is.
    for (const c of cars) {
      const lock = c.alive && c.effects.find((e) => e.kind === 'lock');
      if (!lock || (c.id !== me && lock.by !== me)) continue;
      const t = clamp(1 - lock.time / gearOf(SWAP, tuning)!.time, 0, 1);
      hum('lock', c, { sound: 'charging', volume: 0.7 + 0.6 * t, rate: 0.9 + 0.9 * t }, true);
    }

    // The nearest traps that have something to say. One that goes off at the end gets higher and higher until it does.
    const toneFor = (p: Pool): Tone | null => {
      const kit = kitSound(tuning.cars[p.model].id);
      const { hum: sound, blast } = (isWhirl(p) ? kit.whirl : !isTrail(p) && kit.trap) || {};
      const source = sourceOf(p, tuning);
      const ends = blast && source.template === 'pool' && source.blast ? Math.min(1, p.age / sizeOf(p, tuning).life) : 0;
      return sound ? { sound, volume: 1 + 0.4 * ends, rate: 1 + TENSE * ends * ends } : null;
    };
    const traps = world.pools.flatMap((p) => {
      const tone = toneFor(p);
      return tone ? [{ p, tone }] : [];
    }).sort((a, b) => gap(a.p) - gap(b.p));
    for (const { p, tone } of traps.slice(0, OTHERS)) hum(`trap${p.id}`, p, tone);

    // Of all the trails that burn, the nearest spot.
    let near = Infinity;
    let spot: Place | null = null;
    for (const p of world.pools) {
      if (!isTrail(p) || !sourceOf(p, tuning).burn) continue;
      const [dx, dz] = [p.x2 - p.x, p.z2 - p.z];
      const t = clamp(((ear.x - p.x) * dx + (ear.z - p.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const at = { x: lerp(p.x, p.x2, t), y: lerp(p.y, p.y2, t), z: lerp(p.z, p.z2, t) };
      if (gap(at) >= near) continue;
      near = gap(at);
      spot = at;
    }
    if (spot) hum('ground', spot, { sound: 'fire', volume: 0.8, rate: 0.9 });
    return hums;
  }
}
