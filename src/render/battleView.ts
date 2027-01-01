import { aimOf } from '../game/aim';
import { slickAt, solidAt, type Arena } from '../game/arena';
import type { CarState, SlotState } from '../game/car';
import { STEADY } from '../game/damage';
import { culprit, hides, strongest, type Effect } from '../game/effects';
import type { SimEvent } from '../game/events';
import { coolDown, lastIn, pressureOf, runningIn, shieldOf } from '../game/kit';
import { DT, clamp, wrapAngle } from '../game/math';
import { inPool, sourceOf } from '../game/pools';
import { hazardOf } from '../game/items';
import { isSeed, type Projectile } from '../game/projectiles';
import {
  ARMOR, ATTACK, DEFENSE, FAN, GIANT, MOVE, REPAIR, SLOTS, STRIKE, TRAP, isGold, isWeapon, powerOf, strikeBlast, strikesAll, type CarSpec, type HurlSkill, type Skill, type Tuning,
} from '../game/tuning';
import type { World } from '../game/world';
import { AURA_GAPS, AURA_OF, OUTWARDS, packAura } from './aura';
import { ahead, type CarView, type Pose } from './carView';
import { Cones, middleOf, tipOf } from './cones';
import { out, pop } from './ease';
import { Fx, UP } from './fx';
import { GEAR_SHOTS, Gear, fires, takes, weaponTip } from './gearLooks';
import { facing, lie, type Point, type Way } from './ground';
import { GRIP, LAVA, cutOpen, drawHarm, letGo, tickHarm, type Harm } from './harmLooks';
import { drawItems, explode, lands, snap, tickItems } from './itemLooks';
import { MINE, kitOf } from './kits';
import { CAR, CLOUD, DUST, KIND_COLORS, SHIELD, SMOKE, SOOT, SPARK, rgb, type Rgb } from './palette';
import type { Particles } from './particles';
import { Pen } from './pen';
import { Powers } from './powerLooks';
import type { Shapes } from './shapes';
import { Shots } from './shots';
import { SINKS, fell, sunk } from './sinking';
import { drawPressure, leak, type Lit, type SkillLook, type Stand } from './skillKit';
import { LOOKS } from './smashes';
import { THING_RADIUS } from './things';
import { Traps, isTrapEvent } from './traps';

// What there is to see of a fight, read from the simulation: hits, giant things, shields and moves, and what shots leave on a car.
// The rest has files of its own: shots.ts, cones.ts, traps.ts, itemLooks.ts, powerLooks.ts, gearLooks.ts and harmLooks.ts. How the skills
// of each car look is in kits/*.ts (design/systems/effects.md).

const PLAIN: Rgb = [1, 1, 1];
/** Below this share of its health a car starts to smoke. */
const WORN = 0.35;
/** A giant thing sits on the roof this small, and has grown up after this many metres. */
const LOADED = 0.36;
const GROWN = 5;
/** The rings of one that only does something to the car it hits still get this far, metres. */
const SMASH = 2.6;
/** What a shot leaves on a car stays this many seconds, and a car carries no more than this many. */
const STAIN_LIFE = 1.5;
const STAINS = 5;
/** A shield is lit for so many seconds where it has stopped something. */
const LIT = 0.3;
/** A car that is hurt a little many times a second flashes only after so many seconds, and so does a shield. */
const STROBE = 0.4;
/** No more shots than this are laid out on the roof. */
const HAND = 9;
/** What a crystal is made of, and the snow that flies off it. On slick ice a car that slides sideways faster than this (m/s) throws up what is left of that. */
const SHARDS = ['#b9f6f6', '#4fd3e4', '#ad74ea', '#dff6fc', '#8783f0'];
const SNOW = ['#f4fbff', '#d5edf7'];
const SKID = 2.5;
/** How much of its pressure shows at a gun that is about to let go of a cone, before anybody has pressed the button. */
const PRIMED = 0.18;
/**
 * The auras around a car with boosted skills: how many times as high as the car they rise (how far outside it they lie is AURA_GAPS). The player's `own` are lower, to see past them. They flare up to
 * `flare` times that when an item is picked up, for `flareTime` seconds, and gutter for the last `dying` ticks.
 */
const AURA = { high: 1.15, own: 0.95, flare: 1.5, flareTime: 0.7, dying: 120 };

/** A blot on a car, in the car's own directions: x to its right, z to its nose. */
interface Stain extends Point {
  /** Which way it faces. */
  out: Way;
  /** When it got there, on the clock of this view. */
  born: number;
  size: number;
  color: Rgb;
  roll: number;
}

type Of<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;

/** How big the plunger is that has just taken hold of a car, times the ordinary one: with an item it holds on for longer than that one ever does. */
function plungerOf({ time }: Effect, holder: CarSpec | undefined): number {
  const [plain, giant] = [holder?.kit?.[TRAP], holder?.boosted[TRAP]];
  return plain?.template === 'mine' && giant?.template === 'mine' && time > plain.root ? giant.size ?? 1 : 1;
}

/** How long the pressure of a skill rises before it lets go, ticks. */
const windupOf = (skill: Skill | null): number => (skill && 'windup' in skill ? skill.windup ?? 0 : 0);

export class BattleView {
  private readonly fx: Fx;
  private readonly pen: Pen;
  private readonly shots = new Shots();
  private readonly cones: Cones;
  private readonly traps: Traps;
  private readonly powers: Powers;
  private readonly gear: Gear;
  /** The shots that open a trap, by their id: what ends does not say that it was one. */
  private readonly seeds = new Set<number>();
  /** Where the shield of each car has just stopped something, and how many seconds that stays lit. */
  private readonly lit: { turn: number; up: number; time: number }[] = [];
  /** On which sides the shield of each car has gone off since it came up, and when, on the clock of this view. */
  private readonly pops: { turn: number; at: number }[][] = [];
  /** What sticks to each car. */
  private stains: Stain[][] = [];
  /** What holds the wheels of each car, since the last tick at least: the id of a car or of a trap from the sky, and when it got hold of them. */
  private readonly held: ({ by: string; color: string; at: number; big: number } | null)[] = [];
  /** Whose trap or trail each car slides on. */
  private readonly slick: (string | null)[] = [];
  /** Cars whose pressure rose a tick ago, before they take off. */
  private readonly rising: boolean[] = [];
  /** When each car and each shield last flashed because of something that never stops, on the clock of this view. */
  private readonly flashed: number[] = [];
  private readonly rung: number[] = [];
  /** The car whose volley is leaving its guns on this tick, or -1. */
  private volley = -1;
  /** When each car last picked something up, on the clock of this view. */
  private readonly fuelled: number[] = [];
  /** A shot that has run into a car and waits to hear whether it hurt. */
  private struck: Of<'hit'> | null = null;
  /** Where cars that fell off the arena get into the clouds, and in how many seconds. */
  private sinking: (Point & { left: number })[] = [];
  private time = 0;

