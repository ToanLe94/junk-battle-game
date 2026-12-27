import { castRay, march, type Arena } from './arena';
import { groundSpeed, neutralInput, type CarInput, type CarState } from './car';
import { has, stuck } from './effects';
import { DT, clamp, lerp, wrapAngle } from './math';
import { muzzleHeight } from './projectiles';
import { nextRandom } from './rng';
import { skillIn } from './skills';
import { ATTACK, DEFENSE, MOVE, type GunSkill, type HurlSkill, type Tuning } from './tuning';
import type { World } from './world';

// Drivers for the test track. They get no more than a player: what is in plain sight, and the same input.
// Opponents that know about the dome are for milestone 4.

/** `still` is there to be shot at, `roam` drives around, `fight` hits back: with its skills, or by ramming when it has none. */
export type BotMode = 'still' | 'roam' | 'fight';

export interface BotState {
  /** Where it is driving to. */
  targetX: number;
  targetZ: number;
  /** The way to go right now: at the target, or past whatever stands in front of it. A yaw. */
  way: number;
  /** Free metres in front of it, the way it is moving. */
  room: number;
  /** Ticks left to drive towards the current target. */
  patience: number;
  /** Ticks left backing away from an obstacle. */
  reverse: number;
  /** Ticks spent almost standing still. */
  slow: number;
  /** The car it is after, or -1, and the ticks it has had it in sight. */
  enemy: number;
  seen: number;
  /** How far off it is aiming, radians. */
  error: number;
  /** Ticks it wants to stay hidden this time. */
  hide: number;
  /** The id of the item it is driving to, or -1, and of the last one it has made up its mind about. */
  item: number;
  news: number;
}

export const createBot = (): BotState => ({
  targetX: 0, targetZ: 0, way: 0, room: 0, patience: 0, reverse: 0, slow: 0, enemy: -1, seen: 0, error: 0, hide: 0, item: -1, news: 0,
});

const ARRIVED = 6;
const PATIENCE = 60 * 8;
const TRIES = 5;
/** Ticks between two looks around. */
const LOOK = 12;
/** It looks this many metres ahead for a free way, straight on first and then further and further to the sides. */
const AHEAD = 14;
const DETOURS = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.5, -1.5];
/** It looks along the ground in steps this long. With longer ones it would take a ramp for a wall. */
const STRIDE = 0.5;
/** It brakes down to this speed (m/s) for something it would reach within so many seconds. */
const SLOW = 8;
const CAREFUL = 0.7;

// How good it is at fighting. Lower the error or the reaction time for a harder one.
const SIGHT = 80;
/** Ticks before it fires at somebody it has just seen. */
const REACTION = 30;
/** Radians at most, usually less. */
const AIM_ERROR = 0.13;
/** Radians per second. */
const TURRET_SPEED = 3;
/** It circles its enemy at this distance, and thinks of a new place every so many ticks. */
const RING = { near: 9, far: 20, patience: 150 };
/** It fires for part of every few seconds, which leaves gaps to come closer in. */
const BURST = { on: 180, of: 300 };
/** The share of the items it goes for, and only those within this many metres. The rest are left to the others. */
const GREED = { share: 0.5, distance: 60 };

/** What it shoots with right now, if anything. */
function gunOf(c: CarState, tuning: Tuning): GunSkill | HurlSkill | null {
  const skill = skillIn(c, ATTACK, tuning);
  return skill?.template === 'gun' || skill?.template === 'hurl' ? skill : null;
}

export function driveBot(bot: BotState, c: CarState, world: World, arena: Arena, tuning: Tuning): CarInput {
  const input = neutralInput(c.aimYaw, c.aimPitch);
  if (world.botMode === 'still') return input;
  const enemy = world.botMode === 'fight' ? lookAround(bot, c, world, arena, tuning) : null;
  if (world.botMode === 'fight') watchItems(bot, c, world);
  if (enemy) fight(bot, c, enemy, input, world, tuning);
  if (has(c, 'stealth')) hide(bot, c, input, world);
  drive(bot, c, enemy, input, world, arena, tuning);
  return input;
}

// --- driving ---

