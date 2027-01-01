import { hazardOf, type Item } from '../game/items';
import { DT, clamp } from '../game/math';
import { BEACON, RAPID, SHACKLE, STRIKE, THUNDER, gearOf, isGold, strikesAll, type BeaconSkill, type Hazard, type Tuning } from '../game/tuning';
import { out, pop } from './ease';
import { HURRY, PANIC, ticksLeft } from './fuse';
import type { Fx } from './fx';
import type { Point } from './ground';
import { BUBBLE, FUSE, IRON } from './hazardShapes';
import { BOLT, DANGER, DUST, FIRE, GUM, KIND_COLORS, ROPE, SHIELD, SMOKE, SOOT, SPARK, STEEL, rgb, type Rgb } from './palette';
import type { Pen } from './pen';
import { scatter, type Bits } from './shotKit';
import { boom, over } from './skillKit';

// What falls from the sky (design/systems/items.md and effects.md, 3.17). An item floats and turns in a column of light, to be found
// from far away. One that strikes everybody else is bigger, and shows from all over the arena. A trap stands on the ground, has no
// light over it, and dashes in red around it: keep out.

const PLAIN: Rgb = [1, 1, 1];
/** Comes into sight this many ticks before it lands, falling this many metres each tick. */
const IN_SIGHT = 60;
const FALL_SPEED = 0.75;
/** So many ticks before it is gone it begins to flicker, except for a bomb: that one goes with a bang. */
const FADING = 240;
/** The dashes around a trap are this much wider than its reach: whoever stays outside is safe for sure. */
const CLEAR = 0.3;
/** Traps are drawn this many times as big as they are made: they have to be seen in time, from a car that comes at them. */
const BIG = 1.25;
/** The same for an item that strikes everybody else, and for a golden one, because all of them run for it. */
const GREAT = 1.45;
/** Does everybody run for it? Then it shows from all over the arena. */
const isGreat = (kind: number): boolean => strikesAll(kind) || isGold(kind);
/** What is called down comes as fast as this, metres a second, and this big. */
const JUNK = { speed: 46, size: 2.1 };
/** Bits come off a trap only this near to the player, metres. */
const NEAR = 45;

/** Hops when it has landed, less and less. `age` in ticks. */
const bounce = (age: number): number => Math.abs(Math.sin(age / 9)) * Math.exp(-age / 14);

// --- a bomb and its time ---

/** How a bomb stands `left` seconds before it goes off: it rocks to the other side with every tick, lights up and swells. */
function moodOf(left: number): { lean: number; lit: number; size: number } {
  const ticks = ticksLeft(left);
  const since = Math.ceil(ticks) - ticks;
  const side = Math.ceil(ticks) % 2 ? 1 : -1;
  const panic = clamp(1 - left / PANIC.from, 0, 1);
  const lit = Math.max(0, 1 - 2.5 * since) * (0.35 + 0.65 * clamp(1 - left / HURRY.from, 0, 1));
  return { lean: 0.12 * side * (2 * pop(4 * since) - 1), lit: Math.max(lit, 0.5 * panic), size: BIG * (1 + 0.07 * lit + 0.28 * panic ** 2) };
}

/** The end of its fuse, for one that stands there turned `yaw` and leans over to its side. */
function sparkOf({ x, y, z }: Point, yaw: number, lean: number, size: number): Point {
  const [aside, up] = [FUSE[0] * Math.cos(lean) + FUSE[1] * Math.sin(lean), FUSE[1] * Math.cos(lean) - FUSE[0] * Math.sin(lean)];
  return { x: x + size * aside * Math.cos(yaw), y: y + size * up, z: z - size * aside * Math.sin(yaw) };
}
/** It keeps an eye on the player at this screen. */
const facingEye = ({ x, z }: Point, eye: Point): number => Math.atan2(eye.x - x, eye.z - z);

// --- how they lie there ---

interface Lying {
  item: Item;
  /** The player at this screen. */
  eye: Point;
  /** Seconds: since it landed, until it is over, and for what moves by itself. */
  since: number;
  left: number;
  now: number;
  /** How big it is by now, because something soft gives way when it lands. */
  squash: number;
  /** A direction of its own, so that no two look alike. */
  yaw: number;
}

