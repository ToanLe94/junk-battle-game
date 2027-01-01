import { aimOf } from '../game/aim';
import { castRay, type Arena } from '../game/arena';
import type { CarState } from '../game/car';
import { strongest } from '../game/effects';
import type { SimEvent } from '../game/events';
import { pressureOf, runningIn } from '../game/kit';
import { DT, clamp } from '../game/math';
import { GAS, PLATE } from '../game/projectiles';
import { ARMOR, ATTACK, FLAME, LASER, SWAP, gearOf, isWeapon, type Tuning } from '../game/tuning';
import type { CarView, Pose } from './carView';
import { drawGusts, fling, type ConeLook } from './coneKit';
import type { Fx } from './fx';
import type { Point } from './ground';
import { DUST, FIRE, KIND_COLORS, PRIZE, SMOKE, SOOT, SPARK, STEEL, rgb, type Rgb } from './palette';
import type { Pen } from './pen';
import { back, bang, drawThrown, ending, puff, rings, swell, type ShotLook } from './shotKit';
import { middleOf, over, type Stand } from './skillKit';

// What there is to see of the things a car picks up and keeps (design/systems/items.md, section 13, and effects.md, 3.19): the weapon on
// its roof and what comes out of that, plates of armour on its sides, a halo for the one that gets up again, and the light between two
// cars that are about to trade places.

const PLAIN: Rgb = [1, 1, 1];
const [LIGHT, GOLD, DEEP] = PRIZE;
const LASER_RED = '#ff2f3e';

/** A weapon sits this far over the roof, this big, and its end is this far from its middle, metres. */
const MOUNT = { up: 0.42, size: 0.78, tip: 0.62 };
/** A line of light is there for so many seconds. */
const FLASH = 0.2;
const TURNED = 2 * Math.PI;

const mountOf = (view: CarView, pose: Pose): Point => view.spot(pose, [0, view.roof + MOUNT.up, 0]);
/** Where a weapon fires from. */
export function weaponTip(view: CarView, c: CarState, pose: Pose = c): Point {
  const [{ x, y, z }, way] = [mountOf(view, pose), aimOf(c.aimYaw, c.aimPitch)];
  return { x: x + MOUNT.tip * way.x, y: y + MOUNT.tip * way.y, z: z + MOUNT.tip * way.z };
}
/** Is it the weapon from the sky that the attack button works right now? */
export const fires = (c: CarState): boolean => (c.slots[ATTACK].active > 0 ? isWeapon(c.slots[ATTACK].strong) : isWeapon(c.weapon) && c.slots[ATTACK].boost === 0);

const CHINA = ['#ffffff', '#dfe7f7', '#3f7ff0'];

/** What weapons fire, by `Projectile.thing`. A gas bottle ends with a bang of its own: see `boom`. */
export const GEAR_SHOTS: Partial<Record<number, ShotLook>> = {
  [GAS]: {
    kick: [1.2, 3],
    draw(shapes, at, color) {
      const s = 1.05 * swell(at);
      shapes.gas.add(at.x, at.y, at.z, s, s, s, PLAIN, 1, at.yaw, at.pitch, 0);
      const long = Math.min(1.9, 0.3 + at.flown) * (1 + 0.16 * Math.sin(at.now * 43 + at.id));
      for (const [wide, far, tint] of [[0.66, 1, FIRE[2]], [0.38, 0.62, FIRE[0]]] as const) {
        shapes.flame.add(...back(at, 0.72 * s), wide, long * far, wide, rgb(tint), 1, at.yaw, Math.PI / 2 + at.pitch, at.now * 9);
      }
      rings(shapes, at, 1, color);
    },
    trail(fx, { x, y, z }, tick) {
      if (tick % 2 === 0) fx.add('smoke', { x, y, z, vx: fx.random(-0.6, 0.6), vy: fx.random(0.2, 1), vz: fx.random(-0.6, 0.6), size: fx.random(0.55, 0.95), life: 0.65, color: tick % 3 ? SMOKE : SOOT });
    },
    muzzle(fx, tip, way, ride, color) {
      bang(FIRE[1], 1.9)(fx, tip, way, ride, color);
      // It blows out behind, too.
      puff(fx, tip, { x: -way.x, y: -way.y, z: -way.z }, ride, [{ kind: 'smoke', colors: [SMOKE, FIRE[1]], count: 8, speed: 9, up: 1.5, size: 1, life: 0.5 }]);
    },
    ...ending({ light: FIRE[1], size: 1, bits: [] }),
  },
  [PLATE]: {
    kick: [0.6, 0.8],
    draw(shapes, at, color) {
      drawThrown(shapes, 'plate', at, 1.05, 'flat');
      rings(shapes, at, 0.8, color);
    },
    trail: () => undefined,
    muzzle: bang('#dfe7f7', 1.1),
    ...ending({
      light: '#ffffff', size: 1.5,
      bits: [{ kind: 'scrap', colors: CHINA, count: 9, speed: 8, up: 4, size: 0.26, life: 0.7 }, { kind: 'glint', colors: ['#ffffff'], count: 3, speed: 8, up: 3, size: 0.6, life: 0.25 }],
    }),
  },
};

