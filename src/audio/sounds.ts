// Every sound of the game: which files it is made of and how loud it is among the others.
// How they were made, and what each is for: design/systems/effects.md, section 3.7.

/** The files in assets/audio/sfx, by their name without the ending. Vite turns each into its address. */
const FILES = import.meta.glob<string>('../../assets/audio/sfx/*.mp3', { query: '?url', import: 'default', eager: true });
export const SOUND_FILES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(FILES).map(([path, url]) => [/([^/]+)\.mp3$/.exec(path)![1], url]),
);

export interface Sound {
  /** Names of files. More than one: they take turns, so the same thing never sounds the same twice in a row. */
  files: readonly string[];
  /** How loud, from 0 to 1, before distance takes its share. */
  volume: number;
  /** Pitch: 1 is as recorded. */
  rate?: number;
  /** The share the pitch may be off by, up or down, so no two sound alike. */
  jitter?: number;
  /** Metres from which nothing of it is heard. */
  range?: number;
  /** Goes round and round for as long as it is asked for. */
  loop?: boolean;
}

/** From how far a sound is heard when it says nothing else. */
export const RANGE = 80;

export const SOUNDS = {
  // Bồn Cầu itself
  engine: { files: ['toilet-engine'], volume: 0.3, loop: true, range: 55 },
  /** What drives it while it runs on water. Faster than recorded: a jet, not a drain. */
  water: { files: ['toilet-drain'], volume: 0.5, rate: 1.35, loop: true, range: 60 },
  wreck: { files: ['toilet-wreck'], volume: 1, range: 140 },
  // Súng Ray Đôi
  shot: { files: ['poo-shot-1', 'poo-shot-2'], volume: 0.5, jitter: 0.08, range: 90 },
  splat: { files: ['poo-splat-1', 'poo-splat-2'], volume: 0.7, jitter: 0.1 },
  splatWall: { files: ['poo-splat-2', 'poo-splat-1'], volume: 0.36, rate: 1.25, jitter: 0.12, range: 60 },
  // Phao Thông Cống. One pop does for three moments, at three pitches. It leaves with the thump of a giant thing, a lot lighter.
  toss: { files: ['hurl-launch'], volume: 0.5, rate: 1.6, jitter: 0.05 },
  mineSet: { files: ['plunger-set'], volume: 0.6, range: 60 },
  mineArmed: { files: ['plunger-pop'], volume: 0.22, rate: 1.7, range: 40 },
  mineCatch: { files: ['plunger-catch'], volume: 0.85, range: 90 },
  mineBreak: { files: ['plunger-pop'], volume: 0.45, rate: 0.8, range: 60 },
  mineRelease: { files: ['plunger-pop'], volume: 0.65, jitter: 0.05, range: 70 },
  // Đậy Nắp
  lidShut: { files: ['lid-shut'], volume: 0.75 },
  lidOpen: { files: ['lid-open'], volume: 0.6, range: 70 },
  deflect: { files: ['shield-deflect'], volume: 0.6, jitter: 0.08 },
  mirror: { files: ['mirror-ping'], volume: 0.7, jitter: 0.05 },
  // Xả Nước, and the same with an item
  flush: { files: ['flush-down'], volume: 0.85, range: 100 },
  geyser: { files: ['geyser-up'], volume: 0.9, range: 110 },
  // Nộ
  hurl: { files: ['hurl-launch'], volume: 0.8, range: 100 },
  smash: { files: ['toilet-smash'], volume: 1, range: 130 },
} satisfies Record<string, Sound>;

export type SoundId = keyof typeof SOUNDS;

/** What only one kind of car sounds like. The sounds of skills go with the skill, whoever uses it. */
export interface Voice {
  engine?: SoundId;
  /** Its ordinary shots: leaving the barrel, landing on a car, landing on something solid. */
  shot?: SoundId;
  hit?: SoundId;
  hitWall?: SoundId;
  /** Its giant thing breaking, and the car itself going to pieces. */
  smash?: SoundId;
  wreck?: SoundId;
}

/** By car id. Cars that are not in here are silent until their sounds are made. */
const VOICES: Partial<Record<string, Voice>> = {
  toilet: { engine: 'engine', shot: 'shot', hit: 'splat', hitWall: 'splatWall', smash: 'smash', wreck: 'wreck' },
};

const SILENT: Voice = {};
export const voiceOf = (car: string): Voice => VOICES[car] ?? SILENT;