/** A bubble of gum swells for this many seconds, and is gone for this many. */
const BLOWS = { swell: 2.4, rest: 0.5 };
const blownAt = (now: number, id: number): number => (now + id * 0.83) % (BLOWS.swell + BLOWS.rest);

const LIES: Record<string, (pen: Pen, at: Lying) => void> = {
  bomb({ shapes }, { item, eye, left, now, squash }) {
    const { lean, lit, size } = moodOf(left);
    const yaw = facingEye(item, eye);
    const s = size * squash;
    // `pitch` leans it over the way that `yaw` says, so that has to be its side.
    shapes.pickups[item.kind].add(item.x, item.y, item.z, size, s, size, [1 + 2.6 * lit, 1 - 0.3 * lit, 1 - 0.4 * lit], 1, yaw + Math.PI / 2, -lean, -Math.PI / 2);
    const tip = sparkOf(item, yaw, lean, size);
    const burns = 0.34 + 0.1 * Math.sin(now * 41) + 0.4 * lit;
    shapes.star.add(tip.x, tip.y, tip.z, burns, burns, burns, rgb(SPARK), 1, now * 9, now * 7);
  },
  // A bubble that swells until it bursts
  gum({ shapes }, { item: { id, kind, x, y, z }, now, squash, yaw }) {
    const breath = 0.03 * Math.sin(now * 3 + id);
    const wide = BIG * (1 - breath);
    shapes.pickups[kind].add(x, y, z, wide, BIG * squash * (1 + 2 * breath), wide, PLAIN, 1, yaw);
    const blown = blownAt(now, id) / BLOWS.swell;
    if (blown > 1 || squash < 0.9) return;
    const size = BIG * (0.2 + 0.8 * out(blown) + 0.02 * Math.sin(now * 17));
    shapes.ball.add(x, y + BIG * BUBBLE + 0.46 * size, z, size, size, size, rgb(GUM[1]), 1);
  },
  // It sways like a snake that has seen somebody
  rope({ shapes }, { item: { id, kind, x, y, z }, eye, now, squash }) {
    const sway = 0.3 * Math.sin(now * 1.9 + id);
    shapes.pickups[kind].add(x, y, z, BIG, BIG * squash, BIG, PLAIN, 0, facingEye({ x, y, z }, eye) + sway);
  },
  // The padlock can hardly wait: it hops, and rattles its chain
  chain({ shapes }, { item: { id, kind, x, y, z }, eye, now, squash, yaw }) {
    const t = (now * 0.9 + id * 0.37) % 1;
    const hop = t < 0.45 ? Math.sin((t / 0.45) * Math.PI) : 0;
    shapes.pickups[kind].add(x, y, z, BIG, BIG * squash * (1 - 0.06 * hop), BIG, PLAIN, 0, yaw);
    const size = 0.9 * BIG;
    shapes.lock.add(x, y + BIG * (0.56 * squash + 0.3 * hop), z, size, size, size, PLAIN, 1, facingEye({ x, y, z }, eye) + 0.25 * Math.sin(now * 23) * hop);
  },
};

// --- every frame ---

/** `eye` is the car of the player at this screen, `lag` how many seconds the picture is behind the last tick. */
export function drawItems(pen: Pen, items: Item[], eye: Point, tuning: Tuning, now: number, lag: number): void {
  for (const item of items) {
    const hazard = hazardOf(item.kind, tuning);
    if (hazard) drawTrap(pen, item, hazard, eye, tuning, now, lag);
    else if (item.kind === STRIKE) drawStrike(pen, item, tuning, now, lag);
    else drawItem(pen, item, eye, tuning, now, lag);
  }
}

