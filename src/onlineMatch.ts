import { Client, CloseCode, ErrorCode, type Room } from '@colyseus/sdk';
import VERSION from 'virtual:version';
import type { Arena } from './game/arena';
import { neutralInput, type CarInput, type CarState } from './game/car';
import type { SimEvent } from './game/events';
import type { Tuning } from './game/tuning';
import type { World } from './game/world';
import type { Match } from './match';
import type { Glide } from './net/glide';
import { Guest } from './net/guest';
import { CAR, ELSEWHERE, INPUT, NAMES, OUTDATED, ROOM, SNAPSHOT, type Joining } from './net/lobby';
import { buildNet } from './net/rules';

/** Into any match, into a new one for friends, or into the one with this code. */
export type Way = { to: 'any' } | { to: 'new'; bots: number } | { to: 'code'; code: string };

/** Why there is no match. `elsewhere`: the room is in this arena, and the page has another one. */
export type Refusal = { why: 'outdated' | 'no room' | 'full' | 'no server' } | { why: 'elsewhere'; arena: string };

/** Seconds until the page gives up on getting into a match. */
const PATIENCE = 10;
/** Seconds without a word from the server until the page makes a new connection. A dead one may look alive for minutes. */
const SILENCE = 3;
/** Seconds the page goes on trying to come back, and between two tries. */
const HOPE = 20;
const RETRY = 0.5;
/** Seconds between two measurements of the ping. */
const PING_EVERY = 2;

/** The connection broke. Everything else that ends one is meant to. */
const BROKEN: number[] = [CloseCode.NO_STATUS_RECEIVED, CloseCode.ABNORMAL_CLOSURE, CloseCode.GOING_AWAY, CloseCode.MAY_TRY_RECONNECT];
/** The server has closed the room, or given the car to somebody else. */
const TOO_LATE: unknown[] = [ErrorCode.MATCHMAKE_INVALID_ROOM_ID, ErrorCode.MATCHMAKE_EXPIRED];

const seconds = (): number => performance.now() / 1000;
const codeOf = (e: unknown): unknown => (e as { code?: unknown } | null)?.code;

/** What went wrong in `join`. */
export function refusal(e: unknown): Refusal {
  const code = codeOf(e);
  if (code === OUTDATED) return { why: 'outdated' };
  if (code === ELSEWHERE) return { why: 'elsewhere', arena: (e as Error).message };
  if (code !== ErrorCode.MATCHMAKE_INVALID_ROOM_ID) return { why: 'no server' };
  return { why: (e as Error).message.includes('locked') ? 'full' : 'no room' };
}

/** The result, or an error after this many seconds. What comes later than that goes to `late`. */
function within<T>(time: number, result: Promise<T>, late: (result: T) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    let over = false;
    const timer = setTimeout(() => {
      over = true;
      reject(new Error('The server does not answer'));
    }, time * 1000);
    result.then((value) => (over ? late(value) : resolve(value)), reject).finally(() => clearTimeout(timer));
  });
}

/** A match on a server. This connects the `Guest`, who does the work, to the network. */
export class OnlineMatch implements Match {
  readonly live = true;
  names: string[] = [];
  /** Milliseconds there and back. 0: not known yet. */
  ping = 0;
  /** `waiting`: the connection is gone, but there is hope. `over`: there is none, or the server has closed the match. */
  state: 'fine' | 'waiting' | 'over' = 'fine';
  /** Call it when a car gets another driver. */
  onNames = (): void => undefined;

  private readonly guest: Guest;
  private heard = seconds();
  private pinged = 0;
  /** The car the player has asked for since they came in. */
  private wish = '';

  private constructor(private readonly client: Client, private room: Room, arena: Arena, readonly tuning: Tuning) {
    this.guest = new Guest(arena, tuning, buildNet(), (bytes) => {
      if (this.state === 'fine' && this.room.connection.isOpen) this.room.sendBytes(INPUT, bytes);
    });
    this.listen();
  }

