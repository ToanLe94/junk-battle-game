import { aimOf, muzzleHeight } from '../game/aim';
import type { CarState } from '../game/car';
import type { SimEvent } from '../game/events';
import { DT, clamp, lerp } from '../game/math';
import { landingOf, type Mine } from '../game/mines';
import { PIECE, SPREAD, isTrail, isWhirl, sizeOf, sourceOf, type Pool } from '../game/pools';
import { TRAP, type PoolSkill, type Tuning } from '../game/tuning';
import type { World } from '../game/world';
import type { CarView, Pose } from './carView';
import type { Fx } from './fx';
import { below, beside, facing, type Point } from './ground';
import { MINE, kitOf } from './kits';
import { FIRE, rgb, type Rgb } from './palette';
import type { Pen } from './pen';
import { SCORCH, SLIDE } from './puddles';
import type { Place, PoolLook } from './trapKit';

// Traps and trails: where they are in the air, who can see them, how they open and dry up (effects.md, 3.3 and 3.12). How each of
// them looks is in kits/*.ts.

/** A trap leaves the car this small, and has grown up after this many seconds. */
const TOSSED = 0.4;
const TOSS_TIME = 0.15;
/** The mine of somebody else comes down for everybody to see. Further away than it can be seen, it is gone after this many ticks. */
const LOST = 30;
/** For so many ticks a patch dries up, and a trail melts or burns down. */
const DRY = 30;
/** So many ticks before it blows up a patch begins to flicker. */
const FUSE = 60;
/** Along a trail stand flames or crystals of ice: metres from one to the next along the road and to the side, their size, and how many there may be in all. */
const FLAMES = { gap: 1.1, aside: 0.5, size: 0.95, most: 200 };

/** What is known of a mine in the air. */
interface Toss {
  /** When it left and when it will come down, on the clock of the view, and where that is. null: it misses every floor. */
  born: number;
  lands: number;
  to: Point | null;
  /** From the line on which the simulation throws it to the gun it is seen to leave, and how many seconds it takes to get out of there. */
  off: Point;
  hidden: number;
}

type TrapEvent = Extract<SimEvent, { type: 'mineThrown' | 'mineSet' | 'mineBurst' | 'laid' | 'stab' }>;
export const isTrapEvent = (e: SimEvent): e is TrapEvent => e.type.startsWith('mine') || e.type === 'laid' || e.type === 'stab';

export class Traps {
  /** The mines that have shown they are armed, and the whirls that have opened. */
  private readonly armed = new Set<number>();
  private readonly whirls = new Set<number>();
  private readonly tossed = new Map<number, Toss>();

  constructor(private readonly pen: Pen, private readonly fx: Fx) {}

  // --- what happens ---

  react(e: TrapEvent, world: World, views: CarView[], tuning: Tuning, time: number): void {
    const { fx } = this;
    switch (e.type) {
      case 'mineThrown':
        this.leaves(world.cars[e.car], world.mines.find((m) => m.id === e.mine), views[e.car], tuning, time);
        break;
      case 'mineSet': {
        const size = world.mines.find((m) => m.id === e.mine)?.size ?? 1;
        fx.hoop({ x: e.x, y: e.y + 0.08, z: e.z }, 1.3 * size, '#ffffff', 0.22);
        MINE.land(fx, e, size);
        break;
      }
      case 'mineBurst':
        MINE[e.caught ? 'catches' : 'breaks'](fx, e, e.size, views[e.owner].color);
        break;
      case 'laid': {
        // By what the event says, not by the trap itself: over the network the news may be here before the trap is.
        const { radius } = sourceOf({ model: e.model, slot: TRAP, strong: e.strong }, tuning) as PoolSkill;
        kitOf(tuning.cars[e.model].id).pool?.opens(fx, e, radius, e.strong);
        break;
      }
      case 'stab': {
        const pool = world.pools.find((p) => p.id === e.pool);
        if (pool) this.lookAt(pool, tuning)?.stabs?.(fx, this.spot(pool), sizeOf(pool, tuning).radius);
        break;
      }
    }
  }

  private lookAt = (p: Pool, tuning: Tuning): PoolLook | undefined => kitOf(tuning.cars[p.model].id).pool;

