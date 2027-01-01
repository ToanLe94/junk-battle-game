import type { Arena } from './game/arena';
import type { BotMode } from './game/bots';
import { setModel, type CarInput, type CarState } from './game/car';
import type { SimEvent } from './game/events';
import { isLocked, referee } from './game/rounds';
import type { Tuning } from './game/tuning';
import { createWorld, stepWorld, type World } from './game/world';
import type { Glide } from './net/glide';

/** A match as the page sees it, whether it takes place on this computer or on a server. */
export interface Match {
  /** The player's own car. */
  readonly me: number;
  readonly world: World;
  /** The cars one tick earlier. */
  readonly before: CarState[];
  /** The rules it is played by. */
  readonly tuning: Tuning;
  /** Who drives each car. '' for a car without a driver. */
  readonly names: readonly string[];
  /** Other people are in it, so it goes on while the menu is open. */
  readonly live: boolean;
  /** How far each car is to be drawn from where it is, if it is not the same. */
  readonly offsets: readonly Glide[];
  /** How fast its clock runs, 1 being real time. `alpha`: the share of the current tick that is over. */
  pace(alpha: number): number;
  /** One tick, in which the player does this. Returns what happened. */
  tick(input: CarInput): SimEvent[];
  /** Call once a frame, before drawing. */
  settle(dt: number): void;
  /** The player wants another car. */
  choose(model: number): void;
  leave(): void;
}

/** Against bots, on this computer. The numbers may change while it goes on: that is how they are tuned. */
export class LocalMatch implements Match {
  readonly me = 0;
  readonly live = false;
  readonly offsets: Glide[] = [];
  readonly names: string[];
  world: World;
  before: CarState[];

  /** The car each driver wants from the next round on: in the middle of one they may have swapped with somebody. */
  private readonly wishes: number[];

  /** `rounds`: is it a match, or practice, in which whoever is out comes back? */
  constructor(private readonly arena: Arena, private rules: Tuning, seed: number, models: number[], mode: BotMode, items: boolean, rounds: boolean) {
    this.world = createWorld(arena, rules, seed, models, 1, mode, items, rounds);
    this.wishes = [...models];
    this.judge([]);
    this.before = this.world.cars.map((c) => ({ ...c }));
    this.names = models.map((_, i) => (i === this.me ? 'Bạn' : `BOT ${i}`));
  }

  get tuning(): Tuning {
    return this.rules;
  }

  /** Other numbers from now on. A car that may have more health now has as much more of it, so a knob shows at once what it does. */
  retune(tuning: Tuning): void {
    for (const c of this.world.cars) c.hp *= tuning.cars[c.model].hp / this.rules.cars[c.model].hp;
    this.rules = tuning;
  }

  pace(): number {
    return 1;
  }

  tick(input: CarInput): SimEvent[] {
    this.before = this.world.cars.map((c) => ({ ...c }));
    for (const c of this.world.cars) if (!c.alive && c.respawnTime <= 1) c.model = this.wishes[c.id]; // whoever comes back has their own car again
    const events = stepWorld(this.world, [input], this.arena, this.tuning);
    this.judge(events);
    return events;
  }

  private judge(events: SimEvent[]): void {
    referee(this.world, events, () => true, (i) => this.wishes[i], this.arena, this.tuning);
  }

  settle(): void {}

  /** At once in practice, and as long as the cars wait for the start. Otherwise one could have a whole car again in the middle of a round. */
  choose(model: number): void {
    this.wishes[this.me] = model;
    if (this.world.match?.round && !isLocked(this.world)) return;
    setModel(this.world.cars[this.me], model, this.tuning);
  }

  leave(): void {}
}
