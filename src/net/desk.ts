import type { SimEvent } from '../game/events';

/** The same thing told twice within this many ticks is one thing: the server may have done it a little later than the client thought. */
const SAME = 15;
/** Shots, traps and items have a number, and shields take long to come back. There it can hardly be another one, however late the server was. Nor can a button its driver still holds down. */
const SURELY_SAME = 30;
/** A guess may turn out to be wrong by this many ticks: when a leap ends depends on the ground there. */
const OFF_BY = 8;

/**
 * What an event is called, whoever tells it, and how many ticks apart two events of that name are still one and the same.
 * null: only the server knows about this, so it is always news.
 */
function nameOf(e: SimEvent): [name: string, same: number] | null {
  switch (e.type) {
    case 'shot': return [`shot ${e.shot}`, SURELY_SAME];
    case 'spark':
    case 'spent':
    case 'hit':
    case 'stopped':
    case 'smash': return [`end ${e.shot}`, SURELY_SAME];
    case 'mirrored': return [`mirror ${e.shot} ${e.car}`, SURELY_SAME];
    case 'glanced': return [`glance ${e.shot} ${e.car}`, SURELY_SAME];
    case 'mineThrown': return [`throw ${e.mine}`, SURELY_SAME];
    case 'mineSet': return [`set ${e.mine}`, SURELY_SAME];
    case 'mineBurst': return [`end ${e.mine}`, SURELY_SAME];
    case 'sown': return [`sown ${e.shot}`, SURELY_SAME];
    case 'laid': return [`laid ${e.pool}`, SURELY_SAME];
    case 'caught': return [`caught ${e.pool} ${e.car}`, SURELY_SAME]; // nothing takes hold of the same car again for longer than this
    case 'boom': return [`boom ${e.kind} ${e.item}`, SURELY_SAME];
    case 'bounced': return [`bounce ${e.shot} ${e.left}`, SURELY_SAME];
    case 'beam': return [`beam ${e.shot}`, SURELY_SAME];
    case 'called': return [`called ${e.item}`, SURELY_SAME];
    case 'snared': return [`snared ${e.item} ${e.car}`, SURELY_SAME];
    case 'struck': return [`struck ${e.kind} ${e.by} ${e.car}`, SURELY_SAME]; // that a car finds two of a kind takes longer
    case 'skill': return [`skill ${e.car} ${e.slot} ${e.on}`, 0]; // these are counted, see `another`
    // What lay on the ground goes off once, and two of them may well go off in the same moment: the whirls of a car that throws as
    // fast as it can. The skill of a car itself cannot go off again that soon.
    case 'blast': return [e.pool ? `blast ${e.pool}` : `blast ${e.car} ${e.slot}`, SURELY_SAME];
    case 'slam': return [`slam ${e.by} ${e.car}`, SURELY_SAME];
    case 'tossed': return [`tossed ${e.by} ${e.car}`, SAME]; // a car that cannot get away is thrown again as soon as it is down
    case 'held': return [`held ${e.by} ${e.car}`, SURELY_SAME];
    case 'bump': return [`bump ${e.a} ${e.b}`, SAME];
    case 'unstick': return [`unstick ${e.car}`, SAME];
    case 'shattered': return [`shattered ${e.crystal}`, SURELY_SAME]; // it takes much longer to grow back
    case 'landed': return [`landed ${e.x} ${e.z}`, SAME];
    default: return null;
  }
}

/**
 * A client works out many things before it hears of them from the server, and works them out again with every snapshot. Each
 * is to be seen and heard once: when it is told for the first time.
 */
export class Desk {
  /** What has been told, and the tick it happened on. */
  private readonly told = new Map<string, number>();
  /**
   * Skills have no number, and the second of two leaps may follow a few ticks behind the first, so they are counted. By name:
   * the ticks of those the client has told and the server has not, and how many the client has come to since it last started again.
   */
  private readonly guessed = new Map<string, number[]>();
  private readonly met = new Map<string, number>();
  private from = 0;

  /** `me`: the car whose driver this client is. */
  constructor(private readonly me = -1) {}

  /** The client starts again from this tick, and so it comes to the same things once more. */
  again(tick: number): void {
    this.from = tick;
    this.met.clear();
  }

  /**
   * Which of these events of one tick are news? `may` is there when the client guesses: is this for it to say, or does it have
   * to wait for the server? `newest`: it has never been at this tick before.
   */
  news(events: SimEvent[], tick: number, may?: (e: SimEvent) => boolean, newest = false): SimEvent[] {
    let [cause, same, known] = ['', SAME, true];
    return events.filter((e) => {
      if (e.type === 'blocked') return known && this.first(`${cause} blocked ${e.car}`, tick, same); // it follows right behind whatever was stopped
      const name = nameOf(e);
      const says = !may || may(e);
      if (!name) return says;
      [cause, same] = name;
      known = says;
      return known && (e.type === 'skill' ? this.another(cause, tick, !may, e.car === this.me, newest && e.on) : this.first(cause, tick, same));
    });
  }

  /**
   * Is this one more than there have been? The server says each of them once, and by that confirms the oldest guess. As long as
   * it has not heard that a button of `own` is down, the client comes to the same start at a later tick each time. But what its
   * driver does right now is always something new.
   */
  private another(name: string, tick: number, sure: boolean, own: boolean, started: boolean): boolean {
    const guessed = this.guessed.get(name) ?? [];
    if (sure) return guessed.shift() === undefined;
    const nth = this.met.get(name) ?? 0;
    this.met.set(name, nth + 1);
    const from = this.from - (own ? SURELY_SAME : OFF_BY);
    if (!(own && started) && nth < guessed.filter((t) => t >= from).length) return false;
    this.guessed.set(name, [...guessed, tick]);
    return true;
  }

  private first(name: string, tick: number, same: number): boolean {
    const last = this.told.get(name);
    if (last !== undefined && Math.abs(tick - last) <= same) return false;
    this.told.set(name, tick);
    return true;
  }

  /** The server has come to this tick. What it has not confirmed by now never happened, and may still happen later. */
  forget(tick: number): void {
    for (const [name, last] of this.told) if (last < tick - SURELY_SAME) this.told.delete(name);
    for (const [name, ticks] of this.guessed) this.guessed.set(name, ticks.filter((t) => t >= tick - SURELY_SAME));
  }
}
