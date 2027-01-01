import type { Arena } from '../game/arena';
import { neutralInput, type CarInput, type CarState } from '../game/car';
import { standing, wholeCrystals } from '../game/crystals';
import { has } from '../game/effects';
import type { SimEvent } from '../game/events';
import { stepItems } from '../game/items';
import { runningIn, shieldOf } from '../game/kit';
import { clamp, wrapAngle } from '../game/math';
import { stepMines } from '../game/mines';
import { isTrail, stepPools } from '../game/pools';
import { stepProjectiles } from '../game/projectiles';
import { ATTACK, MOVE, SLOTS, type Tuning } from '../game/tuning';
import { advance, type World } from '../game/world';
import { Desk } from './desk';
import { Glide } from './glide';
import { Lead } from './lead';
import { inputMail, snapshot, type Snapshot } from './messages';
import type { NetRules } from './rules';
import { Pipe, read } from './wire';

/** Ticks ahead of the server until the first measurement. */
const START = 6;
/** More ticks behind than this are skipped. Fewer are made up for by running a little faster: by this much for each. */
const JUMP = 15;
const HURRY = 0.03;
/** What happened longer ago than this many ticks is not shown any more. A page in the background hears of it, but draws nothing. */
const OLD = 120;
/** How much the guns of the others turn towards where they aim, each tick. */
const TURN = 0.35;
/** Ticks after a leap in which its car may still be drawn far from where it is. */
const LEAP_SHOWN = 15;

/** What happens where something lies, even when a car has a part in it. */
const PLACED: ReadonlySet<SimEvent['type']> = new Set<SimEvent['type']>(['taken', 'laid', 'boom', 'snared', 'beam', 'called', 'shattered']);

const copyCar = (c: CarState): CarState => ({ ...c, effects: c.effects.map((e) => ({ ...e })), slots: c.slots.map((s) => ({ ...s })) });
const copies = <T>(list: T[]): T[] => list.map((o) => ({ ...o }));

/** The buttons that somebody else is holding down for something that lasts as long as they do. */
const holding = (c: CarState): Partial<CarInput> =>
  ({ ...Object.fromEntries(SLOTS.map((name, i) => [name, c.slots[i].active > 0 && c.slots[i].down])), use: has(c, 'lock') });

/** What is new takes the place of the old: whoever has too many traps loses the oldest, so their order counts. */
function renew<T extends { id: number }>(old: T[], now: T[], gone: Set<number>): T[] {
  const news = new Map(now.map((o) => [o.id, o]));
  const known = new Set(old.map((o) => o.id));
  return [...old.filter((o) => !gone.has(o.id)).map((o) => news.get(o.id) ?? o), ...now.filter((o) => !known.has(o.id))];
}

/**
 * The match on the computer of a player. The server is always a little behind and far away, so this works out by itself how
 * things stand right now: from the last snapshot on, with what its own driver has done since, and as if everybody else went
 * on with what they were doing. With the next snapshot it starts again from there.
 */
export class Guest {
  /** How things stand now, as far as this computer can tell, and the cars one tick earlier. Not there before the first snapshot. */
  world!: World;
  before: CarState[] = [];
  /** The car of this player. */
  me = -1;
  /** How far from there each car is to be drawn. */
  offsets: Glide[] = [];

  /** How things stood when the server last said so. */
  private sure: World | null = null;
  private last: Snapshot | null = null;
  /** The next tick to work out. */
  private next = 0;
  /** What this player did, by tick, and when that was sent. */
  private readonly inputs = new Map<number, CarInput>();
  private readonly sent = new Map<number, number>();
  private lead = new Lead();
  private desk = new Desk();
  private stale = false;
  private events: { e: SimEvent; tick: number }[] = [];
  /** The last tick on which each car was in the middle of a leap, as far as the server has said. */
  private leapt: number[] = [];
  /**
   * The rules for working ahead: nobody picks anything up, and whoever falls goes on falling. Traps from the sky go off, like any other.
   * But whether somebody else has run into a bomb is for the server to say: one in twenty times they turn away at the last moment, and
   * a bang like that nobody can take back.
   */
  private rules: Tuning;

