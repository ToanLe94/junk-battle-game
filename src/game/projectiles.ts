import { aimOf, muzzleHeight } from './aim';
import { castRay, facingAt, rayToCylinder, type Arena } from './arena';
import { blast } from './blast';
import { nextThing, type CarState } from './car';
import { chip } from './crystals';
import { forceOf, hurt } from './damage';
import { has, strongest } from './effects';
import type { SimEvent } from './events';
import { shieldOf } from './kit';
import { DT } from './math';
import { MINE_HEIGHT, MINE_RADIUS, burstMine, type Mine } from './mines';
import { nudge } from './moves';
import { openTrap, openWhirl } from './pools';
import { rimAhead, stopping, strain } from './shield';
import { GIANT, ROCKET, STRAIGHT, gearOf, type GunSkill, type HurlSkill, type LauncherSkill, type ShieldSkill, type Tuning } from './tuning';
import type { World } from './world';

/** A shot, or a giant thing, flying in a straight line. */
export interface Projectile {
  id: number;
  owner: number;
  x: number;
  y: number;
  z: number;
  /** Unit direction. */
  dx: number;
  dy: number;
  dz: number;
  speed: number;
  /** Metres flown, and metres it can still fly. */
  flown: number;
  left: number;
  damage: number;
  /** The speed a hit gives a car of mass 1. */
  push: number;
  /** Metres from the middle to the edge. */
  thickness: number;
  /** For a giant thing: the car model it belongs to. -1 for an ordinary shot, SEED or STRONG_SEED for the one that carries a trap, GAS or PLATE for what weapons from the sky fire. */
  thing: number;
  /** It can bounce off something solid so many times. Only a plate does. */
  bounces?: number;
  /** The car model that fired it. A mirror sends it back as what it is. Only what it looks and sounds like depends on this. */
  model: number;
}

/** What a car fires to lay its trap: the trap opens where this ends. The other one carries the trap that an item has made stronger. */
export const SEED = -2;
export const STRONG_SEED = -3;
export const isSeed = (p: Pick<Projectile, 'thing'>): boolean => p.thing === SEED || p.thing === STRONG_SEED;
/** What the two weapons fire that shoot something: a gas bottle that flies, and a plate. */
export const GAS = -4;
export const PLATE = -5;
/** Metres from its middle to its edge. */
const SEED_SIZE = 0.4;

/** Half the distance between two barrels. */
export const BARREL_SIDE = 0.25;

/** A cone is this much lower than it is wide: cars drive to the sides, not up. */
export const CONE_HEIGHT = 1 / 3;

const MIDDLE = { right: 0, up: 0 };
/** Every volley is turned by this share of a whole turn against the one before. That way no two of them are alike, however many there are. */
const TURN = 0.618;

/** Where the shots of a gun go, seen from behind it: 1 is the edge. The first one goes where the driver aims, the others lie around it. */
function inCone(shot: number, { shots, flat, volleys = 1 }: GunSkill): { right: number; up: number } {
  const [nth, volley] = [shot % shots, Math.floor(shot / shots)];
  const turn = (volley * TURN) % 1;
  // A fan: each has a strip of its own, and is somewhere else in it every time.
  if (flat) return { right: ((nth + (volleys > 1 ? turn : 0.5)) / shots) * 2 - 1, up: 0 };
  if (nth === 0) return MIDDLE;
  const start = shots % 2 ? 0.25 : 0; // an even number lies around it: then two of them are level with the first
  const a = 2 * Math.PI * ((nth - 1) / (shots - 1) + start + turn);
  const wide = volley % 2 ? 0.6 : 1;
  return { right: Math.sin(a) * wide, up: Math.cos(a) * wide * CONE_HEIGHT };
}

/** What it takes to send something off, apart from where it goes. */
type Load = Pick<Projectile, 'speed' | 'damage' | 'thickness'> & Partial<Pick<Projectile, 'push' | 'thing' | 'bounces'>> & { range: number };

/**
 * Something leaves a car the way it aims, or this much to the right and up. It starts on the axis of the car, not at the end
 * of the barrel, so a car with its nose to a wall cannot shoot through it. Returns its id.
 */
function sendOff(world: World, c: CarState, { range, ...load }: Load, tuning: Tuning, side = 0, right = 0, up = 0): number {
  const { x: dx, y: dy, z: dz } = aimOf(c.aimYaw + right, c.aimPitch + up);
  const id = nextThing(c);
  world.projectiles.push({
    id, owner: c.id, model: c.model,
    x: c.x + side * Math.cos(c.aimYaw),
    y: c.y + muzzleHeight(tuning.cars[c.model]),
    z: c.z - side * Math.sin(c.aimYaw),
    dx, dy, dz, flown: 0, left: range,
    push: 0, thing: -1, ...load,
  });
  return id;
}