  constructor(private readonly arena: Arena, private readonly shapes: Shapes, particles: Particles) {
    this.fx = new Fx(arena, particles);
    this.pen = new Pen(arena, shapes);
    this.cones = new Cones(this.pen, this.fx, arena);
    this.traps = new Traps(this.pen, this.fx);
    this.powers = new Powers(this.pen, this.fx);
    this.gear = new Gear(this.pen, this.fx, arena);
  }

  /** Nothing is to flicker. */
  setCalm(on: boolean): void {
    this.powers.calm = on;
  }

  /** Call once per tick. `cars` belong to `world.cars` with the same index. */
  tick(world: World, events: SimEvent[], views: CarView[], tuning: Tuning, me: number): void {
    this.time += DT;
    this.volley = -1;
    for (const l of this.lit) if (l) l.time = Math.max(0, l.time - DT);
    const standOf = (i: number): Stand => ({ c: world.cars[i], pose: world.cars[i], spec: tuning.cars[world.cars[i].model], view: views[i], now: this.time, own: i === me });
    for (const c of world.cars) this.trail(c, world, standOf(c.id), tuning);
    for (const p of world.projectiles) {
      if (isSeed(p)) this.seeds.add(p.id);
      if (p.thing >= 0) LOOKS[tuning.cars[p.thing].id].trail(this.fx, p);
      else this.shotOf(p.id, p.model, tuning, p.thing)?.trail(this.fx, p, world.tick + p.id);
    }
    for (const e of events) this.react(e, events, world, views, tuning, me, standOf);
    if (this.struck) this.land(this.struck, false, world, views, tuning); // the car was out of health already
    for (const id of this.seeds) if (!world.projectiles.some((p) => p.id === id)) this.seeds.delete(id);
    this.cones.tick(world, standOf, tuning, this.time);
    this.traps.tick(world, views, tuning, me, this.time);
    this.powers.tick(this.time);
    this.gear.tick(this.time);
    tickItems(this.fx, world.items, world.cars[me], tuning, this.time, world.tick);
    this.shots.tick(world);
    this.watchGrips(world, views, tuning, standOf);
    this.sinking = this.sinking.filter((at) => {
      at.left -= DT;
      if (at.left <= 0) this.plunge(at);
      return at.left > 0;
    });
  }

  /**
   * `poses` are the cars as they are drawn this frame, `lag` how many seconds the picture is behind the last tick. `aim` is where
   * the player at this screen aims right now.
   */
  draw(world: World, poses: Pose[], views: CarView[], tuning: Tuning, me: number, lag: number, aim?: { yaw: number; pitch: number }): void {
    const now = this.time - lag;
    this.shots.draw(this.shapes, world, views, tuning, now, lag);
    for (const p of world.projectiles) if (p.thing >= 0) this.drawThing(p, tuning.cars[p.thing].id, lag);
    this.traps.draw(world, poses, views, tuning, me, this.time, lag);
    drawItems(this.pen, world.items, poses[me], tuning, now, lag);
    this.powers.draw(now);
    this.gear.draw(now);
    world.cars.forEach((c, i) => {
      const stand = { c, pose: poses[i], spec: tuning.cars[c.model], view: views[i], now, own: i === me };
      this.cones.draw(stand, i === me ? aim : undefined);
      if (!c.alive) return;
      this.drawSkills(stand, tuning, lag);
      drawHarm(this.pen, stand, this.harmOf(c, world, tuning));
      this.powers.drawOn(stand, tuning, lag);
      // Of a car that hides, what it does can be seen, and what holds it. What it has and what sticks to it cannot.
      if (hides(c, i === me)) return;
      this.drawBoosts(stand, tuning, lag);
      this.gear.drawOn(i === me && aim ? { ...stand, c: { ...c, aimYaw: aim.yaw, aimPitch: aim.pitch } } : stand, world.cars, poses, tuning, lag);
      this.drawStains(i, poses[i], views[i], lag);
    });
  }

  private shotOf(id: number, model: number, tuning: Tuning, thing = -1) {
    const gear = GEAR_SHOTS[thing];
    if (gear) return gear;
    const kit = kitOf(tuning.cars[model].id);
    return this.seeds.has(id) ? kit.seed : kit.shot;
  }

  // --- every frame ---

  private drawThing(p: Projectile, id: string, lag: number): void {
    const flown = Math.max(0, p.flown - p.speed * lag);
    const back = p.flown - flown;
    const s = LOADED + (p.thickness / THING_RADIUS - LOADED) * Math.min(1, flown / GROWN);
    const { flight } = LOOKS[id];
    const yaw = Math.atan2(p.dx, p.dz);
    this.shapes.things[id].add(
      p.x - p.dx * back, p.y - p.dy * back, p.z - p.dz * back, s, s, s, PLAIN, 1,
      flight === 'flat' ? flown * 0.45 : yaw, flight === 'flat' ? 0.3 : flight === 'ahead' ? Math.asin(clamp(p.dy, -1, 1)) : flown * -0.2,
      flight === 'ahead' ? 0.35 * Math.sin(flown * 0.5) : 0,
    );
  }

  private litOn(car: number): Lit | null {
    const l = this.lit[car];
    return l?.time > 0 ? { turn: l.turn, up: l.up, glow: l.time / LIT } : null;
  }

