import { covers, firmAt, groundAt, levelAt, march, overlap, solidsOn, swallows, type Arena } from './arena';
import { blast } from './blast';
import { groundSpeed, type CarState } from './car';
import type { Point } from './damage';
import { control } from './effects';
import type { SimEvent } from './events';
import { impact, needs, takeGear } from './gear';
import { DT, lerp } from './math';
import { usePower } from './powers';
import { nextRandom } from './rng';
import { ARMOR, GOLD_KINDS, KINDS, RAPID, REPAIR, SHACKLE, STRIKE, THUNDER, WEAPONS, gearOf, powerOf, type Hazard, type Tuning } from './tuning';
import type { World } from './world';

// Two sorts of things fall from the sky (items.md). Items land on the pads of the arena, and whoever touches one gets a stronger
// skill for a while, or something for all their skills. Now and then there is one that comes down on everybody else instead. Traps
// land on open ground not far from the cars, belong to nobody, and do harm to whoever touches them. Weapons, health and armour land on
// such ground too, and the golden items on the pad nearest to the middle.

export interface Item {
  id: number;
  /** What it is: a place in KINDS, or for a trap one in HAZARDS, counted on from the end of KINDS, and from there on one in POWERS and then in GEAR. STRIKE is the last. */
  kind: number;
  /** Where it lands. */
  x: number;
  y: number;
  z: number;
  /** Ticks until it lands. */
  fall: number;
  /** Ticks it lies there, counted from the moment it lands. */
  life: number;
  /** The car that has called it down. Only a STRIKE has one. */
  by?: number;
}

/** A car this much higher or lower does not reach it. */
const LEVEL = 1.5;
/** An item that was asked for falls for this many ticks, and a trap lands this many metres away. */
const ORDER = { fall: 20, trap: 14 };
/** A trap lands this far from one of the cars, metres. */
const AROUND = { near: 8, far: 30 };
/** And this far from the pads, the starting places, the ends of the bridges and everything else that has fallen: it bars none of those. */
const APART = 5;
/** It needs so much free ground around it. */
const ROOM = 2;
/** On floors in the air, among everything that stands there, one try in fourteen hits open ground, and in some corners one in a hundred. */
const TRIES = 500;
/** One that strikes everybody else waits for so many ticks when there is something on every pad. */
const LATER = 60;

/** What this kind of item does to whoever touches it, or undefined: it is something good. */
export const hazardOf = (kind: number, tuning: Tuning): Hazard | undefined => tuning.hazards[kind - KINDS.length];

/** Send one down. `from` may be on a bridge: it lands on whatever is right below that height. Where there is nothing but an abyss or lava, none comes. */
export function dropItem(world: World, kind: number, from: Point, fall: number, arena: Arena, tuning: Tuning): void {
  const { x, z } = from;
  const { y } = groundAt(arena, x, z, from.y, tuning.handling.stepUpHeight);
  const { life } = hazardOf(kind, tuning) ?? tuning.drops;
  if (!swallows(arena, y)) world.items.push({ id: world.nextItem++, kind, x, y, z, fall, life });
}

/** Test track only: drop one where this car will be when it lands, but not into or behind a wall. A trap comes down in front of it, where its driver looks. */
export function orderItem(world: World, kind: number, c: CarState, arena: Arena, tuning: Tuning): void {
  if (!c.alive) return;
  const { stepUpHeight, bodyHeight } = tuning.handling;
  const { radius } = tuning.cars[c.model];
  const [yaw, far] = hazardOf(kind, tuning) ? [c.aimYaw, ORDER.trap] : [Math.atan2(c.vx, c.vz), groundSpeed(c) * ORDER.fall * DT];
  dropItem(world, kind, march(arena, c, yaw, far, radius, stepUpHeight, bodyHeight), ORDER.fall, arena, tuning);
}

const pick = <T>(world: World, list: T[]): T => list.splice(Math.floor(nextRandom(world) * list.length), 1)[0];
/** Every few cars get one, and the last few too. */
const share = (world: World, carsPerItem: number): number => Math.ceil(world.cars.filter((c) => c.alive).length / carsPerItem);

/** Nothing falls outside, or right at the edge, which may be coming closer. */
const inDome = ({ domeRadius }: World, { dome }: Arena, x: number, z: number): boolean => Math.hypot(x - dome.x, z - dome.z) <= domeRadius - ROOM;

