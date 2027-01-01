import type { CarState } from './car';
import { DT } from './math';
import type { Rules } from './tuning';

// Things that last a while on a car (skills.md, 3.3). They live in one list, so they can be shown and sent as they are.

/** Effects that take something away from the driver. A car is under one of them at a time, never two. */
const CONTROLS = ['root', 'freeze', 'launch', 'spin'] as const;
export type ControlKind = (typeof CONTROLS)[number];

export type EffectKind =
  | ControlKind
  /** No control can take hold. */
  | 'steady'
  | 'slow'
  | 'speed'
  | 'invulnerable'
  /** Shots and traps fly back to whoever sent them. */
  | 'mirror'
  /** On fire. */
  | 'burn'
  /** There is a shield in front of the car, or around it. What that does is in the numbers of its skill. */
  | 'shield'
  /** Sends flying whoever it touches. */
  | 'rush'
  /** High up in the air, over everything. */
  | 'fly'
  /** Every skill is ready again in no time. */
  | 'rapid'
  /** Nobody else sees the car. */
  | 'cloak'
  /** Somebody else has picked up what comes down on this car when the time is over. */
  | 'doom'
  /** Everything it does hurts more, and no control can take hold. */
  | 'overload'
  /** It is about to swap with the car `by`. */
  | 'lock'
  /** It has just been swapped: nobody can do that again yet. */
  | 'guarded';

export interface Effect {
  kind: EffectKind;
  /** Ticks left. */
  time: number;
  /**
   * `slow`: the share of the top speed that is gone. `speed`: the factor on the top speed. `burn`: damage a second.
   * `spin`: radians a second. `fly`: metres above the ground. `shield`: see shield.ts. `root`: the kind of what has fallen from the
   * sky and holds it, if it is that. `doom`: the kind of the item that is to blame. Otherwise 0.
   */
  amount: number;
  /** The car that did it, for whatever harms. It gets the credit, and what it is says how the effect looks. */
  by?: number;
}

const isControl = (kind: EffectKind): boolean => (CONTROLS as readonly EffectKind[]).includes(kind);

export const has = (c: CarState, kind: EffectKind): boolean => c.effects.some((e) => e.kind === kind);
export const controlled = (c: CarState): boolean => c.effects.some((e) => isControl(e.kind));
/** The wheels are held, or frozen. */
export const stuck = (c: CarState): boolean => has(c, 'root') || has(c, 'freeze');
/** Is this car hidden from whoever looks at a screen? `own`: it is their own car, and they always know where that is. */
export const hides = (c: CarState, own: boolean): boolean => !own && c.alive && has(c, 'cloak');

/** The strongest effect of a kind is the only one that counts. The others wait behind it. */
export function strongest(c: CarState, kind: EffectKind): Effect | undefined {
  let best: Effect | undefined;
  for (const e of c.effects) if (e.kind === kind && (!best || e.amount > best.amount)) best = e;
  return best;
}

/** The car model of whoever did this to a car, or -1. A slow from oil looks different from one from the cold. */
export const culprit = (c: CarState, kind: EffectKind, cars: CarState[]): number => cars[strongest(c, kind)?.by ?? -1]?.model ?? -1;

/** Something good, or neutral. For harm use `slow`, `ignite` and `control`. */
export function give(c: CarState, kind: EffectKind, time: number, amount = 0): void {
  if (time > 0) c.effects.push({ kind, time, amount });
}

/** The same thing from the same car once more only makes it last. */
function renew(c: CarState, kind: 'slow' | 'burn', amount: number, time: number, by: number): boolean {
  if (time <= 0 || has(c, 'invulnerable')) return false;
  const same = c.effects.find((e) => e.kind === kind && e.amount === amount && e.by === by);
  if (same) same.time = Math.max(same.time, time);
  else c.effects.push({ kind, time, amount, by });
  return true;
}

/** `amount` 0.45 takes 45% of the top speed. Returns whether it took hold. */
export const slow = (c: CarState, amount: number, time: number, by: number): boolean => renew(c, 'slow', amount, time, by);

/** Set a car on fire, or keep it burning. `amount` is damage a second. */
export const ignite = (c: CarState, amount: number, time: number, by: number): boolean => renew(c, 'burn', amount, time, by);

/** With one of these no control takes hold. */
const IMMUNE: readonly EffectKind[] = ['steady', 'invulnerable', 'overload'];

/** Take control away. Never works twice in a row: not during another control, nor for a while after it. `trap`: the kind of what has fallen from the sky and does it. */
export function control(c: CarState, kind: ControlKind, time: number, by: number, trap = 0): boolean {
  if (time <= 0 || controlled(c) || IMMUNE.some((e) => has(c, e))) return false;
  // Whoever spins goes round once, and their tyres slide all the while.
  if (kind === 'spin') c.slipTime = Math.max(c.slipTime, time);
  c.effects.push({ kind, time, amount: kind === 'spin' ? (2 * Math.PI) / (time * DT) : trap, by });
  c.drifting = false;
  c.charge = 0;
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
