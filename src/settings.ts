import type { BotMode } from './game/bots';
import { ARENAS, isArena, tidyName } from './net/lobby';

/** What a player chose, kept in this browser. */
export interface Settings {
  /** What the others see over the car. */
  name: string;
  /** Car id from data/cars.json, and arena id from data/arenas.json. */
  car: string;
  arena: string;
  /** Against other people, or against bots on this computer? */
  online: boolean;
  /** Bots on this computer, 0 to MOST_BOTS, and what they do. */
  bots: number;
  botMode: BotMode;
  /** Do items fall? */
  items: boolean;
  /** Rounds in which whoever is out stays out, or practice? */
  rounds: boolean;
  /** Multiplies `mouseSensitivity` from data/camera.json. */
  sensitivity: number;
  invertY: boolean;
  /** null follows the setting of the operating system. */
  reducedMotion: boolean | null;
  /** How loud the game is, from 0 (silent) to 1. */
  volume: number;
  /** Do lamps and neon tubes light up the air around them? Costs the graphics card some work. */
  glow: boolean;
}

/** Bots on this computer at most, for trying the game out. A room with others has fewer places (SEATS in src/net/lobby.ts). */
export const MOST_BOTS = 19;

export const DEFAULTS: Settings = {
  name: '', car: 'toilet', arena: ARENAS[0], online: false, bots: 1, botMode: 'fight', items: true, rounds: true, sensitivity: 1, invertY: false, reducedMotion: null, volume: 0.7, glow: true,
};

const BOT_MODES: readonly unknown[] = ['still', 'roam', 'fight'] satisfies BotMode[];
export const isBotMode = (v: unknown): v is BotMode => BOT_MODES.includes(v);

const KEY = 'junk-battle.settings';

/** Storage can be blocked, empty or edited by hand, so every value is checked. */
export function readStore<T>(key: string): Partial<T> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
    return typeof value === 'object' && value !== null ? (value as Partial<T>) : {};
  } catch {
    return {};
  }
}

export function writeStore(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Playing without saved settings is fine.
  }
}

export function loadSettings(): Settings {
  const saved = readStore<Settings>(KEY);
  const number = (v: unknown, min: number, max: number, fallback: number) =>
    typeof v === 'number' && v >= min && v <= max ? v : fallback;
  // Settings without a mode are from when bots only drove around. Nobody who kept nine of those asked for nine gunners.
  const { bots, botMode } = isBotMode(saved.botMode) ? { bots: saved.bots, botMode: saved.botMode } : DEFAULTS;
  return {
    name: tidyName(saved.name),
    car: typeof saved.car === 'string' ? saved.car : DEFAULTS.car,
    arena: isArena(saved.arena) ? saved.arena : DEFAULTS.arena,
    online: saved.online === true,
    bots: Math.round(number(bots, 0, MOST_BOTS, DEFAULTS.bots)),
    botMode,
    items: saved.items !== false,
    rounds: saved.rounds !== false,
    sensitivity: number(saved.sensitivity, 0.2, 3, DEFAULTS.sensitivity),
    invertY: saved.invertY === true,
    reducedMotion: typeof saved.reducedMotion === 'boolean' ? saved.reducedMotion : null,
    volume: number(saved.volume, 0, 1, DEFAULTS.volume),
    glow: saved.glow !== false,
  };
}

export const saveSettings = (settings: Settings): void => writeStore(KEY, settings);

export const prefersReducedMotion = (settings: Settings): boolean =>
  settings.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
