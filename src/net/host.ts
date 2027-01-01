import type { Arena } from '../game/arena';
import { createBot, type BotMode } from '../game/bots';
import { neutralInput, setModel, type CarInput, type CarState } from '../game/car';
import type { SimEvent } from '../game/events';
import { NEVER, createMatch, nothing, phaseOf, referee } from '../game/rounds';
import { wholeCrystals } from '../game/crystals';
import type { Tuning } from '../game/tuning';
import { advance, chooseInputs, createWorld, type World } from '../game/world';
import { inputMail, snapshot, travels, type Snapshot } from './messages';
import { InputQueue } from './queue';
import type { NetRules } from './rules';
import { Pipe, read } from './wire';

/** One person in a match, and what their computer has been told so far. */
interface Seat {
  /** The car they want from the next time they start. */
  model: number;
  readonly queue: InputQueue;
  last: Snapshot | null;
  /** The shots, mines and pools they know about, and how those were flying. */
  readonly things: Map<number, string>;
  readonly items: Set<number>;
  /** What has happened since the last snapshot. */
  events: SimEvent[];
}

/** The match on the server. It decides everything; people send what they do, and get to know how things stand. */
export class Host {
  readonly world: World;
  private readonly seats: (Seat | null)[];
  /** What every car did on the last tick. */
  private used: CarInput[] = [];

  /**
   * `models` holds one car model for every place in the match. Bots drive the first `fill` cars until people come, and
   * the others stay away: with people in it, the match has at least `fill` cars. With `rounds` whoever is out stays out until the next one.
   */
  constructor(
    private readonly arena: Arena, private readonly tuning: Tuning, private readonly net: NetRules,
    seed: number, private readonly models: number[], private readonly fill: number, mode: BotMode = 'fight', drops = true, rounds = false,
  ) {
    this.world = createWorld(arena, tuning, seed, models, 0, mode, drops, rounds);
    this.seats = models.map(() => null);
    this.world.cars.forEach((c, i) => {
      if (i >= fill) this.empty(c);
    });
  }

  /** Is a round going on, or just over, so that nobody can come into it any more? */
  private get closed(): boolean {
    const phase = phaseOf(this.world, this.tuning);
    return phase === 'fight' || phase === 'rest' || phase === 'finale';
  }

  /** The points of a car belong to whoever has driven it. */
  private forget(i: number): void {
    const { match } = this.world;
    if (match) match.scores[i] = { ...nothing(), place: match.round > 0 && !this.closed && this.driver(i) !== 'nobody' ? 0 : -1 };
  }

  /** Nobody drives this car. */
  private empty(c: CarState): void {
    this.world.bots[c.id] = null;
    this.forget(c.id);
    Object.assign(c, { alive: false, respawnTime: NEVER, effects: [] });
  }

  /** Somebody else is going to drive this car: it starts over on the next tick, or in the next round. */
  private renew(c: CarState, model: number): void {
    const { world } = this;
    this.forget(c.id);
    Object.assign(c, { model, alive: false, respawnTime: 1, effects: [], knockouts: 0, deaths: 0, hitBy: -1, hitTime: 0 });
    world.mines = world.mines.filter((m) => m.owner !== c.id);
    world.pools = world.pools.filter((p) => p.owner !== c.id);
    world.items = world.items.filter((i) => i.by !== c.id);
    for (const o of world.cars) { // what the car has done to others was somebody else
      if (o.hitBy === c.id) o.hitBy = -1;
      for (const e of o.effects) if (e.by === c.id) e.by = -1;
    }
  }

  /** Is anybody in there, or is this a bot, or nothing at all? */
  driver(i: number): 'person' | 'bot' | 'nobody' {
    if (this.seats[i]) return 'person';
    return this.world.bots[i] ? 'bot' : 'nobody';
  }

  /**
   * Takes the place of a bot, or else an empty one. Returns which car it is, or -1 when all have a driver. When a round is going on they
   * have to wait for the next one, so a bot that is out goes first, and the last two can finish their fight.
   */
  join(model: number): number {
    const { world, seats } = this;
    // Nobody has been watching so far.
    if (world.match && !seats.some(Boolean)) world.match = createMatch(seats.length, world.match.drops);
    const { closed } = this;
    const few = closed && world.cars.filter((c) => c.alive).length <= 2;
    const order = seats.map((_, i) => {
      const who = this.driver(i);
      return who === 'person' ? Infinity : who === 'nobody' ? 2 : closed && !world.cars[i].alive ? 0 : few ? 3 : 1;
    });
    const i = order.indexOf(Math.min(...order));
    if (order[i] === Infinity) return -1;
    this.seats[i] = { model, queue: new InputQueue(), last: null, things: new Map(), items: new Set(), events: [] };
    this.world.bots[i] = null;
    this.renew(this.world.cars[i], model);
    return i;
  }

  /** The place goes back to a bot, or stays empty if there are enough cars without it. */
  leave(i: number): void {
    if (!this.seats[i]) return;
    this.seats[i] = null;
    const c = this.world.cars[i];
    const others = this.world.cars.filter((o) => this.driver(o.id) !== 'nobody').length;
    if (c.alive && phaseOf(this.world, this.tuning) === 'fight') {
      // For everybody else that is a car that goes out like any other. A bot goes on with it in the next round.
      if (others < this.fill) this.world.bots[i] = createBot();
      this.forget(i);
      Object.assign(c, { hp: 0, knockouts: 0, deaths: 0 });
    } else if (others < this.fill) {
      this.world.bots[i] = createBot();
      this.renew(c, this.models[i]);
    } else this.empty(c);
  }

