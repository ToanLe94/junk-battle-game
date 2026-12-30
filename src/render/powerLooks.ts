import { strongest, type Effect } from '../game/effects';
import type { SimEvent } from '../game/events';
import { DT, clamp } from '../game/math';
import { RAPID, SHACKLE, THUNDER, type Tuning } from '../game/tuning';
import { out, pop } from './ease';
import type { Fx } from './fx';
import type { Point } from './ground';
import { fettersOf } from './harmLooks';
import { SCRAPS } from './itemLooks';
import { BOLT, DUST, KIND_COLORS, SHIELD, SOOT, STORM, rgb, type Rgb } from './palette';
import type { Pen } from './pen';
import { scatter } from './shotKit';
import { around, over, type Stand } from './skillKit';

// What there is to see of the items that are not for one skill (design/systems/items.md, section 11, and effects.md, 3.18): the storm
// that gathers over a car and the lightning out of it, the balls of iron that drop next to its wheels, and the clock that runs around
// whoever has every skill ready again in no time. What holds the wheels afterwards is in harmLooks.ts.

const PLAIN: Rgb = [1, 1, 1];
/** Lightning begins so many metres up. */
export const SKY = 45;
/** The storm over a car: how far over its foot, and the puffs it is made of [to its right, up, ahead, how big], metres. */
const STORM_UP = 6.4;
const PUFFS = [
  [0, 0.55, 0, 2.5], [-1.5, 0.05, 0.4, 1.9], [1.55, 0.1, -0.3, 2], [0.5, -0.1, 1.3, 1.8], [-0.5, -0.05, -1.3, 1.9], [-1, 0.6, -0.8, 1.6], [1, 0.65, 0.8, 1.6],
] as const;
/** Lightning is there for so many seconds. It strikes the same place three times: from when to when, how wide it is, metres, and how solid. */
const STRIKES = 0.44;
const STROKES = [[0, 0.08, 9, 1], [0.12, 0.2, 6.5, 0.95], [0.25, STRIKES, 5.5, 0.9]] as const;
/** Then it crawls over the car for so many seconds, in another way so many times a second. */
const CRACKLES = 1.3;
const RATE = 14;
/** The balls of iron begin this high up. */
const DROP = 18;
/** Further away than this from the player, metres, a strike throws off less: there may be nineteen of them on one tick. */
const NEAR = 45;
/** Seconds before it runs out from which the clock flickers. */
const LATE = 2;

/** Between 0 and 1, always the same for the same number. */
const dice = (n: number): number => {
  const v = Math.sin(n * 12.9898) * 43758.5453;
  return v - Math.floor(v);
};

/** Where the ball of a fetter lies: see `fetterData`. */
const ballOf = ({ x, y, z }: Point, turn: number, size: number): Point => ({ x: x + 1.02 * size * Math.sin(turn), y, z: z + 1.02 * size * Math.cos(turn) });

/** Lightning from one point to another. It takes one of four ways to get there, by `way`, 0..1. */
function arcBetween({ shapes }: Pen, a: Point, b: Point, thick: number, alpha: number, way: number): void {
  const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const long = Math.hypot(dx, dy, dz) || 1;
  // Turned over to its other side: the last angle of `add` would send it somewhere else.
  const [aside, up] = [way < 0.5 ? thick : -thick, way * 4 % 2 < 1 ? thick : -thick];
  shapes.arc.add(a.x, a.y, a.z, aside, up, long, rgb(BOLT[2]), alpha, Math.atan2(dx, dz), Math.asin(dy / long));
}

export class Powers {
  /** Where lightning has just struck, and when, on the clock of the view. */
  private bolts: (Point & { at: number; turn: number })[] = [];
  /** When it last struck each car. */
  private readonly shocked: number[] = [];
  /** Nothing flickers: lightning strikes once, and is gone. */
  calm = false;

  constructor(private readonly pen: Pen, private readonly fx: Fx) {}

  // --- every frame ---

  /** What stays where it is, whatever becomes of the car. */
  draw(now: number): void {
    const { thunder, wall } = this.pen.shapes;
    for (const { x, y, z, at, turn } of this.bolts) {
      const age = now - at;
      if (age < 0 || age >= STRIKES) continue;
      const i = this.calm ? 0 : STROKES.findIndex(([from, until]) => age >= from && age < until);
      if (i < 0) continue;
      const [from, until, wide, solid] = this.calm ? [0, STRIKES, 6.5, 1] : STROKES[i];
      const fade = 1 - ((age - from) / (until - from)) ** 3;
      // Every time it comes another way.
      thunder.add(x, y, z, wide, SKY, wide, rgb(BOLT[2]), solid * fade, turn + 2.1 * i);
      wall.add(x, y, z, 0.05 * wide, SKY, 0.05 * wide, rgb(BOLT[2]), 0.45 * fade);
    }
  }

