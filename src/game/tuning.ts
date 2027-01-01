import carsJson from '../../data/cars.json';
import handlingJson from '../../data/handling.json';
import itemsJson from '../../data/items.json';
import matchJson from '../../data/match.json';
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
export type MatchData = typeof matchJson;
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
/** When traps fall from the sky, and how near one has to come. */
export type HazardRules = Values<ItemsData['hazards']['knobs']>;
/** When the items fall that strike everybody else, and how long after they are picked up they do. */
export type PowerRules = Values<ItemsData['powers']['knobs']>;

/** How a match goes, and what one gets points for. Durations are whole ticks. */
export type MatchRules = Values<MatchData['rules']['knobs']>;
/** The dome stands still for `hold`, then it closes in for `shrink`, and from then on it burns whoever is outside: per cent of their full health a second. */
export type DomeStage = Values<MatchData['dome']['stages'][number]['knobs']>;

// --- skills: a template in skills.ts plus a set of numbers from data/skills.json. Durations are whole ticks. ---

/** The four buttons, in the order of `CarState.slots`. They are also the names of the buttons in `CarInput`. */
export const SLOTS = ['attack', 'trap', 'defense', 'move'] as const;
export type SlotName = (typeof SLOTS)[number];
export const [ATTACK, TRAP, DEFENSE, MOVE] = [0, 1, 2, 3];

/** What falls from the sky, in the order of `Tuning.items` and `CarSpec.boosted`. Two of them are for the attack: whoever has one and takes the other changes over. */
export const KINDS = ['giant', 'trap', 'defense', 'move', 'fan'] as const;
export const [GIANT, FAN] = [0, 4];
/** What falls as well, and is bad for whoever drives into it. Their kinds go on where KINDS ends, in the order of `Tuning.hazards`. */
export const HAZARDS = ['bomb', 'gum', 'rope', 'chain'] as const;
export type HazardId = (typeof HAZARDS)[number];
/**
 * What lands on the pads as well, but is not for one skill. The first makes all four of its finder ready again in no time, the others
 * come down on everybody else. Their kinds go on where HAZARDS ends, in the order of `Tuning.powers`.
 */
export const POWERS = ['rapid', 'thunder', 'shackle'] as const;
export type PowerId = (typeof POWERS)[number];
export const [RAPID, THUNDER, SHACKLE] = POWERS.map((_, i) => KINDS.length + HAZARDS.length + i);

/** What goes off all around a spot: a giant thing that breaks, a trap whose time is over, a shield that bursts, a bomb. 0 leaves something out. Durations are whole ticks. */
export interface Impact {
  /** Everybody within this many metres suffers, by so much damage. */
  area: number;
  splash: number;
  /** Speed it gives a car, along the ground and upwards, for a car of mass 1, and how long the tyres slide. */
  push: number;
  lift: number;
  slip: number;
  /** Share of the top speed it takes, and for how long. */
  slow: number;
  slowTime: number;
  /** It throws them up in the air for so long. */
  launch: number;
}

/** Fires straight shots: one after the other, or a few at once. */
export interface GunSkill {
  template: 'gun';
  damage: number;
  shots: number;
  /** Between two shots, or two volleys. */
  shotGap: number;
  speed: number;
  range: number;
  thickness: number;
  cooldown: number;
  /** Radians from the middle to the edge. With this all of them leave at once, as a cone. */
  spread?: number;
  /** 1: side by side, like a fan. */
  flat?: number;
  /** So many cones or fans in a row, each a little different from the one before. */
  volleys?: number;
  /** A hit gives a car of mass 1 this much speed, the way the shot was flying. */
  push?: number;
}

/** Throws the household thing the car is made of, or fires, far too big. Only an item gives this. */
export interface HurlSkill {
  template: 'hurl';
  /** For the car it hits. What it does to everybody around is in `blast`. */
  damage: number;
  speed: number;
  range: number;
  /** Metres from its middle to its edge. */
  size: number;
  cooldown: number;
  blast: Impact;
  /** A whirl that stands where it has broken. What `blast` does to send cars off waits until that is over: until then it has them. */
  whirl?: PoolSkill;
  /** What the hit sounds like, in big letters. */
  word: string;
}