  /** What a car has around it, and what carries it along. */
  private drawSkills(s: Stand, tuning: Tuning, lag: number): void {
    const { c, view, pose, now } = s;
    const { defense, move } = kitOf(s.spec.id);
    const strongIn = (slot: number) => (c.slots[slot].strong >= 0 ? 1 : 0);
    const since = (slot: number, skill: Skill) => Math.max(0, (c.slots[slot].active - windupOf(skill)) * DT - lag);

    const shield = runningIn(c, DEFENSE, tuning);
    const effect = strongest(c, 'shield') ?? strongest(c, 'invulnerable');
    if (shield && effect) {
      const pops = (this.pops[c.id] ?? []).map(({ turn, at }) => ({ turn, ago: now - at }));
      defense[strongIn(DEFENSE)].draw(this.pen, s, { since: since(DEFENSE, shield), left: effect.time * DT + lag, amount: effect.amount, skill: shield, lit: this.litOn(c.id), pops });
    }

    // What a driver builds up before it lets go: at the end of the gun, and at the exhausts
    const [gun, engine] = [pressureOf(c, ATTACK, tuning), pressureOf(c, MOVE, tuning)];
    if (gun !== null && fires(c)) this.gear.drawAim(s, tuning, gun);
    else if (gun !== null) drawPressure(this.pen, [tipOf(view, c, pose)], gun, now, '#ffffff', view.color);
    if (engine !== null) return drawPressure(this.pen, view.vents(pose), engine, now, '#ffffff', view.color);
    const skill = runningIn(c, MOVE, tuning);
    if (!skill) return;
    const age = since(MOVE, skill);
    // A leap lasts until the car is down again, and nobody knows when that is.
    const left = skill.template !== 'leap' && 'duration' in skill ? (skill.duration ?? 0) * DT - age : Infinity;
    move[strongIn(MOVE)].draw(this.pen, s, { since: age, left, amount: 0, skill, lit: null, pops: [] });
  }

  /** Who did what to a car. The same harm looks different from every car. */
  private harmOf(c: CarState, world: World, tuning: Tuning): Harm {
    const by = culprit(c, 'slow', world.cars);
    const grip = this.held[c.id];
    return {
      root: grip?.by, holder: grip?.color ?? GRIP, since: grip ? this.time - grip.at : 0, big: grip?.big,
      slow: strongest(c, 'burn')?.by === -1 ? LAVA : tuning.cars[by]?.id, slick: this.slick[c.id] ?? null,
    };
  }

  /** What an item does to a skill can be seen by everybody: the aura of that skill around the car, what will be fired next over the roof, and what it moves with. */
  private drawBoosts(s: Stand, tuning: Tuning, lag: number): void {
    const { c, pose, view, spec, own } = s;
    if (c.slots.some((s) => s.boost > 0)) {
      const since = this.time - lag - (this.fuelled[c.id] ?? -Infinity);
      const flare = 1 + (AURA.flare - 1) * (1 - out(since / AURA.flareTime));
      const { width, height, length } = spec.size;
      const at = { x: pose.x, y: pose.y + 0.06, z: pose.z };
      const ground = lie(this.arena, at, spec.radius + Math.max(...AURA_GAPS));
      const lean = clamp((c.vx * Math.sin(pose.yaw) + c.vz * Math.cos(pose.yaw)) / spec.topSpeed, 0, 1); // the wind of driving
      for (const slot of OUTWARDS) { // copies of one shape are drawn in the order they are added
        const { boost, kind } = c.slots[slot];
        if (boost === 0) continue;
        const left = clamp((boost + lag / DT) / AURA.dying, 0, 1);
        const burn = left === 1 ? flare : (0.3 + 0.7 * left) * ((this.time * 5) % 1 < 0.45 ? 0.45 : 1); // nearly over
        const { color, alpha } = packAura({ burn, lean, kind, car: c.id, own });
        this.shapes[AURA_OF[slot]].add(
          at.x, ground.y, at.z, width / 2 + AURA_GAPS[slot], height * (own ? AURA.own : AURA.high) * flare, length / 2 + AURA_GAPS[slot],
          color, alpha, ground.yaw, ground.pitch, pose.yaw - ground.yaw,
        );
      }
    }
    const readyIn = ({ kind, wait }: SlotState) => 1 - clamp(wait / coolDown(c, spec.boosted[kind], tuning), 0, 1);
    const move = c.slots[MOVE];
    if (move.boost > 0 && move.active === 0) kitOf(spec.id).loaded?.(this.pen, s, readyIn(move));
    const { boost, kind, active } = c.slots[ATTACK];
    if (boost === 0) return;
    const skill = spec.boosted[kind];
    const ready = readyIn(c.slots[ATTACK]);
    if (skill.template === 'hurl') {
      const k = LOADED * (0.25 + 0.75 * ready) * (ready === 1 ? 1 + 0.06 * Math.sin(this.time * 12) : 1);
      const over = view.spot(pose, [0, view.roof + 1.25 * k, 0]);
      this.shapes.things[spec.id].add(over.x, over.y, over.z, k, k, k, PLAIN, 1, c.aimYaw, view.over);
    } else if (skill.template === 'cone') {
      if (ready === 1 && active === 0) drawPressure(this.pen, [tipOf(view, c, pose)], PRIMED, this.time - lag, '#ffffff', KIND_COLORS[FAN]);
    } else if (skill.template === 'gun') {
      // One for each shot, side by side like a hand of cards. After a volley they come back one by one.
      const shots = Math.min(HAND, skill.shots);
      const { rest } = kitOf(spec.id).shot;
      for (let i = 0; i < shots; i++) {
        const k = pop(clamp(ready * shots - i, 0, 1));
        if (k === 0) continue;
        const side = shots > 1 ? (2 * i) / (shots - 1) - 1 : 0;
        const a = c.aimYaw + side * 1.25;
        const hop = ready === 1 ? 0.07 * Math.sin(this.time * 9 - i * 0.9) : 0;
        const way = a - view.heading(pose);
        rest?.(this.shapes, view.spot(pose, [1.1 * Math.sin(way), view.roof + 0.62 + hop, 1.1 * Math.cos(way)]), 0.42 * k, a, rgb(view.color));
      }
    }
  }

