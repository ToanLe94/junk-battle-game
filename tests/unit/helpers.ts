import skillsJson from '../../data/skills.json';
import { muzzleHeight } from '../../src/game/aim';
import { buildArena, type Arena, type ArenaData } from '../../src/game/arena';
import { createCar, groundSpeed, neutralInput, stepCar, type CarInput, type CarState } from '../../src/game/car';
import type { SimEvent } from '../../src/game/events';
import type { Mine } from '../../src/game/mines';
import type { Pool } from '../../src/game/pools';
import type { Projectile } from '../../src/game/projectiles';
import { nextRandom } from '../../src/game/rng';
import { buildTuning, type SkillsData, type Tuning } from '../../src/game/tuning';
import { createWorld, stepWorld, type World } from '../../src/game/world';

export const tuning = buildTuning();
/** The same rules before anybody has thought of skills for Máy Giặt. Every new car starts out like that. */
export const early = buildTuning(undefined, undefined, { ...skillsJson, kits: { ...skillsJson.kits, washingMachine: undefined } } as unknown as SkillsData);
export const track = buildArena('testTrack');
export const moon = buildArena('moon');
/** Seven floors and the bridges between them, over an abyss. */
export const jupiter = buildArena('jupiter');
/** One big rock over an abyss, cut into pieces by rivers of lava that a car can drive in, though not for long. */
export const mix = buildArena('mix');
/** A plain of ice with three pits in it: steep walls all around, and slopes that lead out. */
export const ice = buildArena('ice');
/** The same in small: two bare floors 20 m wide with a bridge between them. The one in the north is 2 m higher. */
export const rafts = buildArena('rafts', {
  name: 'rafts',
  gravity: { value: 20, min: 0, max: 100, step: 1 },
  radius: 100,
  spawn: { count: 1, radius: 0 },
  floors: Object.fromEntries(Object.entries({ south: { z: 0, height: 0 }, north: { z: 40, height: 2 } })
    .map(([name, at]) => [name, { x: 0, yaw: 0, ...at, corners: [[-10, 10], [10, 10], [10, -10], [-10, -10]] }])),
  bridges: { width: 7, thick: 0.4, rails: 1, links: [{ from: 'south', to: 'north' }] },
  bowls: [],
});

const knob = (value: number) => ({ value, min: 0, max: 100, step: 1 });
/**
 * Lava in small: land 60 m wide, and from its southern edge a river 8 m wide that ends 10 m north of the middle. One bridge over
 * it, one beach on its western bank.
 */
export const isle = buildArena('isle', {
  name: 'isle',
  gravity: { ...knob(20) },
  radius: 60,
  spawn: { radius: 20, bearings: [0] },
  bowls: [{ x: -4, z: -14, radius: 9, depth: 1.8, flat: 2.5 }],
  coast: {
    level: -2, burn: knob(10), slow: knob(0.3),
    lines: {
      outer: [[-30, -30], [-30, 30], [30, 30], [30, -30], [4, -30]], mouth: [[4, -30], [-4, -30]], bank: [[4, -30], [4, 10], [-4, 10], [-4, -30]], rest: [[-4, -30], [-30, -30]],
    },
    shore: ['outer', 'bank', 'rest'],
    rim: ['outer', 'mouth', 'rest'],
    areas: [[[-30, 30], [-4, 30], [-4, -30], [-30, -30]], [[4, 30], [30, 30], [30, -30], [4, -30]], [[-30, 30], [30, 30], [30, 10], [-30, 10]]],
  },
  solids: [{ kind: 'bridge', x: 0, z: 0, yaw: 90, width: 7, length: 10, height: 2.6, thick: 0.6, rampAngle: 24 }],
});

