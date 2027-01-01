import { MAX_CARS } from '../game/car';
import type { Fx } from './fx';
import { facing, type Point, type Way } from './ground';
import { SHIELD, rgb, type Rgb } from './palette';
import type { ParticleKind } from './particles';
import type { Shapes } from './shapes';

// What every look of a shot has (kits/*.ts), and what several of them are made of. The rules are the same for all shots
// (skills.md, 3.4); this is only the picture.

/** A shot as it is drawn this frame. */
export interface ShotPose extends Point {
  /** The way it flies, radians. */
  yaw: number;
  pitch: number;
  /** Metres since it left the barrel, and metres per second. */
  flown: number;
  speed: number;
  id: number;
  /** Seconds, for what moves by itself. */
  now: number;
}

/** Where a shot ends, and which one it was: some guns fire more than one kind of thing. */
export type Spot = Point & { id: number };
/** What flies out of a barrel starts with the speed of its car, or a fast car would leave it behind. */
export type Ride = { vx: number; vz: number };

export interface ShotLook {
  /** How far a shot, or a whole volley of them, throws the gun back, and how hard it presses the car down. */
  kick: [recoil: number, press: number];
  /** `color` is the colour of the player who owns it. */
  draw(shapes: Shapes, at: ShotPose, color: Rgb): void;
  /** One that waits to be fired, `size` metres wide, with its front turned `yaw`. */
  rest?(shapes: Shapes, at: Point, size: number, yaw: number, color: Rgb): void;
  /** Every tick in flight. `flown`: metres since it left the middle of the car. */
  trail(fx: Fx, at: Spot & { flown: number }, tick: number): void;
  /** At the end of the barrel. */
  muzzle(fx: Fx, tip: Point, way: Way, ride: Ride, color: string): void;
  /** It hurt a car. `out` points away from the car, `color` is the car's. */
  hitCar(fx: Fx, at: Spot, out: Way, color: string): void;
  /** A car that cannot be hurt stopped it. */
  blocked(fx: Fx, at: Spot, out: Way): void;
  /** It ran into something solid that faces `out`. */
  hitWall(fx: Fx, at: Spot, out: Way): void;
  /** It came to the end of its range, flying along `way`. */
  spent(fx: Fx, at: Spot, way: Way): void;
  /** The colour of what stays on a car it has hit. */
  stain?: string;
  /** The arm with the knife swings when it leaves: Thớt throws. */
  swings?: boolean;
}

/** So many bits of one kind that fly off. The numbers are upper ends of ranges, as in `Fx.spray`. */
export interface Bits {
  kind: ParticleKind;
  colors: readonly string[];
  count: number;
  speed: number;
  up?: number;
  size: number;
  life: number;
  stain?: number;
}

/** Bits away from something that faces `way`. `share` of them, but at least one of each kind. */
export function strew(fx: Fx, at: Point, way: Way, bits: readonly Bits[], share = 1): void {
  for (const { kind, colors, count, ...rest } of bits) fx.spray(kind, at, way, Math.max(1, Math.round(count * share)), colors, rest);
}

/** The same in every direction. */
export function scatter(fx: Fx, at: Point, bits: readonly Bits[], share = 1): void {
  for (const { kind, colors, count, ...rest } of bits) fx.burst(kind, at, Math.max(1, Math.round(count * share)), colors, rest);
}

/** Bits out of a barrel, which ride along with the car. */
export function puff(fx: Fx, tip: Point, way: Way, { vx, vz }: Ride, bits: readonly Bits[]): void {
  for (const { kind, colors, count, speed, up = 1, size, life } of bits) {
    for (let i = 0; i < count; i++) {
      const v = speed * fx.random(0.4, 1);
      const aside = 0.35 * v;
      fx.add(kind, {
        ...tip, vx: vx + way.x * v + fx.random(-aside, aside), vy: way.y * v + fx.random(-0.3, 1) * up, vz: vz + way.z * v + fx.random(-aside, aside),
        size: size * fx.random(0.55, 1), life: life * fx.random(0.6, 1), color: colors[i % colors.length],
      });
    }
  }
}

/** The light of a gun that goes off: a flash, a ring that runs ahead in the colour of its player, and bits. */
export const bang = (light: string, size: number, bits: readonly Bits[] = []): ShotLook['muzzle'] => (fx, tip, way, { vx, vz }, color) => {
  fx.add('star', { ...tip, vx, vz, size, life: 0.07, color: light });
  fx.add('hoop', { ...tip, vx, vz, size: 0.6 * size, life: 0.16, color, ...facing(way) });
  puff(fx, tip, way, { vx, vz }, bits);
};

/** What a shot goes to pieces in, wherever it ends. */
export interface Mess {
  /** The light of a hit, and how big it is, metres. */
  light: string;
  size: number;
  bits: readonly Bits[];
  /** The blot it leaves on a wall. */
  blot?: string;
}

/** How a shot ends that goes to pieces. The way is the same for all of them, the pieces are its own. */
export function ending(mess: Mess | ((id: number) => Mess)): Pick<ShotLook, 'hitCar' | 'blocked' | 'hitWall' | 'spent'> {
  const of = typeof mess === 'function' ? mess : () => mess;
  return {
    hitCar(fx, at, out) {
      const { light, size, bits } = of(at.id);
      fx.flash(at, size, light, 0.07);
      fx.hoop(at, 0.75 * size, '#ffffff', 0.2, out);
      strew(fx, at, out, bits);
    },
    blocked(fx, at, out) {
      const { size, bits } = of(at.id);
      fx.flash(at, 0.8 * size, SHIELD, 0.08);
      fx.hoop(at, 0.75 * size, SHIELD, 0.24, out);
      strew(fx, at, out, bits, 0.6);
    },
    hitWall(fx, at, out) {
      const { light, size, bits, blot } = of(at.id);
      const face = { x: at.x + out.x * 0.05, y: at.y + out.y * 0.05, z: at.z + out.z * 0.05 };
      if (blot) fx.splat(face, fx.random(0.75, 1), blot, 2.6, out);
      else fx.hoop(face, 0.6 * size, light, 0.2, out);
      fx.flash(at, 0.6 * size, light, 0.06);
      strew(fx, at, out, bits, 0.75);
    },
    spent(fx, at, way) {
      // It falls apart in the air and rains down a little further on.
      const { light, size, bits } = of(at.id);
      fx.flash(at, 0.4 * size, light, 0.05);
      strew(fx, at, way, bits, 0.5);
    },
  };
}