function drawItem(pen: Pen, item: Item, eye: Point, tuning: Tuning, now: number, lag: number): void {
  const { warning, life, reach } = tuning.drops;
  const { wall, pickups } = pen.shapes;
  const { kind, x, y, z, fall, life: left } = item;
  const color = rgb(KIND_COLORS[kind]);
  const all = isGreat(kind);
  const away = Math.hypot(x - eye.x, z - eye.z);
  const far = clamp((away - 5) / 10, 0, 1);
  const beat = 0.5 + 0.5 * Math.sin(now * 5);
  pen.ring(wall, item, reach, 0.3, color, 0.5 + 0.3 * beat);
  const high = fall > 0 ? fall + lag / DT : 0;
  if (high > 0) {
    // On its way: a column up to the sky, and a ring that closes until it lands.
    const r = reach + (high / warning) * (all ? 12 : 6);
    pen.ring(wall, item, r, 0.4, color, 0.6);
    if (all) drawSignal(pen, item, reach, color, away, now);
    else wall.add(x, y, z, 0.8, 45, 0.8, color, 0.3 + 0.35 * far);
    if (high > IN_SIGHT) return;
  } else {
    if (all) drawSignal(pen, item, reach, color, away, now);
    else wall.add(x, y, z, 0.6, 13, 0.6, color, 0.5 * far);
    if (left < FADING && left % 16 < 6) return; // about to go
  }
  const hop = high > 0 ? high * FALL_SPEED : 1.6 * bounce(life - left) + 0.12 * Math.sin(now * 2.6);
  const size = all ? GREAT : 1;
  const [yaw, at] = [now * (high > 0 ? 9 : 2.2), y + 1.2 * size + hop];
  const { lean = 0, tint = PLAIN } = MOODS[kind]?.(pen, { x, y: at, z }, now) ?? {};
  // `pitch` leans it over the way that `yaw` says, so that has to be its side.
  pickups[kind].add(x, at, z, size, size, size, tint, 1, yaw + Math.PI / 2, -lean, -Math.PI / 2);
}

/** What an item does while it floats there, by its kind: it leans over to its side, and changes its colour. */
const MOODS: Partial<Record<number, (pen: Pen, at: Point, now: number) => { lean?: number; tint?: Rgb }>> = {
  // An alarm clock that goes off again and again
  [RAPID]: (_, __, now) => ({ lean: (now * 0.8) % 1 < 0.45 ? 0.17 * Math.sin(now * 57) : 0 }),
  // Lightning flickers in it, and jumps out of it.
  [THUNDER]({ shapes }, { x, y, z }, now) {
    const step = Math.floor(now * 9);
    for (let i = 0; i < 2; i++) shapes.arc.add(x, y + 0.35, z, 1.5, 1.5, 1.7, rgb(BOLT[2]), 1, step * 2.4 + i * 2.6, 0.5 * Math.sin(step * 1.7 + i), step);
    return { tint: step % 5 === 0 ? [1.7, 1.8, 2.2] : PLAIN };
  },
  // The ball swings from side to side.
  [SHACKLE]: (_, __, now) => ({ lean: 0.3 * Math.sin(now * 2.7) }),
};

/**
 * One that strikes everybody else shows from all over the arena: a wide column of light with a bright one in it, and rings that run out
 * over the ground. The light goes as the player at this screen comes near, `away` metres, because it would hide what stands in it.
 */
function drawSignal(pen: Pen, at: Point, reach: number, color: Rgb, away: number, now: number): void {
  const { wall, hoop, dashes } = pen.shapes;
  const far = clamp((away - 12) / 22, 0, 1);
  if (far > 0) {
    wall.add(at.x, at.y, at.z, 2.2, 45, 2.2, color, 0.55 * far);
    wall.add(at.x, at.y, at.z, 0.4, 45, 0.4, PLAIN, 0.6 * far);
  }
  pen.ring(dashes, over(at, 0.07), reach + 0.7, 1, color, 0.95, now * 1.6);
  for (let i = 0; i < 2; i++) {
    const t = (now * 0.7 + i / 2) % 1;
    pen.ring(hoop, over(at, 0.07), reach + 6 * t, 1, color, 0.9 * (1 - t));
  }
}

