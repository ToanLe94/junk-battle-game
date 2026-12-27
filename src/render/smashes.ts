import type { Fx } from './fx';
import type { Point } from './ground';
import { CAR, FOAM, ICE, SMOKE, SOOT, WATER } from './palette';

// What the giant thing of each car leaves behind while it flies, and what happens when it breaks. Every one has its own
// material: water, iron, foam, ice, bubbles, waves, fire, steam and fruit.

interface Look {
  /** The colour of its word on the screen. */
  color: string;
  /** Spins like a frisbee instead of tumbling. */
  flat?: boolean;
  /** Every tick in flight. */
  trail(fx: Fx, at: Point): void;
  /** `ground` is right below `at`. */
  smash(fx: Fx, at: Point, ground: Point): void;
}

const BUBBLES = ['#ffffff', '#bdefff', '#ffd3ee', '#a9d8ff'];
const FRUIT = ['#ff6fae', '#ffb13d', '#ff4d6d', '#b6e34b'];
const FIRE = ['#ffdc6b', '#ff9b45', '#ff5a36'];

/** A bit that hangs in the air behind it. */
const puff = (fx: Fx, at: Point, color: string, size: number, life: number) =>
  fx.add('smoke', { x: at.x + fx.random(-0.6, 0.6), y: at.y + fx.random(-0.6, 0.6), z: at.z + fx.random(-0.6, 0.6), size, life, color });
const drip = (fx: Fx, at: Point, color: string) =>
  fx.add('drop', { x: at.x + fx.random(-0.8, 0.8), y: at.y + fx.random(-0.6, 0.4), z: at.z + fx.random(-0.8, 0.8), vy: fx.random(-1, 2), size: fx.random(0.3, 0.6), life: 0.5, color });
const pick = (fx: Fx, colors: readonly string[]): string => colors[Math.floor(fx.random(0, colors.length))];

