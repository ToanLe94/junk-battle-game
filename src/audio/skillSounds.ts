import { DISC, FLAME, LASER, ROCKET } from '../game/tuning';
import type { SoundId } from './sounds';

// What the skills of each car sound like: when they begin, for as long as they last, and when they are over, and what comes of
// them (skills.md, 5). When and where it is heard is the business of battleSounds.ts.

export interface SkillSound {
  /** The pressure that rises before it lets go. */
  rises?: SoundId;
  /** It begins, or lets go of that pressure. */
  on?: SoundId;
  /** For as long as it lasts. */
  hum?: SoundId;
  off?: SoundId;
  /** A shield stops a shot or turns it away. A cone, or what a shield throws around itself, reaches a car. */
  hit?: SoundId;
  /** A shield sends a shot back. */
  mirrors?: SoundId;
  /** What it has stored goes off, or what it has fired. */
  blast?: SoundId;
  /** What goes off when it is over, where that is something else than what goes off in between. */
  last?: SoundId;
  /** What is around a car takes hold of the wheels of another, and lets go of them again. */
  holds?: SoundId;
  frees?: SoundId;
  /** A leap comes down again. */
  lands?: SoundId;
}

export interface TrapSound {
  /** It opens on the ground. The little shot it comes from is made of the same, and ends with the same sound, only small. */
  opens: SoundId;
  /** For as long as it lies there. */
  hum?: SoundId;
  /** A car drives into it. */
  enters?: SoundId;
  /** It takes hold of the wheels of a car, and lets go of them again. */
  caught?: SoundId;
  frees?: SoundId;
  /** Its knives jump out. */
  stab?: SoundId;
  /** It goes off at the end. */
  blast?: SoundId;
}

/** What weapons from the sky sound like in any car: when they fire, and what goes on meanwhile. What becomes of a shot is in battleSounds.ts. */
export const GEAR_SOUNDS: Partial<Record<number, SkillSound & { shot?: SoundId }>> = {
  [ROCKET]: { shot: 'rocket' },
  [DISC]: { shot: 'disc' },
  [LASER]: { rises: 'charging' },
  [FLAME]: { on: 'torch', hum: 'roar' },
};

/** A pair is a skill as it is, and with an item. Where both have the same sound, the second one is louder and deeper (battleSounds.ts). */
interface KitSound {
  /** Nộ Cấp 2, for a car that blows instead of shooting. */
  cone?: SkillSound;
  /** Its giant thing leaves a whirl: for as long as that stands, and when it lets go of everybody. */
  whirl?: Pick<TrapSound, 'hum' | 'blast'>;
  trap?: TrapSound;
  defense: [SkillSound, SkillSound];
  move: [SkillSound, SkillSound];
}

const LID: SkillSound = { on: 'lidShut', off: 'lidOpen', hit: 'deflect', mirrors: 'mirror' };
const PAN: SkillSound = { on: 'panUp', off: 'panDown', hit: 'panHit' };
const WATER_WALL: SkillSound = { on: 'wash', hum: 'waterWall', off: 'waterFalls', hit: 'waterStops' };
const FROST_JET: SkillSound = { on: 'charge', hum: 'frostJet' };
const DRUM: SkillSound = { on: 'spinUp', hum: 'spinning', hit: 'waterStops' };
const BURNER: SkillSound = { on: 'burner', hum: 'roar' };
const STEAM_WALL: SkillSound = { on: 'steamUp', hum: 'steam', hit: 'steamStops' };

