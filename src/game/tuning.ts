import carsJson from '../../data/cars.json';
import handlingJson from '../../data/handling.json';
import itemsJson from '../../data/items.json';
import skillsJson from '../../data/skills.json';
import { DEG, toTicks } from './math';

/** One tunable number, as written in data/*.json. */
export interface Knob {
  value: number;
  min: number;
  max: number;
  step: number;
  label?: string;
}

export type HandlingData = typeof handlingJson;
export type CarsData = typeof carsJson;
export type SkillsData = typeof skillsJson;
export type ItemsData = typeof itemsJson;
export type ClassId = keyof CarsData['classes'];

type Values<T> = { [K in keyof T]: number };
type HandlingKnobs = HandlingData['drive']['knobs'] &
  HandlingData['drift']['knobs'] &
  HandlingData['air']['knobs'] &
  HandlingData['wall']['knobs'] &
  HandlingData['ram']['knobs'] &
  HandlingData['skill']['knobs'] &
  HandlingData['unstick']['knobs'];

/** data/handling.json as plain numbers. Angles are already in radians. */
export type Handling = Values<HandlingKnobs>;
export type ClassTuning = Values<CarsData['classes']['medium']['knobs']>;
/** The rules every skill shares. Durations are whole ticks. */
export type Rules = Values<SkillsData['rules']['knobs']>;
/** When items fall, and how long they wait. Durations are whole ticks. */
export type DropRules = Values<ItemsData['drops']['knobs']>;

// --- skills: a template in skills.ts plus a set of numbers from data/skills.json. Durations are whole ticks. ---

/** The four buttons, in the order of `CarState.slots`. They are also the names of the buttons in `CarInput`. */
export const SLOTS = ['attack', 'trap', 'defense', 'move'] as const;
export type SlotName = (typeof SLOTS)[number];
export const [ATTACK, TRAP, DEFENSE, MOVE] = [0, 1, 2, 3];

/** What falls from the sky, in the order of `Tuning.items` and `CarSpec.boosted`. Two of them are for the attack: whoever has one and takes the other changes over. */
export const KINDS = ['giant', 'trap', 'defense', 'move', 'fan'] as const;
export const [GIANT, FAN] = [0, 4];

/** Fires a salvo of straight shots, or all of them at once in a cone. */
export interface GunSkill {
  template: 'gun';
  damage: number;
  shots: number;
  shotGap: number;
  speed: number;
  range: number;
  thickness: number;
  cooldown: number;
  /** Radians from the middle of the cone to its edge. Only with an item. Without it the shots leave one after the other. */
  spread?: number;
}

/** Throws a mine at whatever the driver aims at. */
export interface MineSkill {
  template: 'mine';
  damage: number;
  root: number;
  reach: number;
  /** Metres a second along the ground, and as far as it goes. */
  speed: number;
  range: number;
  cooldown: number;
  /** Times the ordinary size. Only an item makes it bigger. */
  size?: number;
}

/** Nothing can hurt the car for a while. Everything else goes on working. */
export interface WardSkill {
  template: 'ward';
  duration: number;
  cooldown: number;
  /** Shots fly back to whoever fired them. Only with an item. */
  mirror?: boolean;
}

/** Fast for a while. Everything else goes on working. */
export interface SprintSkill {
  template: 'sprint';
  speed: number;
  duration: number;
  cooldown: number;
}

/** Throws the household thing the car is made of, far too big. Only an item gives this. */
export interface HurlSkill {
  template: 'hurl';
  damage: number;
  speed: number;
  range: number;
  /** Metres from its middle to its edge. */
  size: number;
  cooldown: number;
  impact: Impact;
  /** What the hit sounds like, in big letters. */
  word: string;
}

/** What a giant thing does apart from its damage. 0 leaves it out. Durations are whole ticks. */
export interface Impact {
  /** Everybody within this many metres suffers too. */
  area: number;
  /** Damage to those others. */
  splash: number;
  /** Speed it gives a car, along the ground and upwards, for a car of mass 1. */
  push: number;
  lift: number;
  slip: number;
  /** Share of the top speed it takes, and for how long. */
  slow: number;
  slowTime: number;
  freeze: number;
  invert: number;
  silence: number;
  launch: number;
  /** Health for the one who threw it, as a share of the damage. */
  heal: number;
}