  /** What shots have left on a car goes where the car goes, runs down it and shrinks away. */
  private drawStains(car: number, pose: Pose, view: CarView, lag: number): void {
    const stains = this.stains[car];
    if (!stains?.length) return;
    for (const s of stains) {
      const age = this.time - lag - s.born;
      if (age < 0 || age >= STAIN_LIFE) continue;
      const size = s.size * pop(age / 0.08) * Math.min(1, (STAIN_LIFE - age) / 0.4);
      const y = s.y - 0.22 * age * age;
      const [at, away] = [view.spot(pose, [s.x, y, s.z]), view.spot(pose, [s.x + s.out.x, y + s.out.y, s.z + s.out.z])];
      const { yaw, pitch } = facing({ x: away.x - at.x, y: away.y - at.y, z: away.z - at.z });
      this.shapes.splat.add(at.x, at.y, at.z, size, size, size, s.color, 1, yaw, pitch, s.roll);
    }
  }

  // --- every tick ---

  /** What a car leaves behind while it drives. */
  private trail(c: CarState, world: World, stand: Stand, tuning: Tuning): void {
    if (!c.alive) return;
    const { fx } = this;
    const { view, spec } = stand;
    const { color } = view;
    const { size, hp } = spec;
    const turn = world.tick + c.id;
    const at = (lx: number, y: number, lz: number): Point => ahead(c, [lx, y, lz]);

    this.runSkills(c, stand, tuning, turn);

    // Sliding on for longer than a bump takes: there is something under the wheels.
    if (c.slipTime <= tuning.ticks.bumpSlip) this.slick[c.id] = null;
    else {
      const under = world.pools.find((p) => p.owner !== c.id && sourceOf(p, tuning).slip && inPool(p, c, tuning));
      if (under) this.slick[c.id] = tuning.cars[under.model].id;
      else this.slick[c.id] ??= tuning.cars[culprit(c, 'spin', world.cars)]?.id ?? '';
    }
    tickHarm(fx, stand, this.harmOf(c, world, tuning), turn);
    this.powers.tickOn(stand, this.time, turn);
    this.gear.tickOn(stand, tuning, turn);
    if (hides(c, stand.own)) return; // no smoke gives it away
    if (c.grounded && turn % 2 === 0) {
      const aside = Math.abs(c.vx * Math.cos(c.yaw) - c.vz * Math.sin(c.yaw));
      if (aside > SKID && slickAt(this.arena, c.x, c.z, c.y)) {
        for (const side of [-1, 1]) {
          fx.add('smoke', {
            ...at(side * size.width * 0.42, 0.2, -size.length * 0.36), vx: c.vx * 0.6 + fx.random(-1, 1), vy: fx.random(0.8, 2), vz: c.vz * 0.6 + fx.random(-1, 1),
            size: fx.random(0.3, 0.3 + 0.06 * Math.min(aside, 9)), life: fx.random(0.25, 0.45), color: fx.pick(SNOW),
          });
        }
      }
      for (const side of c.drifting ? [-1, 1] : []) {
        fx.add('smoke', {
          ...at(side * size.width * 0.42, 0.25, -size.length * 0.38),
          vx: c.vx * 0.25 + fx.random(-1, 1), vy: fx.random(0.6, 1.8), vz: c.vz * 0.25 + fx.random(-1, 1),
          size: fx.random(0.6, 1.1), life: fx.random(0.3, 0.55), color: c.charge >= tuning.ticks.driftCharge ? color : SMOKE,
        });
      }
      for (const side of c.boostTime > 0 ? [-1, 1] : []) {
        fx.add('smoke', {
          ...at(side * size.width * 0.2, 0.75, -size.length / 2 - 0.2), vx: c.vx * 0.55, vy: 0.3, vz: c.vz * 0.55,
          size: fx.random(0.45, 0.7), life: fx.random(0.16, 0.26), color,
        });
      }
    }
    if (c.hp < WORN * hp && turn % 7 === 0) {
      fx.add('smoke', {
        ...at(fx.random(-0.3, 0.3), size.height * 0.75, -0.3), vx: c.vx * 0.3, vy: fx.random(2, 3.4), vz: c.vz * 0.3,
        size: fx.random(0.7, 1.2), life: fx.random(0.6, 1), color: SOOT,
      });
    }
  }

  /** What the skills of a car leave behind that last a while. */
  private runSkills(c: CarState, stand: Stand, tuning: Tuning, turn: number): void {
    const { fx } = this;
    if (runningIn(c, DEFENSE, tuning)) this.lookIn(c, DEFENSE, tuning)?.runs?.(fx, stand, turn);
    const [gun, engine] = [pressureOf(c, ATTACK, tuning), pressureOf(c, MOVE, tuning)];
    if (gun !== null) leak(fx, [fires(c) ? weaponTip(stand.view, c) : tipOf(stand.view, c)], gun, turn, fires(c) ? '#ff2f3e' : stand.view.color);
    if (engine !== null) leak(fx, stand.view.vents(c), engine, turn, stand.view.color);
    else if (runningIn(c, MOVE, tuning)) {
      const look = this.lookIn(c, MOVE, tuning);
      // The pressure is up: now it takes off.
      if (this.rising[c.id]) {
        look?.begins(fx, stand);
        this.surge(c, tuning);
      }
      look?.runs?.(fx, stand, turn);
    }
    this.rising[c.id] = engine !== null;
  }

  /** What the skill used last in a slot looks like, if it is one that lasts a while. A cone has a look of another kind (cones.ts). */
  private lookIn(c: CarState, slot: number, tuning: Tuning): SkillLook | undefined {
    const { defense, move } = kitOf(tuning.cars[c.model].id);
    const strong = c.slots[slot].strong >= 0 ? 1 : 0;
    return slot === DEFENSE ? defense[strong] : slot === MOVE ? move[strong] : undefined;
  }

