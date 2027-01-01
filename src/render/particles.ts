import type { Arena } from '../game/arena';
import { DT } from '../game/math';
import { leave, out, pop } from './ease';
import { along, below } from './ground';
import { packLife } from './liquid';
import { rgb, type Rgb } from './palette';
import type { Shapes } from './shapes';

/** What is thrown through the air, tumbles, and bounces once or twice: each is drawn with the shape of the same name. */
const THROWN = [
  'toast', 'board', 'egg', 'fish', 'chicken', 'popcorn', 'banana', 'strawberry', 'apple', 'rice', 'butter', 'dish', 'pot', 'skillet', 'cutlery', 'knife', 'shirt', 'bundle',
  'plunger', 'bow', 'lock',
] as const;

export type ParticleKind =
  | (typeof THROWN)[number]
  /** A ball that swells, then shrinks away. */
  | 'smoke'
  /** The same, wet and falling. It stretches along its way, and can leave a blot where it lands (`stain`). */
  | 'drop'
  /** A tumbling block, and a piece of ice. */
  | 'scrap'
  | 'chip'
  /** A piece of a crystal: long, with a point. */
  | 'splinter'
  /** A snowflake that sails down. */
  | 'flake'
  /** A soap bubble. It rises, and bursts at the end. */
  | 'suds'
  /** A tongue of fire that has come loose. */
  | 'flame'
  /** A crystal of ice that shoots out of whatever faces `yaw` and `pitch`, stands, and sinks back. */
  | 'spike'
  /** A spiky flash. */
  | 'star'
  /** A twinkle that pops up and shrinks away. */
  | 'glint'
  /** A wavy line that rises, as a bad smell is drawn. */
  | 'wisp'
  /** A soft wave of light running outwards over the ground. */
  | 'ring'
  /** A column of light that closes. */
  | 'column'
  /** A crisp flat ring that runs outwards and fades. It lies on the ground unless `yaw` and `pitch` turn it. */
  | 'hoop'
  /** The way a blade went: an arc that swings on and fades. It lies flat unless `yaw` and `pitch` turn it. */
  | 'slash'
  /** A blot: it pops up, stays, and shrinks away. It lies on the ground unless `yaw` and `pitch` turn it. */
  | 'splat'
  /** A sheet of liquid that jumps up in a ring, opens outwards and tears, over a wave that runs along the ground (splash.ts). */
  | 'splash'
  /** A tornado of water that shoots up, spins and flies apart (tornado.ts). */
  | 'tornado'
  /** A whirlpool. With `closing` it winds itself up into its hole. */
  | 'swirl';

export interface ParticleOptions {
  x: number;
  y: number;
  z: number;
  /** Speed in m/s. */
  vx?: number;
  vy?: number;
  vz?: number;
  /** Metres: the diameter at its biggest, or the radius of anything round on the ground. */
  size: number;
  /** Metres, for what stands up: rings, columns, splashes and tornadoes. */
  height?: number;
  /** Seconds. */
  life: number;
  color: string;
  /** Radians: which way a flat thing faces (see `facing` in ground.ts), or how a twinkle is turned. */
  yaw?: number;
  pitch?: number;
  /** Radians per second. */
  spin?: number;
  /** Drops only: the size of the blot it leaves on the ground, in metres. */
  stain?: number;
  /** Whirlpools only. */
  closing?: boolean;
}

interface Particle extends Required<Omit<ParticleOptions, 'color'>> {
  kind: ParticleKind;
  color: Rgb;
  age: number;
  /** A turn of its own, so no two neighbours look alike. */
  turn: number;
}

/** More than this at once is only noise. The oldest ones go first. */
const LIMIT = 700;
/** Blots stay for seconds. This many may lie around; then the oldest goes. */
const BLOTS = 56;
/** Seconds a blot left by a drop stays, and how many metres above the ground it lies. */
const STAIN_LIFE = 2.2;
const STAIN_LIFT = 0.04;
/** Share of the speed lost per second (as an exponent), and m/s² downwards. */
const FALLS = { drag: 0.5, gravity: 24 };
const MOTION: Record<ParticleKind, { drag: number; gravity: number }> = {
  ...(Object.fromEntries(THROWN.map((kind) => [kind, FALLS])) as Record<(typeof THROWN)[number], typeof FALLS>),
  smoke: { drag: 3, gravity: 0 },
  drop: { drag: 0.6, gravity: 24 },
  scrap: FALLS,
  chip: FALLS,
  splinter: FALLS,
  flake: { drag: 2.2, gravity: 1.5 },
  suds: { drag: 1.6, gravity: -2 },
  flame: { drag: 2.4, gravity: -5 },
  spike: { drag: 0, gravity: 0 },
  star: { drag: 0, gravity: 0 },
  glint: { drag: 4, gravity: 0 },
  wisp: { drag: 1.2, gravity: 0 },
  ring: { drag: 0, gravity: 0 },
  column: { drag: 0, gravity: 0 },
  hoop: { drag: 0, gravity: 0 },
  slash: { drag: 0, gravity: 0 },
  splat: { drag: 0, gravity: 0 },
  splash: { drag: 0, gravity: 0 },
  tornado: { drag: 0, gravity: 0 },
  swirl: { drag: 0, gravity: 0 },
};

