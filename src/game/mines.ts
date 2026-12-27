import { groundAt, march, type Arena } from './arena';
import type { CarState } from './car';
import { hurt } from './damage';
import { control } from './effects';
import type { SimEvent } from './events';
import type { MineSkill, Tuning } from './tuning';
import type { World } from './world';

export interface Mine {
  id: number;
  owner: number;
  x: number;
  y: number;
  z: number;
  /** Ticks until it is armed. */
  arm: number;
  /** Ticks until it disappears. */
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
/** Room between the tail of the car and the mine it drops. */
const BEHIND = 0.9;
/** A car this much higher or lower drives over or under it. */
const LEVEL = 1.5;

export function placeMine(world: World, c: CarState, skill: MineSkill, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const { stepUpHeight, bodyHeight } = tuning.handling;
  const { mineLimit, mineArmTime, mineLife } = tuning.rules;
  const { damage, root, reach, size = 1 } = skill;
  // Behind the tail, or as far as there is room when it stands with its back to something.
  const spot = march(arena, c, c.yaw + Math.PI, tuning.cars[c.model].size.length / 2 + BEHIND * size, 0.3, stepUpHeight, bodyHeight);
  const own = world.mines.filter((m) => m.owner === c.id);
  const extra = own.slice(0, Math.max(0, own.length + 1 - mineLimit)); // the oldest make room
  world.mines = world.mines.filter((m) => !extra.includes(m));
  const mine: Mine = {
    id: world.nextId++, owner: c.id,
    x: spot.x, y: groundAt(arena, spot.x, spot.z, spot.y, stepUpHeight).y, z: spot.z,
    arm: mineArmTime, life: mineLife, damage, root, reach, size,
  };
  world.mines.push(mine);
  events.push({ type: 'mineSet', owner: c.id, x: mine.x, y: mine.y, z: mine.z });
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

export function stepMines(world: World, tuning: Tuning, events: SimEvent[]): void {
  for (const m of [...world.mines]) {
    if (m.arm > 0) m.arm--;
    if (--m.life <= 0) world.mines = world.mines.filter((o) => o !== m);
    else if (m.arm === 0 && inReach(world, m, tuning).length > 0) burstMine(world, m, tuning, events);
  }
}