/** The household thing of a car, far too big. If it leaves a whirl where it breaks, the number after its own is kept for that, see `openWhirl`. */
export function hurl(world: World, c: CarState, { speed, range, damage, size: thickness, whirl }: HurlSkill, tuning: Tuning, events: SimEvent[]): void {
  const shot = sendOff(world, c, { speed, range, damage, thickness, thing: c.model }, tuning);
  if (whirl) nextThing(c);
  events.push({ type: 'shot', car: c.id, barrel: 0, shot, together: 1 });
}

/** What a weapon from the sky fires. */
export function launch(world: World, c: CarState, { kind, speed, range, damage, thickness, bounces }: LauncherSkill, tuning: Tuning, events: SimEvent[]): void {
  const shot = sendOff(world, c, { speed, range, damage, thickness, ...(kind === ROCKET ? { thing: GAS } : { thing: PLATE, bounces }) }, tuning);
  events.push({ type: 'shot', car: c.id, barrel: 0, shot, together: 1 });
}

/** The shot that carries a trap. Returns its id. The number after it is kept for the trap, see `openTrap`. */
export function sow(world: World, c: CarState, strong: boolean, tuning: Tuning): number {
  const { seedSpeed: speed, seedRange: range, seedDamage: damage } = tuning.rules;
  const id = sendOff(world, c, { speed, range, damage, thickness: SEED_SIZE, thing: strong ? STRONG_SEED : SEED }, tuning);
  nextThing(c);
  return id;
}

/** `shot` counts from 0 within one salvo, and goes on counting from volley to volley. */
export function shoot(world: World, c: CarState, skill: GunSkill, shot: number, tuning: Tuning, events: SimEvent[]): void {
  const { speed, range, damage, thickness, push = 0, shots, spread = 0 } = skill;
  const { right, up } = spread > 0 ? inCone(shot, skill) : MIDDLE;
  // The barrels take turns. In a cone the left half comes out of the left one, so no two shots cross.
  const turn = spread > 0 ? Math.sign(Math.round(right * 100)) : shot % 2 ? 1 : -1;
  const id = sendOff(world, c, { speed, range, damage, thickness, push }, tuning, shots > 1 ? BARREL_SIDE * turn : 0, right * spread, up * spread);
  events.push({ type: 'shot', car: c.id, barrel: spread > 0 && turn !== 0 ? Number(turn > 0) : shot, shot: id, together: spread > 0 ? shots : 1 });
}

/** The first thing on a straight line. Without a car or a mine it is something solid of the arena itself. */
interface Met {
  distance: number;
  car?: CarState;
  mine?: Mine;
}

/** What a shot runs into within so many metres. Its own car does not count. Giant things are as thick upwards as they are sideways. */
export function firstOn(world: World, p: Pick<Projectile, 'owner' | 'x' | 'y' | 'z' | 'dx' | 'dy' | 'dz' | 'thickness' | 'thing'>, reach: number, arena: Arena, tuning: Tuning): Met | null {
  const { x, y, z, dx, dy, dz, thickness } = p;
  const over = p.thing >= 0 ? thickness : 0;
  let met: Met = { distance: castRay(arena, x, y, z, dx, dy, dz, reach) };
  const to = (o: { x: number; y: number; z: number }, radius: number, height: number) =>
    rayToCylinder(x, y, z, dx, dy, dz, o.x, o.y - over, o.z, radius + thickness, height + 2 * over);
  const nearer = (distance: number) => distance <= reach && distance < met.distance;

  for (const car of world.cars) {
    if (car.id === p.owner || !car.alive) continue;
    const { radius, size } = tuning.cars[car.model];
    const distance = to(car, radius, size.height);
    if (nearer(distance)) met = { distance, car };
  }
  for (const mine of world.mines) {
    if (mine.flying) continue;
    const distance = to(mine, MINE_RADIUS * mine.size, MINE_HEIGHT * mine.size);
    if (nearer(distance)) met = { distance, mine };
  }
  return met.distance <= reach ? met : null;
}

/**
 * A mirror sends a shot back to where its shooter is now, or straight back the way it came. From here on it is the shot of the
 * car with the mirror.
 */
