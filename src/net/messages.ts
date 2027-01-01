import { aimOf } from '../game/aim';
import { neutralInput, type CarInput, type CarState, type SlotState } from '../game/car';
import type { Effect, EffectKind } from '../game/effects';
import type { RamPair } from '../game/collide';
import type { SimEvent } from '../game/events';
import type { Item } from '../game/items';
import { clamp } from '../game/math';
import type { Mine } from '../game/mines';
import { isTrail, isWhirl, type Pool } from '../game/pools';
import type { MatchState } from '../game/rounds';
import { GAS, PLATE, SEED, STRONG_SEED, isSeed, type Projectile } from '../game/projectiles';
import { ATTACK, MOVE, SLOTS, STRIKE, TRAP } from '../game/tuning';
import type { Pipe } from './wire';

// What goes over the wire (design/systems/network.md). Each function describes one kind of message, for both ends.

/** Steps to a metre, and to a metre a second. */
const FINE = 256;

// --- from a client: what its driver does ---

export interface InputMail {
  /** The tick it is for. */
  tick: number;
  input: CarInput;
}

const input = (p: Pipe, i: CarInput): CarInput => {
  const [drift, unstick, attack, trap, defense, move, use] = p.flags(i.drift, i.unstick, i.attack, i.trap, i.defense, i.move, i.use);
  return {
    throttle: p.unit(i.throttle), steer: p.unit(i.steer), aimYaw: p.angle(i.aimYaw), aimPitch: p.angle(i.aimPitch),
    drift, unstick, attack, trap, defense, move, use,
  };
};

export const inputMail = (p: Pipe, m: InputMail): InputMail => ({ tick: p.u32(m.tick), input: input(p, m.input ?? {}) });

// --- from the server: how things stand ---

export interface Snapshot {
  /** Everything below is as it was at the beginning of this tick. */
  tick: number;
  /** The first one for this client: what it knew before does not count any more. */
  fresh: boolean;
  /** The car it is for. */
  me: number;
  /** The tick the newest input from its driver is for, and how many ticks ago that has come in. */
  newest: number;
  since: number;
  cars: CarState[];
  /** What everybody else is doing: gas, steering and aim. Never which skill buttons they press, except for a skill that lasts as long as its button is held. */
  held: CarInput[];
  /** Only what is new to this client, or no longer flies the way it did. */
  shots: Projectile[];
  mines: Mine[];
  pools: Pool[];
  items: Item[];
  /** The crystals that are not whole, by their place in the arena. Told of only when that changes. */
  crystals: Dent[];
  /** Who has just hurt whom by touching. Until that has worn off it does not happen again, so everybody has to know. */
  pairs: RamPair[];
  /** Ids of shots, mines and pools, and of items, that are no more. */
  gone: number[];
  goneItems: number[];
  /** What happened since the last snapshot, as far as it `travels`. */
  events: SimEvent[];
  match: MatchState | null;
}

/** What is left of a crystal. 0: it is broken. */
export interface Dent {
  id: number;
  hp: number;
}

const sameDents = (a: Dent[], b: Dent[]): boolean => a.length === b.length && a.every(({ id, hp }, i) => id === b[i].id && cents(hp) === cents(b[i].hp));

/** `old` is the snapshot this client got before this one. */
export function snapshot(p: Pipe, s: Snapshot, old: Snapshot | null): Snapshot {
  const tick = p.u32(s.tick);
  const [fresh, cracked] = p.flags(s.fresh, p.writing && !sameDents(s.crystals, (!s.fresh && old?.crystals) || []));
  const me = p.u8(s.me);
  const before = fresh ? [] : old?.cars ?? [];
  const dents = (!fresh && old?.crystals) || [];
  const crystals = cracked ? p.list(s.crystals, ({ id, hp }) => ({ id: p.u8(id), hp: health(p, hp) })) : dents;
  let id = 0;
  const all = p.list(p.writing ? s.cars.map((c, i) => ({ c, held: s.held[i] })) : [], ({ c = {} as CarState, held = {} as CarInput }) => {
    const own = id === me;
    const state = car(p, c, id, own, before[id]);
    id++;
    if (own) return { c: state, held: neutralInput(state.aimYaw, state.aimPitch) }; // its driver knows better
    const doing = input(p, { ...held, attack: false, trap: false, defense: false, move: false, unstick: false, use: false });
    return { c: { ...state, aimYaw: doing.aimYaw, aimPitch: doing.aimPitch }, held: doing };
  });
  return {
    tick, fresh, me, crystals,
    newest: p.u32(s.newest),
    since: p.u8(s.since),
    cars: all.map(({ c }) => c),
    held: all.map(({ held }) => held),
    shots: p.list(s.shots, (o) => shot(p, o)),
    mines: p.list(s.mines, (o) => mine(p, o)),
    pools: p.list(s.pools, (o) => pool(p, o)),
    items: p.list(s.items, (o) => item(p, o)),
    pairs: p.list(s.pairs, (o) => ({ a: p.u8(o.a), b: p.u8(o.b), wait: p.uint(o.wait) })),
    gone: p.list(s.gone, (o) => p.int(o)),
    goneItems: p.list(s.goneItems, (o) => p.uint(o)),
    events: p.list(s.events, (e) => event(p, e)),
    match: match(p, s.match, fresh ? null : old?.match ?? null),
  };
}

