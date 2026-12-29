import type { Fx } from './fx';
import type { Point, Way } from './ground';
import { BREAD, BUTTER, CAR, CLOTHES, CORN, DUST, EGG_BITS, FIRE, FOAM, FRUIT, ICE, LATHER, RICE, SMOKE, SOOT, SPARK, SPELL, STEAM, STEEL, WATER } from './palette';

// The giant thing that each car hurls with Nộ Cấp 1: how it flies, what it leaves behind on its way, and what happens when it breaks.
// Every one is made of something else: water, fire, ice, laundry, popcorn, butter, fruit, rice and steel.

interface Look {
  /** The colour of its word on the screen. */
  color: string;
  /** Spins like a frisbee, or flies with its point ahead. Otherwise it tumbles. */
  flight?: 'flat' | 'ahead';
  /** Every tick in flight. */
  trail(fx: Fx, at: Point): void;
  /** `ground` is right below `at`, `way` is where it was going, and it hurts everybody within `reach` metres. */
  smash(fx: Fx, at: Point, ground: Point, way: Way, reach: number): void;
}

/** A bit that hangs in the air behind it, and one that falls. */
const puff = (fx: Fx, at: Point, color: string, size: number, life: number) =>
  fx.add('smoke', { x: at.x + fx.random(-0.6, 0.6), y: at.y + fx.random(-0.6, 0.6), z: at.z + fx.random(-0.6, 0.6), size, life, color });
const drip = (fx: Fx, at: Point, color: string) =>
  fx.add('drop', { x: at.x + fx.random(-0.8, 0.8), y: at.y + fx.random(-0.6, 0.4), z: at.z + fx.random(-0.8, 0.8), vy: fx.random(-1, 2), size: fx.random(0.3, 0.6), life: 0.5, color });
const over = ({ x, y, z }: Point, up: number): Point => ({ x, y: y + up, z });
/** Light, and two rings that run over the ground: the coloured one exactly as far as it hurts. */
const bang = (fx: Fx, at: Point, ground: Point, reach: number, light: string, deep: string): void => {
  fx.flash(at, 1.2 * reach, light, 0.12);
  fx.flash(over(at, 0.4), 0.7 * reach, '#ffffff', 0.08);
  fx.hoop(ground, 1.25 * reach, '#ffffff', 0.32);
  fx.hoop(over(ground, 0.06), reach, deep, 0.48);
};

