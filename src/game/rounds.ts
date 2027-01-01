import type { Arena } from './arena';
import { createBot } from './bots';
import { repair, type CarState } from './car';
import { wholeCrystals } from './crystals';
import type { SimEvent } from './events';
import { armAtRandom } from './gear';
import { nextRandom } from './rng';
import { takePlaces } from './start';
import type { Tuning } from './tuning';
import type { World } from './world';

// A match goes over several rounds. In each of them whoever is out stays out, a dome closes in, and the last car wins the round.
// `referee` decides things, so a match on a server has one only there: clients hear of it.

export interface Score {
  /** Of the whole match, and how many of them are from this round. */
  points: number;
  gained: number;
  /** Rounds won. */
  wins: number;
  /** Which one they came in at in this round. 0: still in it. -1: not part of it. */
  place: number;
}

export interface MatchState {
  /** 0 while there is nobody to play against: then everybody drives around and comes back when they are out. */
  round: number;
  /** The tick on which the cars may go. */
  start: number;
  /** The tick on which this round was decided, or 0. */
  end: number;
  /** One per car. */
  scores: Score[];
  /** Do things fall from the sky? */
  drops: boolean;
}

/** With so many cars or more, the last so many of the table begin the next round with a weapon. */
const HELP = { cars: 5, last: 2 };
/** Ticks until a car without a driver comes back: never. */
export const NEVER = 1e9;

export const nothing = (): Score => ({ points: 0, gained: 0, wins: 0, place: -1 });
export const createMatch = (cars: number, drops: boolean): MatchState => ({ round: 0, start: 0, end: 0, scores: Array.from({ length: cars }, nothing), drops });

/** `warmUp`: nobody to play against. `ready`: the cars wait for the start. `rest`: the round is decided. `finale`: the match is. */
export type Phase = 'warmUp' | 'ready' | 'fight' | 'rest' | 'finale';

export function phaseOf({ match, tick }: World, tuning: Tuning): Phase | null {
  if (!match) return null;
  if (match.round === 0) return 'warmUp';
  if (match.end > 0) return isLast(match, tuning) ? 'finale' : 'rest';
  return tick < match.start ? 'ready' : 'fight';
}

/** Does nothing come after this round? */
const isLast = ({ round, scores }: MatchState, { match }: Tuning): boolean => round >= match.rounds || scores.some((s) => s.wins >= match.wins);

/** Before the start cars can aim, and nothing else. */
export const isLocked = ({ match, tick }: World): boolean => !!match && match.round > 0 && tick < match.start;
/** Does whoever is out come back? Until the start somebody new still gets a car. */
export const comeBack = (world: World): boolean => !world.match || world.match.round === 0 || isLocked(world);

/** The cars of a match, best first: who has won enough rounds, then points, rounds won and knockouts. Those that have never played are not in it. */
export function ranking(match: MatchState, cars: CarState[], tuning: Tuning): number[] {
  const champion = (i: number) => (match.scores[i].wins >= tuning.match.wins ? 1 : 0);
  return match.scores.flatMap((s, i) => (s.place >= 0 || s.points > 0 ? [i] : [])).sort((a, b) => {
    const [p, q] = [match.scores[a], match.scores[b]];
    return champion(b) - champion(a) || q.points - p.points || q.wins - p.wins || cars[b].knockouts - cars[a].knockouts || a - b;
  });
}

// --- who has won ---

/**
 * Call it after every tick, with what has happened in that. `plays`: is there anybody who drives this car? `modelOf`: which car they
 * want in the next round.
 */
