import { describe, expect, it } from 'vitest';
import { neutralInput, type CarInput } from '../../src/game/car';
import { createWorld, stepWorld } from '../../src/game/world';
import { BattleView } from '../../src/render/battleView';
import type { CarView } from '../../src/render/carView';
import { Particles } from '../../src/render/particles';
import type { Shapes } from '../../src/render/shapes';
import { track, tuning } from './helpers';

// [S7]: design/systems/skills.md, section 9. What the fight looks like is checked in the browser, what it gives away is checked here.

const TOILET = 0;
const LAVABO = 1;

/** Stand-ins for the shapes that only write down what is drawn where. */
function paper() {
  const drawn: { shape: string; x: number; z: number }[] = [];
  const names = ['ball', 'scrap', 'star', 'wall', 'bolt', 'plunger', 'shell'];
  const shapes = Object.fromEntries(names.map((shape) => [shape, { add: (x: number, _: number, z: number) => drawn.push({ shape, x, z }) }]));
  return { drawn, shapes: shapes as unknown as Shapes };
}

/** Everything drawn around car 1 while it hides, by shape. It is badly hurt, has just closed its lid, and drives and drifts all over the track. */
function aroundTheHiddenCar(me: number): string[] {
  const world = createWorld(track, tuning, 3, [LAVABO, TOILET], 2);
  const { drawn, shapes } = paper();
  const particles = new Particles();
  const battle = new BattleView(track, shapes, particles);
  const views = world.cars.map((c) => ({
    color: '#123456', kick: () => undefined, hit: () => undefined, land: () => undefined, muzzle: () => ({ x: c.x, y: c.y, z: c.z }),
  })) as unknown as CarView[];
  const near = new Set<string>();
  const car = world.cars[1];
  car.hp = 10;
  for (let i = 0; i < 9 * 60; i++) {
    const input: Partial<CarInput> = { throttle: 1, steer: Math.sin(i / 40), drift: i % 200 > 100, defense: i === 0, move: i === 0 };
    const events = stepWorld(world, [undefined, { ...neutralInput(), ...input }], track, tuning);
    particles.tick();
    battle.tick(world, events, views, tuning, me);
    drawn.length = 0;
    battle.draw(world, world.cars, views, tuning, me, 0);
    if (i > 45) particles.draw(shapes, 0); // until then the splash of going down the drain is in the air, for everybody to see
    for (const d of drawn) if (Math.hypot(d.x - car.x, d.z - car.z) < 6) near.add(d.shape);
  }
  expect(car.effects.some((e) => e.kind === 'stealth')).toBe(true);
  return [...near];
}

describe('an enemy in hiding', () => {
  it('[S7] leaves nothing on the screen: no shield, smoke, dust or water', () => {
    expect(aroundTheHiddenCar(0)).toEqual([]);
  });

  it('[S7] while the player still sees all of it on their own car', () => {
    expect(aroundTheHiddenCar(1).sort()).toEqual(['ball', 'shell', 'wall']);
  });
});