/** The next item out of a bag comes down on a pad where nothing else is, or on its way. Returns whether there was one. */
function dropOnPad(world: World, bag: number[], arena: Arena, tuning: Tuning): boolean {
  const free = arena.pads.filter((p) => inDome(world, arena, p.x, p.z) && !world.items.some((i) => Math.hypot(i.x - p.x, i.z - p.z) < 1));
  if (free.length === 0 || bag.length === 0) return false;
  const kind = pick(world, bag);
  const { x, z } = pick(world, free);
  dropItem(world, kind, { x, y: levelAt(arena, x, z), z }, tuning.drops.warning, arena, tuning);
  return true;
}

/** So many of each of these kinds. */
const fill = (kinds: number[], tuning: Tuning): number[] => kinds.flatMap((kind) => Array<number>(powerOf(kind, tuning)?.share ?? 1).fill(kind));
const FOR_SKILLS = [...KINDS.keys(), RAPID];

/**
 * One item for every few cars, and more than that if there are only a few on the pads: nobody should have to wait for one. No kind
 * comes again before every other kind has had its turn.
 */
function dropWave(world: World, arena: Arena, tuning: Tuning): void {
  const { carsPerItem, least } = tuning.drops;
  const there = world.items.filter(({ kind }) => FOR_SKILLS.includes(kind)).length;
  for (let n = Math.max(share(world, carsPerItem), least - there); n > 0; n--) {
    if (world.bag.length === 0) world.bag = fill(FOR_SKILLS, tuning);
    if (!dropOnPad(world, world.bag, arena, tuning)) return;
  }
}

/** Open ground not far from one of the cars, with nothing overhead, or null if it does not find any. */
function openGround(world: World, arena: Arena, tuning: Tuning): Point | null {
  const { stepUpHeight, bodyHeight } = tuning.handling;
  const living = world.cars.filter((c) => c.alive);
  const taken = [...arena.pads, ...arena.spawns, ...(arena.roads?.bridges.flatMap((b) => b.ends) ?? []), ...world.items];
  for (let i = 0; i < TRIES; i++) {
    const c = living[Math.floor(nextRandom(world) * living.length)];
    const a = nextRandom(world) * 2 * Math.PI;
    const far = lerp(AROUND.near, AROUND.far, nextRandom(world));
    const [x, z] = [c.x + far * Math.sin(a), c.z + far * Math.cos(a)];
    const y = levelAt(arena, x, z);
    if (!inDome(world, arena, x, z) || taken.some((p) => Math.hypot(p.x - x, p.z - z) < APART)) continue;
    if (overlap(arena, x, z, y, ROOM, stepUpHeight, bodyHeight) > 0 || !firmAt(arena, x, z, y, ROOM)) continue;
    if (solidsOn(arena, x, z).some((s) => s.kind !== 'floor' && covers(s, x, z))) continue;
    return { x, y, z };
  }
  return null;
}

/** One trap for every few cars. What comes next is drawn from a bag, in which some kinds are more often than others. */
function dropTraps(world: World, arena: Arena, tuning: Tuning): void {
  for (let n = share(world, tuning.hazardRules.carsPerItem); n > 0; n--) {
    if (world.hazardBag.length === 0) world.hazardBag = tuning.hazards.flatMap((h, i) => Array<number>(h.share).fill(KINDS.length + i));
    const at = openGround(world, arena, tuning);
    if (at && world.hazardBag.length > 0) dropItem(world, pick(world, world.hazardBag), at, tuning.drops.warning, arena, tuning);
  }
}

/** The nearest car that touches it, or that may: `only` this one, unless that is -1. */
function finder(world: World, item: Item, reach: number, only: number, tuning: Tuning): CarState | null {
  let best: CarState | null = null;
  let gap = reach;
  for (const c of world.cars) {
    if (!c.alive || (only >= 0 && c.id !== only) || Math.abs(c.y - item.y) >= LEVEL || !needs(c, item.kind, tuning)) continue;
    const d = Math.hypot(c.x - item.x, c.z - item.z) - tuning.cars[c.model].radius;
    if (d >= gap) continue;
    gap = d;
    best = c;
  }
  return best;
}

/** Weapons, health and armour, near the cars. No weapon comes again before every other one has had its turn. */
function dropSupplies(world: World, arena: Arena, tuning: Tuning): void {
  const { carsPerItem, weapons, repairs, armors } = tuning.supplyRules;
  for (let n = share(world, carsPerItem); n > 0; n--) {
    const at = openGround(world, arena, tuning);
    if (!at) continue;
    const draw = nextRandom(world) * (weapons + repairs + armors);
    if (draw < weapons && world.supplyBag.length === 0) world.supplyBag = [...WEAPONS];
    const kind = draw < weapons ? pick(world, world.supplyBag) : draw < weapons + repairs ? REPAIR : ARMOR;
    dropItem(world, kind, at, tuning.drops.warning, arena, tuning);
  }
}

