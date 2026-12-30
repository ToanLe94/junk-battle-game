import type { CarState } from '../game/car';
import { DEFENSE, type CarSpec, type ShieldSkill, type Skill } from '../game/tuning';
import { ahead, type CarView, type Pose } from './carView';
import { OWN_CYCLONE } from './cyclone';
import { pop } from './ease';
import type { Fx } from './fx';
import { facing, type Point, type Way } from './ground';
import { packStill } from './liquid';
import { rgb, type Rgb } from './palette';
import type { ParticleKind } from './particles';
import type { Pen } from './pen';
import { scatter, strew, type Bits } from './shotKit';

// What every look of a skill has that lasts a while (kits/*.ts), and what several of them are drawn with. All of it stays low,
// behind the car or see-through, so its driver always sees the road.

export const PLAIN: Rgb = [1, 1, 1];
export const TURN = 2 * Math.PI;
/** Whatever a skill puts around a car flickers for so many seconds before it goes. */
export const WARNING = 0.4;

/** A car as it is drawn this frame. */
export interface Stand {
  c: CarState;
  pose: Pose;
  spec: CarSpec;
  view: CarView;
  /** Seconds, for what moves by itself. */
  now: number;
  /** Whoever looks at the screen drives it. */
  own: boolean;
}

/** A shield has just stopped something there: `turn` radians from the nose of the car, `up` metres above the ground. `glow` goes from 1 to 0. */
export interface Lit {
  turn: number;
  up: number;
  glow: number;
}

/** A shield has gone off on this side, `turn` radians from the nose the car had then, so many seconds `ago`. */
export interface Pop {
  turn: number;
  ago: number;
}

/** How a skill stands this frame. */
export interface Course {
  /** Seconds since it began, and until it ends: Infinity when nobody knows. */
  since: number;
  left: number;
  /** The number of its effect: see shield.ts. */
  amount: number;
  /** All its numbers. */
  skill: Skill;
  lit: Lit | null;
  /** For a shield that goes off again and again: every time since it came up. */
  pops: readonly Pop[];
}

/** With an item a skill has another look. */
export interface SkillLook {
  begins(fx: Fx, s: Stand): void;
  ends(fx: Fx, s: Stand): void;
  /** Every tick while it lasts. `turn` counts on, for every car from another number. */
  runs?(fx: Fx, s: Stand, turn: number): void;
  draw(pen: Pen, s: Stand, course: Course): void;
  /** For a shield: it has stopped something, turned it away or sent it back. `way` points away from the car. */
  hit?(fx: Fx, s: Stand, at: Point, way: Way): void;
  /** For whatever takes a car up into the air: it has come down, this fast. */
  lands?(fx: Fx, s: Stand, speed: number): void;
}

export const over = ({ x, y, z }: Point, up: number): Point => ({ x, y: y + up, z });
export const backOf = ({ yaw }: Pose): Way => ({ x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) });
export const frontOf = ({ yaw }: Pose): Way => ({ x: Math.sin(yaw), y: 0, z: Math.cos(yaw) });
/** The middle of the back of a car, and its nose. */
export const tailOf = ({ pose, spec }: Stand, up = 0.7): Point => ahead(pose, [0, up, -spec.size.length / 2]);
export const noseOf = ({ pose, spec }: Stand, up = 0.7): Point => ahead(pose, [0, up, spec.size.length / 2]);
export const middleOf = ({ pose, spec }: Stand): Point => over(pose, spec.size.height * 0.5);
/** A place on a circle around a car, `r` metres from its middle and `up` metres above the ground. `turn` 1 is once around, 0 is ahead of its nose. */
export const around = (pose: Pose, turn: number, r: number, up: number): Point => ahead(pose, [r * Math.sin(turn * TURN), up, r * Math.cos(turn * TURN)]);
/** Gone every other moment, as a warning. */
export const flickers = (left: number): boolean => left < WARNING && Math.floor(left * 15) % 2 === 0;
/** Up with a jump, and away again in the last moment. */
export const comes = ({ since, left }: Course, rise = 0.2, fall = 0.12): number => pop(since / rise) * Math.min(1, Math.max(0, left / fall));

/** Metres from side to side of whatever is all around a car. */
export const wideOf = ({ size }: CarSpec): number => Math.hypot(size.width, size.length);
/** Metres from the middle of a car to what stands in front of it. */
export const shieldAt = ({ radius, size }: CarSpec): number => Math.max(radius, size.length / 2) + 0.55;
/** The numbers of the shield that a car has, or had last. */
export const shieldIn = ({ c, spec }: Stand): ShieldSkill => {
  const { strong } = c.slots[DEFENSE];
  return (strong >= 0 ? spec.boosted[strong] : spec.kit?.[DEFENSE]) as ShieldSkill;
};

/** A direction given to the right, up and ahead of a car, in the arena. */
export function turned({ x, y, z }: Way, yaw: number): Way {
  const long = Math.hypot(x, y, z) || 1;
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  return { x: (x * cos + z * sin) / long, y: y / long, z: (z * cos - x * sin) / long };
}