export function referee(world: World, events: SimEvent[], plays: (i: number) => boolean, modelOf: (i: number) => number, arena: Arena, tuning: Tuning): void {
  const { match, cars, tick } = world;
  if (!match) return;
  const { rest, finale, perOut, perKnockout } = tuning.match;
  if (match.round === 0 || match.end > 0) {
    const last = match.end > 0 && isLast(match, tuning);
    if (match.end > 0 && tick < match.end + (last ? finale : rest)) return;
    const players = cars.filter((c) => plays(c.id));
    if (players.length < 2) {
      if (match.round > 0) relax(world, players);
      return;
    }
    if (match.round === 0 || last) {
      Object.assign(match, createMatch(cars.length, match.drops));
      for (const c of cars) c.knockouts = c.deaths = 0;
    }
    return startRound(world, players, modelOf, arena, tuning, events);
  }

  const out = events.flatMap((e) => (e.type === 'knockout' ? [e] : []));
  const living = cars.filter((c) => c.alive);
  const give = (i: number, points: number) => {
    match.scores[i].points += points;
    match.scores[i].gained += points;
  };
  for (const e of events) if (e.type === 'revived' && e.by >= 0 && e.by !== e.car) give(e.by, perKnockout); // as good as a knockout
  for (const { car, by } of out) {
    match.scores[car].place = living.length + 1;
    for (const c of living) give(c.id, perOut);
    if (by >= 0 && by !== car) give(by, perKnockout);
  }
  if (living.length < 2) endRound(world, living.length > 0 ? living.map((c) => c.id) : out.map((e) => e.car), tuning, give);
}

/** `last` is the car that is left. Or several, or none, if they have all left together: then nobody has won, and they share the points. */
function endRound(world: World, last: number[], tuning: Tuning, give: (i: number, points: number) => void): void {
  const match = world.match!;
  match.end = world.tick;
  for (const i of last) {
    match.scores[i].place = 1;
    give(i, Math.floor(tuning.match.perWin / last.length));
    world.cars[i].hitTime = 0; // what happens to them from here on is nobody's doing
  }
  if (last.length === 1) match.scores[last[0]].wins++;
  world.dropTime = world.hazardTime = world.powerTime = world.supplyTime = world.goldTime = 0;
}

/** Nobody is left to play against. */
function relax(world: World, players: CarState[]): void {
  Object.assign(world.match!, createMatch(world.cars.length, world.match!.drops));
  for (const c of world.cars) if (!c.alive) c.respawnTime = players.includes(c) ? 1 : NEVER;
}

function startRound(world: World, players: CarState[], modelOf: (i: number) => number, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const match = world.match!;
  const { countdown } = tuning.match;
  match.round++;
  match.start = world.tick + countdown;
  match.end = 0;
  match.scores.forEach((s, i) => Object.assign(s, { gained: 0, place: players.includes(world.cars[i]) ? 0 : -1 }));
  Object.assign(world, { projectiles: [], mines: [], pools: [], pairs: [], crystals: wholeCrystals(arena), items: [], bag: [], hazardBag: [], powerBag: [], supplyBag: [], goldBag: [] });
  // Nothing falls before the start.
  const { drops, hazardRules, powerRules, supplyRules, goldRules } = tuning;
  const [dropTime, hazardTime, powerTime, supplyTime, goldTime] =
    [drops, hazardRules, powerRules, supplyRules, goldRules].map(({ first }) => (match.drops ? first + countdown : 0));
  Object.assign(world, { dropTime, hazardTime, powerTime, supplyTime, goldTime });

  // Whoever is last gets something to begin with.
  const last = match.drops && match.round > 1 && players.length >= HELP.cars ? ranking(match, world.cars, tuning).filter((i) => match.scores[i].place === 0).slice(-HELP.last) : [];
  for (const c of world.cars) [c.alive, c.respawnTime] = [false, NEVER];
  // Nobody starts from the same place, next to the same neighbours, every time.
  const order = [...players];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(world) * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (const c of order) {
    c.model = modelOf(c.id);
    repair(c, tuning);
    c.unstickWait = 0;
    if (last.includes(c.id)) armAtRandom(c, world, tuning);
    c.alive = true;
    const bot = world.bots[c.id];
    if (bot) Object.assign(bot, createBot());
  }
  takePlaces(order, arena, tuning);
  for (const c of order) events.push({ type: 'respawn', car: c.id });
}
