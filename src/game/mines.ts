import { aimOf, muzzleHeight } from './aim';
import { castRay, footing, groundAt, levelAt, rayToCylinder, solidsNear, swallows, touch, type Arena } from './arena';
import { nextThing, type CarState } from './car';
import { forceOf, hurt, type Point } from './damage';
import { control, has } from './effects';
import type { SimEvent } from './events';
import { shieldOf, trapLimit } from './kit';
import { DT } from './math';
import { rimAhead, stopping, strain } from './shield';
import type { MineSkill, ShieldSkill, Tuning } from './tuning';
import type { World } from './world';

// Mines leave the guns and fly in an arc to whatever the driver aims at (skills.md, 3.5). There they lie in wait, and go off
// when an enemy comes near.

export interface Mine {
  id: number;
  owner: number;
  x: number;
  y: number;
  z: number;
  /** On its way through the air, at this speed. Once it lies on the ground it stays there. */
  flying: boolean;
  vx: number;
  vy: number;
  vz: number;
  /** Metres a second along the ground, for when a mirror sends it back. */
  speed: number;
  /** Times the ordinary size. */
  size: number;
  /** Ticks until it is armed, and until it disappears, counted from the moment it lands. */
  arm: number;
  life: number;
  damage: number;
  /** Ticks it holds the wheels of whoever it catches. */
  root: number;
  /** An enemy whose edge comes this close sets it off. */
  reach: number;
}

/** What a shot has to hit, for a mine of the ordinary size. */
export const MINE_RADIUS = 0.5;
export const MINE_HEIGHT = 1.2;
/** A car this much higher or lower drives over or under it. */
const LEVEL = 1.5;
/** However close it is aimed, it flies for at least so many seconds. */
const SHORTEST = 0.1;
/** No throw takes more ticks than this. */
const LONGEST = 600;
/** One that has missed every floor of an arena is gone when it has fallen this deep. */
const LOST = -20;
/** Room it needs next to a wall, metres. */
const ROOM = 0.35;
/** It is never pushed further than this. Whatever it sticks in deeper than that, it has hit from below, or was in there from the start. */
const DEEP = 1;

/** Off it goes, in an arc that comes down exactly there. */
function throwTo(m: Mine, to: Point, tuning: Tuning): void {
  const time = Math.max(SHORTEST, Math.hypot(to.x - m.x, to.z - m.z) / m.speed);
  m.vx = (to.x - m.x) / time;
  m.vz = (to.z - m.z) / time;
  m.vy = (to.y - m.y) / time + (tuning.rules.mineFall * time) / 2;
}

/** What the driver aims at: something solid, a car, or else the ground as far out as the throw goes. */
export function target(world: World, c: CarState, from: Point, range: number, arena: Arena, tuning: Tuning): Point {
  const { x: dx, y: dy, z: dz } = aimOf(c.aimYaw, c.aimPitch);
  let d = castRay(arena, from.x, from.y, from.z, dx, dy, dz, range);
  for (const o of world.cars) {
    if (o === c || !o.alive) continue;
    const { radius, size } = tuning.cars[o.model];
    d = Math.min(d, rayToCylinder(from.x, from.y, from.z, dx, dy, dz, o.x, o.y, o.z, radius, size.height));
  }
  const far = Math.min(d, range);
  const at = { x: from.x + dx * far, y: from.y + dy * far, z: from.z + dz * far };
  if (d <= range) return at;
  const { y } = groundAt(arena, at.x, at.z, at.y, tuning.handling.stepUpHeight);
  return { ...at, y: swallows(arena, y) ? levelAt(arena, at.x, at.z) : y }; // over an abyss it is thrown as if the floor went on
}