  /** What holds the wheels of a car is shown as long as it does, and lets go with a pop. */
  private watchGrips(world: World, views: CarView[], tuning: Tuning, standOf: (i: number) => Stand): void {
    for (const c of world.cars) {
      const root = c.alive ? strongest(c, 'root') : undefined;
      const was = this.held[c.id];
      if (was && !root && c.alive) letGo(this.fx, standOf(c.id), was.by, was.color, was.big);
      const trap = root && (hazardOf(root.amount, tuning) ?? powerOf(root.amount, tuning));
      const holder = tuning.cars[culprit(c, 'root', world.cars)];
      const by = trap ? trap.id : holder?.id ?? '';
      const color = trap ? KIND_COLORS[root.amount] : views[root?.by ?? -1]?.color ?? GRIP;
      const goesOn = was?.by === by;
      this.held[c.id] = root ? { by, color, at: goesOn ? was.at : this.time, big: goesOn ? was.big : trap ? 1 : plungerOf(root, holder) } : null;
    }
  }

  private react(e: SimEvent, events: SimEvent[], world: World, views: CarView[], tuning: Tuning, me: number, standOf: (i: number) => Stand): void {
    const { fx } = this;
    const { cars } = world;
    if (isTrapEvent(e)) return this.traps.react(e, world, views, tuning, this.time);
    switch (e.type) {
      case 'sown':
        this.sow(e, world, views[e.car], tuning);
        break;
      case 'land': {
        views[e.car].land(e.speed);
        // A leap ends with a bang.
        const c = cars[e.car];
        const leapt = lastIn(c, MOVE, tuning)?.template === 'leap'
          && (c.slots[MOVE].active > 0 || events.some((o) => o.type === 'skill' && o.car === e.car && o.slot === MOVE && !o.on));
        if (leapt) this.lookIn(c, MOVE, tuning)?.lands?.(fx, standOf(e.car), e.speed);
        else if (e.speed > 5) fx.burst('smoke', c, 10, [DUST], { speed: 4, height: 0.2 });
        break;
      }
      case 'bump':
        fx.burst('smoke', e, Math.min(16, 4 + e.speed / 2), ['#fff1c4'], { speed: 5 });
        if (e.speed > tuning.handling.ramMinSpeed) fx.flash(e, 1.6 + e.speed * 0.08, SPARK);
        break;
      case 'wall': {
        const c = cars[e.car];
        const r = tuning.cars[c.model].radius;
        fx.burst('smoke', { x: c.x - e.nx * r, y: c.y + 0.8, z: c.z - e.nz * r }, Math.min(10, e.speed / 2), [DUST], { speed: 3 });
        break;
      }
      case 'unstick':
        fx.burst('smoke', cars[e.car], 18, [SMOKE], { speed: 5, height: 0.8 });
        break;
      case 'shot':
        this.muzzle(world, e, views[e.car], tuning);
        break;
      case 'spark': {
        const away = fx.surface(e, { x: e.dx, y: e.dy, z: e.dz });
        this.shotOf(e.shot, e.model, tuning, e.thing)?.hitWall(fx, { ...e, id: e.shot }, away);
        const solid = solidAt(this.arena, e.x, e.y, e.z);
        if (solid && this.arena.crystals.all.some(({ thing }) => thing === solid.thing)) fx.spray('splinter', e, away, 3, SHARDS, { speed: 6, up: 3, size: 0.5, life: 0.6 });
        break;
      }
      case 'shattered':
        this.shatter(e);
        break;
      case 'spent':
        this.shotOf(e.shot, e.model, tuning, e.thing)?.spent(fx, { ...e, id: e.shot }, { x: e.dx, y: e.dy, z: e.dz });
        break;
      case 'hit':
        if (this.struck) this.land(this.struck, false, world, views, tuning);
        this.struck = e;
        break;
      case 'smash': {
        const from = cars[e.by];
        const far = Math.hypot(e.x - from.x, e.z - from.z) || 1;
        const { id, boosted } = tuning.cars[e.thing];
        const reach = Math.max((boosted[GIANT] as HurlSkill).blast.area, SMASH);
        LOOKS[id].smash(fx, e, { x: e.x, y: fx.floor(e), z: e.z }, { x: (e.x - from.x) / far, y: 0, z: (e.z - from.z) / far }, reach);
        break;
      }
      // What a shield does to a shot
      case 'mirrored':
        this.shots.deflected(e.shot);
        this.traps.mirrored(e.shot, world, tuning, this.time);
        this.ring(e.car, e, standOf, tuning);
        break;
      case 'glanced':
        this.shots.deflected(e.shot);
        this.ring(e.car, e, standOf, tuning);
        break;
      case 'stopped': {
        const away = this.awayFrom(cars[e.car], e, tuning);
        this.ring(e.car, e, standOf, tuning);
        if (this.traps.flies(e.shot)) MINE.breaks(fx, e, 1, views[e.by].color);
        else this.shotOf(e.shot, e.model, tuning, e.thing)?.blocked(fx, { ...e, id: e.shot }, away);
        break;
      }
      case 'hurt':
        if (e.how === 'fall') break; // see `knockout`
        this.wound(e, cars[e.car], standOf, tuning);
        if (!STEADY.has(e.how) && shieldOf(cars[e.car], tuning)?.cut) this.ring(e.car, e, standOf, tuning); // it has taken a share of that
        if ((e.how === 'shot' || e.how === 'disc') && this.struck?.car === e.car) this.land(this.struck, false, world, views, tuning);
        if (e.how === 'stab') cutOpen(fx, e, views[e.car].color);
        if (e.how !== 'mine' && e.how !== 'blast' && e.how !== 'bomb' && e.how !== 'rocket' && e.how !== 'orbit' && e.how !== 'laser') break; // the rest is on screen already
        fx.flash(e, 1.5, '#ff8a5c', 0.12);
        fx.burst('scrap', e, 4, [views[e.car].color, CAR.porcelain, CAR.metalLight], { speed: 5, up: 5, size: 0.2, life: 0.5 });
        break;
      case 'blocked':
        if (this.struck?.car === e.car) this.land(this.struck, true, world, views, tuning);
        if (runningIn(cars[e.car], DEFENSE, tuning)) this.ring(e.car, e, standOf, tuning);
        else {
          fx.flash(e, 1.4, SHIELD, 0.12);
          fx.hoop(e, 1.5, SHIELD, 0.25, this.awayFrom(cars[e.car], e, tuning));
          fx.burst('scrap', e, 3, [SHIELD], { speed: 6, up: 3, size: 0.13, life: 0.3 });
        }
        break;
      case 'absorbed':
        if (this.struck?.car === e.car) this.land(this.struck, true, world, views, tuning);
        this.ring(e.car, e, standOf, tuning);
        break;
      case 'blast': {
        const c = cars[e.car];
        if (e.slot === 'defense') (this.pops[e.car] ??= []).push({ turn: wrapAngle(Math.atan2(e.x - c.x, e.z - c.z) - c.yaw), at: this.time });
        kitOf(tuning.cars[e.model].id).blasts?.[e.slot]?.(fx, e, e.reach, !runningIn(c, SLOTS.indexOf(e.slot), tuning), this.awayFrom(c, e, tuning));
        break;
      }
      case 'tossed': {
        // What is around a car has thrown another one out: it lights up on that side, and the car flies off in a spray of what it is made of.
        const from = cars[e.by];
        const far = Math.hypot(e.x - from.x, e.z - from.z) || 1;
        const way = { x: (e.x - from.x) / far, y: 0, z: (e.z - from.z) / far };
        this.ring(e.by, e, standOf, tuning);
        const toss = kitOf(tuning.cars[from.model].id).tosses;
        if (toss) toss(fx, e, way);
        else {
          fx.flash(e, 3, '#ffffff', 0.08);
          fx.hoop(e, 2.4, '#ffffff', 0.25, way);
        }
        break;
      }
      case 'held':
        fx.flash({ x: e.x, y: e.y + 0.8, z: e.z }, 2, '#ffffff', 0.08);
        fx.hoop({ x: e.x, y: e.y + 0.1, z: e.z }, 2.6, '#ffffff', 0.26);
        fx.hoop({ x: e.x, y: e.y + 0.12, z: e.z }, 2, views[e.by].color, 0.4);
        kitOf(tuning.cars[cars[e.by].model].id).holds?.(fx, e);
        break;
      case 'caught':
        fx.flash({ x: e.x, y: e.y + 0.8, z: e.z }, 2, '#ffffff', 0.08);
        fx.hoop({ x: e.x, y: e.y + 0.1, z: e.z }, 2.6, '#ffffff', 0.26);
        fx.hoop({ x: e.x, y: e.y + 0.12, z: e.z }, 2, views[e.by].color, 0.4);
        break;
      case 'landed':
        lands(fx, e, e.kind, tuning);
        break;
      case 'boom':
        explode(fx, e, (hazardOf(e.kind, tuning)?.blast ?? strikeBlast(e.kind, tuning)!).area);
        if (e.kind === STRIKE) { // it was 2 m of scrap
          fx.column(e, 3, 34, '#ffb13d', 0.5);
          fx.burst('scrap', { x: e.x, y: e.y + 1, z: e.z }, 30, [CAR.metalLight, CAR.metal, '#eef2fb', '#3b6fe0', '#b9632c'], { speed: 17, up: 19, size: 1, life: 1.9 });
        }
        break;
      case 'bounced':
        this.shots.deflected(e.shot);
        this.gear.bounced(e);
        break;
      case 'beam':
        this.gear.fired(e, standOf(e.car), this.time);
        break;
      case 'called':
        this.gear.called(weaponTip(views[e.car], cars[e.car]));
        break;
      case 'revived':
        this.stains[e.car] = [];
        this.gear.revived(e, e.car === me);
        break;
      case 'swapped':
        for (const i of [e.car, e.by]) {
          this.stains[i] = [];
          this.gear.swapped(cars[i], i === me);
        }
        break;
      case 'snared':
        snap(fx, e, e.kind, e.held, tuning);
        break;
      case 'taken': {
        const { x, y, z } = cars[e.car];
        const color = KIND_COLORS[e.kind];
        const grand = strikesAll(e.kind) || isGold(e.kind);
        if (e.kind === REPAIR || e.kind === ARMOR || isWeapon(e.kind)) {
          // A smaller thing: no fire, and no light in the sky
          fx.flash({ x: e.x, y: e.y + 1, z: e.z }, 2, '#ffffff', 0.12);
          fx.hoop({ x, y: y + 0.1, z }, 4, color, 0.4);
          takes(fx, standOf(e.car), color, e.kind === REPAIR ? 16 : 9);
          break;
        }
        // Power up: the fire flares, a wave runs over the ground, and the others see light shoot into the sky.
        this.fuelled[e.car] = this.time;
        fx.flash({ x: e.x, y: e.y + 1.2, z: e.z }, 3, '#ffffff', 0.14);
        if (e.car !== me) fx.column({ x, y, z }, 2.6, 16, color, 0.45);
        fx.hoop({ x, y: y + 0.08, z }, 6.5, '#ffffff', 0.32);
        fx.hoop({ x, y: y + 0.1, z }, 5, color, 0.5);
        fx.burst('scrap', { x, y: y + 0.2, z }, 8, [DUST, SOOT], { speed: 6, up: 9, size: 0.24, life: 0.7 });
        fx.glints({ x, y: y + 1, z }, 14, [color, '#ffffff'], { reach: 2.6, size: 1, life: 0.5 });
        if (!grand) break;
        // It reaches out to everybody else, or all of them should know.
        fx.ring({ x, y, z }, 16, color, 1.4, 0.6);
        fx.hoop({ x, y: y + 0.12, z }, 20, color, 0.7);
        break;
      }
      case 'struck':
        this.powers.struck(e, standOf(e.car), cars[me], this.time);
        break;
      case 'skill': {
        const c = cars[e.car];
        const look = this.lookIn(c, e.slot, tuning);
        if (e.slot === DEFENSE && e.on) this.pops[e.car] = [];
        if (!look) break;
        if (!e.on) look.ends(fx, standOf(e.car));
        else if (windupOf(lastIn(c, e.slot, tuning)) === 0) { // otherwise its pressure has to rise first
          look.begins(fx, standOf(e.car));
          if (e.slot === MOVE) this.surge(c, tuning);
        }
        break;
      }
      case 'slam': {
        const from = cars[e.by];
        const far = Math.hypot(e.x - from.x, e.z - from.z) || 1;
        kitOf(tuning.cars[from.model].id).slams?.(fx, e, { x: (e.x - from.x) / far, y: 0, z: (e.z - from.z) / far });
        break;
      }
      case 'knockout': {
        const { color } = views[e.car];
        if (!fell(e.car, events)) {
          this.explode(e, color);
          break;
        }
        // It is still there for a moment, for whoever looks after it. The others see its light shoot up over the edge.
        views[e.car].sink();
        this.sinking.push({ x: e.x, y: e.y - sunk(this.arena, tuning, SINKS), z: e.z, left: SINKS });
        if (e.car !== me) fx.column({ x: e.x, y: -3, z: e.z }, 2.6, 16, color, 0.8);
        break;
      }
      case 'respawn': {
        const { x, y, z } = cars[e.car];
        const { color } = views[e.car];
        this.stains[e.car] = []; // it comes back clean, however soon
        this.slick[e.car] = null;
        fx.ring({ x, y, z }, 4, color, 0.8, 0.45);
        if (e.car !== me) fx.column({ x, y, z }, 2.2, 14, color, 0.7);
        break;
      }
    }
  }

