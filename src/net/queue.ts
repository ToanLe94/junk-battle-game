import { neutralInput, type CarInput } from '../game/car';
import { SLOTS } from '../game/tuning';

/** Buttons that do something at the moment they go down. */
const PRESSES = [...SLOTS, 'unstick'] as const;
/** Nobody is this many ticks ahead. */
const FUTURE = 120;

/** On the server: what one driver has sent, each input waiting for the tick it is for. */
export class InputQueue {
  private readonly waiting = new Map<number, CarInput>();
  /** The newest one, whether its turn has come or not, the tick it is for, and the tick that was about to begin when it came in. */
  latest: CarInput | null = null;
  newest = 0;
  heardAt = 0;
  /** The one that is repeated while nothing new arrives, its tick, and how often that has been done. */
  private last: CarInput | null = null;
  private lastFor = -1;
  private repeats = 0;
  /** Buttons that went down in inputs that came too late. They count on the next tick, or a tap would be lost. */
  private readonly owed = new Set<(typeof PRESSES)[number]>();

  /** An input for tick `tick` has come in, while the server is about to do tick `now`. */
  put(tick: number, input: CarInput, now: number): void {
    if (tick <= this.newest || tick > now + FUTURE) return;
    if (tick < now) {
      for (const button of PRESSES) if (input[button] && !this.latest?.[button]) this.owed.add(button);
      if (tick > this.lastFor) [this.last, this.lastFor, this.repeats] = [input, tick, 0];
    } else this.waiting.set(tick, input);
    this.latest = input;
    this.newest = tick;
    this.heardAt = now;
  }

  /** What the car does on tick `now`. For `hold` ticks without news it goes on with what it was doing, then it lets go. */
  take(now: number, hold: number): CarInput | undefined {
    const input = this.waiting.get(now);
    this.waiting.delete(now);
    if (input) [this.last, this.lastFor, this.repeats] = [input, now, 0];
    else if (++this.repeats > hold) this.last = this.latest = null;
    const used = input ?? (this.last && { ...this.last, unstick: false });
    if (this.owed.size === 0) return used ?? undefined;
    const late = { ...(used ?? neutralInput()) };
    for (const button of this.owed) late[button] = true;
    this.owed.clear();
    return late;
  }
}
