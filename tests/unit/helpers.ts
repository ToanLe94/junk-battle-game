import { buildArena, type Arena, type ArenaData } from '../../src/game/arena';
import { createCar, groundSpeed, neutralInput, stepCar, type CarInput, type CarState } from '../../src/game/car';
import type { SimEvent } from '../../src/game/events';
import { nextRandom } from '../../src/game/rng';
import { buildTuning } from '../../src/game/tuning';
import { createWorld, stepWorld, type World } from '../../src/game/world';

export const tuning = buildTuning();
export const track = buildArena('testTrack');
export const moon = buildArena('moon');

/** Endless flat ground, plus whatever obstacles the test needs. */
export function openField(solids: ArenaData['solids'] = [], gravity = 20): Arena {
  return buildArena('open', {
    name: 'open',
    gravity: { value: gravity, min: 0, max: 100, step: 1 },
    radius: 1e9,
    spawn: { count: 1, radius: 0 },
    bowls: [],
    solids,
  });
}
export const flat = openField();

/** One car of each class: Bồn Cầu, Lavabo, Tủ Lạnh. */
export const ONE_PER_CLASS = [0, 1, 4];
export const ALL_CARS = tuning.cars.map((_, i) => i);

export const spec = (c: CarState) => tuning.cars[c.model];

export function step(c: CarState, input: Partial<CarInput>, arena: Arena = flat): SimEvent[] {
  const events: SimEvent[] = [];
  stepCar(c, { ...neutralInput(), ...input }, arena, tuning, events);
  return events;
}

export function drive(c: CarState, input: Partial<CarInput>, seconds: number, arena: Arena = flat): CarState {
  for (let i = 0; i < Math.round(seconds * 60); i++) step(c, input, arena);
  return c;
}

export const newCar = (model: number, x = 0, z = 0, yaw = 0): CarState => createCar(0, model, tuning, x, z, yaw);

/** A car already at full speed, heading for +z. */
export const atTopSpeed = (model: number): CarState => drive(newCar(model), { throttle: 1 }, 6);

/** Seconds until `done` is true, or Infinity after `limit`. */
export function timeUntil(done: () => boolean, tick: () => void, limit = 10): number {
  for (let i = 0; i <= limit * 60; i++) {
    if (done()) return i / 60;
    tick();
  }
  return Infinity;
}

/** Radius of the circle a car is driving, averaged over two seconds. */
export function turnRadius(c: CarState, input: () => Partial<CarInput>): number {
  const yaw = c.yaw;
  let path = 0;
  for (let i = 0; i < 120; i++) {
    step(c, input());
    path += groundSpeed(c) / 60;
  }
  return path / Math.abs(c.yaw - yaw);
}

/** A source of random numbers that gives the same sequence every run. */
export function random(seed: number): () => number {
  const s = { rngState: seed };
  return () => nextRandom(s);
}

// --- a small stage: cars driven by people on open ground ---

export type Buttons = Partial<CarInput> | undefined;

export class Stage {
  readonly world: World;
  readonly events: SimEvent[] = [];

  /** Every car: [model, x, z, yaw]. */
  constructor(cars: [model: number, x: number, z: number, yaw?: number][], private readonly arena: Arena = flat) {
    this.world = createWorld(arena, tuning, 1, cars.map(([m]) => m), cars.length);
    cars.forEach(([, x, z, yaw = 0], i) => Object.assign(this.car(i), { x, z, yaw, y: 0, aimYaw: yaw }));
  }

  car(i: number): CarState {
    return this.world.cars[i];
  }

  /** Run this many ticks with the same buttons. `aim` stays where it was unless given. Returns what happened. */
  run(count: number, ...buttons: Buttons[]): SimEvent[] {
    const now: SimEvent[] = [];
    for (let i = 0; i < count; i++) {
      const inputs = this.world.cars.map((c, k) => ({ ...neutralInput(c.aimYaw, c.aimPitch), ...buttons[k] }));
      now.push(...stepWorld(this.world, inputs, this.arena, tuning));
    }
    this.events.push(...now);
    return now;
  }

  /** Press a button for one tick, then let go of it for one tick. */
  tap(i: number, button: 'attack' | 'trap' | 'defense' | 'move'): SimEvent[] {
    const buttons: Buttons[] = [];
    buttons[i] = { [button]: true };
    return [...this.run(1, ...buttons), ...this.run(1)];
  }
}

export const count = (events: SimEvent[], type: SimEvent['type']) => events.filter((e) => e.type === type).length;
/** Point car `i` at the middle of car `j`. */
export function aimAt(s: Stage, i: number, j: number): void {
  const a = s.car(i);
  const b = s.car(j);
  a.aimYaw = Math.atan2(b.x - a.x, b.z - a.z);
  a.aimPitch = Math.atan2(b.y + spec(b).size.height / 2 - a.y - spec(a).size.height + 0.25, Math.hypot(b.x - a.x, b.z - a.z));
}
