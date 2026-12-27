import { aimOf, muzzleHeight } from './aim';
import { castRay, footing, groundAt, rayToCylinder, solidsNear, touch, type Arena } from './arena';
import type { CarState } from './car';
import { hurt, type Point } from './damage';
import { control, has } from './effects';
import type { SimEvent } from './events';
import { DT } from './math';
import type { MineSkill, Tuning } from './tuning';
import type { World } from './world';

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
  /** Ticks until it is armed, and until it disappears, counted from the moment it lands. */
  arm: number;
  life: number;
  damage: number;
  root: number;
  reach: number;
  /** Times the ordinary size. */
  size: number;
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
function target(world: World, c: CarState, from: Point, range: number, arena: Arena, tuning: Tuning): Point {
  const { x: dx, y: dy, z: dz } = aimOf(c.aimYaw, c.aimPitch);
  let d = castRay(arena, from.x, from.y, from.z, dx, dy, dz, range);
  for (const o of world.cars) {
    if (o === c || !o.alive) continue;
    const { radius, size } = tuning.cars[o.model];
    d = Math.min(d, rayToCylinder(from.x, from.y, from.z, dx, dy, dz, o.x, o.y, o.z, radius, size.height));
  }
  const far = Math.min(d, range);
  const at = { x: from.x + dx * far, y: from.y + dy * far, z: from.z + dz * far };
  return d <= range ? at : { ...at, y: groundAt(arena, at.x, at.z, at.y, tuning.handling.stepUpHeight).y };
}

/** Out of the guns and through the air. Like a shot it starts on the axis of the car, so it cannot be thrown through a wall. */
export function throwMine(world: World, c: CarState, skill: MineSkill, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const { mineLimit, mineArmTime, mineLife } = tuning.rules;
  const { damage, root, reach, speed, range, size = 1 } = skill;
  const own = world.mines.filter((m) => m.owner === c.id);
  const extra = own.slice(0, Math.max(0, own.length + 1 - mineLimit)); // the oldest make room
  world.mines = world.mines.filter((m) => !extra.includes(m));
  const from = { x: c.x, y: c.y + muzzleHeight(tuning.cars[c.model]), z: c.z };
  const mine: Mine = {
    id: world.nextId++, owner: c.id, ...from, flying: true, vx: 0, vy: 0, vz: 0, speed,
    arm: mineArmTime, life: mineLife, damage, root, reach, size,
  };
  throwTo(mine, target(world, c, from, range, arena, tuning), tuning);
  world.mines.push(mine);
  events.push({ type: 'mineThrown', car: c.id, mine: mine.id });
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

/**
 * One tick through the air, up to the first of these cars in its way, which is returned. Otherwise it ends on the
 * ground, or against something and then at the foot of it.
 */
function fly(m: Mine, cars: CarState[], arena: Arena, tuning: Tuning): CarState | null {
  const { mineFall } = tuning.rules;
  const vy = m.vy - (mineFall * DT) / 2; // the average over this tick, so the arc ends where it was meant to
  m.vy -= mineFall * DT;
  const speed = Math.hypot(m.vx, vy, m.vz) || 1;
  const [dx, dy, dz] = [m.vx / speed, vy / speed, m.vz / speed];
  const solid = castRay(arena, m.x, m.y, m.z, dx, dy, dz, speed * DT);
  let step = Math.min(solid, speed * DT);
  let car: CarState | null = null;
  for (const c of cars) {
    if (c.id === m.owner || !c.alive) continue;
    const { radius, size } = tuning.cars[c.model];
    const d = rayToCylinder(m.x, m.y, m.z, dx, dy, dz, c.x, c.y, c.z, radius + MINE_RADIUS * m.size, size.height);
    if (d > step) continue;
    step = d;
    car = c;
  }
  m.x += dx * step;
  m.y += dy * step;
  m.z += dz * step;

  if (car || solid === Infinity) return car;
  const sideways = m.vx !== 0 || m.vz !== 0;
  m.vx = m.vy = m.vz = 0;
  clear(m, arena, tuning);
  const ground = groundAt(arena, m.x, m.z, m.y, tuning.handling.stepUpHeight).y;
  if (sideways && (vy > 0 || m.y > ground)) return null; // that was a wall, or something overhead: from here it drops
  m.y = ground;
  m.flying = false;
  return null;
}

/** Where it comes down if no car gets in its way. For show: the rules find out when it is there. */
export function landingOf(m: Mine, arena: Arena, tuning: Tuning): Point {
  const ahead = { ...m };
  for (let i = 0; i < LONGEST && ahead.flying; i++) fly(ahead, [], arena, tuning);
  return { x: ahead.x, y: ahead.y, z: ahead.z };
}

/** Straight onto a car: it goes off at once, unless a mirror throws it back to where its owner is now. */
function meet(world: World, m: Mine, car: CarState, tuning: Tuning, events: SimEvent[]): void {
  if (!has(car, 'mirror')) {
    m.arm = 0;
    m.y = car.y;
    burstMine(world, m, tuning, events);
    return;
  }
  events.push({ type: 'mirrored', car: car.id, by: m.owner, shot: m.id, x: m.x, y: m.y, z: m.z });
  const { x, y, z } = world.cars[m.owner];
  m.owner = car.id;
  throwTo(m, { x, y, z }, tuning);
}

/** The enemies of the owner whose edge is within reach. */
const inReach = (world: World, m: Mine, tuning: Tuning): CarState[] =>
  world.cars.filter((c) =>
    c.alive && c.id !== m.owner && Math.abs(c.y - m.y) < LEVEL &&
    Math.hypot(c.x - m.x, c.z - m.z) - tuning.cars[c.model].radius < m.reach);

/** Goes off, whether a car came close or somebody shot it. Before it is armed it only breaks. */
export function burstMine(world: World, m: Mine, tuning: Tuning, events: SimEvent[]): void {
  world.mines = world.mines.filter((o) => o !== m);
  const caught = m.arm > 0 ? [] : inReach(world, m, tuning);
  events.push({ type: 'mineBurst', owner: m.owner, caught: caught.length, size: m.size, x: m.x, y: m.y, z: m.z });
  for (const c of caught) {
    control(c, 'root', m.root); // before the damage: a closed lid stops both
    hurt(c, m.damage, m.owner, 'mine', { x: c.x, y: c.y + 1, z: c.z }, tuning.rules, events);
  }
}

export function stepMines(world: World, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  for (const m of [...world.mines]) {
    if (m.flying) {
      const car = fly(m, world.cars, arena, tuning);
      if (car) meet(world, m, car, tuning, events);
      else if (!m.flying) events.push({ type: 'mineSet', owner: m.owner, mine: m.id, x: m.x, y: m.y, z: m.z });
      continue;
    }
    if (m.arm > 0) m.arm--;
    if (--m.life <= 0) world.mines = world.mines.filter((o) => o !== m);
    else if (m.arm === 0 && inReach(world, m, tuning).length > 0) burstMine(world, m, tuning, events);
  }
}
