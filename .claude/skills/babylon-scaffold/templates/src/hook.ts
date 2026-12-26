// The game-state hook that checks read and drive. Players never see it.
//
//   window.game         scene, state, press(code), hold(code, on), step(n, draw)
//   window.GAME_CLOCK   a clock a check may inject before the game starts
//   ?manual=1           the render loop does not advance the simulation; only step() does
//   ?seed=<n>           the gameplay seed, instead of data/config.json's
//   ?debug=1           debug tools (Babylon Inspector, tweak panel)

export interface GameHook {
  readonly scene: string;
  readonly state: unknown;
  press(code: string): void;
  hold(code: string, on: boolean): void;
  step(n?: number, draw?: boolean): void;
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
export const debug = params.get('debug') === '1';
export const clock: Clock = window.GAME_CLOCK ?? { now: () => performance.now() / 1000 };

export function seedFrom(fallback: number): number {
  return Number(params.get('seed')) || fallback;
}

export function install(hook: GameHook): void {
  window.game = hook;
}
