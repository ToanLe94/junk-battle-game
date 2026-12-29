import { DT, clamp } from '../game/math';

/** Two seconds of snapshots. */
const MEMORY = 40;

const middleOf = (list: number[]): number => [...list].sort((a, b) => a - b)[list.length >> 1];

/**
 * How far a client has to be ahead of the server. Every input is for one tick, and the server has to have it by then. So the
 * client works on a tick that is still to come, and this finds out which: it is measured on the inputs themselves, so the
 * way there may be slower than the way back.
 */
export class Lead {
  private readonly heardOf: number[] = [];

  /** An input that was sent at `sent`, in seconds, was there when tick `tick` began. */
  heard(tick: number, sent: number): void {
    this.heardOf.push(tick - sent / DT);
    if (this.heardOf.length > MEMORY) this.heardOf.shift();
  }

  /** The tick for an input that is sent at `now`, so that it arrives just in time, or a little earlier the less regular the connection is. null: nothing is known yet. */
  wanted(now: number): number | null {
    if (this.heardOf.length === 0) return null;
    const middle = middleOf(this.heardOf);
    const spread = middleOf(this.heardOf.map((d) => Math.abs(d - middle)));
    return now / DT + middle + clamp(2 * spread, 0.5, 4);
  }
}
