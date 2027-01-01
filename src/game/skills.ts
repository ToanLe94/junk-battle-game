import type { Arena } from './arena';
import type { CarInput, CarState, SlotState } from './car';
import { spray } from './cone';
import { give, has, strongest } from './effects';
import type { SimEvent } from './events';
import { call, shine, spend } from './gear';
import { allowed, coolDown, ready, runningIn, skillIn } from './kit';
import { throwMine } from './mines';
import { jump, steerLeap } from './moves';
import { PIECE, layTrail } from './pools';
import { hurl, launch, shoot, sow } from './projectiles';
import { burst, keepOff, runShield } from './shield';
import { ATTACK, SLOTS, isWeapon, type FlySkill, type GunSkill, type LeapSkill, type Skill, type SprintSkill, type Tuning } from './tuning';
import type { World } from './world';

export { allowed, lastIn, pressureOf, ready, runningIn, shieldOf, skillIn } from './kit';

// The four skill slots of a car (skills.md, 3.2). A skill is one of a few templates plus its numbers from data/skills.json.
// A template has a `begin`, and a `run` for every later tick as long as `slot.active` is above 0.

/** What a skill gets to work with. */
interface Use {
  world: World;
  c: CarState;
  slot: SlotState;
  /** The place of the slot in SLOTS. */
  i: number;
  arena: Arena;
  tuning: Tuning;
  events: SimEvent[];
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
    run({ world, c, slot, i, arena, tuning, events }, running, slot.active - 1);
  });
  c.slots.forEach((slot, i) => {
    // Attacks repeat while the button is held, everything else needs a press of its own.
    const wanted = slot.press > 0 || (i === ATTACK && slot.down);
    const skill = skillIn(c, i, tuning);
    if (!skill || !wanted || !ready(slot) || slot.active > 0 || !allowed(c, i)) return;
    slot.press = 0;
    slot.strong = slot.boost > 0 ? slot.kind : i === ATTACK ? c.weapon : -1;
    begin({ world, c, slot, i, arena, tuning, events }, skill);
  });
}

function begin(use: Use, skill: Skill): void {
  const { world, c, slot, i, arena, tuning, events } = use;
  switch (skill.template) {
    case 'gun':
      slot.wait = coolDown(c, skill, tuning);
      fire(use, skill, 0);
      if (rounds(skill) > 1) slot.active = 1;
      break;
    case 'hurl':
      slot.wait = coolDown(c, skill, tuning);
      hurl(world, c, skill, tuning, events);
      break;
    case 'mine':
      slot.wait = coolDown(c, skill, tuning);
      throwMine(world, c, skill, arena, tuning, events);
      break;
    case 'pool':
      slot.wait = coolDown(c, skill, tuning);
      events.push({ type: 'sown', car: c.id, shot: sow(world, c, slot.strong >= 0, tuning) });
      break;
    case 'launcher':
      slot.wait = coolDown(c, skill, tuning);
      spend(c, slot.strong);
      launch(world, c, skill, tuning, events);
      break;
    case 'beacon':
      slot.wait = coolDown(c, skill, tuning);
      spend(c, slot.strong);
      call(world, c, skill, arena, tuning, events);
      break;
    default: // these last a while
      slot.active = 1;
      events.push({ type: 'skill', car: c.id, slot: i, on: true });
      start(use, skill);
  }
}

/** It is over. An item that arrived in the meantime counts for the wait. One that ran out in the meantime still does. */
function turnOff({ c, slot, i, tuning, events }: Use, skill: Skill, share = 1): void {
  slot.active = 0;
  slot.wait = Math.ceil(coolDown(c, (slot.boost > 0 && skillIn(c, i, tuning)) || skill, tuning) * share);
  events.push({ type: 'skill', car: c.id, slot: i, on: false });
}

/** How often a gun goes off for one press: every shot on its own, or all of a volley together. */
const rounds = ({ spread = 0, shots, volleys = 1 }: GunSkill): number => (spread > 0 ? volleys : shots);

function fire({ world, c, tuning, events }: Use, skill: GunSkill, round: number): void {
  const together = skill.spread ? skill.shots : 1;
  for (let k = 0; k < together; k++) shoot(world, c, skill, round * together + k, tuning, events);
}

type Of<T extends Skill['template']> = Extract<Skill, { template: T }>;
type Lasts = Exclude<Skill, { template: 'gun' | 'hurl' | 'mine' | 'pool' | 'launcher' | 'beacon' }>;