/** A golden one, on the free pad that is nearest to the middle of the dome: there is a fight for it. Returns whether there was one. */
function dropGold(world: World, arena: Arena, tuning: Tuning): boolean {
  const off = ({ x, z }: { x: number; z: number }) => Math.hypot(x - arena.dome.x, z - arena.dome.z);
  const free = arena.pads.filter((p) => inDome(world, arena, p.x, p.z) && !world.items.some((i) => Math.hypot(i.x - p.x, i.z - p.z) < 1));
  if (free.length === 0) return false;
  const { x, z } = free.reduce((best, p) => (off(p) < off(best) - 1e-6 ? p : best));
  if (world.goldBag.length === 0) world.goldBag = [...GOLD_KINDS];
  dropItem(world, pick(world, world.goldBag), { x, y: levelAt(arena, x, z), z }, tuning.drops.warning, arena, tuning);
  return true;
}

/** A car has touched a trap, or its time is over. `null`: then a bomb goes off all the same, and the others are just gone. */
function spring(world: World, { id, kind, x, y, z }: Item, hazard: Hazard, c: CarState | null, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  if (hazard.blast) {
    events.push({ type: 'boom', item: id, kind, car: c?.id ?? -1, x, y, z });
    blast(world, { x, y, z }, -1, hazard.blast, 'bomb', arena, tuning, events);
  } else if (c) {
    // Whoever is safe from it breaks it, like a mine: that is one way to clear the road.
    const held = control(c, 'root', hazard.root, -1, kind);
    events.push({ type: 'snared', item: id, kind, car: c.id, held, x, y, z });
  }
}

export function stepItems(world: World, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  if (world.items.length > 0) world.items = world.items.filter((item) => {
    const { kind, x, y, z } = item;
    const hazard = hazardOf(kind, tuning);
    if (item.fall > 0) {
      if (--item.fall > 0) return true;
      if (kind === STRIKE) {
        impact(world, item, arena, tuning, events);
        return false;
      }
      events.push({ type: 'landed', kind, x, y, z });
    } else if (--item.life <= 0) {
      if (hazard) spring(world, item, hazard, null, arena, tuning, events);
      return false;
    }
    const c = finder(world, item, hazard ? tuning.hazardRules.reach : tuning.drops.reach, hazard?.only ?? -1, tuning);
    if (!c) return true;
    if (hazard) spring(world, item, hazard, c, arena, tuning, events);
    else {
      // Ready at once: a skill that is still cooling down would sleep through most of its ten seconds.
      if (kind < KINDS.length) Object.assign(c.slots[tuning.items[kind].slot], { boost: tuning.boostTime, kind, wait: 0 });
      else if (gearOf(kind, tuning)) takeGear(c, kind, tuning);
      else usePower(world, c, kind, tuning);
      events.push({ type: 'taken', car: c.id, kind, x, y, z });
    }
    return false;
  });
  // New ones last, so they do not lose a tick right away. An arena without pads is a bare field: there nothing falls.
  if (world.dropTime > 0 && --world.dropTime === 0) {
    dropWave(world, arena, tuning);
    world.dropTime = tuning.drops.every;
  }
  if (world.hazardTime > 0 && --world.hazardTime === 0) {
    if (arena.pads.length > 0) dropTraps(world, arena, tuning);
    world.hazardTime = tuning.hazardRules.every;
  }
  // Those that strike everybody else come one at a time, however many cars there are: each is as much of an event as the last.
  if (world.powerTime > 0 && --world.powerTime === 0) {
    if (world.powerBag.length === 0) world.powerBag = fill([THUNDER, SHACKLE], tuning);
    world.powerTime = dropOnPad(world, world.powerBag, arena, tuning) ? tuning.powerRules.every : LATER;
  }
  if (world.supplyTime > 0 && --world.supplyTime === 0) {
    if (arena.pads.length > 0) dropSupplies(world, arena, tuning);
    world.supplyTime = tuning.supplyRules.every;
  }
  if (world.goldTime > 0 && --world.goldTime === 0) world.goldTime = dropGold(world, arena, tuning) ? tuning.goldRules.every : LATER;
}