  /** `send` takes the bytes to the server. */
  constructor(
    private readonly arena: Arena, private readonly tuning: Tuning, private readonly net: NetRules, private readonly send: (bytes: Uint8Array) => void,
  ) {
    this.rules = { ...tuning, sure: false, drops: { ...tuning.drops, reach: -Infinity }, handling: { ...tuning.handling, fallDepth: Infinity } };
  }

  get ready(): boolean {
    return this.sure !== null;
  }

  /** Ticks this computer is ahead of the last word from the server. */
  get ahead(): number {
    return this.sure ? this.next - this.sure.tick : 0;
  }

  /** Has it been too long since the server said anything? Then everything stands still. */
  get lost(): boolean {
    return this.ahead > this.net.aheadLimit;
  }

  /** How fast the clock of this match should run, 1 being real time. `alpha`: the share of the current tick that is over. */
  pace(now: number, alpha: number): number {
    const wanted = this.lead.wanted(now);
    return wanted === null ? 1 : clamp(1 + HURRY * (wanted + 1 - alpha - this.next), 0.5, 1.5);
  }

  // --- the server says something ---

  receive(bytes: Uint8Array): void {
    const s = read(bytes, (p, empty: Snapshot) => snapshot(p, empty, this.last));
    if (s.fresh || !this.sure) this.begin(s);
    const sure = this.sure!;
    const sent = this.sent.get(s.newest);
    if (sent !== undefined && s.newest !== this.last?.newest) this.lead.heard(s.tick - s.since, sent);
    for (const tick of this.sent.keys()) if (tick < s.newest) this.sent.delete(tick);
    for (const tick of this.inputs.keys()) if (tick < s.tick) this.inputs.delete(tick);

    sure.crystals = wholeCrystals(this.arena);
    for (const { id, hp } of s.crystals) sure.crystals[id].hp = hp;
    const ends = this.flyUntil(sure, s.tick);
    const gone = new Set(s.gone);
    const goneItems = new Set(s.goneItems);
    sure.projectiles = renew(sure.projectiles, s.shots, gone);
    sure.mines = renew(sure.mines, s.mines, gone);
    sure.pools = renew(sure.pools, s.pools, gone);
    sure.items = renew(sure.items, s.items, goneItems);
    sure.cars = s.cars.map(copyCar);
    sure.pairs = copies(s.pairs);
    sure.match = s.match;
    for (const c of sure.cars) if (runningIn(c, MOVE, this.tuning)?.template === 'leap') this.leapt[c.id] = s.tick;
    for (const p of sure.pools) {
      const { x, y, z } = sure.cars[p.owner];
      if (p.grow > 0) Object.assign(p, { x2: x, y2: y, z2: z });
    }
    // Whether the others fire the rest of a salvo is not for this computer to say. What comes out of their front goes on.
    for (const c of sure.cars) if (c.id !== this.me && runningIn(c, ATTACK, this.tuning)?.template === 'gun') c.slots[ATTACK].active = 0;

    const events = this.world ? s.events.map((e) => this.moved(e, s)) : s.events;
    this.tell(events, s.tick);
    // Where a trap has opened the server always says: a shot of a trap flies on here when a car or a shield has ended it there.
    this.tell(ends.filter((e) => e.type !== 'laid' && 'shot' in e && gone.has(e.shot)), s.tick);
    this.desk.forget(s.tick);
    this.last = s;
    this.stale = true;
  }

  private begin(s: Snapshot): void {
    this.me = s.me;
    this.rules = { ...this.rules, self: s.me, hazards: this.tuning.hazards.map((h) => (h.blast ? { ...h, only: s.me } : h)) };
    this.sure = {
      tick: s.tick, rngState: 0, cars: [], bots: s.cars.map(() => null), botMode: 'still',
      projectiles: [], mines: [], pools: [], pairs: [], crystals: [], items: [], dropTime: 0, bag: [], hazardTime: 0, hazardBag: [],
      powerTime: 0, powerBag: [], supplyTime: 0, supplyBag: [], goldTime: 0, goldBag: [], nextItem: 0, domeRadius: this.arena.dome.sizes[0], match: null,
    };
    this.last = null;
    this.next = s.tick + START;
    this.inputs.clear();
    this.sent.clear();
    this.lead = new Lead();
    this.desk = new Desk(s.me);
    this.events = [];
    this.leapt = [];
    this.offsets = s.cars.map(() => new Glide());
  }