  /** Goes to a match on this server, and comes back with it as soon as there is something to see. `refusal` says why it did not. */
  static join(server: string, way: Way, who: Omit<Joining, 'version' | 'arena'>, arena: Arena, tuning: Tuning): Promise<OnlineMatch> {
    return within(PATIENCE, this.enter(new Client(server), way, { version: VERSION, arena: arena.id, ...who }, arena, tuning), (match) => match.leave());
  }

  private static async enter(client: Client, way: Way, who: Joining, arena: Arena, tuning: Tuning): Promise<OnlineMatch> {
    const room = await (
      way.to === 'code' ? client.joinById(way.code, { ...who, code: way.code })
      : way.to === 'new' ? client.create(ROOM, { ...who, hidden: true, bots: way.bots })
      : client.joinOrCreate(ROOM, who));
    const match = new OnlineMatch(client, room, arena, tuning);
    await new Promise<void>((resolve, reject) => {
      const off = room.onMessage(SNAPSHOT, () => {
        off();
        resolve();
      });
      room.onLeave(() => reject(new Error('The server closed the match')));
    });
    match.tick(neutralInput());
    return match;
  }

  /** What friends have to type to get here. */
  get code(): string { return this.room.roomId; }
  get me(): number { return this.guest.me; }
  get world(): World { return this.guest.world; }
  get before(): CarState[] { return this.guest.before; }
  get offsets(): readonly Glide[] { return this.guest.offsets; }
  /** Nothing has come from the server for so long that everything stands still. */
  get stuck(): boolean { return this.state !== 'fine' || this.guest.lost; }

  // --- the connection ---

  private listen(): void {
    const { room } = this;
    room.reconnection.enabled = false; // `again` also notices a connection that is dead and does not say so
    room.onMessage(SNAPSHOT, (bytes: Uint8Array) => {
      this.heard = seconds();
      this.guest.receive(bytes);
    });
    room.onMessage(NAMES, (names: string[]) => {
      this.names = names;
      this.onNames();
    });
    room.onLeave((code) => {
      if (BROKEN.includes(code)) void this.again();
      else this.state = 'over';
    });
  }

  /** The connection is gone. The server keeps the car for a while: come back with a new connection. */
  private async again(): Promise<void> {
    if (this.state !== 'fine') return;
    this.state = 'waiting';
    const { room } = this;
    room.removeAllListeners();
    room.connection.close();
    for (const end = seconds() + HOPE; this.state === 'waiting' && seconds() < end;) {
      try {
        const next = await within(PATIENCE, this.client.reconnect(room.reconnectionToken), (r) => void r.leave());
        if (this.state !== 'waiting') return void next.leave(); // the player has gone in the meantime
        this.room = next;
        this.listen();
        if (this.wish) next.send(CAR, this.wish);
        this.heard = seconds();
        this.state = 'fine';
      } catch (e) {
        if (TOO_LATE.includes(codeOf(e))) break;
        await new Promise((resolve) => setTimeout(resolve, RETRY * 1000));
      }
    }
    if (this.state === 'waiting') this.state = 'over';
  }

  leave(): void {
    this.state = 'over';
    void this.room.leave();
  }

  // --- the match ---

  pace(alpha: number): number {
    return this.guest.pace(seconds(), alpha);
  }

  tick(input: CarInput): SimEvent[] {
    return this.guest.tick(input, seconds());
  }

  settle(dt: number): void {
    this.guest.settle(dt);
    if (this.state !== 'fine') return;
    const now = seconds();
    if (now - this.heard > SILENCE) void this.again();
    if (now - this.pinged < PING_EVERY) return;
    this.pinged = now;
    this.room.ping((ms) => { this.ping = ms; });
  }

  choose(model: number): void {
    this.wish = this.tuning.cars[model].id;
    if (this.state === 'fine') this.room.send(CAR, this.wish);
  }
}
