import { terrainAt, type Arena } from '../game/arena';
import type { CarState } from '../game/car';
import { has } from '../game/effects';
import type { SimEvent } from '../game/events';
import { DT, clamp } from '../game/math';
import type { Projectile } from '../game/projectiles';
import { nextRandom } from '../game/rng';
import type { Tuning } from '../game/tuning';
import type { World } from '../game/world';
import type { CarView, Pose } from './carView';
import { CAR, DUST, SHIELD, SMOKE, SOOT, SPARK, WATER, rgb } from './palette';
import type { ParticleKind, ParticleOptions, Particles } from './particles';
import type { Shapes } from './shapes';

// Shots, mines, shields, and what happens when they meet a car. All of it is read from the simulation.

type Point = { x: number; y: number; z: number };

/** Length of a shot on screen: a little more than it flies in one frame, so it reads as a streak. */
const BOLT_LENGTH = 3.4;
/** A shot leaves the barrel, but the simulation starts it in the middle of the car. The difference is gone after this many metres. */
const STRAIGHTEN = 14;
/** Below this share of its health a car starts to smoke. */
const WORN = 0.35;

/** From the simulated line of a shot to the barrel it seems to come from, and how far along the line that barrel ends. */
interface Start extends Point {
  ahead: number;
}

export class BattleView {
  private readonly starts = new Map<number, Start>();
  /** Seconds left of a shield lighting up after it stopped something, one per car. */
  private lit: number[] = [];
  /** For show only: the simulation has its own random numbers. */
  private readonly dice = { rngState: 1 };
  private time = 0;

  constructor(private readonly arena: Arena, private readonly shapes: Shapes, private readonly particles: Particles) {}

  /** Call once per tick. `cars` belong to `world.cars` with the same index. */
  tick(world: World, events: SimEvent[], views: CarView[], tuning: Tuning, me: number): void {
    this.time += DT;
    this.lit = views.map((_, i) => Math.max(0, (this.lit[i] ?? 0) - DT));
    for (const c of world.cars) this.trail(c, world.tick, views[c.id].color, tuning, me);
    for (const e of events) this.react(e, world, views, tuning, me);
    if (this.starts.size > world.projectiles.length) {
      const flying = new Set(world.projectiles.map((p) => p.id));
      for (const id of this.starts.keys()) if (!flying.has(id)) this.starts.delete(id);
    }
  }

  /** `poses` are the cars as they are drawn this frame, `lag` how many seconds the picture is behind the last tick. */
  draw(world: World, poses: Pose[], views: CarView[], tuning: Tuning, me: number, lag: number): void {
    for (const p of world.projectiles) this.drawShot(p, views[p.owner].color, lag);
    this.drawMines(world, poses[me], views, tuning, me);
    world.cars.forEach((c, i) => {
      // An enemy in hiding may still have its lid closed. Nothing of that shows.
      if (c.alive && (i === me || !has(c, 'stealth'))) this.drawEffects(c, poses[i], tuning);
    });
  }

  // --- every frame ---

  private drawShot(p: Projectile, color: string, lag: number): void {
    const start = this.starts.get(p.id);
    const flown = p.flown - p.speed * lag;
    const ahead = start?.ahead ?? 1;
    const tail = Math.max(ahead, flown - BOLT_LENGTH);
    if (flown <= tail) return; // still in the barrel
    const middle = (flown + tail) / 2;
    const off = start ? 1 - clamp((middle - ahead) / STRAIGHTEN, 0, 1) : 0;
    const back = p.flown - middle;
    this.shapes.bolt.add(
      p.x - p.dx * back + (start?.x ?? 0) * off, p.y - p.dy * back + (start?.y ?? 0) * off, p.z - p.dz * back + (start?.z ?? 0) * off,
      0.26, 0.26, flown - tail, rgb(color), 1, Math.atan2(p.dx, p.dz), Math.asin(clamp(p.dy, -1, 1)),
    );
  }

