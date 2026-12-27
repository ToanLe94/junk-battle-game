import type { Arena } from './arena';
import type { CarInput, CarState, SlotState } from './car';
import { drop, give, has } from './effects';
import type { SimEvent } from './events';
import { placeMine } from './mines';
import { shoot } from './projectiles';
import { ATTACK, DEFENSE, MOVE, SLOTS, type Skill, type StealthSkill, type Tuning } from './tuning';
import type { World } from './world';

// The four skill slots of a car (skills.md, 3.2). A skill is one of a few templates plus its numbers from data/skills.json.
// A template has a `begin`, and a `run` for every later tick as long as `slot.active` is above 0.

/** What the button of a slot does right now: the car's own skill, or something stronger while an item lasts. null is nothing. */
export function skillIn(c: CarState, i: number, tuning: Tuning): Skill | null {
  const { kit, boosted } = tuning.cars[c.model];
  return c.slots[i].boost > 0 ? boosted[i] : kit?.[i] ?? null;
}

/** Runs after driving and bumping, and before the shots move. */
export function stepSkills(world: World, c: CarState, input: CarInput, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const { kit, boosted } = tuning.cars[c.model];
  if (c.lockTime > 0) c.lockTime--;
  c.slots.forEach((slot, i) => {
    const down = input[SLOTS[i]];
    if (slot.wait > 0) slot.wait--;
    if (slot.press > 0) slot.press--;
    if (down && !slot.down) slot.press = Math.max(1, tuning.rules.pressBuffer);
    slot.down = down;
  });

  // What is running goes first, so a skill that ends on this tick is out of the way of the next one, or locks it.
  c.slots.forEach((slot, i) => {
    if (slot.active === 0) return;
    slot.active++;
    run(world, c, slot, i, slot.strong ? boosted[i] : kit![i], tuning, events);
  });
  c.slots.forEach((slot, i) => {
    // Attacks repeat while the button is held, everything else needs a press of its own.
    const wanted = slot.press > 0 || (i === ATTACK && slot.down);
    const skill = skillIn(c, i, tuning);
    if (!skill || !wanted || slot.wait > 0 || slot.active > 0 || !allowed(c, i)) return;
    slot.press = 0;
    slot.strong = slot.boost > 0;
    begin(world, c, slot, i, skill, arena, tuning, events);
  });
}

/** Is a slot free to be used, apart from its own cooldown? */
export function allowed(c: CarState, i: number): boolean {
  if (c.lockTime > 0 || has(c, 'silence') || has(c, 'freeze') || has(c, 'stealth')) return false;
  if (i === ATTACK) return c.slots[DEFENSE].active === 0; // the lid is closed
  if (i === MOVE) return !has(c, 'root');
  return true;
}

function begin(world: World, c: CarState, slot: SlotState, i: number, skill: Skill, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  switch (skill.template) {
    case 'gun':
      slot.wait = skill.cooldown;
      shoot(world, c, skill, 0, tuning, events);
      if (skill.shots > 1) slot.active = 1;
      break;
    case 'hurl':
      slot.wait = skill.cooldown;
      shoot(world, c, skill, 0, tuning, events);
      break;
    case 'mine':
      slot.wait = skill.cooldown;
      placeMine(world, c, skill, arena, tuning, events);
      break;
    case 'ward':
      slot.active = 1;
      give(c, 'invulnerable', skill.duration);
      if (skill.mirror) give(c, 'mirror', skill.duration);
      events.push({ type: 'skill', car: c.id, slot: i, on: true });
      break;
    case 'stealth':
      slot.active = 1;
      give(c, 'stealth', skill.maxTime);
      give(c, 'speed', skill.maxTime, skill.speed);
      events.push({ type: 'skill', car: c.id, slot: i, on: true });
      break;
  }
}

function run(world: World, c: CarState, slot: SlotState, i: number, skill: Skill, tuning: Tuning, events: SimEvent[]): void {
  const since = slot.active - 1;
  /** How long to wait afterwards. An item that arrived in the meantime counts. */
  const rest = slot.boost > 0 ? tuning.cars[c.model].boosted[i] : skill;
  const end = (wait: number) => {
    slot.active = 0;
    slot.press = 0;
    slot.wait = wait;
    events.push({ type: 'skill', car: c.id, slot: i, on: false });
  };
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
      if (since >= skill.duration) end(rest.cooldown);
      break;
    case 'stealth':
      if (slot.press > 0) drop(c, 'stealth');
      // Pressed again, out of time or hurt: whichever came first took the effect away.
      if (has(c, 'stealth')) break;
      drop(c, 'speed');
      c.lockTime = skill.recover;
      end(rest.cooldown + Math.round(since * (rest as StealthSkill).cooldownPerSecond));
      break;
  }
}
