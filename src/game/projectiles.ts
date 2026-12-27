import { castRay, rayToCylinder, type Arena } from './arena';
import type { CarState } from './car';
import { hurt } from './damage';
import { has } from './effects';
import type { SimEvent } from './events';
import { DT } from './math';
import { MINE_HEIGHT, MINE_RADIUS, burstMine } from './mines';
import { smash } from './smash';
import type { CarSpec, GunSkill, HurlSkill, Tuning } from './tuning';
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

/** Shots start here, on the axis of the car. High enough to clear its own roof. */
export const muzzleHeight = (spec: CarSpec): number => spec.size.height - 0.25;

/** Half the distance between two barrels. */
export const BARREL_SIDE = 0.25;

/** Starts on the axis of the car, not at the end of the barrel, so a car with its nose to a wall cannot shoot through it. */
export function shoot(world: World, c: CarState, skill: GunSkill | HurlSkill, barrel: number, tuning: Tuning, events: SimEvent[]): void {
  const giant = skill.template === 'hurl';
  const side = !giant && skill.shots > 1 ? (barrel % 2 ? BARREL_SIDE : -BARREL_SIDE) : 0;
  const flat = Math.cos(c.aimPitch);
  const sin = Math.sin(c.aimYaw);
  const cos = Math.cos(c.aimYaw);
  const id = world.nextId++;
  world.projectiles.push({
    id,
    owner: c.id,
    x: c.x + side * cos,
    y: c.y + muzzleHeight(tuning.cars[c.model]),
    z: c.z - side * sin,
    dx: sin * flat,
    dy: Math.sin(c.aimPitch),
    dz: cos * flat,
    speed: skill.speed,
    flown: 0,
    left: skill.range,
    damage: skill.damage,
    thickness: giant ? skill.size : skill.thickness,
    thing: giant ? c.model : -1,
    model: c.model,
  });
  events.push({ type: 'shot', car: c.id, barrel, shot: id });
}

/** A mirror sends a shot back to where its shooter is now. From here on it is the shot of the car with the mirror. */
function sendBack(p: Projectile, c: CarState, cars: CarState[], tuning: Tuning): void {
  const from = cars[p.owner];
  const dx = from.x - p.x;
  const dy = from.y + tuning.cars[from.model].size.height / 2 - p.y;
  const dz = from.z - p.z;
  const d = Math.hypot(dx, dy, dz);
  const seen = from.alive && !has(from, 'stealth') && d > 1;
  Object.assign(p, seen ? { dx: dx / d, dy: dy / d, dz: dz / d } : { dx: -p.dx, dy: -p.dy, dz: -p.dz });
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
      // Never its own car, and nobody can hit what is in hiding.
      if (c.id === p.owner || !c.alive || has(c, 'stealth')) continue;
      const { radius, size } = tuning.cars[c.model];
      const d = to(c.x, c.y, c.z, radius, size.height);
      if (d > reach || d >= best) continue;
      best = d;
      car = c;
    }
    let mine = null;
    for (const m of world.mines) {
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