/** It changes a few times a minute, so it is told of only then. Whether things fall from the sky is the business of the server. */
function match(p: Pipe, m: MatchState | null, old: MatchState | null): MatchState | null {
  const [news, there] = p.flags(!!m !== !!old || (!!m && JSON.stringify({ ...m, drops: false }) !== JSON.stringify(old)), !!m);
  if (!news) return old;
  if (!there) return null;
  const { round, start, end, scores } = m ?? ({} as MatchState);
  return {
    round: p.uint(round), start: p.u32(start), end: p.u32(end),
    scores: p.list(scores, (s) => ({ points: p.uint(s.points), gained: p.uint(s.gained), wins: p.u8(s.wins), place: p.i8(s.place) })),
    drops: false,
  };
}

/** Every kind has to be in here: the type sees to that. Its place in the list is its number on the wire. */
const EFFECTS = Object.keys({
  root: 1, freeze: 1, launch: 1, spin: 1, steady: 1, slow: 1, speed: 1, invulnerable: 1, mirror: 1, burn: 1, shield: 1, rush: 1, fly: 1, rapid: 1, doom: 1,
  cloak: 1, overload: 1, lock: 1, guarded: 1,
} satisfies Record<EffectKind, 1>) as EffectKind[];

/** What an effect may have besides its kind. The byte that says which kind it is has room for these. */
const [AMOUNT, BY] = [32, 64];

/** For these the amount may be a lot, and not a share or a factor. */
const LARGE: readonly EffectKind[] = ['shield', 'spin'];

function effect(p: Pipe, e: Effect): Effect {
  const what = p.u8(EFFECTS.indexOf(e.kind) + (e.amount !== 0 ? AMOUNT : 0) + (e.by !== undefined ? BY : 0));
  const kind = EFFECTS[what % AMOUNT];
  const plain = { kind, time: p.uint(e.time), amount: what & AMOUNT ? p.fix(e.amount, LARGE.includes(kind) ? 100 : 1000) : 0 };
  return what & BY ? { ...plain, by: p.i8(e.by!) } : plain;
}

/**
 * A slot that nobody uses takes one byte. The driver of the car gets all of it, everybody else only what can be seen from
 * outside: that water comes out of the front, or that pressure is rising, also says that the button is down.
 */
function slot(p: Pipe, s: SlotState, own: boolean): SlotState {
  const [waits, active, press, down, boosted, strong] =
    p.flags(own && s.wait > 0, s.active > 0, own && s.press > 0, s.down && (own || s.active > 0), s.boost > 0, s.strong >= 0);
  return {
    wait: waits ? p.uint(s.wait) : 0,
    active: active ? p.uint(s.active) : 0,
    press: press ? p.uint(s.press) : 0,
    down,
    boost: boosted ? p.uint(s.boost) : 0,
    kind: boosted ? p.u8(s.kind) : -1,
    strong: strong ? p.u8(s.strong) : -1,
  };
}

const QUIET: SlotState = { wait: 0, active: 0, press: 0, down: false, boost: 0, kind: -1, strong: -1 };

/** What does not change on most ticks, besides the health and the armour. Those are told in hundredths, and so is damage: with the numbers of the tuning panel a car may have hundreds. */
const SELDOM = ['model', 'teleports', 'knockouts', 'deaths', 'weapon', 'ammo', 'charm', 'swap'] as const;
const cents = (hp: number): number => Math.round(hp * 100);
const health = (p: Pipe, hp: number): number => p.uint(cents(hp)) / 100;