  /**
   * Shots, traps and items go on by themselves. What gets in their way, the server says. But where a shot ends without that
   * it does not say: this returns it.
   */
  private flyUntil(sure: World, tick: number): SimEvent[] {
    const ends: SimEvent[] = [];
    const arena = standing(this.arena, sure.crystals);
    const alone: World = { ...sure, cars: [], pools: sure.pools.filter((p) => !isTrail(p)) };
    const shots: World = { ...sure, cars: [], mines: [] };
    for (; alone.tick < tick; alone.tick++) {
      stepItems(alone, arena, this.tuning, []);
      stepMines(alone, arena, this.tuning, []);
      stepPools(alone, arena, this.tuning, []);
      stepProjectiles(shots, arena, this.tuning, ends);
    }
    const trails = sure.pools.filter(isTrail);
    for (const p of trails) {
      p.age += tick - sure.tick;
      p.grow = Math.max(0, p.grow - (tick - sure.tick));
    }
    Object.assign(sure, {
      tick, projectiles: shots.projectiles, mines: alone.mines, items: alone.items,
      pools: [...trails, ...alone.pools], // which of the trails are gone, the server says
    });
    return ends;
  }

  /** The server says where a car was hit. By now it is drawn somewhere else: what happens to it is shown there. */
  private moved(e: SimEvent, s: Snapshot): SimEvent {
    // These are about a place, and not about a car.
    if (!('x' in e) || PLACED.has(e.type) || (e.type === 'blast' && e.slot !== 'defense')) return e;
    const i = e.type === 'bump' ? (e.b === this.me ? e.b : e.a) : 'car' in e ? e.car : -1;
    const car = this.world.cars[i];
    const was = s.cars[i];
    if (!car || !was || car.teleports !== was.teleports) return e;
    const off = this.offsets[i];
    return { ...e, x: e.x + car.x + off.x - was.x, y: e.y + car.y + off.y - was.y, z: e.z + car.z + off.z - was.z };
  }

  private tell(events: SimEvent[], tick: number, may?: (e: SimEvent) => boolean, newest = false): void {
    for (const e of this.desk.news(events, tick, may, newest)) this.events.push({ e, tick });
  }

  // --- one tick ---

  /** The player does this now, at `now` in seconds. Returns what there is to see and to hear. */
  tick(input: CarInput, now: number): SimEvent[] {
    const { sure } = this;
    if (!sure) return [];
    this.keepUp(sure, now);
    if (this.lost) {
      this.before = this.world.cars;
      return this.shown(sure);
    }
    const p = new Pipe();
    this.inputs.set(this.next, inputMail(p, { tick: this.next, input }).input); // as the server is going to read it
    this.send(p.bytes());
    this.sent.set(this.next, now);

    if (this.stale || !this.world) this.replay(sure);
    const aims = this.world.cars.map(({ aimYaw, aimPitch }) => ({ aimYaw, aimPitch }));
    this.before = this.world.cars.map(copyCar);
    this.guess(true);
    this.next++;
    // The aim of the others comes in steps. Nothing depends on it here, so their guns may take their time.
    this.world.cars.forEach((c, i) => {
      if (i === this.me || !c.alive) return;
      c.aimYaw = wrapAngle(aims[i].aimYaw + wrapAngle(c.aimYaw - aims[i].aimYaw) * TURN);
      c.aimPitch = aims[i].aimPitch + (c.aimPitch - aims[i].aimPitch) * TURN;
    });
    return this.shown(sure);
  }

  /** Too far behind: skip what is missing. The server has been going on with the last input in the meantime. */
  private keepUp(sure: World, now: number): void {
    const wanted = this.lead.wanted(now);
    let to = this.next;
    if (wanted !== null && wanted - this.next > JUMP) to = Math.round(wanted);
    if (to <= sure.tick) to = sure.tick + START;
    const last = this.inputs.get(this.next - 1);
    for (let t = Math.max(this.next, sure.tick); last && t < to; t++) this.inputs.set(t, { ...last, unstick: false });
    this.next = to;
  }

  private shown(sure: World): SimEvent[] {
    const events = this.events.filter(({ tick }) => tick > sure.tick - OLD).map(({ e }) => e);
    this.events = [];
    return events;
  }