/** Bình Xịt Lửa: fire, as far as the rules say. */
export const TORCH: ConeLook = {
  from: ({ view, c }, pose) => weaponTip(view, c, pose),
  begins(fx, at, s) {
    s.view.kick(0, 1);
    fx.flash(at, 2, FIRE[0], 0.1);
    fx.hoop(at, 1.5, FIRE[1], 0.22, at.way);
  },
  runs(fx, at, _, turn) {
    fling(fx, at, 'flame', FIRE, 1.35, 0.36, { from: 0.08 });
    if (turn % 2 === 0) fling(fx, at, 'flame', [FIRE[2], '#ff4a22'], 1.6, 0.42, { from: 0.3, far: 0.95 });
    if (turn % 5 === 0) fling(fx, at, 'smoke', [SOOT], 1.2, 0.6, { from: 0.55, far: 0.9 });
  },
  draw(pen, at, { now }) {
    drawGusts(pen, at, now, { shape: 'gush', colors: [FIRE[2], '#ff4a22'], count: 6, time: 0.3, solid: 1 });
    drawGusts(pen, at, now + 0.07, { shape: 'gush', colors: [FIRE[1], FIRE[0]], count: 5, time: 0.24, wide: 0.6, solid: 1 });
  },
};

export class Gear {
  /** Lines of light that have just been fired, on the clock of the view. */
  private beams: { from: Point; to: Point; at: number }[] = [];
  /** How much armour each car had a tick ago: what is missing now has come off. */
  private readonly armor: number[] = [];

  constructor(private readonly pen: Pen, private readonly fx: Fx, private readonly arena: Arena) {}

  // --- every frame ---

  draw(now: number): void {
    for (const { from, to, at } of this.beams) {
      const t = (now - at) / FLASH;
      if (t >= 0 && t < 1) this.line(from, to, 0.55 * (1 - t) ** 1.5 + 0.03, 1 - t * t);
    }
  }

  private line(from: Point, to: Point, wide: number, alpha: number): void {
    const [x, y, z] = [to.x - from.x, to.y - from.y, to.z - from.z];
    const { yaw, pitch } = { yaw: Math.atan2(x, z), pitch: Math.atan2(y, Math.hypot(x, z)) };
    this.pen.shapes.ray.add(from.x, from.y, from.z, wide, wide, Math.hypot(x, y, z), rgb(LASER_RED), alpha, yaw, pitch);
  }

  /** The red line of a laser that is about to fire, for everybody to see. That happens whoever hides. */
  drawAim({ c, pose, view, now }: Stand, tuning: Tuning, pressure: number): void {
    const skill = runningIn(c, ATTACK, tuning);
    if (skill?.template !== 'beam') return;
    const [from, way] = [weaponTip(view, c, pose), aimOf(c.aimYaw, c.aimPitch)];
    const far = Math.min(skill.range, castRay(this.arena, from.x, from.y, from.z, way.x, way.y, way.z, skill.range));
    const to = { x: from.x + way.x * far, y: from.y + way.y * far, z: from.z + way.z * far };
    this.line(from, to, 0.07 + 0.05 * pressure, 0.45 + 0.35 * pressure + 0.15 * Math.sin(now * 60));
    const s = 0.25 + 0.7 * pressure;
    for (const at of [from, to]) this.pen.shapes.star.add(at.x, at.y, at.z, s, s, s, rgb(LASER_RED), 1, now * 11, now * 8);
  }