/** A pit in small: 12 m wide and 22 m long, around the middle, with one slope out of it in the north. */
export const quarry = buildArena('quarry', {
  name: 'quarry',
  gravity: { ...knob(20) },
  radius: 60,
  spawn: { radius: 30, bearings: [0] },
  bowls: [],
  coast: {
    level: -2.4,
    lines: { pit: [[-6, 12], [6, 12], [6, -10], [-6, -10]] },
    pits: ['pit'],
    slopes: [{ x: 0, z: 9.15, yaw: 0, width: 12, length: 5.4 }],
    areas: [[[-50, 30], [-6, 30], [-6, -30], [-50, -30]], [[6, 30], [50, 30], [50, -30], [6, -30]], [[-50, 30], [50, 30], [50, 12], [-50, 12]], [[-50, -10], [50, -10], [50, -30], [-50, -30]]],
  },
});

/** Endless flat ground, plus whatever obstacles the test needs. */
export function openField(solids: ArenaData['solids'] = [], gravity = 20): Arena {
  return buildArena('open', {
    name: 'open',
    gravity: { value: gravity, min: 0, max: 100, step: 1 },
    radius: 1e9,
    spawn: { count: 1, radius: 0 },
    bowls: [],
    solids,
  });
}
export const flat = openField();

/** One car of each class: Bồn Cầu, Lavabo, Tủ Lạnh. */
export const ONE_PER_CLASS = [0, 1, 4];
export const ALL_CARS = tuning.cars.map((_, i) => i);

export const spec = (c: CarState) => tuning.cars[c.model];

export function step(c: CarState, input: Partial<CarInput>, arena: Arena = flat): SimEvent[] {
  const events: SimEvent[] = [];
  stepCar(c, { ...neutralInput(), ...input }, arena, tuning, events);
  return events;
}

export function drive(c: CarState, input: Partial<CarInput>, seconds: number, arena: Arena = flat): CarState {
  for (let i = 0; i < Math.round(seconds * 60); i++) step(c, input, arena);
  return c;
}

export const newCar = (model: number, x = 0, z = 0, yaw = 0): CarState => createCar(0, model, tuning, x, z, yaw);

/** A car already at full speed, heading for +z. */
export const atTopSpeed = (model: number): CarState => drive(newCar(model), { throttle: 1 }, 6);

/** Seconds until `done` is true, or Infinity after `limit`. */
export function timeUntil(done: () => boolean, tick: () => void, limit = 10): number {
  for (let i = 0; i <= limit * 60; i++) {
    if (done()) return i / 60;
    tick();
  }
  return Infinity;
}

/** Ticks until `done` is true. A wait in vain ends in an error: no test goes round for ever. */
export function ticksUntil(done: () => boolean, tick: () => void, limit = 3600): number {
  let i = 0;
  for (; !done(); i++) {
    if (i === limit) throw new Error(`Not even after ${limit} ticks: ${done}`);
    tick();
  }
  return i;
}

/** Radius of the circle a car is driving, averaged over two seconds. */
export function turnRadius(c: CarState, input: () => Partial<CarInput>): number {
  const yaw = c.yaw;
  let path = 0;
  for (let i = 0; i < 120; i++) {
    step(c, input());
    path += groundSpeed(c) / 60;
  }
  return path / Math.abs(c.yaw - yaw);
}

/** A source of random numbers that gives the same sequence every run. */
export function random(seed: number): () => number {
  const s = { rngState: seed };
  return () => nextRandom(s);
}

// --- a small stage: cars driven by people on open ground ---

export type Buttons = Partial<CarInput> | undefined;

export class Stage {
  readonly world: World;
  readonly events: SimEvent[] = [];

  /** Every car: [model, x, z, yaw]. */
  constructor(cars: [model: number, x: number, z: number, yaw?: number][], private readonly arena: Arena = flat, private readonly rules: Tuning = tuning) {
    this.world = createWorld(arena, rules, 1, cars.map(([m]) => m), cars.length);
    cars.forEach(([, x, z, yaw = 0], i) => Object.assign(this.car(i), { x, z, yaw, y: 0, aimYaw: yaw }));
  }

  car(i: number): CarState {
    return this.world.cars[i];
  }

  /** Run this many ticks with the same buttons. `aim` stays where it was unless given. Returns what happened. */
  run(count: number, ...buttons: Buttons[]): SimEvent[] {
    const now: SimEvent[] = [];
    for (let i = 0; i < count; i++) {
      const inputs = this.world.cars.map((c, k) => ({ ...neutralInput(c.aimYaw, c.aimPitch), ...buttons[k] }));
      now.push(...stepWorld(this.world, inputs, this.arena, this.rules));
    }
    this.events.push(...now);
    return now;
  }