/** Something goes off, `reach` metres in every direction: light, two rings that run over the ground as far as it gets, and bits. */
export function boom(fx: Fx, at: Point, reach: number, light: string, deep: string, bits: readonly Bits[]): void {
  const ground = { x: at.x, y: fx.floor(at) + 0.08, z: at.z };
  fx.flash(at, 0.95 * reach, light, 0.13);
  fx.flash(over(at, 0.3), 0.5 * reach, '#ffffff', 0.08);
  fx.hoop(ground, 1.12 * reach, '#ffffff', 0.3);
  fx.hoop(over(ground, 0.03), reach, deep, 0.46);
  fx.ring(ground, reach, light, 0.24 * reach, 0.4);
  scatter(fx, at, bits);
}

// --- for shields ---

/** A shield has stopped something: a flash and a ring on its outside, and bits of whatever it is made of. */
export const struck = (light: string, bits: readonly Bits[], size = 1.5): NonNullable<SkillLook['hit']> => (fx, _, at, way) => {
  fx.flash(at, size, light, 0.08);
  fx.hoop(at, 1.2 * size, light, 0.26, way);
  strew(fx, at, way, bits);
};

/** What is around a car jumps up: two rings over the ground, light, and bits. `wide` is how far it reaches. */
export function rises(fx: Fx, s: Stand, wide: number, color: string, bits: readonly Bits[]): void {
  fx.hoop(over(s.pose, 0.08), 1.25 * wide, '#ffffff', 0.26);
  fx.hoop(over(s.pose, 0.1), wide, color, 0.4);
  fx.flash(middleOf(s), 1.9, '#ffffff', 0.07);
  scatter(fx, middleOf(s), bits);
}

/** The rings that show how far a shield around a car reaches: on the ground, and light that stands on it. They flicker when only a moment is `left`. */
export function drawRim(pen: Pen, { pose }: Stand, r: number, color: Rgb, high = 0.5, left = Infinity): void {
  const dim = flickers(left) ? 0.35 : 1;
  pen.ring(pen.shapes.hoop, over(pose, 0.07), r, 1, color, 0.9 * dim);
  pen.ring(pen.shapes.wall, pose, r, high, color, 0.5 * dim);
}

/** Wind on the ground that goes round a car as far out as its shield draws others in, `reach` metres from edge to edge. */
export function drawPull(pen: Pen, { pose, spec, now }: Stand, reach: number, color: Rgb, grown: number, left: number): void {
  const far = (spec.radius + reach) * grown;
  const dim = flickers(left) ? 0.3 : 1;
  pen.ring(pen.shapes.whirl, pose, far, 0.45, color, 0.3 * dim, now * 4);
  pen.ring(pen.shapes.whirl, pose, 0.72 * far, 0.6, rgb('#ffffff'), 0.28 * dim, now * 6 + 1);
  pen.ring(pen.shapes.dashes, over(pose, 0.07), far, 1, color, 0.5 * dim, -now * 1.6);
}

/**
 * A tornado of liquid that stands around a car (cyclone.ts), as wide as its shield reaches: it throws out whoever gets in there, and drags
 * them in from as far as the wind on the ground goes. Returns how far it has grown, or 0 while there is none.
 */
export function drawCyclone(pen: Pen, s: Stand, course: Course, water: Rgb, wind: Rgb): number {
  const { pose, spec, c, own } = s;
  const { radius = 4, reach = 0 } = shieldIn(s);
  const grown = comes(course, 0.3);
  const r = radius * grown * (1 + 0.03 * (course.lit?.glow ?? 0));
  if (r <= 0) return 0;
  // Whole for as long as it lasts. In its last moment holes are torn into it, now more and now fewer.
  const torn = flickers(course.left) ? 0.72 : course.left < 0.12 ? 0.85 : 0.08;
  // Higher than the car from outside. Its driver looks over it, and through it where it faces them.
  pen.ring(pen.shapes.cyclone, pose, r, (own ? 0.95 : 1.3) * spec.size.height * grown, water, packStill(torn, (own ? OWN_CYCLONE : 0) + (c.id % OWN_CYCLONE)));
  drawRim(pen, s, r, course.lit && course.lit.glow > 0.4 ? PLAIN : water, 0.6, course.left);
  drawPull(pen, s, reach, wind, grown, course.left);
  return grown;
}

// --- for moving ---

/** What shoots out of the exhausts: how thick and how long, metres, and radians outwards. */
export interface Exhaust {
  shape: 'jet' | 'flame';
  thick: number;
  long: number;
  out: number;
  color: Rgb;
}

/** `power` is its share of the full size. */
export function drawExhausts({ shapes }: Pen, { view, pose, now }: Stand, { shape, thick, long, out, color }: Exhaust, power: number): void {
  if (power <= 0) return;
  view.vents(pose).forEach(({ x, y, z }, i) => {
    const side = i ? 1 : -1;
    const wide = thick * power * (1 + 0.09 * Math.sin(now * 37 + side));
    shapes[shape].add(x, y, z, wide, long * power * (1 + 0.13 * Math.sin(now * 29 + 2 * side)), wide, color, 1, pose.yaw - side * out, Math.PI / 2 + 0.06, side * now * 11);
  });
}

