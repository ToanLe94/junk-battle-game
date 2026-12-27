import { groundAt, type Arena } from './arena';
import { createBot, driveBot, type BotMode, type BotState } from './bots';
import { createCar, neutralInput, repair, sanitizeInput, stepCar, type CarInput, type CarState } from './car';
import { collideCars, stepPairs, type RamPair } from './collide';
import { knockOuts } from './damage';
import { stepEffects } from './effects';
import type { SimEvent } from './events';
import { stepItems, type Item } from './items';
import { stepMines, type Mine } from './mines';
import { settleDash } from './moves';
import { stepProjectiles, type Projectile } from './projectiles';
import type { RngState } from './rng';
import { stepSkills } from './skills';
import type { Tuning } from './tuning';
import { placeCar, stepUnstick } from './unstick';

/** The whole simulation state. Plain data, so it can be saved, compared and sent as JSON. */
export interface World extends RngState {
  tick: number;
  /** A car's id is its place in this list. */
  cars: CarState[];
  /** One entry per car; null means a person drives it. */
  bots: (BotState | null)[];
  botMode: BotMode;
  projectiles: Projectile[];
  mines: Mine[];
  /** Cars that rammed each other a moment ago. */
  pairs: RamPair[];
  /** For the next shot or mine. */
  nextId: number;
  /** Falling, or waiting for somebody to pick them up. */
  items: Item[];
  /** Ticks until the next ones fall. 0: none ever do. */
  dropTime: number;
  /** The kinds that are still to come before every kind has had its turn. */
  bag: number[];
  nextItem: number;
  /** Radius of the shrinking dome. Stays at the arena's edge until milestone 4. */
  domeRadius: number;
}

/** `models` holds one car model per car. The first `people` cars are driven by people, the rest by bots. `drops`: do items fall? */
export function createWorld(
  arena: Arena, tuning: Tuning, seed: number, models: number[], people = 1, botMode: BotMode = 'roam', drops = true,
): World {
  const { spawns } = arena;
  return {
    tick: 0,
    rngState: seed | 0,
    cars: models.map((model, i) => {
      const spawn = spawns[Math.floor((i * spawns.length) / models.length) % spawns.length]; // spread out evenly
      const car = createCar(i, model, tuning, spawn.x, spawn.z, spawn.yaw);
      car.y = groundAt(arena, spawn.x, spawn.z, 0, tuning.handling.stepUpHeight).y;
      return car;
    }),
    bots: models.map((_, i) => (i < people ? null : createBot())),
    botMode,
    projectiles: [],
    mines: [],
    pairs: [],
    nextId: 1,
    items: [],
    dropTime: drops ? tuning.drops.first : 0,
    bag: [],
    nextItem: 1,
    domeRadius: arena.radius,
  };
}

/** Advance one tick. `inputs[i]` drives car `i`; bots ignore it. Returns what happened, for the view. */
export function stepWorld(world: World, inputs: (CarInput | undefined)[], arena: Arena, tuning: Tuning): SimEvent[] {
  const events: SimEvent[] = [];
  const { cars, bots } = world;
  const used = cars.map((c, i) => {
    const bot = bots[i];
    const input = inputs[i];
    if (!c.alive || (!bot && !input)) return neutralInput(c.aimYaw, c.aimPitch);
    return bot ? driveBot(bot, c, world, arena, tuning) : sanitizeInput(input!);
  });
  /** Nobody leaves or joins before the end of the tick. */
  const living = cars.filter((c) => c.alive);

  // Driving
  for (const c of living) stepCar(c, used[c.id], arena, tuning, events);
  living.forEach((a, i) => {
    for (const b of living.slice(i + 1)) collideCars(a, b, world.pairs, tuning, events);
  });
  world.pairs = stepPairs(world.pairs);
  for (const c of living) {
    settleDash(c, tuning);
    stepUnstick(c, used[c.id], cars, arena, world.domeRadius, tuning, events);
  }

  // Fighting. What was there before counts down first, so whatever starts on this tick lasts its full time.
  for (const c of living) stepEffects(c, tuning.rules);
  stepItems(world, arena, tuning, events);
  stepMines(world, arena, tuning, events);
  for (const c of living) stepSkills(world, c, used[c.id], arena, tuning, events);
  stepProjectiles(world, arena, tuning, events);

  // Coming and going
  for (const c of cars) {
    if (!c.alive && --c.respawnTime <= 0) respawn(c, cars, arena, tuning, events);
  }
  knockOuts(cars, tuning, events);

  world.tick++;
  return events;
}

/** Test track only: a new car at the spawn point farthest from everybody else. */
function respawn(c: CarState, cars: CarState[], arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const others = cars.filter((o) => o.alive);
  const room = (s: { x: number; z: number }) => Math.min(...others.map((o) => Math.hypot(o.x - s.x, o.z - s.z)));
  const { x, z, yaw } = arena.spawns.reduce((best, s) => (room(s) > room(best) ? s : best));
  placeCar(c, { x, y: groundAt(arena, x, z, 0, tuning.handling.stepUpHeight).y, z, yaw });
  c.aimYaw = yaw;
  c.aimPitch = 0;
  repair(c, tuning);
  c.alive = true;
  events.push({ type: 'respawn', car: c.id });
}
