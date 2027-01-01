import { groundAt, levelAt, swallows, wades, type Arena } from './arena';
import type { CarState } from './car';
import { give, has, ignite, slow, strongest } from './effects';
import type { SimEvent } from './events';
import { shieldOf } from './kit';
import { DT, toTicks } from './math';
import { OVERLOAD, REVIVE, gearOf, type Tuning } from './tuning';
import { findFreeSpot, placeCar } from './unstick';

/**
 * `blast` is anything that goes off, `cone` what comes out of the front of a car, `stab` a knife from a trap, `grind` a shield that
 * hurts whoever comes close. `fall` is the abyss below an arena, `lava` what runs through one, `bomb` one from the sky, `thunder` the
 * lightning that somebody has picked up, `dome` what waits outside of the one that closes in. `rocket`, `disc`, `laser`, `flame` and
 * `orbit` are the weapons from the sky.
 */
export type Harm = 'shot' | 'mine' | 'blast' | 'ram' | 'thing' | 'burn' | 'cone' | 'stab' | 'grind' | 'fall' | 'bomb' | 'thunder' | 'lava' | 'dome'
  | 'rocket' | 'disc' | 'laser' | 'flame' | 'orbit';

/** Whatever hurts all the time bites once in so many ticks. */
export const BITE = toTicks(0.5);
/** And this is what does. It takes a little many times over, so nobody is told about every single time. */
export const STEADY: ReadonlySet<Harm> = new Set<Harm>(['burn', 'cone', 'grind', 'lava', 'dome', 'flame']);

export interface Point {
  x: number;
  y: number;
  z: number;
}

/** How many times its damage whatever this car does has. */
export const forceOf = (c: CarState | undefined, tuning: Tuning): number => (c && has(c, 'overload') ? gearOf(OVERLOAD, tuning)!.amount : 1);

/**
 * Take health away, or armour as long as there is some. `by` is the car that gets the credit, or -1: then it stays with whoever hurt this car last, who may have pushed
 * it there. The knockout itself waits until the end of the tick. Returns whether any of it got through to the car.
 */
export function hurt(c: CarState, amount: number, by: number, how: Harm, at: Point, tuning: Tuning, events: SimEvent[]): boolean {
  if (!c.alive || c.hp <= 0 || amount <= 0) return false; // whoever takes the last bit gets the knockout
  const { x, y, z } = at;
  if (has(c, 'invulnerable')) {
    events.push({ type: 'blocked', car: c.id, by, x, y, z });
    return false;
  }
  const { cut = 0, absorb } = shieldOf(c, tuning) ?? {};
  amount *= 1 - cut;
  if (absorb) {
    const shield = strongest(c, 'shield')!;
    const taken = Math.min(shield.amount, amount);
    shield.amount -= taken;
    amount -= taken;
    if (shield.amount <= 0) c.effects = c.effects.filter((e) => e !== shield);
    events.push({ type: 'absorbed', car: c.id, by, left: shield.amount, x, y, z });
    if (amount <= 0) return false;
  }
  const held = Math.min(c.armor, amount);
  c.armor -= held;
  c.hp -= Math.min(c.hp, amount - held);
  if (by >= 0) [c.hitBy, c.hitTime] = [by, tuning.rules.creditTime];
  events.push({ type: 'hurt', car: c.id, by, how, amount, x, y, z });
  return true;
}

/** Ticks that a push counts for less than a hit. A bot does not take fright at one. */
const GENTLE = 20;

/**
 * Whoever pushes, pulls or throws a car gets the credit if it goes over the edge after that, although nothing of it has hurt. Call it
 * only where there is an edge to go over.
 */
export function blame(c: CarState, by: number, tuning: Tuning): void {
  if (by < 0 || by === c.id) return;
  c.hitBy = by;
  c.hitTime = Math.max(c.hitTime, tuning.rules.creditTime - GENTLE);
}

/** Whoever comes out of the lava goes on burning for so many ticks, so it bites at least once. */
const AFTERGLOW = toTicks(0.6);
/** So long after that whoever has pushed a car in still gets the credit. */
const GUILT = toTicks(1);

/** The lava sets on fire whoever drives in it, and holds them back. How long it takes them to get out is their business, not that of whoever has pushed them in. */
export function scald(c: CarState, arena: Arena, tuning: Tuning): void {
  if (!arena.lava || !c.grounded || !swallows(arena, c.y)) return;
  ignite(c, (tuning.cars[c.model].hp * arena.lava.burn) / 100, AFTERGLOW, -1);
  slow(c, arena.lava.slow, AFTERGLOW, -1);
  if (c.hitTime > 0) c.hitTime = Math.max(c.hitTime, GUILT);
}

