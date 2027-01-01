import { muzzleHeight } from './aim';
import { castRay, firmAt, groundAt, holeAt, isDown, levelAt, march, slickAt, swallows, type Arena } from './arena';
import { groundSpeed, neutralInput, type CarInput, type CarState } from './car';
import { domeOf, fromMiddle } from './dome';
import { has, stuck } from './effects';
import { needs } from './gear';
import { hazardOf, type Item } from './items';
import { ready, skillIn } from './kit';
import { DT, clamp, lerp, wrapAngle } from './math';
import { nextRandom } from './rng';
import { nextStop } from './roads';
import { nearBeach, nextTurn } from './trails';
import { ATTACK, BEACON, DEFENSE, MOVE, REPAIR, STRIKE, SWAP, THUNDER, TRAP, gearOf, isGold, strikesAll, type BeaconSkill, type Tuning } from './tuning';
import type { World } from './world';

// Drivers for the test track. They get no more than a player: what is in plain sight, and the same input.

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
  /** The same until it would come too close to a trap from the sky. */
  clear: number;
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
  targetX: 0, targetZ: 0, way: 0, room: 0, edge: false, clear: 0, patience: 0, reverse: 0, slow: 0, enemy: -1, seen: 0, error: 0, fired: 0, rest: 0,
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
 * Above an abyss: it brakes in time for an edge, down to this speed (m/s), and counts so many seconds for noticing it. Slower than
 * that it stops when there is less than `spare` metres of floor left, and backs away for `back` ticks. It drives to places with so
 * many metres of floor around them, and looks for one so many times. With less than `turn` metres behind it, it cannot turn around
 * there: if it is only lava that lies in front of it, through it goes.
 */
const BRINK = { slow: 4, notice: 0.3, spare: 0.8, back: 40, around: 2.5, tries: 20, turn: 2.5 };

/**
 * In the lava, and in a pit, it brakes down to this speed (m/s) before it turns by more than so many radians, and so many metres from a
 * beach. When it has run into a bank it does not wait there: after so many ticks it backs away for `back` ticks.
 */
const WADE = { turn: 0.5, slow: 5, beach: 6, stuck: 15, back: 30 };

/**
 * On land with hills and bridges, where the road drops away by more than this slope the car takes off. A dash is so many times its top
 * speed, and before one it looks this many metres ahead. Until it looks again it may be faster than now, by this share.
 */
const FLIGHT = { drop: 0.15, dash: 1.8, ahead: 30, gain: 1.3 };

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
/** The same for those that strike everybody but their finder: for these there is a race. */
const RACE = { share: 0.7, distance: 90 };
/** With less of its health than this it drives to where it gets some more, and it goes for no other car than one that has this much more than itself. */
const HUNGRY = 0.8;
const ENVY = 20;
/** With so many ticks left until lightning strikes, one in so many raises its shield. */
const BRACE = { time: 25, oneIn: 3 };
/** It runs to an item that is further away than this. */
const RUN = 25;
/**
 * It drives around the traps from the sky that lie no more than so many metres higher or lower and this far ahead, and leaves them so
 * much room. Of so many it overlooks one. A bomb with fewer ticks left than this it keeps away from, as far as that is going to reach.
 */
const WARY = { level: 2, ahead: 24, gap: 0.6, overlooks: 4, run: 210 };

/** It keeps so many metres away from where the edge of the dome is going to be in so many ticks, unless less than `least` metres are left. */
const DOME = { ahead: 300, margin: 4, least: 3 };

/** Where it is going to be safe from the dome. null: everywhere. */
interface Haven {
  x: number;
  z: number;
  radius: number;
}

function havenOf(world: World, arena: Arena, tuning: Tuning): Haven | null {
  const dome = domeOf(world, arena, tuning, DOME.ahead);
  if (!dome || (dome.burn === 0 && dome.radius === arena.dome.sizes[0])) return null;
  return { x: arena.dome.x, z: arena.dome.z, radius: Math.max(DOME.least, dome.radius - DOME.margin) };
}
const isIn = (haven: Haven | null, x: number, z: number): boolean => !haven || Math.hypot(x - haven.x, z - haven.z) < haven.radius;

