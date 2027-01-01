import { createBot, driveBot, type BotState } from '../../src/game/bots';
import type { Arena } from '../../src/game/arena';
import { neutralInput, type CarInput, type CarState } from '../../src/game/car';
import type { SimEvent } from '../../src/game/events';
import { DT, wrapAngle } from '../../src/game/math';
import { runningIn } from '../../src/game/kit';
import type { Pool } from '../../src/game/pools';
import { MOVE } from '../../src/game/tuning';
import type { World } from '../../src/game/world';
import { Guest } from '../../src/net/guest';
import { Host } from '../../src/net/host';
import { lineUp } from '../../src/net/lobby';
import { buildNet, type NetRules } from '../../src/net/rules';
import { moon, random, tuning } from './helpers';

// A whole match over a bad connection, in one process and faster than real time: one server, several players, and cables
// between them that take their time and lose packets.

export interface Line {
  /** Seconds there and back. */
  ping: number;
  /** Seconds a packet may take longer than others, each way. */
  jitter: number;
  /** The share of the packets that get lost, each way. */
  loss: number;
  /** The sender takes a packet for lost as soon as a later one has arrived, as today's TCP does, and not after three of them. */
  quick?: boolean;
}

export const PERFECT: Line = { ping: 0, jitter: 0, loss: 0 };
/** What milestone 3 is measured with. */
export const BAD: Line = { ping: 0.15, jitter: 0.01, loss: 0.02 };

/** Bytes each message costs on top of its own: IP, TCP and WebSocket. */
const HEADERS = 46;

/**
 * One direction of a TCP connection. Nothing gets lost for good and nothing overtakes anything else: a lost packet is sent
 * again, and everything behind it has to wait. The sender finds out from the answers to the next three packets, or after a while.
 */
export class Cable {
  private free = 0;
  private readonly queue: { at: number; bytes: Uint8Array }[] = [];
  private lastSent = 0;
  bytes = 0;

  constructor(private readonly line: Line, private readonly random: () => number) {}

  send(bytes: Uint8Array, now: number): void {
    const { ping, jitter, loss, quick } = this.line;
    const gap = now - this.lastSent;
    this.lastSent = now;
    let at = now + ping / 2 + this.random() * jitter;
    while (this.random() < loss) at += ping + (quick ? Math.max(gap, ping / 8) : Math.min(3 * gap, 0.2));
    this.free = Math.max(this.free, at);
    this.queue.push({ at: this.free, bytes });
    this.bytes += bytes.length + HEADERS;
  }

  arrived(now: number): Uint8Array[] {
    const n = this.queue.findIndex((m) => m.at > now);
    return this.queue.splice(0, n < 0 ? this.queue.length : n).map((m) => m.bytes);
  }
}

/** Drives like a person with a keyboard: full gas or none, and turns the wheel in bursts. It sees only its own screen. */
export class Player {
  private readonly bot: BotState = createBot();
  private readonly luck = { rngState: 0 };
  private keys = neutralInput();
  private wait = 0;

  constructor(seed: number, private readonly random: () => number) {
    this.luck.rngState = seed;
  }

  drive(world: World, me: number, arena: Arena): CarInput {
    const c = world.cars[me];
    if (!c.alive) return neutralInput(c.aimYaw, c.aimPitch);
    // `driveBot` rolls the dice of the world it is given: these are the player's own.
    const seen: World = { ...world, botMode: 'fight', rngState: this.luck.rngState };
    const wish = driveBot(this.bot, c, seen, arena, tuning);
    this.luck.rngState = seen.rngState;
    if (this.wait-- <= 0) {
      // Fingers change what they do a few times a second, not sixty times.
      this.wait = 3 + Math.floor(this.random() * 9);
      this.keys = { ...wish, throttle: Math.sign(Math.round(wish.throttle)), steer: Math.abs(wish.steer) > 0.25 ? Math.sign(wish.steer) : 0 };
    }
    const { throttle, steer, drift } = this.keys;
    return { ...wish, throttle, steer, drift };
  }
}

export interface Client {
  guest: Guest;
  seat: number;
  up: Cable;
  down: Cable;
  player: Player;
  owed: number;
  last: number;
  /** What this player has seen and heard, by tick. */
  shown: { tick: number; e: SimEvent }[];
  /** Where every car was drawn on this screen. */
  drawn: Map<number, { x: number; y: number; z: number; yaw: number; off: number; ahead: number }[]>;
  /** What lay on the ground on this screen, by tick. */
  pools: Map<number, Pool[]>;
}

export interface MatchOptions {
  line?: Line;
  /** The way to the server and the way back, when they are not the same. */
  up?: Line;
  down?: Line;
  people?: number;
  /** Cars in all: bots fill the rest. */
  cars?: number;
  models?: number[];
  seed?: number;
  arena?: Arena;
  net?: Partial<NetRules>;
  /** Instead of the players: what everybody does. */
  drive?: (seat: number, world: World) => CarInput;
  drops?: boolean;
  rounds?: boolean;
}

export class NetMatch {
  readonly host: Host;
  readonly clients: Client[];
  readonly arena: Arena;
  readonly net: NetRules;
  now = 0;
  private moment = 0;
  /** The cars and the pools on the server, by tick, and what happened there. */
  readonly truth = new Map<number, CarState[]>();
  readonly pools = new Map<number, Pool[]>();
  /** The last tick on which each car began to leap, for every tick. */
  private readonly leaps = new Map<number, number[]>();
  readonly events: { tick: number; e: SimEvent }[] = [];