  /** What a car has. */
  drawOn(s: Stand, cars: readonly CarState[], poses: readonly Pose[], tuning: Tuning, lag: number): void {
    const { c, pose, view, now, own } = s;
    const { shapes } = this.pen;
    if (fires(c)) {
      const kind = isWeapon(c.weapon) ? c.weapon : c.slots[ATTACK].strong;
      const { x, y, z } = mountOf(view, pose);
      shapes.pickups[kind].add(x, y, z, MOUNT.size, MOUNT.size, MOUNT.size, PLAIN, 1, c.aimYaw, kind === FLAME || kind === LASER ? c.aimPitch : 0.5 * c.aimPitch);
    }
    if (c.armor > 0) this.drawPlates(s, tuning);
    // Nothing may hang where the player at this screen aims: they read it in the HUD.
    const top = view.roof + (own ? 0.2 : 1);
    if (c.charm) {
      // A halo
      const at = view.spot(pose, [0, top + (own ? 0 : 0.5) + 0.08 * Math.sin(now * 3), 0]);
      for (const [r, tint] of [[0.95, GOLD], [0.86, LIGHT]] as const) shapes.hoop.add(at.x, at.y, at.z, r, 1, r, rgb(tint), 1, pose.yaw, 0.12);
      shapes.hoop.add(at.x, at.y, at.z, 0.95, 1, 0.95, rgb(GOLD), 1, pose.yaw, 0.12 + Math.PI); // from below
    }
    if (c.swap && !own) {
      const a = now * 2 + c.id;
      const at = view.spot(pose, [0, top + (c.charm ? 1.15 : 0.45), 0]);
      shapes.pickups[SWAP].add(at.x, at.y + 0.1 * Math.sin(now * 2.6), at.z, 0.6, 0.6, 0.6, PLAIN, 1, a);
    }
    if (strongest(c, 'overload')) this.drawOverload(s, strongest(c, 'overload')!.time * DT + lag);
    const lock = c.effects.find((e) => e.kind === 'lock');
    const other = lock?.by ?? -1;
    if (lock && cars[other]?.alive) {
      const t = clamp(1 - ((lock.time - 1) * DT + lag) / (gearOf(SWAP, tuning)!.time * DT), 0, 1);
      this.drawLock(s, poses[other], tuning.cars[cars[other].model].radius, t);
    }
  }

  /** Scrap on all sides, less of it the less it can still take. */
  private drawPlates({ c, pose, view, spec: { size } }: Stand, tuning: Tuning): void {
    const { plating } = this.pen.shapes;
    const count = Math.ceil((6 * c.armor) / Math.max(1, gearOf(ARMOR, tuning)!.amount));
    const [w, l, h] = [size.width / 2 + 0.02, size.length / 2, 0.42 * size.height];
    const places = [[w, l * 0.42, 1], [-w, -l * 0.42, -1], [-w, l * 0.42, -1], [w, -l * 0.42, 1], [0, -l, 2], [0, l, 0]] as const;
    const yaw = view.heading(pose);
    places.slice(0, count).forEach(([right, on, side], i) => {
      const at = view.spot(pose, [right, h + 0.06 * Math.sin(i * 2.3), on]);
      const wide = Math.min(1.25, side === 0 || side === 2 ? 0.7 * size.width : 0.42 * size.length);
      plating.add(at.x, at.y, at.z, wide, 0.44 * size.height, 1, PLAIN, 1, yaw + (side * Math.PI) / 2, 0.06);
    });
  }