/** Water, snow or a whirlwind out of the front of the car, onto every enemy in a cone the driver aims. Only an item gives this. */
export interface ConeSkill {
  template: 'cone';
  /** Damage a second. */
  damage: number;
  range: number;
  /** Radians from the middle to the edge. */
  angle: number;
  /** It stops when the button is let go, or after so long. The cooldown is for all of that: whoever stops earlier waits for less. */
  duration: number;
  cooldown: number;
  /** The pressure rises for so long first. Then all of it comes out, whatever the driver does with the button. */
  windup?: number;
  /** Speed it gives a car of mass 1 every second, away from this one. */
  push?: number;
  /** It drags everybody to the middle of the cone at this speed. */
  pull?: number;
  /** The share of the top speed it takes, and for how long after it. */
  slow?: number;
  slowTime?: number;
  freeze?: number;
  /** It blows up where it first meets something. */
  blast?: Impact;
}

/** Throws a mine at whatever the driver aims at. It goes off when an enemy comes near, and holds their wheels. */
export interface MineSkill {
  template: 'mine';
  damage: number;
  root: number;
  /** An enemy whose edge is this near sets it off. */
  reach: number;
  /** Metres a second along the ground, and as far as it goes. */
  speed: number;
  range: number;
  cooldown: number;
  /** Times the ordinary size. Only an item makes it bigger. */
  size?: number;
}

/** Fires a small shot, and in the same moment a trap opens right under the car. It works on every enemy that drives into it. */
export interface PoolSkill {
  template: 'pool';
  /** Metres from its middle to its edge, and how long it lies there. */
  radius: number;
  life: number;
  cooldown: number;
  /** It takes this share of the top speed, and for how long after it. */
  slow?: number;
  slowTime?: number;
  /** How long the tyres go on sliding after it. */
  slip?: number;
  /** Damage a second, and how long an enemy goes on burning after it. */
  burn?: number;
  burnTime?: number;
  /** It drags everybody to its middle at this speed. */
  pull?: number;
  /** A whirl: it carries them around its eye so many times a second, and with `lifts` it has them off their wheels until it is over. */
  turns?: number;
  lifts?: number;
  /** It holds the wheels of whoever drives in, or turns them around once: for so long. */
  root?: number;
  spin?: number;
  /** Knives jump out of it at everybody who is in there. They need so long until they can do it again. */
  stab?: number;
  stabGap?: number;
  /** When its time is over it blows up. */
  blast?: Impact;
}

/** What skills share that last a while. None of them stands in the way of another skill. */
interface Lasting {
  duration: number;
  cooldown: number;
}

/** For `mirror`: what it sends back flies the way it came, and not to where its shooter is by now. */
export const STRAIGHT = 2;

/** What a skill for the defense does to shots and traps in the air, and to whoever comes close. */
export interface Shield extends Lasting {
  /** They fly back: 1 to where whoever sent them is now, 2 straight back the way they came. */
  mirror?: number;
  /** Enemies whose edge is this near are hurt by so much a second. */
  near?: number;
  grind?: number;
  /** Or they are thrown out: this is the speed that gives a car of mass 1, along the ground and upwards, and how long its tyres slide. */
  fling?: number;
  lift?: number;
  slip?: number;
  /** Before that, whoever has their edge within `reach` is dragged towards the car at this speed. */
  pull?: number;
  reach?: number;
  /** Their wheels are held for so long. */
  root?: number;
}

/** Nothing can hurt the car. */
export interface WardSkill extends Shield {
  template: 'ward';
}

