import { groundAt, swallows, type Arena } from './arena';
import { blast } from './blast';
import { MAX_CARS, type CarState } from './car';
import { blame, forceOf, hurt, type Point } from './damage';
import { control, ignite, slow, type ControlKind } from './effects';
import type { SimEvent } from './events';
import { DT, clamp, lerp, toTicks } from './math';
import { makeRoom } from './mines';
import { haul, launch } from './moves';
import { ATTACK, GIANT, MOVE, SLOTS, TRAP, type HurlSkill, type PoolSkill, type SprintSkill, type Tuning } from './tuning';
import type { World } from './world';

// What lies on the ground and works on every enemy that drives into it (skills.md, 3.6): the traps that open where the shot
// of a car comes down, the trail that some cars leave behind them, and the whirl that stands where a giant thing has broken.

export interface Pool {
  id: number;
  owner: number;
  /** The car model it came from, the skill that made it (TRAP, MOVE, or ATTACK for a whirl), and whether an item had made that stronger. All its numbers are there. */
  model: number;
  slot: number;
  strong: boolean;
  x: number;
  y: number;
  z: number;
  /** The other end of a trail. A trap has both ends in one place. */
  x2: number;
  y2: number;
  z2: number;
  /** Ticks it has been there. */
  age: number;
  /** Ticks for which the far end still goes along with the car that leaves the trail. 0 for a trap. */
  grow: number;
  /** Ticks until the knives in it are ready again. */
  rest: number;
}

/** A trap takes so many ticks to spread. One that has come down on a car is open at once. */
export const SPREAD = toTicks(0.35);
/** It opens this far back from whatever its shot has run into, so its middle is not inside a wall. */
const BACK = 0.4;
/** A piece of a trail follows its car for so many ticks. Then the next one begins. */
export const PIECE = toTicks(0.2);
/** A car this much higher or lower drives over or under it. */
const LEVEL = 1.5;
/** The wheels are this far from the middle of a car, as a share of its radius. The puddle has to get under them. */
const WHEELS = 0.6;
/** The enemies are thrown out of a trap in all directions, and the middle of that is this low. */
const DEEP = 0.5;
/** A whirl has whatever is this high above the ground, and carries it around its eye, this far from its middle, metres. */
const HIGH = 10;
const EYE = 1.8;
/** In the very middle of a whirl there is no way out but the nose of the car. That fades out over this distance from there, metres. */
const CORE = 0.5;
/** In its last ticks a whirl lifts nobody any more: they are thrown out right away. */
const LATE = 12;

export const isTrail = (p: Pick<Pool, 'slot'>): boolean => p.slot === MOVE;
export const isWhirl = (p: Pick<Pool, 'slot'>): boolean => p.slot === ATTACK;

/** The skill of a car model that made it: what is in it, how wide it is and how long it stays. The items for the trap and the move have the same places in KINDS as those skills in SLOTS. */
export function sourceOf({ model, slot, strong }: Pick<Pool, 'model' | 'slot' | 'strong'>, tuning: Tuning): PoolSkill | SprintSkill {
  const { kit, boosted } = tuning.cars[model];
  if (slot === ATTACK) return (boosted[GIANT] as HurlSkill).whirl!;
  return (strong ? boosted[slot] : kit![slot]) as PoolSkill | SprintSkill;
}

/** Metres from the middle to the edge, once it has spread, and ticks it lies there. */
export function sizeOf(p: Pool, tuning: Tuning): { radius: number; life: number } {
  const skill = sourceOf(p, tuning);
  return skill.template === 'pool' ? skill : { radius: (skill.trailWidth ?? 0) / 2, life: skill.trailLife ?? 0 };
}

/** How far it reaches right now. Only a trap has to spread first. */
export const reachOf = (p: Pool, tuning: Tuning): number => sizeOf(p, tuning).radius * (p.slot === TRAP ? Math.min(1, p.age / SPREAD) : 1);

/** What a car leaves right where it is. */
const under = ({ id, model, slots, x, y, z }: CarState, slot: number) =>
  ({ owner: id, model, slot, strong: slots[slot].strong >= 0, x, y, z, x2: x, y2: y, z2: z, age: 0, grow: 0, rest: 0 });

/** What a trap takes over from the shot that has brought it: whose it is now, which car model's trap it is, and where that shot ended. */
export interface Seed {
  id: number;
  owner: number;
  model: number;
  strong: boolean;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
}