/** `icon` names a picture of its own for the HUD (src/ui/icons.ts). Without one a skill has the picture of its template. */
export type Skill = { name: string; text: string; icon?: string } & (GunSkill | MineSkill | WardSkill | SprintSkill | HurlSkill);

/** Which numbers of a template are durations. */
const TIMES: Record<Skill['template'], string[]> = {
  gun: ['shotGap', 'cooldown'],
  mine: ['root', 'cooldown'],
  ward: ['duration', 'cooldown'],
  sprint: ['duration', 'cooldown'],
  hurl: ['cooldown'],
};
const NO_IMPACT: Impact = {
  area: 0, splash: 0, push: 0, lift: 0, slip: 0, slow: 0, slowTime: 0, freeze: 0, invert: 0, silence: 0, launch: 0, heal: 0,
};
const IMPACT_TIMES = ['slip', 'slowTime', 'freeze', 'invert', 'silence', 'launch'] as const;
const DROP_TIMES = ['first', 'every', 'warning', 'life'] as const;
const RULE_TIMES = ['controlImmunity', 'creditTime', 'pressBuffer', 'mineArmTime', 'mineLife', 'respawnDelay'] as const;

export interface CarSpec extends ClassTuning {
  id: string;
  name: string;
  carClass: ClassId;
  hp: number;
  topSpeed: number;
  /** Size of the visible car in metres. Shots hit it; driving into things uses `radius` and `bodyHeight` instead. */
  size: { length: number; width: number; height: number };
  /** One skill per slot, or null for the cars whose skills are not made yet. */
  kit: Skill[] | null;
  /** What each item turns a skill into, in the order of KINDS. Cars without skills borrow somebody else's, so every item works for everybody. */
  boosted: Skill[];
}

/** The durations in data/handling.json as whole ticks. */
export interface HandlingTicks {
  coyote: number;
  driftCharge: number;
  driftAirCancel: number;
  boost: number;
  boostCooldown: number;
  bumpSlip: number;
  ramPair: number;
  unstickDelay: number;
  unstickCooldown: number;
}

export interface Tuning {
  handling: Handling;
  ticks: HandlingTicks;
  rules: Rules;
  drops: DropRules;
  /** Ticks an item lasts. */
  boostTime: number;
  /** The items, in the order of KINDS. `slot` is the skill it is for, a place in SLOTS. */
  items: { name: string; slot: number }[];
  cars: CarSpec[];
}

/** `{ a: { value: 1, ... } }` becomes `{ a: 1 }`. */
export function flatten<T extends Record<string, Knob>>(knobs: T): Values<T> {
  return Object.fromEntries(Object.entries(knobs).map(([name, k]) => [name, k.value])) as Values<T>;
}

function buildSkill(data: { name: string; text: string; template: string; icon?: string; knobs: Record<string, Knob> }): Skill {
  const { name, text, template, icon } = data;
  const numbers = flatten(data.knobs);
  for (const key of TIMES[template as Skill['template']]) numbers[key] = toTicks(numbers[key]);
  return { name, text, template, ...(icon ? { icon } : {}), ...numbers } as unknown as Skill;
}

/** What an item makes of a skill. The giant thing is not in here: it takes the place of the attack. */
function strengthen(skill: Skill, kinds: ItemsData['kinds']): Skill {
  switch (skill.template) {
    case 'gun': {
      const { name, text, icon, knobs } = kinds.fan;
      const { shots, spread, damage, cooldown } = flatten(knobs);
      return { ...skill, name, text, icon, shots, spread: spread * DEG, damage: skill.damage * damage, cooldown: Math.round(skill.cooldown * cooldown) };
    }
    case 'mine': {
      const { size, reach, damage, root, cooldown } = flatten(kinds.trap.knobs);
      return {
        ...skill, name: kinds.trap.name, text: kinds.trap.text, size, reach: skill.reach * reach, damage: skill.damage * damage,
        root: Math.round(skill.root * root), cooldown: Math.round(skill.cooldown * cooldown),
      };
    }
    case 'ward': {
      const { duration, cooldown } = flatten(kinds.defense.knobs);
      return {
        ...skill, name: kinds.defense.name, text: kinds.defense.text, mirror: true,
        duration: Math.round(skill.duration * duration), cooldown: Math.round(skill.cooldown * cooldown),
      };
    }
    case 'sprint': {
      const { speed, cooldown } = flatten(kinds.move.knobs);
      return {
        ...skill, name: kinds.move.name, text: kinds.move.text, speed: skill.speed * speed, cooldown: Math.round(skill.cooldown * cooldown),
      };
    }
    default:
      return skill;
  }
}

