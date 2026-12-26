import { buildArena, type Arena, type ArenaData } from '../../src/game/arena';
import { createCar, groundSpeed, neutralInput, stepCar, type CarInput, type CarState } from '../../src/game/car';
import type { SimEvent } from '../../src/game/events';
import { nextRandom } from '../../src/game/rng';
import { buildTuning } from '../../src/game/tuning';

export const tuning = buildTuning();
export const track = buildArena('testTrack');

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