/** What the fire on a car does to it on this tick. The credit goes to whoever lit it. Nobody has lit the lava. */
export function stepBurn(c: CarState, tick: number, tuning: Tuning, events: SimEvent[]): void {
  const fire = strongest(c, 'burn');
  if (!fire || (tick + c.id) % BITE !== 0 || has(c, 'invulnerable')) return;
  const { by = -1 } = fire;
  hurt(c, fire.amount * BITE * DT, by, by < 0 ? 'lava' : 'burn', { x: c.x, y: c.y + 1, z: c.z }, tuning, events);
}

/** Who gets the credit if this car goes out now: the last one that hurt it or pushed it to the edge, if that was not too long ago, or -1. */
const creditFor = (c: CarState): number => (c.hitTime > 0 ? c.hitBy : -1);

/** The dome takes health away whatever a car has around itself. Whoever has pushed it out there keeps the credit. */
export function sear(c: CarState, amount: number, events: SimEvent[]): void {
  if (!c.alive || c.hp <= 0 || amount <= 0) return;
  events.push({ type: 'hurt', car: c.id, by: -1, how: 'dome', amount, x: c.x, y: c.y + 1, z: c.z });
  c.hp -= Math.min(c.hp, amount);
}

/** Nobody comes back from that far below an arena, and no shield helps. */
export function dropOuts(cars: CarState[], tuning: Tuning, events: SimEvent[]): void {
  for (const c of cars) {
    if (!c.alive || c.hp <= 0 || c.y > -tuning.handling.fallDepth) continue;
    events.push({ type: 'hurt', car: c.id, by: creditFor(c), how: 'fall', amount: c.hp, x: c.x, y: c.y, z: c.z });
    c.hp = 0;
  }
}

/** Nobody gets up again closer than this to another car, or to the edge of the dome, metres. */
const ROOM = 5;

/**
 * The charm of a car: it gets up where it is, once. In the lava, out of the dome or below the arena that would be no help: there it is
 * put down at the nearest good place.
 */
function getUp(c: CarState, by: number, cars: CarState[], arena: Arena, domeRadius: number, tuning: Tuning, events: SimEvent[]): void {
  const { amount, time } = gearOf(REVIVE, tuning)!;
  events.push({ type: 'revived', car: c.id, by, x: c.x, y: c.y, z: c.z });
  Object.assign(c, { charm: false, hp: Math.max(1, tuning.cars[c.model].hp * amount), effects: [], hitBy: -1, hitTime: 0 });
  for (const slot of c.slots) slot.active = 0;
  const { dome } = arena;
  const inside = ({ x, z }: { x: number; z: number }) => Math.hypot(x - dome.x, z - dome.z) < domeRadius;
  if (c.y <= -tuning.handling.fallDepth || wades(arena, c) || !inside(c)) {
    const far = ({ x, z }: { x: number; z: number }) => Math.hypot(x - c.x, z - c.z);
    const places = [...arena.pads, ...arena.spawns].sort((a, b) => far(a) - far(b));
    const free = places.find((p) => Math.hypot(p.x - dome.x, p.z - dome.z) < domeRadius - ROOM && !cars.some((o) => o !== c && o.alive && Math.hypot(o.x - p.x, o.z - p.z) < ROOM));
    const { x, z } = free ?? places.sort((a, b) => Math.hypot(a.x - dome.x, a.z - dome.z) - Math.hypot(b.x - dome.x, b.z - dome.z))[0] ?? dome;
    placeCar(c, { x, y: groundAt(arena, x, z, levelAt(arena, x, z), tuning.handling.stepUpHeight).y, z, yaw: Math.atan2(dome.x - x, dome.z - z) });
    const spot = free ? null : findFreeSpot(c, cars, arena, domeRadius, tuning);
    if (spot) placeCar(c, spot);
  }
  give(c, 'invulnerable', time);
}

/** Cars out of health leave together at the end of a tick, so two of them can take each other out. */
export function knockOuts(cars: CarState[], arena: Arena, domeRadius: number, tuning: Tuning, events: SimEvent[]): void {
  for (const c of cars) {
    if (!c.alive || c.hp > 0) continue;
    const by = creditFor(c);
    if (c.charm) {
      if (by >= 0) cars[by].knockouts++;
      getUp(c, by, cars, arena, domeRadius, tuning, events);
      continue;
    }
    c.alive = false;
    c.deaths++;
    c.respawnTime = tuning.rules.respawnDelay;
    c.effects = [];
    if (by >= 0) cars[by].knockouts++;
    events.push({ type: 'knockout', car: c.id, by, x: c.x, y: c.y, z: c.z });
  }
}
