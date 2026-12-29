import { isSolidAt, type Arena } from '../game/arena';
import { nextRandom } from '../game/rng';
import { below, facing, lie, type Point, type Way } from './ground';
import type { ParticleKind, ParticleOptions, Particles } from './particles';

export const UP: Way = { x: 0, y: 1, z: 0 };

/** The bits, flashes and waves that effects are put together from. */
export class Fx {
  /** For show only: the simulation has its own random numbers. */
  private readonly dice = { rngState: 1 };

  constructor(private readonly arena: Arena, private readonly particles: Particles) {}

  random(from: number, to: number): number {
    return from + (to - from) * nextRandom(this.dice);
  }

  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.random(0, list.length))];
  }

  add(kind: ParticleKind, options: ParticleOptions): void {
    this.particles.add(kind, options);
  }

  flash({ x, y, z }: Point, size: number, color: string, life = 0.1): void {
    this.particles.add('star', { x, y, z, size, life, color });
  }

  /** A soft wave of light over the ground, or higher up. `size` is how far it gets. */
  ring(at: Point, size: number, color: string, height = 1.4, life = 0.4): void {
    this.particles.add('ring', { ...this.lie(at, size), size, height, life, color });
  }

  column(at: Point, size: number, height: number, color: string, life = 0.45): void {
    this.particles.add('column', { ...this.stand(at, size, height), size, life, color });
  }

  /** A crisp ring that runs outwards: along the ground, or facing `way`. `size` is how far it gets. */
  hoop(at: Point, size: number, color: string, life = 0.3, way?: Way): void {
    const { x, y, z } = at;
    this.particles.add('hoop', { ...(way ? { x, y, z, ...facing(way) } : this.lie(at, size)), size, life, color });
  }

  /** The way of a blade through something, `size` metres from its middle to its edge, in the plane that faces `way`. */
  slash({ x, y, z }: Point, size: number, color: string, life: number, way: Way): void {
    this.particles.add('slash', { x, y, z, size, life, color, spin: this.random(0, 1) < 0.5 ? 9 : -9, ...facing(way) });
  }

  /** A blot on the ground, or on whatever faces `way`. `size` is from its middle to its fingertips. */
  splat({ x, y, z }: Point, size: number, color: string, life: number, way: Way = UP): void {
    this.particles.add('splat', { x, y, z, size: size / 1.1, life, color, ...facing(way) });
  }

  /** A sheet of liquid jumps up in a ring `size` wide and `height` high, opens outwards and tears, and a wave runs over the ground. */
  splash(at: Point, size: number, height: number, color: string, life = 0.6): void {
    this.particles.add('splash', { ...this.lie(at, size), size, height, life, color });
  }

  /** A tornado of water. `size` is from its middle to the ring around its top; it stands on half of that. */
  tornado(at: Point, size: number, height: number, color: string, life = 1.3): void {
    this.particles.add('tornado', { ...this.stand(at, 0.4 * size, height), size, life, color });
  }

  /** A whirlpool `size` wide. `closing` winds it up into its hole; otherwise it opens and then shrinks away. */
  swirl({ x, y, z }: Point, size: number, life: number, closing: boolean): void {
    this.particles.add('swirl', { ...this.lie({ x, y: y + 0.05, z }, size), size, life, color: '#ffffff', spin: closing ? 9 : 4, closing });
  }

  /** Something flat, for the ground it lies on. */
  private lie(at: Point, size: number): Point & { yaw: number; pitch: number } {
    return { x: at.x, z: at.z, ...lie(this.arena, at, size) };
  }

  /** Something upright. Its foot reaches down as far as the ground falls away under it. */
  private stand(at: Point, size: number, height: number): Point & { height: number } {
    const { gx, gz } = below(this.arena, at);
    const foot = size * Math.hypot(gx, gz);
    return { x: at.x, y: at.y - foot, z: at.z, height: height + foot };
  }

  /** Twinkles that jump a little way out of a point. */
  glints(at: Point, count: number, colors: readonly string[], { reach = 1, size = 0.7, life = 0.3 }: { reach?: number; size?: number; life?: number } = {}): void {
    for (let i = 0; i < count; i++) {
      const a = this.random(0, 2 * Math.PI);
      const lift = this.random(-0.3, 1);
      const v = (reach / life) * this.random(1.2, 2.2);
      this.particles.add('glint', {
        x: at.x, y: at.y, z: at.z, vx: Math.sin(a) * v, vy: lift * v, vz: Math.cos(a) * v,
        size: this.random(0.6, 1) * size, life: this.random(0.7, 1) * life, color: colors[i % colors.length], yaw: this.random(0, 6),
      });
    }
  }

  /** Wavy lines rising from around a point. */
  wisps(at: Point, count: number, color: string, { size = 0.9, life = 1, spread = 0.5 }: { size?: number; life?: number; spread?: number } = {}): void {
    for (let i = 0; i < count; i++) {
      this.particles.add('wisp', {
        x: at.x + this.random(-spread, spread), y: at.y + this.random(0, 0.3), z: at.z + this.random(-spread, spread),
        vy: this.random(0.9, 1.6), size: this.random(0.75, 1) * size, life: this.random(0.7, 1) * life, color,
      });
    }
  }

  /** Throw bits in every direction. The numbers are the upper ends of ranges. `stain`: drops leave blots this big where they land. */
  burst(
    kind: ParticleKind, at: Point, count: number, colors: readonly string[],
    { speed, up = 3, size = 0.8, life = 0.5, height = 0, stain = 0 }: { speed: number; up?: number; size?: number; life?: number; height?: number; stain?: number },
  ): void {
    for (let i = 0; i < count; i++) {
      const a = this.random(0, 2 * Math.PI);
      const v = this.random(0.4, 1) * speed;
      this.particles.add(kind, {
        x: at.x + Math.sin(a) * 0.4, y: at.y + height, z: at.z + Math.cos(a) * 0.4,
        vx: Math.sin(a) * v, vy: this.random(0.3, 1) * up, vz: Math.cos(a) * v,
        size: this.random(0.45, 1) * size, life: this.random(0.5, 1) * life, color: colors[i % colors.length],
        stain: stain * this.random(0.6, 1),
      });
    }
  }

  /** Throw bits away from a surface that faces `way`: most of them along it, the rest to all sides of it. */
  spray(
    kind: ParticleKind, at: Point, way: Way, count: number, colors: readonly string[],
    { speed, up = 2, size = 0.5, life = 0.5, stain = 0 }: { speed: number; up?: number; size?: number; life?: number; stain?: number },
  ): void {
    for (let i = 0; i < count; i++) {
      const v = this.random(0.35, 1) * speed;
      const along = this.random(0.25, 1);
      const [sx, sy, sz] = [this.random(-1, 1), this.random(-1, 1), this.random(-1, 1)];
      this.particles.add(kind, {
        x: at.x, y: at.y, z: at.z,
        vx: (way.x * along + sx * 0.75) * v, vy: (way.y * along + sy * 0.75) * v + this.random(0.2, 1) * up, vz: (way.z * along + sz * 0.75) * v,
        size: this.random(0.5, 1) * size, life: this.random(0.6, 1) * life, color: colors[i % colors.length],
        stain: stain * this.random(0.6, 1),
      });
    }
  }

  /** Crystals of ice shoot out of the ground, up to `reach` metres away, and lean outwards. `size` is how tall they get. */
  spikes(at: Point, reach: number, count: number, size: number, life = 0.8): void {
    for (let i = 0; i < count; i++) {
      const a = ((i + this.random(0, 0.6)) / count) * 2 * Math.PI;
      const far = reach * (i % 2 ? this.random(0.75, 1) : this.random(0.3, 0.55));
      const [x, z] = [at.x + Math.sin(a) * far, at.z + Math.cos(a) * far];
      const { y } = below(this.arena, { x, y: at.y + 0.5, z });
      if (Math.abs(y - at.y) > 1.5) continue; // over the edge of something
      const lean = this.random(0.25, 0.6);
      this.particles.add('spike', {
        x, y, z, size: size * this.random(0.6, 1), life: life * this.random(0.8, 1), color: '#ffffff',
        ...facing({ x: Math.sin(a) * Math.sin(lean), y: Math.cos(lean), z: Math.cos(a) * Math.sin(lean) }),
      });
    }
  }

  /** The height of the ground below a point. */
  floor(at: Point): number {
    return below(this.arena, at).y;
  }

  /**
   * Which way the surface faces that something flying along `way` has just run into at `at`: felt out by looking for
   * free room around the point. Straight back when that tells nothing.
   */
  surface(at: Point, way: Way): Way {
    const reach = 0.35;
    let [x, y, z] = [0, 0, 0];
    for (const [dx, dy, dz] of AROUND) {
      if (isSolidAt(this.arena, at.x + dx * reach, at.y + dy * reach, at.z + dz * reach)) continue;
      x += dx;
      y += dy;
      z += dz;
    }
    const long = Math.hypot(x, y, z);
    // Free on all sides, or on none: the point is at an edge, or deep inside.
    if (long < 0.5) return { x: -way.x, y: -way.y, z: -way.z };
    return { x: x / long, y: y / long, z: z / long };
  }
}

/** The corners, edges and faces of a cube: 26 ways to look. */
const AROUND: [number, number, number][] = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z): [number, number, number] => [x, y, z])))
  .filter(([x, y, z]) => x || y || z)
  .map(([x, y, z]) => {
    const long = Math.hypot(x, y, z);
    return [x / long, y / long, z / long];
  });