  constructor({ line = BAD, up: upLine = line, down: downLine = line, people = 4, cars = people, models, seed = 1, arena = moon, net = {}, drive, drops = true, rounds = false }: MatchOptions = {}) {
    this.arena = arena;
    this.net = { ...buildNet(), ...net };
    this.drive = drive;
    const all = models ?? lineUp(0, cars, tuning);
    this.host = new Host(arena, tuning, this.net, seed, all, cars, 'fight', drops, rounds);
    this.clients = Array.from({ length: people }, (_, i) => {
      const luck = random(seed * 1000 + i);
      const up = new Cable(upLine, luck);
      const down = new Cable(downLine, luck);
      return {
        guest: new Guest(arena, tuning, this.net, (bytes) => up.send(bytes, this.now)), seat: this.host.join(all[i]), up, down,
        player: new Player(seed * 77 + i, luck), owed: luck(), last: 0, shown: [], drawn: new Map(), pools: new Map(),
      };
    });
  }

  private readonly drive?: MatchOptions['drive'];

  /** From now on car `i` has an item of each of these kinds, for good. */
  rage(i: number, ...kinds: number[]): this {
    for (const kind of kinds) Object.assign(this.host.world.cars[i].slots[tuning.items[kind].slot], { boost: 1e6, kind, wait: 0 });
    return this;
  }

  /** The clocks of the computers tick at the same pace, but not at the same moments. Four steps to a tick. */
  run(seconds: number): this {
    const STEPS = 4;
    for (const end = this.moment + Math.round((seconds / DT) * STEPS); this.moment < end; this.moment++) {
      const k = this.moment;
      this.now = (k * DT) / STEPS;
      if (k % STEPS === 0) this.serve();
      this.clients.forEach((client, i) => {
        if (k % STEPS === (i + 1) % STEPS) this.frame(client);
      });
    }
    return this;
  }

  private serve(): void {
    const { host } = this;
    for (const { up, seat } of this.clients) for (const bytes of up.arrived(this.now)) host.receive(seat, bytes);
    const tick = host.world.tick;
    this.truth.set(tick, host.world.cars.map((c) => ({ ...c })));
    this.pools.set(tick, host.world.pools.map((p) => ({ ...p })));
    const seat = this.clients[0]?.seat ?? -1;
    host.step();
    this.leaps.set(tick, host.world.cars.map((c, i) => (c.slots[MOVE].active === 1 && runningIn(c, MOVE, tuning)?.template === 'leap' ? tick : this.leaps.get(tick - 1)?.[i] ?? -Infinity)));
    const events = (host as unknown as { seats: ({ events: SimEvent[] } | null)[] }).seats[seat]?.events ?? [];
    this.collect(events, tick);
    if (!host.due) return;
    for (const { down, seat: s } of this.clients) down.send(host.snapshot(s), this.now);
    this.counted = 0;
  }

  private counted = 0;
  private collect(events: SimEvent[], tick: number): void {
    for (const e of events.slice(this.counted)) this.events.push({ tick, e });
    this.counted = events.length;
  }

  private frame(c: Client): void {
    const { guest } = c;
    for (const bytes of c.down.arrived(this.now)) guest.receive(bytes);
    const dt = this.now - c.last;
    c.last = this.now;
    if (!guest.ready) return;
    guest.settle(dt);
    c.owed += (dt / DT) * guest.pace(this.now, Math.min(1, c.owed));
    for (; c.owed >= 1; c.owed--) {
      const input = !guest.world ? neutralInput() : this.drive?.(c.seat, guest.world) ?? c.player.drive(guest.world, c.seat, this.arena);
      const events = guest.tick(input, this.now);
      const { tick } = guest.world;
      for (const e of events) c.shown.push({ tick, e });
      c.pools.set(tick, guest.world.pools.map((p) => ({ ...p })));
      c.drawn.set(tick, guest.world.cars.map((car, i) => {
        const o = guest.offsets[i];
        return { x: car.x + o.x, y: car.y + o.y, z: car.z + o.z, yaw: car.yaw + o.yaw, off: Math.hypot(o.x, o.y, o.z), ahead: guest.ahead };
      }));
    }
  }

  /**
   * How far from the truth the cars were drawn, in metres: those of the others, or the player's own. Only while they are
   * driving. Somebody else may leap away from a standstill before anybody can know of it, so the next half second does not count.
   */
  errors(own: boolean, from = 3, slowest = 6): number[] {
    const found: number[] = [];
    for (const { seat, drawn } of this.clients) {
      for (const [tick, poses] of drawn) {
        const cars = this.truth.get(tick);
        if (!cars || tick < from / DT) continue;
        poses.forEach((p, i) => {
          const c = cars[i];
          if ((i === seat) !== own || !c.alive || Math.hypot(c.vx, c.vz) < slowest) return;
          const before = this.truth.get(tick - 15)?.[i];
          if (!before?.alive || before.teleports !== c.teleports) return; // it was somewhere else a moment ago
          if (!own && tick - this.leaps.get(tick)![i] < 0.5 / DT) return;
          found.push(Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z));
        });
      }
    }
    return found.sort((a, b) => a - b);
  }
}

export const share = (sorted: number[], part: number): number => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * part))] ?? NaN;
export const turned = (a: number, b: number): number => Math.abs(wrapAngle(a - b));