  /** Out of the gun with a pop. There is no mine if it ran into somebody at once. */
  private leaves(c: CarState, m: Mine | undefined, view: CarView, tuning: Tuning, time: number): void {
    const { fx } = this;
    const { vx, vz } = c;
    const way = aimOf(c.aimYaw, c.aimPitch);
    const size = m?.size ?? 1;
    const high = c.y + muzzleHeight(tuning.cars[c.model]);
    const gun = view.thrower(c);
    const tip = gun ?? { x: c.x + way.x * 1.3, y: high + way.y * 1.3, z: c.z + way.z * 1.3 };
    if (m) this.follow(m, tuning, time, gun ? { x: gun.x - c.x, y: gun.y - high, z: gun.z - c.z } : undefined);
    view.throwTrap(0.8, 2.5 * size);
    fx.add('star', { ...tip, vx, vz, size: 1.7 * size, life: 0.07, color: view.color });
    fx.add('hoop', { ...tip, vx, vz, size: 0.95 * size, life: 0.16, color: '#ffffff', ...facing(way) });
    MINE.toss(fx, tip, way, size);
  }

  /** Remember when a mine took off, and work out once where it is going to come down. `gun` is where it is seen to come from, seen from where it starts. */
  private follow(m: Mine, tuning: Tuning, time: number, gun?: Point): void {
    const speed = Math.hypot(m.vx, m.vy, m.vz) || 1;
    const ahead = gun ? (gun.x * m.vx + gun.y * m.vy + gun.z * m.vz) / speed : 0;
    const aside = (g: number, v: number) => (gun ? g - (v / speed) * ahead : 0);
    const landing = landingOf(m, this.pen.arena, tuning);
    this.tossed.set(m.id, {
      born: time, lands: landing ? time + landing.ticks * DT : Infinity, to: landing, hidden: ahead / speed,
      off: { x: aside(gun?.x ?? 0, m.vx), y: aside(gun?.y ?? 0, m.vy), z: aside(gun?.z ?? 0, m.vz) },
    });
  }

  /** Is this the id of a mine in the air? What stops one and what stops a shot looks different. */
  flies(id: number): boolean {
    return this.tossed.has(id);
  }

  /** A mirror has sent something back. If it is a mine, it is on its way to somewhere else now. */
  mirrored(id: number, world: World, tuning: Tuning, time: number): void {
    const m = world.mines.find((o) => o.id === id);
    if (m) this.follow(m, tuning, time);
  }

  // --- every tick ---

  /** Call it after what has happened in the tick. A mine that has just armed itself says so, to everybody who can see it. */
  tick(world: World, views: CarView[], tuning: Tuning, me: number, time: number): void {
    const { fx } = this;
    const eye = world.cars[me];
    for (const p of world.pools) {
      if (isWhirl(p)) this.whirl(p, tuning);
      else if (!isTrail(p)) this.lookAt(p, tuning)?.simmers(fx, this.spot(p), sizeOf(p, tuning).radius, world.tick + p.id, p.strong);
    }
    for (const id of this.whirls) if (!world.pools.some((p) => p.id === id)) this.whirls.delete(id);
    const flying = new Set<number>();
    for (const m of world.mines) {
      if (m.flying) {
        flying.add(m.id);
        if (!this.tossed.has(m.id)) this.follow(m, tuning, time - TOSS_TIME); // nobody has seen it leave
        if (time - this.tossed.get(m.id)!.born > TOSS_TIME) this.trail(m, views[m.owner].color, world.tick);
      }
      if (m.arm > 0 || this.armed.has(m.id)) continue;
      this.armed.add(m.id);
      if (m.owner !== me && Math.hypot(m.x - eye.x, m.z - eye.z) > tuning.rules.mineSight) continue;
      const { color } = views[m.owner];
      fx.hoop({ x: m.x, y: m.y + 0.08, z: m.z }, m.reach, color, 0.3);
      fx.glints({ x: m.x, y: m.y + 1.4 * m.size, z: m.z }, 4, [color, '#ffffff'], { reach: 0.9, size: 0.7, life: 0.3 });
    }
    for (const id of this.tossed.keys()) if (!flying.has(id)) this.tossed.delete(id);
    for (const id of this.armed) if (!world.mines.some((m) => m.id === id)) this.armed.delete(id);
  }

  /** A whirl is there as soon as it is known, which over the network may be a moment after the thing that left it has broken. */
  private whirl(p: Pool, tuning: Tuning): void {
    if (this.whirls.has(p.id)) return;
    this.whirls.add(p.id);
    kitOf(tuning.cars[p.model].id).whirl?.opens(this.fx, p, sizeOf(p, tuning).radius);
  }

  /** Once it is clear of the car, a mine in the air leaves rings in the colour of its owner behind, as shots do, and drips. */
  private trail(m: Mine, color: string, tick: number): void {
    const [turn, speed] = [tick + m.id, Math.hypot(m.vx, m.vy, m.vz) || 1];
    const way = { x: m.vx / speed, y: m.vy / speed, z: m.vz / speed };
    const at = { x: m.x - way.x * 1.2 * m.size, y: m.y - way.y * 1.2 * m.size, z: m.z - way.z * 1.2 * m.size, vx: m.vx, vz: m.vz };
    if (turn % 4 === 0) this.fx.add('hoop', { x: at.x, y: at.y, z: at.z, size: 0.62 * m.size, life: 0.22, color, ...facing(way) });
    MINE.drip(this.fx, at, m.size, turn);
  }