/** The first tick of a skill that lasts a while. */
function start(use: Use, skill: Lasts): void {
  const { world, c, arena, tuning, events } = use;
  if ('mirror' in skill && skill.mirror) give(c, 'mirror', skill.duration, skill.mirror);
  switch (skill.template) {
    case 'cone':
      if (!skill.windup) spray(world, c, skill, 0, arena, tuning, events);
      break;
    case 'ward':
      give(c, 'invulnerable', skill.duration);
      break;
    case 'shield':
      give(c, 'shield', skill.duration + 1, skill.absorb); // still there on the tick it bursts
      break;
    case 'sprint':
      give(c, 'speed', skill.duration, skill.speed);
      if (skill.cloak) give(c, 'cloak', skill.duration);
      trail(use, skill, 0);
      break;
    case 'rush':
      give(c, 'speed', skill.duration, skill.speed);
      give(c, 'rush', skill.duration);
      break;
    case 'fly':
      if (!skill.windup) takeOff(c, skill);
      break;
    case 'leap':
      hop(use, skill);
      break;
  }
}

function takeOff(c: CarState, { speed, height, duration }: FlySkill): void {
  give(c, 'speed', duration, speed);
  give(c, 'fly', duration, height);
}

/** As far as it says from a standstill. A fast car keeps its speed, or it would have to brake for this. */
const hop = ({ c, arena, tuning }: Use, { height, distance }: LeapSkill): void =>
  jump(c, height, distance, arena, tuning, c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw));

/** One more piece of what a fast car leaves behind. */
function trail({ world, c }: Use, { trailWidth, duration }: SprintSkill, since: number): void {
  if (trailWidth && since % PIECE === 0 && since < duration && c.grounded) layTrail(world, c);
}

/** One more tick of what is running. `since` counts from the one it began on. */
function run(use: Use, skill: Skill, since: number): void {
  const { world, c, slot, i, arena, tuning, events } = use;
  switch (skill.template) {
    case 'gun': {
      const round = since / skill.shotGap;
      if (!allowed(c, i)) slot.active = 0; // the rest of the salvo is lost
      else if (Number.isInteger(round)) {
        fire(use, skill, round);
        if (round >= rounds(skill) - 1) slot.active = 0;
      }
      break;
    }
    case 'cone':
      flow(use, skill, since);
      break;
    case 'beam':
      if (since < skill.windup && allowed(c, i) && c.weapon === slot.strong) break;
      if (since >= skill.windup && allowed(c, i) && spend(c, slot.strong)) shine(world, c, skill, arena, tuning, events);
      turnOff(use, skill);
      break;
    case 'shield':
      if (since < skill.duration && has(c, 'shield')) runShield(world, c, skill, arena, tuning, events);
      else drop(use, skill);
      break;
    case 'sprint':
      trail(use, skill, since);
      if (since >= skill.duration) turnOff(use, skill);
      break;
    case 'ward':
      if (since >= skill.duration) turnOff(use, skill);
      else keepOff(world, c, skill, arena, tuning, events);
      break;
    case 'rush':
      if (since >= skill.duration) turnOff(use, skill);
      break;
    case 'fly': {
      const { windup = 0, duration } = skill;
      if (since === windup) takeOff(c, skill);
      if (since >= windup + duration) turnOff(use, skill);
      break;
    }
    case 'leap':
      if (c.grounded) turnOff(use, skill);
      else steerLeap(c, skill.height, skill.distance, arena);
      break;
    default: // over as soon as it has begun
  }
}

/** The pressure behind a cone rises, and then it comes out: for as long as the button is down, or all of it. */
function flow(use: Use, skill: Of<'cone'>, since: number): void {
  const { world, c, slot, i, arena, tuning, events } = use;
  const { windup = 0, duration } = skill;
  const out = since - windup;
  const on = allowed(c, i) && (windup > 0 || slot.down) && out < duration && (!isWeapon(slot.strong) || spend(c, slot.strong)); // what sprays gets empty
  if (!on) return turnOff(use, skill, clampShare(out / duration)); // it only has to cool down from as hot as it got
  if (out >= 0) spray(world, c, skill, out, arena, tuning, events);
}

const clampShare = (share: number): number => Math.max(0, Math.min(1, share));

/** A shield is over, or broken. Whatever is in it goes off. */
function drop(use: Use, skill: Of<'shield'>): void {
  const { world, c, arena, tuning, events } = use;
  const load = skill.gain ? strongest(c, 'shield')?.amount ?? 0 : 0;
  c.effects = c.effects.filter((e) => e.kind !== 'shield' && e.kind !== 'mirror');
  turnOff(use, skill);
  burst(world, c, skill.vent ? skill.last : skill.blast, load, arena, tuning, events);
}