const WHITE: Rgb = [1, 1, 1];
/** A puff of smoke smaller than this, metres, is drawn with the ball for drops, which has half the triangles. */
const SMALL = 0.6;

/** Every short-lived bit of an effect. For show only: it moves with the ticks, but the simulation knows nothing about it. */
export class Particles {
  private list: Particle[] = [];
  private turn = 0;

  /** Scrap bounces off the ground of the arena, and drops that leave a blot land on it. */
  constructor(private readonly arena: Arena) {}

  add(kind: ParticleKind, options: ParticleOptions): void {
    const {
      x, y, z, vx = 0, vy = 0, vz = 0, size, height = 1, life, color, yaw, pitch, spin, stain = 0, closing = false,
    } = options;
    if (this.list.length >= LIMIT) this.list.shift();
    if (kind === 'splat') this.makeRoom();
    this.turn += 2.4; // the golden angle, near enough: no two neighbours look alike
    this.list.push({
      kind, x, y, z, vx, vy, vz, size, height, life, stain, closing, color: rgb(color), age: 0, turn: this.turn % 6.28,
      yaw: yaw ?? this.turn % 6.28, pitch: pitch ?? (tumbles(kind) || kind === 'star' ? this.turn % 1.7 : 0), spin: spin ?? 4 + (this.turn % 9),
    });
  }

  /** The oldest blot goes when there are too many. */
  private makeRoom(): void {
    let blots = 0;
    for (const p of this.list) if (p.kind === 'splat') blots++;
    if (blots >= BLOTS) this.list.splice(this.list.findIndex((p) => p.kind === 'splat'), 1);
  }