  /** More than it can hold: sparks of gold run over it, and the last seconds of it flicker. */
  private drawOverload({ pose, spec, now, c }: Stand, left: number): void {
    const { pen } = this;
    const dim = left < 2 && (now * 5) % 1 < 0.45 ? 0.35 : 1;
    pen.ring(pen.shapes.dashes, over(pose, 0.07), spec.radius + 0.75, 1, rgb(GOLD), 0.95 * dim, now * 5);
    pen.ring(pen.shapes.wall, pose, spec.radius + 0.55, 0.9 + 0.2 * Math.sin(now * 13), rgb(DEEP), 0.5 * dim);
    const step = Math.floor(now * 13);
    for (let i = 0; i < 4; i++) {
      const v = Math.sin((step * 7 + i * 31 + c.id * 13) * 12.9898) * 43758.5453;
      const dice = v - Math.floor(v);
      const a = TURNED * (dice + i / 4);
      const [r, high] = [0.85 * spec.radius, (0.25 + 0.7 * ((dice * 7) % 1)) * spec.size.height];
      pen.shapes.arc.add(pose.x + r * Math.sin(a), pose.y + high, pose.z + r * Math.cos(a), 1.5, 1.5, 1.5, rgb(i % 2 ? LIGHT : GOLD), dim, a + 1.9, 0.5 - dice);
    }
  }

  /** Light from one to the other, and a ring around both that closes until they trade. */
  private drawLock({ pose, spec, now }: Stand, other: Pose, radius: number, t: number): void {
    const { pen } = this;
    const { arc, dashes, drop } = pen.shapes;
    const [a, b] = [over(pose, 1.1), over(other, 1.1)];
    const [x, y, z] = [b.x - a.x, b.y - a.y, b.z - a.z];
    const long = Math.hypot(x, y, z) || 1;
    for (const side of [1, -1]) arc.add(a.x, a.y, a.z, side * 1.6, 1.6, long, rgb(side > 0 ? GOLD : LIGHT), 0.9, Math.atan2(x, z), Math.asin(y / long));
    for (let i = 0; i < 5; i++) { // what runs along it goes both ways
      const k = (now * 1.3 + i / 5) % 1;
      const at = i % 2 ? k : 1 - k;
      drop.add(a.x + x * at, a.y + y * at, a.z + z * at, 0.34, 0.34, 0.34, rgb(GOLD), 1);
    }
    for (const [at, r] of [[pose, spec.radius], [other, radius]] as const) {
      pen.ring(dashes, over(at, 0.08), r + 0.4 + 3 * (1 - t), 1, rgb(GOLD), 1, now * 6);
      pen.ring(dashes, over(at, 0.1), r + 0.4, 1, PLAIN, t, -now * 6);
    }
  }

  // --- every tick ---

  tick(now: number): void {
    this.beams = this.beams.filter(({ at }) => now - at < FLASH);
  }

  tickOn(s: Stand, tuning: Tuning, turn: number): void {
    const { fx } = this;
    const { c, pose, spec } = s;
    const was = this.armor[c.id] ?? 0;
    if (c.armor < was - 0.5) {
      const broke = c.armor === 0;
      fx.burst('scrap', middleOf(s), broke ? 14 : 4, [...STEEL, '#ff9a3d'], { speed: 7, up: 7, size: broke ? 0.45 : 0.3, life: 0.9 });
      if (broke) fx.flash(middleOf(s), 2.4, '#ffffff', 0.1);
    }
    this.armor[c.id] = c.armor;
    if (strongest(c, 'overload') && turn % 3 === 0) {
      fx.add('glint', { x: pose.x + fx.random(-1, 1), y: pose.y + fx.random(0.3, spec.size.height), z: pose.z + fx.random(-1, 1), vx: 0.5 * c.vx, vy: fx.random(2, 5), vz: 0.5 * c.vz, size: fx.random(0.4, 0.8), life: 0.35, color: fx.pick(PRIZE) });
    }
    if (pressureOf(c, ATTACK, tuning) === null && c.weapon === FLAME && turn % 12 === 0) { // the lighter is on
      fx.add('flame', { ...weaponTip(s.view, c), vx: c.vx, vy: 0.6, vz: c.vz, size: 0.3, life: 0.2, color: FIRE[1] });
    }
  }