function sendBack(p: Projectile, c: CarState, cars: CarState[], tuning: Tuning): void {
  const from = cars[p.owner];
  const dx = from.x - p.x;
  const dy = from.y + tuning.cars[from.model].size.height / 2 - p.y;
  const dz = from.z - p.z;
  const d = Math.hypot(dx, dy, dz);
  const there = strongest(c, 'mirror')?.amount !== STRAIGHT && from.alive && d > 1;
  Object.assign(p, there ? { dx: dx / d, dy: dy / d, dz: dz / d } : { dx: -p.dx, dy: -p.dy, dz: -p.dz });
  p.owner = c.id;
  p.left = p.flown + 10; // all the way back, and a little further
  p.flown = 0;
}

/** A shot that is turned away flies up a little, over whoever is next to the car, and starts this far from the car. */
const GLANCE = { up: 0.2, gap: 0.1 };

/**
 * Off to one side of a car, whichever the shot is on. It stays the shot of whoever fired it, so it must not start inside the car,
 * nor where the car will be by the time it flies on.
 */
function turnAside(p: Projectile, c: CarState, angle: number, tuning: Tuning): void {
  const out = Math.atan2(p.x - c.x, p.z - c.z);
  const after = Math.max(0, c.vx * Math.sin(out) + c.vz * Math.cos(out)) * DT;
  const far = Math.max(Math.hypot(p.x - c.x, p.z - c.z), tuning.cars[c.model].radius + p.thickness + GLANCE.gap) + after;
  const side = p.dx * Math.cos(out) - p.dz * Math.sin(out) >= 0 ? 1 : -1; // the way it was going anyhow
  const { x: dx, y: dy, z: dz } = aimOf(out + side * angle, GLANCE.up);
  Object.assign(p, { x: c.x + Math.sin(out) * far, z: c.z + Math.cos(out) * far, dx, dy, dz });
}

/** A shield has stopped a shot. What becomes of that? Returns whether it flies on. */
function fend(world: World, p: Projectile, c: CarState, shield: ShieldSkill, arena: Arena, tuning: Tuning, events: SimEvent[]): boolean {
  const { x, y, z, dx, dy, dz, model } = p;
  const what = { car: c.id, by: p.owner, shot: p.id, x, y, z };
  if (shield.aside) {
    events.push({ type: 'glanced', ...what });
    turnAside(p, c, shield.aside, tuning);
  } else if (p.thing === GAS) explode(world, p, null, c, arena, tuning, events);
  else events.push({ type: 'stopped', ...what, model, dx, dy, dz, ...plate(p) });
  strain(world, c, shield, { x, z, damage: p.damage }, arena, tuning, events);
  return !!shield.aside;
}

/** Tells a plate from what the car itself fires. */
const plate = ({ thing }: Projectile): { thing?: number } => (thing === PLATE ? { thing } : {});

/** A gas bottle goes off wherever it ends. `spared`: a shield has stopped it there. */
function explode(world: World, p: Projectile, hit: CarState | null, spared: CarState | null, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const { x, y, z, dx, dz, damage, owner: by } = p;
  events.push({ type: 'boom', item: p.id, kind: ROCKET, car: hit?.id ?? -1, x, y, z });
  if (spared) events.push({ type: 'blocked', car: spared.id, by, x, y, z });
  const { blast: impact } = gearOf(ROCKET, tuning)!.skill as LauncherSkill;
  blast(world, p, by, impact!, 'rocket', arena, tuning, events, hit && { car: hit, damage, dx, dz }, spared);
}

/** A bounce starts this far from the wall, and a wall that leans by less than this is as good as upright: a plate stays level. */
const BOUNCE = { back: 0.06, lean: 0.5 };

/** It flies on, turned around by whatever solid it has met. */
function bounce(p: Projectile, arena: Arena, events: SimEvent[]): void {
  let n = facingAt(arena, p) ?? { x: -p.dx, y: -p.dy, z: -p.dz };
  const flat = Math.hypot(n.x, n.z);
  if (Math.abs(n.y) < BOUNCE.lean) n = { x: n.x / flat, y: 0, z: n.z / flat };
  const into = p.dx * n.x + p.dy * n.y + p.dz * n.z;
  if (into < 0) Object.assign(p, { dx: p.dx - 2 * into * n.x, dy: p.dy - 2 * into * n.y, dz: p.dz - 2 * into * n.z });
  else Object.assign(p, { dx: n.x, dy: n.y, dz: n.z }); // grazing a corner
  const long = Math.hypot(p.dx, p.dy, p.dz);
  Object.assign(p, { dx: p.dx / long, dy: p.dy / long, dz: p.dz / long, x: p.x + n.x * BOUNCE.back, y: p.y + n.y * BOUNCE.back, z: p.z + n.z * BOUNCE.back });
  const left = p.bounces! - 1;
  p.bounces = left;
  events.push({ type: 'bounced', shot: p.id, left, x: p.x, y: p.y, z: p.z });
}

