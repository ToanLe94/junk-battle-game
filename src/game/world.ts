import { groundAt, type Arena } from './arena';
import { createBot, driveBot, type BotState } from './bots';
import { createCar, neutralInput, sanitizeInput, stepCar, type CarInput, type CarState } from './car';
import { collideCars } from './collide';
import type { SimEvent } from './events';
import type { RngState } from './rng';
import type { Tuning } from './tuning';
import { stepUnstick } from './unstick';

/** The whole simulation state. Plain data, so it can be saved, compared and sent as JSON. */
export interface World extends RngState {
  tick: number;
  cars: CarState[];
  /** One entry per car; null means a person drives it. */
  bots: (BotState | null)[];
  /** Radius of the shrinking dome. Stays at the arena's edge until milestone 4. */
  domeRadius: number;
}

/** `models` holds one car model per car. The first `people` cars are driven by people, the rest by bots. */
export function createWorld(arena: Arena, tuning: Tuning, seed: number, models: number[], people = 1): World {
  return {
    tick: 0,
    rngState: seed | 0,
    cars: models.map((model, i) => {
      const spawn = arena.spawns[i % arena.spawns.length];
      const car = createCar(i, model, tuning, spawn.x, spawn.z, spawn.yaw);
      car.y = groundAt(arena, spawn.x, spawn.z, 0, tuning.handling.stepUpHeight).y;
      return car;
    }),
    bots: models.map((_, i) => (i < people ? null : createBot())),
    domeRadius: arena.radius,
  };
}

/** Advance one tick. `inputs[i]` drives car `i`; bots ignore it. Returns what happened, for the view. */
export function stepWorld(world: World, inputs: (CarInput | undefined)[], arena: Arena, tuning: Tuning): SimEvent[] {
  const events: SimEvent[] = [];
  const { cars, bots } = world;
  const used = cars.map((c, i) => {
    const bot = bots[i];
    if (bot) return driveBot(bot, c, arena, tuning, world);
    const input = inputs[i];
    return input ? sanitizeInput(input) : neutralInput(c.aimYaw, c.aimPitch);
  });

  cars.forEach((c, i) => {
    if (c.alive) stepCar(c, used[i], arena, tuning, events);
  });
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) collideCars(cars[i], cars[j], tuning, events);
  }
  cars.forEach((c, i) => {
    if (c.alive) stepUnstick(c, used[i], cars, arena, world.domeRadius, tuning, events);
  });

  world.tick++;
  return events;
}
