import { BattleSounds, type Cue } from '../../src/audio/battleSounds';
import type { SoundId } from '../../src/audio/sounds';
import type { Arena } from '../../src/game/arena';
import { Stage, aimTo, aimTrapAt, flat, ticksUntil, tuning, type Buttons } from './helpers';

// A fight on a stage, and what would be heard of it: for the tests of the sounds.

/** Cars on a stage, and what the player in car `me` would hear of them. */
export class Radio {
  readonly stage: Stage;
  private readonly battle = new BattleSounds();

  constructor(cars: [model: number, x: number, z: number, yaw?: number][], private readonly me = 0, arena: Arena = flat) {
    this.stage = new Stage(cars, arena);
  }

  car(i: number) {
    return this.stage.car(i);
  }

  run(count: number, ...buttons: Buttons[]): Cue[] {
    const cues: Cue[] = [];
    for (let i = 0; i < count; i++) cues.push(...this.battle.tick(this.stage.world, this.stage.run(1, ...buttons), tuning, this.me));
    return cues;
  }

  tap(i: number, button: 'attack' | 'trap' | 'defense' | 'move'): Cue[] {
    const buttons: Buttons[] = [];
    buttons[i] = { [button]: true };
    return [...this.run(1, ...buttons), ...this.run(1)];
  }

  /** Give car `i` an item, as if it had just driven over it. */
  give(i: number, kind: number): void {
    Object.assign(this.car(i).slots[tuning.items[kind].slot], { boost: 600, kind });
  }

  /** Car `i` throws its mine at a place on the ground. Runs until it has landed. */
  throwAt(i: number, x: number, z: number): Cue[] {
    aimTo(this.stage, i, x, 0, z);
    const cues = this.tap(i, 'trap');
    const { world } = this.stage;
    ticksUntil(() => !world.mines.some((m) => m.flying), () => cues.push(...this.run(1)));
    return cues;
  }

  /** Car `i` throws its trap to a spot on the ground. Runs until the trap has opened there, and returns what was heard, tick by tick. */
  throwTrap(i: number, x: number, z: number): Cue[][] {
    aimTrapAt(this.stage, i, x, z);
    const { world } = this.stage;
    const known = world.pools.length;
    const ticks = [this.run(1, ...Array.from({ length: i + 1 }, (_, k) => (k === i ? { trap: true } : undefined)))];
    ticksUntil(() => world.pools.length > known, () => ticks.push(this.run(1)), 120);
    return ticks;
  }

  hums() {
    return this.battle.hums(this.stage.world, tuning, this.me);
  }

  /** What hums under a key right now. */
  hum(key: string) {
    return this.hums().find((h) => h.key === key);
  }
}

export const names = (cues: Cue[]): SoundId[] => cues.map((c) => c.sound);