/** Where something has been called down: how far it will reach, a ring that closes until it is there, and the thing itself on its way with fire behind it. */
function drawStrike(pen: Pen, { id, x, y, z, fall }: Item, tuning: Tuning, now: number, lag: number): void {
  const { shapes } = pen;
  const { blast, delay } = gearOf(BEACON, tuning)!.skill as BeaconSkill;
  const mark = { x, y: y + 0.07, z };
  const red = rgb(DANGER);
  const left = Math.max(0, fall * DT + lag);
  const t = clamp(1 - left / (delay * DT), 0, 1);
  const beat = (now * (3 + 6 * t)) % 1 < 0.5 ? 1 : 0.45;
  pen.ring(shapes.rim, mark, blast.area, 1, red, 1, now * 0.5);
  pen.ring(shapes.wall, mark, blast.area, 0.5 + 0.7 * t, red, 0.25 + 0.35 * t * beat);
  pen.ring(shapes.dashes, mark, 1.1 + (blast.area - 1.1) * (1 - t), 1, red, 0.95, -now * 3);
  pen.ring(shapes.dashes, mark, 1.1, 1, red, beat, now * 4);
  shapes.wall.add(x, y, z, 0.5, 45, 0.5, red, 0.65 * beat);
  // It comes down at a slant, so that nobody takes it for an item.
  const high = JUNK.speed * left;
  const aside = 0.35 * high;
  const way = id * 2.4;
  const at = { x: x + aside * Math.sin(way), y: y + high + 1, z: z + aside * Math.cos(way) };
  shapes.pickups[STRIKE].add(at.x, at.y, at.z, JUNK.size, JUNK.size, JUNK.size, [1.15, 1, 0.92], 1, now * 5, now * 3.1);
  const [long, tilt] = [8 * (1 + 0.1 * Math.sin(now * 47)), -Math.atan(0.35)];
  for (const [wide, far, color] of [[4.2, 1, FIRE[2]], [2.7, 0.7, FIRE[1]], [1.4, 0.42, FIRE[0]]] as const) shapes.flame.add(at.x, at.y + 0.3, at.z, wide, long * far, wide, rgb(color), 1, way, tilt, now * 8);
}

function drawTrap(pen: Pen, item: Item, hazard: Hazard, eye: Point, tuning: Tuning, now: number, lag: number): void {
  const { shapes } = pen;
  const { id, kind, x, y, z, fall, life } = item;
  const mark = { x, y: y + 0.07, z };
  const red = rgb(DANGER);
  const reach = tuning.hazardRules.reach + CLEAR;
  const high = fall > 0 ? fall + lag / DT : 0;
  if (high > 0) {
    // On its way: dashes close in on the place where it comes down, and the light over it blinks like an alarm.
    pen.ring(shapes.dashes, mark, reach + (high / tuning.drops.warning) * 6, 1, red, 0.95, -now * 3);
    shapes.wall.add(x, y, z, 0.5, 45, 0.5, red, (now * 3.5) % 1 < 0.5 ? 0.5 : 0.12);
    if (high > IN_SIGHT) return;
    shapes.pickups[kind].add(x, y + high * FALL_SPEED, z, BIG, BIG, BIG, PLAIN, 1, id * 2.4 + now * 5, 0.5 * Math.sin(now * 6));
    return;
  }
  const since = (hazard.life - life) * DT - lag;
  const left = life * DT + lag;
  pen.ring(shapes.dashes, mark, reach, 1, red, 0.9, now * 1.1);
  if (hazard.blast) drawBlast(pen, item, hazard.blast.area, left, hazard.life * DT, now);
  else if (life < FADING && life % 16 < 6) return;
  LIES[hazard.id](pen, { item, eye, since, left, now, squash: 1 - 0.45 * bounce(since / DT), yaw: id * 2.4 });
}

