import { muzzleHeight } from './aim';
import { BOTTOM, castRay, firmAt, groundAt, levelAt, march, type Arena } from './arena';
import { groundSpeed, neutralInput, type CarInput, type CarState } from './car';
import { has, stuck } from './effects';
import { ready, skillIn } from './kit';
import { DT, clamp, lerp, wrapAngle } from './math';
import { nextRandom } from './rng';
import { nextStop } from './roads';
import { ATTACK, DEFENSE, MOVE, TRAP, type Tuning } from './tuning';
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
  /** Free metres in front of it, the way it is moving, and whether what comes then is an edge to fall from. */
  room: number;
  edge: boolean;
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
  /** Ticks its gun has been busy since it last held its fire, and the ticks it still holds it. */
  fired: number;
  rest: number;
  /** The id of the item it is driving to, or -1, and of the last one it has made up its mind about. */
  item: number;
  news: number;
}

export const createBot = (): BotState => ({
  targetX: 0, targetZ: 0, way: 0, room: 0, edge: false, patience: 0, reverse: 0, slow: 0, enemy: -1, seen: 0, error: 0, fired: 0, rest: 0,
  item: -1, news: 0,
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
/**
 * Above an abyss: it brakes in time for an edge, down to this speed (m/s), and counts so many seconds for noticing it. It drives to
 * places with so many metres of floor around them, and looks for one so many times.
 */
const BRINK = { slow: 4, notice: 0.3, around: 2.5, tries: 20 };

// How good it is at fighting. Lower the error or the reaction time for a harder one.
const SIGHT = 80;
/** Ticks before it fires at somebody it has just seen. */
const REACTION = 30;
/** Radians at most, usually less. */
const AIM_ERROR = 0.13;
/** Radians per second. */
const TURRET_SPEED = 3;
/**
 * It circles its enemy at this distance, and thinks of a new place every so many ticks. With a gun of which this share of the
 * range is less than that, it stays closer and thinks faster.
 */
const RING = { near: 9, far: 20, share: 0.5, patience: 150 };
/**
 * When its gun has been busy for so many ticks it holds its fire, for this share of that time, which leaves gaps to come closer in.
 * It goes by the gun and not by the clock, or a slow gun would lose nothing: that one would load while it waits.
 */
const BURST = { on: 180, rest: 2 / 3 };
/** It throws a mine from no nearer than this many metres, a mine or a trap from no further than this share of the range, and so many times worse than it shoots. */
const THROW = { near: 6, share: 0.8, error: 4 };
/** With less of its health than this it takes cover behind its shield, and runs. */
const WORRIED = 0.7;
const SCARED = 0.5;
/** It rushes at an enemy in front of it, radians to the side and metres away. */
const RUN_OVER = { off: 0.3, far: 25 };
/** It leaps at somebody who is further away than this. */
const LEAP = 15;
/** The share of the items it goes for, and only those within this many metres. The rest are left to the others. */
const GREED = { share: 0.5, distance: 60 };
/** It runs to an item that is further away than this. */
const RUN = 25;

/** What it shoots with right now: how far and how fast that is. null: it has nothing, and has to run people over. */
function gunOf(c: CarState, tuning: Tuning): { range: number; speed: number } | null {
  const skill = skillIn(c, ATTACK, tuning);
  if (skill?.template === 'cone') return { range: skill.range, speed: Infinity };
  return skill?.template === 'gun' || skill?.template === 'hurl' ? skill : null;
}

/**
 * What it could throw right now, if anything: a mine, or the shot that carries its trap. How fast and how far that flies, and
 * how near somebody may be. A trap is welcome right at its own wheels: it does nothing to the car that owns it.
 */
function throwOf(c: CarState, tuning: Tuning): { speed: number; range: number; near: number } | null {
  const skill = skillIn(c, TRAP, tuning);
  if (!skill || !ready(c.slots[TRAP])) return null;
  if (skill.template === 'mine') return { speed: skill.speed, range: skill.range, near: THROW.near };
  return skill.template === 'pool' ? { speed: tuning.rules.seedSpeed, range: tuning.rules.seedRange, near: 0 } : null;
}

export function driveBot(bot: BotState, c: CarState, world: World, arena: Arena, tuning: Tuning): CarInput {
  const input = neutralInput(c.aimYaw, c.aimPitch);
  if (world.botMode === 'still') return input;
  const enemy = world.botMode === 'fight' ? lookAround(bot, c, world, arena, tuning) : null;
  if (world.botMode === 'fight') watchItems(bot, c, world);
  if (enemy) fight(bot, c, enemy, input, world, tuning);
  drive(bot, c, enemy, input, world, arena, tuning);
  if (arena.abyss) mindTheEdge(bot, c, input, world, arena, tuning);
  if (has(c, 'fly')) flyOn(bot, c, input);
  return input;
}

// --- driving ---

/** While it flies its nose goes where it aims, so it is not steered but pushed: straight on its way. */
function flyOn(bot: BotState, c: CarState, input: CarInput): void {
  const off = bot.way - c.yaw;
  Object.assign(input, { throttle: Math.cos(off), steer: Math.sin(off), drift: false });
}

/** Somewhere around the enemy, or anywhere. */
function pickTarget(bot: BotState, c: CarState, enemy: CarState | null, world: World, arena: Arena, tuning: Tuning): void {
  const { range = Infinity } = gunOf(c, tuning) ?? {};
  const closer = Math.min(1, (range * RING.share) / RING.far);
  const { floors } = arena.roads ?? {};
  for (let i = 0; i < (arena.abyss ? BRINK.tries : TRIES); i++) {
    const floor = !enemy && floors ? floors[Math.floor(nextRandom(world) * floors.length)] : null;
    const around = enemy ?? floor ?? { x: 0, z: 0 };
    const a = nextRandom(world) * 2 * Math.PI;
    const r = enemy ? closer * lerp(RING.near, RING.far, nextRandom(world)) : Math.sqrt(nextRandom(world)) * (floor?.radius ?? arena.radius - 8);
    bot.targetX = around.x + r * Math.sin(a);
    bot.targetZ = around.z + r * Math.cos(a);
    const { targetX: x, targetZ: z } = bot;
    if (Math.hypot(x - c.x, z - c.z) > 2 * ARRIVED && Math.hypot(x, z) < arena.radius - 6 && firmAt(arena, x, z, levelAt(arena, x, z), BRINK.around)) break;
  }
  bot.patience = enemy ? Math.round(RING.patience * closer) : PATIENCE;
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
    if (nextRandom(world) >= GREED.share || Math.hypot(x - c.x, z - c.z) > GREED.distance) continue;
    Object.assign(bot, { item: id, targetX: x, targetZ: z });
  }
}

/**
 * The first direction that is free, starting with the one that needs the least turning. If none is, straight on, whatever is in the
 * way there. Above an abyss that could be nothing at all: there it takes the one that is free for longest.
 */
function wayTo(bot: BotState, c: CarState, arena: Arena, tuning: Tuning): number {
  const { stepUpHeight, bodyHeight } = tuning.handling;
  const { radius } = tuning.cars[c.model];
  const target = { x: bot.targetX, z: bot.targetZ };
  const stop = arena.roads ? nextStop(arena.roads, c, target, radius) : target;
  const straight = Math.atan2(stop.x - c.x, stop.z - c.z);
  const ahead = Math.min(AHEAD, Math.hypot(stop.x - c.x, stop.z - c.z));
  const side = wrapAngle(c.yaw - straight) < 0 ? -1 : 1;
  let [best, most] = [0, 0];
  for (const turn of DETOURS) {
    const { distance } = march(arena, c, straight + side * turn, ahead, radius, stepUpHeight, bodyHeight, STRIDE);
    if (distance > ahead - 1) return straight + side * turn;
    if (arena.abyss && distance > most + 1) [best, most] = [turn, distance];
  }
  return straight + side * best;
}

function drive(bot: BotState, c: CarState, enemy: CarState | null, input: CarInput, world: World, arena: Arena, tuning: Tuning): void {
  if (bot.item >= 0) {
    bot.patience = 1; // until it is gone
  } else if (enemy && (!gunOf(c, tuning) || has(c, 'rush'))) {
    // Nothing to shoot with, or already on its way: run the enemy over.
    bot.targetX = enemy.x;
    bot.targetZ = enemy.z;
    bot.patience = 1;
  } else if (bot.patience <= 0 || Math.hypot(bot.targetX - c.x, bot.targetZ - c.z) < ARRIVED) {
    pickTarget(bot, c, enemy, world, arena, tuning);
    bot.way = wayTo(bot, c, arena, tuning);
  }
  bot.patience--;
  const speed = groundSpeed(c);
  const { radius, brake } = tuning.cars[c.model];
  /** How far it still gets if it brakes as soon as it can. */
  const halt = speed ** 2 / (2 * brake) + speed * BRINK.notice;
  if ((world.tick + c.id) % LOOK === 0) {
    bot.way = wayTo(bot, c, arena, tuning);
    const { stepUpHeight, bodyHeight } = tuning.handling;
    const ahead = march(arena, c, Math.atan2(c.vx, c.vz), arena.abyss ? Math.max(AHEAD, halt) : AHEAD, radius, stepUpHeight, bodyHeight, STRIDE);
    bot.room = ahead.distance;
    bot.edge = ahead.edge;
  } else if (bot.edge) bot.room -= speed * DT;

  const off = wrapAngle(bot.way - c.yaw);
  if (!enemy) {
    input.aimYaw = bot.way;
    input.aimPitch = 0;
  }
  input.throttle = Math.abs(off) > 2 ? 0.6 : 1;
  if (bot.item >= 0) {
    const far = Math.hypot(bot.targetX - c.x, bot.targetZ - c.z);
    if (Math.abs(off) > 0.4 && speed > 7 && far < 14) input.throttle = 0; // it would drive circles around it
    if (Math.abs(off) < 0.2 && far > RUN) input.move ||= tapping(world); // be there before somebody else
  }
  // Something is in front of it, and it will not get around that at this speed.
  if (Math.abs(off) > 0.2 && speed > SLOW && bot.room < Math.min(AHEAD, speed * CAREFUL)) input.throttle = -1;
  input.steer = clamp(off * 2, -1, 1);
  input.drift = Math.abs(off) > 0.9 && speed > 9 && !arena.abyss;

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

/**
 * Whatever it is up to, it does not drive over an edge if it can still stop, forwards or backwards. Slowly it goes on, to turn
 * around there. It leaps only to where there is floor, and when it falls whatever takes it up again is welcome.
 */
function mindTheEdge(bot: BotState, c: CarState, input: CarInput, world: World, arena: Arena, tuning: Tuning): void {
  const move = skillIn(c, MOVE, tuning);
  if (groundAt(arena, c.x, c.z, c.y, tuning.handling.stepUpHeight).y <= BOTTOM) {
    input.move = tapping(world) && (move?.template === 'leap' || move?.template === 'fly');
    return;
  }
  const speed = groundSpeed(c);
  if (move?.template === 'leap' && input.move) {
    const far = Math.max(move.distance, speed * 2 * Math.sqrt((2 * move.height) / arena.gravity));
    const [x, z] = [c.x + Math.sin(c.yaw) * far, c.z + Math.cos(c.yaw) * far];
    input.move = !move.duration && firmAt(arena, x, z, levelAt(arena, x, z), 2 * BRINK.around);
  }
  if (!bot.edge || speed < BRINK.slow || bot.room > speed ** 2 / (2 * tuning.cars[c.model].brake) + speed * BRINK.notice) return;
  input.throttle = c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw) > 0 ? -1 : 1;
  input.move = false;
}

// --- fighting ---

/** The nearest car in plain sight, or null. */
function lookAround(bot: BotState, c: CarState, world: World, arena: Arena, tuning: Tuning): CarState | null {
  if ((world.tick + c.id) % LOOK === 0) {
    const found = world.cars
      .filter((o) => o !== c && o.alive && Math.hypot(o.x - c.x, o.z - c.z) < SIGHT)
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
  if (!enemy?.alive) return null;
  bot.seen++;
  return enemy;
}

function inSight(c: CarState, o: CarState, arena: Arena, tuning: Tuning): boolean {
  const eye = { x: c.x, y: c.y + muzzleHeight(tuning.cars[c.model]), z: c.z };
  const it = { x: o.x, y: o.y + tuning.cars[o.model].size.height / 2, z: o.z };
  const [dx, dy, dz] = [it.x - eye.x, it.y - eye.y, it.z - eye.z];
  const d = Math.hypot(dx, dy, dz) || 1;
  return castRay(arena, eye.x, eye.y, eye.z, dx / d, dy / d, dz / d, d) === Infinity;
}

/** Skills go off on a new press, so the buttons are tapped, not held. */
const tapping = (world: World): boolean => world.tick % 10 < 5;

function fight(bot: BotState, c: CarState, enemy: CarState, input: CarInput, world: World, tuning: Tuning): void {
  const spec = tuning.cars[c.model];
  const gun = gunOf(c, tuning);
  const dx = enemy.x - c.x;
  const dz = enemy.z - c.z;
  const distance = Math.hypot(dx, dz);
  const thrown = throwOf(c, tuning);
  const throwing = !!thrown && bot.seen > REACTION && distance > thrown.near && distance < thrown.range * THROW.share;

  // Aim at where the enemy will be, a little off, and no faster than a hand can. A mine or a trap has to come down at its feet:
  // then it is not lost when it misses the car itself.
  const flight = distance / (throwing ? thrown.speed : gun?.speed ?? Infinity);
  const ahead = { x: dx + enemy.vx * flight, z: dz + enemy.vz * flight };
  const yaw = Math.atan2(ahead.x, ahead.z) + bot.error * (throwing ? THROW.error : 1);
  const at = enemy.y + (throwing ? 0 : tuning.cars[enemy.model].size.height / 2);
  const pitch = Math.atan2(at - c.y - muzzleHeight(spec), throwing ? Math.hypot(ahead.x, ahead.z) : distance);
  const off = wrapAngle(yaw - c.aimYaw);
  const step = TURRET_SPEED * DT;
  input.aimYaw = wrapAngle(c.aimYaw + clamp(off, -step, step));
  input.aimPitch = c.aimPitch + clamp(pitch - c.aimPitch, -step, step);

  if (bot.rest > 0) {
    bot.rest--;
  } else if (!ready(c.slots[ATTACK])) {
    bot.fired++;
  } else if (bot.fired >= BURST.on) {
    bot.rest = Math.round(bot.fired * BURST.rest);
    bot.fired = 0;
  }
  const inRange = !!gun && distance < gun.range * 0.9;
  input.attack = inRange && !bot.rest && !throwing && bot.seen > REACTION && Math.abs(off) < 0.2;

  if (!tapping(world)) return;
  const health = c.hp / spec.hp;
  const justHurt = c.hitTime > tuning.rules.creditTime - 20;
  const aside = Math.abs(wrapAngle(Math.atan2(dx, dz) - c.yaw));
  input.trap = throwing && Math.abs(off) < step;
  const shield = skillIn(c, DEFENSE, tuning);
  input.defense = justHurt && (health < WORRIED || c.slots[DEFENSE].boost > 0) && (shield?.template !== 'shield' || aside <= (shield.angle ?? Math.PI));

  const move = skillIn(c, MOVE, tuning);
  input.move ||= justHurt && health < SCARED;
  if (move?.template === 'rush') input.move ||= aside < RUN_OVER.off && distance < RUN_OVER.far;
  if (move?.template === 'leap') input.move ||= aside < RUN_OVER.off && distance > LEAP;
  if (move?.template === 'sprint') input.move ||= aside < RUN_OVER.off && !!gun && gun.range < RING.far && distance > gun.range;
}
