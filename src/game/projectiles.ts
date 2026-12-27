import { aimOf, muzzleHeight } from './aim';
import { castRay, rayToCylinder, type Arena } from './arena';
import type { CarState } from './car';
import { hurt } from './damage';
import { has } from './effects';
import type { SimEvent } from './events';
import { DT } from './math';
import { MINE_HEIGHT, MINE_RADIUS, burstMine } from './mines';
import { smash } from './smash';
import type { GunSkill, HurlSkill, Tuning } from './tuning';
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
  /** Metres from the middle to the edge. */
  thickness: number;
  /** For a giant thing: the car model it belongs to. -1 for an ordinary shot. */
  thing: number;
  /** The car model that fired it. A mirror sends it back as what it is. Only what it looks and sounds like depends on this. */
  model: number;
}

/** Half the distance between two barrels. */
export const BARREL_SIDE = 0.25;

/** A cone is this much lower than it is wide: cars drive to the sides, not up. */
export const CONE_HEIGHT = 1 / 3;

const MIDDLE = { right: 0, up: 0 };

/** Where the shots of a cone go, seen from behind the gun: 1 is the edge of it. The first one goes where the driver aims, the others lie around it. */
function inCone(shot: number, shots: number): { right: number; up: number } {
  if (shot === 0) return MIDDLE;
  const a = (2 * Math.PI * (shot - 1)) / (shots - 1);
  return { right: Math.sin(a), up: Math.cos(a) * CONE_HEIGHT };
}

/**
 * `shot` counts from 0 within one salvo. It starts on the axis of the car, not at the end of the barrel, so a car with
 * its nose to a wall cannot shoot through it.
 */
export function shoot(world: World, c: CarState, skill: GunSkill | HurlSkill, shot: number, tuning: Tuning, events: SimEvent[]): void {
  const giant = skill.template === 'hurl';
  const shots = giant ? 1 : skill.shots;
  const spread = giant ? 0 : skill.spread ?? 0;
  const { right, up } = spread > 0 ? inCone(shot, shots) : MIDDLE;
  // The barrels take turns. In a cone the left half comes out of the left one, so no two shots cross.
  const turn = spread > 0 ? Math.sign(Math.round(right * 100)) : shot % 2 ? 1 : -1;
  const side = shots > 1 ? BARREL_SIDE * turn : 0;
  const { x: dx, y: dy, z: dz } = aimOf(c.aimYaw + right * spread, c.aimPitch + up * spread);
  const id = world.nextId++;
  world.projectiles.push({
    id,
    owner: c.id,
    x: c.x + side * Math.cos(c.aimYaw),
    y: c.y + muzzleHeight(tuning.cars[c.model]),
    z: c.z - side * Math.sin(c.aimYaw),
    dx, dy, dz,
    speed: skill.speed,
    flown: 0,
    left: skill.range,
    damage: skill.damage,
    thickness: giant ? skill.size : skill.thickness,
    thing: giant ? c.model : -1,
    model: c.model,
  });
  events.push({ type: 'shot', car: c.id, barrel: spread > 0 && turn !== 0 ? Number(turn > 0) : shot, shot: id, together: spread > 0 ? shots : 1 });
}

/** A mirror sends a shot back to where its shooter is now. From here on it is the shot of the car with the mirror. */
function sendBack(p: Projectile, c: CarState, cars: CarState[], tuning: Tuning): void {
  const from = cars[p.owner];
  const dx = from.x - p.x;
  const dy = from.y + tuning.cars[from.model].size.height / 2 - p.y;
  const dz = from.z - p.z;
  const d = Math.hypot(dx, dy, dz);
  const there = from.alive && d > 1;
  Object.assign(p, there ? { dx: dx / d, dy: dy / d, dz: dz / d } : { dx: -p.dx, dy: -p.dy, dz: -p.dz });
  p.owner = c.id;
  p.left = p.flown + 10; // all the way back, and a little further
  p.flown = 0;
}

/** Move every shot by one tick and see what it runs into first: something solid, a car or a mine. */
export function stepProjectiles(world: World, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  if (world.projectiles.length === 0) return;
  world.projectiles = world.projectiles.filter((p) => {
    const reach = Math.min(p.speed * DT, p.left);
    let best = castRay(arena, p.x, p.y, p.z, p.dx, p.dy, p.dz, reach);
    /** Giant things are as thick upwards as they are sideways. */
    const over = p.thing >= 0 ? p.thickness : 0;
    const to = (x: number, y: number, z: number, radius: number, height: number) =>
      rayToCylinder(p.x, p.y, p.z, p.dx, p.dy, p.dz, x, y - over, z, radius + p.thickness, height + 2 * over);

    let car: CarState | null = null;
    for (const c of world.cars) {
      if (c.id === p.owner || !c.alive) continue; // never its own car
      const { radius, size } = tuning.cars[c.model];
      const d = to(c.x, c.y, c.z, radius, size.height);
      if (d > reach || d >= best) continue;
      best = d;
      car = c;
    }
    let mine = null;
    for (const m of world.mines) {
      if (m.flying) continue;
      const d = to(m.x, m.y, m.z, MINE_RADIUS * m.size, MINE_HEIGHT * m.size);
      if (d > reach || d >= best) continue;
      best = d;
      mine = m;
    }

    const hit = best <= reach;
    const step = hit ? best : reach;
    p.x += p.dx * step;
    p.y += p.dy * step;
    p.z += p.dz * step;
    p.flown += step;
    p.left -= step;
    if (!hit && p.left > 1e-6) return true;
    if (car && has(car, 'mirror') && !mine) {
      events.push({ type: 'mirrored', car: car.id, by: p.owner, shot: p.id, x: p.x, y: p.y, z: p.z });
      sendBack(p, car, world.cars, tuning);
      return true;
    }
    const end = { model: p.model, x: p.x, y: p.y, z: p.z, dx: p.dx, dy: p.dy, dz: p.dz };
    if (mine) burstMine(world, mine, tuning, events);
    if (p.thing >= 0) smash(world, p, mine ? null : car, arena, tuning, events);
    else if (mine) return false; // the mine going off says it all
    else if (!hit) events.push({ type: 'spent', ...end });
    else if (car) {
      events.push({ type: 'hit', car: car.id, by: p.owner, ...end });
      hurt(car, p.damage, p.owner, 'shot', p, tuning.rules, events);
    } else events.push({ type: 'spark', ...end });
    return false;
  });
}