/** Something in front of the car or around it. What it does to shots, and to whoever comes close, is up to the car. */
export interface ShieldSkill extends Shield {
  template: 'shield';
  /** It stops what flies at the car from up to this many radians to each side of its nose. Half a turn is all around. */
  angle?: number;
  /** It does so this many metres from the middle of the car already. Whatever starts closer than that gets through. */
  radius?: number;
  /** What it stops flies on, turned away from the car by this many radians. */
  aside?: number;
  /** It takes so much damage instead of the car, and then it breaks. */
  absorb?: number;
  /** The share of all damage it takes away. */
  cut?: number;
  /** What goes off when it is over. This share of the damage it has stopped comes on top of that, up to `most`. */
  blast?: Impact;
  gain?: number;
  most?: number;
  /** With this it goes off whenever something hits the shield instead, but not again before so long. */
  vent?: number;
  /** It is made of pieces that go round this far out from the edge of the car. An enemy that touches them hits it too, and only the piece that is hit goes off. */
  trip?: number;
  /** And then this is what goes off when it is over. */
  last?: Impact;
}

/** Fast for a while. */
export interface SprintSkill extends Lasting {
  template: 'sprint';
  speed: number;
  /** What it leaves on the ground behind the car: how wide, and how long it lies there. */
  trailWidth?: number;
  trailLife?: number;
  /** Fire: damage a second, and how long an enemy goes on burning after it. */
  burn?: number;
  burnTime?: number;
  /** Ice: how long the tyres of an enemy go on sliding after it. */
  slip?: number;
  /** 1: nobody else sees the car for as long as it lasts. */
  cloak?: number;
}

/** Fast, and it sends everybody flying whom it touches. Only an item gives this, like the two below. */
export interface RushSkill extends Lasting {
  template: 'rush';
  speed: number;
  damage: number;
  /** Speed it gives a car of mass 1, along the ground and upwards, and how long the tyres slide. */
  push: number;
  lift: number;
  slip: number;
  /** 1: not ahead of it, but to the side they are on. */
  apart?: number;
}

/** Rises into the air and flies over everything. It can go sideways, and its nose follows the aim. */
export interface FlySkill extends Lasting {
  template: 'fly';
  speed: number;
  height: number;
  /** The pressure rises for so long first. */
  windup?: number;
}

/** Jumps forward over whatever is in the way. */
export interface LeapSkill {
  template: 'leap';
  height: number;
  /** From a standstill. Whoever is faster than that stays as fast, and gets further. */
  distance: number;
  cooldown: number;
}

/** `icon` names its picture in the HUD (src/ui/icons.ts). */
export type Skill = { name: string; text: string; icon: string } &
  (GunSkill | HurlSkill | ConeSkill | MineSkill | PoolSkill | WardSkill | ShieldSkill | SprintSkill | RushSkill | FlySkill | LeapSkill);

/** A trap that falls from the sky and belongs to nobody. Whoever touches it sets it off. Durations are whole ticks. */
export interface Hazard {
  id: HazardId;
  name: string;
  text: string;
  /** How many of these are among the ones that the next is drawn from. */
  share: number;
  /** How long it lies there. */
  life: number;
  /** It holds the wheels of whoever touches it for so long. A bomb does not. */
  root: number;
  /** A bomb goes off instead, and when its time is over too. */
  blast: Impact | null;
  /** Only this car sets it off by touching it. -1: every car does. On a client in a match on a server nobody else may, see src/net/guest.ts. */
  only: number;
  /** What that sounds like, in big letters. */
  word: string;
}

/** An item that is not for one skill. Durations are whole ticks, and what a kind does not have is 0. */
export interface Power {
  id: PowerId;
  name: string;
  text: string;
  /** How many of these are among the ones that the next is drawn from. */
  share: number;
  /** `rapid`: for so long every skill is ready again after so little, and its owner may have this many traps lying around. */
  duration: number;
  cooldown: number;
  traps: number;
  /** `thunder`: the damage, the share of its speed that a car on the ground keeps, and what that sounds like, in big letters. */
  damage: number;
  keep: number;
  word: string;
  /** `shackle`: it holds the wheels for so long. */
  root: number;
}