/**
 * The shot of a trap has ended, and there the trap opens. On a car: under that car and open at once, so whoever is hit is in it.
 * Anywhere else: on the ground below, and from there it spreads. Over an abyss there is nothing for it to open on, and lava swallows it. Nobody has more
 * than a few: the oldest make room.
 * Its id is the one after the shot's, which `sow` has kept for it, so every computer gives it the same one whatever else its car
 * has made since.
 */
export function openTrap(world: World, seed: Seed, hit: CarState | null, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const { id: shot, owner, model, strong } = seed;
  const at = groundBelow(seed, hit, arena, tuning);
  if (!at) return;
  const { x, y, z } = at;
  const pool: Pool = { id: shot + MAX_CARS, owner, model, slot: TRAP, strong, x, y, z, x2: x, y2: y, z2: z, age: hit ? SPREAD : 0, grow: 0, rest: 0 };
  const traps = world.pools.filter((p) => p.slot === TRAP);
  world.pools = [...world.pools.filter((p) => p.slot !== TRAP), ...makeRoom(world, traps, owner, tuning), pool];
  events.push({ type: 'laid', car: owner, pool: pool.id, shot, model, strong, x, y, z });
}

/** The ground under the end of a shot, a little back from whatever it ran into, or under the car it has hit. null over an abyss, and over lava. */
function groundBelow(end: Pick<Seed, 'x' | 'y' | 'z' | 'dx' | 'dy' | 'dz'>, hit: CarState | null, arena: Arena, tuning: Tuning): Point | null {
  const x = hit ? hit.x : end.x - end.dx * BACK;
  const z = hit ? hit.z : end.z - end.dz * BACK;
  const from = hit ? hit.y : end.y - end.dy * BACK;
  const y = hit?.grounded ? hit.y : groundAt(arena, x, z, from, tuning.handling.stepUpHeight).y;
  return swallows(arena, y) ? null : { x, y, z };
}

/**
 * A giant thing has broken, and its whirl stands on the ground there, or under the car it broke on: `model` is the car model whose
 * thing it was. Its id is the one after the thing's, which `hurl` has kept for it. Returns whether there is ground for it to stand on.
 */
export function openWhirl(world: World, end: Omit<Seed, 'strong'>, hit: CarState | null, arena: Arena, tuning: Tuning): boolean {
  const at = groundBelow(end, hit, arena, tuning);
  if (!at) return false;
  const { x, y, z } = at;
  // A new list, like `openTrap`: a client that lets shots fly on by themselves between two snapshots works on a list of its own, and
  // throws away what opens there (guest.ts). Where it really is, the server says.
  world.pools = [...world.pools, { id: end.id + MAX_CARS, owner: end.owner, model: end.model, slot: ATTACK, strong: true, x, y, z, x2: x, y2: y, z2: z, age: 0, grow: 0, rest: 0 }];
  return true;
}

/**
 * One more piece of the trail a fast car leaves behind. The piece before it stops here. Every computer that knows of the car
 * lays it, so its id comes from the car and the tick and not from what the car has made. It is negative, like no other.
 */
export function layTrail(world: World, c: CarState): void {
  world.pools.push({ id: -(world.tick * MAX_CARS + c.id) - 1, ...under(c, MOVE), grow: PIECE });
}

/** How far a spot is from a pool, and how much higher. A trail is a line on the ground. */
function offset(p: Pool, x: number, y: number, z: number): { far: number; above: number } {
  const [dx, dz] = [p.x2 - p.x, p.z2 - p.z];
  const long = dx * dx + dz * dz;
  const t = long > 0 ? clamp(((x - p.x) * dx + (z - p.z) * dz) / long, 0, 1) : 0;
  return { far: Math.hypot(x - lerp(p.x, p.x2, t), z - lerp(p.z, p.z2, t)), above: y - lerp(p.y, p.y2, t) };
}

/** Are the wheels of this car in it? A whirl also has whoever is in the air above it. */
export function inPool(p: Pool, c: CarState, tuning: Tuning): boolean {
  const { far, above } = offset(p, c.x, c.y, c.z);
  const level = isWhirl(p) ? above > -LEVEL && above < HIGH : c.grounded && Math.abs(above) < LEVEL;
  return level && far < reachOf(p, tuning) + WHEELS * tuning.cars[c.model].radius;
}