/** What it shoots with right now: how far and how fast that is. null: it has nothing, and has to run people over. */
function gunOf(c: CarState, tuning: Tuning): { range: number; speed: number } | null {
  const skill = skillIn(c, ATTACK, tuning);
  if (skill?.template === 'cone' || skill?.template === 'beam' || skill?.template === 'beacon') return { range: skill.range, speed: Infinity };
  return skill?.template === 'gun' || skill?.template === 'hurl' || skill?.template === 'launcher' ? skill : null;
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
  const haven = havenOf(world, arena, tuning);
  if (world.botMode === 'fight') watchItems(bot, c, haven, world, tuning);
  if (enemy) fight(bot, c, enemy, input, world, tuning);
  if (tapping(world) && braces(c)) input.defense = true;
  drive(bot, c, enemy, haven, input, world, arena, tuning);
  if (arena.abyss) mindTheEdge(bot, c, input, world, arena, tuning);
  if (has(c, 'fly')) flyOn(bot, c, input);
  else if (avoids(bot, c, arena)) mindTheEdge(bot, c, input, world, arena, tuning);
  return input;
}

// --- driving ---

/** While it flies its nose goes where it aims, so it is not steered but pushed: straight on its way. */
function flyOn(bot: BotState, c: CarState, input: CarInput): void {
  const off = bot.way - c.yaw;
  Object.assign(input, { throttle: Math.cos(off), steer: Math.sin(off), drift: false });
}

/** Somewhere around the enemy, or anywhere. */
function pickTarget(bot: BotState, c: CarState, enemy: CarState | null, haven: Haven | null, world: World, arena: Arena, tuning: Tuning): void {
  const { range = Infinity } = gunOf(c, tuning) ?? {};
  const closer = Math.min(1, (range * RING.share) / RING.far);
  const floors = arena.roads?.floors ?? arena.trails?.areas.slice(0, arena.trails.dry);
  const far = Math.min(2 * ARRIVED, haven?.radius ?? Infinity);
  let found = false;
  for (let i = 0; i < (arena.abyss || haven ? BRINK.tries : TRIES) && !found; i++) {
    const floor = !enemy && !haven && floors ? floors[Math.floor(nextRandom(world) * floors.length)] : null;
    const around = enemy ?? haven ?? floor ?? { x: 0, z: 0 };
    const a = nextRandom(world) * 2 * Math.PI;
    const r = enemy ? closer * lerp(RING.near, RING.far, nextRandom(world)) : Math.sqrt(nextRandom(world)) * (haven?.radius ?? floor?.radius ?? arena.radius - 8);
    bot.targetX = around.x + r * Math.sin(a);
    bot.targetZ = around.z + r * Math.cos(a);
    const { targetX: x, targetZ: z } = bot;
    found = Math.hypot(x - c.x, z - c.z) > far && isIn(haven, x, z) && Math.hypot(x, z) < arena.radius - 6 && firmAt(arena, x, z, levelAt(arena, x, z), BRINK.around);
  }
  if (haven && !found) [bot.targetX, bot.targetZ] = [haven.x, haven.z];
  bot.patience = enemy ? Math.round(RING.patience * closer) : PATIENCE;
}

/**
 * Make up its mind about every new item once, and forget the one it wanted when it is gone. Another one only takes its place if that
 * is nearer, or strikes everybody else, or is a golden one. Traps from the sky it does not want, nor what it has no use for.
 */
function watchItems(bot: BotState, c: CarState, haven: Haven | null, world: World, tuning: Tuning): void {
  if (bot.item >= 0 && !world.items.some((i) => i.id === bot.item && isIn(haven, i.x, i.z) && needs(c, i.kind, tuning))) {
    bot.item = -1;
    bot.patience = 0;
  }
  for (const { id, kind, x, z } of world.items) {
    if (kind === STRIKE || id <= bot.news) continue; // what somebody has called down has an id of another kind
    bot.news = id;
    if (hazardOf(kind, tuning) || !isIn(haven, x, z) || (kind === REPAIR ? c.hp >= HUNGRY * tuning.cars[c.model].hp : !needs(c, kind, tuning))) continue;
    const race = strikesAll(kind) || isGold(kind);
    const { share, distance } = race ? RACE : GREED;
    const far = Math.hypot(x - c.x, z - c.z);
    if (nextRandom(world) >= share || far > distance) continue;
    if (bot.item >= 0 && !race && far > Math.hypot(bot.targetX - c.x, bot.targetZ - c.z)) continue;
    Object.assign(bot, { item: id, targetX: x, targetZ: z });
  }
}