/** Somewhere around the enemy, or anywhere. */
function pickTarget(bot: BotState, c: CarState, enemy: CarState | null, world: World, arena: Arena): void {
  for (let i = 0; i < TRIES; i++) {
    const a = nextRandom(world) * 2 * Math.PI;
    const r = enemy ? lerp(RING.near, RING.far, nextRandom(world)) : Math.sqrt(nextRandom(world)) * (arena.radius - 8);
    bot.targetX = (enemy?.x ?? 0) + r * Math.sin(a);
    bot.targetZ = (enemy?.z ?? 0) + r * Math.cos(a);
    if (Math.hypot(bot.targetX - c.x, bot.targetZ - c.z) > 2 * ARRIVED && Math.hypot(bot.targetX, bot.targetZ) < arena.radius - 6) break;
  }
  bot.patience = enemy ? RING.patience : PATIENCE;
}

/** Make up its mind about every new item once, and forget the one it wanted when it is gone. */
function watchItems(bot: BotState, c: CarState, world: World): void {
  if (bot.item >= 0 && !world.items.some((i) => i.id === bot.item)) {
    bot.item = -1;
    bot.patience = 0;
  }
  for (const { id, x, z } of world.items) {
    if (id <= bot.news) continue;
    bot.news = id;
    if (nextRandom(world) >= GREED.share || Math.hypot(x - c.x, z - c.z) > GREED.distance || has(c, 'stealth')) continue;
    Object.assign(bot, { item: id, targetX: x, targetZ: z });
  }
}

/** The first direction that is free, starting with the one that needs the least turning. */
function wayTo(bot: BotState, c: CarState, arena: Arena, tuning: Tuning): number {
  const { stepUpHeight, bodyHeight } = tuning.handling;
  const straight = Math.atan2(bot.targetX - c.x, bot.targetZ - c.z);
  const ahead = Math.min(AHEAD, Math.hypot(bot.targetX - c.x, bot.targetZ - c.z));
  const side = wrapAngle(c.yaw - straight) < 0 ? -1 : 1;
  const free = DETOURS.find((turn) =>
    march(arena, c, straight + side * turn, ahead, tuning.cars[c.model].radius, stepUpHeight, bodyHeight, STRIDE).distance > ahead - 1);
  return straight + side * (free ?? 0);
}

function drive(bot: BotState, c: CarState, enemy: CarState | null, input: CarInput, world: World, arena: Arena, tuning: Tuning): void {
  if (bot.item >= 0) {
    bot.patience = 1; // until it is gone
  } else if (enemy && !gunOf(c, tuning)) {
    // Nothing to shoot with: run the enemy over.
    bot.targetX = enemy.x;
    bot.targetZ = enemy.z;
    bot.patience = 1;
  } else if (bot.patience <= 0 || Math.hypot(bot.targetX - c.x, bot.targetZ - c.z) < ARRIVED) {
    pickTarget(bot, c, enemy, world, arena);
    bot.way = wayTo(bot, c, arena, tuning);
  }
  bot.patience--;
  const speed = groundSpeed(c);
  if ((world.tick + c.id) % LOOK === 0) {
    bot.way = wayTo(bot, c, arena, tuning);
    const { stepUpHeight, bodyHeight } = tuning.handling;
    bot.room = march(arena, c, Math.atan2(c.vx, c.vz), AHEAD, tuning.cars[c.model].radius, stepUpHeight, bodyHeight, STRIDE).distance;
  }

  const off = wrapAngle(bot.way - c.yaw);
  if (!enemy) {
    input.aimYaw = bot.way;
    input.aimPitch = 0;
  }
  input.throttle = Math.abs(off) > 2 ? 0.6 : 1;
  // Slow down for an item it would otherwise drive circles around.
  if (bot.item >= 0 && Math.abs(off) > 0.4 && speed > 7 && Math.hypot(bot.targetX - c.x, bot.targetZ - c.z) < 14) input.throttle = 0;
  // Something is in front of it, and it will not get around that at this speed.
  if (Math.abs(off) > 0.2 && speed > SLOW && bot.room < Math.min(AHEAD, speed * CAREFUL)) input.throttle = -1;
  input.steer = clamp(off * 2, -1, 1);
  input.drift = Math.abs(off) > 0.9 && speed > 9;

  bot.slow = speed < 1 && c.grounded && !stuck(c) ? bot.slow + 1 : 0;
  if (bot.slow === 180) input.unstick = true;
  if (bot.slow % 60 === 30 && bot.reverse <= 0) bot.reverse = 48;
  if (bot.reverse <= 0) return;
  bot.reverse--;
  if (bot.reverse === 0) bot.patience = 0; // that way is blocked: go somewhere else
  input.throttle = -1;
  input.steer = off > 0 ? -1 : 1;
  input.drift = false;
}

