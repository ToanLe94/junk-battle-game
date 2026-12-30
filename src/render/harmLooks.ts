import { has } from '../game/effects';
import { clamp } from '../game/math';
import { ahead } from './carView';
import { pop } from './ease';
import type { Fx } from './fx';
import { facing, type Point } from './ground';
import { SCRAPS } from './itemLooks';
import { CUFFED } from './powerShapes';
import { BUTTER, FIRE, FOAM, FRUIT, GUM, ICE, LATHER, OIL, RICE, SOOT, SPARK, SPELL, STEEL, WATER, rgb, type Rgb } from './palette';
import type { Pen } from './pen';
import { scatter } from './shotKit';
import type { Stand } from './skillKit';
import type { Swarm } from './swarm';

// What others have done to a car, for as long as it lasts (effects.md, 3.3 and 3.14). The same harm looks different from every
// car: what slows somebody down is oil, ice, foam, rice, a whirl or a knife in the tyre.

const PLAIN: Rgb = [1, 1, 1];
/** A plunger that holds a car has this colour when nobody knows whose it is. */
export const GRIP = '#ff5d4d';

/** What the view knows about it, apart from the car itself. Cars are named by their id: whose work it is. */
export interface Harm {
  /** Who holds its wheels, or which trap from the sky, in which colour, and since when, seconds. */
  root?: string;
  holder?: string;
  since?: number;
  /** How big the plunger is that does it, times the ordinary one. */
  big?: number;
  /** Who slows it down. */
  slow?: string;
  /** Whose trap or trail it slides on. '' is water: whatever else has sent it off. null when it does not slide. */
  slick: string | null;
}

