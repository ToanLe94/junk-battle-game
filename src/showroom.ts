import type { Arena } from './game/arena';
import { neutralInput, setModel, type CarState } from './game/car';
import type { SimEvent } from './game/events';
import { DEG, wrapAngle } from './game/math';
import { SLOTS, type Tuning } from './game/tuning';
import { createWorld, standAt, stepWorld, type World } from './game/world';
import type { CameraRig } from './render/cameraRig';

// The car in the middle of the lobby. It stands in a world of its own, at a place in the arena where matches start, and shows its
// skills by the real rules. The match itself waits, or goes on without being drawn.

/** Where the camera is: metres behind the car as seen from the middle of the arena, how high, and what it looks at above the ground. */
const CAMERA = { away: 10.5, height: 2.5, looksAt: 1.05, fov: 36 * DEG };
/** Metres from the starting place towards the middle. There the camera has room behind it. */
const FORWARD = 9;
/** The car shows its nose and one side. */
const REST = Math.PI + 34 * DEG;
/** A car that has just been chosen turns in from here, in about so many seconds. */
const TURN_IN = { from: 70 * DEG, time: 0.22 };
/** For how long the button of each skill is held, ticks, and how far below the horizon the traps are aimed. */
const HOLD = [80, 2, 2, 2];
const LOW = -14 * DEG;
/** After so many ticks a show is over, whatever it was. */
const SHOW = 240;

export class Showroom {
  readonly world: World;
  before: CarState[];
  private readonly home: { x: number; y: number; z: number; yaw: number };
  /** How far the player has turned the car, and what is left of its turn when it came in, radians. */
  private turned = 0;
  private coming = 0;
  /** The skill that it shows, a place in SLOTS or -1, and for how many ticks it has done so. */
  private slot = -1;
  private time = 0;

  constructor(private readonly arena: Arena, private tuning: Tuning, model: number) {
    this.world = createWorld(arena, tuning, 1, [model], 1, 'still', false);
    const [{ x, z, yaw }] = arena.spawns;
    const at = { x: x + Math.sin(yaw) * FORWARD, z: z + Math.cos(yaw) * FORWARD };
    this.home = { ...at, y: standAt(arena, at.x, at.z, tuning), yaw };
    this.pin();
    this.before = [{ ...this.car }];
  }

  get car(): CarState {
    return this.world.cars[0];
  }

  /** Another car drives in. `calm`: it is simply there. */
  choose(model: number, tuning: Tuning, calm: boolean): void {
    this.tuning = tuning;
    this.stop();
    if (model === this.car.model) return;
    setModel(this.car, model, tuning);
    this.turned = 0;
    this.coming = calm ? 0 : TURN_IN.from;
  }

  /** The player turns the car by hand, radians. */
  turn(by: number): void {
    this.turned = wrapAngle(this.turned + by);
  }

  /** Show a skill, as it is or as an item makes it: `kind` is a place in KINDS, or -1. */
  use(slot: number, kind = -1): void {
    this.stop();
    Object.assign(this.car.slots[slot], kind < 0 ? {} : { boost: SHOW, kind });
    this.slot = slot;
    this.time = 0;
  }

  /** Clear the stage. */
  private stop(): void {
    const { world, car } = this;
    this.slot = -1;
    Object.assign(world, { projectiles: [], mines: [], pools: [] });
    setModel(car, car.model, this.tuning);
    for (const s of car.slots) s.boost = 0;
    car.vx = car.vy = car.vz = 0;
  }

  /** It never leaves its place, however fast its wheels turn. */
  private pin(): void {
    const { car, home } = this;
    car.x = home.x;
    car.z = home.z;
    car.yaw = home.yaw + REST + this.turned + this.coming;
    if (this.slot !== SLOTS.indexOf('move')) car.y = home.y;
  }

  tick(): SimEvent[] {
    const { world, car, slot } = this;
    this.before = [{ ...car }];
    this.coming *= Math.exp(-1 / 60 / TURN_IN.time);
    const input = { ...neutralInput(), aimYaw: car.yaw, aimPitch: slot === SLOTS.indexOf('trap') ? LOW : 0 };
    if (slot >= 0) {
      input[SLOTS[slot]] = this.time < HOLD[slot];
      this.time++;
    }
    const events = stepWorld(world, [input], this.arena, this.tuning);
    this.pin();
    if (this.slot >= 0 && this.time > SHOW) this.stop();
    return events;
  }

  /** The camera looks from the edge of the arena to its middle. */
  get rig(): CameraRig {
    const { x, y, z, yaw } = this.home;
    const { away, height, looksAt, fov } = CAMERA;
    return {
      yaw, pitch: Math.atan2(looksAt - height, away), fov, x: x - Math.sin(yaw) * away, y: y + height, z: z - Math.cos(yaw) * away,
      pivotX: x, pivotY: y + looksAt, pivotZ: z, distance: away, idle: 0,
    };
  }
}