  tick(): void {
    let landed = 0;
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
      if (p.kind === 'drop') {
        if (p.stain === 0 || p.vy >= 0) return true;
        const ground = below(this.arena, p);
        if (p.y > ground.y + STAIN_LIFT) return true;
        // It lands, and what is left of it lies there for a while.
        Object.assign(p, { kind: 'splat', y: ground.y + STAIN_LIFT, vx: 0, vy: 0, vz: 0, size: p.stain, age: 0, life: STAIN_LIFE, ...along(ground) });
        landed++;
        return true;
      }
      if (!tumbles(p.kind)) return true;
      p.yaw += p.spin * DT;
      p.pitch += p.spin * 0.8 * DT;
      if (p.vy >= 0) return true;
      const floor = below(this.arena, p).y + p.size * 0.4;
      if (p.y < floor) {
        p.y = floor;
        p.vy *= -0.4;
        p.vx *= 0.6;
        p.vz *= 0.6;
        p.spin *= 0.4;
      }
      return true;
    });
    for (; landed > 0; landed--) this.makeRoom();
  }

  /** `lag`: the picture is this many seconds behind the last tick. */
  draw(shapes: Shapes, lag: number): void {
    for (const p of this.list) {
      const age = Math.max(0, p.age - lag);
      const t = age / p.life;
      const x = p.x - p.vx * lag;
      const y = p.y - p.vy * lag;
      const z = p.z - p.vz * lag;
      switch (p.kind) {
        case 'smoke': {
          const s = p.size * (t < 0.25 ? 0.4 + 2.4 * t : 1 - ((t - 0.25) / 0.75) ** 2);
          (s < SMALL ? shapes.drop : shapes.ball).add(x, y, z, s, s, s, p.color, 0);
          break;
        }
        case 'drop': {
          const s = p.size * (t < 0.25 ? 0.4 + 2.4 * t : 1 - ((t - 0.25) / 0.75) ** 2);
          const flat = Math.hypot(p.vx, p.vz);
          const pull = Math.min(0.9, Math.hypot(flat, p.vy) * 0.06);
          shapes.drop.add(x, y, z, s * (1 - 0.3 * pull), s * (1 - 0.3 * pull), s * (1 + pull), p.color, 1, Math.atan2(p.vx, p.vz), Math.atan2(p.vy, flat));
          break;
        }
        case 'scrap': {
          const s = p.size * Math.min(1, 4 * (1 - t));
          shapes.scrap.add(x, y, z, s, s * 0.55, s * 1.3, p.color, 0, p.yaw, p.pitch);
          break;
        }
        case 'chip': {
          const s = p.size * Math.min(1, 4 * (1 - t));
          shapes.cube.add(x, y, z, s, s * 0.7, s * 1.2, p.color, 0, p.yaw, p.pitch);
          break;
        }
        case 'splinter': {
          // It tumbles around its middle, and the shape stands on its foot.
          const s = p.size * Math.min(1, 4 * (1 - t));
          const lean = Math.sin(p.pitch) * s * 0.5;
          shapes.spike.add(x - Math.sin(p.yaw) * lean, y - Math.cos(p.pitch) * s * 0.5, z - Math.cos(p.yaw) * lean, s * 0.95, s, s * 0.95, p.color, 0, p.yaw, p.pitch);
          break;
        }
        case 'flake': {
          const s = p.size * pop(age / 0.1) * leave(t, 0.4);
          const sway = 0.5 * Math.sin(age * 4 + p.turn);
          shapes.flake.add(x, y, z, s, s, s, p.color, 0.95, p.yaw, 0.7 + sway, p.turn + 0.4 * p.spin * age);
          break;
        }
        case 'suds': {
          const s = p.size * (t < 0.2 ? pop(t / 0.2) : t > 0.93 ? 1.25 : 1);
          const sway = 0.12 * Math.sin(age * 5 + p.turn);
          shapes.suds.add(x + sway, y, z - sway, s, s, s, p.color, t > 0.93 ? 0.6 : 0.12);
          break;
        }
        case 'flame': {
          const s = p.size * (t < 0.2 ? 0.5 + 2.5 * t : 1 - ((t - 0.2) / 0.8) ** 2);
          shapes.flame.add(x, y - 0.4 * s, z, 0.9 * s, s * (1.1 + 0.2 * Math.sin(age * 31 + p.turn)), 0.9 * s, p.color, 1, p.yaw + p.spin * age);
          break;
        }
        case 'spike': {
          const up = pop(age / 0.11) * leave(t, 0.35);
          const wide = 0.75 * p.size * Math.min(1, 0.35 + 0.65 * up);
          shapes.spike.add(x, y, z, wide, p.size * Math.max(0.01, up), wide, WHITE, 0, p.yaw, p.pitch, p.turn);
          break;
        }
        case 'star': {
          const s = p.size * (t < 0.3 ? 0.55 + 1.5 * t : 1 - ((t - 0.3) / 0.7) ** 2) * 0.5;
          shapes.star.add(x, y, z, s, s, s, p.color, 1, p.yaw, p.pitch);
          break;
        }
        case 'glint': {
          const s = p.size * (t < 0.2 ? pop(t / 0.2) : 1 - ((t - 0.2) / 0.8) ** 2);
          shapes.glint.add(x, y, z, s, s, s, p.color, 1, p.yaw + p.spin * 0.3 * age, p.pitch);
          break;
        }
        case 'wisp': {
          const wide = p.size * leave(t, 0.4);
          shapes.wisp.add(x, y, z, wide, p.size * (0.35 + 0.65 * out(t * 2.5)), wide, p.color, 0.9 * leave(t, 0.5), p.yaw + Math.sin(age * 5 + p.turn) * 0.9);
          break;
        }
        case 'ring': {
          const r = p.size * (1 - (1 - t) ** 3);
          shapes.wall.add(x, y, z, r, p.height * (1 - t), r, p.color, 1 - t * t, p.yaw, p.pitch);
          break;
        }
        case 'column': {
          const r = p.size * (1 - t * t);
          shapes.wall.add(x, y, z, r, p.height, r, p.color, 0.65 * (1 - t));
          break;
        }
        case 'hoop': {
          const r = p.size * (0.25 + 0.75 * out(t));
          shapes.hoop.add(x, y, z, r, r, r, p.color, leave(t, 0.5), p.yaw, p.pitch);
          break;
        }
        case 'slash': {
          const r = p.size * (0.7 + 0.3 * out(t * 2));
          shapes.crescent.add(x, y, z, r, 1, r, p.color, leave(t, 0.6), p.yaw, p.pitch, 0, p.turn + p.spin * age);
          break;
        }
        case 'splat': {
          // The pop takes the same time whether the blot stays for one second or five.
          const s = p.size * pop(age / 0.09) * Math.min(1, (p.life - age) / 0.4);
          shapes.splat.add(x, y, z, s, s, s, p.color, 1, p.yaw, p.pitch, p.turn);
          break;
        }
        case 'splash':
        case 'tornado': {
          // How they grow and go is worked out on the graphics card.
          shapes[p.kind].add(x, y, z, p.size, p.height, p.size, p.color, packLife(t, 10 * p.turn), p.yaw, p.pitch, p.kind === 'splash' ? p.turn : 0);
          break;
        }
        case 'swirl': {
          const s = p.size * (p.closing ? 1 - t * t : out(t * 4) * leave(t, 0.35));
          // Winding up, it turns faster the smaller it gets.
          shapes.swirl.add(x, y, z, s, 1, s, WHITE, 1, p.yaw, p.pitch, p.turn + p.spin * (p.closing ? age * (1 + 2 * t) : age));
          break;
        }
        default: {
          const s = p.size * Math.min(1, 4 * (1 - t));
          shapes[p.kind].add(x, y, z, s, s, s, p.color, 0, p.yaw, p.pitch);
        }
      }
    }
  }

  get active(): number {
    return this.list.length;
  }
}

const TUMBLES = new Set<ParticleKind>([...THROWN, 'scrap', 'chip', 'splinter']);
/** Does it spin through the air and bounce? */
const tumbles = (kind: ParticleKind): boolean => TUMBLES.has(kind);
