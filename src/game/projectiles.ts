import { castRay, rayToCylinder, type Arena } from './arena';
import type { CarState } from './car';
import { hurt } from './damage';
import { has } from './effects';
import type { SimEvent } from './events';
import { DT } from './math';
import { MINE_HEIGHT, MINE_RADIUS, burstMine } from './mines';
import type { CarSpec, GunSkill, Tuning } from './tuning';
import type { World } from './world';

/** A shot flying in a straight line. */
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
  thickness: number;
}

/** Shots start here, on the axis of the car. High enough to clear its own roof. */
export const muzzleHeight = (spec: CarSpec): number => spec.size.height - 0.25;

/** Half the distance between two barrels. */
export const BARREL_SIDE = 0.25;

/** Starts on the axis of the car, not at the end of the barrel, so a car with its nose to a wall cannot shoot through it. */
export function shoot(world: World, c: CarState, skill: GunSkill, barrel: number, tuning: Tuning, events: SimEvent[]): void {
  const side = skill.shots > 1 ? (barrel % 2 ? BARREL_SIDE : -BARREL_SIDE) : 0;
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
    thickness: skill.thickness,
  });
  events.push({ type: 'shot', car: c.id, barrel, shot: id });
}

/** Move every shot by one tick and see what it runs into first: something solid, a car or a mine. */
export function stepProjectiles(world: World, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  if (world.projectiles.length === 0) return;
  world.projectiles = world.projectiles.filter((p) => {
    const reach = Math.min(p.speed * DT, p.left);
    let best = castRay(arena, p.x, p.y, p.z, p.dx, p.dy, p.dz, reach);
    const to = (x: number, y: number, z: number, radius: number, height: number) =>
      rayToCylinder(p.x, p.y, p.z, p.dx, p.dy, p.dz, x, y, z, radius + p.thickness, height);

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
      const d = to(m.x, m.y, m.z, MINE_RADIUS, MINE_HEIGHT);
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
    if (!hit) return p.left > 1e-6;
    if (mine) burstMine(world, mine, tuning, events);
    else if (car) hurt(car, p.damage, p.owner, 'shot', p, tuning.rules, events);
    else events.push({ type: 'spark', x: p.x, y: p.y, z: p.z, dx: p.dx, dy: p.dy, dz: p.dz });
    return false;
  });
}
