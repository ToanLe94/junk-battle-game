// The game-state hook that checks read and drive. Players never see it.
//
//   window.game         scene, state, me, eye, room, view, sounds, menuSounds, press(code), hold(code, on), step(n, draw), look(yaw, pitch), ...
//   window.GAME_CLOCK   a clock a check may inject before the game starts
//   ?manual=1           the render loop does not advance the simulation; only step() does. Starts without the menu
//   ?seed=<n>           the gameplay seed
//   ?arena=<id>         an arena from data/arenas.json, instead of the saved choice. It is also in the links of the menu
//   ?car=<id>&bots=<n>&mode=<still|roam|fight>
//                       the car to drive, how many bots and what they do, instead of the saved choice
//   ?rounds=<0|1>       practice, or a match of rounds. Checks that step by hand get practice unless they ask
//   ?glow=0             no light around lamps and neon tubes
//   ?room=<code>        the room a friend asks this player into. For players: it is in the link of the menu
//   ?debug=1            the tuning panel and the frame counter, also on in `npm run dev`

import type { World } from './game/world';
import type { AimPoint } from './render/cameraRig';

export interface ViewInfo {
  camera: { x: number; y: number; z: number };
  /** Radians, pitch is up-positive. */
  yaw: number;
  pitch: number;
  fovVertical: number;
  aspect: number;
  /** Row-major 4x4, row vectors: clip = [x y z 1] * matrix. */
  viewProjection: number[];
  aim: AimPoint;
  drawCalls: number;
  triangles: number;
  particles: number;
  /** The ids of the cars that are drawn from a model of their own. */
  models: string[];
}

export interface GameHook {
  readonly scene: 'menu' | 'play';
  readonly state: World;
  /** The player's own car. */
  readonly me: number;
  /** The one in the picture: another one when their own is out until the next round. */
  readonly eye: number;
  /** The match on a server, if this is one. `ping` in milliseconds, `state` as in onlineMatch.ts. */
  readonly room: { code: string; state: string; ping: number; names: string[] } | null;
  readonly view: ViewInfo;
  press(code: string): void;
  hold(code: string, on: boolean): void;
  step(n?: number, draw?: boolean): void;
  /** Turn the view, as the mouse would. Radians. */
  look(yaw: number, pitch: number): void;
  /** Put a car somewhere, standing still, with its nose and its guns that way. Radians. Over an abyss it begins to fall. */
  place(car: number, x: number, z: number, yaw?: number): void;
  setCar(id: string): void;
  setReducedMotion(on: boolean): void;
  /**
   * Sound: how many files are ready, which did not load, what was asked to be played lately (oldest first), and whether
   * anything can be heard: `off` until the player has clicked, `suspended` while the match stands still. `volume` is how
   * loud the player has set the game, from 0 to 1.
   */
  readonly sounds: { ready: number; missing: string[]; heard: string[]; state: string; volume: number };
  /** The click of buttons and the music of the menu: how many clicks were asked for, whether the music is, and the state of their sound. */
  readonly menuSounds: { clicks: number; music: boolean; state: string; playing: boolean; time: number };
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
