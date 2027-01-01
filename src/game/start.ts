import { groundAt, levelAt, type Arena } from './arena';
import type { CarState } from './car';
import type { Tuning } from './tuning';
import { findFreeSpot, placeCar } from './unstick';

/** How high a car stands that is put down at a spot: on the ground, and not on top of anything. */
export const standAt = (arena: Arena, x: number, z: number, { handling }: Tuning): number => groundAt(arena, x, z, levelAt(arena, x, z), handling.stepUpHeight).y;

/** Every car to its place at the start, spread out evenly in the order they come in. */
export function takePlaces(cars: CarState[], arena: Arena, tuning: Tuning): void {
  const { spawns } = arena;
  let last = -1;
  cars.forEach((c, i) => {
    const at = Math.floor((i * spawns.length) / cars.length) % spawns.length;
    const { x, z, yaw } = spawns[at];
    placeCar(c, { x, y: standAt(arena, x, z, tuning), z, yaw });
    // More cars than places (bots for a test): the next one at the same place moves over to the nearest free spot.
    const spot = at === last ? findFreeSpot(c, cars.slice(0, i), arena, arena.dome.sizes[0], tuning) : null;
    if (spot) placeCar(c, spot);
    c.aimYaw = c.yaw;
    c.aimPitch = 0;
    last = at;
  });
}