  /** What goes where the car goes. */
  drawOn(s: Stand, tuning: Tuning, lag: number): void {
    const { c, now } = s;
    for (const e of c.effects) if (e.kind === 'doom') this.drawDoom(s, e, tuning, lag);
    const rapid = strongest(c, 'rapid');
    if (rapid) this.drawClock(s, rapid.time * DT + lag);
    const since = now - (this.shocked[c.id] ?? -Infinity);
    if (since >= 0 && since < CRACKLES) this.drawShock(s, since / CRACKLES);
  }

  /** It is on its way: a ring closes around the car, and there is something over it. */
  private drawDoom(s: Stand, { amount: kind, time }: Effect, tuning: Tuning, lag: number): void {
    const { pen } = this;
    const { dashes, wall, fetter } = pen.shapes;
    const { pose, spec, now, c } = s;
    const color = rgb(KIND_COLORS[kind]);
    // 0 when it has been picked up, 1 when it comes down
    const t = clamp(1 - ((time - 1) * DT + lag) / (Math.max(1, tuning.powerRules.delay) * DT), 0, 1);
    pen.ring(dashes, over(pose, 0.07), spec.radius + 0.6 + 5 * (1 - t) ** 1.5, 1, color, 0.95, now * 4);
    if (kind === THUNDER) return this.drawStorm(s, t);
    // The balls of iron drop as anything does: slow at first, and then faster and faster.
    const high = DROP * (1 - t * t);
    fettersOf(s).forEach(({ at, turn, size }, w) => {
      const yaw = turn + 0.6 * (1 - t) * Math.sin(now * 9 + w + c.id);
      const ball = ballOf(at, yaw, size);
      fetter.add(at.x, at.y + high, at.z, size, size, size, PLAIN, 0, yaw);
      wall.add(ball.x, at.y + high + 0.5, ball.z, 0.16 * size, 1 + 4 * t, 0.16 * size, color, 0.45);
    });
  }

  /** Clouds come together over it, from all sides, and light up from inside. */
  private drawStorm({ pose, c, now }: Stand, t: number): void {
    const { shapes } = this.pen;
    const [sin, cos] = [Math.sin(pose.yaw), Math.cos(pose.yaw)];
    const step = Math.floor(now * RATE);
    const far = 1 + 1.6 * (1 - out(1.8 * t));
    PUFFS.forEach(([px, py, pz, size], i) => {
      const s = size * pop(3.2 * t - 0.16 * i) * (1 + 0.03 * Math.sin(now * 9 + i * 2));
      if (s <= 0) return;
      const lit = !this.calm && dice(step * 7 + i + c.id * 31) < 0.12 + 0.3 * t;
      shapes.ball.add(pose.x + far * (px * cos + pz * sin), pose.y + STORM_UP + py, pose.z + far * (pz * cos - px * sin), s, 0.72 * s, s, rgb(lit ? BOLT[1] : STORM[i % 3]), 0);
    });
    if (t < 0.45) return;
    // It feels for the car already.
    const top = over(pose, 0.9);
    for (let i = 0; i < 2; i++) {
      const [a, b] = [dice(step + i * 5 + c.id), dice(step * 3 + i + c.id)];
      const from = around(pose, a, 1.2, STORM_UP - 0.5);
      const reach = 0.35 + 0.65 * clamp((t - 0.45) / 0.5, 0, 1);
      const to = { x: from.x + (top.x - from.x) * reach, y: from.y + (top.y - from.y) * reach, z: from.z + (top.z - from.z) * reach };
      arcBetween(this.pen, from, to, 2.2, 0.9, b);
    }
  }

  /** What is left of the lightning runs over the car. `t` goes from 0 to 1. */
  private drawShock({ pose, c, spec: { size, radius }, now }: Stand, t: number): void {
    const step = Math.floor(now * RATE);
    const count = Math.ceil(5 * (1 - t));
    for (let i = 0; i < count; i++) {
      const [a, b, d] = [0, 1, 2].map((k) => dice(step * 11 + i * 17 + k * 5 + c.id * 3));
      const [from, to] = [around(pose, a, 0.75 * radius, (0.2 + 0.8 * b) * size.height), around(pose, a + 0.12 + 0.2 * b, 0.8 * radius, (0.15 + 0.9 * d) * size.height)];
      arcBetween(this.pen, from, to, 1.1 + 0.6 * (1 - t), 1, d);
    }
  }

