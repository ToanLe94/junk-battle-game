import { DT } from '../game/math';
import { rgb, type Rgb } from './palette';
import type { Shapes } from './shapes';

export type ParticleKind =
  /** A ball that swells, then shrinks away. */
  | 'smoke'
  /** The same, but it falls. */
  | 'drop'
  /** A tumbling block that bounces once or twice. */
  | 'scrap'
  /** A spiky flash. */
  | 'star'
  /** A wave running outwards over the ground. */
  | 'ring'
  /** A column of light that closes. */
  | 'column';

export interface ParticleOptions {
  x: number;
  y: number;
  z: number;
  /** Speed in m/s. */
  vx?: number;
  vy?: number;
  vz?: number;
  /** Metres: the diameter at its biggest, or the radius of a ring or column. */
  size: number;
  /** Rings and columns only, metres. */
  height?: number;
  /** Seconds. */
  life: number;
  color: string;
  /** Scrap bounces off this height. */
  floor?: number;
}

interface Particle extends Required<Omit<ParticleOptions, 'color'>> {
  kind: ParticleKind;
  color: Rgb;
  age: number;
  yaw: number;
  pitch: number;
  spin: number;
}

/** More than this at once is only noise. The oldest ones go first. */
const LIMIT = 700;
/** Share of the speed lost per second (as an exponent), and m/s² downwards. */
const MOTION: Record<ParticleKind, { drag: number; gravity: number }> = {
  smoke: { drag: 3, gravity: 0 },
  drop: { drag: 0.6, gravity: 24 },
  scrap: { drag: 0.5, gravity: 24 },
  star: { drag: 0, gravity: 0 },
  ring: { drag: 0, gravity: 0 },
  column: { drag: 0, gravity: 0 },
};

/** Every short-lived bit of an effect. For show only: it moves with the ticks, but the simulation knows nothing about it. */
export class Particles {
  private list: Particle[] = [];
  private turn = 0;

  add(kind: ParticleKind, { x, y, z, vx = 0, vy = 0, vz = 0, size, height = 1, life, color, floor = -Infinity }: ParticleOptions): void {
    if (this.list.length >= LIMIT) this.list.shift();
    this.turn += 2.4; // the golden angle, near enough: no two neighbours look alike
    this.list.push({
      kind, x, y, z, vx, vy, vz, size, height, life, floor, color: rgb(color), age: 0, yaw: this.turn % 6.28, pitch: this.turn % 1.7, spin: 4 + (this.turn % 9),
    });
  }

  tick(): void {
    this.list = this.list.filter((p) => {
      p.age += DT;
      if (p.age >= p.life) return false;
      const { drag, gravity } = MOTION[p.kind];
      const keep = Math.exp(-drag * DT);
      p.vx *= keep;
      p.vy = p.vy * keep - gravity * DT;
      p.vz *= keep;
      p.x += p.vx * DT;
      p.y += p.vy * DT;
      p.z += p.vz * DT;
      if (p.kind !== 'scrap') return true;
      p.yaw += p.spin * DT;
      p.pitch += p.spin * 0.8 * DT;
      if (p.y < p.floor + p.size * 0.4 && p.vy < 0) {
        p.y = p.floor + p.size * 0.4;
        p.vy *= -0.4;
        p.vx *= 0.6;
        p.vz *= 0.6;
        p.spin *= 0.4;
      }
      return true;
    });
  }

  /** `lag`: the picture is this many seconds behind the last tick. */
  draw(shapes: Shapes, lag: number): void {
    for (const p of this.list) {
      const t = Math.max(0, p.age - lag) / p.life;
      const x = p.x - p.vx * lag;
      const y = p.y - p.vy * lag;
      const z = p.z - p.vz * lag;
      switch (p.kind) {
        case 'smoke':
        case 'drop': {
          const s = p.size * (t < 0.25 ? 0.4 + 2.4 * t : 1 - ((t - 0.25) / 0.75) ** 2);
          shapes.ball.add(x, y, z, s, s, s, p.color);
          break;
        }
        case 'scrap': {
          const s = p.size * Math.min(1, 4 * (1 - t));
          shapes.scrap.add(x, y, z, s, s * 0.55, s * 1.3, p.color, 1, p.yaw, p.pitch);
          break;
        }
        case 'star': {
          const s = p.size * (t < 0.3 ? 0.55 + 1.5 * t : 1 - ((t - 0.3) / 0.7) ** 2) * 0.5;
          shapes.star.add(x, y, z, s, s, s, p.color, 1, p.yaw, p.pitch);
          break;
        }
        case 'ring': {
          const r = p.size * (1 - (1 - t) ** 3);
          shapes.wall.add(x, y, z, r, p.height * (1 - t), r, p.color, 1 - t * t);
          break;
        }
        case 'column': {
          const r = p.size * (1 - t * t);
          shapes.wall.add(x, y, z, r, p.height, r, p.color, 0.65 * (1 - t));
          break;
        }
      }
    }
  }

  get active(): number {
    return this.list.length;
  }
}
