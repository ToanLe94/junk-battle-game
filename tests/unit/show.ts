import type { Arena } from '../../src/game/arena';
import type { SimEvent } from '../../src/game/events';
import { AURA_GAPS, AURA_OF, type AuraState } from '../../src/render/aura';
import { BattleView } from '../../src/render/battleView';
import { ahead, type CarView, type Pose } from '../../src/render/carView';
import { PLAYER_COLORS } from '../../src/render/palette';
import { Particles } from '../../src/render/particles';
import type { Puddle } from '../../src/render/puddles';
import { Stage, aimTo, aimTrapAt, flat, ticksUntil, tuning, type Buttons } from './helpers';
import { paper, type Drawn, type ShapeName } from './paper';

// A fight on a stage, and what would be on the screen of it: for the tests of what the effects look like.

/** Cars on a stage, and everything that would be drawn of their fight for the player in car `me`. */
export class Show {
  readonly stage: Stage;
  readonly particles: Particles;
  private readonly battle: BattleView;
  private readonly sheet = paper();
  readonly views: CarView[];
  /** Every time the guns or the body of car 0 were thrown back, as [recoil, press], and the same for the gun that throws its trap. */
  readonly kicks: [recoil: number, press: number][] = [];
  readonly throws: [recoil: number, press: number][] = [];
  /** How often each car has flashed white, and which have been told to go on falling. */
  readonly flashes: number[] = [];
  readonly sinking: number[] = [];

  /** `cars` is a list like the one for a stage, or a stage on which a fight is going on already. */
  constructor(cars: [model: number, x: number, z: number, yaw?: number][] | Stage, arena: Arena = flat, private readonly me = 0) {
    this.stage = cars instanceof Stage ? cars : new Stage(cars, arena);
    this.particles = new Particles(arena);
    this.battle = new BattleView(arena, this.sheet.shapes, this.particles);
    this.views = this.stage.world.cars.map((c, i) => ({
      color: PLAYER_COLORS[i % PLAYER_COLORS.length], roof: 2.2, hit: () => (this.flashes[i] = (this.flashes[i] ?? 0) + 1), land: () => undefined, sink: () => this.sinking.push(i),
      kick: (recoil: number, press = 0) => i === 0 && this.kicks.push([recoil, press]),
      throwTrap: (recoil: number, press = 0) => i === 0 && this.throws.push([recoil, press]),
      // Two barrels, 0.6 m to the left and to the right. They throw the trap as well.
      muzzles: ({ aimYaw }: { aimYaw: number }, { x, y, z }: Pose = c) =>
        [-0.6, 0.6].map((side) => ({ x: x + side * Math.cos(aimYaw), y: y + 2.7, z: z - side * Math.sin(aimYaw) })),
      thrower: () => null,
      heading: (pose: Pose) => pose.yaw,
      spot: (pose: Pose, at: [number, number, number]) => ahead(pose, at),
      over: 0,
      cut: () => 1,
      mouth: (pose: Pose) => ahead(pose, [0, 1.1, tuning.cars[c.model].size.length / 2]),
      feet: (pose: Pose) => [[-0.87, 0.5], [0.87, 0.5], [-0.87, -0.78], [0.87, -0.78]].map(([x, z]) => ({ ...ahead(pose, [x, 0, z]), r: 0.38 })),
      vents: (pose: Pose) => [-0.6, 0.6].map((side) => ahead(pose, [side, 0.72, 0.15 - tuning.cars[c.model].size.length / 2])),
    })) as unknown as CarView[];
  }

  get world() {
    return this.stage.world;
  }

  car(i: number) {
    return this.stage.car(i);
  }

  /** From now on nothing flickers, as somebody has asked for in the menu. */
  calm(): this {
    this.battle.setCalm(true);
    return this;
  }

  /** Let the fight and its picture run on. */
  run(count: number, ...buttons: Buttons[]): SimEvent[] {
    const all: SimEvent[] = [];
    for (let i = 0; i < count; i++) {
      const events = this.stage.run(1, ...buttons);
      this.particles.tick();
      this.battle.tick(this.world, events, this.views, tuning, this.me);
      all.push(...events);
    }
    return all;
  }

  tap(i: number, button: 'attack' | 'trap' | 'defense' | 'move'): SimEvent[] {
    const buttons: Buttons[] = [];
    buttons[i] = { [button]: true };
    return [...this.run(1, ...buttons), ...this.run(1)];
  }