type Gear = Pick<CarState, 'armor' | 'weapon' | 'ammo' | 'charm' | 'swap'>;
/** One byte for a car that has picked up nothing. */
function gear(p: Pipe, c: Gear): Gear {
  const [armored, armed, charm, swap] = p.flags(c.armor > 0, c.weapon >= 0, c.charm, c.swap);
  return { charm, swap, armor: armored ? health(p, c.armor) : 0, weapon: armed ? p.u8(c.weapon) : -1, ammo: armed ? p.uint(c.ammo) : 0 };
}

/** Its driver works out the next ticks from this, so that car is sent as exactly as possible, together with what only its driver may know. */
function car(p: Pipe, c: CarState, id: number, own: boolean, old: CarState | undefined): CarState {
  const at = own ? (v: number) => p.f32(v) : (v: number) => p.fix(v, FINE);
  const [alive, grounded, drifting, news, sliding, boosting, marked, busy] = p.flags(
    c.alive, c.grounded, c.drifting,
    !old || cents(c.hp) !== cents(old.hp) || cents(c.armor) !== cents(old.armor) || SELDOM.some((key) => c[key] !== old[key]),
    c.slipTime > 0, c.boostTime > 0, c.effects?.length > 0, c.slots?.some((s) => s.active > 0 || s.boost > 0),
  );
  const { hp, model, teleports, knockouts, deaths, armor, weapon, ammo, charm, swap } = news
    ? { hp: health(p, c.hp), model: p.u8(c.model), teleports: p.uint(c.teleports), knockouts: p.uint(c.knockouts), deaths: p.uint(c.deaths), ...gear(p, c) }
    : old!;
  return {
    id, alive, grounded, drifting, hp, model, teleports, knockouts, deaths, armor, weapon, ammo, charm, swap,
    x: at(c.x), y: at(c.y), z: at(c.z),
    vx: at(c.vx), vy: grounded ? 0 : at(c.vy), vz: at(c.vz), // on the ground it goes up and down with the slope
    yaw: own ? p.f32(c.yaw) : p.angle(c.yaw),
    steer: own ? p.f32(c.steer) : p.unit(c.steer),
    grip: own ? p.f32(c.grip) : p.u8(c.grip * 16) / 16,
    aimYaw: own ? p.f32(c.aimYaw) : 0,
    aimPitch: own ? p.f32(c.aimPitch) : 0,
    airTime: grounded ? 0 : p.uint(c.airTime),
    charge: drifting ? p.uint(c.charge) : 0,
    slipTime: sliding ? p.uint(c.slipTime) : 0,
    boostTime: boosting ? p.uint(c.boostTime) : 0,
    effects: marked ? p.list(c.effects, (e) => effect(p, e)) : [],
    slots: own || busy ? p.list(c.slots, (s) => slot(p, s, own)) : Array.from({ length: 4 }, () => ({ ...QUIET })),
    boostWait: own ? p.uint(c.boostWait) : 0,
    respawnTime: own ? p.uint(Math.max(0, c.respawnTime)) : 0,
    unstickTime: own ? p.uint(c.unstickTime) : 0,
    unstickWait: own ? p.uint(c.unstickWait) : 0,
    made: own ? p.uint(c.made) : 0,
    hitBy: -1, hitTime: 0,
  };
}

interface Spot { x: number; y: number; z: number }
interface Way { dx: number; dy: number; dz: number }

const spot = (p: Pipe, o: Spot): Spot => ({ x: p.fix(o.x, FINE), y: p.fix(o.y, FINE), z: p.fix(o.z, FINE) });

/** A direction. Two angles say as much as the three numbers. */
function way(p: Pipe, o: Way): Way {
  const { x, y, z } = aimOf(p.angle(Math.atan2(o.dx, o.dz)), p.angle(Math.asin(clamp(o.dy, -1, 1))));
  return { dx: x, dy: y, dz: z };
}

/** There are more of these than of anything else, so they are kept short. */
function shot(p: Pipe, o: Projectile): Projectile {
  const [giant, seed, strong, pushes, gas, plate] = p.flags(o.thing >= 0, isSeed(o), o.thing === STRONG_SEED, o.push > 0, o.thing === GAS, o.thing === PLATE);
  return {
    id: p.uint(o.id), owner: p.u8(o.owner), model: p.u8(o.model), ...spot(p, o), ...way(p, o),
    thing: giant ? p.u8(o.thing) : gas ? GAS : plate ? PLATE : !seed ? -1 : strong ? STRONG_SEED : SEED,
    speed: p.fix(o.speed, 100), flown: p.fix(o.flown, FINE), left: p.fix(o.left, FINE), thickness: p.fix(o.thickness, 1000),
    damage: 1, // only the server takes health away. This is enough to tell what a shield stops
    push: pushes ? p.fix(o.push, 1000) : 0,
    ...(plate ? { bounces: p.u8(o.bounces ?? 0) } : {}),
  };
}