/** Which numbers of a skill or a blast are durations, in any template. */
const TIMES = [
  'shotGap', 'cooldown', 'duration', 'windup', 'root', 'freeze', 'launch', 'spin', 'slowTime', 'slip', 'life', 'burnTime', 'trailLife', 'stabGap', 'vent',
];
/** Which are angles. */
const ANGLES = ['spread', 'angle', 'aside'];
/** What a gun does that says nothing about salvos. */
const ONE_BY_ONE = { shots: 1, shotGap: 5 };
const NO_IMPACT: Impact = { area: 0, splash: 0, push: 0, lift: 0, slip: 0, slow: 0, slowTime: 0, launch: 0 };
const DROP_TIMES = ['first', 'every', 'warning', 'life'] as const;
const HAZARD_TIMES = ['first', 'every'] as const;
const POWER_TIMES = ['first', 'every', 'delay'] as const;
const MATCH_TIMES = ['countdown', 'rest', 'finale'] as const;
const RULE_TIMES = ['controlImmunity', 'creditTime', 'pressBuffer', 'mineArmTime', 'mineLife', 'respawnDelay'] as const;

export interface CarSpec extends ClassTuning {
  id: string;
  name: string;
  /** What it is good at, in two words, and how to play it, for the menu. */
  role: string;
  text: string;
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
  hazardRules: HazardRules;
  /** The traps from the sky, in the order of HAZARDS. */
  hazards: Hazard[];
  powerRules: PowerRules;
  /** The items that are not for one skill, in the order of POWERS. */
  powers: Power[];
  match: MatchRules;
  stages: DomeStage[];
  cars: CarSpec[];
}

/** What an item of this kind does that is not for one skill, or undefined: it is something else. */
export const powerOf = (kind: number, tuning: Tuning): Power | undefined => tuning.powers[kind - RAPID];
/** Does it come down on everybody but its finder? */
export const strikesAll = (kind: number): boolean => kind === THUNDER || kind === SHACKLE;

/** `{ a: { value: 1, ... } }` becomes `{ a: 1 }`. */
export function flatten<T extends Record<string, Knob>>(knobs: T): Values<T> {
  return Object.fromEntries(Object.entries(knobs).map(([name, k]) => [name, k.value])) as Values<T>;
}

/** A skill as it is written in data/skills.json. */
interface SkillData {
  name: string;
  text: string;
  template: string;
  icon: string;
  knobs: Record<string, Knob>;
  blast?: Record<string, Knob>;
  last?: Record<string, Knob>;
}
type StrongData = Record<Exclude<(typeof KINDS)[number], 'giant'>, SkillData>;
type KitData = Record<SlotName, SkillData> & { strong: StrongData };

/** Knobs as the simulation counts: in whole ticks and in radians. */
function cook(knobs: Record<string, Knob>): Record<string, number> {
  const numbers = flatten(knobs);
  for (const key of TIMES) if (key in numbers) numbers[key] = toTicks(numbers[key]);
  for (const key of ANGLES) if (key in numbers) numbers[key] *= DEG;
  return numbers;
}

const impactOf = (knobs: Record<string, Knob>): Impact => ({ ...NO_IMPACT, ...cook(knobs) });

function buildSkill({ name, text, template, icon, knobs, blast, last }: SkillData): Skill {
  const numbers = { ...(template === 'gun' ? ONE_BY_ONE : {}), ...cook(knobs) };
  return { name, text, template, icon, ...numbers, ...(blast ? { blast: impactOf(blast) } : {}), ...(last ? { last: impactOf(last) } : {}) } as unknown as Skill;
}

