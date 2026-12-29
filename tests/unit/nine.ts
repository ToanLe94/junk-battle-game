import type { CarState } from '../../src/game/car';
import type { SimEvent } from '../../src/game/events';
import type { Skill, SlotName } from '../../src/game/tuning';
import { Stage, flat, spec, tuning } from './helpers';
import type { ShapeName } from './paper';
import type { Show } from './show';

// The nine cars whose kits come from the user's document (Mockup-References/Cars/Define-Skills-9-Cars.docx), for the tests of what
// they do, look and sound like. Bồn Cầu has tests of its own: effects.test.ts and sounds.test.ts.

export const model = (id: string): number => tuning.cars.findIndex((c) => c.id === id);
export const [TOILET, LAVABO, PAN, BOARD, FRIDGE, WASHER, MICROWAVE, TOASTER, COOKER, BLENDER] =
  ['toilet', 'lavabo', 'pan', 'choppingBoard', 'refrigerator', 'washingMachine', 'microwave', 'toaster', 'riceCooker', 'blender'].map(model);

/** [the name of a car, its index], for `it.each`. */
export const NINE = tuning.cars.flatMap(({ id, name }, i) => (id === 'toilet' ? [] : [[name, i] as const]));

/** What each car fires: a copy of one of these for every shot. */
export const SHOTS: Record<string, readonly ShapeName[]> = {
  lavabo: ['drop'], pan: ['egg'], choppingBoard: ['knife'], refrigerator: ['fish', 'chicken'], washingMachine: ['bundle', 'soap'],
  microwave: ['bolt'], toaster: ['toast'], riceCooker: ['rice'], blender: ['strawberry', 'banana', 'apple'],
};

/** The numbers of a skill of a car, with the item of this kind or without any. */
export function skillOf<T = Skill>(car: number, slot: number, kind = -1): T {
  const spec = tuning.cars[car];
  return (kind < 0 ? spec.kit![slot] : spec.boosted[kind]) as unknown as T;
}

// --- on the stage ---

/** Health a car has lost. */
export const lost = (s: Stage, i: number): number => spec(s.car(i)).hp - s.car(i).hp;
/** Put a car somewhere, standing still. */
export const pin = (s: Stage, i: number, x: number, z: number): CarState => Object.assign(s.car(i), { x, z, vx: 0, vz: 0 });
/** An item of this kind for car `i`. TRAP, DEFENSE and MOVE have the same number as their slot. */
export const boost = (s: Stage, i: number, kind: number): void => void Object.assign(s.car(i).slots[tuning.items[kind].slot], { boost: 1e6, kind, wait: 0 });

export type Others = [model: number, x: number, z: number, yaw?: number][];
/** Car 0 at the origin with an item of this kind (-1: without any), and the others. */
export function stage(m: number, kind: number, others: Others = [[TOILET, 60, 60]], arena = flat): Stage {
  const s = new Stage([[m, 0, 0], ...others], arena);
  if (kind >= 0) boost(s, 0, kind);
  return s;
}

/** One shot of car 1 at car 0 from this side of it, 14 m away. Returns what happened. */
export function shoot(s: Stage, yaw = 0, damage = 5): SimEvent[] {
  const [x, z] = [14 * Math.sin(yaw), 14 * Math.cos(yaw)];
  s.world.projectiles.push({
    id: 5000 + s.world.tick, owner: 1, model: TOILET, thing: -1, x, y: 1.5, z, dx: -x / 14, dy: 0, dz: -z / 14, speed: 120, flown: 0, left: 45,
    thickness: 0.3, damage, push: 0,
  });
  return s.run(12);
}

// --- in the pictures ---

/** The barrels of car 0 end this many metres further out than they do on the stage. */
export function longer(show: Show, by: number): Show {
  const [view] = show.views;
  const short = view.muzzles.bind(view);
  view.muzzles = (c, pose) => short(c, pose).map(({ x, y, z }) => ({ x: x + by * Math.sin(c.aimYaw), y, z: z + by * Math.cos(c.aimYaw) }));
  return show;
}

/** A picture on the tick, and one between two ticks: there the cars are still on their way. */
export const LAGS = [0, 1 / 144];
export const apart = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const BUTTONS: readonly SlotName[] = ['attack', 'trap', 'defense', 'move'];