/** How far a bomb is going to reach, for everybody to see. A second ring creeps out from it, and when that gets to the first one its time is over. */
function drawBlast(pen: Pen, at: Point, area: number, left: number, life: number, now: number): void {
  const { rim, wall, hoop } = pen.shapes;
  const mark = { x: at.x, y: at.y + 0.07, z: at.z };
  const [red, { lit }] = [rgb(DANGER), moodOf(left)];
  const soon = clamp(1 - left / HURRY.from, 0, 1);
  pen.ring(rim, mark, area, 1, red, 0.55 + 0.45 * soon, now * 0.12);
  pen.ring(wall, at, area, 0.3 + 0.5 * soon, red, 0.14 + 0.2 * soon + 0.5 * lit);
  pen.ring(hoop, mark, Math.max(0.2, area * (1 - left / life)), 1, red, 0.3 + 0.4 * soon);
}

// --- every tick ---

/** Sparks from a fuse, and bubbles that burst. `tick` counts on. */
export function tickItems(fx: Fx, items: Item[], eye: Point, tuning: Tuning, now: number, tick: number): void {
  for (const item of items) {
    if (item.kind === STRIKE) {
      const high = JUNK.speed * item.fall * DT;
      const [x, z] = [item.x + 0.35 * high * Math.sin(item.id * 2.4), item.z + 0.35 * high * Math.cos(item.id * 2.4)];
      for (let i = 0; i < 2; i++) fx.add('smoke', { x: x + fx.random(-0.8, 0.8), y: item.y + high + fx.random(1, 3), z: z + fx.random(-0.8, 0.8), vy: 2, size: fx.random(1.4, 2.6), life: 0.9, color: i ? SOOT : SMOKE });
      continue;
    }
    const hazard = hazardOf(item.kind, tuning);
    if (!hazard || item.fall > 0 || Math.hypot(item.x - eye.x, item.z - eye.z) > NEAR) continue;
    if (hazard.blast) {
      const left = item.life * DT;
      const { lean, size } = moodOf(left);
      const tip = sparkOf(item, facingEye(item, eye), lean, size);
      const often = left < PANIC.from ? 2 : 5;
      if ((tick + item.id) % often === 0) fx.add('glint', { ...tip, vx: fx.random(-2, 2), vy: fx.random(1, 4), vz: fx.random(-2, 2), size: fx.random(0.25, 0.5), life: 0.3, color: fx.pick([SPARK, FIRE[1]]) });
      if ((tick + item.id) % (3 * often) === 0) fx.add('smoke', { ...tip, vy: fx.random(1, 2), size: fx.random(0.25, 0.45), life: 0.7, color: SMOKE });
    } else if (hazard.id === 'gum') {
      const blown = blownAt(now, item.id);
      if (blown < BLOWS.swell || blown - DT >= BLOWS.swell) continue;
      const at = over(item, BIG * (BUBBLE + 0.46));
      fx.hoop(at, 0.8 * BIG, GUM[0], 0.18, { x: 0, y: 1, z: 0 });
      fx.burst('drop', at, 6, GUM, { speed: 3, up: 3, size: 0.3, life: 0.4 });
    }
  }
}

// --- what happens ---

/** It comes down: a wave over the ground, and dust. */
export function lands(fx: Fx, at: Point, kind: number, tuning: Tuning): void {
  const hazard = hazardOf(kind, tuning);
  fx.ring(at, isGreat(kind) ? 9 : 4, hazard ? DANGER : KIND_COLORS[kind], 0.9);
  fx.burst('smoke', at, 14, [DUST, SMOKE], { speed: 6, up: 2, size: 1.1, life: 0.6, height: 0.2 });
  if (hazard) fx.hoop(over(at, 0.08), 2.2, '#ffffff', 0.24);
}

const BLOWN: readonly Bits[] = [
  { kind: 'flame', colors: FIRE, count: 26, speed: 14, up: 11, size: 2.5, life: 0.6 },
  { kind: 'smoke', colors: [SOOT, FIRE[2], SOOT, SMOKE], count: 16, speed: 11, up: 8, size: 2.8, life: 0.9 },
  { kind: 'scrap', colors: [IRON, STEEL[1], '#ff4b3a', IRON], count: 16, speed: 16, up: 14, size: 0.7, life: 1.4 },
  { kind: 'glint', colors: [SPARK, '#ffffff', FIRE[1]], count: 14, speed: 20, up: 10, size: 1.2, life: 0.5 },
];