/** What lies there does this to a car that is in it, on every tick. `left`: ticks until it is over. */
function soak(p: Pool, c: CarState, skill: PoolSkill | SprintSkill, left: number, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  if (skill.burn) ignite(c, skill.burn, skill.burnTime ?? 0, p.owner);
  if (skill.slip) c.slipTime = Math.max(c.slipTime, skill.slip);
  if (skill.template !== 'pool') return;
  if (skill.slow) slow(c, skill.slow, skill.slowTime ?? 0, p.owner);
  if (skill.lifts && left > LATE) launch(c, left * DT, p.owner, arena, tuning);
  if (skill.pull) {
    const [dx, dz] = [p.x - c.x, p.z - c.z];
    const far = Math.hypot(dx, dz);
    if (skill.turns) {
      // A whirl carries its cars around on the edge of its eye: in to there from outside, and out to there from within, so that every
      // one of them goes round and has a way to be thrown out at the end. Out of the very middle the way is where the nose points,
      // and close to the middle it leans that way: a hair beside the middle must not decide where a car goes.
      const lean = Math.max(0, CORE - far);
      const [ox, oz] = [lean * Math.sin(c.yaw) - dx, lean * Math.cos(c.yaw) - dz];
      const out = Math.hypot(ox, oz) || 1;
      const v = Math.max(-skill.pull, Math.min(skill.pull, (far - EYE) / DT));
      const turn = skill.turns * 2 * Math.PI;
      // It has its cars for a while, whatever they do, so it must not carry them into a wall.
      haul(c, (-ox / out) * v + dz * turn, (-oz / out) * v - dx * turn, arena, tuning);
    } else if (far > 0) {
      // Up to the middle and not past it, and not into a wall: several of them together would pull a car through a barrier.
      const v = Math.min(skill.pull, far / DT);
      haul(c, (dx / far) * v, (dz / far) * v, arena, tuning);
    }
    if (arena.abyss) blame(c, p.owner, tuning);
  }
  const seize = (kind: ControlKind, time = 0): void => {
    if (control(c, kind, time, p.owner)) events.push({ type: 'caught', car: c.id, by: p.owner, pool: p.id, x: c.x, y: c.y, z: c.z });
  };
  seize('root', skill.root);
  seize('spin', skill.spin);
}

/** All the knives jump out at once, as soon as somebody is over them. */
function stab(p: Pool, inside: CarState[], owner: CarState, { stab: damage = 0, stabGap = 0 }: PoolSkill, tuning: Tuning, events: SimEvent[]): void {
  if (p.rest > 0) p.rest--;
  if (!damage || p.rest > 0 || p.age < SPREAD || inside.length === 0) return;
  p.rest = stabGap;
  events.push({ type: 'stab', pool: p.id, owner: p.owner, x: p.x, y: p.y, z: p.z });
  for (const c of inside) hurt(c, damage * forceOf(owner, tuning), p.owner, 'stab', { x: c.x, y: c.y + 0.6, z: c.z }, tuning, events);
}

export function stepPools(world: World, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  if (world.pools.length === 0) return;
  world.pools = world.pools.filter((p) => {
    const skill = sourceOf(p, tuning);
    if (p.grow > 0) {
      const from = world.cars[p.owner];
      p.grow = from.alive && from.grounded ? p.grow - 1 : 0;
      if (from.alive && from.grounded) Object.assign(p, { x2: from.x, y2: from.y, z2: from.z });
    }
    const { life } = sizeOf(p, tuning);
    if (++p.age > life) {
      if (skill.template !== 'pool' || !skill.blast) return false;
      const at = { x: p.x, y: p.y + DEEP, z: p.z };
      events.push({ type: 'blast', car: p.owner, model: p.model, slot: SLOTS[p.slot], reach: skill.blast.area, pool: p.id, ...at });
      blast(world, at, p.owner, skill.blast, 'blast', arena, tuning, events);
      return false;
    }
    const inside = world.cars.filter((c) => c.alive && c.id !== p.owner && inPool(p, c, tuning));
    if (skill.template === 'pool') stab(p, inside, world.cars[p.owner], skill, tuning, events);
    for (const c of inside) soak(p, c, skill, life - p.age, arena, tuning, events);
    return true;
  });
}