  /** Start again from what the server said, and work out how things stand at the beginning of the next tick. */
  private replay(sure: World): void {
    const old: World | undefined = this.world;
    this.stale = false;
    this.desk.again(sure.tick);
    this.world = {
      ...sure, cars: sure.cars.map(copyCar), projectiles: copies(sure.projectiles), mines: copies(sure.mines), pools: copies(sure.pools),
      items: copies(sure.items), pairs: copies(sure.pairs), crystals: copies(sure.crystals),
    };
    while (this.world.tick < this.next) this.guess(false);
    this.world.cars.forEach((c, i) => {
      const was = old?.cars[i];
      if (!was) return;
      this.shift(this.offsets[i], was, c, i === this.me);
      if (i !== this.me && c.alive) Object.assign(c, { aimYaw: was.aimYaw, aimPitch: was.aimPitch }); // see `tick`
    });
  }

  /**
   * A car turns out to be somewhere else than where it was drawn. Unless that is far away, it goes there smoothly. A leap
   * begins all of a sudden, and the others hear of it when it has already come some way: there it goes the whole way, so that
   * they get to see it.
   */
  private shift(off: Glide, was: CarState, now: CarState, own: boolean): void {
    off.x += was.x - now.x;
    off.y += was.y - now.y;
    off.z += was.z - now.z;
    off.yaw = wrapAngle(off.yaw + was.yaw - now.yaw);
    const wreck = own && was.alive && !now.alive; // the camera stays with it
    const leap = this.sure!.tick - this.leapt[now.id] <= LEAP_SHOWN;
    if (was.teleports !== now.teleports || (Math.hypot(off.x, off.y, off.z) > this.net.snapDistance && !wreck && !leap)) off.reset();
  }

  /**
   * One tick by the same rules as the server's. But who loses health, is out, comes back or picks something up is for the
   * server to say: nobody can take back a knockout.
   */
  private guess(newest: boolean): void {
    const { world, me } = this;
    const { tick, cars } = world;
    const silent = this.sure && tick - this.sure.tick >= this.net.newsHold;
    const used = cars.map((c, i) => {
      if (i === me) return this.inputs.get(tick) ?? neutralInput(c.aimYaw, c.aimPitch);
      const { held } = this.last!;
      return { ...(silent ? neutralInput(held[i].aimYaw, held[i].aimPitch) : held[i]), ...holding(c) };
    });
    const health = cars.map(({ hp, armor }) => ({ hp, armor }));
    // Nor can anybody take back a shield that has broken.
    const shells = cars.flatMap((c) => (shieldOf(c, this.rules)?.absorb ? c.effects.filter((e) => e.kind === 'shield') : []));
    const strength = shells.map((e) => e.amount);
    for (const e of shells) e.amount = Infinity;
    for (const c of cars) {
      if (c.alive) c.hp = Infinity;
      else c.respawnTime = Math.max(2, c.respawnTime);
    }
    const events = advance(world, used, this.arena, this.rules);
    cars.forEach((c, i) => void Object.assign(c, health[i]));
    shells.forEach((e, i) => { e.amount = strength[i]; });
    this.tell(events, tick, (e) => this.mayTell(e, newest), newest);
  }

  private mayTell(e: SimEvent, newest: boolean): boolean {
    switch (e.type) {
      case 'hurt':
      case 'absorbed':
      case 'stab': // who is over the knives is as good a question as who gets hurt by them
      case 'taken':
      case 'knockout':
      case 'respawn': return false;
      case 'wall':
      case 'land': return newest; // they have no name to know them by when a tick is worked out again
      case 'beam': // where the others aim exactly only the server knows
      case 'caught':
      case 'held':
      case 'snared': return e.car === this.me;
      case 'bump': return e.a === this.me || e.b === this.me;
      case 'shattered': return e.by === this.me;
      case 'slam':
      case 'tossed': return e.car === this.me || e.by === this.me;
      default: return true;
    }
  }

  // --- drawing ---

  /** Call once per frame: whatever is drawn in the wrong place gets closer to the right one. */
  settle(dt: number): void {
    for (const off of this.offsets) off.settle(dt, this.net.easeTime);
  }
}
