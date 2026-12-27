/** One colour per player. Neighbours in the list are far apart in hue. */
export const PLAYER_COLORS = [
  '#ff5a36', '#2fa8ff', '#ffd23f', '#35d07f', '#c45cff',
  '#ff6fb5', '#19d3c5', '#ff9d2e', '#8a7dff', '#b6e34b',
];

export const INK = '#171a2b';

/** Calmer than the cars, so cars stand out. Things to drive on are warm, obstacles are cool. */
export const TRACK = {
  ground: '#868b9b',
  bowl: '#6d7286',
  ramp: '#d9a05b',
  rampStripe: '#f3d29a',
  deck: '#c78d4b',
  pillar: '#6c6fae',
  crate: '#4f86a6',
  fence: '#d8689a',
  wall: '#59d5ff',
};

export const CAR = {
  metal: '#3a4057',
  metalLight: '#9aa3bd',
  rubber: '#23263a',
  hub: '#c9cfdf',
  bumper: '#e9edf7',
  glass: '#8fe0ff',
  lamp: '#fff4b0',
  tailLamp: '#ff4d5e',
  glow: '#8cf3ff',
  porcelain: '#f1f4fb',
  porcelainShade: '#c3cbe0',
  water: '#4cc9f5',
  suit: '#e9e2d3',
  skin: '#f0b98c',
  copper: '#c27a4a',
};

/** What the guns of Bồn Cầu fire. Brown for everybody: whose it is shows in its tail. */
export const POO = {
  body: '#b9632c',
  line: '#4a2412',
  /** Splashes and drops of it, from light to dark. */
  bits: ['#d98a4b', '#b9632c', '#8f4a22'],
  eye: '#1c0f0a',
  cheek: '#ff8f9c',
  mouth: '#7a2530',
  tongue: '#ff7b86',
  /** The wavy lines of a bad smell. */
  stink: '#a8b545',
  twinkle: '#ffc428',
};

export const SMOKE = '#f2f3f8';
export const SOOT = '#4a4d63';
export const DUST = '#b9bccb';
export const SPARK = '#ffe27a';
export const WATER = ['#ffffff', '#8fe6ff', '#4cc9f5'];
export const FOAM = ['#ffffff', '#e4f7ff', '#c9ecf5'];
export const ICE = ['#f1fcff', '#c4f0ff', '#86d8f8'];
/** One for each place in KINDS. Everything about an item has it: the item itself, the light around the car and the HUD. */
export const KIND_COLORS = ['#ff3b4e', '#c266ff', '#ffc933', '#37e08b', '#ff8a1f'];
/** A shield that sends shots back. */
export const GOLD = KIND_COLORS[2];
/** Shields, and everything that cannot be hurt. */
export const SHIELD = '#a8f3ff';

/** A colour as the graphics card wants it, 0..1. */
export type Rgb = readonly [r: number, g: number, b: number];

const known = new Map<string, Rgb>();
export function rgb(hex: string): Rgb {
  let c = known.get(hex);
  if (!c) known.set(hex, (c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as unknown as Rgb));
  return c;
}

/** Mix two hex colours; t = 0 gives `a`. */
export function mix(a: string, b: string, t: number): string {
  const part = (hex: string, i: number) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  const channel = (i: number) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t);
  return `#${[0, 1, 2].map((i) => channel(i).toString(16).padStart(2, '0')).join('')}`;
}
