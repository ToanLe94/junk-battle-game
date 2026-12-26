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
};

export const SMOKE = '#f2f3f8';
export const DUST = '#b9bccb';

/** Mix two hex colours; t = 0 gives `a`. */
export function mix(a: string, b: string, t: number): string {
  const part = (hex: string, i: number) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  const channel = (i: number) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t);
  return `#${[0, 1, 2].map((i) => channel(i).toString(16).padStart(2, '0')).join('')}`;
}
