// The game-state hook that checks read and drive. Players never see it.
//
//   window.game         scene, state, view, press(code), hold(code, on), step(n, draw), look(yaw, pitch), ...
//   window.GAME_CLOCK   a clock a check may inject before the game starts
//   ?manual=1           the render loop does not advance the simulation; only step() does. Starts without the menu
//   ?seed=<n>           the gameplay seed
//   ?car=<id>&bots=<n>  the car to drive and how many bots, instead of the saved choice
//   ?debug=1            the tuning panel and the frame counter, also on in `npm run dev`

import type { World } from './game/world';

export interface ViewInfo {
  camera: { x: number; y: number; z: number };
  /** Radians, pitch is up-positive. */
  yaw: number;
  pitch: number;
  fovVertical: number;
  aspect: number;
  /** Row-major 4x4, row vectors: clip = [x y z 1] * matrix. */
  viewProjection: number[];
  aim: { x: number; y: number; z: number };
  drawCalls: number;
  triangles: number;
}

export interface GameHook {
  readonly scene: 'menu' | 'play';
  readonly state: World;
  readonly view: ViewInfo;
  press(code: string): void;
  hold(code: string, on: boolean): void;
  step(n?: number, draw?: boolean): void;
  /** Turn the view, as the mouse would. Radians. */
  look(yaw: number, pitch: number): void;
  setCar(id: string): void;
  setReducedMotion(on: boolean): void;
}

export interface Clock {
  now(): number; // seconds
}

declare global {
  interface Window {
    game?: GameHook;
    GAME_CLOCK?: Clock;
  }
}

export const params = new URLSearchParams(location.search);
export const manual = params.get('manual') === '1';
export const debug = import.meta.env.DEV || params.get('debug') === '1';
export const clock: Clock = window.GAME_CLOCK ?? { now: () => performance.now() / 1000 };

export function seedFrom(fallback: number): number {
  return Number(params.get('seed')) || fallback;
}

export function install(hook: GameHook): void {
  window.game = hook;
}
