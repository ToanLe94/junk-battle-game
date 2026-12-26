/** What a player chose, kept in this browser. */
export interface Settings {
  /** Car id from data/cars.json. */
  car: string;
  /** Bots on the test track, 0 to 9. */
  bots: number;
  /** Multiplies `mouseSensitivity` from data/camera.json. */
  sensitivity: number;
  invertY: boolean;
  /** null follows the setting of the operating system. */
  reducedMotion: boolean | null;
}

export const DEFAULTS: Settings = { car: 'toilet', bots: 9, sensitivity: 1, invertY: false, reducedMotion: null };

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
  return {
    car: typeof saved.car === 'string' ? saved.car : DEFAULTS.car,
    bots: Math.round(number(saved.bots, 0, 9, DEFAULTS.bots)),
    sensitivity: number(saved.sensitivity, 0.2, 3, DEFAULTS.sensitivity),
    invertY: saved.invertY === true,
    reducedMotion: typeof saved.reducedMotion === 'boolean' ? saved.reducedMotion : null,
  };
}

export const saveSettings = (settings: Settings): void => writeStore(KEY, settings);

export const prefersReducedMotion = (settings: Settings): boolean =>
  settings.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