  /** A move that an item makes stronger begins with one ring more, in the colour of the item. */
  private surge(c: CarState, tuning: Tuning): void {
    const { strong } = c.slots[MOVE];
    if (strong >= 0) this.fx.hoop({ x: c.x, y: c.y + 0.1, z: c.z }, tuning.cars[c.model].radius * 4.2, KIND_COLORS[strong], 0.45);
  }

  /** The shield of a car has stopped something: it lights up there. What never stops makes it ring now and then. */
  private ring(car: number, at: Point, standOf: (i: number) => Stand, tuning: Tuning): void {
    const stand = standOf(car);
    const { c } = stand;
    this.lit[car] = { turn: wrapAngle(Math.atan2(at.x - c.x, at.z - c.z) - c.yaw), up: at.y - c.y, time: LIT };
    if (this.time - (this.rung[car] ?? -Infinity) < LIT / 4) return;
    this.rung[car] = this.time;
    this.lookIn(c, DEFENSE, tuning)?.hit?.(this.fx, stand, at, this.awayFrom(c, at, tuning));
  }

  /** A car has lost health: it flashes, but what hurts it all the time does not make it blink. A shield that grinds throws sparks at it. */
  private wound(e: Of<'hurt'>, c: CarState, standOf: (i: number) => Stand, tuning: Tuning): void {
    if (STEADY.has(e.how) && this.time - (this.flashed[c.id] ?? -Infinity) < STROBE) return;
    standOf(c.id).view.hit();
    this.flashed[c.id] = this.time;
    if (e.how === 'grind') this.lookIn(standOf(e.by).c, DEFENSE, tuning)?.hit?.(this.fx, standOf(e.by), e, this.awayFrom(standOf(e.by).c, e, tuning));
  }