/** Out of the guns and through the air. Nobody has more than a few out there: the oldest make room for one more. */
export function throwMine(world: World, c: CarState, skill: MineSkill, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const { mineArmTime, mineLife } = tuning.rules;
  const { damage, root, reach, speed, range, size = 1 } = skill;
  // It starts on the axis of the car, like a shot, so it cannot be thrown through a wall.
  const from = { x: c.x, y: c.y + muzzleHeight(tuning.cars[c.model]), z: c.z };
  const mine: Mine = { id: nextThing(c), owner: c.id, ...from, flying: true, vx: 0, vy: 0, vz: 0, speed, size, arm: mineArmTime, life: mineLife, damage, root, reach };
  throwTo(mine, target(world, c, from, range, arena, tuning), tuning);
  world.mines = [...makeRoom(world, world.mines, c.id, tuning), mine];
  events.push({ type: 'mineThrown', car: c.id, mine: mine.id });
}

/** The same list without the oldest of this car, if it has as many as it may have. */
export function makeRoom<T extends { owner: number }>(world: World, list: T[], owner: number, tuning: Tuning): T[] {
  const own = list.filter((o) => o.owner === owner);
  const extra = own.slice(0, Math.max(0, own.length + 1 - trapLimit(world.cars[owner], tuning)));
  return list.filter((o) => !extra.includes(o));
}

/** Off the wall it has run into. */
function clear(m: Mine, arena: Arena, tuning: Tuning): void {
  const { stepUpHeight } = tuning.handling;
  const far = Math.hypot(m.x, m.z);
  const outside = far + ROOM - arena.radius;
  if (outside > 0) {
    m.x -= (m.x / far) * outside;
    m.z -= (m.z / far) * outside;
  }
  const feet = footing(arena, m.x, m.z, m.y, stepUpHeight);
  for (const s of solidsNear(arena, m.x, m.z)) {
    const wall = touch(s, m.x, m.z, feet, ROOM, stepUpHeight, MINE_HEIGHT);
    if (!wall || wall.depth > DEEP) continue;
    m.x += wall.nx * wall.depth;
    m.z += wall.nz * wall.depth;
  }
}

/** The car that a flying mine has met, and its shield if it has only come to the edge of that. */
interface Met {
  car: CarState;
  rim: ShieldSkill | null;
}

/** One tick through the air. Returns what it has met. */
function fly(m: Mine, cars: CarState[], arena: Arena, tuning: Tuning): Met | null {
  const { mineFall } = tuning.rules;
  const vy = m.vy - (mineFall * DT) / 2; // the average over this tick, so the arc ends where it was meant to
  m.vy -= mineFall * DT;
  const speed = Math.hypot(m.vx, vy, m.vz) || 1;
  const [dx, dy, dz] = [m.vx / speed, vy / speed, m.vz / speed];
  const solid = castRay(arena, m.x, m.y, m.z, dx, dy, dz, speed * DT);
  let step = Math.min(solid, speed * DT);
  let met: Met | null = null;
  for (const car of cars) {
    if (car.id === m.owner || !car.alive) continue;
    const { radius, size } = tuning.cars[car.model];
    const d = rayToCylinder(m.x, m.y, m.z, dx, dy, dz, car.x, car.y, car.z, radius + MINE_RADIUS * m.size, size.height);
    if (d > step) continue;
    step = d;
    met = { car, rim: null };
  }
  const rim = rimAhead(cars, m.owner, m.x, m.y, m.z, dx, dy, dz, step, tuning);
  if (rim) [step, met] = [rim.distance, { car: rim.car, rim: rim.shield }];
  m.x += dx * step;
  m.y += dy * step;
  m.z += dz * step;
  if (met || solid === Infinity) return met;

  const sideways = m.vx !== 0 || m.vz !== 0;
  m.vx = m.vy = m.vz = 0;
  clear(m, arena, tuning);
  const ground = groundAt(arena, m.x, m.z, m.y, tuning.handling.stepUpHeight).y;
  if (sideways && (vy > 0 || m.y > ground)) return null; // that was a wall, or something overhead: from here it drops
  m.y = ground;
  m.flying = false;
  return null;
}