  /** Their connection broke and is back: tell them everything again. */
  retell(i: number): void {
    const seat = this.seats[i];
    if (!seat) return;
    Object.assign(seat, { last: null, events: [], queue: new InputQueue() });
    seat.things.clear();
    seat.items.clear();
  }

  /** The car they want to drive from the next time they start. If the cars are still waiting for the start, that is now. */
  choose(i: number, model: number): void {
    const seat = this.seats[i];
    if (!seat || !this.tuning.cars[model]) return;
    seat.model = model;
    const c = this.world.cars[i];
    if (c.alive && c.model !== model && phaseOf(this.world, this.tuning) === 'ready') setModel(c, model, this.tuning);
  }

  /** An input from the driver of car `i`. Throws a RangeError when it makes no sense. */
  receive(i: number, bytes: Uint8Array): void {
    const queue = this.seats[i]?.queue;
    if (!queue) return;
    const { tick, input } = read(bytes, inputMail);
    queue.put(tick, input, this.world.tick);
  }

  step(): void {
    const { world, arena, tuning, seats } = this;
    seats.forEach((seat, i) => {
      if (seat && !world.cars[i].alive && world.cars[i].respawnTime <= 1) world.cars[i].model = seat.model;
    });
    const inputs = seats.map((seat) => seat?.queue.take(world.tick, this.net.inputHold));
    this.used = chooseInputs(world, inputs, arena, tuning);
    const events = advance(world, this.used, arena, tuning);
    referee(world, events, (i) => this.driver(i) !== 'nobody', (i) => seats[i]?.model ?? this.models[i], arena, tuning);
    const news = events.filter(travels);
    for (const seat of seats) seat?.events.push(...news);
  }

  /** Is it time to tell everybody how things stand? */
  get due(): boolean {
    return this.world.tick % this.net.snapshotEvery === 0;
  }

  /** What a person drives with right now, as far as the server knows. It may be ahead of the car by a tick or two, which makes a better guess of where the car is going. */
  private doing(c: CarState): CarInput {
    const seat = this.seats[c.id];
    if (!c.alive) return neutralInput(c.aimYaw, c.aimPitch);
    return (seat ? seat.queue.latest : this.used[c.id]) ?? neutralInput(c.aimYaw, c.aimPitch);
  }

  /** Everything that is news for the driver of car `i`. */
  snapshot(i: number): Uint8Array {
    const { world } = this;
    const { cars, projectiles, mines, pools, items, pairs } = world;
    const seat = this.seats[i]!;
    /** Is this new to them, or does it fly another way than they think? */
    const news = (id: number, how: string): boolean => {
      if (seat.things.get(id) === how) return false;
      seat.things.set(id, how);
      return true;
    };
    /** A mine they have not seen being thrown shows only from close by: here, and on their screen. Whoever is out of the round may look over every shoulder. */
    const watches = !!world.match && !cars[i].alive;
    const seen = (x: number, z: number) => watches || Math.hypot(x - cars[i].x, z - cars[i].z) < this.tuning.rules.mineSight;
    const there = new Set([...projectiles, ...mines, ...pools].map((o) => o.id));
    const lying = new Set(items.map((o) => o.id));
    /** Where a shot ends without meeting a car, the computer of whoever knows the shot finds out by itself. */
    const events = seat.events.filter((e) => !((e.type === 'spark' || e.type === 'spent') && seat.things.has(e.shot)));
    const gone = [...seat.things.keys()].filter((id) => !there.has(id));
    const goneItems = [...seat.items].filter((id) => !lying.has(id));
    for (const id of gone) seat.things.delete(id);
    for (const id of goneItems) seat.items.delete(id);

    const p = new Pipe();
    seat.last = snapshot(p, {
      tick: world.tick, fresh: !seat.last, me: i, newest: seat.queue.newest, since: world.tick - seat.queue.heardAt,
      cars, held: cars.map((c) => this.doing(c)),
      shots: projectiles.filter((o) => news(o.id, `${o.owner} ${o.dx} ${o.dy} ${o.dz}`)),
      mines: mines.filter((o) =>
        (seat.things.has(o.id) || o.flying || o.owner === i || seen(o.x, o.z)) && news(o.id, `${o.owner} ${o.flying} ${o.vx} ${o.vz}`)),
      // These are no secret, however far away. A piece of a trail is told of twice: when it begins, and when it is done. Knives
      // are told of when they have jumped out, and when they are ready again.
      pools: pools.filter((o) => news(o.id, `${o.grow > 0} ${o.rest > 0 ? world.tick + o.rest : 0}`)),
      items: items.filter((o) => !seat.items.has(o.id)),
      crystals: wholeCrystals(this.arena).flatMap(({ hp }, id) => (world.crystals[id].hp < hp ? [{ id, hp: world.crystals[id].hp }] : [])),
      pairs, gone, goneItems, events, match: world.match,
    }, seat.last);
    for (const o of items) seat.items.add(o.id);
    seat.events = [];
    return p.bytes();
  }
}
