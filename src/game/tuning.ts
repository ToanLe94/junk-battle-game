import carsJson from '../../data/cars.json';
import handlingJson from '../../data/handling.json';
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

// --- skills: a template in skills.ts plus a set of numbers from data/skills.json. Durations are whole ticks. ---

/** The four buttons, in the order of `CarState.slots`. They are also the names of the buttons in `CarInput`. */
export const SLOTS = ['attack', 'trap', 'defense', 'move'] as const;
export type SlotName = (typeof SLOTS)[number];
export const [ATTACK, TRAP, DEFENSE, MOVE] = [0, 1, 2, 3];

/** Fires a salvo of straight shots. */
export interface GunSkill {
  template: 'gun';
  damage: number;
  shots: number;
  shotGap: number;
  speed: number;
  range: number;
  thickness: number;
  cooldown: number;
}

/** Drops a mine behind the car. */
export interface MineSkill {
  template: 'mine';
  damage: number;
  root: number;
  reach: number;
  cooldown: number;
}

/** Nothing can hurt the car for a while, and it cannot shoot. */
export interface WardSkill {
  template: 'ward';
  duration: number;
  cooldown: number;
}

/** Unseen and fast until the button is pressed again. */
export interface StealthSkill {
  template: 'stealth';
  speed: number;
  maxTime: number;
  recover: number;
  cooldown: number;
  cooldownPerSecond: number;
}

export type Skill = { name: string; text: string } & (GunSkill | MineSkill | WardSkill | StealthSkill);

/** Which numbers of a template are durations. */
const TIMES: Record<Skill['template'], string[]> = {
  gun: ['shotGap', 'cooldown'],
  mine: ['root', 'cooldown'],
  ward: ['duration', 'cooldown'],
  stealth: ['maxTime', 'recover', 'cooldown'],
};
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
  cars: CarSpec[];
}

/** `{ a: { value: 1, ... } }` becomes `{ a: 1 }`. */
export function flatten<T extends Record<string, Knob>>(knobs: T): Values<T> {
  return Object.fromEntries(Object.entries(knobs).map(([name, k]) => [name, k.value])) as Values<T>;
}

function buildSkill(data: { name: string; text: string; template: string; knobs: Record<string, Knob> }): Skill {
  const { name, text, template } = data;
  const numbers = flatten(data.knobs);
  for (const key of TIMES[template as Skill['template']]) numbers[key] = toTicks(numbers[key]);
  return { name, text, template, ...numbers } as unknown as Skill;
}

export function buildTuning(
  handlingData: HandlingData = handlingJson, carsData: CarsData = carsJson, skillsData: SkillsData = skillsJson,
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

  const kits: Partial<Record<string, SkillsData['kits'][keyof SkillsData['kits']]>> = skillsData.kits;
  const cars = carsData.cars.map((car): CarSpec => {
    const carClass = car.class as ClassId;
    const kit = kits[car.id];
    return {
      ...flatten(carsData.classes[carClass].knobs),
      id: car.id,
      name: car.name,
      carClass,
      hp: car.hp.value,
      topSpeed: car.topSpeed.value,
      size: car.size,
      kit: kit ? SLOTS.map((slot) => buildSkill(kit[slot])) : null,
    };
  });

  return { handling, ticks, rules, cars };
}