  private drawMines(world: World, eye: Pose, views: CarView[], tuning: Tuning, me: number): void {
    for (const m of world.mines) {
      const distance = Math.hypot(m.x - eye.x, m.z - eye.z);
      if (m.owner !== me && distance > tuning.rules.mineSight) continue;
      const color = rgb(views[m.owner].color);
      const { mineArmTime, mineLife } = tuning.rules;
      const age = mineLife - m.life;
      const pop = Math.min(1, age / 9);
      const size = pop < 1 ? pop * (1.35 - 0.35 * pop) : 1;
      this.shapes.plunger.add(m.x, m.y, m.z, size, size, size, color);
      if (m.arm > 0) {
        // A ring closing in shows how long until it is armed.
        const r = 0.6 + (m.arm / mineArmTime) * m.reach;
        this.shapes.wall.add(m.x, m.y, m.z, r, 0.2, r, color, 0.5);
        continue;
      }
      const beat = 0.5 + 0.5 * Math.sin(this.time * 7);
      this.shapes.wall.add(m.x, m.y, m.z, m.reach, 0.28, m.reach, color, 0.55 + 0.35 * beat);
      this.shapes.wall.add(m.x, m.y, m.z, 0.14, 9, 0.14, color, 0.4 * clamp((distance - 6) / 6, 0, 1)); // seen from afar, not in the way up close
      this.shapes.star.add(m.x, m.y + 1.55, m.z, 0.2 + 0.12 * beat, 0.2 + 0.12 * beat, 0.2 + 0.12 * beat, color, 1, this.time);
    }
  }

  private drawEffects(c: CarState, pose: Pose, tuning: Tuning): void {
    const { size, radius } = tuning.cars[c.model];
    if (has(c, 'invulnerable')) {
      const lit = this.lit[c.id] > 0 ? 1 : 0;
      const breath = 1.18 + 0.03 * Math.sin(this.time * 9) + 0.06 * lit;
      const wide = Math.hypot(size.width, size.length) * breath;
      this.shapes.shell.add(pose.x, pose.y + size.height * 0.48, pose.z, wide, size.height * breath * 1.06, wide, rgb(SHIELD), 0.45 * lit, pose.yaw);
      this.shapes.wall.add(pose.x, pose.y, pose.z, wide / 2, 0.5, wide / 2, rgb(SHIELD), 0.7);
    }
    if (has(c, 'root')) {
      // The plunger that caught it, sucking on.
      const wobble = 0.12 * Math.sin(this.time * 26);
      const s = 1.35 + 0.1 * Math.sin(this.time * 13);
      this.shapes.plunger.add(pose.x, pose.y + size.height * 0.92, pose.z, s, s, s, rgb('#ff5d4d'), 1, pose.yaw + 0.8, wobble);
      this.shapes.wall.add(pose.x, pose.y, pose.z, radius + 0.4, 0.35, radius + 0.4, rgb('#ff5d4d'), 0.8);
    }
    if (has(c, 'stealth')) {
      const r = radius + 0.3 + 0.15 * Math.sin(this.time * 5);
      this.shapes.wall.add(pose.x, pose.y, pose.z, r, 0.4, r, rgb(CAR.water), 0.8);
    }
  }

  // --- every tick ---

  /** What a car leaves behind while it drives. */
  private trail(c: CarState, tick: number, color: string, tuning: Tuning, me: number): void {
    if (!c.alive || (has(c, 'stealth') && c.id !== me)) return;
    const { size, hp } = tuning.cars[c.model];
    const turn = tick + c.id;
    const at = (lx: number, y: number, lz: number): Point => ({
      x: c.x + lx * Math.cos(c.yaw) + lz * Math.sin(c.yaw), y: c.y + y, z: c.z - lx * Math.sin(c.yaw) + lz * Math.cos(c.yaw),
    });
    if (c.grounded && turn % 2 === 0 && !has(c, 'stealth')) {
      for (const side of c.drifting ? [-1, 1] : []) {
        this.particles.add('smoke', {
          ...at(side * size.width * 0.42, 0.25, -size.length * 0.38),
          vx: c.vx * 0.25 + this.random(-1, 1), vy: this.random(0.6, 1.8), vz: c.vz * 0.25 + this.random(-1, 1),
          size: this.random(0.6, 1.1), life: this.random(0.3, 0.55), color: c.charge >= tuning.ticks.driftCharge ? color : SMOKE,
        });
      }
      for (const side of c.boostTime > 0 ? [-1, 1] : []) {
        this.particles.add('smoke', {
          ...at(side * size.width * 0.2, 0.75, -size.length / 2 - 0.2), vx: c.vx * 0.55, vy: 0.3, vz: c.vz * 0.55,
          size: this.random(0.45, 0.7), life: this.random(0.16, 0.26), color,
        });
      }
    }
    // Only the player sees the wet track of their own hidden car.
    if (has(c, 'stealth') && turn % 3 === 0) {
      this.particles.add('drop', {
        ...at(this.random(-0.8, 0.8), 0.4, -size.length / 2), vy: this.random(1, 3), size: this.random(0.2, 0.4), life: 0.35, color: WATER[turn % 2 ? 1 : 2],
      });
    }
    if (c.hp < WORN * hp && turn % 7 === 0 && !has(c, 'stealth')) {
      this.particles.add('smoke', {
        ...at(this.random(-0.3, 0.3), size.height * 0.75, -0.3), vx: c.vx * 0.3, vy: this.random(2, 3.4), vz: c.vz * 0.3,
        size: this.random(0.7, 1.2), life: this.random(0.6, 1), color: SOOT,
      });
    }
  }