  /** Give car `i` an item, as if it had just driven over it. */
  give(i: number, kind: number): void {
    Object.assign(this.car(i).slots[tuning.items[kind].slot], { boost: 600, kind });
  }

  /** Car `i` throws its mine at a place on the ground. Runs until it has landed. */
  throwMine(i: number, x: number, z: number): SimEvent[] {
    aimTo(this.stage, i, x, 0, z);
    const events = this.tap(i, 'trap');
    ticksUntil(() => !this.world.mines.some((m) => m.flying), () => events.push(...this.run(1)));
    return events;
  }

  /** Car `i` throws its trap: to this spot on level ground, or else right in front of its own wheels. Runs until the trap has opened there. */
  throwTrap(i: number, x?: number, z?: number): SimEvent[] {
    if (x !== undefined && z !== undefined) aimTrapAt(this.stage, i, x, z);
    else this.car(i).aimPitch = -1;
    const events = this.tap(i, 'trap');
    ticksUntil(() => events.some((e) => e.type === 'laid'), () => events.push(...this.run(1)), 120);
    return events;
  }

  /** The cars as they are drawn: between two ticks they are still on their way to where the simulation has them. */
  poses(lag = 0): Pose[] {
    return this.world.cars.map((c) => (lag ? { ...c, x: c.x - c.vx * lag, y: c.y - c.vy * lag, z: c.z - c.vz * lag } : c));
  }

  /** Everything on the screen right now, `lag` seconds before the last tick. `aim`: where the player at this screen aims by now. */
  draw(lag = 0, aim?: { yaw: number; pitch: number }): Drawn[] {
    this.lasting(lag, aim);
    this.particles.draw(this.sheet.shapes, lag);
    return [...this.sheet.drawn];
  }

  /** The same without sparks, smoke and splashes, which are gone in a moment. */
  lasting(lag = 0, aim?: { yaw: number; pitch: number }): Drawn[] {
    this.sheet.drawn.length = 0;
    this.sheet.pools.length = 0;
    this.battle.draw(this.world, this.poses(lag), this.views, tuning, this.me, lag, aim);
    return [...this.sheet.drawn];
  }

  /** The puddles and burned strips among it. */
  puddles(lag = 0): Puddle[] {
    this.draw(lag);
    return [...this.sheet.pools];
  }

  /** Copies of one shape. */
  all(shape: ShapeName): Drawn[] {
    return this.draw().filter((d) => d.shape === shape);
  }

  /** The auras around cars with boosted skills, each with what it tells the shader and its skill: those of each car from the outside in. */
  auras(): (Drawn & AuraState & { slot: number })[] {
    return this.draw().filter(isAura).map((d) => ({ ...d, ...auraOf(d) })).map((a) => ({ ...a, slot: tuning.items[a.kind].slot }))
      .sort((a, b) => a.car - b.car || AURA_GAPS[b.slot] - AURA_GAPS[a.slot]);
  }
}

export const isAura = ({ shape }: Drawn): boolean => (AURA_OF as readonly string[]).includes(shape);

/** What the shader reads out of a copy that is an aura: what `packAura` has packed into its colour. */
export function auraOf({ color: [burn, lean, kind], alpha }: Pick<Drawn, 'color' | 'alpha'>): AuraState {
  const car = Math.floor(0.5 * alpha + 0.25);
  return { burn, lean, kind, car, own: alpha - 2 * car > 0.5 };
}

/** Is it drawn less than `reach` metres from there, seen from above? */
export const near = (d: Drawn, at: { x: number; z: number }, reach: number) => Math.hypot(d.x - at.x, d.z - at.z) < reach;
/** What sticks to a car, as opposed to what lies on the ground around it. */
export const stuck = (show: Show, i: number) => show.all('splat').filter((d) => near(d, show.car(i), 1.7) && d.y > 0.3);
/** Smoke and foam: a small puff is drawn with the ball for drops, but dry. */
export const puffs = (show: Show) => show.draw().filter((d) => d.shape === 'ball' || (d.shape === 'drop' && d.alpha === 0));
/** What is drawn on and behind a car, seen from the car: x to its right, z to its nose. */
export const around = (show: Show, i: number) => {
  const { x, y, z, yaw } = show.car(i);
  return show.draw().filter((d) => near(d, { x, z }, 20)).map((d) => ({
    ...d, y: d.y - y, x: (d.x - x) * Math.cos(yaw) - (d.z - z) * Math.sin(yaw), z: (d.x - x) * Math.sin(yaw) + (d.z - z) * Math.cos(yaw),
  }));
};
