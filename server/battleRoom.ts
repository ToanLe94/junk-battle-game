import { randomInt } from 'node:crypto';
import { CloseCode, Room, ServerError, type Client } from '@colyseus/core';
import VERSION from 'virtual:version';
import { buildArena } from '../src/game/arena';
import { DT, clamp } from '../src/game/math';
import { buildTuning } from '../src/game/tuning';
import { Host } from '../src/net/host';
import {
  ARENAS, CAR, CODE_LENGTH, CODE_LETTERS, ELSEWHERE, INPUT, NAMES, NONSENSE, OUTDATED, SEATS, SNAPSHOT, isArena, lineUp, tidyName, type Joining, type Opening,
} from '../src/net/lobby';
import { buildNet } from '../src/net/rules';

const net = buildNet();
const tuning = buildTuning();
/** Bots in a match that anybody can join. */
const COMPANY = 5;
/** A page sends one message a tick, and all at once what got stuck on the way. */
const MOST_MESSAGES = 300;
/** Milliseconds between two looks at the clock. Windows makes 16 of these, but 31 of the 17 that one tick takes. */
const LOOK = 8;
/** Ticks the match makes up for after the computer was busy with something else. */
const BACKLOG = 15;

/** The codes of all rooms there are, and the arena each of them is in. */
const rooms = new Map<string, string>();

function newCode(): string {
  const code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
  return rooms.has(code) ? newCode() : code;
}

const modelOf = (car: unknown): number => Math.max(0, tuning.cars.findIndex((c) => c.id === car));

/** `seat` is the car they drive. */
type Player = Client<{ userData: { seat: number } }>;

/** One match and the people in it. The match itself is a `Host`; this connects it to the network. */
export class BattleRoom extends Room {
  maxClients = SEATS;
  maxMessagesPerSecond = MOST_MESSAGES;
  private host!: Host;
  /** Who drives each car. Somebody whose connection broke is still in here, for as long as their car waits. */
  private readonly people = new Map<number, string>();
  private looked = performance.now();
  /** Ticks that are due. */
  private owed = 0;

  /** Both ends work out the same match, so they have to be the same version of the game. */
  static async onAuth(_token: string, options?: Partial<Joining>): Promise<unknown> {
    if (options?.version !== VERSION) throw new ServerError(OUTDATED, 'This page is not the same version as the server');
    // Somebody who types a code may have another arena on their screen than the one their friends are in.
    const arena = rooms.get(options.code ?? '');
    if (arena && arena !== options.arena) throw new ServerError(ELSEWHERE, arena);
    return true;
  }

  onCreate({ arena, hidden = false, bots = COMPANY }: Partial<Opening>): void {
    const place = isArena(arena) ? arena : ARENAS[0];
    this.roomId = newCode();
    rooms.set(this.roomId, place);
    if (hidden) void this.setPrivate();
    const cars = 1 + clamp(Math.round(Number(bots)) || 0, 0, SEATS - 1);
    this.host = new Host(buildArena(place), tuning, net, randomInt(2 ** 31), lineUp(0, SEATS, tuning), cars, 'fight', true, true);

    this.onMessageBytes(INPUT, (client: Player, bytes: Uint8Array) => {
      try {
        this.host.receive(client.userData!.seat, bytes);
      } catch (e) {
        if (!(e instanceof RangeError)) throw e;
        client.leave(NONSENSE);
      }
    });
    this.onMessage(CAR, (client: Player, car: unknown) => this.host.choose(client.userData!.seat, modelOf(car)));
    this.setTimestep(() => this.look(), LOOK);
    this.patchRate = null; // the snapshots say everything. Set before the line above, it would leave a second timer running.
  }

  onJoin(client: Player, options?: Partial<Joining>): void {
    const seat = this.host.join(modelOf(options?.car));
    client.userData = { seat };
    this.people.set(seat, tidyName(options?.name) || `Người chơi ${seat + 1}`);
    this.sayNames();
  }

  /** The connection broke: the car stands still and waits for a while. */
  onDrop(client: Player): void {
    this.allowReconnection(client, net.seatHold).catch(() => undefined); // they never came back: `onLeave` is next
  }

  onReconnect(client: Player): void {
    this.host.retell(client.userData!.seat);
    this.sayNames();
  }

  onLeave(client: Player): void {
    const { seat } = client.userData!;
    this.host.leave(seat);
    this.people.delete(seat);
    this.sayNames();
  }

  onDispose(): void {
    rooms.delete(this.roomId);
  }

  /** A mistake in the rules ends this match. Without this it would end the whole server, with all the others. */
  onUncaughtException(error: Error, where: string): void {
    console.error(`Room ${this.roomId}, ${where}:`, error.cause ?? error);
    if (where !== 'setTimestep') return;
    this.setTimestep(); // no more ticks
    void this.disconnect(CloseCode.WITH_ERROR);
  }

  /** Not `setFixedTimestep`: that one goes by the time of day, and gives up what it cannot do in 5 ticks. */
  private look(): void {
    const now = performance.now();
    this.owed = Math.min(BACKLOG, this.owed + (now - this.looked) / 1000 / DT);
    this.looked = now;
    for (; this.owed >= 1; this.owed--) this.step();
  }

  private step(): void {
    this.host.step();
    if (!this.host.due) return;
    for (const client of this.clients as unknown as Player[]) client.sendBytes(SNAPSHOT, this.host.snapshot(client.userData!.seat));
  }

  private sayNames(): void {
    this.broadcast(NAMES, this.host.world.cars.map(({ id }) => this.people.get(id) ?? (this.host.driver(id) === 'nobody' ? '' : `BOT ${id}`)));
  }
}