/** The giant thing of one car: the way it flies is the same for all, what it does is not. */
function buildHurl(car: string, items: ItemsData): Skill {
  const { name, text, word, knobs } = items.things[car as keyof ItemsData['things']];
  const { speed, range, size, cooldown } = flatten(items.kinds.giant.knobs);
  const { damage, ...rest } = flatten(knobs as Record<string, Knob>);
  const impact: Impact = { ...NO_IMPACT, ...rest };
  for (const key of IMPACT_TIMES) impact[key] = toTicks(impact[key]);
  return { name, text, word, template: 'hurl', damage, speed, range, size, cooldown: toTicks(cooldown), impact };
}

export function buildTuning(
  handlingData: HandlingData = handlingJson, carsData: CarsData = carsJson, skillsData: SkillsData = skillsJson, itemsData: ItemsData = itemsJson,
): Tuning {
  const handling: Handling = {
    ...flatten(handlingData.drive.knobs),
    ...flatten(handlingData.drift.knobs),
    ...flatten(handlingData.air.knobs),
    ...flatten(handlingData.wall.knobs),
    ...flatten(handlingData.ram.knobs),
    ...flatten(handlingData.skill.knobs),
    ...flatten(handlingData.unstick.knobs),
  };
  handling.driftChargeAngle *= DEG;
  handling.wallAlignMaxAngle *= DEG;

  const ticks: HandlingTicks = {
    coyote: toTicks(handling.coyoteTime),
    driftCharge: toTicks(handling.driftChargeTime),
    driftAirCancel: toTicks(handling.driftAirCancelTime),
    boost: toTicks(handling.boostDuration),
    boostCooldown: toTicks(handling.boostCooldown),
    bumpSlip: toTicks(handling.bumpSlipTime),
    ramPair: toTicks(handling.ramPairCooldown),
    unstickDelay: toTicks(handling.unstickDelay),
    unstickCooldown: toTicks(handling.unstickCooldown),
  };

  const rules: Rules = flatten(skillsData.rules.knobs);
  for (const key of RULE_TIMES) rules[key] = toTicks(rules[key]);

  const drops: DropRules = flatten(itemsData.drops.knobs);
  for (const key of DROP_TIMES) drops[key] = toTicks(drops[key]);

  const kits: Partial<Record<string, SkillsData['kits'][keyof SkillsData['kits']]>> = skillsData.kits;
  const buildKit = (id: string): Skill[] | null => {
    const kit = kits[id];
    return kit ? SLOTS.map((slot) => buildSkill(kit[slot])) : null;
  };
  const lent = buildKit(itemsData.lender)!;
  const items = KINDS.map((kind) => ({ name: itemsData.kinds[kind].name, slot: SLOTS.indexOf(itemsData.kinds[kind].slot as SlotName) }));
  const cars = carsData.cars.map((car): CarSpec => {
    const carClass = car.class as ClassId;
    const kit = buildKit(car.id);
    return {
      ...flatten(carsData.classes[carClass].knobs),
      id: car.id,
      name: car.name,
      carClass,
      hp: car.hp.value,
      topSpeed: car.topSpeed.value,
      size: car.size,
      kit,
      boosted: items.map(({ slot }, kind) => (kind === GIANT ? buildHurl(car.id, itemsData) : strengthen((kit ?? lent)[slot], itemsData.kinds))),
    };
  });

  return {
    handling, ticks, rules, drops, cars, items,
    boostTime: toTicks(itemsData.boost.knobs.duration.value),
  };
}