  // --- every frame ---

  /** `poses` are the cars as they are drawn, `lag` how many seconds that is behind the last tick. */
  draw(world: World, poses: Pose[], views: CarView[], tuning: Tuning, me: number, time: number, lag: number): void {
    const now = time - lag;
    for (const m of world.mines) this.drawMine(m, rgb(views[m.owner].color), m.owner === me ? null : poses[me], poses[me], tuning, now, lag);
    const trails = world.pools.filter(isTrail);
    const metres = trails.reduce((sum, p) => sum + Math.hypot(p.x2 - p.x, p.z2 - p.z), 0);
    const gap = Math.max(FLAMES.gap, metres / FLAMES.most);
    for (const p of trails) this.drawTrail(p, poses[p.owner], rgb(views[p.owner].color), tuning, gap, now, lag);
    for (const p of world.pools) {
      if (isWhirl(p)) {
        const { radius, life } = sizeOf(p, tuning);
        kitOf(tuning.cars[p.model].id).whirl?.draw(this.pen, p, radius, clamp((p.age - lag / DT) / life, 0, 1), rgb(views[p.owner].color), now);
      } else if (!isTrail(p)) this.drawPool(p, rgb(views[p.owner].color), tuning, now, lag);
    }
  }

  /** `seer` is somebody who may not see it from everywhere, `eye` is whoever looks at the screen. */
  private drawMine(m: Mine, color: Rgb, seer: Point | null, eye: Point, tuning: Tuning, now: number, lag: number): void {
    const { shapes } = this.pen;
    const { mineArmTime, mineLife, mineSight } = tuning.rules;
    if (m.flying) return this.drawFlying(m, color, now, lag);
    const since = mineLife - m.life;
    const there = seer && Math.hypot(m.x - seer.x, m.z - seer.z) > mineSight ? clamp(1 - since / LOST, 0, 1) : 1;
    if (there === 0) return;
    const at = { id: m.id, x: m.x, y: m.y, z: m.z, size: m.size * there, color, now };
    const mark = { x: m.x, y: m.y + 0.06, z: m.z };
    if (m.arm > 0) {
      // Dashes close in on it to show how long it takes.
      const wait = m.arm / mineArmTime;
      MINE.wakes(shapes, at, wait, since);
      this.pen.ring(shapes.dashes, mark, 0.6 * m.size + wait * m.reach, 1, color, 0.9 * there, -now * 3);
      return;
    }
    const beat = 0.5 + 0.5 * Math.sin(now * 7);
    const twinkle = (0.55 + 0.3 * beat) * m.size;
    MINE.lurks(shapes, at, beat);
    this.pen.ring(shapes.dashes, mark, m.reach, 1, color, 0.65 + 0.3 * beat, now * 0.9);
    this.pen.ring(shapes.wall, m, m.reach, 0.24 * m.size, color, 0.3 + 0.25 * beat);
    // Seen from afar, not in the way up close
    shapes.wall.add(m.x, m.y, m.z, 0.14 * m.size, 9, 0.14 * m.size, color, 0.4 * clamp((Math.hypot(m.x - eye.x, m.z - eye.z) - 6) / 6, 0, 1));
    shapes.glint.add(m.x, m.y + MINE.lamp * m.size, m.z, twinkle, twinkle, twinkle, color, 1, now * 2);
  }

  /** On its way, with the place where it will come down marked for everybody. */
  private drawFlying(m: Mine, color: Rgb, now: number, lag: number): void {
    const toss = this.tossed.get(m.id);
    if (!toss) return; // it comes into sight with the next tick
    const { born, to, off, hidden } = toss;
    const age = now - born;
    if (to) this.pen.ring(this.pen.shapes.dashes, { x: to.x, y: to.y + 0.06, z: to.z }, m.reach, 1, color, 0.9, now * 4);
    if (age < hidden) return; // still in the gun
    const aside = 1 - clamp((age - hidden) / (2 * TOSS_TIME), 0, 1);
    MINE.fly(this.pen.shapes, {
      id: m.id, x: m.x - m.vx * lag + off.x * aside, y: m.y - m.vy * lag + off.y * aside, z: m.z - m.vz * lag + off.z * aside,
      size: m.size * (TOSSED + (1 - TOSSED) * clamp(age / TOSS_TIME, 0, 1)), color, now,
    }, Math.atan2(m.vx, m.vz), Math.atan2(m.vy, Math.hypot(m.vx, m.vz)));
  }

