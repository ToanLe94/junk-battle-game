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
  lava: '#f0641f',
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
/** From white-hot to the edge of a flame. */
export const FIRE = ['#ffe9a6', '#ffb13d', '#ff7a2b'];
/** A fire that burns cold: what drives a refrigerator. */
export const COLD_FIRE = '#35c8ff';
/** Soap and its foam. */
export const LATHER = ['#ffffff', '#ffd3ea', '#ff9ccf'];
/** Boards and splinters, and toast with its crust. From light to dark. */
export const WOOD = ['#f3d29a', '#d99a55', '#a8662f'];
export const BREAD = ['#fbe3b0', '#f2c380', '#b0702f'];
/** Cooking oil and melted butter, from the light on them to their depth. */
export const OIL = ['#ffe08a', '#ffb52e', '#d9820f'];
export const BUTTER = ['#fff0a0', '#ffd83d', '#f0b41c'];
/** A fried egg, and what is left of one. */
export const EGG = { white: '#fffdf4', edge: '#eec98d', yolk: '#ffb21c' };
export const EGG_BITS = ['#ffffff', '#ffb21c', '#fff1c2'];
/** Popped corn, and cooked rice. */
export const CORN = ['#fffaf0', '#ffe9ad', '#ffd25e'];
export const RICE = ['#fffdf6', '#ffffff', '#ece3d0'];
/** What goes into a blender: strawberries, bananas, apples and something green. */
export const FRUIT = ['#ff5c8f', '#ffc93d', '#f0383f', '#a8dc4a'];
/** What gets cut on a board. */
export const GREENS = ['#7ed957', '#ff8a3c', '#ff5a4d'];
/** Out of the drum of a washing machine. */
export const CLOTHES = ['#ff8fc4', '#ffd36b', '#7fb4ff', '#8fe6c2', '#ff9a76'];
/** Pots and knives, and what sticks to the ones that nobody has washed. */
export const STEEL = ['#dfe5f2', '#aab2c8', '#7a829c'];
export const GRIME = ['#c39a5c', '#94672f', '#5f3f1e'];
/** What ties dirty dishes together. */
export const SPELL = ['#ffffff', '#8cf3ff', '#2fc4ff'];
/** What comes out of a microwave, from cool to hot. */
export const WAVES = ['#ffd75a', '#ff9a3d', '#ff4b2e'];
/** Steam under pressure. */
export const STEAM = ['#ffffff', '#eef2fb', '#d5dcee'];
/** The clouds of Sao Mộc, where a car falls into them. */
export const CLOUD = ['#f8dcab', '#eab57f', '#c9825a'];
/** Laid rope, and chewing gum, from light to dark. */
export const ROPE = ['#f0cd92', '#c88f4e', '#8d5a2b'];
export const GUM = ['#ffd3ec', '#ff8fce', '#f25fa8'];
/** Whatever does harm to everybody has rings of this colour: the traps from the sky. */
export const DANGER = '#ff3a24';
/** Lightning from its core to its edge, and the storm that it comes from. */
export const BOLT = ['#ffffff', '#c3d8ff', '#5f8bff'];
export const STORM = ['#7784b8', '#4a5588', '#323a63'];
/** The golden things that fall only once a minute, from their light to their depth. */
export const PRIZE = ['#fff3a8', '#ffcb1f', '#e08a00'];
/** Every weapon from the sky: nothing else that falls has this colour. */
export const WEAPON = '#ff5fd2';
/**
 * One for each place in KINDS, then one for each in HAZARDS, one for each in POWERS, one for each in GEAR, and one for what a beacon calls
 * down. Everything about an item has it: the item
 * itself, the moment it is picked up and the HUD. The aura that it lights around the car has AURA_TONES.
 */
export const KIND_COLORS = [
  '#ff3b4e', '#c266ff', '#ffc933', '#37e08b', '#ff8a1f', '#ff4a2e', '#ff86cb', '#e6b873', '#a9bfec', '#2fe0ff', BOLT[2], '#c4f52e',
  '#7dffb0', '#b7c6dd', WEAPON, WEAPON, WEAPON, WEAPON, WEAPON, PRIZE[1], PRIZE[1], PRIZE[1], DANGER,
];
/**
 * The auras around a car with boosted skills, one for each place in KINDS, like KIND_COLORS: the item that made the skill stronger.
 * Each from the dark edge of what glows to its light heart. The green of the move is measured from the video that the auras are made
 * after; the shield has that wind too, in yellow. The blue lines of light in it became the red of Nộ Cấp 1, the purple of the trap and
 * the orange of Nộ Cấp 2.
 */
export const AURA_TONES = [
  ['#8a0014', '#e0101e', '#ff3a2c', '#ffa48c'],
  ['#3a0a96', '#7a1fe0', '#b44dff', '#e3b3ff'],
  ['#7a5200', '#d9a400', '#ffe01f', '#fff7b0'],
  ['#0e5420', '#1c9640', '#2fe073', '#b8ffcc'],
  ['#8a2600', '#e04e0a', '#ff8a1f', '#ffc68c'],
];
/** What streams past on both sides of the picture while the move of a car carries it along. */
export const RUSH_COLORS: Record<string, string> = {
  toilet: WATER[2], pan: FIRE[1], lavabo: WATER[2], refrigerator: ICE[1], washingMachine: WATER[1],
  microwave: FIRE[2], toaster: BREAD[1], blender: FRUIT[0], riceCooker: STEAM[0], choppingBoard: WAVES[0],
};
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