  // --- what happens ---

  fired(e: Extract<SimEvent, { type: 'beam' }>, { c, view }: Stand, now: number): void {
    const { fx } = this;
    const [from, way] = [weaponTip(view, c), aimOf(c.aimYaw, c.aimPitch)];
    this.beams.push({ from, to: { x: e.x, y: e.y, z: e.z }, at: now });
    view.kick(0, 2.5);
    fx.flash(from, 1.6, LASER_RED, 0.1);
    fx.hoop(from, 1.3, LASER_RED, 0.2, way);
    const face = e.hit >= 0 ? { x: -way.x, y: -way.y, z: -way.z } : fx.surface(e, way);
    fx.flash(e, 2.2, LASER_RED, 0.12);
    fx.flash(e, 1.1, '#ffffff', 0.08);
    fx.hoop(e, 1.8, LASER_RED, 0.28, face);
    fx.spray('glint', e, face, 8, ['#ffffff', LASER_RED, SPARK], { speed: 12, up: 4, size: 0.7, life: 0.35 });
  }

  /** A plate has bounced off something. */
  bounced(at: Point): void {
    this.fx.flash(at, 1, '#ffffff', 0.07);
    this.fx.burst('glint', at, 4, ['#ffffff', SPARK], { speed: 8, up: 4, size: 0.5, life: 0.25 });
    this.fx.burst('scrap', at, 2, CHINA, { speed: 5, up: 4, size: 0.16, life: 0.4 });
  }

  /** The light on the roof calls the sky, and there it goes. */
  called(at: Point): void {
    this.fx.column(at, 1.2, 45, KIND_COLORS[LASER], 0.5);
    this.fx.flash(over(at, 0.4), 2, '#ff4938', 0.14);
  }

  /** Out of health, and up again. Whoever it is does not get light in their eyes. */
  revived(at: Point, own: boolean): void {
    const { fx } = this;
    if (!own) {
      fx.column(at, 3, 26, GOLD, 0.9);
      fx.column(at, 1.2, 40, LIGHT, 0.7);
    }
    fx.flash(over(at, 1.2), 5, LIGHT, 0.18);
    fx.hoop(over(at, 0.1), 7, '#ffffff', 0.35);
    fx.hoop(over(at, 0.12), 5.5, GOLD, 0.6);
    fx.ring(at, 8, GOLD, 1.6, 0.6);
    fx.glints(over(at, 1), 22, PRIZE, { reach: 4, size: 1.2, life: 0.8 });
  }

  /** One of the two that have traded places: it was there a moment ago, and is somebody else's now. */
  swapped(at: Point, own: boolean): void {
    const { fx } = this;
    if (!own) fx.column(at, 2.6, 18, GOLD, 0.6);
    fx.flash(over(at, 1), 4.5, '#ffffff', 0.16);
    fx.hoop(over(at, 0.1), 5.5, GOLD, 0.5);
    fx.burst('smoke', over(at, 0.5), 10, [SMOKE, LIGHT, DUST], { speed: 6, up: 3, size: 1.2, life: 0.5 });
    fx.glints(over(at, 1), 12, PRIZE, { reach: 3, size: 1, life: 0.5 });
  }
}

/** Signs of what it has done for a car rise from it: green for health, steel for armour, otherwise the colour of the thing. */
export function takes(fx: Fx, s: Stand, color: string, count: number): void {
  for (let i = 0; i < count; i++) {
    const a = fx.random(0, TURNED);
    const r = fx.random(0.5, 1) * s.spec.radius;
    fx.add('glint', { x: s.pose.x + r * Math.sin(a), y: s.pose.y + fx.random(0.2, 1), z: s.pose.z + r * Math.cos(a), vx: s.c.vx * 0.7, vy: fx.random(2.5, 5), vz: s.c.vz * 0.7, size: fx.random(0.6, 1.1), life: fx.random(0.4, 0.7), color });
  }
}