  /** What has opened under a car. Dashes around it in the colour of its owner, for everybody to keep out of. */
  private drawPool(p: Pool, color: Rgb, tuning: Tuning, now: number, lag: number): void {
    const look = this.lookAt(p, tuning);
    if (!look) return;
    const { shapes } = this.pen;
    const { radius, life } = sizeOf(p, tuning);
    const { blast, stabGap = 0 } = sourceOf(p, tuning) as PoolSkill;
    // From its age: the trap of somebody else may be known only after a while.
    const age = Math.max(0, p.age - lag / DT);
    const grown = clamp(age / SPREAD, 0, 1);
    const left = clamp((life - age) / DRY, 0, 1);
    shapes.puddles.add({ id: p.id, kind: look.puddle, at: p, radius, grown, left: blast ? clamp((life - age) / FUSE, 0, 1) : left, bursts: !!blast, color });
    this.pen.ring(shapes.dashes, { x: p.x, y: p.y + 0.09, z: p.z }, radius * grown + 0.28, 1, color, 0.85 * (blast ? 1 : left), now * 0.6);
    look.tops(shapes, {
      id: p.id, x: p.x, y: p.y, z: p.z, reach: radius * grown, left: blast ? 1 : left, since: age * DT, out: p.rest > 0 ? (stabGap - p.rest) * DT + DT - lag : Infinity,
      strong: p.strong, color, now,
    }, this.spot(p));
  }

  /** Burned ground with flames on it, or a road of ice. The newest piece reaches as far as its car is drawn. Each end goes in its own time, so one piece goes on where the last one stops. */
  private drawTrail(p: Pool, car: Pose, color: Rgb, tuning: Tuning, gap: number, now: number, lag: number): void {
    const { shapes } = this.pen;
    const { radius, life } = sizeOf(p, tuning);
    const to = p.grow > 0 ? car : { x: p.x2, y: p.y2, z: p.z2 };
    const age = p.age - lag / DT;
    const [left, leftThere] = [-1, 1].map((end) => clamp((life - age + (end * PIECE) / 2) / DRY, 0, 1));
    const hot = !!sourceOf(p, tuning).burn;
    shapes.puddles.add({ id: p.id, kind: hot ? SCORCH : SLIDE, at: p, to: { x: to.x, y: to.y, z: to.z }, radius, grown: 1, left, leftThere, color });
    const [dx, dz] = [to.x - p.x, to.z - p.z];
    const long = Math.hypot(dx, dz);
    const count = Math.round(long / gap);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const n = Math.abs(p.id % 997) + i * 3.7;
      const side = FLAMES.aside * radius * (i % 2 ? 1 : -1) * (0.7 + 0.5 * Math.sin(n * 5));
      const s = FLAMES.size * lerp(left, leftThere, t) * clamp(age / 6, 0, 1) * (0.8 + 0.25 * Math.sin(n * 9));
      if (s < 0.05) continue;
      const place = (aside: number): [x: number, y: number, z: number] => [p.x + dx * t + (dz / long) * aside, lerp(p.y, to.y, t) + 0.07, p.z + dz * t - (dx / long) * aside];
      if (hot) {
        const lick = s * (1 + 0.14 * Math.sin(now * 29 + n * 2));
        shapes.flame.add(...place(side), 0.95 * lick, lick * 1.15, 0.95 * lick, rgb(FIRE[2]), 1, n + now * 4, 0.25 * Math.sin(now * 11 + n));
      } else if (i % 2 === 0) {
        // Crystals along both edges, where nobody's wheels have been
        const lean = 0.5 * Math.sign(side);
        shapes.spike.add(...place(radius * Math.sign(side) * 0.92), 0.6 * s, 0.75 * s, 0.6 * s, [1, 1, 1], 0, Math.atan2(dz, -dx) + (lean > 0 ? 0 : Math.PI), -Math.abs(lean), n);
      }
    }
  }

  /**
   * Where the ground is at a place in a trap, so many times around and so many metres out: up a ramp, and down into a hollow, as
   * the puddle has it. Past the edge of a bridge there is none, so things stand as far out as there is.
   */
  private spot(p: Pool): Place {
    const { arena } = this.pen;
    const ground = below(arena, p);
    return (turn, far) => {
      const [sin, cos] = [Math.sin(turn * 2 * Math.PI), Math.cos(turn * 2 * Math.PI)];
      for (let r = far; ; r *= 0.7) {
        const y = r < 0.2 ? p.y : beside(arena, p.x, p.z, ground, r * sin, r * cos);
        if (y !== null) return { x: p.x + r * sin, y, z: p.z + r * cos };
      }
    };
  }
}