/** The traps from the sky that it has noticed, on the ground or about to land there. Now and then it overlooks one, as people do. */
const noticed = (c: CarState, world: World, tuning: Tuning): Item[] =>
  world.items.filter((i) => (hazardOf(i.kind, tuning) || (i.kind === STRIKE && i.by !== c.id)) && Math.abs(i.y - c.y) < WARY.level && (i.id + c.id) % WARY.overlooks !== 0);

/** Does this go off any moment now? */
const ticking = ({ kind, fall, life }: Item, tuning: Tuning): boolean => kind === STRIKE || (!!hazardOf(kind, tuning)!.blast && fall === 0 && life < WARY.run);
/** How far it reaches when it goes off. */
const reachOf = ({ kind }: Item, tuning: Tuning): number =>
  (kind === STRIKE ? (gearOf(BEACON, tuning)!.skill as BeaconSkill).blast : hazardOf(kind, tuning)!.blast!).area;
/** How far away from it the middle of a car should stay. */
const berth = (trap: Item, c: CarState, tuning: Tuning): number =>
  tuning.cars[c.model].radius + WARY.gap + (ticking(trap, tuning) ? reachOf(trap, tuning) : tuning.hazardRules.reach);

/** How far it gets this way before it is too close to one of these. It looks no further than `WARY.ahead`. */
function roomTo(traps: Item[], c: CarState, yaw: number, tuning: Tuning): number {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  let room = WARY.ahead; // a number that can be saved: Infinity could not
  for (const trap of traps) {
    const [dx, dz] = [trap.x - c.x, trap.z - c.z];
    const along = dx * sin + dz * cos;
    const aside = dx * cos - dz * sin;
    const cut = berth(trap, c, tuning) ** 2 - aside ** 2;
    if (along > 0 && cut > 0) room = Math.min(room, Math.max(0, along - Math.sqrt(cut)));
  }
  return room;
}

/** Is it on the land of an arena with pits, and has no business in one? */
const avoids = (bot: BotState, c: CarState, arena: Arena): boolean =>
  arena.coast !== null && !arena.abyss && !isDown(arena, c) && !holeAt(arena, bot.targetX, bot.targetZ);

/**
 * The first direction that is free, starting with the one that needs the least turning. If none is, straight on, whatever is in the
 * way there. Above an abyss that could be nothing at all, and it could be a trap as well: there it takes the one that is free for
 * longest. `traps` are those from the sky that it has noticed. Away from a bomb comes first.
 */
function wayTo(bot: BotState, c: CarState, traps: Item[], arena: Arena, tuning: Tuning): number {
  const { stepUpHeight, bodyHeight } = tuning.handling;
  const { radius } = tuning.cars[c.model];
  const bomb = traps.find((t) => ticking(t, tuning) && Math.hypot(t.x - c.x, t.z - c.z) < berth(t, c, tuning));
  const target = { x: bot.targetX, z: bot.targetZ };
  const next = () => (arena.roads ? nextStop(arena.roads, c, target, radius) : arena.trails ? nextTurn(arena.trails, c, target, radius, isDown(arena, c)) : target);
  const stop = bomb ? { x: 2 * c.x - bomb.x, z: 2 * c.z - bomb.z } : next();
  const straight = Math.atan2(stop.x - c.x, stop.z - c.z);
  const far = bomb ? Infinity : Math.hypot(stop.x - c.x, stop.z - c.z);
  const ahead = Math.min(AHEAD, far);
  const wary = Math.min(WARY.ahead, far);
  const side = wrapAngle(c.yaw - straight) < 0 ? -1 : 1;
  const shy = avoids(bot, c, arena);
  const picky = arena.abyss || shy || roomTo(traps, c, straight, tuning) < wary;
  let [best, most] = [0, 0];
  for (const turn of DETOURS) {
    const way = straight + side * turn;
    const clear = roomTo(traps, c, way, tuning);
    const { distance } = march(arena, c, way, ahead, radius, stepUpHeight, bodyHeight, STRIDE, false, shy);
    if (distance > ahead - 1 && clear > wary - 1) return way;
    const room = Math.min(distance, clear);
    if (picky && room > most + 1) [best, most] = [turn, room];
  }
  return straight + side * best;
}

