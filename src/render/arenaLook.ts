import type { Solid } from '../game/arena';
import type { Pose } from './carView';

/** Where a car is, and how much room it takes. */
export interface CarBox extends Pose {
  width: number;
  height: number;
  length: number;
}

/** Something in the arena that can break, by its place in the list of things: how much of it is left, from 1 to 0. At 0 it is gone. */
export interface Worn {
  thing: number;
  left: number;
}

/** Where the camera is. */
export interface Eye {
  x: number;
  y: number;
  z: number;
}

/** What there is to see of an arena, whichever way it is drawn. */
export interface ArenaLook {
  /** Call before every picture, with whatever hides the player's car, all the cars there are to see, and everything that can break. */
  update(hiding: ReadonlySet<Solid>, cars: CarBox[], dt: number, eye: Eye, worn: readonly Worn[]): void;
  /** Let lamps and neon tubes light up the air around them, if there are any. */
  setGlow(on: boolean): void;
  /** Hold still what moves and flickers by itself, for whoever asked for less motion. */
  setCalm(on: boolean): void;
  /** Draw what is only there now and then as well, so its shaders are ready before the game starts. */
  rehearse(on: boolean): void;
}

/** What hides the player's car fades to this, in about this many seconds. */
const FADED = 0.22;
const FADE_TIME = 0.08;

/** How solid something is, 0 to 1, a moment later. */
export function fade(now: number, hides: boolean, dt: number): number {
  const goal = hides ? FADED : 1;
  const next = now + (goal - now) * (1 - Math.exp(-dt / FADE_TIME));
  return Math.abs(next - goal) < 0.01 ? goal : next;
}
