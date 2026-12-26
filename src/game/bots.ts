import { march, type Arena } from './arena';
import { groundSpeed, type CarInput, type CarState } from './car';
import { clamp, wrapAngle } from './math';
import { nextRandom, type RngState } from './rng';
import type { Tuning } from './tuning';

// Drivers for the test track: they go from one random point to the next. They do not fight (that is milestone 4).

export interface BotState {
  targetX: number;
  targetZ: number;
  /** Ticks left to drive towards the current target. */
  patience: number;
  /** Ticks left backing away from an obstacle. */
  reverse: number;
  /** Ticks spent almost standing still. */
  slow: number;
}

export const createBot = (): BotState => ({ targetX: 0, targetZ: 0, patience: 0, reverse: 0, slow: 0 });

const ARRIVED = 6;
const PATIENCE = 60 * 8;
const TRIES = 5;

/** Prefer a point the bot can see, so it does not spend the round pushing against a wall. */
function pickTarget(bot: BotState, c: CarState, arena: Arena, tuning: Tuning, rng: RngState): void {
  const { stepUpHeight, bodyHeight } = tuning.handling;
  for (let i = 0; i < TRIES; i++) {
    const a = nextRandom(rng) * 2 * Math.PI;
    const r = Math.sqrt(nextRandom(rng)) * (arena.radius - 8);
    bot.targetX = r * Math.sin(a);
    bot.targetZ = r * Math.cos(a);
    const dx = bot.targetX - c.x;
    const dz = bot.targetZ - c.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 2 * ARRIVED) continue;
    const seen = march(arena, c, Math.atan2(dx, dz), distance, tuning.cars[c.model].radius, stepUpHeight, bodyHeight, 0.5);
    if (seen.distance > distance - ARRIVED) break;
  }
  bot.patience = PATIENCE;
}

export function driveBot(bot: BotState, c: CarState, arena: Arena, tuning: Tuning, rng: RngState): CarInput {
  if (bot.patience <= 0 || Math.hypot(bot.targetX - c.x, bot.targetZ - c.z) < ARRIVED) pickTarget(bot, c, arena, tuning, rng);
  bot.patience--;

  const want = Math.atan2(bot.targetX - c.x, bot.targetZ - c.z);
  const off = wrapAngle(want - c.yaw);
  const speed = groundSpeed(c);
  const input: CarInput = { throttle: 1, steer: clamp(off * 2, -1, 1), drift: false, aimYaw: want, aimPitch: 0, unstick: false };

  bot.slow = speed < 1 && c.grounded && c.rootTime === 0 ? bot.slow + 1 : 0;
  if (bot.slow === 180) input.unstick = true;
  if (bot.slow % 60 === 30 && bot.reverse <= 0) bot.reverse = 48;
  if (bot.reverse > 0) {
    bot.reverse--;
    if (bot.reverse === 0) bot.patience = 0; // that way is blocked: go somewhere else
    return { ...input, throttle: -1, steer: off > 0 ? -1 : 1 };
  }

  if (Math.abs(off) > 2) input.throttle = 0.6;
  input.drift = Math.abs(off) > 0.9 && speed > 9;
  return input;
}