/** By car id. A new car that is not in here yet is silent until its sounds are made. */
const KITS: Partial<Record<string, KitSound>> = {
  // Its trap is a mine, with sounds of its own (battleSounds.ts).
  toilet: {
    whirl: { hum: 'whirlpool', blast: 'whirlBurst' },
    // With an item the lid is a ball of water that spins, and the flush ends where the car comes back into sight.
    defense: [LID, { on: 'wash', hum: 'whirlpool', off: 'waterFalls', hit: 'waterStops', mirrors: 'mirror' }],
    move: [{ on: 'flush', hum: 'water' }, { on: 'geyser', hum: 'water', off: 'waterFalls' }],
  },
  pan: {
    trap: { opens: 'oilSet', enters: 'slip' },
    defense: [PAN, { ...PAN, mirrors: 'panBack' }],
    move: [BURNER, { on: 'spring', lands: 'stomp' }],
  },
  lavabo: {
    cone: { on: 'dash', hum: 'cannon', hit: 'waterHit' },
    trap: { opens: 'dishes', caught: 'rootLock', frees: 'dishesOff' },
    defense: [WATER_WALL, { ...WATER_WALL, blast: 'dishes' }],
    move: [{ on: 'dash', hum: 'water' }, { on: 'geyser', hum: 'waterColumn', off: 'waterFalls' }],
  },
  refrigerator: {
    cone: { on: 'chill', hum: 'blizzard', hit: 'iceTick' },
    trap: { opens: 'iceSet', enters: 'slip' },
    defense: [{ on: 'armorUp', off: 'thaw', hit: 'iceTick' }, { on: 'armorUp', hit: 'iceTick', blast: 'iceBurst', holds: 'freeze', frees: 'thaw' }],
    move: [FROST_JET, FROST_JET],
  },
  washingMachine: {
    cone: { on: 'spinUp', hum: 'tornado', hit: 'laundryWall' },
    trap: { opens: 'soapSet', enters: 'slip', caught: 'bubbled', frees: 'bubblePop' },
    defense: [DRUM, { ...DRUM, hum: 'whirlpool' }],
    move: [DRUM, { ...DRUM, hum: 'rolling' }],
  },
  microwave: {
    cone: { rises: 'charging', on: 'burner', hum: 'heatBeam', hit: 'zapHit', blast: 'fireBlast' },
    trap: { opens: 'heatUp', hum: 'heat', blast: 'fireBlast' },
    defense: [{ on: 'doorUp', off: 'doorDown', hit: 'panHit' }, { on: 'guardUp', hum: 'field', hit: 'absorb', blast: 'pulse' }],
    move: [BURNER, BURNER],
  },
  toaster: {
    trap: { opens: 'butterSet', caught: 'skid' },
    defense: [{ on: 'crustUp', off: 'crustDown', hit: 'crustHit' }, { on: 'crustUp', off: 'crustDown', hit: 'crustHit', mirrors: 'springBack', blast: 'breadBurst' }],
    move: [BURNER, { on: 'spring', lands: 'stomp' }],
  },
  blender: {
    cone: { on: 'whirlUp', hum: 'hurricane', hit: 'fruitHit' },
    trap: { opens: 'whirlUp', hum: 'vortex', blast: 'fruitBurst' },
    defense: [{ on: 'bladesOut', hum: 'blades', hit: 'bladeHit' }, { on: 'whirlUp', hum: 'hurricane', hit: 'bladeHit' }],
    move: [{ on: 'revUp', hum: 'hover' }, { on: 'whirlUp', hum: 'hurricane' }],
  },
  riceCooker: {
    cone: { rises: 'pressure', on: 'valveBurst', hum: 'steamJet', hit: 'steamHit' },
    trap: { opens: 'riceSet', enters: 'stick', caught: 'stuck', frees: 'mineBreak' },
    defense: [STEAM_WALL, { ...STEAM_WALL, on: 'domeUp', blast: 'vent', last: 'valveBurst' }],
    move: [{ on: 'vent', hum: 'steam' }, { rises: 'pressure', on: 'valveBurst', hum: 'steamColumn' }],
  },
  choppingBoard: {
    trap: { opens: 'boardsDown', stab: 'knivesUp' },
    defense: [{ on: 'boardsUp', off: 'boardsDown', hit: 'knock' }, { on: 'boardsUp', hum: 'blades', off: 'boardsDown', hit: 'knock' }],
    move: [{ on: 'knivesOut', hum: 'roar' }, { on: 'knivesOut', hum: 'bladeDash' }],
  },
};

const SILENT: KitSound = { defense: [{}, {}], move: [{}, {}] };
export const kitSound = (car: string): KitSound => KITS[car] ?? SILENT;

/** What ties a car up from the sky, by its id (items.md, 10 and 11). */
const TIES: Partial<Record<string, Pick<TrapSound, 'caught' | 'frees'>>> = {
  gum: { caught: 'gumCatch', frees: 'gumPop' },
  rope: { caught: 'ropeCatch', frees: 'ropeSnap' },
  chain: { caught: 'chainLock', frees: 'chainBreak' },
  shackle: { caught: 'ironLock', frees: 'chainBreak' },
};
/**
 * What takes hold of the wheels of a car, and lets go of them: something from the sky, or else what that car has around itself with
 * an item, or its trap. No car has two of its own that do so: who holds a car is known by its id only.
 */
export function tieSound(by: string): Pick<TrapSound, 'caught' | 'frees'> {
  const kit = kitSound(by);
  const [, around] = kit.defense;
  return TIES[by] ?? (around.holds ? { caught: around.holds, frees: around.frees } : kit.trap ?? {});
}