/** Where its wheels are: the front left one first, 1 is the edge of the car. */
const WHEELS = [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const;
const wheelsOf = ({ pose, spec: { size }, now }: Stand): Wheel[] =>
  WHEELS.map(([side, end], w) => ({ at: ahead(pose, [side * 0.5 * size.width, 0.02, end * 0.33 * size.length]), w, side, yaw: pose.yaw, now }));
/**
 * A ball and chain for every wheel, right where the wheels of this car really are: the foot of the wheel, which way the ball lies, and
 * how big they are. It lies to the side of the car, for the front wheels a little ahead, and for the others a little behind.
 */
export const fettersOf = ({ view, pose }: Stand): { at: Point; turn: number; size: number }[] =>
  view.feet(pose).map(({ r, ...at }, w) => ({ at, turn: view.heading(pose) + WHEELS[w][0] * (Math.PI / 2 - 0.4 * WHEELS[w][1]), size: r / CUFFED }));
/** Where it burns. [to the right, metres up, ahead, size], in shares of its width and length */
const BURNING = [
  [-0.4, 0.75, 0.3, 0.9], [0.4, 0.7, 0.18, 1], [0.36, 0.85, -0.36, 1.1], [-0.38, 0.8, -0.3, 1.05], [0, 0.95, 0.5, 0.8], [0.05, 1.1, -0.5, 1.15],
] as const;

/** A car whose wheels are held, or slowed down, and how one of them looks: `w` counts them, `side` is -1 on the left, `at` is its foot. */
interface Wheel {
  at: Point;
  w: number;
  side: number;
  yaw: number;
  now: number;
}
type OnWheel = (pen: Pen, wheel: Wheel) => void;

/** The outside of a wheel: a flat ring that faces that way lies around it. */
const outwards = ({ side, yaw }: Wheel) => facing({ x: side * Math.cos(yaw), y: 0, z: -side * Math.sin(yaw) });
/** So far out of the wheel, up, and along the car. */
const beside = ({ at, side, yaw }: Wheel, aside: number, up: number, along: number): Point =>
  ({ x: at.x + side * aside * Math.cos(yaw) + along * Math.sin(yaw), y: at.y + up, z: at.z - side * aside * Math.sin(yaw) + along * Math.cos(yaw) });

const lumps = (colors: readonly string[], big: number, flat: number, wet: number): OnWheel => ({ shapes }, wheel) => {
  const { w, now } = wheel;
  for (let i = 0; i < 3; i++) {
    const p = beside(wheel, 0.12 + 0.06 * i, 0.1 + 0.05 * i, 0.34 * (i - 1));
    const s = big * (1 - 0.14 * i) * (1 + 0.07 * Math.sin(now * 5 + w * 1.7 + i * 2));
    shapes.drop.add(p.x, p.y, p.z, s, s * flat, s, rgb(colors[(w + i) % colors.length]), wet);
  }
};
const rice = lumps(RICE, 0.62, 0.7, 0);

/** What slows a car down that burns, when nobody has set it on fire. */
export const LAVA = 'lava';
/** Lava, from bright to dark. */
const MOLTEN = ['#ffc24a', '#f0641f', '#b8361a'];
/** What slows a car down clings to its wheels, by the car that did it. */
const CLOGGED: Record<string, OnWheel> = {
  [LAVA]: lumps(MOLTEN, 0.6, 0.4, 0),
  pan: lumps(OIL, 0.6, 0.5, 1),
  toaster: lumps(BUTTER, 0.62, 0.5, 1),
  // Ice has grown on them.
  refrigerator({ shapes }, wheel) {
    const { at, w, side, yaw, now } = wheel;
    const chunk = 0.5 + 0.04 * Math.sin(now * 5 + w);
    shapes.cube.add(at.x, at.y + 0.24, at.z, chunk, chunk * 0.8, chunk * 1.2, PLAIN, 0, yaw + w);
    for (const lean of [-0.5, 0.45]) {
      const turn = yaw + side * (1.57 + lean);
      const way = facing({ x: Math.sin(turn) * 0.6, y: 0.8, z: Math.cos(turn) * 0.6 });
      shapes.spike.add(at.x, at.y + 0.12, at.z, 0.5, 0.75 - 0.2 * lean, 0.5, PLAIN, 0, way.yaw, way.pitch, w);
    }
  },
  washingMachine: lumps(FOAM, 0.66, 0.85, 0),
  // Rice, and strings of it that hold on to the ground
  riceCooker(pen, wheel) {
    rice(pen, wheel);
    for (let i = 0; i < 2; i++) strand(pen, wheel, 0.5 + 0.2 * i, i ? 0.5 : -0.45, i);
  },
  blender({ shapes }, wheel) {
    const { x, y, z } = beside(wheel, 0.1, 0.02, 0);
    shapes.whirl.add(x, y, z, 0.55, 0.75, 0.55, rgb(FRUIT[0]), 0.95, wheel.now * 14 + wheel.w);
    shapes.whirl.add(x, y, z, 0.4, 0.9, 0.4, PLAIN, 0.8, wheel.now * 18 + wheel.w);
  },
  // Cut open: a knife still sticks in every other one.
  choppingBoard({ shapes }, wheel) {
    const { w, side, yaw, now } = wheel;
    const { x, y, z } = beside(wheel, 0.32, 0.5, 0);
    if (w % 3 === 0) shapes.knife.add(x, y, z, 0.85, 0.85, 0.85, PLAIN, 0, yaw - (side * Math.PI) / 2 + 0.3, -0.45);
    const { yaw: a, pitch } = outwards(wheel);
    shapes.crescent.add(x, y - 0.1, z, 0.5, 1, 0.5, PLAIN, 0.5 + 0.4 * Math.sin(now * 13 + w * 2), a, pitch, 0, w * 1.4);
  },
};
/** Whoever has no trap of this kind slows others down with water. */
const wet = lumps(WATER, 0.5, 0.5, 1);

/** A string from the ground up to a wheel, which pulls at it. */
function strand({ shapes }: Pen, wheel: Wheel, out: number, along: number, i: number): void {
  const { now, w } = wheel;
  const [a, b] = [beside(wheel, 0.05, 0.45, 0.2 * along), beside(wheel, out, 0, along)];
  const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const long = Math.hypot(dx, dy, dz);
  const thick = 0.12 + 0.03 * Math.sin(now * 9 + w * 2 + i * 3);
  shapes.drop.add(a.x + dx / 2, a.y + dy / 2, a.z + dz / 2, thick, thick, 1.1 * long, rgb(RICE[1]), 1, Math.atan2(dx, dz), Math.asin(dy / long));
}

const gum = lumps(GUM, 0.74, 0.6, 1);
/** Loops around a car come from outside and snap tight one after the other, so many seconds apart. */
const TIGHT = 0.24;
const NEXT = 0.09;
/**
 * One loop around a car, `up` of its height above the ground: as wide and long as the car, so many times over. `tilt` lifts its front.
 * `i` says when it is its turn to snap tight. The car pulls at it.
 */
function loopAround(shape: Swarm, { pose, spec: { size }, now }: Stand, up: number, big: number, tilt: number, i: number, since: number): void {
  const tight = pop((since - NEXT * i) / TIGHT);
  const k = big * (1 + 1.1 * (1 - tight));
  const pull = 0.02 * Math.sin(now * 29 + 2 * i);
  // Still wide, it comes in level: tilted, it would cut into the ground.
  shape.add(pose.x, pose.y + up * size.height, pose.z, k * size.width / 2, 1.3, k * size.length / 2, PLAIN, 0, pose.yaw + pull, tilt * Math.min(1, tight) ** 2 + pull);
}
/** At its nose and at its tail, so that everybody gets to see it, and its driver too: `up` of its height above the ground, `out` metres in front of the car. */
function atBothEnds({ pose, spec: { size } }: Stand, up: number, out: number, put: (at: Point, yaw: number) => void): void {
  for (const end of [1, -1]) put(ahead(pose, [0, up * size.height, end * (size.length / 2 + out)]), pose.yaw + (end > 0 ? 0 : Math.PI));
}

/** What holds the wheels of a car, by the car or the trap from the sky that did it, `since` so many seconds. A plunger for whoever is not in here. */
const HELD: Record<string, (pen: Pen, s: Stand, wheels: Wheel[], since: number) => void> = {
  // Rings of blue energy around every wheel, and lightning from one to the other (the picture in the user's document)
  lavabo({ shapes }, { now }, wheels) {
    const step = Math.floor(now * 12);
    wheels.forEach((wheel, w) => {
      const { yaw, pitch } = outwards(wheel);
      const { x, y, z } = beside(wheel, 0.16, 0.42, 0);
      const beat = 1 + 0.07 * Math.sin(now * 13 + w);
      shapes.hoop.add(x, y, z, 0.66 * beat, 1, 0.66 * beat, rgb(SPELL[2]), 1, yaw, pitch);
      shapes.dashes.add(x, y, z, 0.86 * beat, 1, 0.86 * beat, rgb(SPELL[1]), 1, yaw, pitch, 0, now * 6 + w);
      shapes.hoop.add(x, y - 0.4, z, 0.8 * beat, 1, 0.8 * beat, rgb(SPELL[1]), 0.8);
      const next = beside(wheels[[1, 3, 0, 2][w]], 0.16, 0.42, 0);
      if ((step + w) % 3 === 0) {
        const [dx, dy, dz] = [next.x - x, next.y - y, next.z - z];
        const long = Math.hypot(dx, dy, dz) || 1;
        shapes.arc.add(x, y, z, 1.4, 1.4, long, rgb(SPELL[2]), 1, Math.atan2(dx, dz), Math.asin(dy / long), step + w);
      } else if ((step + w) % 3 === 1) shapes.star.add(x, y + 0.2, z, 0.42, 0.42, 0.42, rgb(SPELL[1]), 1, step, step * 1.7);
    });
  },
  // Frozen to the ground by the big block of Tủ Lạnh: every wheel in a lump of ice with crystals around it
  refrigerator({ shapes }, { now }, wheels) {
    for (const { at, w, side, yaw } of wheels) {
      const lump = 1 + 0.03 * Math.sin(now * 6 + w);
      shapes.ice.add(at.x, at.y + 0.42, at.z, 0.95 * lump, 0.86, 1.3 * lump, rgb(ICE[2]), 0.5, yaw + 0.15 * (w - 1.5));
      shapes.cube.add(at.x, at.y + 0.2, at.z, 0.72, 0.42, 1, PLAIN, 0, yaw + w);
      for (const lean of [-0.7, 0, 0.6]) {
        const turn = yaw + side * (1.57 + lean);
        const way = facing({ x: Math.sin(turn) * 0.6, y: 0.8, z: Math.cos(turn) * 0.6 });
        shapes.spike.add(at.x, at.y + 0.05, at.z, 0.6, 1 - 0.25 * Math.abs(lean), 0.6, PLAIN, 0, way.yaw, way.pitch, w);
      }
    }
  },
  // In a big bubble, up to the roof in foam
  washingMachine({ shapes }, { pose, spec: { size }, now }, wheels) {
    const wide = 1.12 * Math.hypot(size.width, size.length);
    const wobble = 0.035 * Math.sin(now * 8);
    shapes.shell.add(pose.x, pose.y + 0.5 * size.height, pose.z, wide * (1 + wobble), 1.2 * size.height * (1 - wobble), wide * (1 + wobble), rgb(LATHER[1]), 0.22, pose.yaw);
    for (const wheel of wheels) {
      CLOGGED.washingMachine({ shapes } as Pen, wheel);
      const { x, y, z } = beside(wheel, 0.3, 0.5 + 0.15 * Math.sin(now * 3 + wheel.w), 0.2);
      shapes.suds.add(x, y, z, 0.42, 0.42, 0.42, PLAIN, 0.2);
    }
  },
  // Strings of rice on all sides, pulled tight
  riceCooker(pen, { now }, wheels) {
    for (const wheel of wheels) {
      rice(pen, wheel);
      for (let i = 0; i < 4; i++) strand(pen, wheel, 0.65 + 0.3 * (i % 2) + 0.06 * Math.sin(now * 7 + i), 0.85 * (i / 1.5 - 1), i);
    }
  },
  // Kẹo Cao Su: on all four wheels, drawn into strings, and a bubble at its nose that swells for as long as it is stuck
  gum(pen, { pose, spec: { size }, now }, wheels, since) {
    for (const wheel of wheels) {
      const { at, side, yaw, w } = wheel;
      const pull = 1 + 0.07 * Math.sin(now * 8 + 2 * w);
      gum(pen, wheel);
      pen.shapes.gummy.add(at.x, at.y, at.z, 1, 2 - pull, pull, PLAIN, 1, yaw + (side * Math.PI) / 2);
    }
    const s = (0.3 + 0.3 * since) * (1 + 0.04 * Math.sin(now * 11));
    const at = ahead(pose, [0, 0.36 * size.height, size.length / 2 + 0.42 * s]);
    pen.shapes.ball.add(at.x, at.y, at.z, s, s, s, rgb(GUM[1]), 1);
  },
  // Dây Thừng: three times around it, and a bow
  rope({ shapes }, s, _, since) {
    [0.15, 0.25, 0.35].forEach((up, i) => loopAround(shapes.rope, s, up, 1.12 - 0.04 * i, 0.05 * (i % 2 ? -1 : 1), i, since));
    const tied = pop((since - 3 * NEXT) / TIGHT);
    if (tied > 0) atBothEnds(s, 0.27, 0.32, ({ x, y, z }, yaw) => shapes.bow.add(x, y, z, 1.6 * tied, 1.6 * tied, 1.6 * tied, PLAIN, 0, yaw));
  },
  // Xích Sắt: two chains that cross at its sides, each held by a padlock at one end of the car
  chain({ shapes }, s, _, since) {
    [1, -1].forEach((side, i) => loopAround(shapes.chain, s, 0.25, 1.13, 0.17 * side, i, since));
    const shut = pop((since - 2 * NEXT) / TIGHT);
    const rattle = 0.09 * Math.sin(s.now * 27);
    if (shut > 0) atBothEnds(s, 0.26, 0.42, ({ x, y, z }, yaw) => shapes.lock.add(x, y, z, 1.25 * shut, 1.25 * shut, 1.25 * shut, PLAIN, 1, yaw + rattle));
  },
  // Trói Chân Tất Cả: a ball and chain at every wheel. They hop when they come down, and then the car pulls at them.
  shackle({ shapes }, s, _, since) {
    const hop = 0.5 * Math.abs(Math.sin(since * 14)) * Math.exp(-since * 9);
    fettersOf(s).forEach(({ at, turn, size }, w) => shapes.fetter.add(at.x, at.y + hop, at.z, size, size, size, PLAIN, 0, turn + 0.07 * Math.sin(s.now * 21 + 2 * w)));
  },
};

/** Metres across of a plunger on the roof of a car, for a trap of this size: grown with it, but not as much, or there would be more plunger than car. */
const onRoof = (big: number): number => 1.35 * (1 + 0.4 * (big - 1));

/** The plunger that caught it, pumping. A giant one is only ordinary for whoever sits under it: they have to see past it. */
function drawPlunger(pen: Pen, { pose, spec: { size, radius }, now, own }: Stand, color: Rgb, big: number): void {
  const pump = Math.sin(now * 13);
  const s = onRoof(own ? 1 : big);
  pen.shapes.plunger.add(pose.x, pose.y + size.height * 0.92, pose.z, s * (1 - 0.07 * pump), s * (1 + 0.16 * pump), s * (1 - 0.07 * pump), color, 0, pose.yaw + 0.8, 0.12 * Math.sin(now * 26));
  pen.ring(pen.shapes.wall, pose, radius + 0.45, 0.35, color, 0.5);
}

export function drawHarm(pen: Pen, s: Stand, { root = '', holder = GRIP, since = Infinity, big = 1, slow = '', slick }: Harm): void {
  const { c, pose, spec: { size, radius }, now } = s;
  if (c.effects.length === 0 && slick === null) return;
  const { shapes } = pen;
  const mark = { x: pose.x, y: pose.y + 0.07, z: pose.z };
  const wheels = wheelsOf(s);
  /** A place on a circle around the car. `turn` 1 is once around. */
  const around = (turn: number, r: number): [x: number, z: number] => [pose.x + r * Math.sin(2 * Math.PI * turn), pose.z + r * Math.cos(2 * Math.PI * turn)];

  if (has(c, 'root')) {
    const color = rgb(holder);
    if (HELD[root]) HELD[root](pen, s, wheels, since);
    else drawPlunger(pen, s, color, big);
    pen.ring(shapes.dashes, mark, radius + 0.45, 1, color, 0.95, now * 2.4);
  } else if (has(c, 'slow')) for (const wheel of wheels) (CLOGGED[slow] ?? wet)(pen, wheel);
  if (has(c, 'freeze')) {
    // In a block of ice, with crystals all around.
    shapes.ice.add(pose.x, pose.y + size.height * 0.52, pose.z, size.width * 1.22, size.height * 1.1, size.length * 1.18, rgb(ICE[2]), 0.55, pose.yaw);
    for (let i = 0; i < 9; i++) {
      const a = 2 * Math.PI * (i / 9 + 0.05);
      const [x, z] = around(i / 9 + 0.05, radius + 0.2);
      const tall = [1.5, 0.9, 1.2][i % 3];
      const { yaw, pitch } = facing({ x: 0.42 * Math.sin(a), y: 0.9, z: 0.42 * Math.cos(a) });
      shapes.spike.add(x, pose.y, z, 0.85 * tall, tall, 0.85 * tall, PLAIN, 0, yaw, pitch, i);
    }
  }
  if (has(c, 'spin')) {
    // Seeing stars, while butter flies off its wheels
    for (let i = 0; i < 6; i++) {
      const [x, z] = around(now * 0.9 + i / 6, 1.45);
      const y = pose.y + size.height * 0.95 + 0.25 * Math.sin(now * 4 + i * 2);
      if (i % 2) shapes.star.add(x, y, z, 0.62, 0.62, 0.62, rgb(SPARK), 1, now * 4);
      else shapes.butter.add(x, y, z, 0.55, 0.55, 0.55, PLAIN, 1, now * 5 + i, 0.4);
    }
    pen.ring(shapes.crescent, { ...mark, y: pose.y + 0.3 }, radius + 0.5, 1, rgb(BUTTER[0]), 0.9, now * 9);
    pen.ring(shapes.crescent, { ...mark, y: pose.y + 0.3 }, radius + 0.5, 1, rgb(BUTTER[1]), 0.9, now * 9 + Math.PI);
  }
  if (has(c, 'burn')) {
    // The wind of driving bends the flames back.
    const speed = Math.hypot(c.vx, c.vz) || 1;
    const wind = clamp(speed / 18, 0, 1) * 0.8;
    const { yaw, pitch } = facing({ x: (-wind * c.vx) / speed, y: 1, z: (-wind * c.vz) / speed });
    BURNING.forEach(([x, y, z, big], i) => {
      const at = ahead(pose, [x * size.width, y, z * size.length]);
      const f = big * (0.85 + 0.2 * Math.sin(now * 13 + i * 2.3));
      shapes.flame.add(at.x, at.y, at.z, 0.85 * f, f * (1.1 + 0.18 * Math.sin(now * 31 + i)), 0.85 * f, rgb(FIRE[2]), 1, yaw, pitch, i + now * 5);
    });
  }
  // Foam up to its axles, or butter and oil under them
  if (slick === 'washingMachine' && slow === '') for (const wheel of wheels) CLOGGED.washingMachine(pen, wheel);
  else if (slick === 'toaster' && slow !== 'toaster') for (const wheel of wheels) melted(pen, wheel);
}
const melted = lumps(BUTTER, 0.56, 0.42, 1);

/** What flies up at the wheels of a car that slides, by the car whose trap or trail that is. Water for all others. */
const SPLASHES: Record<string, (fx: Fx, at: Point, turn: number) => void> = {
  pan: (fx, at, turn) => spatter(fx, at, OIL[turn % 3], 0.4),
  toaster: (fx, at, turn) => spatter(fx, at, BUTTER[turn % 3], 0.42),
  refrigerator: (fx, at, turn) => fx.add(turn % 4 ? 'smoke' : 'chip', { ...at, ...away(fx), size: fx.random(0.2, 0.35), life: 0.45, color: turn % 4 ? ICE[turn % 3] : '#ffffff' }),
  washingMachine(fx, at, turn) {
    fx.add('smoke', { ...at, vy: 0.4, size: fx.random(0.4, 0.7), life: 0.4, color: fx.pick(FOAM) });
    if (turn % 6 === 0) fx.add('suds', { ...at, vy: 1.5, size: fx.random(0.25, 0.45), life: 0.8, color: fx.pick(LATHER) });
  },
};
const away = (fx: Fx) => ({ vx: fx.random(-3, 3), vy: fx.random(2, 4), vz: fx.random(-3, 3) });
const spatter = (fx: Fx, at: Point, color: string, size: number): void => fx.add('drop', { ...at, ...away(fx), size: fx.random(0.55, 1) * size, life: 0.42, color });

/** Every tick. `turn` counts on, for every car from another number. */
export function tickHarm(fx: Fx, { c, spec: { size } }: Stand, { root, slow, slick }: Harm, turn: number): void {
  const somewhere = (up: number) => ahead(c, [fx.random(-0.5, 0.5) * size.width, up, fx.random(-0.4, 0.4) * size.length]);
  if (has(c, 'burn')) {
    const at = ahead(c, [fx.random(-0.4, 0.4) * size.width, fx.random(0.7, 1.3), fx.random(-0.45, 0.45) * size.length]);
    if (turn % 5 === 0) fx.add('flame', { ...at, vx: c.vx * 0.6, vy: 2, vz: c.vz * 0.6, size: fx.random(0.5, 0.85), life: 0.4, color: fx.pick(FIRE) });
    if (turn % 9 === 0) fx.add('smoke', { ...at, vx: c.vx * 0.4, vy: fx.random(2.5, 4), vz: c.vz * 0.4, size: fx.random(0.6, 1), life: 0.7, color: SOOT });
  }
  if (has(c, 'root') && root === 'lavabo' && turn % 4 === 0) {
    fx.add('glint', { ...somewhere(0.4), vx: fx.random(-3, 3), vy: fx.random(1, 5), vz: fx.random(-3, 3), size: fx.random(0.4, 0.7), life: 0.28, color: fx.pick(SPELL) });
  }
  if (has(c, 'root') && root === 'chain' && turn % 9 === 0) fx.add('glint', { ...somewhere(0.8), vy: 2, size: 0.5, life: 0.22, color: SPARK });
  if (has(c, 'slow') && slow === LAVA && turn % 3 === 0) {
    const at = somewhere(0.2);
    fx.add('drop', { ...at, vx: c.vx * 0.3 + fx.random(-2.5, 2.5), vy: fx.random(3, 6), vz: c.vz * 0.3 + fx.random(-2.5, 2.5), size: fx.random(0.2, 0.42), life: 0.5, color: fx.pick(MOLTEN) });
    if (turn % 6 === 0) fx.add('glint', { ...at, vx: fx.random(-1, 1), vy: fx.random(3, 6), vz: fx.random(-1, 1), size: fx.random(0.3, 0.5), life: 0.5, color: MOLTEN[0] });
  }
  if (has(c, 'slow') && turn % 10 === 0) {
    if (slow === 'refrigerator') fx.add('smoke', { ...somewhere(0.3), vx: c.vx * 0.5, vy: 0.3, vz: c.vz * 0.5, size: fx.random(0.5, 0.8), life: 0.4, color: fx.pick(ICE) });
    if (slow === 'choppingBoard') fx.add('glint', { ...somewhere(0.4), vx: c.vx * 0.5, vy: 2, vz: c.vz * 0.5, size: 0.5, life: 0.25, color: SPARK });
  }
  if (slick === null || !c.grounded || turn % 2) return;
  for (const side of [-1, 1]) {
    const at = ahead(c, [side * size.width * 0.45, 0.15, fx.random(-0.4, 0.4) * size.length]);
    if (SPLASHES[slick]) SPLASHES[slick](fx, at, turn);
    else spatter(fx, at, WATER[turn % 3], 0.55);
  }
}

/** Whatever has held the wheels of a car lets go. */
export function letGo(fx: Fx, { c, spec, own }: Stand, root: string, color: string, big = 1): void {
  const top = { x: c.x, y: c.y + spec.size.height * 0.92, z: c.z };
  const foot = { x: c.x, y: c.y + 0.3, z: c.z };
  switch (root) {
    case 'lavabo':
      fx.hoop({ ...foot, y: c.y + 0.1 }, spec.radius * 1.9, SPELL[2], 0.28);
      fx.glints(foot, 8, SPELL, { reach: 2, size: 0.8, life: 0.32 });
      break;
    case 'refrigerator': // the ice breaks
      fx.hoop({ ...foot, y: c.y + 0.1 }, spec.radius * 1.9, ICE[2], 0.28);
      fx.burst('chip', foot, 14, ['#ffffff', ICE[1]], { speed: 6, up: 6, size: 0.4, life: 0.8 });
      break;
    case 'washingMachine': // the bubble bursts
      fx.hoop({ ...foot, y: c.y + 0.5 * spec.size.height }, spec.radius * 1.7, LATHER[1], 0.22);
      fx.burst('drop', { ...foot, y: c.y + 0.5 * spec.size.height }, 12, [...WATER, LATHER[1]], { speed: 7, up: 5, size: 0.34, life: 0.5 });
      fx.burst('suds', top, 5, LATHER, { speed: 4, up: 2, size: 0.45, life: 0.9 });
      break;
    case 'riceCooker': // the strings tear
      fx.burst('drop', foot, 14, RICE, { speed: 6, up: 6, size: 0.26, life: 0.6 });
      break;
    case 'gum': // so does this, and its bubble bursts
      fx.hoop({ ...foot, y: c.y + 0.36 * spec.size.height }, spec.radius * 1.8, GUM[0], 0.24);
      scatter(fx, foot, SCRAPS.gum);
      break;
    case 'shackle': // the cuffs spring open
      fx.hoop({ ...foot, y: c.y + 0.1 }, spec.radius * 2.2, color, 0.3);
      scatter(fx, foot, SCRAPS.shackle);
      break;
    case 'rope':
    case 'chain': { // it breaks, and what it was tied with flies off
      const mid = { ...foot, y: c.y + 0.26 * spec.size.height };
      fx.hoop(mid, spec.radius * 1.9, color, 0.26);
      scatter(fx, mid, SCRAPS[root]);
      for (const side of [-1, 1]) {
        fx.add(root === 'rope' ? 'bow' : 'lock', { ...mid, vx: c.vx + side * fx.random(2, 5), vy: fx.random(7, 10), vz: c.vz + side * fx.random(-3, 3), size: 1, life: 1.3, color: '#ffffff' });
      }
      break;
    }
    default: // the plunger lets go with a pop and flies off
      fx.add('plunger', { ...top, vx: c.vx + fx.random(-3, 3), vy: 10, vz: c.vz + fx.random(-3, 3), size: onRoof(own ? 1 : big), life: 1.2, color });
      fx.hoop(top, 1.5, '#ffffff', 0.22);
      fx.glints(top, 4, ['#ffffff', color], { reach: 1.2, size: 0.8, life: 0.3 });
  }
}

/** The knives of a trap have cut a car open. */
export function cutOpen(fx: Fx, at: Point, color: string): void {
  fx.flash(at, 1.9, '#ffffff', 0.07);
  fx.slash(at, 1.9, '#ffffff', 0.24, { x: 0.35, y: 0.5, z: 0.8 });
  fx.burst('glint', at, 6, [SPARK, '#ffffff'], { speed: 8, up: 6, size: 0.7, life: 0.3 });
  fx.burst('scrap', at, 4, [color, ...STEEL], { speed: 6, up: 6, size: 0.22, life: 0.6 });
}