function drive(bot: BotState, c: CarState, enemy: CarState | null, haven: Haven | null, input: CarInput, world: World, arena: Arena, tuning: Tuning): void {
  if (!isIn(haven, bot.targetX, bot.targetZ) && haven && Math.hypot(bot.targetX - haven.x, bot.targetZ - haven.z) > 0) bot.patience = 0;
  if (bot.item >= 0) {
    bot.patience = 1; // until it is gone
  } else if (enemy && isIn(haven, enemy.x, enemy.z) && (!gunOf(c, tuning) || has(c, 'rush'))) {
    // Nothing to shoot with, or already on its way: run the enemy over.
    bot.targetX = enemy.x;
    bot.targetZ = enemy.z;
    bot.patience = 1;
  } else if (bot.patience <= 0 || Math.hypot(bot.targetX - c.x, bot.targetZ - c.z) < ARRIVED) {
    pickTarget(bot, c, enemy, haven, world, arena, tuning);
    bot.way = wayTo(bot, c, noticed(c, world, tuning), arena, tuning);
  }
  bot.patience--;
  const speed = groundSpeed(c);
  const { radius } = tuning.cars[c.model];
  const halt = haltOf(c, arena, tuning);
  if ((world.tick + c.id) % LOOK === 0) {
    const traps = noticed(c, world, tuning);
    bot.way = wayTo(bot, c, traps, arena, tuning);
    const { stepUpHeight, bodyHeight } = tuning.handling;
    const moving = Math.atan2(c.vx, c.vz);
    const shy = avoids(bot, c, arena);
    const ahead = march(arena, c, moving, arena.abyss || shy ? Math.max(AHEAD, halt) : AHEAD, radius, stepUpHeight, bodyHeight, STRIDE, false, shy);
    const off = flightOff(arena, c, moving, speed * FLIGHT.gain, ahead.distance, tuning);
    bot.room = Math.min(off, ahead.distance);
    bot.edge = ahead.edge || off < ahead.distance;
    bot.clear = roomTo(traps, c, moving, tuning);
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
  // The dome is hurting it: whatever makes it faster helps.
  if (haven && Math.abs(off) < 0.3 && fromMiddle(arena, c.x, c.z) > world.domeRadius) input.move ||= tapping(world);
  // A river of lava is too narrow for a wide turn.
  if (speed > WADE.slow && isDown(arena, c) && (Math.abs(off) > WADE.turn || nearBeach(arena.trails!, c, WADE.beach))) input.throttle = -1; // and so is a pit
  // Something is in front of it, and it will not get around that at this speed.
  if (Math.abs(off) > 0.2 && speed > SLOW && Math.min(bot.room, bot.clear) < Math.min(AHEAD, speed * CAREFUL)) input.throttle = -1;
  input.steer = clamp(off * 2, -1, 1);
  input.drift = Math.abs(off) > 0.9 && speed > 9 && !arena.abyss;

  bot.slow = speed < 1 && c.grounded && !stuck(c) ? bot.slow + 1 : 0;
  if (bot.slow === 180) input.unstick = true;
  if (bot.slow % 60 === 30 && bot.reverse <= 0) bot.reverse = 48;
  if (bot.slow === WADE.stuck && bot.reverse <= 0 && isDown(arena, c)) bot.reverse = WADE.back;
  if (bot.reverse <= 0) return;
  bot.reverse--;
  if (bot.reverse === 0) bot.patience = 0; // that way is blocked: go somewhere else
  input.throttle = -1;
  input.steer = off > 0 ? -1 : 1;
  input.drift = false;
}

/** How many metres it still gets if it brakes as soon as it can. On slick ice the brakes hardly help. */
function haltOf(c: CarState, arena: Arena, tuning: Tuning): number {
  const speed = groundSpeed(c);
  const { brake } = tuning.cars[c.model];
  const notice = speed * BRINK.notice;
  const far = notice + speed ** 2 / (2 * brake * tuning.handling.iceBrake);
  if (!arena.slick.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < far + Math.max(o.width, o.length))) return notice + speed ** 2 / (2 * brake);
  const [sin, cos] = [c.vx / speed, c.vz / speed];
  let d = notice;
  for (let left = speed ** 2; left > 0; d += STRIDE) {
    left -= 2 * STRIDE * brake * (slickAt(arena, c.x + sin * d, c.z + cos * d, -Infinity) ? tuning.handling.iceBrake : 1); // as if the wheels were on the ground there
  }
  return d;
}

