import type { CarState, SlotState } from './car';
import { has } from './effects';
import { ATTACK, DEFENSE, KINDS, MOVE, RAPID, gearOf, powerOf, type RushSkill, type ShieldSkill, type Skill, type Tuning } from './tuning';

// What the four buttons of a car do right now, and what is running behind them. Nothing in here changes anything.

/** What the button of a slot does right now: the car's own skill, something stronger while an item lasts, or the weapon it has picked up. null is nothing. */
export function skillIn(c: CarState, i: number, tuning: Tuning): Skill | null {
  const { kit, boosted } = tuning.cars[c.model];
  const { boost, kind } = c.slots[i];
  if (boost > 0) return boosted[kind];
  return (i === ATTACK && gearOf(c.weapon, tuning)?.skill) || (kit?.[i] ?? null);
}

/** What was used last in a slot. It ends the way it began, whatever happens to the item in the meantime. */
export function lastIn(c: CarState, i: number, tuning: Tuning): Skill | null {
  const { kit, boosted } = tuning.cars[c.model];
  const { strong } = c.slots[i];
  if (strong >= KINDS.length) return gearOf(strong, tuning)!.skill;
  return strong >= 0 ? boosted[strong] : kit?.[i] ?? null;
}

/** What is running in a slot. */
export const runningIn = (c: CarState, i: number, tuning: Tuning): Skill | null => (c.slots[i].active > 0 ? lastIn(c, i, tuning) : null);

/** What is running in a slot, if it is of this kind. */
function running<T extends Skill['template']>(c: CarState, i: number, template: T, tuning: Tuning): Extract<Skill, { template: T }> | null {
  const skill = runningIn(c, i, tuning);
  return skill?.template === template ? (skill as Extract<Skill, { template: T }>) : null;
}

/** The shield that is up around a car, if there is one. */
export const shieldOf = (c: CarState, tuning: Tuning): ShieldSkill | null => (has(c, 'shield') ? running(c, DEFENSE, 'shield', tuning) : null);
/** What makes a car send others flying, if it does that right now. */
export const rushOf = (c: CarState, tuning: Tuning): RushSkill | null => (has(c, 'rush') ? running(c, MOVE, 'rush', tuning) : null);

/** The pressure that rises before a skill lets go of it, 0..1. null when there is none, or not any more. */
export function pressureOf(c: CarState, i: number, tuning: Tuning): number | null {
  const skill = runningIn(c, i, tuning);
  const windup = skill && 'windup' in skill ? skill.windup ?? 0 : 0;
  const since = c.slots[i].active - 1;
  return windup > 0 && since < windup ? since / windup : null;
}

/** Has a slot cooled down? */
export const ready = (slot: SlotState): boolean => slot.wait === 0;
/** How long it has to, after this skill. With the item for that never long, but nobody has to wait longer than without it. */
export const coolDown = (c: CarState, { cooldown }: Skill, tuning: Tuning): number =>
  has(c, 'rapid') ? Math.min(cooldown, powerOf(RAPID, tuning)!.cooldown) : cooldown;
/** So many traps of one car may be out there at once. */
export const trapLimit = (c: CarState | undefined, tuning: Tuning): number =>
  c && has(c, 'rapid') ? Math.max(tuning.rules.mineLimit, powerOf(RAPID, tuning)!.traps) : tuning.rules.mineLimit;

/**
 * Is a slot free to be used, apart from its own cooldown? No skill of the car itself stands in the way of another one, only
 * what an enemy does to it.
 */
export const allowed = (c: CarState, i: number): boolean => !has(c, 'freeze') && (i !== MOVE || !has(c, 'root'));
