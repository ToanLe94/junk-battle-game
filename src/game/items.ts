import { groundAt, march, type Arena } from './arena';
import { groundSpeed, type CarState } from './car';
import { has } from './effects';
import type { SimEvent } from './events';
import { DT } from './math';
import { nextRandom } from './rng';
import { SLOTS, type Tuning } from './tuning';
import type { World } from './world';

// Items fall onto the pads of the arena. Whoever touches one gets a stronger skill for a while (items.md).

export interface Item {
  id: number;
  /** The skill it makes stronger, a place in SLOTS. */
  slot: number;
  /** Where it lands. */
  x: number;
  y: number;
  z: number;
  /** Ticks until it lands. */
  fall: number;
  /** Ticks it lies there, counted from the moment it lands. */
  life: number;
}

/** A car this much higher or lower does not reach it. */
const LEVEL = 1.5;
/** An item that was asked for falls for this many ticks. */
const ORDER_FALL = 20;

/** Send one down. `from` may be on a bridge: it lands on whatever is right below that height. */
export function dropItem(world: World, slot: number, from: { x: number; y: number; z: number }, fall: number, arena: Arena, tuning: Tuning): void {
  const { x, y, z } = from;
  world.items.push({
    id: world.nextItem++, slot, x, y: groundAt(arena, x, z, y, tuning.handling.stepUpHeight).y, z, fall, life: tuning.drops.life,
  });
}

/** Test track only: drop one where this car will be when it lands, but not into or behind a wall. */
export function orderItem(world: World, slot: number, c: CarState, arena: Arena, tuning: Tuning): void {
  if (!c.alive) return;
  const { stepUpHeight, bodyHeight } = tuning.handling;
  const { radius } = tuning.cars[c.model];
  dropItem(world, slot, march(arena, c, Math.atan2(c.vx, c.vz), groundSpeed(c) * ORDER_FALL * DT, radius, stepUpHeight, bodyHeight), ORDER_FALL, arena, tuning);
}

/** One item for every few cars, each on a pad of its own. Every four items there is one of each kind. */
function dropWave(world: World, arena: Arena, tuning: Tuning): void {
  const free = arena.pads.filter((p) => !world.items.some((i) => Math.hypot(i.x - p.x, i.z - p.z) < 1));
  const living = world.cars.filter((c) => c.alive).length;
  const pick = <T>(list: T[]): T => list.splice(Math.floor(nextRandom(world) * list.length), 1)[0];
  for (let n = Math.min(free.length, Math.ceil(living / tuning.drops.carsPerItem)); n > 0; n--) {
    if (world.bag.length === 0) world.bag = SLOTS.map((_, i) => i);
    dropItem(world, pick(world.bag), { ...pick(free), y: 0 }, tuning.drops.warning, arena, tuning);
  }
}

/** The nearest car that touches it. Cars in hiding cannot pick anything up. */
function finder(world: World, item: Item, tuning: Tuning): CarState | null {
  let best: CarState | null = null;
  let gap = tuning.drops.reach;
  for (const c of world.cars) {
    if (!c.alive || has(c, 'stealth') || Math.abs(c.y - item.y) >= LEVEL) continue;
    const d = Math.hypot(c.x - item.x, c.z - item.z) - tuning.cars[c.model].radius;
    if (d >= gap) continue;
    gap = d;
    best = c;
  }
  return best;
}

export function stepItems(world: World, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  if (world.items.length > 0) world.items = world.items.filter((item) => {
    const { slot, x, y, z } = item;
    if (item.fall > 0) {
      if (--item.fall > 0) return true;
      events.push({ type: 'landed', slot, x, y, z });
    } else if (--item.life <= 0) return false;
    const c = finder(world, item, tuning);
    if (!c) return true;
    // Ready at once: a skill that is still cooling down would sleep through most of its ten seconds.
    c.slots[slot].boost = tuning.boostTime;
    c.slots[slot].wait = 0;
    events.push({ type: 'taken', car: c.id, slot, x, y, z });
    return false;
  });
  // New ones last, so they do not lose a tick right away.
  if (world.dropTime === 0 || --world.dropTime > 0) return;
  dropWave(world, arena, tuning);
  world.dropTime = tuning.drops.every;
}