/** Has it missed every floor? Then it never comes down. Or has it come down in the lava? That swallows it. */
const lost = (m: Mine, arena: Arena): boolean => m.y < LOST || (!m.flying && arena.lava !== null && swallows(arena, m.y));

/** Where it comes down if no car gets in its way, and after how many ticks. null: nowhere. For show: the rules find out when it is there. */
export function landingOf(m: Mine, arena: Arena, tuning: Tuning): (Point & { ticks: number }) | null {
  const ahead = { ...m };
  let ticks = 0;
  for (; ticks < LONGEST && ahead.flying && !lost(ahead, arena); ticks++) fly(ahead, [], arena, tuning);
  return lost(ahead, arena) ? null : { x: ahead.x, y: ahead.y, z: ahead.z, ticks };
}

/** Straight into a car: it goes off at once, unless something around the car has a say in that. */
function meet(world: World, m: Mine, { car, rim }: Met, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const { id: shot, owner: by, x, y, z } = m;
  if (has(car, 'mirror')) { // back to where its owner is now, and from here on it belongs to the car with the mirror
    events.push({ type: 'mirrored', car: car.id, by, shot, x, y, z });
    const hit = shieldOf(car, tuning);
    if (hit) strain(world, car, hit, m, arena, tuning, events);
    const from = world.cars[by];
    m.owner = car.id;
    throwTo(m, { x: from.x, y: from.y, z: from.z }, tuning);
    return;
  }
  const shield = rim ?? stopping(car, m.vx, m.vz, tuning);
  if (shield) {
    world.mines = world.mines.filter((o) => o !== m);
    const d = Math.hypot(m.vx, m.vy, m.vz) || 1;
    events.push({ type: 'stopped', car: car.id, by, shot, model: world.cars[by].model, x, y, z, dx: m.vx / d, dy: m.vy / d, dz: m.vz / d });
    strain(world, car, shield, m, arena, tuning, events);
    return;
  }
  m.arm = 0;
  m.y = car.y;
  burstMine(world, m, tuning, events, car);
}

/** The enemies of the owner whose edge is this close. */
const near = (world: World, m: Mine, tuning: Tuning): CarState[] =>
  world.cars.filter((c) => c.alive && c.id !== m.owner && Math.abs(c.y - m.y) < LEVEL && Math.hypot(c.x - m.x, c.z - m.z) - tuning.cars[c.model].radius < m.reach);

/** Goes off: a car came close, or somebody shot it. Before it is armed it only breaks. `hit` is the car it has flown into, wherever that is. */
export function burstMine(world: World, m: Mine, tuning: Tuning, events: SimEvent[], hit: CarState | null = null): void {
  world.mines = world.mines.filter((o) => o !== m);
  const around = m.arm === 0 ? near(world, m, tuning) : [];
  const caught = hit && !around.includes(hit) ? [hit, ...around] : around;
  events.push({ type: 'mineBurst', mine: m.id, owner: m.owner, caught: caught.length, size: m.size, x: m.x, y: m.y, z: m.z });
  for (const c of caught) {
    control(c, 'root', m.root, m.owner); // before the damage: a closed lid stops both
    hurt(c, m.damage * forceOf(world.cars[m.owner], tuning), m.owner, 'mine', { x: c.x, y: c.y + 1, z: c.z }, tuning, events);
  }
}

export function stepMines(world: World, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  for (const m of [...world.mines]) {
    if (m.flying) {
      const met = fly(m, world.cars, arena, tuning);
      if (met) meet(world, m, met, arena, tuning, events);
      else if (lost(m, arena)) world.mines = world.mines.filter((o) => o !== m);
      else if (!m.flying) events.push({ type: 'mineSet', owner: m.owner, mine: m.id, x: m.x, y: m.y, z: m.z });
      continue;
    }
    if (m.arm > 0) m.arm--;
    if (--m.life <= 0) world.mines = world.mines.filter((o) => o !== m);
    else if (m.arm === 0 && near(world, m, tuning).length > 0) burstMine(world, m, tuning, events);
  }
}
