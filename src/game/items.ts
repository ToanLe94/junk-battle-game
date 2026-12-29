import { BOTTOM, groundAt, levelAt, march, type Arena } from './arena';
import { groundSpeed, type CarState } from './car';
import type { SimEvent } from './events';
import { DT } from './math';
import { nextRandom } from './rng';
import type { Tuning } from './tuning';
import type { World } from './world';

// Items fall onto the pads of the arena. Whoever touches one gets a stronger skill for a while (items.md).

export interface Item {
  id: number;
  /** What it is, a place in KINDS. */
  kind: number;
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

/** Send one down. `from` may be on a bridge: it lands on whatever is right below that height. Where there is nothing, none comes. */
export function dropItem(world: World, kind: number, from: { x: number; y: number; z: number }, fall: number, arena: Arena, tuning: Tuning): void {
  const { x, z } = from;
  const { y } = groundAt(arena, x, z, from.y, tuning.handling.stepUpHeight);
  if (y > BOTTOM) world.items.push({ id: world.nextItem++, kind, x, y, z, fall, life: tuning.drops.life });
}

/** Test track only: drop one where this car will be when it lands, but not into or behind a wall. */
export function orderItem(world: World, kind: number, c: CarState, arena: Arena, tuning: Tuning): void {
  if (!c.alive) return;
  const { stepUpHeight, bodyHeight } = tuning.handling;
  const { radius } = tuning.cars[c.model];
  dropItem(world, kind, march(arena, c, Math.atan2(c.vx, c.vz), groundSpeed(c) * ORDER_FALL * DT, radius, stepUpHeight, bodyHeight), ORDER_FALL, arena, tuning);
}

/** One item for every few cars, each on a pad of its own. No kind comes again before every other kind has had its turn. */
function dropWave(world: World, arena: Arena, tuning: Tuning): void {
  const free = arena.pads.filter((p) => !world.items.some((i) => Math.hypot(i.x - p.x, i.z - p.z) < 1));
  const living = world.cars.filter((c) => c.alive).length;
  const pick = <T>(list: T[]): T => list.splice(Math.floor(nextRandom(world) * list.length), 1)[0];
  for (let n = Math.min(free.length, Math.ceil(living / tuning.drops.carsPerItem)); n > 0; n--) {
    if (world.bag.length === 0) world.bag = tuning.items.map((_, i) => i);
    const kind = pick(world.bag);
    const { x, z } = pick(free);
    dropItem(world, kind, { x, y: levelAt(arena, x, z), z }, tuning.drops.warning, arena, tuning);
  }
}

/** The nearest car that touches it. */
function finder(world: World, item: Item, tuning: Tuning): CarState | null {
  let best: CarState | null = null;
  let gap = tuning.drops.reach;
  for (const c of world.cars) {
    if (!c.alive || Math.abs(c.y - item.y) >= LEVEL) continue;
    const d = Math.hypot(c.x - item.x, c.z - item.z) - tuning.cars[c.model].radius;
    if (d >= gap) continue;
    gap = d;
    best = c;
  }
  return best;
}

export function stepItems(world: World, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  if (world.items.length > 0) world.items = world.items.filter((item) => {
    const { kind, x, y, z } = item;
    if (item.fall > 0) {
      if (--item.fall > 0) return true;
      events.push({ type: 'landed', kind, x, y, z });
    } else if (--item.life <= 0) return false;
    const c = finder(world, item, tuning);
    if (!c) return true;
    // Ready at once: a skill that is still cooling down would sleep through most of its ten seconds.
    Object.assign(c.slots[tuning.items[kind].slot], { boost: tuning.boostTime, kind, wait: 0 });
    events.push({ type: 'taken', car: c.id, kind, x, y, z });
    return false;
  });
  // New ones last, so they do not lose a tick right away.
  if (world.dropTime === 0 || --world.dropTime > 0) return;
  dropWave(world, arena, tuning);
  world.dropTime = tuning.drops.every;
}