  /** Which way a point on the outside of a car faces: away from the line through its middle, and up when it is on the roof. */
  private awayFrom(c: CarState, at: Point, tuning: Tuning): Way {
    const dx = at.x - c.x;
    const dz = at.z - c.z;
    const far = Math.hypot(dx, dz);
    if (far < 0.2) return { x: 0, y: 1, z: 0 };
    const over = clamp((at.y - c.y) / tuning.cars[c.model].size.height - 0.75, 0, 0.25) * 3; // only near the top
    const long = Math.hypot(far, over * far);
    return { x: dx / long, y: (over * far) / long, z: dz / long };
  }

  /** A shot has ended on a car: what flies off, and what stays. `stopped`: the car cannot be hurt right now. */
  private land(hit: Of<'hit'>, stopped: boolean, world: World, views: CarView[], tuning: Tuning): void {
    this.struck = null;
    const c = world.cars[hit.car];
    const spec = tuning.cars[c.model];
    const look = this.shotOf(hit.shot, hit.model, tuning, hit.thing);
    if (!look) return;
    const away = this.awayFrom(c, hit, tuning);
    const at = { ...hit, id: hit.shot };
    if (stopped) return look.blocked(this.fx, at, away);
    look.hitCar(this.fx, at, away, views[hit.car].color);
    if (!look.stain) return;
    // The shot ends on a cylinder around the car, which is wider than the car: the blot goes on the body inside it.
    const yaw = views[hit.car].heading(c);
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const way = { x: away.x * cos - away.z * sin, y: away.y, z: away.x * sin + away.z * cos };
    const [a, b] = [spec.size.width * 0.4, spec.size.length * 0.44];
    const edge = (a * b) / (Math.hypot(b * way.x, a * way.z) || 1); // or right on top, where it faces to no side
    const stains = (this.stains[hit.car] ??= []);
    if (stains.length >= STAINS) stains.shift();
    stains.push({
      x: way.x * edge, y: clamp(hit.y - c.y, 0.5, views[hit.car].roof), z: way.z * edge, out: way,
      born: this.time, size: this.fx.random(0.5, 0.72), color: rgb(look.stain), roll: this.fx.random(0, 6),
    });
  }

  /** Light up the barrel a shot came from, and remember it. A giant thing just takes off from the roof. */
  private muzzle(world: World, e: Of<'shot'>, view: CarView, tuning: Tuning): void {
    const c = world.cars[e.car];
    const p = world.projectiles.find((o) => o.id === e.shot); // gone if it hit something on its very first tick
    const gear = p ? GEAR_SHOTS[p.thing] : undefined;
    if (gear) {
      const tip = weaponTip(view, c);
      view.kick(0, gear.kick[1]);
      gear.muzzle(this.fx, tip, aimOf(c.aimYaw, c.aimPitch), c, view.color);
      return this.shots.fired(p!, tip);
    }
    const look = kitOf(tuning.cars[c.model].id).shot;
    if (look.swings) view.cut();
    if (p && p.thing >= 0) {
      const at = { x: c.x, y: p.y, z: c.z };
      view.kick(0, 5);
      this.fx.flash(at, 3.4, KIND_COLORS[GIANT], 0.12);
      this.fx.burst('smoke', at, 8, [SMOKE], { speed: 5, up: 1.5, size: 1, life: 0.35 });
      return;
    }
    const way = aimOf(c.aimYaw, c.aimPitch);
    const all = view.muzzles(c);
    // The barrels take turns. In a volley each shot leaves the one on its side.
    const volley = e.together > 1;
    const tip = volley ? nearest(all, way, p, e.barrel) : all[e.barrel % all.length];
    if (!volley || this.volley !== e.car) {
      if (volley && c.slots[ATTACK].strong === FAN) this.bang(c, all, view);
      else view.kick(...look.kick);
      // What comes out of the barrel rides along, or a fast car would leave it behind.
      for (const t of volley ? all : [tip]) look.muzzle(this.fx, t, way, c, view.color);
    }
    if (volley) this.volley = e.car;
    if (p) this.shots.fired(p, tip);
  }