/** The giant thing of one car: the way it flies is the same for all, what it does is not. */
function buildHurl(car: string, items: ItemsData): Skill {
  const { name, text, word, knobs, whirl }: Omit<SkillData, 'template' | 'icon'> & { word: string; whirl?: Record<string, Knob> } = items.things[car as keyof ItemsData['things']];
  const { damage, ...rest } = cook(knobs);
  const flight = cook(items.kinds.giant.knobs) as Pick<HurlSkill, 'speed' | 'range' | 'size' | 'cooldown'>;
  const blast: Impact = { ...NO_IMPACT, ...rest };
  const { push, lift, slip } = blast;
  const pool = whirl && (cook(whirl) as Pick<PoolSkill, 'radius' | 'life'>);
  return {
    name, text, word, icon: 'giant', template: 'hurl', ...flight, damage, blast,
    // Whoever is in it when it is over is sent off the way the thing itself would have done.
    ...(pool ? { whirl: { template: 'pool', cooldown: 0, lifts: 1, ...pool, blast: { ...NO_IMPACT, area: pool.radius, push, lift, slip } } } : {}),
  };
}

/** A trap from the sky as it is written in data/items.json. */
interface HazardData {
  name: string;
  text: string;
  word?: string;
  knobs: Record<string, Knob>;
  blast?: Record<string, Knob>;
}

function buildHazard(id: HazardId, { name, text, word = '', knobs, blast }: HazardData): Hazard {
  const { share, life, root = 0 } = cook(knobs);
  return { id, name, text, word, share, life, root, blast: blast ? { ...NO_IMPACT, ...cook(blast) } : null, only: -1 };
}

/** An item that is not for one skill, as it is written in data/items.json. */
function buildPower(id: PowerId, { name, text, word = '', knobs }: Omit<HazardData, 'blast'>): Power {
  return { id, name, text, word, share: 0, duration: 0, cooldown: 0, traps: 0, damage: 0, keep: 0, root: 0, ...cook(knobs) };
}

export function buildTuning(
  handlingData: HandlingData = handlingJson, carsData: CarsData = carsJson, skillsData: SkillsData = skillsJson, itemsData: ItemsData = itemsJson,
  matchData: MatchData = matchJson,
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
  const hazardRules: HazardRules = flatten(itemsData.hazards.knobs);
  for (const key of HAZARD_TIMES) hazardRules[key] = toTicks(hazardRules[key]);
  const powerRules: PowerRules = flatten(itemsData.powers.knobs);
  for (const key of POWER_TIMES) powerRules[key] = toTicks(powerRules[key]);

  const match: MatchRules = flatten(matchData.rules.knobs);
  for (const key of MATCH_TIMES) match[key] = toTicks(match[key]);
  const stages = matchData.dome.stages.map(({ knobs }): DomeStage => ({ hold: toTicks(knobs.hold.value), shrink: toTicks(knobs.shrink.value), burn: knobs.burn.value }));

  const kits: Partial<Record<string, KitData>> = skillsData.kits;
  const lent = kits[itemsData.lender]!.strong;
  const items = KINDS.map((kind) => ({ name: itemsData.kinds[kind].name, slot: SLOTS.indexOf(itemsData.kinds[kind].slot as SlotName) }));
  const cars = carsData.cars.map((car): CarSpec => {
    const carClass = car.class as ClassId;
    const kit = kits[car.id];
    const { strong } = kit ?? { strong: lent };
    return {
      ...flatten(carsData.classes[carClass].knobs),
      id: car.id,
      name: car.name,
      role: car.role,
      text: car.text,
      carClass,
      hp: car.hp.value,
      topSpeed: car.topSpeed.value,
      size: car.size,
      kit: kit ? SLOTS.map((slot) => buildSkill(kit[slot])) : null,
      boosted: KINDS.map((kind) => (kind === 'giant' ? buildHurl(car.id, itemsData) : buildSkill(strong[kind]))),
    };
  });

  return {
    handling, ticks, rules, drops, cars, items, hazardRules, powerRules, match, stages,
    boostTime: toTicks(itemsData.boost.knobs.duration.value),
    hazards: HAZARDS.map((id) => buildHazard(id, itemsData.hazards.kinds[id])),
    powers: POWERS.map((id) => buildPower(id, itemsData.powers.kinds[id])),
  };
}
