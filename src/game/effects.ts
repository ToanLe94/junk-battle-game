import type { CarState } from './car';
import type { Rules } from './tuning';

// Things that last a while on a car (skills.md, 3.3). They live in one list, so they can be shown, swapped and sent as they are.

/** Effects that take something away from the driver. A car is under one of them at a time, never two. */
const CONTROLS = ['root', 'freeze', 'invert', 'silence', 'launch'] as const;
export type ControlKind = (typeof CONTROLS)[number];

export type EffectKind =
  | ControlKind
  /** No control can take hold. */
  | 'steady'
  | 'slow'
  | 'speed'
  | 'invulnerable'
  /** Shots fly back to whoever fired them. Always together with `invulnerable`. */
  | 'mirror'
  /** Unseen, and driving through other cars. */
  | 'stealth';

export interface Effect {
  kind: EffectKind;
  /** Ticks left. */
  time: number;
  /** `slow`: the share of the top speed that is gone. `speed`: the factor on the top speed. Otherwise 0. */
  amount: number;
  /** `speed`: the factor on the steering. Otherwise 1. */
  steer: number;
}

const isControl = (kind: EffectKind): boolean => (CONTROLS as readonly EffectKind[]).includes(kind);

export const has = (c: CarState, kind: EffectKind): boolean => c.effects.some((e) => e.kind === kind);
export const controlled = (c: CarState): boolean => c.effects.some((e) => isControl(e.kind));
/** The wheels are held: by a plunger, or by ice. */
export const stuck = (c: CarState): boolean => has(c, 'root') || has(c, 'freeze');

/** The strongest effect of a kind is the only one that counts. The others wait behind it. */
export function strongest(c: CarState, kind: 'slow' | 'speed'): Effect | undefined {
  let best: Effect | undefined;
  for (const e of c.effects) if (e.kind === kind && (!best || e.amount > best.amount)) best = e;
  return best;
}

/** Something good, or neutral. For harm use `slow` and `control`. */
export function give(c: CarState, kind: EffectKind, time: number, amount = 0, steer = 1): void {
  if (time > 0) c.effects.push({ kind, time, amount, steer });
}

export function drop(c: CarState, kind: EffectKind): void {
  if (has(c, kind)) c.effects = c.effects.filter((e) => e.kind !== kind);
}

/** `amount` 0.45 takes 45% of the top speed. Returns whether it took hold. Like all harm, it gives a hiding place away. */
export function slow(c: CarState, amount: number, time: number): boolean {
  if (has(c, 'invulnerable')) return false;
  drop(c, 'stealth');
  give(c, 'slow', time, amount);
  return true;
}

/** Take control away. Never works twice in a row: not during another control, nor for a while after it. */
export function control(c: CarState, kind: ControlKind, time: number): boolean {
  if (time <= 0 || controlled(c) || has(c, 'steady') || has(c, 'invulnerable')) return false;
  drop(c, 'stealth');
  give(c, kind, time);
  c.drifting = false;
  c.charge = 0;
  c.dashTime = 0;
  return true;
}

/** Count down. Call it right after driving, so an effect of n ticks changes exactly n ticks of driving. */
export function stepEffects(c: CarState, rules: Rules): void {
  if (c.hitTime > 0) c.hitTime--;
  for (const slot of c.slots) if (slot.boost > 0) slot.boost--;
  if (c.effects.length === 0) return;
  let freed = false;
  c.effects = c.effects.filter((e) => {
    if (--e.time > 0) return true;
    freed ||= isControl(e.kind);
    return false;
  });
  if (freed) give(c, 'steady', rules.controlImmunity);
}
