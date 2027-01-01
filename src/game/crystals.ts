import { aimOf } from './aim';
import { castRay, gap, levelAt, solidAt, without, type Arena, type Solid } from './arena';
import type { CarState } from './car';
import { forceOf, type Point } from './damage';
import type { SimEvent } from './events';
import type { ConeSkill, Impact, Tuning } from './tuning';
import type { World } from './world';

// Some things of an arena can be broken: the crystals on the ice (arenas.md, 3.12). What is broken is gone, for cars, shots and eyes, and
// grows back after a while. Shots, whatever goes off, what comes out of the front of a car, and cars that run into them hard do them harm.

export interface CrystalState {
  /** 0: it is broken. */
  hp: number;
  /** Ticks until a broken one grows back. */
  back: number;
}

/** All of them whole. */
export const wholeCrystals = ({ crystals }: Arena): CrystalState[] => crystals.all.map(({ hp }) => ({ hp, back: 0 }));

/** Every arena without some of its crystals, by which ones those are. */
const made = new WeakMap<Arena, Map<string, Arena>>();
/** No more than so many of each are kept. */
const KEPT = 64;

/** The arena as it is right now: without the crystals that are broken. Nothing else is different, so ask it about everything. */
export function standing(arena: Arena, crystals: readonly CrystalState[]): Arena {
  if (crystals.every(({ hp }) => hp > 0)) return arena;
  const name = crystals.map(({ hp }) => (hp > 0 ? 1 : 0)).join('');
  let all = made.get(arena);
  if (!all) made.set(arena, (all = new Map()));
  let found = all.get(name);
  if (!found) {
    if (all.size >= KEPT) all.clear();
    found = without(arena, new Set(arena.crystals.all.flatMap(({ thing }, i) => (crystals[i].hp > 0 ? [] : [thing]))));
    all.set(name, found);
  }
  found.gravity = arena.gravity; // the tuning panel may have changed it
  return found;
}

/** What lies higher than this above the ground where a crystal stood has been lying on it, metres. */
const ON_TOP = 0.5;

/** Take health away from a crystal. `by` is the car that does it, or -1. Returns whether that has broken it. */
function crack(world: World, i: number, amount: number, by: number, arena: Arena, tuning: Tuning, events: SimEvent[]): boolean {
  const state = world.crystals[i];
  if (state.hp <= 0 || amount <= 0) return false;
  state.hp = Math.max(0, state.hp - amount * forceOf(world.cars[by], tuning));
  if (state.hp > 0) return false;
  const { back, all } = arena.crystals;
  const { x, z, radius } = all[i];
  state.back = back;
  events.push({ type: 'shattered', crystal: i, by, x, y: levelAt(arena, x, z), z });
  const falls = (o: Point) => Math.hypot(o.x - x, o.z - z) < radius && o.y > levelAt(arena, o.x, o.z) + ON_TOP;
  for (const m of world.mines) if (!m.flying && falls(m)) m.flying = true; // down to the ground
  world.pools = world.pools.filter((p) => !falls(p));
  return true;
}

/** Which crystal this solid is a part of, or -1. */
const crystalOf = ({ crystals }: Arena, { thing }: Solid): number => crystals.all.findIndex((o) => o.thing === thing);

/** Something has hit whatever solid is at this spot. If that is a crystal, it suffers. On the computer of a player it waits for the server to say so: what shots do there, nobody knows. */
export function chip(world: World, { x, y, z }: Point, amount: number, by: number, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  if (!tuning.sure || world.crystals.length === 0) return;
  const solid = solidAt(arena, x, y, z);
  const i = solid ? crystalOf(arena, solid) : -1;
  if (i >= 0) crack(world, i, amount, by, arena, tuning, events);
}

/** Something goes off at a spot: every crystal it reaches suffers like a car does. */
export function shake(world: World, at: Point, by: number, { area, splash, fade = 0 }: Impact, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  if (!tuning.sure || world.crystals.length === 0 || splash <= 0) return;
  arena.crystals.all.forEach(({ thing, x, z, radius }, i) => {
    if (world.crystals[i].hp <= 0 || Math.hypot(x - at.x, z - at.z) > area + radius) return;
    const far = Math.min(...arena.solids.flatMap((s) => (s.thing === thing && at.y < s.height + area ? [gap(s, at.x, at.z)] : [])));
    if (far <= area) crack(world, i, splash * (1 - fade * (far / (area || 1))), by, arena, tuning, events);
  });
}

/** So far from its middle to its edge a cone looks for crystals. */
const SIDE = 0.6;

/** What comes out of the front of a car reaches the crystals in its middle and to both sides of that. Each of them suffers once. */
export function sweepCrystals(world: World, c: CarState, { x, y, z }: Point, { range, angle }: ConeSkill, amount: number, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  if (!tuning.sure || world.crystals.length === 0) return;
  const met = new Set<number>();
  for (const side of [0, -SIDE, SIDE]) {
    const way = aimOf(c.aimYaw + side * angle, c.aimPitch);
    const d = castRay(arena, x, y, z, way.x, way.y, way.z, range);
    const solid = d < Infinity ? solidAt(arena, x + way.x * d, y + way.y * d, z + way.z * d) : null;
    const i = solid ? crystalOf(arena, solid) : -1;
    if (i >= 0) met.add(i);
  }
  for (const i of met) crack(world, i, amount, c.id, arena, tuning, events);
}

/** A car has run into something solid at this speed. Returns whether it gives way: then it was a crystal, and that is broken now. */
export function runInto(world: World, c: CarState, solid: Solid, speed: number, arena: Arena, tuning: Tuning, events: SimEvent[]): boolean {
  const i = world.crystals.length > 0 ? crystalOf(arena, solid) : -1;
  if (i < 0) return false;
  if (world.crystals[i].hp <= 0) return true; // another part of it, or another car, was first
  if (!tuning.sure && c.id !== tuning.self) return false; // where the others drive is a guess
  const { ram, keep } = arena.crystals;
  if (!crack(world, i, ram * (speed - tuning.handling.ramMinSpeed) * tuning.cars[c.model].mass, c.id, arena, tuning, events)) return false;
  c.vx *= keep;
  c.vz *= keep;
  return true;
}

/** It needs so much more room than it takes, metres. */
const ROOM = 0.6;

/** Broken ones grow back when their time is over and nothing is in their place. When that is, only the server knows. */
export function stepCrystals(world: World, arena: Arena, tuning: Tuning): void {
  if (!tuning.sure) return;
  world.crystals.forEach((state, i) => {
    if (state.hp > 0 || --state.back > 0) return;
    state.back = 0;
    const { x, z, radius, hp } = arena.crystals.all[i];
    const near = (o: { x: number; z: number }, room: number) => Math.hypot(o.x - x, o.z - z) < radius + room + ROOM;
    if (world.cars.some((c) => c.alive && near(c, tuning.cars[c.model].radius)) || world.items.some((o) => near(o, 1)) || world.mines.some((m) => near(m, 0))) return;
    state.hp = hp;
  });
}
