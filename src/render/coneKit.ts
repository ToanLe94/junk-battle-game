import type { Pose } from './carView';
import type { Fx } from './fx';
import { facing, type Point, type Way } from './ground';
import { rgb } from './palette';
import type { ParticleKind } from './particles';
import type { Pen } from './pen';
import type { Stand } from './skillKit';

// What comes out of the front of a car in a cone (skills.md, 3.9): water, snow, wind, heat and steam. It is hollow, so whoever
// fires it sees what is in it.

/** A cone as it is drawn this frame: from the end of a gun as far as the rules reach. */
export interface ConePose extends Point {
  way: Way;
  /** Metres to its end, and from its middle to its edge there. */
  long: number;
  wide: number;
  /** Seconds since it came out, and since it was over: 0 as long as it goes on. */
  since: number;
  gone: number;
}

export interface ConeLook {
  /** Where it comes out, if that is not the end of the guns. */
  from?(s: Stand, pose: Pose): Point | null;
  /** It comes out. */
  begins(fx: Fx, at: ConePose, s: Stand): void;
  /** Every tick for which it goes on. */
  runs(fx: Fx, at: ConePose, s: Stand, turn: number): void;
  /** What has left the gun runs on for `CONE_TAIL` seconds after it is over. */
  draw(pen: Pen, at: ConePose, s: Stand): void;
}

export const CONE_TAIL = 0.45;
/** A cone is drawn this much lower than it is wide: a round one would stand in front of everything, and half of it would be in the ground. */
export const LOW = 0.42;

/** Gusts that run along a cone one after the other, in one shape and these colours. */
export interface Gusts {
  shape: 'gale' | 'gush';
  colors: readonly string[];
  /** So many are on their way at a time, and each takes so many seconds. */
  count: number;
  time: number;
  /** Its share of the width of the cone. */
  wide?: number;
  /** Turns a second. */
  spin?: number;
  solid?: number;
}

/** What stands at the gun for as long as it blows, by its share of the length: a gust on its way is too small there to be seen. */
const STEM = [0.09, 0.19];

export function drawGusts({ shapes }: Pen, { x, y, z, way, long, wide: edge, since, gone }: ConePose, now: number, { shape, colors, count, time, wide = 1, spin = 0, solid = 0.9 }: Gusts): void {
  const { yaw, pitch } = facing(way);
  const gap = time / count;
  const first = Math.floor(now / gap);
  if (gone <= 0) {
    STEM.forEach((share, i) => {
      const far = share * Math.min(1, since / 0.06) * (1 + 0.14 * Math.sin(now * 71 + 2 * i));
      const r = edge * wide * (far + 0.02);
      shapes[shape].add(x, y, z, r, long * far, 0.75 * r, rgb(colors[i % colors.length]), solid, yaw, pitch, 0, now * (5 + spin * 2 * Math.PI) + i);
    });
  }
  for (let i = 0; i < count; i++) {
    const n = first - i;
    const age = now - n * gap;
    // It left the gun while the cone was on.
    if (age > since + gone || age < gone) continue;
    const t = age / time;
    const far = 0.1 + 0.96 * t ** 0.8;
    const r = edge * wide * far;
    const fade = Math.min(1, 9 * t) * Math.min(1, 2.6 * (1 - t));
    shapes[shape].add(x, y, z, r, long * far, LOW * r, rgb(colors[((n % colors.length) + colors.length) % colors.length]), solid * fade, yaw, pitch, 0, n * 2.4 + now * spin * 2 * Math.PI);
  }
}

/** Throw something through a cone: it leaves the gun and gets to its end, somewhere between its middle and its edge, in about `life` seconds. */
export function fling(fx: Fx, { x, y, z, way, long, wide }: ConePose, kind: ParticleKind, colors: readonly string[], size: number, life: number, { far = 1, from = 0.05 }: { far?: number; from?: number } = {}): void {
  const [a, r] = [fx.random(0, 2 * Math.PI), wide * Math.sqrt(fx.random(0.1, 1))];
  const flat = Math.hypot(way.x, way.z) || 1;
  const right = { x: way.z / flat, z: -way.x / flat };
  const [aside, up] = [r * Math.sin(a), LOW * r * Math.cos(a)];
  const [dx, dy, dz] = [way.x * long + right.x * aside, way.y * long + up, way.z * long + right.z * aside];
  const v = (far * fx.random(0.8, 1.15)) / life;
  fx.add(kind, {
    x: x + dx * from, y: y + dy * from, z: z + dz * from, vx: dx * v, vy: dy * v, vz: dz * v, size: size * fx.random(0.6, 1), life, color: fx.pick(colors),
  });
}