// --- fighting ---

/** The nearest car in plain sight, or null. */
function lookAround(bot: BotState, c: CarState, world: World, arena: Arena, tuning: Tuning): CarState | null {
  if ((world.tick + c.id) % LOOK === 0) {
    const found = world.cars
      .filter((o) => o !== c && visible(o) && Math.hypot(o.x - c.x, o.z - c.z) < SIGHT)
      .sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))
      .find((o) => inSight(c, o, arena, tuning));
    const id = found?.id ?? -1;
    if (id !== bot.enemy) {
      bot.enemy = id;
      bot.seen = 0;
      bot.patience = 0;
    }
    bot.error = (nextRandom(world) + nextRandom(world) - 1) * AIM_ERROR; // small errors are the most common
  }
  const enemy = bot.enemy >= 0 ? world.cars[bot.enemy] : null;
  if (!enemy || !visible(enemy)) return null;
  bot.seen++;
  return enemy;
}

const visible = (c: CarState): boolean => c.alive && !has(c, 'stealth');

function inSight(c: CarState, o: CarState, arena: Arena, tuning: Tuning): boolean {
  const eye = c.y + muzzleHeight(tuning.cars[c.model]);
  const dx = o.x - c.x;
  const dy = o.y + tuning.cars[o.model].size.height / 2 - eye;
  const dz = o.z - c.z;
  const d = Math.hypot(dx, dy, dz) || 1;
  return castRay(arena, c.x, eye, c.z, dx / d, dy / d, dz / d, d) === Infinity;
}

/** Skills go off on a new press, so the buttons are tapped, not held. */
const tapping = (world: World): boolean => world.tick % 10 < 5;

function fight(bot: BotState, c: CarState, enemy: CarState, input: CarInput, world: World, tuning: Tuning): void {
  const spec = tuning.cars[c.model];
  const gun = gunOf(c, tuning);
  const dx = enemy.x - c.x;
  const dz = enemy.z - c.z;
  const distance = Math.hypot(dx, dz);

  // Aim at where the enemy will be, a little off, and no faster than a hand can.
  const flight = gun ? distance / gun.speed : 0;
  const yaw = Math.atan2(dx + enemy.vx * flight, dz + enemy.vz * flight) + bot.error;
  const pitch = Math.atan2(enemy.y + tuning.cars[enemy.model].size.height / 2 - c.y - muzzleHeight(spec), distance);
  const off = wrapAngle(yaw - c.aimYaw);
  const step = TURRET_SPEED * DT;
  input.aimYaw = wrapAngle(c.aimYaw + clamp(off, -step, step));
  input.aimPitch = c.aimPitch + clamp(pitch - c.aimPitch, -step, step);

  const inRange = !!gun && distance < gun.range * 0.9;
  const inBurst = (world.tick + c.id * 70) % BURST.of < BURST.on;
  input.attack = inRange && inBurst && bot.seen > REACTION && Math.abs(off) < 0.2;

  if (!tapping(world)) return;
  const behind = Math.abs(wrapAngle(Math.atan2(dx, dz) - c.yaw)) > 2.3;
  const health = c.hp / spec.hp;
  const justHurt = c.hitTime > tuning.rules.creditTime - 20;
  input.trap = behind && distance > 4 && distance < 20;
  input.defense = justHurt && (health < 0.7 || c.slots[DEFENSE].boost > 0);
  input.move = justHurt && health < 0.45;
}

/** Slip away for a few seconds, then come back. */
function hide(bot: BotState, c: CarState, input: CarInput, world: World): void {
  const { active } = c.slots[MOVE];
  if (active <= 1) {
    bot.hide = Math.round(120 + 120 * nextRandom(world));
    bot.patience = 0;
  }
  input.move = active > bot.hide && tapping(world);
}