/** By car id. */
export const LOOKS: Record<string, Look> = {
  // China breaks and the water comes out: a column, a crown around it, and a puddle that stays for a moment
  toilet: {
    color: '#6fdcff',
    trail: (fx, at) => { drip(fx, at, pick(fx, WATER)); drip(fx, at, pick(fx, WATER)); },
    smash: (fx, at, ground) => {
      fx.flash(at, 6, '#ffffff', 0.1);
      fx.jet(ground, 1.8, 8.5, 0.75);
      fx.crown(ground, 2.7, 3.4, WATER[1], 0.6);
      fx.hoop(ground, 6.5, '#ffffff', 0.35);
      fx.hoop({ ...ground, y: ground.y + 0.06 }, 5, WATER[2], 0.5);
      fx.swirl(ground, 3.6, 1.5, false);
      fx.burst('drop', at, 40, WATER, { speed: 9, up: 11, size: 0.75, life: 0.9, stain: 0.5 });
      fx.burst('scrap', at, 20, [CAR.porcelain, CAR.porcelainShade, CAR.porcelain, '#7fb4ff'], { speed: 9, up: 9, size: 0.75, life: 1.4 });
      fx.glints(at, 6, ['#ffffff', WATER[1]], { reach: 2.6, size: 1.1, life: 0.4 });
    },
  },
  // A slippery flood
  lavabo: {
    color: '#7fb4ff',
    trail: (fx, at) => { drip(fx, at, pick(fx, WATER)); puff(fx, at, pick(fx, BUBBLES), 0.5, 0.4); },
    smash: (fx, at, ground) => {
      fx.flash(at, 5, '#ffffff', 0.14);
      fx.ring(ground, 7, '#7fb4ff', 0.6, 0.6);
      fx.ring(ground, 4.5, '#ffffff', 0.9, 0.45);
      fx.burst('drop', at, 34, WATER, { speed: 11, up: 5, size: 0.6, life: 0.7 });
      fx.burst('smoke', ground, 22, BUBBLES, { speed: 7, up: 2.5, size: 0.9, life: 1.1, height: 0.3 });
      fx.burst('scrap', at, 14, [CAR.porcelain, '#4f86e0', CAR.porcelainShade], { speed: 8, up: 8, size: 0.6, life: 1.2 });
    },
  },
  // Rings like a gong
  pan: {
    color: '#ffc04d',
    flat: true,
    trail: (fx, at) => { puff(fx, at, pick(fx, ['#ffb13d', '#ffdc6b', SMOKE]), 0.6, 0.28); },
    smash: (fx, at, ground) => {
      fx.flash(at, 9, '#ffc04d', 0.2);
      fx.flash(at, 5, '#ffffff', 0.12);
      fx.ring({ ...at, y: at.y - 0.6 }, 9, '#ffc04d', 1, 0.5);
      fx.ring({ ...at, y: at.y - 0.2 }, 6, '#ffffff', 0.6, 0.4);
      fx.ring(ground, 7, '#ff9b45', 1.2, 0.45);
      fx.burst('star', at, 14, ['#ffe27a', '#ffb13d'], { speed: 13, up: 9, size: 0.7, life: 0.4 });
      fx.burst('scrap', at, 10, ['#3d425c', '#ff9b45', '#ffffff', '#ffc933'], { speed: 9, up: 9, size: 0.5, life: 1.2 });
    },
  },
  // Buried in foam
  sink: {
    color: '#9ff0e6',
    trail: (fx, at) => { puff(fx, at, pick(fx, FOAM), fx.random(0.6, 1.1), 0.6); },
    smash: (fx, at, ground) => {
      fx.flash(at, 5, '#ffffff', 0.14);
      fx.ring(ground, 5, '#bff5ee', 1.4, 0.4);
      fx.burst('smoke', ground, 40, FOAM, { speed: 6, up: 4, size: 2.3, life: 1.5, height: 0.6 });
      fx.burst('scrap', at, 14, [CAR.porcelain, '#2fa79c', CAR.copper], { speed: 8, up: 9, size: 0.6, life: 1.3 });
    },
  },
  // Splinters and cold fog
  refrigerator: {
    color: '#b8ecff',
    trail: (fx, at) => { puff(fx, at, pick(fx, ICE), 0.8, 0.45); },
    smash: (fx, at, ground) => {
      fx.flash(at, 7, '#d8f6ff', 0.18);
      fx.ring(ground, 6, ICE[2], 2.2, 0.45);
      fx.burst('scrap', at, 34, ICE, { speed: 11, up: 9, size: 0.7, life: 1.2 });
      fx.burst('smoke', ground, 18, ICE, { speed: 5, up: 1.5, size: 2, life: 1.2, height: 0.4 });
      fx.burst('star', at, 8, ['#ffffff'], { speed: 8, up: 6, size: 0.5, life: 0.35 });
    },
  },
  // Suds, round and round
  washingMachine: {
    color: '#8fd0ff',
    trail: (fx, at) => { puff(fx, at, pick(fx, BUBBLES), fx.random(0.4, 0.8), 0.6); },
    smash: (fx, at, ground) => {
      fx.flash(at, 5, '#ffffff', 0.14);
      for (const [size, up] of [[3, 0.2], [4, 1.3], [5, 2.4]]) fx.ring({ ...ground, y: ground.y + up }, size, '#8fd0ff', 0.5, 0.6);
      fx.burst('smoke', at, 36, BUBBLES, { speed: 6, up: 6, size: 1, life: 1.5 });
      fx.burst('scrap', at, 14, ['#e8edf7', '#8d9cc4', '#2f9fe0'], { speed: 8, up: 9, size: 0.65, life: 1.3 });
    },
  },
  // Waves going out, sparks flying
  microwave: {
    color: '#ffe066',
    trail: (fx, at) => {
      puff(fx, at, pick(fx, ['#ffe066', '#ffb13d', '#ff7de9']), 0.45, 0.25);
      if (fx.random(0, 1) < 0.3) fx.flash({ x: at.x + fx.random(-1, 1), y: at.y + fx.random(-1, 1), z: at.z + fx.random(-1, 1) }, 0.7, '#fff2a8', 0.08);
    },
    smash: (fx, at, ground) => {
      fx.flash(at, 7, '#ffe066', 0.2);
      for (const [size, up, color] of [[8, 0.2, '#ffe066'], [6.4, 1.2, '#ff7de9'], [4.8, 2.2, '#ffe066'], [3.2, 3.2, '#ff7de9']] as const) {
        fx.ring({ ...ground, y: ground.y + up }, size, color, 0.45, 0.6);
      }
      fx.burst('star', at, 18, ['#fff2a8', '#ffe066', '#ff9bf0'], { speed: 9, up: 8, size: 0.6, life: 0.5 });
      fx.burst('scrap', at, 14, ['#eab93f', '#2b2f47', '#ffe99a'], { speed: 8, up: 9, size: 0.6, life: 1.3 });
    },
  },
  // Fire, smoke and toast
  toaster: {
    color: '#ff9b45',
    trail: (fx, at) => { puff(fx, at, pick(fx, FIRE), 0.9, 0.3); puff(fx, at, SOOT, 0.8, 0.6); },
    smash: (fx, at, ground) => {
      fx.flash(at, 11, '#ff9b45', 0.26);
      fx.flash({ ...at, y: at.y + 0.5 }, 7, '#fff0b8', 0.16);
      fx.ring(ground, 8, '#ff9b45', 2.4, 0.5);
      fx.burst('smoke', at, 26, [...FIRE, SOOT, SOOT], { speed: 7, up: 6, size: 2.6, life: 1 });
      fx.burst('scrap', at, 22, ['#b0702f', '#f2c380', '#ea7d33', CAR.metal], { speed: 10, up: 12, size: 0.8, life: 1.6 });
    },
  },
  // A geyser of steam and rice
  riceCooker: {
    color: '#ff8d7f',
    trail: (fx, at) => { puff(fx, at, '#ffffff', fx.random(0.6, 1), 0.45); },
    smash: (fx, at, ground) => {
      fx.flash(at, 6, '#ffffff', 0.16);
      fx.column(ground, 2.3, 13, '#ffffff', 0.7);
      fx.ring(ground, 5, '#fff3dd', 1.6, 0.4);
      fx.burst('smoke', ground, 30, ['#ffffff', '#f1ece2', '#ffffff'], { speed: 3, up: 13, size: 2, life: 1.1, height: 0.5 });
      fx.burst('scrap', at, 44, ['#ffffff', '#fff8e8'], { speed: 7, up: 11, size: 0.2, life: 1.4 });
      fx.burst('scrap', at, 10, ['#e5483d', '#f7ecd6'], { speed: 8, up: 9, size: 0.7, life: 1.3 });
    },
  },
  // Smoothie everywhere
  blender: {
    color: '#ff8fc4',
    trail: (fx, at) => { drip(fx, at, pick(fx, FRUIT)); puff(fx, at, pick(fx, FRUIT), 0.4, 0.3); },
    smash: (fx, at, ground) => {
      fx.flash(at, 6, '#ff8fc4', 0.16);
      fx.ring(ground, 5.5, '#ff6fae', 1.2, 0.45);
      fx.burst('drop', at, 52, FRUIT, { speed: 9, up: 10, size: 0.7, life: 0.9 });
      fx.burst('scrap', at, 14, ['#8b52d6', '#c4f5ff', '#5f35a3'], { speed: 8, up: 9, size: 0.6, life: 1.3 });
    },
  },
};
