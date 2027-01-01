import type { SimEvent } from './game/events';
import { comeBack } from './game/rounds';
import type { World } from './game/world';

/** Ticks that one looks at a wreck before the view moves on. */
const LINGER = 110;

/** Whose car the player looks at: their own, and when that is out until the next round, somebody else's. */
export class Spectator {
  /** The car in the picture. */
  eye: number;
  /** Who has knocked out each car, or -1. */
  private readonly by: number[] = [];
  private wait = 0;

  constructor(private readonly me: number) {
    this.eye = me;
  }

  get watching(): boolean {
    return this.eye !== this.me;
  }

  /** Call it once a tick. `next`: which way the player wants to go on, 1 or -1, or 0. */
  tick(world: World, events: SimEvent[], next: number): void {
    const { cars, match } = world;
    for (const e of events) if (e.type === 'knockout') this.by[e.car] = e.by;
    if (cars[this.me].alive || comeBack(world)) {
      this.eye = this.me;
      this.wait = LINGER;
      return;
    }
    // Somebody who came too late for this round has no wreck to look at.
    if (!this.watching && match!.scores[this.me].place < 0) this.wait = 0;
    if (next !== 0 && (this.watching || this.wait < LINGER - 20)) return this.turn(world, next);
    if (cars[this.eye].alive) this.wait = LINGER;
    else if (--this.wait <= 0) this.moveOn(world);
  }

  /** To the next one that is still in it. */
  private turn({ cars }: World, step: number): void {
    for (let k = 1; k <= cars.length; k++) {
      const i = (((this.eye + step * k) % cars.length) + cars.length) % cars.length;
      if (cars[i].alive) return void (this.eye = i);
    }
  }

  /** To the one that did it, or else to the nearest. */
  private moveOn({ cars }: World): void {
    const by = this.by[this.eye] ?? -1;
    const { x, z } = cars[this.eye];
    const far = (i: number) => Math.hypot(cars[i].x - x, cars[i].z - z);
    if (cars[by]?.alive) this.eye = by;
    else this.eye = cars.filter((c) => c.alive).map((c) => c.id).sort((a, b) => far(a) - far(b))[0] ?? this.eye;
  }
}
