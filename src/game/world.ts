import { groundAt, levelAt, type Arena } from './arena';
import { createBot, driveBot, type BotMode, type BotState } from './bots';
import { createCar, neutralInput, repair, sanitizeInput, stepCar, type CarInput, type CarState } from './car';
import { collideCars, stepPairs, type RamPair } from './collide';
import { dropOuts, knockOuts, scald, stepBurn } from './damage';
import { stepEffects } from './effects';
import type { SimEvent } from './events';
import { stepItems, type Item } from './items';
import { stepMines, type Mine } from './mines';
import { stepPools, type Pool } from './pools';
import { stepDooms } from './powers';
import { stepProjectiles, type Projectile } from './projectiles';
import type { RngState } from './rng';
import { stepSkills } from './skills';
import type { Tuning } from './tuning';
import { findFreeSpot, placeCar, stepUnstick } from './unstick';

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
  /** Traps on the ground, and what fast cars leave behind them. */
  pools: Pool[];
  /** Cars that rammed each other a moment ago. */
  pairs: RamPair[];
  /** Falling, or waiting for somebody to pick them up, or to drive into them. */
  items: Item[];
  /** Ticks until the next ones fall. 0: none ever do. */
  dropTime: number;
  /** The kinds that are still to come before every kind has had its turn. */
  bag: number[];
  /** The same two for the traps from the sky. */
  hazardTime: number;
  hazardBag: number[];
  /** And for the items that strike everybody else. */
  powerTime: number;
  powerBag: number[];
  nextItem: number;
  /** Radius of the shrinking dome. Stays at the arena's edge until milestone 4. */
  domeRadius: number;
}

/** How high a car stands that is put down at a spot: on the ground, and not on top of anything. */
export const standAt = (arena: Arena, x: number, z: number, { handling }: Tuning): number => groundAt(arena, x, z, levelAt(arena, x, z), handling.stepUpHeight).y;

/** `models` holds one car model per car. The first `people` cars are driven by people, the rest by bots. `drops`: do items fall? */
export function createWorld(
  arena: Arena, tuning: Tuning, seed: number, models: number[], people = 1, botMode: BotMode = 'roam', drops = true,
): World {
  const { spawns } = arena;
  const cars: CarState[] = [];
  models.forEach((model, i) => {
    const at = Math.floor((i * spawns.length) / models.length) % spawns.length; // spread out evenly
    const spawn = spawns[at];
    const car = createCar(i, model, tuning, spawn.x, spawn.z, spawn.yaw);
    car.y = standAt(arena, spawn.x, spawn.z, tuning);
    // More cars than places (bots for a test): the next one at the same place moves over to the nearest free spot.
    const spot = i > 0 && Math.floor(((i - 1) * spawns.length) / models.length) === at ? findFreeSpot(car, cars, arena, arena.radius, tuning) : null;
    if (spot) placeCar(car, spot);
    car.teleports = 0;
    cars.push(car);
  });
  return {
    tick: 0,
    rngState: seed | 0,
    cars,
    bots: models.map((_, i) => (i < people ? null : createBot())),
    botMode,
    projectiles: [],
    mines: [],
    pools: [],
    pairs: [],
    items: [],
    dropTime: drops ? tuning.drops.first : 0,
    bag: [],
    hazardTime: drops ? tuning.hazardRules.first : 0,
    hazardBag: [],
    powerTime: drops ? tuning.powerRules.first : 0,
    powerBag: [],
    nextItem: 1,
    domeRadius: arena.radius,
  };
}

/** Advance one tick. `inputs[i]` drives car `i`; bots ignore it. Returns what happened, for the view. */
export const stepWorld = (world: World, inputs: (CarInput | undefined)[], arena: Arena, tuning: Tuning): SimEvent[] =>
  advance(world, chooseInputs(world, inputs, arena, tuning), arena, tuning);

/** What every car does in the next tick: the bots make up their minds, and what people send is checked. */
export function chooseInputs(world: World, inputs: (CarInput | undefined)[], arena: Arena, tuning: Tuning): CarInput[] {
  return world.cars.map((c, i) => {
    const bot = world.bots[i];
    const input = inputs[i];
    if (!c.alive || (!bot && !input)) return neutralInput(c.aimYaw, c.aimPitch);
    return bot ? driveBot(bot, c, world, arena, tuning) : sanitizeInput(input!);
  });
}

/** The tick itself, with one input for every car. */
export function advance(world: World, used: CarInput[], arena: Arena, tuning: Tuning): SimEvent[] {
  const events: SimEvent[] = [];
  const { cars } = world;
  /** Nobody leaves or joins before the end of the tick. */
  const living = cars.filter((c) => c.alive);

  // Driving
  for (const c of living) stepCar(c, used[c.id], arena, tuning, events);
  living.forEach((a, i) => {
    for (const b of living.slice(i + 1)) collideCars(a, b, world.pairs, tuning, events, arena.abyss);
  });
  world.pairs = stepPairs(world.pairs);
  for (const c of living) stepUnstick(c, used[c.id], cars, arena, world.domeRadius, tuning, events);

  // Fighting. What was there before counts down first, so whatever starts on this tick lasts its full time.
  for (const c of living) {
    stepEffects(c, tuning.rules);
    stepBurn(c, world.tick, tuning, events);
    scald(c, arena, tuning);
  }
  stepDooms(world, tuning, events);
  stepItems(world, arena, tuning, events);
  stepMines(world, arena, tuning, events);
  stepPools(world, arena, tuning, events);
  for (const c of living) stepSkills(world, c, used[c.id], arena, tuning, events);
  stepProjectiles(world, arena, tuning, events);

  // Coming and going
  for (const c of cars) {
    if (!c.alive && --c.respawnTime <= 0) respawn(c, cars, arena, tuning, events);
  }
  if (arena.abyss) dropOuts(cars, tuning, events);
  knockOuts(cars, tuning, events);

  world.tick++;
  return events;
}

/** Test track only: a new car at the spawn point farthest from everybody else. */
function respawn(c: CarState, cars: CarState[], arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const others = cars.filter((o) => o.alive);
  const room = (s: { x: number; z: number }) => Math.min(...others.map((o) => Math.hypot(o.x - s.x, o.z - s.z)));
  const { x, z, yaw } = arena.spawns.reduce((best, s) => (room(s) > room(best) ? s : best));
  placeCar(c, { x, y: standAt(arena, x, z, tuning), z, yaw });
  c.aimYaw = yaw;
  c.aimPitch = 0;
  repair(c, tuning);
  c.alive = true;
  events.push({ type: 'respawn', car: c.id });
}