  /** The small shot that carries a trap: it leaves the gun for traps, or the ordinary ones. */
  private sow(e: Of<'sown'>, world: World, view: CarView, tuning: Tuning): void {
    const c = world.cars[e.car];
    const p = world.projectiles.find((o) => o.id === e.shot);
    const tip = view.thrower(c) ?? tipOf(view, c);
    this.seeds.add(e.shot);
    view.throwTrap(0.8, 2.5);
    kitOf(tuning.cars[c.model].id).seed?.muzzle(this.fx, tip, aimOf(c.aimYaw, c.aimPitch), c, view.color);
    if (p) this.shots.fired(p, tip);
  }

  /** Nộ Cấp 2: all shots of a volley leave at once, with one big bang at the end of each barrel and a wave that opens towards the target. */
  private bang(c: CarState, tips: Point[], view: CarView): void {
    const { fx } = this;
    const { vx, vz } = c;
    const way = aimOf(c.aimYaw, c.aimPitch);
    const color = KIND_COLORS[FAN];
    view.kick(1.7, 3);
    for (const tip of tips) {
      fx.add('star', { ...tip, vx, vz, size: 2.3, life: 0.09, color });
      fx.spray('smoke', tip, way, 3, [SMOKE], { speed: 7, up: 1, size: 0.8, life: 0.3 });
    }
    const { x, y, z } = middleOf(tips);
    const front = { x: x + way.x * 0.6, y: y + way.y * 0.6, z: z + way.z * 0.6 };
    fx.add('hoop', { ...front, vx: vx + way.x * 9, vy: way.y * 9, vz: vz + way.z * 9, size: 2.2, life: 0.22, color, ...facing(way) });
    fx.glints(front, 5, [color, '#ffffff'], { reach: 1.5, size: 0.8, life: 0.25 });
  }

  /** A car has reached the clouds: they part, billow up and close over it. */
  private plunge(at: Point): void {
    const { fx } = this;
    fx.hoop(at, 10, CLOUD[0], 0.55, UP);
    fx.burst('smoke', at, 9, CLOUD, { speed: 3, up: 5, size: 6.5, life: 1.3 });
    fx.burst('smoke', at, 14, CLOUD, { speed: 13, up: 9, size: 4.5, life: 1.1 });
  }

  /** A crystal breaks all the way up, and what it was made of rains down. */
  private shatter({ x, y, z, crystal }: Of<'shattered'>): void {
    const { fx } = this;
    const { radius, height } = this.arena.crystals.all[crystal];
    const wide = 0.5 * radius;
    fx.flash({ x, y: y + 1.6, z }, 3 + 1.4 * radius, '#ffffff', 0.12);
    fx.ring({ x, y, z }, 2.4 * radius + 2, '#bfeeff', 1.2, 0.45);
    fx.hoop({ x, y: y + 0.1, z }, 2 * radius + 2, '#ffffff', 0.35);
    for (let up = 0.5; up < height; up += 1.3) {
      const size = (0.9 + 0.35 * radius) * (1 - (0.45 * up) / height);
      for (let i = 0; i < 2; i++) {
        const at = { x: x + fx.random(-wide, wide), y: y + up, z: z + fx.random(-wide, wide) };
        fx.burst('splinter', at, 4, SHARDS, { speed: 5 + 1.3 * radius, up: 7, size, life: 1.8 });
      }
    }
    fx.burst('smoke', { x, y: y + 0.6, z }, 10, SNOW, { speed: 4 + radius, up: 3, size: 1 + 0.5 * radius, life: 0.8 });
    fx.glints({ x, y: y + 0.4 * height, z }, 14, ['#ffffff', '#b9f6f6', '#ecc6fc'], { reach: 1.5 * radius, size: 1.1, life: 0.55 });
  }

  private explode(at: Point, color: string): void {
    const { fx } = this;
    const middle = { x: at.x, y: at.y + 1.6, z: at.z };
    fx.flash(middle, 9, '#ffb13d', 0.24);
    fx.flash({ ...middle, y: middle.y + 0.6 }, 5.5, '#ffffff', 0.14);
    fx.ring(at, 9, '#ffd9a0', 2.2, 0.5);
    fx.hoop({ x: at.x, y: at.y + 0.1, z: at.z }, 7, '#ffffff', 0.4);
    fx.burst('scrap', middle, 26, [color, CAR.porcelain, color, CAR.metal, CAR.metalLight], { speed: 9, up: 13, size: 0.55, life: 1.8 });
    fx.burst('smoke', middle, 16, [SOOT, '#ff9b45', SMOKE, SOOT], { speed: 5, up: 4, size: 2.2, life: 0.9 });
  }
}

/** Of these barrels, the one on the side to which a shot of a volley flies. When none is, they take turns. */
function nearest(tips: Point[], aim: Way, p: Projectile | undefined, turn: number): Point {
  const taking = tips[turn % tips.length];
  if (!p || tips.length === 1) return taking;
  const middle = middleOf(tips);
  const side = (tip: Point) => (tip.x - middle.x) * (p.dx - aim.x) + (tip.y - middle.y) * (p.dy - aim.y) + (tip.z - middle.z) * (p.dz - aim.z);
  const best = tips.reduce((a, b) => (side(b) > side(a) ? b : a));
  return side(best) - side(taking) > 1e-6 ? best : taking;
}