function mine(p: Pipe, o: Mine): Mine {
  const [flying] = p.flags(o.flying);
  return {
    id: p.uint(o.id), owner: p.u8(o.owner), ...spot(p, o), flying,
    vx: flying ? p.fix(o.vx, FINE) : 0, vy: flying ? p.fix(o.vy, FINE) : 0, vz: flying ? p.fix(o.vz, FINE) : 0,
    speed: p.fix(o.speed, 100), size: p.fix(o.size, 1000), arm: p.uint(o.arm), life: p.uint(o.life), reach: p.fix(o.reach, 1000), root: p.uint(o.root), damage: 1,
  };
}

/**
 * What is in it both sides know from the car model it came from. A piece of a trail has two ends. As long as it grows, the
 * far one is wherever its car is: see `Guest`.
 */
function pool(p: Pipe, o: Pool): Pool {
  const [trail, strong, grows, rests, whirl] = p.flags(isTrail(o), o.strong, o.grow > 0, o.rest > 0, isWhirl(o));
  const near = { id: p.int(o.id), owner: p.u8(o.owner), model: p.u8(o.model), slot: trail ? MOVE : whirl ? ATTACK : TRAP, strong, ...spot(p, o) };
  const { x, y, z } = trail && !grows ? spot(p, { x: o.x2, y: o.y2, z: o.z2 }) : near;
  return { ...near, x2: x, y2: y, z2: z, age: p.uint(o.age), grow: grows ? p.uint(o.grow) : 0, rest: rests ? p.uint(o.rest) : 0 };
}

function item(p: Pipe, o: Item): Item {
  const kind = p.u8(o.kind);
  return { kind, id: p.uint(o.id), ...spot(p, o), fall: p.uint(o.fall), life: p.uint(o.life), ...(kind === STRIKE ? { by: p.i8(o.by ?? -1) } : {}) };
}

// --- what happened ---

const HARMS = ['shot', 'mine', 'blast', 'ram', 'thing', 'burn', 'cone', 'stab', 'grind', 'fall', 'bomb', 'thunder', 'lava', 'dome', 'rocket', 'disc', 'laser', 'flame', 'orbit'] as const;

/** The car model of a shot that has ended. The same byte says whether it was a plate. */
const PLATED = 128;
function maker(p: Pipe, e: { model: number; thing?: number }): { model: number; thing?: number } {
  const what = p.u8(e.model + (e.thing === PLATE ? PLATED : 0));
  return { model: what % PLATED, ...(what >= PLATED ? { thing: PLATE } : {}) };
}

type Of<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;
type Codec<T extends SimEvent['type']> = (p: Pipe, e: Of<T>) => Omit<Of<T>, 'type'>;

