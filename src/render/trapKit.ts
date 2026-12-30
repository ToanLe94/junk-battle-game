import type { Fx } from './fx';
import type { Point, Way } from './ground';
import type { Rgb } from './palette';
import type { Pen } from './pen';
import type { PuddleKind } from './puddles';
import type { Shapes } from './shapes';

// What every look of a trap has (kits/*.ts), and what several of them are drawn with.

/** A trap as it is drawn this frame. */
export interface TrapPose extends Point {
  id: number;
  /** Times the ordinary size. */
  size: number;
  /** Of its owner. */
  color: Rgb;
  /** Seconds, for what moves by itself. */
  now: number;
}

/** Thrown over the ground, and then it lies there until somebody comes near. */
export interface MineLook {
  /** What sprays out of the gun with it, along `way`. */
  toss(fx: Fx, tip: Point, way: Way, size: number): void;
  /** Through the air, along `yaw` and `pitch`. */
  fly(shapes: Shapes, at: TrapPose, yaw: number, pitch: number): void;
  /** What it loses on the way. `tick` counts on from another number for each of them, `vx` and `vz` are its speed. */
  drip(fx: Fx, at: Point & { vx: number; vz: number }, size: number, tick: number): void;
  /** It comes down. */
  land(fx: Fx, at: Point, size: number): void;
  /** It lies there since `since` ticks. `wait` goes from 1 to 0 until it is armed. */
  wakes(shapes: Shapes, at: TrapPose, wait: number, since: number): void;
  /** Armed. `beat` goes up and down between 0 and 1. */
  lurks(shapes: Shapes, at: TrapPose, beat: number): void;
  /** How high its light is. */
  lamp: number;
  /** It goes to pieces without having caught anybody. `color` is the owner's. */
  breaks(fx: Fx, at: Point, size: number, color: string): void;
  /** It has caught somebody. */
  catches(fx: Fx, at: Point, size: number, color: string): void;
}

/** A place on the ground of a trap, so many times around it and so many metres from its middle. */
export type Place = (turn: number, far: number) => Point;

/** What lies on the ground and works on everybody who drives in, as it is drawn this frame. */
export interface PoolPose extends Point {
  id: number;
  /** Metres to its edge, and how much of it is there: 1, and 0 when it has dried up. */
  reach: number;
  left: number;
  /** Seconds since it opened, and since its knives jumped out: Infinity as long as they have not. */
  since: number;
  out: number;
  /** An item makes it stronger. */
  strong: boolean;
  /** Of its owner. */
  color: Rgb;
  now: number;
}

/** Opens under the car. What the ground looks like: puddles.ts. */
export interface PoolLook {
  puddle: PuddleKind;
  /** It opens, `reach` metres wide. */
  opens(fx: Fx, at: Point, reach: number, strong: boolean): void;
  /** What stands on it. */
  tops(shapes: Shapes, at: PoolPose, spot: Place): void;
  /** What comes off it, every tick. `tick` counts on from another number for each of them. */
  simmers(fx: Fx, spot: Place, reach: number, tick: number, strong: boolean): void;
  /** Its knives jump out at somebody. */
  stabs?(fx: Fx, spot: Place, reach: number): void;
}

/** A whirl that stands where a giant thing has broken, and holds whoever is in it until it is over. */
export interface WhirlLook {
  /** It opens on the ground, `reach` metres wide. */
  opens(fx: Fx, at: Point, reach: number): void;
  /**
   * Every frame while it stands, `reach` metres wide: `done` goes from 0 to 1 until it lets go. Nothing of this is thrown up once
   * and left alone: a client may have guessed the place wrong for a moment, and what stands there has to move with it.
   */
  draw(pen: Pen, at: Point & { id: number }, reach: number, done: number, color: Rgb, now: number): void;
}

export const over = ({ x, y, z }: Point, up: number): Point => ({ x, y: y + up, z });
/** A number between 0 and 1 that is always the same for the same `n`, and looks like chance. */
export const dice = (n: number): number => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