  private react(e: SimEvent, world: World, views: CarView[], tuning: Tuning, me: number): void {
    const { cars } = world;
    /** What happens to a hidden car must not give its place away. */
    const secret = (id: number) => id !== me && has(cars[id], 'stealth');
    switch (e.type) {
      case 'land':
        views[e.car].land(e.speed);
        if (e.speed > 5 && !secret(e.car)) this.burst('smoke', cars[e.car], 10, [DUST], { speed: 4, height: 0.2 });
        break;
      case 'bump':
        this.burst('smoke', e, Math.min(16, 4 + e.speed / 2), ['#fff1c4'], { speed: 5 });
        if (e.speed > tuning.handling.ramMinSpeed) this.flash(e, 1.6 + e.speed * 0.08, SPARK);
        break;
      case 'wall': {
        if (secret(e.car)) break;
        const c = cars[e.car];
        const r = tuning.cars[c.model].radius;
        this.burst('smoke', { x: c.x - e.nx * r, y: c.y + 0.8, z: c.z - e.nz * r }, Math.min(10, e.speed / 2), [DUST], { speed: 3 });
        break;
      }
      case 'unstick':
        this.burst('smoke', cars[e.car], 18, [SMOKE], { speed: 5, height: 0.8 });
        break;
      case 'shot':
        this.muzzle(world, e, views[e.car]);
        break;
      case 'spark':
        this.flash(e, 1.1, SPARK, 0.1);
        this.burst('scrap', e, 3, [SPARK, DUST], { speed: 4, up: 4, size: 0.14, life: 0.35 });
        this.burst('smoke', e, 3, [DUST], { speed: 1.5, size: 0.4 });
        break;
      case 'hurt':
        views[e.car].hit();
        if (e.how === 'ram') break; // the bump is already on screen
        this.flash(e, 1.5, e.how === 'mine' ? '#ff8a5c' : SPARK, 0.12);
        this.burst('scrap', e, 4, [views[e.car].color, CAR.porcelain, CAR.metalLight], { speed: 5, up: 5, size: 0.2, life: 0.5 });
        break;
      case 'blocked':
        this.lit[e.car] = 0.12;
        this.flash(e, 1.4, SHIELD, 0.12);
        this.burst('scrap', e, 3, [SHIELD], { speed: 6, up: 3, size: 0.13, life: 0.3 });
        break;
      case 'skill':
        if (tuning.cars[cars[e.car].model].kit?.[e.slot].template === 'stealth') this.flush(cars[e.car], e.on, me);
        break;
      case 'mineSet':
        this.burst('drop', e, 6, WATER, { speed: 2, up: 3, size: 0.25 });
        break;
      case 'mineBurst':
        this.flash({ x: e.x, y: e.y + 0.8, z: e.z }, e.caught ? 4 : 1.6, e.caught ? '#ffffff' : SPARK, 0.16);
        if (e.caught) this.particles.add('ring', { x: e.x, y: e.y, z: e.z, size: 5, height: 1.4, life: 0.4, color: views[e.owner].color });
        this.burst('drop', e, e.caught ? 18 : 5, WATER, { speed: 5, up: 8, size: 0.4, life: 0.6 });
        break;
      case 'knockout':
        this.explode(e, views[e.car].color);
        break;
      case 'respawn': {
        const { x, y, z } = cars[e.car];
        const { color } = views[e.car];
        this.particles.add('ring', { x, y, z, size: 4, height: 0.8, life: 0.45, color });
        if (e.car !== me) this.particles.add('column', { x, y, z, size: 2.2, height: 14, life: 0.7, color });
        break;
      }
    }
  }