/**
 * How many metres ahead, of the next `far`, is a top that would throw a car of this speed off the land, or Infinity. In the air it could
 * not brake any more, and after it comes down it needs room to stop.
 */
function flightOff(arena: Arena, c: CarState, yaw: number, speed: number, far: number, tuning: Tuning): number {
  if (!arena.lava || !c.grounded) return Infinity;
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  let { y } = c;
  let slope = 0;
  for (let d = STRIDE; d <= far; d += STRIDE) {
    const next = groundAt(arena, c.x + sin * d, c.z + cos * d, y, tuning.handling.stepUpHeight).y;
    const then = (next - y) / STRIDE;
    if (slope >= 0 && then < slope - FLIGHT.drop) {
      const flat = speed / Math.hypot(1, slope);
      const up = flat * slope;
      const lands = d + (flat * (up + Math.sqrt(up ** 2 + 2 * arena.gravity * Math.max(0, y)))) / arena.gravity;
      for (const at of [lands, lands + flat ** 2 / (2 * tuning.cars[c.model].brake)]) {
        const [x, z] = [c.x + sin * at, c.z + cos * at];
        if (!firmAt(arena, x, z, levelAt(arena, x, z), 0, true)) return d;
      }
    }
    slope = then;
    y = next;
  }
  return Infinity;
}

/**
 * Whatever it is up to, it does not drive over an edge if it can still stop, forwards or backwards. Nothing stands there to hold it,
 * so in front of one it backs away, and turns around while it does. It leaps only to where there is floor, and when it falls, or is in the lava, whatever takes it up again is welcome.
 */
function mindTheEdge(bot: BotState, c: CarState, input: CarInput, world: World, arena: Arena, tuning: Tuning): void {
  const move = skillIn(c, MOVE, tuning);
  if (swallows(arena, groundAt(arena, c.x, c.z, c.y, tuning.handling.stepUpHeight).y)) {
    input.move = tapping(world) && (move?.template === 'leap' || move?.template === 'fly');
    return;
  }
  const speed = groundSpeed(c);
  if (input.move && flightOff(arena, c, c.yaw, FLIGHT.dash * tuning.cars[c.model].topSpeed, FLIGHT.ahead, tuning) < FLIGHT.ahead) input.move = false;
  if (move?.template === 'leap' && input.move) {
    const far = Math.max(move.distance, speed * 2 * Math.sqrt((2 * move.height) / arena.gravity));
    const [x, z] = [c.x + Math.sin(c.yaw) * far, c.z + Math.cos(c.yaw) * far];
    input.move = firmAt(arena, x, z, levelAt(arena, x, z), 2 * BRINK.around);
  }
  if (speed < BRINK.slow) {
    // Which way it rolls, or is about to.
    const along = c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw);
    const forward = speed > 0.5 ? along > 0 : input.throttle > 0;
    const yaw = speed > 0.5 ? Math.atan2(c.vx, c.vz) : c.yaw + (forward ? 0 : Math.PI);
    const { radius } = tuning.cars[c.model];
    const reach = radius + BRINK.spare + speed * BRINK.notice;
    const [x, z] = [c.x + Math.sin(yaw) * reach, c.z + Math.cos(yaw) * reach];
    if (firmAt(arena, x, z, c.y, 0)) return;
    const { stepUpHeight, bodyHeight } = tuning.handling;
    if (firmAt(arena, x, z, c.y, 0, true) && march(arena, c, yaw + Math.PI, BRINK.turn, radius, stepUpHeight, bodyHeight, STRIDE, false, true).distance < BRINK.turn) return;
    bot.reverse = forward ? BRINK.back : 0;
    input.throttle = forward ? -1 : 1;
    input.move = false;
    return;
  }
  if (!bot.edge || bot.room > haltOf(c, arena, tuning)) return;
  input.throttle = c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw) > 0 ? -1 : 1;
  input.move = false;
}