/** By car id. */
export const LOOKS: Record<string, Look> = {
  // China breaks and the water comes out: a tornado of it, a splash around its foot, and the whirlpool it stands in, which drains at the end
  toilet: {
    color: '#6fdcff',
    trail: (fx, at) => { drip(fx, at, fx.pick(WATER)); drip(fx, at, fx.pick(WATER)); },
    smash: (fx, at, ground) => {
      fx.flash(at, 6, '#ffffff', 0.1);
      fx.tornado(ground, 6.2, 10, WATER[2], 1.25);
      fx.splash(ground, 3, 3.2, WATER[1], 0.75);
      fx.hoop(ground, 6.5, '#ffffff', 0.35);
      fx.hoop(over(ground, 0.06), 5, WATER[2], 0.5);
      fx.swirl(ground, 3.6, 1.5, false);
      fx.burst('drop', at, 40, WATER, { speed: 9, up: 11, size: 0.75, life: 0.9, stain: 0.5 });
      fx.burst('scrap', at, 20, [CAR.porcelain, CAR.porcelainShade, CAR.porcelain, '#7fb4ff'], { speed: 9, up: 9, size: 0.75, life: 1.4 });
      fx.glints(at, 6, ['#ffffff', WATER[1]], { reach: 2.6, size: 1.1, life: 0.4 });
    },
  },
  // On fire all the way, and then it goes up in flames, eggs and all
  pan: {
    color: '#ff9b45',
    flight: 'flat',
    trail(fx, at) {
      for (let i = 0; i < 2; i++) fx.add('flame', { x: at.x + fx.random(-0.9, 0.9), y: at.y + fx.random(-0.2, 0.4), z: at.z + fx.random(-0.9, 0.9), vy: fx.random(0, 2), size: fx.random(0.8, 1.4), life: 0.34, color: fx.pick(FIRE) });
      puff(fx, at, SOOT, 0.7, 0.4);
    },
    smash(fx, at, ground, _, reach) {
      bang(fx, at, ground, reach, FIRE[1], FIRE[2]);
      fx.ring(ground, 1.2 * reach, FIRE[1], 2.4, 0.45);
      fx.burst('flame', ground, 26, FIRE, { speed: 10, up: 7, size: 2, life: 0.6, height: 0.3 });
      fx.burst('smoke', at, 14, [SOOT, FIRE[2], SOOT, SMOKE], { speed: 7, up: 6, size: 2.3, life: 0.9 });
      fx.burst('egg', at, 7, ['#ffffff'], { speed: 10, up: 11, size: 1, life: 1.3 });
      fx.burst('drop', at, 12, EGG_BITS, { speed: 9, up: 8, size: 0.5, life: 0.8, stain: 0.45 });
      fx.burst('glint', at, 10, [SPARK, FIRE[1]], { speed: 14, up: 8, size: 0.8, life: 0.5 });
    },
  },
  // The washbasin is full, and the flood goes off with blue light
  lavabo: {
    color: '#7fb4ff',
    trail(fx, at) {
      drip(fx, at, fx.pick(WATER));
      drip(fx, at, fx.pick(WATER));
      if (fx.random(0, 1) < 0.35) fx.flash({ x: at.x + fx.random(-1.1, 1.1), y: at.y + fx.random(-1.1, 1.1), z: at.z + fx.random(-1.1, 1.1) }, 0.8, SPELL[1], 0.08);
    },
    smash(fx, at, ground, _, reach) {
      bang(fx, at, ground, reach, SPELL[1], SPELL[2]);
      fx.splash(ground, 3.4, 3.2, WATER[1], 0.7);
      fx.ring(ground, 1.15 * reach, SPELL[2], 1.8, 0.5);
      fx.burst('drop', at, 40, WATER, { speed: 13, up: 9, size: 0.75, life: 0.9, stain: 0.55 });
      fx.burst('smoke', ground, 10, FOAM, { speed: 11, up: 2, size: 1.6, life: 0.6, height: 0.3 });
      fx.burst('scrap', at, 12, [CAR.porcelain, '#4f86e0', CAR.porcelainShade], { speed: 8, up: 9, size: 0.6, life: 1.2 });
      fx.burst('glint', at, 12, SPELL, { speed: 15, up: 8, size: 0.95, life: 0.45 });
    },
  },
  // Splinters of ice, and cold mist that stays low
  refrigerator: {
    color: '#b8ecff',
    trail(fx, at) {
      puff(fx, at, fx.pick(ICE), 0.8, 0.45);
      if (fx.random(0, 1) < 0.5) fx.add('flake', { x: at.x + fx.random(-0.9, 0.9), y: at.y + fx.random(-0.9, 0.9), z: at.z + fx.random(-0.9, 0.9), size: fx.random(0.4, 0.7), life: 0.8, color: '#ffffff' });
    },
    smash(fx, at, ground, _, reach) {
      bang(fx, at, ground, reach, '#d8f6ff', ICE[2]);
      fx.spikes(ground, 4.6, 13, 2, 0.9);
      fx.burst('chip', at, 24, ['#ffffff'], { speed: 12, up: 10, size: 0.7, life: 1.2 });
      fx.burst('smoke', ground, 12, ICE, { speed: 8, up: 1.4, size: 2, life: 0.9, height: 0.3 });
      fx.burst('smoke', at, 8, ['#ff9cc8', '#8fe3d4', '#fff6dc'], { speed: 6, up: 6, size: 1.1, life: 0.6 });
      fx.burst('flake', at, 9, ['#ffffff', ICE[1]], { speed: 8, up: 5, size: 0.8, life: 1.3 });
    },
  },
  // A week's washing, in all directions
  washingMachine: {
    color: '#8fd0ff',
    trail(fx, at) {
      drip(fx, at, fx.pick(WATER));
      if (fx.random(0, 1) < 0.4) fx.add('suds', { x: at.x + fx.random(-1, 1), y: at.y + fx.random(-1, 1), z: at.z + fx.random(-1, 1), vy: 0.6, size: fx.random(0.3, 0.6), life: 0.9, color: fx.pick(LATHER) });
    },
    smash(fx, at, ground, _, reach) {
      bang(fx, at, ground, reach, '#ffffff', WATER[1]);
      fx.splash(ground, 2.6, 2.4, WATER[1], 0.65);
      fx.burst('shirt', at, 12, CLOTHES, { speed: 10, up: 11, size: 1.15, life: 1.5 });
      fx.burst('suds', at, 14, LATHER, { speed: 8, up: 5, size: 0.8, life: 1.5 });
      fx.burst('smoke', ground, 9, FOAM, { speed: 9, up: 2, size: 1.4, life: 0.6, height: 0.3 });
      fx.burst('drop', at, 20, WATER, { speed: 10, up: 8, size: 0.6, life: 0.8, stain: 0.45 });
    },
  },
  // It pops once more
  microwave: {
    color: '#ffd25e',
    trail(fx, at) {
      if (fx.random(0, 1) < 0.5) fx.add('popcorn', { x: at.x + fx.random(-0.9, 0.9), y: at.y + fx.random(-0.6, 0.6), z: at.z + fx.random(-0.9, 0.9), vy: fx.random(0, 3), size: fx.random(0.25, 0.45), life: 0.6, color: '#ffffff' });
      puff(fx, at, fx.pick(FIRE), 0.5, 0.25);
    },
    smash(fx, at, ground, _, reach) {
      bang(fx, at, ground, reach, FIRE[0], FIRE[1]);
      fx.ring(ground, 1.15 * reach, FIRE[1], 1.8, 0.45);
      fx.burst('popcorn', at, 34, ['#ffffff'], { speed: 13, up: 13, size: 0.95, life: 1.7 });
      fx.burst('smoke', at, 9, [...CORN, FIRE[1]], { speed: 8, up: 5, size: 1.7, life: 0.6 });
      fx.burst('scrap', at, 10, [CORN[2], '#b5702c'], { speed: 11, up: 9, size: 0.3, life: 1.1 });
      fx.burst('glint', at, 9, [SPARK, FIRE[0]], { speed: 15, up: 8, size: 0.85, life: 0.45 });
    },
  },
  // Butter over everything
  toaster: {
    color: '#ffd83d',
    flight: 'flat',
    trail(fx, at) {
      drip(fx, at, fx.pick(BUTTER));
      if (fx.random(0, 1) < 0.5) puff(fx, at, STEAM[1], 0.7, 0.4);
    },
    smash(fx, at, ground, _, reach) {
      bang(fx, at, ground, reach, BUTTER[0], BUTTER[1]);
      fx.splash(ground, 2.6, 2.2, BUTTER[1], 0.65);
      fx.splat(ground, 2.8, BUTTER[1], 1.8);
      fx.burst('drop', at, 30, BUTTER, { speed: 10, up: 9, size: 0.75, life: 0.9, stain: 0.7 });
      fx.burst('toast', at, 5, ['#ffffff'], { speed: 9, up: 11, size: 1.1, life: 1.4 });
      fx.burst('scrap', at, 16, BREAD, { speed: 10, up: 9, size: 0.45, life: 1.2 });
      fx.burst('smoke', ground, 9, [...STEAM, DUST], { speed: 7, up: 3, size: 1.5, life: 0.7, height: 0.3 });
    },
  },
  // Smoothie everywhere
  blender: {
    color: '#ff8fc4',
    trail(fx, at) {
      drip(fx, at, fx.pick(FRUIT));
      drip(fx, at, fx.pick(FRUIT));
      if (fx.random(0, 1) < 0.4) fx.flash(over(at, 1.6), 0.6, SPARK, 0.08); // its fuse
    },
    smash(fx, at, ground, _, reach) {
      bang(fx, at, ground, reach, '#ffd9e6', FRUIT[0]);
      fx.splash(ground, 3.2, 3, FRUIT[0], 0.7);
      fx.splat(ground, 2.8, FRUIT[0], 1.7);
      fx.burst('drop', at, 40, FRUIT, { speed: 12, up: 11, size: 0.8, life: 0.95, stain: 0.65 });
      for (const kind of ['banana', 'strawberry', 'apple'] as const) fx.burst(kind, at, 4, ['#ffffff'], { speed: 11, up: 12, size: 1, life: 1.4 });
      fx.burst('smoke', at, 8, ['#ffd9e6', '#fff0c4'], { speed: 8, up: 4, size: 1.8, life: 0.6 });
    },
  },
  // It does not break so much as spread
  riceCooker: {
    color: '#fff3dd',
    trail(fx, at) {
      puff(fx, at, fx.pick(STEAM), fx.random(0.6, 1), 0.45);
      if (fx.random(0, 1) < 0.5) drip(fx, at, RICE[1]);
    },
    smash(fx, at, ground, _, reach) {
      bang(fx, at, ground, reach, '#ffffff', RICE[2]);
      fx.splash(ground, 2.2, 2, RICE[2], 0.65);
      fx.splat(ground, 2.2, RICE[1], 2);
      fx.burst('drop', at, 34, RICE, { speed: 8, up: 9, size: 0.42, life: 1, stain: 0.4 });
      fx.burst('rice', at, 5, ['#ffffff'], { speed: 7, up: 9, size: 0.8, life: 1.2 });
      fx.burst('smoke', ground, 12, STEAM, { speed: 6, up: 6, size: 1.7, life: 0.8, height: 0.4 });
    },
  },
  // One big cut, sparks, and a shock wave (the user's document, 9.1)
  choppingBoard: {
    color: '#dfe5f2',
    flight: 'ahead',
    trail(fx, at) {
      fx.add('glint', { x: at.x + fx.random(-0.7, 0.7), y: at.y + fx.random(-0.7, 0.7), z: at.z + fx.random(-0.7, 0.7), size: fx.random(0.4, 0.8), life: 0.22, color: fx.pick(['#ffffff', SPARK]) });
      puff(fx, at, STEEL[0], 0.4, 0.2);
    },
    smash(fx, at, ground, way, reach) {
      const flat = Math.hypot(way.x, way.z) || 1;
      const right = { x: way.z / flat, z: -way.x / flat };
      bang(fx, at, ground, reach, '#ffffff', SPARK);
      // It cuts straight down, and once across
      for (const [size, color, life] of [[7, SPARK, 0.5], [6.4, '#ffffff', 0.42]] as const) fx.slash(at, size, color, life, { x: right.x, y: 0.12, z: right.z });
      for (const [size, color, life] of [[6, STEEL[0], 0.46], [5.4, '#ffffff', 0.38]] as const) fx.slash(over(at, 0.4), size, color, life, { x: 0.3 * right.x, y: 1, z: 0.3 * right.z });
      fx.ring(ground, 1.25 * reach, '#ffffff', 2.4, 0.45);
      fx.burst('glint', at, 34, [SPARK, '#ffffff', FIRE[1], FIRE[0]], { speed: 19, up: 12, size: 1.25, life: 0.6 });
      fx.burst('star', at, 7, ['#ffffff', SPARK], { speed: 12, up: 7, size: 1.3, life: 0.34 });
      fx.burst('scrap', at, 16, STEEL, { speed: 13, up: 11, size: 0.5, life: 1.2 });
      fx.burst('smoke', ground, 12, [DUST, '#ffffff'], { speed: 12, up: 1.5, size: 1.7, life: 0.55, height: 0.2 });
    },
  },
};
