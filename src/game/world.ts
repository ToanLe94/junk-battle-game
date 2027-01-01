import type { Arena } from './arena';
import { createBot, driveBot, type BotMode, type BotState } from './bots';
import { createCar, neutralInput, repair, sanitizeInput, stepCar, type CarInput, type CarState } from './car';
import { collideCars, stepPairs, type RamPair } from './collide';
import { runInto, standing, stepCrystals, wholeCrystals, type CrystalState } from './crystals';
import { dropOuts, knockOuts, scald, stepBurn } from './damage';
import { stepDome } from './dome';
import { stepEffects } from './effects';
import type { SimEvent } from './events';
import { stepSwap } from './gear';
import { stepItems, type Item } from './items';
import { stepMines, type Mine } from './mines';
import { stepPools, type Pool } from './pools';
import { stepDooms } from './powers';
import { stepProjectiles, type Projectile } from './projectiles';
import type { RngState } from './rng';
import { comeBack, createMatch, isLocked, type MatchState } from './rounds';
import { stepSkills } from './skills';
import { standAt, takePlaces } from './start';
import type { Tuning } from './tuning';
import { placeCar, stepUnstick } from './unstick';

export { standAt };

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
  /** How whole each of the crystals of the arena is, in the order of those. */
  crystals: CrystalState[];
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
  /** For weapons, health and armour: the bag is for the weapons. */
  supplyTime: number;
  supplyBag: number[];
  /** And for the golden ones. */
  goldTime: number;
  goldBag: number[];
  nextItem: number;
  /** Radius of the dome around the middle that the arena gives it. As long as there is none it reaches around everything. */
  domeRadius: number;
  /** Rounds and points, or null for practice: then whoever is out just comes back. */
  match: MatchState | null;
}

/**
 * `models` holds one car model per car. The first `people` cars are driven by people, the rest by bots. `drops`: do items
 * fall? `rounds`: is it a match? Then nothing begins before `referee` has been called.
 */
export function createWorld(
  arena: Arena, tuning: Tuning, seed: number, models: number[], people = 1, botMode: BotMode = 'roam', drops = true, rounds = false,
): World {
  const cars = models.map((model, i) => createCar(i, model, tuning, 0, 0, 0));
  takePlaces(cars, arena, tuning);
  for (const c of cars) c.teleports = 0;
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
    crystals: wholeCrystals(arena),
    items: [],
    dropTime: drops ? tuning.drops.first : 0,
    bag: [],
    hazardTime: drops ? tuning.hazardRules.first : 0,
    hazardBag: [],
    powerTime: drops ? tuning.powerRules.first : 0,
    powerBag: [],
    supplyTime: drops ? tuning.supplyRules.first : 0,
    supplyBag: [],
    goldTime: drops ? tuning.goldRules.first : 0,
    goldBag: [],
    nextItem: 1,
    domeRadius: arena.dome.sizes[0],
    match: rounds ? createMatch(cars.length, drops) : null,
  };
}

/** Advance one tick. `inputs[i]` drives car `i`; bots ignore it. Returns what happened, for the view. */
export const stepWorld = (world: World, inputs: (CarInput | undefined)[], arena: Arena, tuning: Tuning): SimEvent[] =>
  advance(world, chooseInputs(world, inputs, arena, tuning), arena, tuning);

/** What every car does in the next tick: the bots make up their minds, and what people send is checked. */
export function chooseInputs(world: World, inputs: (CarInput | undefined)[], whole: Arena, tuning: Tuning): CarInput[] {
  const arena = standing(whole, world.crystals);
  return world.cars.map((c, i) => {
    const bot = world.bots[i];
    const input = inputs[i];
    if (!c.alive || (!bot && !input)) return neutralInput(c.aimYaw, c.aimPitch);
    return bot ? driveBot(bot, c, world, arena, tuning) : sanitizeInput(input!);
  });
}

/** The tick itself, with one input for every car. What breaks in it is gone from the next one on, but for the car that has broken it. */
export function advance(world: World, used: CarInput[], whole: Arena, tuning: Tuning): SimEvent[] {
  const arena = standing(whole, world.crystals);
  const events: SimEvent[] = [];
  const { cars } = world;
  if (isLocked(world)) used = used.map(({ aimYaw, aimPitch }) => neutralInput(aimYaw, aimPitch));
  /** Nobody leaves or joins before the end of the tick. */
  const living = cars.filter((c) => c.alive);

  // Driving
  for (const c of living) stepCar(c, used[c.id], arena, tuning, events, (solid, speed) => runInto(world, c, solid, speed, arena, tuning, events));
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
  for (const c of living) stepSwap(world, c, used[c.id], arena, tuning, events);
  stepProjectiles(world, arena, tuning, events);
  stepDome(world, arena, tuning, events);
  stepCrystals(world, arena, tuning);

  // Coming and going
  if (comeBack(world)) for (const c of cars) {
    if (!c.alive && --c.respawnTime <= 0) respawn(c, cars, arena, tuning, events);
  }
  if (arena.abyss) dropOuts(cars, tuning, events);
  knockOuts(cars, arena, world.domeRadius, tuning, events);

  world.tick++;
  return events;
}

/** Practice, or nobody to play against: a new car at the spawn point farthest from everybody else. */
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
