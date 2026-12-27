import type { Arena } from './arena';
import type { CarInput, CarState, SlotState } from './car';
import { give, has } from './effects';
import type { SimEvent } from './events';
import { throwMine } from './mines';
import { shoot } from './projectiles';
import { ATTACK, MOVE, SLOTS, type Skill, type SprintSkill, type Tuning } from './tuning';
import type { World } from './world';

// The four skill slots of a car (skills.md, 3.2). A skill is one of a few templates plus its numbers from data/skills.json.
// A template has a `begin`, and a `run` for every later tick as long as `slot.active` is above 0.

/** What the button of a slot does right now: the car's own skill, or something stronger while an item lasts. null is nothing. */
export function skillIn(c: CarState, i: number, tuning: Tuning): Skill | null {
  const { kit, boosted } = tuning.cars[c.model];
  const { boost, kind } = c.slots[i];
  return boost > 0 ? boosted[kind] : kit?.[i] ?? null;
}

/** What was used last in a slot. It ends the way it began, whatever happens to the item in the meantime. */
export function lastIn(c: CarState, i: number, tuning: Tuning): Skill | null {
  const { kit, boosted } = tuning.cars[c.model];
  const { strong } = c.slots[i];
  return strong >= 0 ? boosted[strong] : kit?.[i] ?? null;
}

/** What is running in a slot. */
export const runningIn = (c: CarState, i: number, tuning: Tuning): Skill | null => (c.slots[i].active > 0 ? lastIn(c, i, tuning) : null);

/** The skill that makes a car fast right now, if one does. */
export function sprintOf(c: CarState, tuning: Tuning): SprintSkill | null {
  const skill = runningIn(c, MOVE, tuning);
  return skill?.template === 'sprint' ? skill : null;
}

/** Runs after driving and bumping, and before the shots move. */
export function stepSkills(world: World, c: CarState, input: CarInput, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  c.slots.forEach((slot, i) => {
    const down = input[SLOTS[i]];
    if (slot.wait > 0) slot.wait--;
    if (slot.press > 0) slot.press--;
    if (down && !slot.down) slot.press = Math.max(1, tuning.rules.pressBuffer);
    slot.down = down;
  });

  // What is running goes first, so a skill that ends on this tick is out of the way of the next one.
  c.slots.forEach((slot, i) => {
    const running = runningIn(c, i, tuning);
    if (!running) return;
    slot.active++;
    run(world, c, slot, i, running, tuning, events);
  });
  c.slots.forEach((slot, i) => {
    // Attacks repeat while the button is held, everything else needs a press of its own.
    const wanted = slot.press > 0 || (i === ATTACK && slot.down);
    const skill = skillIn(c, i, tuning);
    if (!skill || !wanted || slot.wait > 0 || slot.active > 0 || !allowed(c, i)) return;
    slot.press = 0;
    slot.strong = slot.boost > 0 ? slot.kind : -1;
    begin(world, c, slot, i, skill, arena, tuning, events);
  });
}

/** Is a slot free to be used, apart from its own cooldown? No skill of the car itself stands in the way of another one. */
export const allowed = (c: CarState, i: number): boolean =>
  !has(c, 'silence') && !has(c, 'freeze') && (i !== MOVE || !has(c, 'root'));

function begin(world: World, c: CarState, slot: SlotState, i: number, skill: Skill, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  switch (skill.template) {
    case 'gun':
      slot.wait = skill.cooldown;
      if (skill.spread) {
        for (let k = 0; k < skill.shots; k++) shoot(world, c, skill, k, tuning, events);
        break;
      }
      shoot(world, c, skill, 0, tuning, events);
      if (skill.shots > 1) slot.active = 1;
      break;
    case 'hurl':
      slot.wait = skill.cooldown;
      shoot(world, c, skill, 0, tuning, events);
      break;
    case 'mine':
      slot.wait = skill.cooldown;
      throwMine(world, c, skill, arena, tuning, events);
      break;
    case 'ward':
      slot.active = 1;
      give(c, 'invulnerable', skill.duration);
      if (skill.mirror) give(c, 'mirror', skill.duration);
      events.push({ type: 'skill', car: c.id, slot: i, on: true });
      break;
    case 'sprint':
      slot.active = 1;
      give(c, 'speed', skill.duration, skill.speed);
      events.push({ type: 'skill', car: c.id, slot: i, on: true });
      break;
  }
}

function run(world: World, c: CarState, slot: SlotState, i: number, skill: Skill, tuning: Tuning, events: SimEvent[]): void {
  const since = slot.active - 1;
  switch (skill.template) {
    case 'gun': {
      const shot = since / skill.shotGap;
      if (!allowed(c, i)) slot.active = 0; // the rest of the salvo is lost
      else if (Number.isInteger(shot)) {
        shoot(world, c, skill, shot, tuning, events);
        if (shot >= skill.shots - 1) slot.active = 0;
      }
      break;
    }
    case 'ward':
    case 'sprint':
      if (since < skill.duration) break;
      slot.active = 0;
      slot.press = 0;
      // An item that arrived in the meantime counts. One that ran out in the meantime still does.
      slot.wait = ((slot.boost > 0 && skillIn(c, i, tuning)) || skill).cooldown;
      events.push({ type: 'skill', car: c.id, slot: i, on: false });
      break;
  }
}