  /** Remember which barrel the shot came from, and light it up. */
  private muzzle(world: World, e: Extract<SimEvent, { type: 'shot' }>, view: CarView): void {
    const c = world.cars[e.car];
    const tip = view.muzzle(c, e.barrel);
    view.kick();
    // The flash rides along, or a fast car would leave it behind.
    this.particles.add('star', { ...tip, vx: c.vx, vz: c.vz, size: 1.5, life: 0.07, color: view.color });
    const p = world.projectiles.find((o) => o.id === e.shot);
    if (!p) return; // it hit something on its very first tick
    const from = { x: p.x - p.dx * p.flown, y: p.y - p.dy * p.flown, z: p.z - p.dz * p.flown };
    const off = { x: tip.x - from.x, y: tip.y - from.y, z: tip.z - from.z };
    const ahead = off.x * p.dx + off.y * p.dy + off.z * p.dz;
    this.starts.set(p.id, { x: off.x - p.dx * ahead, y: off.y - p.dy * ahead, z: off.z - p.dz * ahead, ahead });
  }

  /** Xả Nước: down the drain, or back up like a geyser. Columns tell the others where to look; around the player's own car they would be in the way. */
  private flush(c: CarState, going: boolean, me: number): void {
    const at = { x: c.x, y: c.y, z: c.z };
    this.particles.add('ring', { ...at, size: going ? 3.4 : 4.6, height: going ? 0.8 : 1.6, life: 0.4, color: CAR.water });
    if (!going && c.id !== me) this.particles.add('column', { ...at, size: 1.4, height: 8, life: 0.4, color: CAR.water });
    this.burst('drop', c, going ? 22 : 30, WATER, { speed: going ? 6 : 3.5, up: going ? 5 : 12, size: 0.5, life: 0.7 });
  }

  private explode(at: Point, color: string): void {
    const middle = { x: at.x, y: at.y + 1.6, z: at.z };
    this.flash(middle, 9, '#ffb13d', 0.24);
    this.flash({ ...middle, y: middle.y + 0.6 }, 5.5, '#ffffff', 0.14);
    this.particles.add('ring', { ...at, size: 9, height: 2.2, life: 0.5, color: '#ffd9a0' });
    this.burst('scrap', middle, 26, [color, CAR.porcelain, color, CAR.metal, CAR.metalLight], { speed: 9, up: 13, size: 0.55, life: 1.8 });
    this.burst('smoke', middle, 16, [SOOT, '#ff9b45', SMOKE, SOOT], { speed: 5, up: 4, size: 2.2, life: 0.9 });
  }

  // --- helpers ---

  private random(from: number, to: number): number {
    return from + (to - from) * nextRandom(this.dice);
  }

  private flash(at: Point, size: number, color: string, life = 0.1): void {
    this.particles.add('star', { x: at.x, y: at.y, z: at.z, size, life, color });
  }

  /** Throw bits in every direction. The numbers are the upper ends of ranges. */
  private burst(
    kind: ParticleKind, at: Point, count: number, colors: string[],
    { speed, up = 3, size = 0.8, life = 0.5, height = 0 }: { speed: number; up?: number; size?: number; life?: number; height?: number },
  ): void {
    const floor = terrainAt(this.arena, at.x, at.z).y;
    for (let i = 0; i < count; i++) {
      const a = this.random(0, 2 * Math.PI);
      const v = this.random(0.4, 1) * speed;
      const bit: ParticleOptions = {
        x: at.x + Math.sin(a) * 0.4, y: at.y + height, z: at.z + Math.cos(a) * 0.4,
        vx: Math.sin(a) * v, vy: this.random(0.3, 1) * up, vz: Math.cos(a) * v,
        size: this.random(0.45, 1) * size, life: this.random(0.5, 1) * life, color: colors[i % colors.length], floor,
      };
      this.particles.add(kind, bit);
    }
  }
}
