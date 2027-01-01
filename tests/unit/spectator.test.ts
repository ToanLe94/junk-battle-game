import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../../src/game/events';
import { referee } from '../../src/game/rounds';
import { createWorld } from '../../src/game/world';
import { Spectator } from '../../src/spectator';
import { moon, tuning } from './helpers';

const gone = (car: number, by: number): SimEvent => ({ type: 'knockout', car, by, x: 0, y: 0, z: 0 });

/** A round with four cars in a row, of which the first is the player's. */
function round() {
  const world = createWorld(moon, tuning, 1, [0, 0, 0, 0], 4, 'still', false, true);
  referee(world, [], () => true, () => 0, moon, tuning);
  world.tick = world.match!.start;
  world.cars.forEach((c, i) => Object.assign(c, { x: 10 * i, z: 0 }));
  const watch = new Spectator(0);
  const out = (car: number, by: number) => {
    world.cars[car].alive = false;
    world.match!.scores[car].place = 1 + world.cars.filter((c) => c.alive).length;
    watch.tick(world, [gone(car, by)], 0);
  };
  const run = (ticks: number, next = 0) => {
    for (let i = 0; i < ticks; i++) watch.tick(world, [], next);
    return watch.eye;
  };
  return { world, watch, out, run };
}

describe('whoever is out watches', () => {
  it('[R22] their own wreck for a moment, then the one that did it, and after that one the next', () => {
    const { out, run, world } = round();
    expect(run(50)).toBe(0);
    out(0, 2);
    expect(run(60)).toBe(0);
    expect(run(60)).toBe(2);
    out(2, -1);
    expect(run(130)).toBe(1); // as near as the other one, and the first of the two
    world.cars[0].alive = true;
    expect(run(1)).toBe(0);
  });

  it('[R22] a press goes on to the next living car, or back', () => {
    const { out, run } = round();
    out(0, 1);
    out(2, 1);
    run(130);
    expect(run(1, 1)).toBe(3);
    expect(run(1, 1)).toBe(1);
    expect(run(1, -1)).toBe(3);
  });

  it('[R22] somebody who came too late looks at the others at once, and in practice everybody waits for their own car', () => {
    const late = round();
    late.world.cars[0].alive = false;
    late.world.match!.scores[0].place = -1;
    expect(late.run(2)).not.toBe(0);
    const { world, watch } = round();
    world.match = null;
    world.cars[0].alive = false;
    for (let i = 0; i < 300; i++) watch.tick(world, [], 1);
    expect(watch.eye).toBe(0);
  });
});