  /** Run until this is so, and return how many ticks that took. */
  until(done: () => boolean, ...buttons: Buttons[]): number {
    return ticksUntil(done, () => this.run(1, ...buttons));
  }

  /** Press a button for one tick, then let go of it for one tick. */
  tap(i: number, button: 'attack' | 'trap' | 'defense' | 'move'): SimEvent[] {
    const buttons: Buttons[] = [];
    buttons[i] = { [button]: true };
    return [...this.run(1, ...buttons), ...this.run(1)];
  }
}

// One of each kind that does nothing special, to make others from.
/** On the ground, armed and ready. */
export const PLAIN_MINE: Mine = {
  id: 99, owner: 0, x: 0, y: 0, z: 0, flying: false, vx: 0, vy: 0, vz: 0, speed: 34, size: 1, arm: 0, life: 1200, damage: 8, root: 90, reach: 1.5,
};
/** The oil of Chảo, spread out. */
export const PLAIN_POOL: Pool = { id: 98, owner: 0, model: 2, slot: 1, strong: false, x: 0, y: 0, z: 0, x2: 0, y2: 0, z2: 0, age: 30, grow: 0, rest: 0 };
export const PLAIN_SHOT: Projectile = {
  id: 97, owner: 0, model: 0, thing: -1, x: 0, y: 1, z: 0, dx: 0, dy: 0, dz: 1, speed: 120, flown: 0, left: 45, thickness: 0.3, damage: 5, push: 0,
};

/** Put a mine on the ground. */
export function lay(s: Stage, mine: Partial<Mine> = {}): Mine {
  const m: Mine = { ...PLAIN_MINE, ...mine };
  s.world.mines.push(m);
  return m;
}

/** The trap of a car model, open on the ground at this spot. */
export function pour(s: Stage, model: number, x = 0, z = 0, more: Partial<Pool> = {}): Pool {
  const p: Pool = { ...PLAIN_POOL, model, x, z, x2: x, z2: z, ...more };
  s.world.pools.push(p);
  return p;
}

/**
 * Point car `i` so that the trap it throws now opens at this spot, on ground as high as the car stands. Its shot has to come
 * down a little beyond: a trap opens 0.4 m back from there.
 */
export function aimTrapAt(s: Stage, i: number, x: number, z: number): void {
  const c = s.car(i);
  const far = Math.hypot(x - c.x, z - c.z);
  let hit = far;
  for (let k = 0; k < 20; k++) hit = far + 0.4 * Math.cos(Math.atan2(muzzleHeight(spec(c)), hit));
  aimTo(s, i, c.x + ((x - c.x) / far) * hit, c.y, c.z + ((z - c.z) / far) * hit);
}

/** Car `i` throws its trap to this spot on the ground. The stage runs until the trap has opened, and this returns it. */
export function throwTrap(s: Stage, i: number, x: number, z: number): Pool {
  const known = new Set(s.world.pools.map((p) => p.id));
  const fresh = () => s.world.pools.find((p) => !known.has(p.id));
  aimTrapAt(s, i, x, z);
  s.tap(i, 'trap');
  s.until(() => !!fresh());
  return fresh()!;
}

export const count = (events: SimEvent[], type: SimEvent['type']) => events.filter((e) => e.type === type).length;
/** Point car `i` at a place. */
export function aimTo(s: Stage, i: number, x: number, y: number, z: number): void {
  const c = s.car(i);
  c.aimYaw = Math.atan2(x - c.x, z - c.z);
  c.aimPitch = Math.atan2(y - c.y - spec(c).size.height + 0.25, Math.hypot(x - c.x, z - c.z));
}
/** Point car `i` at the middle of car `j`. */
export function aimAt(s: Stage, i: number, j: number): void {
  const { x, y, z } = s.car(j);
  aimTo(s, i, x, y + spec(s.car(j)).size.height / 2, z);
}