/** Full after a moment, and running dry at the end. */
export const powerOf = ({ since, left }: Course, rise = 0.2, fall = 0.25): number => pop(since / rise) * Math.min(1, Math.max(0, left / fall + 0.15));

/** What a car that sprints loses at its exhausts, first at one and then at the other: a bit every so many ticks. */
export interface Wake {
  kind: ParticleKind;
  colors: readonly string[];
  every: number;
  /** Metres a second backwards, and up. */
  speed: number;
  up?: number;
  size: number;
  life: number;
  stain?: number;
}

export function leaves(fx: Fx, { c, view }: Stand, turn: number, wake: readonly Wake[]): void {
  const vents = view.vents(c);
  const back = backOf(c);
  wake.forEach(({ kind, colors, every, speed, up = 1, size, life, stain }, i) => {
    if ((turn + i) % every) return;
    const { x, y, z } = vents[Math.floor(turn / every) % vents.length];
    const v = speed * fx.random(0.5, 1);
    fx.add(kind, {
      x: x + back.x * 0.6, y, z: z + back.z * 0.6, vx: c.vx * 0.3 + back.x * v + fx.random(-2, 2), vy: fx.random(0.2, 1) * up, vz: c.vz * 0.3 + back.z * v + fx.random(-2, 2),
      size: size * fx.random(0.6, 1), life: life * fx.random(0.7, 1), color: fx.pick(colors), stain,
    });
  });
}

/** Something shoots out of both exhausts, and the car is off. */
export const sprint = (exhaust: Exhaust, light: string, bits: readonly Bits[], wake: readonly Wake[]): SkillLook => ({
  begins(fx, s) {
    const tail = tailOf(s);
    s.view.kick(0, 4);
    for (const tip of s.view.vents(s.pose)) fx.add('star', { ...tip, vx: s.c.vx, vz: s.c.vz, size: 2.2, life: 0.1, color: light });
    fx.hoop(over(s.pose, 0.08), s.spec.radius * 3, '#ffffff', 0.3);
    fx.hoop({ ...tail, y: s.pose.y + 0.1 }, 2.3, light, 0.38);
    strew(fx, tail, backOf(s.pose), bits);
  },
  ends: (fx, s) => strew(fx, tailOf(s), backOf(s.pose), bits, 0.3),
  runs: (fx, s, turn) => leaves(fx, s, turn, wake),
  draw: (pen, s, course) => drawExhausts(pen, s, exhaust, powerOf(course)),
});

/** What a car that flies stands on: a column from under it down to the ground, `wide` metres, and where on the ground it meets that. */
export function columnUnder(pen: Pen, { pose }: Stand): { ground: Point; high: number } {
  const y = pen.floor({ x: pose.x, y: pose.y + 0.3, z: pose.z });
  return { ground: { x: pose.x, y, z: pose.z }, high: Math.max(0, pose.y - y) };
}

// --- pressure that rises before a skill lets go of it ---

/** Every tick while it rises: light runs to where it gathers. */
export function leak(fx: Fx, tips: readonly Point[], power: number, turn: number, color: string): void {
  if (turn % (power > 0.6 ? 1 : 2)) return;
  const { x, y, z } = tips[turn % tips.length];
  const [a, up] = [fx.random(0, TURN), fx.random(-0.7, 1)];
  const [far, life] = [1.2 + 0.8 * power, 0.22];
  const [dx, dy, dz] = [Math.sin(a) * far, up * far, Math.cos(a) * far];
  fx.add('glint', { x: x + dx, y: y + dy, z: z + dz, vx: -dx / life, vy: -dy / life, vz: -dz / life, size: 0.35 + 0.4 * power, life, color: turn % 3 ? '#ffffff' : color });
}

/** At the end of a gun, or at both exhausts: a ball of light that grows and trembles, with rings that close on it. `power` goes from 0 to 1. */
export function drawPressure({ shapes }: Pen, tips: readonly Point[], power: number, now: number, light: string, deep: string): void {
  tips.forEach(({ x, y, z }, i) => {
    const s = (0.35 + 0.95 * power) * (1 + (0.04 + 0.06 * power) * Math.sin(now * 47 + i));
    shapes.ball.add(x, y, z, 0.7 * s, 0.7 * s, 0.7 * s, rgb('#ffffff'), 1);
    shapes.suds.add(x, y, z, 1.25 * s, 1.25 * s, 1.25 * s, rgb(light), 0.4 + 0.5 * power);
    shapes.star.add(x, y, z, 0.75 * s, 0.75 * s, 0.75 * s, rgb(deep), 1, now * 11, now * 8);
    for (let k = 0; k < 2; k++) {
      const t = 1 - ((now * (1.6 + 2 * power) + i / 2 + k / 2) % 1);
      const r = s * (0.6 + 1.5 * t);
      const { yaw, pitch } = facing({ x: Math.sin(now * 3 + k * 2), y: 1, z: Math.cos(now * 3 + k * 2) });
      shapes.hoop.add(x, y, z, r, 1, r, rgb(deep), 0.9 * (1 - t), yaw, pitch);
    }
  });
}