/** null: every client finds out by itself, and nobody misses it when one does not. */
const EVENTS: { [T in SimEvent['type']]: Codec<T> | null } = {
  bump: (p, e) => ({ a: p.u8(e.a), b: p.u8(e.b), speed: p.fix(e.speed, 100), ...spot(p, e) }),
  wall: null,
  shattered: (p, e) => ({ crystal: p.u8(e.crystal), by: p.i8(e.by), ...spot(p, e) }),
  land: null,
  boost: null,
  landed: null,
  bounced: null,
  unstick: (p, e) => ({ car: p.u8(e.car) }),
  shot: (p, e) => ({ car: p.u8(e.car), barrel: p.u8(e.barrel), shot: p.uint(e.shot), together: p.u8(e.together) }),
  spark: (p, e) => ({ shot: p.uint(e.shot), ...maker(p, e), ...spot(p, e), ...way(p, e) }),
  hit: (p, e) => ({ shot: p.uint(e.shot), car: p.u8(e.car), by: p.u8(e.by), ...maker(p, e), ...spot(p, e), ...way(p, e) }),
  spent: (p, e) => ({ shot: p.uint(e.shot), ...maker(p, e), ...spot(p, e), ...way(p, e) }),
  hurt: (p, e) => ({ car: p.u8(e.car), by: p.i8(e.by), how: HARMS[p.u8(HARMS.indexOf(e.how))], amount: health(p, e.amount), ...spot(p, e) }),
  blocked: (p, e) => ({ car: p.u8(e.car), by: p.i8(e.by), ...spot(p, e) }),
  mirrored: (p, e) => ({ car: p.u8(e.car), by: p.u8(e.by), shot: p.uint(e.shot), ...spot(p, e) }),
  glanced: (p, e) => ({ car: p.u8(e.car), by: p.u8(e.by), shot: p.uint(e.shot), ...spot(p, e) }),
  stopped: (p, e) => ({ car: p.u8(e.car), by: p.u8(e.by), shot: p.uint(e.shot), ...maker(p, e), ...spot(p, e), ...way(p, e) }),
  smash: (p, e) => ({ shot: p.uint(e.shot), thing: p.u8(e.thing), by: p.u8(e.by), car: p.i8(e.car), ...spot(p, e) }),
  taken: (p, e) => ({ car: p.u8(e.car), kind: p.u8(e.kind), ...spot(p, e) }),
  boom: (p, e) => ({ item: p.uint(e.item), kind: p.u8(e.kind), car: p.i8(e.car), ...spot(p, e) }),
  snared: (p, e) => {
    const [held] = p.flags(e.held);
    return { held, item: p.uint(e.item), kind: p.u8(e.kind), car: p.u8(e.car), ...spot(p, e) };
  },
  struck: (p, e) => {
    const [safe] = p.flags(e.safe);
    return { safe, kind: p.u8(e.kind), car: p.u8(e.car), by: p.i8(e.by), ...spot(p, e) };
  },
  skill: (p, e) => {
    const [on] = p.flags(e.on);
    return { on, car: p.u8(e.car), slot: p.u8(e.slot) };
  },
  mineThrown: (p, e) => ({ car: p.u8(e.car), mine: p.uint(e.mine) }),
  mineSet: (p, e) => ({ owner: p.u8(e.owner), mine: p.uint(e.mine), ...spot(p, e) }),
  mineBurst: (p, e) => ({ mine: p.uint(e.mine), owner: p.u8(e.owner), caught: p.u8(e.caught), size: p.fix(e.size, 1000), ...spot(p, e) }),
  sown: (p, e) => ({ car: p.u8(e.car), shot: p.uint(e.shot) }),
  laid: (p, e) => {
    const [strong] = p.flags(e.strong);
    return { strong, car: p.u8(e.car), pool: p.uint(e.pool), shot: p.uint(e.shot), model: p.u8(e.model), ...spot(p, e) };
  },
  caught: (p, e) => ({ car: p.u8(e.car), by: p.u8(e.by), pool: p.uint(e.pool), ...spot(p, e) }),
  stab: (p, e) => ({ pool: p.uint(e.pool), owner: p.u8(e.owner), ...spot(p, e) }),
  blast: (p, e) => ({ car: p.u8(e.car), model: p.u8(e.model), slot: SLOTS[p.u8(SLOTS.indexOf(e.slot))], reach: p.fix(e.reach, 100), pool: p.uint(e.pool), ...spot(p, e) }),
  slam: (p, e) => ({ car: p.u8(e.car), by: p.u8(e.by), ...spot(p, e) }),
  tossed: (p, e) => ({ car: p.u8(e.car), by: p.u8(e.by), ...spot(p, e) }),
  held: (p, e) => ({ car: p.u8(e.car), by: p.u8(e.by), ...spot(p, e) }),
  absorbed: (p, e) => ({ car: p.u8(e.car), by: p.i8(e.by), left: p.fix(e.left, 100), ...spot(p, e) }),
  knockout: (p, e) => ({ car: p.u8(e.car), by: p.i8(e.by), ...spot(p, e) }),
  respawn: (p, e) => ({ car: p.u8(e.car) }),
  beam: (p, e) => ({ car: p.u8(e.car), shot: p.uint(e.shot), hit: p.i8(e.hit), ...spot(p, e) }),
  called: (p, e) => ({ car: p.u8(e.car), item: p.uint(e.item), ...spot(p, e) }),
  revived: (p, e) => ({ car: p.u8(e.car), by: p.i8(e.by), ...spot(p, e) }),
  swapped: (p, e) => ({ car: p.u8(e.car), by: p.u8(e.by), ...spot(p, e) }),
};
const TYPES = Object.keys(EVENTS) as SimEvent['type'][];

/** Do clients have to be told of this? */
export const travels = (e: SimEvent): boolean => EVENTS[e.type] !== null;

function event(p: Pipe, e: SimEvent): SimEvent {
  const type = TYPES[p.u8(TYPES.indexOf(e.type))];
  const codec = EVENTS[type] as Codec<typeof type> | null | undefined;
  if (!codec) throw new RangeError(`No such event: ${type}`);
  return { type, ...codec(p, e as Of<typeof type>) } as SimEvent;
}
