import type { Fx } from './fx';
import { facing, type Point, type Way } from './ground';
import { CAR, DUST, POO, SHIELD, SPARK, type Rgb } from './palette';
import type { Shapes } from './shapes';

// What the ordinary shots of each car look like: in flight, where they leave the barrel and where they end. The
// rules are the same for all of them (skills.md, 3.4); this is only the picture.

/** A shot as it is drawn this frame. */
export interface ShotPose extends Point {
  /** The way it flies, radians. */
  yaw: number;
  pitch: number;
  /** Metres since it left the barrel, and metres per second. */
  flown: number;
  speed: number;
  id: number;
}

export interface ShotLook {
  /** `color` is the colour of the player who owns it. */
  draw(shapes: Shapes, at: ShotPose, color: Rgb): void;
  /** One that waits to be fired, `size` metres wide, with its front turned `yaw`. */
  rest(shapes: Shapes, at: Point, size: number, yaw: number, color: Rgb): void;
  /** Every tick in flight. */
  trail(fx: Fx, at: Point, tick: number): void;
  /** At the end of the barrel. `ride` is the car: what flies out of it starts with its speed. */
  muzzle(fx: Fx, tip: Point, way: Way, ride: { vx: number; vz: number }, color: string): void;
  /** It hurt a car. `out` points away from the car, `color` is the car's. */
  hitCar(fx: Fx, at: Point, out: Way, color: string): void;
  /** A car that cannot be hurt stopped it. */
  blocked(fx: Fx, at: Point, out: Way): void;
  /** It ran into something solid that faces `out`. */
  hitWall(fx: Fx, at: Point, out: Way): void;
  /** It came to the end of its range, flying along `way`. */
  spent(fx: Fx, at: Point, way: Way): void;
  /** The colour of what stays on a car it has hit. */
  stain?: string;
}

const WHITE: Rgb = [1, 1, 1];
/** The light of a hit, before the mess. */
const CREAM = '#fff3d6';
/** Metres from side to side, once it is out of the barrel and has swollen up. */
export const POO_SIZE = 0.95;
/** It leaves a ring behind every so many metres, and each is gone after this many seconds. None is nearer to it than `RING_CLEAR`. */
const RING_GAP = 2.4;
const RING_LIFE = 0.08;
const RING_CLEAR = 1.5;
/** Length of a streak of light on screen: a little more than it flies in one frame. */
const BOLT_LENGTH = 3.4;

const back = (at: ShotPose, far: number): [x: number, y: number, z: number] => {
  const flat = Math.cos(at.pitch);
  return [at.x - Math.sin(at.yaw) * flat * far, at.y - Math.sin(at.pitch) * far, at.z - Math.cos(at.yaw) * flat * far];
};

/**
 * A cartoon heap with a face, spinning like a top. Brown for everybody: whose it is shows in the rings it leaves behind.
 * Rings and not a tail, because players look at their own shots from behind, where a tail would cover them.
 */