/** The cloud over it: a cap of soot that fire lights up from below, on a stem that is gone first. Rings of `count` puffs, so far out and up, and how fast they rise. */
const CLOUD = [
  { count: 1, out: 0, up: 0.8, rise: 3, size: 2.6, life: 0.6, color: FIRE[1] },
  { count: 1, out: 0, up: 1.6, rise: 6, size: 2.4, life: 0.7, color: FIRE[2] },
  { count: 1, out: 0, up: 2.2, rise: 9, size: 2.2, life: 0.8, color: SOOT },
  { count: 6, out: 0.9, up: 2.6, rise: 11.5, size: 2, life: 1.15, color: FIRE[2] },
  { count: 8, out: 1.2, up: 3.1, rise: 13, size: 2.6, life: 1.3, color: SOOT },
  { count: 1, out: 0, up: 3.7, rise: 15, size: 3.5, life: 1.4, color: SOOT },
];

/** A bomb goes off: fire as far as it hurts, a cloud that rises over it like a mushroom, and a black spot on the ground. */
export function explode(fx: Fx, at: Point, reach: number): void {
  boom(fx, over(at, 0.7), reach, FIRE[0], FIRE[2], BLOWN);
  fx.column(at, 0.35 * reach, 12, FIRE[1], 0.35);
  fx.splat(over(at, 0.05), 0.42 * reach, SOOT, 4);
  for (const { count, out, up, rise, size, life, color } of CLOUD) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * 2 * Math.PI + up;
      const [x, z] = [out * Math.sin(a), out * Math.cos(a)];
      const odd = fx.random(0.92, 1.08);
      fx.add('smoke', { x: at.x + x, y: at.y + up, z: at.z + z, vx: 3 * x, vy: rise, vz: 3 * z, size: size * odd, life: life * odd, color });
    }
  }
}

/** What each of the others is made of, for everything that comes off it. */
export const SCRAPS: Record<string, readonly Bits[]> = {
  gum: [
    { kind: 'drop', colors: GUM, count: 16, speed: 6, up: 6, size: 0.5, life: 0.7, stain: 0.45 },
    { kind: 'suds', colors: [GUM[0], GUM[1]], count: 3, speed: 3, up: 3, size: 0.5, life: 0.9 },
  ],
  rope: [
    { kind: 'scrap', colors: ROPE, count: 14, speed: 7, up: 8, size: 0.3, life: 0.9 },
    { kind: 'smoke', colors: [DUST], count: 5, speed: 5, up: 2, size: 0.8, life: 0.4 },
  ],
  chain: [
    { kind: 'scrap', colors: STEEL, count: 12, speed: 8, up: 8, size: 0.32, life: 1 },
    { kind: 'glint', colors: [SPARK, '#ffffff'], count: 9, speed: 9, up: 7, size: 0.7, life: 0.35 },
  ],
  // What nineteen cars may shake off on one tick
  shackle: [
    { kind: 'scrap', colors: [IRON, STEEL[1], KIND_COLORS[SHACKLE]], count: 9, speed: 9, up: 9, size: 0.4, life: 1 },
    { kind: 'glint', colors: ['#ffffff', KIND_COLORS[SHACKLE]], count: 4, speed: 9, up: 7, size: 0.8, life: 0.35 },
  ],
};

/** A trap has jumped at a car. `held`: it holds it now. Otherwise the car was safe from it, and it has gone to pieces. */
export function snap(fx: Fx, at: Point, kind: number, held: boolean, tuning: Tuning): void {
  const color = held ? KIND_COLORS[kind] : SHIELD;
  fx.flash(over(at, 0.7), 2, held ? '#ffffff' : SHIELD, 0.09);
  fx.hoop(over(at, 0.08), 2.8, '#ffffff', 0.26);
  fx.hoop(over(at, 0.1), 2.2, color, 0.4);
  const { id } = hazardOf(kind, tuning)!;
  if (id === 'gum') fx.splat(over(at, 0.05), 1.5, GUM[1], 3);
  scatter(fx, over(at, 0.5), SCRAPS[id]);
}