  /** The minutes of a clock around the car, and two hands that chase each other. `left` in seconds. */
  private drawClock({ pose, spec, now }: Stand, left: number): void {
    const { pen } = this;
    const { rim, crescent } = pen.shapes;
    const color = rgb(KIND_COLORS[RAPID]);
    const r = spec.radius + 0.8;
    const dim = left < LATE && (now * 5) % 1 < 0.45 ? 0.3 : 1;
    pen.ring(rim, over(pose, 0.07), r + 0.25, 1, color, 0.95 * dim, now * 1.2);
    for (const half of [0, Math.PI]) pen.ring(crescent, over(pose, 0.35), r, 1, half ? PLAIN : color, 0.95 * dim, now * 9 + half);
  }

  // --- every tick ---

  /** `turn` counts on, for every car from another number. */
  tickOn({ c, pose, spec }: Stand, now: number, turn: number): void {
    const { fx } = this;
    if (strongest(c, 'rapid') && turn % 4 === 0) {
      fx.add('glint', { ...around(pose, fx.random(0, 1), spec.radius + 0.8, 0.3), vx: 0.6 * c.vx, vy: fx.random(2, 5), vz: 0.6 * c.vz, size: fx.random(0.35, 0.65), life: 0.35, color: fx.pick(['#ffffff', KIND_COLORS[RAPID]]) });
    }
    if (now - (this.shocked[c.id] ?? -Infinity) < CRACKLES && turn % 6 === 0) {
      fx.add('smoke', { ...over(pose, spec.size.height), vx: 0.4 * c.vx, vy: fx.random(1.5, 3), vz: 0.4 * c.vz, size: fx.random(0.5, 0.9), life: 0.7, color: SOOT });
    }
  }

  tick(now: number): void {
    this.bolts = this.bolts.filter(({ at }) => now - at < STRIKES);
  }

  /** It has come down on a car. `eye` is the player at this screen. */
  struck(e: Extract<SimEvent, { type: 'struck' }>, s: Stand, eye: Point, now: number): void {
    const near = Math.hypot(e.x - eye.x, e.z - eye.z) < NEAR ? 1 : 0.35;
    if (e.kind === THUNDER) this.strike(e, s, near, now);
    else this.clamp(e, s, near);
  }

  private strike(e: Point & { safe: boolean }, { c, spec, view }: Stand, near: number, now: number): void {
    const { fx } = this;
    const many = (count: number) => Math.round(count * near);
    const top = over(e, 0.8 * spec.size.height);
    this.bolts.push({ x: e.x, y: e.y + (e.safe ? spec.size.height : 0.1), z: e.z, at: now, turn: dice(c.id + now) * 6 });
    fx.flash(top, 7, BOLT[2], 0.18);
    fx.flash(top, 5, '#ffffff', 0.12);
    fx.hoop(over(e, 0.08), 6, '#ffffff', 0.24);
    fx.hoop(over(e, 0.1), 4.6, BOLT[2], 0.42);
    fx.glints(top, many(12), BOLT, { reach: 3.2, size: 1.2, life: 0.4 });
    fx.burst('smoke', over(e, STORM_UP), many(7), STORM, { speed: 5, up: 2, size: 1.8, life: 0.6 });
    if (e.safe) return;
    this.shocked[c.id] = now;
    fx.ring(e, 4.6, BOLT[1], 1.6, 0.34);
    fx.burst('scrap', top, many(8), [SOOT, view.color, STORM[0]], { speed: 8, up: 9, size: 0.26, life: 0.8 });
    if (c.grounded) fx.splat(over(e, 0.05), 1.9, SOOT, 3.5);
  }

  private clamp(e: Point & { safe: boolean }, s: Stand, near: number): void {
    const { fx } = this;
    const color = e.safe ? SHIELD : KIND_COLORS[SHACKLE];
    fx.flash(over(e, 0.7), 2.6, e.safe ? SHIELD : '#ffffff', 0.09);
    fx.hoop(over(e, 0.08), 4.4, '#ffffff', 0.26);
    fx.hoop(over(e, 0.1), 3.4, color, 0.42);
    // Every ball hits the ground, or goes to pieces on a car that nothing can hold.
    for (const { at, turn, size } of fettersOf(s)) {
      const ball = over(ballOf(at, turn, size), 0.2);
      fx.burst('smoke', ball, Math.max(1, Math.round(4 * near)), [DUST], { speed: 4, up: 1.5, size: 0.8, life: 0.45 });
      if (e.safe) scatter(fx, over(ball, 0.5), SCRAPS.shackle, 0.35 * near);
    }
  }
}