/** Move every shot by one tick and see what it runs into first: a shield, something solid, a car or a mine. */
export function stepProjectiles(world: World, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  if (world.projectiles.length === 0) return;
  world.projectiles = world.projectiles.filter((p) => {
    const giant = p.thing >= 0;
    const reach = Math.min(p.speed * DT, p.left);
    const met = firstOn(world, p, reach, arena, tuning);
    const rim = rimAhead(world.cars, p.owner, p.x, p.y, p.z, p.dx, p.dy, p.dz, met?.distance ?? reach, tuning);
    const { car = null, mine = null } = (!rim && met) || {};

    const step = rim?.distance ?? met?.distance ?? reach;
    p.x += p.dx * step;
    p.y += p.dy * step;
    p.z += p.dz * step;
    p.flown += step;
    p.left -= step;
    if (!rim && !met && p.left > 1e-6) return true;

    if (car && has(car, 'mirror')) {
      events.push({ type: 'mirrored', car: car.id, by: p.owner, shot: p.id, x: p.x, y: p.y, z: p.z });
      const shield = shieldOf(car, tuning);
      if (shield) strain(world, car, shield, p, arena, tuning, events);
      sendBack(p, car, world.cars, tuning);
      return true;
    }
    if (rim) return fend(world, p, rim.car, rim.shield, arena, tuning, events);
    const shield = car && stopping(car, p.dx, p.dz, tuning);
    if (car && shield && !giant) return fend(world, p, car, shield, arena, tuning, events);

    if (mine) burstMine(world, mine, tuning, events);
    if (met && !car && !mine) chip(world, p, p.damage, p.owner, arena, tuning, events);
    if (giant) {
      smash(world, p, car, !!shield, arena, tuning, events);
      if (car && shield) strain(world, car, shield, p, arena, tuning, events);
      return false;
    }
    if (p.thing === GAS) {
      explode(world, p, car, null, arena, tuning, events);
      return false;
    }
    if (met && !car && !mine && p.bounces && p.left > 1e-6) {
      bounce(p, arena, events);
      return true;
    }
    const end = { shot: p.id, model: p.model, x: p.x, y: p.y, z: p.z, dx: p.dx, dy: p.dy, dz: p.dz, ...plate(p) };
    if (mine) {
      // the mine going off says it all
    } else if (!met) events.push({ type: 'spent', ...end });
    else if (!car) events.push({ type: 'spark', ...end });
    else {
      events.push({ type: 'hit', car: car.id, by: p.owner, ...end });
      if (p.push) nudge(car, (p.dx * p.push) / tuning.cars[car.model].mass, (p.dz * p.push) / tuning.cars[car.model].mass);
      hurt(car, p.damage * forceOf(world.cars[p.owner], tuning), p.owner, p.thing === PLATE ? 'disc' : 'shot', p, tuning, events);
    }
    // Whatever it has ended on, short of a shield: there its trap opens.
    if (isSeed(p)) openTrap(world, { ...p, strong: p.thing === STRONG_SEED }, car, arena, tuning, events);
    return false;
  });
}

/** A giant thing breaks: on a car, on something solid, or in the air at the end of its flight. Each kind does something else (items.md, 3.4). */
function smash(world: World, p: Projectile, car: CarState | null, shielded: boolean, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const { x, y, z, dx, dz, damage, owner: by, thing } = p;
  const hit = shielded ? null : car;
  events.push({ type: 'smash', shot: p.id, thing, by, car: hit?.id ?? -1, x, y, z });
  if (car && shielded) events.push({ type: 'blocked', car: car.id, by, x, y, z });
  const { blast: impact, whirl } = tuning.cars[thing].boosted[GIANT] as HurlSkill;
  // Where a whirl opens nobody is sent off yet: it has them until it is over. Over an abyss there is none.
  const held = !!whirl && openWhirl(world, { ...p, model: thing }, hit, arena, tuning);
  const now = held ? { ...impact, push: 0, lift: 0, slip: 0 } : impact;
  blast(world, p, by, now, 'thing', arena, tuning, events, hit && { car: hit, damage, dx, dz }, shielded ? car : null);
}