const poo: ShotLook = {
  stain: POO.body,
  draw(shapes, at, color) {
    const size = POO_SIZE * (0.45 + 0.55 * Math.min(1, at.flown / 3));
    // Every one starts at another angle, or two fired together would spin as one.
    shapes.poo.add(at.x, at.y, at.z, size, size, size, WHITE, 1, at.yaw + at.flown * 0.3 + at.id * 2.4, 0.2 * Math.sin(at.flown * 0.9 + at.id));
    const flat = Math.cos(at.pitch);
    const ring = facing({ x: Math.sin(at.yaw) * flat, y: Math.sin(at.pitch), z: Math.cos(at.yaw) * flat });
    const reach = at.speed * RING_LIFE;
    for (let far = at.flown % RING_GAP; far < Math.min(reach, at.flown - 0.5); far += RING_GAP) {
      // From behind, a ring right at the heap would lie across it.
      if (far < RING_CLEAR) continue;
      const t = far / reach;
      const r = POO_SIZE * (0.4 + 0.5 * t);
      shapes.hoop.add(...back(at, far), r, r, r, color, 0.8 * (1 - t * t), ring.yaw, ring.pitch);
    }
  },
  rest(shapes, { x, y, z }, size, yaw) {
    shapes.poo.add(x, y, z, size, size, size, WHITE, 1, yaw);
  },
  trail(fx, at, tick) {
    if (tick % 2 === 0) {
      fx.add('drop', {
        x: at.x + fx.random(-0.2, 0.2), y: at.y + fx.random(-0.2, 0.2), z: at.z + fx.random(-0.2, 0.2), vy: fx.random(-1, 1.5),
        size: fx.random(0.16, 0.3), life: 0.3, color: fx.pick(POO.bits),
      });
    }
    if (tick % 5 === 0) fx.add('glint', { ...at, size: 0.5, life: 0.2, color: POO.twinkle });
  },
  muzzle(fx, tip, way, { vx, vz }, color) {
    fx.add('hoop', { ...tip, vx, vz, size: 0.8, life: 0.16, color: CREAM, ...facing(way) });
    fx.add('star', { ...tip, vx, vz, size: 1.3, life: 0.06, color });
    for (let i = 0; i < 3; i++) {
      fx.add('drop', {
        ...tip, vx: vx + way.x * 7 + fx.random(-3, 3), vy: way.y * 7 + fx.random(0, 3), vz: vz + way.z * 7 + fx.random(-3, 3),
        size: fx.random(0.14, 0.26), life: 0.3, color: fx.pick(POO.bits),
      });
    }
    fx.glints(tip, 2, [POO.twinkle, '#ffffff'], { reach: 0.6, size: 0.5, life: 0.18 });
  },
  hitCar(fx, at, out) {
    fx.flash(at, 1.8, CREAM, 0.06);
    fx.hoop(at, 1.2, CREAM, 0.2, out);
    fx.spray('drop', at, out, 9, POO.bits, { speed: 8, up: 3, size: 0.42, life: 0.7, stain: 0.42 });
    fx.glints(at, 3, [POO.twinkle, '#ffffff'], { reach: 1.1, size: 0.7, life: 0.3 });
    fx.wisps({ x: at.x, y: at.y + 0.3, z: at.z }, 2, POO.stink, { size: 0.9, life: 1.1, spread: 0.4 });
  },
  blocked(fx, at, out) {
    fx.flash(at, 1.4, SHIELD, 0.08);
    fx.hoop(at, 1.4, SHIELD, 0.24, out);
    fx.spray('drop', at, out, 6, POO.bits, { speed: 9, up: 2, size: 0.34, life: 0.5, stain: 0.3 });
    fx.glints(at, 3, ['#ffffff', SHIELD], { reach: 1, size: 0.6, life: 0.25 });
  },
  hitWall(fx, at, out) {
    fx.splat({ x: at.x + out.x * 0.05, y: at.y + out.y * 0.05, z: at.z + out.z * 0.05 }, fx.random(0.7, 0.95), POO.body, 3.2, out);
    fx.flash(at, 1, CREAM, 0.05);
    if (out.y > 0.7) fx.crown(at, 0.42, 0.75, POO.bits[1], 0.3); // on the ground it squirts up
    fx.spray('drop', at, out, 6, POO.bits, { speed: 6, up: out.y > 0.7 ? 4 : 2, size: 0.36, life: 0.6, stain: 0.34 });
    fx.wisps(at, 1, POO.stink, { size: 0.8, life: 1.2, spread: 0.3 });
  },
  spent(fx, at, way) {
    // It falls apart in the air and rains down a little further on.
    fx.add('smoke', { ...at, size: 0.7, life: 0.22, color: POO.bits[0] });
    for (let i = 0; i < 3; i++) {
      fx.add('drop', {
        ...at, vx: way.x * 9 + fx.random(-2, 2), vy: fx.random(0, 3), vz: way.z * 9 + fx.random(-2, 2),
        size: fx.random(0.25, 0.4), life: 1.2, color: POO.bits[i], stain: 0.4,
      });
    }
  },
};

/** A streak of light in the colour of its player, for cars whose shots have no look of their own. */
const bolt: ShotLook = {
  draw(shapes, at, color) {
    const long = Math.min(at.flown, BOLT_LENGTH);
    if (long > 0) shapes.bolt.add(...back(at, long / 2), 0.26, 0.26, long, color, 1, at.yaw, at.pitch);
  },
  rest(shapes, { x, y, z }, size, yaw, color) {
    shapes.bolt.add(x, y, z, 0.4 * size, 0.4 * size, 1.6 * size, color, 1, yaw, 0.5);
  },
  trail: () => undefined,
  muzzle(fx, tip, _, { vx, vz }, color) {
    fx.add('star', { ...tip, vx, vz, size: 1.5, life: 0.07, color });
  },
  hitCar(fx, at, _, color) {
    fx.flash(at, 1.5, SPARK, 0.12);
    fx.burst('scrap', at, 4, [color, CAR.porcelain, CAR.metalLight], { speed: 5, up: 5, size: 0.2, life: 0.5 });
  },
  blocked(fx, at) {
    fx.flash(at, 1.4, SHIELD, 0.12);
    fx.burst('scrap', at, 3, [SHIELD], { speed: 6, up: 3, size: 0.13, life: 0.3 });
  },
  hitWall(fx, at) {
    fx.flash(at, 1.1, SPARK, 0.1);
    fx.burst('scrap', at, 3, [SPARK, DUST], { speed: 4, up: 4, size: 0.14, life: 0.35 });
    fx.burst('smoke', at, 3, [DUST], { speed: 1.5, size: 0.4 });
  },
  spent: () => undefined,
};

/** By car id. Cars that are not in here fire streaks of light. */
const SHOT_LOOKS: Partial<Record<string, ShotLook>> = { toilet: poo };

export const shotLook = (car: string): ShotLook => SHOT_LOOKS[car] ?? bolt;