/** It leaves a ring behind every so many metres, and each is gone after this many seconds. None is nearer to it than `RING_CLEAR`. */
const RING_GAP = 2.4;
const RING_LIFE = 0.08;
const RING_CLEAR = 1.5;

/** So many metres behind a shot. */
export const back = (at: ShotPose, far: number): [x: number, y: number, z: number] => {
  const flat = Math.cos(at.pitch);
  return [at.x - Math.sin(at.yaw) * flat * far, at.y - Math.sin(at.pitch) * far, at.z - Math.cos(at.yaw) * flat * far];
};

/**
 * Rings in the colour of the player stay behind a shot `size` metres wide, and tell whose it is. Not a tail, because
 * players look at their own shots from behind, where a tail would cover them.
 */
export function rings(shapes: Shapes, at: ShotPose, size: number, color: Rgb): void {
  const flat = Math.cos(at.pitch);
  const ring = facing({ x: Math.sin(at.yaw) * flat, y: Math.sin(at.pitch), z: Math.cos(at.yaw) * flat });
  const reach = at.speed * RING_LIFE;
  for (let far = at.flown % RING_GAP; far < Math.min(reach, at.flown - 0.5); far += RING_GAP) {
    // From behind, a ring right at the shot would lie across it.
    if (far < RING_CLEAR) continue;
    const t = far / reach;
    const r = size * (0.4 + 0.5 * t);
    shapes.hoop.add(...back(at, far), r, r, r, color, 0.8 * (1 - t * t), ring.yaw, ring.pitch);
  }
}

/** Out of the barrel a shot is still small. It has its full size after so many metres. */
export const swell = ({ flown }: ShotPose, over = 3): number => 0.45 + 0.55 * Math.min(1, flown / over);

/** So many things its car had made when this one came, for guns that do not fire the same thing every time. The ids of one car are `MAX_CARS` apart. */
export const nth = (id: number): number => Math.floor(Math.abs(id) / MAX_CARS);

const PLAIN: Rgb = [1, 1, 1];
/** Two that were fired together must not turn as one. */
const own = (id: number): number => (id * 2.4) % 6.28;

/** Something solid that has a shape of its own: how it flies, `size` metres big, and one like it that waits on the roof. */
export type Throwable = 'egg' | 'fish' | 'chicken' | 'bundle' | 'soap' | 'toast' | 'banana' | 'strawberry' | 'apple' | 'rice' | 'butter' | 'knife' | 'board' | 'poo' | 'plate';
/** End over end, flat like a frisbee, or with its nose ahead. */
export type Flight = 'tumble' | 'flat' | 'ahead';

export function drawThrown(shapes: Shapes, shape: Throwable, at: ShotPose, size: number, flight: Flight, color: Rgb = PLAIN): void {
  const s = size * swell(at);
  if (flight === 'flat') shapes[shape].add(at.x, at.y, at.z, s, s, s, color, 0, at.yaw + own(at.id) + 0.32 * at.flown, 0.16);
  // An arrow turns around the way it flies, so that everybody gets to see its flat side.
  else if (flight === 'ahead') shapes[shape].add(at.x, at.y, at.z, s, s, s, color, 0, at.yaw + 0.1 * Math.sin(1.1 * at.flown + own(at.id)), at.pitch + 0.1 * Math.cos(0.9 * at.flown));
  else shapes[shape].add(at.x, at.y, at.z, s, s, s, color, 0, at.yaw + own(at.id) + 0.12 * at.flown, -0.26 * at.flown);
}

export const drawResting = (shapes: Shapes, shape: Throwable, { x, y, z }: Point, size: number, yaw: number, color: Rgb = PLAIN, pitch = 0.35): void =>
  shapes[shape].add(x, y, z, size, size, size, color, 0, yaw, pitch);

/** A glowing ball: what carries a trap to its car, and energy of any kind. A core so bright that it is white, light in two colours around it, and a tail of smaller ones. */
export function drawOrb(shapes: Shapes, at: ShotPose, size: number, light: string, deep: string): void {
  const s = size * swell(at, 2);
  const beat = 1 + 0.12 * Math.sin(at.now * 31 + at.id);
  shapes.ball.add(at.x, at.y, at.z, 0.62 * s, 0.62 * s, 0.62 * s, rgb('#ffffff'), 1);
  shapes.suds.add(at.x, at.y, at.z, s * beat, s * beat, s * beat, rgb(light), 0.5);
  shapes.star.add(at.x, at.y, at.z, 0.62 * s * beat, 0.62 * s * beat, 0.62 * s * beat, rgb(light), 1, at.now * 9, at.now * 7);
  for (let i = 1; i <= 3 && 0.42 * i * size < at.flown; i++) {
    const k = s * (0.5 - 0.12 * i);
    shapes.drop.add(...back(at, 0.42 * i * size), k, k, 1.4 * k, rgb(i % 2 ? light : deep), 1, at.yaw, at.pitch);
  }
}
