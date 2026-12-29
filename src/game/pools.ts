import { BOTTOM, groundAt, type Arena } from './arena';
import { blast } from './blast';
import { MAX_CARS, type CarState } from './car';
import { hurt } from './damage';
import { control, ignite, slow, type ControlKind } from './effects';
import type { SimEvent } from './events';
import { DT, clamp, lerp, toTicks } from './math';
import { makeRoom } from './mines';
import { drag } from './moves';
import { MOVE, TRAP, type PoolSkill, type SprintSkill, type Tuning } from './tuning';
import type { World } from './world';

// What lies on the ground and works on every enemy that drives into it (skills.md, 3.6): the traps that open where the shot
// of a car comes down, and the trail that some cars leave behind them.

export interface Pool {
  id: number;
  owner: number;
  /** The car model it came from, the skill that made it (TRAP or MOVE), and whether an item had made that stronger. All its numbers are there. */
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

export const isTrail = (p: Pool): boolean => p.slot === MOVE;

/** The skill of a car model that made it: what is in it, how wide it is and how long it stays. The items for the trap and the move have the same places in KINDS as those skills in SLOTS. */
export function sourceOf({ model, slot, strong }: Pick<Pool, 'model' | 'slot' | 'strong'>, tuning: Tuning): PoolSkill | SprintSkill {
  const { kit, boosted } = tuning.cars[model];
  return (strong ? boosted[slot] : kit![slot]) as PoolSkill | SprintSkill;
}

/** Metres from the middle to the edge, once it has spread, and ticks it lies there. */
export function sizeOf(p: Pool, tuning: Tuning): { radius: number; life: number } {
  const skill = sourceOf(p, tuning);
  return skill.template === 'pool' ? skill : { radius: (skill.trailWidth ?? 0) / 2, life: skill.trailLife ?? 0 };
}

/** How far it reaches right now. */
export const reachOf = (p: Pool, tuning: Tuning): number => sizeOf(p, tuning).radius * (isTrail(p) ? 1 : Math.min(1, p.age / SPREAD));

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
 * Anywhere else: on the ground below, and from there it spreads. Over an abyss there is nothing for it to open on. Nobody has more
 * than a few: the oldest make room.
 * Its id is the one after the shot's, which `sow` has kept for it, so every computer gives it the same one whatever else its car
 * has made since.
 */
export function openTrap(world: World, seed: Seed, hit: CarState | null, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const { id: shot, owner, model, strong } = seed;
  const x = hit ? hit.x : seed.x - seed.dx * BACK;
  const z = hit ? hit.z : seed.z - seed.dz * BACK;
  const from = hit ? hit.y : seed.y - seed.dy * BACK;
  const y = hit?.grounded ? hit.y : groundAt(arena, x, z, from, tuning.handling.stepUpHeight).y;
  if (y <= BOTTOM) return;
  const pool: Pool = { id: shot + MAX_CARS, owner, model, slot: TRAP, strong, x, y, z, x2: x, y2: y, z2: z, age: hit ? SPREAD : 0, grow: 0, rest: 0 };
  world.pools = [...world.pools.filter(isTrail), ...makeRoom(world.pools.filter((p) => !isTrail(p)), owner, tuning), pool];
  events.push({ type: 'laid', car: owner, pool: pool.id, shot, model, strong, x, y, z });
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

/** Are the wheels of this car in it? */
export function inPool(p: Pool, c: CarState, tuning: Tuning): boolean {
  const { far, above } = offset(p, c.x, c.y, c.z);
  return c.grounded && Math.abs(above) < LEVEL && far < reachOf(p, tuning) + WHEELS * tuning.cars[c.model].radius;
}

/** What lies there does this to a car that is in it, on every tick. */
function soak(p: Pool, c: CarState, skill: PoolSkill | SprintSkill, events: SimEvent[]): void {
  if (skill.burn) ignite(c, skill.burn, skill.burnTime ?? 0, p.owner);
  if (skill.slip) c.slipTime = Math.max(c.slipTime, skill.slip);
  if (skill.template !== 'pool') return;
  if (skill.slow) slow(c, skill.slow, skill.slowTime ?? 0, p.owner);
  if (skill.pull) {
    const [dx, dz] = [p.x - c.x, p.z - c.z];
    const far = Math.hypot(dx, dz);
    const v = Math.min(skill.pull, far / DT); // up to the middle, and not past it
    if (far > 0) drag(c, (dx / far) * v, (dz / far) * v);
  }
  const seize = (kind: ControlKind, time = 0): void => {
    if (control(c, kind, time, p.owner)) events.push({ type: 'caught', car: c.id, by: p.owner, pool: p.id, x: c.x, y: c.y, z: c.z });
  };
  seize('root', skill.root);
  seize('spin', skill.spin);
}

/** All the knives jump out at once, as soon as somebody is over them. */
function stab(p: Pool, inside: CarState[], { stab: damage = 0, stabGap = 0 }: PoolSkill, tuning: Tuning, events: SimEvent[]): void {
  if (p.rest > 0) p.rest--;
  if (!damage || p.rest > 0 || p.age < SPREAD || inside.length === 0) return;
  p.rest = stabGap;
  events.push({ type: 'stab', pool: p.id, owner: p.owner, x: p.x, y: p.y, z: p.z });
  for (const c of inside) hurt(c, damage, p.owner, 'stab', { x: c.x, y: c.y + 0.6, z: c.z }, tuning, events);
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
    if (++p.age > sizeOf(p, tuning).life) {
      if (skill.template !== 'pool' || !skill.blast) return false;
      const at = { x: p.x, y: p.y + DEEP, z: p.z };
      events.push({ type: 'blast', car: p.owner, model: p.model, slot: 'trap', reach: skill.blast.area, ...at });
      blast(world, at, p.owner, skill.blast, 'blast', arena, tuning, events);
      return false;
    }
    const inside = world.cars.filter((c) => c.alive && c.id !== p.owner && inPool(p, c, tuning));
    if (skill.template === 'pool') stab(p, inside, skill, tuning, events);
    for (const c of inside) soak(p, c, skill, events);
    return true;
  });
}