// --- fighting ---

/** The nearest car in plain sight, or null. */
function lookAround(bot: BotState, c: CarState, world: World, arena: Arena, tuning: Tuning): CarState | null {
  if ((world.tick + c.id) % LOOK === 0) {
    const found = world.cars
      .filter((o) => o !== c && o.alive && !has(o, 'cloak') && Math.hypot(o.x - c.x, o.z - c.z) < SIGHT)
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
  if (!enemy?.alive || has(enemy, 'cloak')) return null; // gone, or gone from sight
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

/** Does it see the lightning coming, and think of its shield in time? Not every one of them does. */
const braces = (c: CarState): boolean =>
  c.effects.some(({ kind, time, amount, by = 0 }) => kind === 'doom' && amount === THUNDER && time <= BRACE.time && (c.id + by) % BRACE.oneIn === 0);

function fight(bot: BotState, c: CarState, enemy: CarState, input: CarInput, world: World, tuning: Tuning): void {
  const spec = tuning.cars[c.model];
  const gun = gunOf(c, tuning);
  const dx = enemy.x - c.x;
  const dz = enemy.z - c.z;
  const distance = Math.hypot(dx, dz);
  const thrown = throwOf(c, tuning);
  /** A better car than its own, close enough to take it: for that it has to look straight at it for a while. */
  const takes = c.swap && distance < gearOf(SWAP, tuning)!.range && enemy.hp + enemy.armor > c.hp + c.armor + ENVY;
  const throwing = !takes && !!thrown && bot.seen > REACTION && distance > thrown.near && distance < thrown.range * THROW.share;
  /** What comes down on a spot is aimed at the ground, at where they will be by then. */
  const weapon = skillIn(c, ATTACK, tuning);
  const calls = weapon?.template === 'beacon' && !throwing && !takes ? weapon.delay * DT : 0;

  // Aim at where the enemy will be, a little off, and no faster than a hand can. A mine or a trap has to come down at its feet:
  // then it is not lost when it misses the car itself.
  const flight = takes ? 0 : calls || distance / (throwing ? thrown.speed : gun?.speed ?? Infinity);
  const ahead = { x: dx + enemy.vx * flight, z: dz + enemy.vz * flight };
  const yaw = Math.atan2(ahead.x, ahead.z) + bot.error * (takes ? 0 : throwing ? THROW.error : 1);
  const at = enemy.y + (throwing || calls ? 0 : tuning.cars[enemy.model].size.height / 2);
  const pitch = Math.atan2(at - c.y - muzzleHeight(spec), throwing || calls ? Math.hypot(ahead.x, ahead.z) : distance);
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
  input.use = takes;

  if (!tapping(world)) return;
  const health = c.hp / spec.hp;
  const justHurt = c.hitTime > tuning.rules.creditTime - 20;
  const rapid = has(c, 'rapid');
  const aside = Math.abs(wrapAngle(Math.atan2(dx, dz) - c.yaw));
  input.trap = throwing && Math.abs(off) < step;
  const shield = skillIn(c, DEFENSE, tuning);
  input.defense = justHurt && (health < WORRIED || rapid || c.slots[DEFENSE].boost > 0) && (shield?.template !== 'shield' || aside <= (shield.angle ?? Math.PI));

  const move = skillIn(c, MOVE, tuning);
  input.move ||= justHurt && (health < SCARED || rapid);
  if (move?.template === 'rush') input.move ||= aside < RUN_OVER.off && distance < RUN_OVER.far;
  if (move?.template === 'leap') input.move ||= aside < RUN_OVER.off && distance > LEAP;
  if (move?.template === 'sprint') input.move ||= aside < RUN_OVER.off && !!gun && gun.range < RING.far && distance > gun.range;
}
