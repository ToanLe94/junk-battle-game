import type { Arena } from '../game/arena';
import type { CarState } from '../game/car';
import { has } from '../game/effects';
import type { SimEvent } from '../game/events';
import { DT, clamp } from '../game/math';
import type { Projectile } from '../game/projectiles';
import { ATTACK, DEFENSE, type Tuning } from '../game/tuning';
import type { World } from '../game/world';
import type { CarView, Pose } from './carView';
import { pop } from './ease';
import { Fx } from './fx';
import { facing, lie, type Point, type Way } from './ground';
import { CAR, DUST, FOAM, ICE, SHIELD, SLOT_COLORS, SMOKE, SOOT, SPARK, WATER, rgb, type Rgb } from './palette';
import type { Particles } from './particles';
import type { Shapes } from './shapes';
import { shotLook } from './shotLooks';
import { LOOKS } from './smashes';
import type { Swarm } from './swarm';
import { THING_RADIUS } from './things';

// Shots, giant things, mines, items, shields, and what happens when they meet a car. All of it is read from the simulation.
// What each skill of Bồn Cầu looks like from its first moment to its last: design/systems/effects.md.

const PLAIN: Rgb = [1, 1, 1];
/** A shot leaves the barrel, but the simulation starts it in the middle of the car. The difference is gone after this many metres. */
const STRAIGHTEN = 14;
/** Below this share of its health a car starts to smoke. */
const WORN = 0.35;
/** A giant thing sits on the roof this small, and has grown up after this many metres. */
const LOADED = 0.36;
const GROWN = 5;
/** An item comes into sight this many ticks before it lands, falling this many metres each tick. */
const IN_SIGHT = 60;
const FALL_SPEED = 0.75;
/** What a shot leaves on a car stays this many seconds, and a car carries no more than this many. */
const STAIN_LIFE = 1.5;
const STAINS = 5;
/** A plunger that holds a car has this colour when nobody knows whose it is. */
const GRIP = '#ff5d4d';
/** A shield flickers for this many ticks before it goes. */
const WARNING = 24;

/** From the simulated line of a shot to the barrel it seems to come from, and how far along the line that barrel ends. */
interface Start extends Point {
  ahead: number;
}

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

export class BattleView {
  private readonly fx: Fx;
  private readonly starts = new Map<number, Start>();
  /** Seconds left of a shield lighting up after it stopped something, one per car. */
  private lit: number[] = [];
  /** What sticks to each car. */
  private stains: Stain[][] = [];
  /** Whose plunger holds each car, and whether it did a tick ago. */
  private holder: number[] = [];
  private held: boolean[] = [];
  /** The mines that have shown they are armed. */
  private readonly armed = new Set<number>();
  /** A shot that has run into a car and waits to hear whether it hurt. */
  private struck: Extract<SimEvent, { type: 'hit' }> | null = null;
  private time = 0;

  constructor(private readonly arena: Arena, private readonly shapes: Shapes, particles: Particles) {
    this.fx = new Fx(arena, particles);
  }

  /** Call once per tick. `cars` belong to `world.cars` with the same index. */
  tick(world: World, events: SimEvent[], views: CarView[], tuning: Tuning, me: number): void {
    this.time += DT;
    this.lit = views.map((_, i) => Math.max(0, (this.lit[i] ?? 0) - DT));
    for (const c of world.cars) this.trail(c, world.tick, views[c.id].color, tuning, me);
    for (const p of world.projectiles) {
      if (p.thing >= 0) LOOKS[tuning.cars[p.thing].id].trail(this.fx, p);
      else shotLook(tuning.cars[p.model].id).trail(this.fx, p, world.tick + p.id);
    }
    for (const e of events) this.react(e, world, views, tuning, me);
    if (this.struck) this.land(this.struck, false, world, views, tuning); // the car was out of health already
    this.watchMines(world, views, tuning, me);
    this.watchGrips(world, views, tuning);
    if (this.starts.size > world.projectiles.length) {
      const flying = new Set(world.projectiles.map((p) => p.id));
      for (const id of this.starts.keys()) if (!flying.has(id)) this.starts.delete(id);
    }
  }

  /** `poses` are the cars as they are drawn this frame, `lag` how many seconds the picture is behind the last tick. */
  draw(world: World, poses: Pose[], views: CarView[], tuning: Tuning, me: number, lag: number): void {
    for (const p of world.projectiles) {
      if (p.thing >= 0) this.drawThing(p, tuning.cars[p.thing].id, lag);
      else this.drawShot(p, tuning.cars[p.model].id, views[p.owner].color, lag);
    }
    this.drawMines(world, poses[me], views, tuning, me);
    this.drawItems(world, poses[me], tuning, lag);
    world.cars.forEach((c, i) => {
      // An enemy in hiding may still have its lid closed, an item, or dirt on it. Nothing of that shows.
      if (!c.alive || (i !== me && has(c, 'stealth'))) return;
      this.drawEffects(c, poses[i], views, tuning);
      this.drawBoosts(c, poses[i], views[i].roof, tuning);
      this.drawStains(i, poses[i], lag);
    });
  }

  // --- every frame ---

  /** A ring that lies on the ground or stands on it, however that slopes. `r` is from its middle to its rim. */
  private ring(shape: Swarm, at: Point, r: number, height: number, color: Rgb, alpha: number, turn = 0): void {
    const { y, yaw, pitch } = lie(this.arena, at, r);
    shape.add(at.x, y, at.z, r, height, r, color, alpha, yaw, pitch, turn);
  }

  private drawShot(p: Projectile, car: string, color: string, lag: number): void {
    const start = this.starts.get(p.id);
    const flown = p.flown - p.speed * lag;
    const ahead = start?.ahead ?? 1;
    if (flown <= ahead) return; // still in the barrel
    const off = start ? 1 - clamp((flown - ahead) / STRAIGHTEN, 0, 1) : 0;
    const back = p.flown - flown;
    shotLook(car).draw(this.shapes, {
      x: p.x - p.dx * back + (start?.x ?? 0) * off, y: p.y - p.dy * back + (start?.y ?? 0) * off, z: p.z - p.dz * back + (start?.z ?? 0) * off,
      yaw: Math.atan2(p.dx, p.dz), pitch: Math.asin(clamp(p.dy, -1, 1)), flown: flown - ahead, speed: p.speed, id: p.id,
    }, rgb(color));
  }

  private drawThing(p: Projectile, id: string, lag: number): void {
    const flown = Math.max(0, p.flown - p.speed * lag);
    const back = p.flown - flown;
    const s = LOADED + (p.thickness / THING_RADIUS - LOADED) * Math.min(1, flown / GROWN);
    const { flat } = LOOKS[id];
    this.shapes.things[id].add(
      p.x - p.dx * back, p.y - p.dy * back, p.z - p.dz * back, s, s, s, PLAIN, 1,
      flat ? flown * 0.45 : Math.atan2(p.dx, p.dz), flat ? 0.3 : flown * -0.2,
    );
  }

  private drawMines(world: World, eye: Pose, views: CarView[], tuning: Tuning, me: number): void {
    const { dashes, wall, plunger, glint } = this.shapes;
    for (const m of world.mines) {
      const distance = Math.hypot(m.x - eye.x, m.z - eye.z);
      if (m.owner !== me && distance > tuning.rules.mineSight) continue;
      const color = rgb(views[m.owner].color);
      const { mineArmTime, mineLife } = tuning.rules;
      const size = m.size * pop((mineLife - m.life) / 9);
      const mark = { x: m.x, y: m.y + 0.06, z: m.z };
      if (m.arm > 0) {
        // It rocks until it holds, and dashes close in on it to show how long that takes.
        const wait = m.arm / mineArmTime;
        const r = 0.6 * m.size + wait * m.reach;
        plunger.add(m.x, m.y, m.z, size, size, size, color, 0, m.id * 2.4, 0.24 * wait * Math.sin(this.time * 19));
        this.ring(dashes, mark, r, 1, color, 0.9, -this.time * 3);
        continue;
      }
      const beat = 0.5 + 0.5 * Math.sin(this.time * 7);
      const twinkle = (0.55 + 0.3 * beat) * m.size;
      plunger.add(m.x, m.y, m.z, size, size * (1 + 0.05 * beat), size, color, 0, m.id * 2.4);
      this.ring(dashes, mark, m.reach, 1, color, 0.65 + 0.3 * beat, this.time * 0.9);
      this.ring(wall, m, m.reach, 0.24 * m.size, color, 0.3 + 0.25 * beat);
      wall.add(m.x, m.y, m.z, 0.14 * m.size, 9, 0.14 * m.size, color, 0.4 * clamp((distance - 6) / 6, 0, 1)); // seen from afar, not in the way up close
      glint.add(m.x, m.y + 1.5 * m.size, m.z, twinkle, twinkle, twinkle, color, 1, this.time * 2);
    }
  }

  private drawItems(world: World, eye: Pose, tuning: Tuning, lag: number): void {
    const { warning, life, reach } = tuning.drops;
    const now = this.time - lag;
    const { wall } = this.shapes;
    for (const item of world.items) {
      const { slot, x, y, z, fall, life: left } = item;
      const color = rgb(SLOT_COLORS[slot]);
      const far = clamp((Math.hypot(x - eye.x, z - eye.z) - 5) / 10, 0, 1);
      const beat = 0.5 + 0.5 * Math.sin(now * 5);
      this.ring(wall, item, reach, 0.3, color, 0.5 + 0.3 * beat);
      const high = fall > 0 ? fall + lag / DT : 0;
      if (high > 0) {
        // On its way: a column up to the sky, and a ring that closes until it lands.
        const r = reach + (high / warning) * 6;
        this.ring(wall, item, r, 0.4, color, 0.6);
        wall.add(x, y, z, 0.8, 45, 0.8, color, 0.3 + 0.35 * far);
        if (high > IN_SIGHT) continue;
      } else {
        wall.add(x, y, z, 0.6, 13, 0.6, color, 0.5 * far);
        if (left < 240 && left % 16 < 6) continue; // about to go
      }
      const age = life - left;
      const hop = high > 0 ? high * FALL_SPEED : 1.6 * Math.abs(Math.sin(age / 9)) * Math.exp(-age / 14) + 0.12 * Math.sin(now * 2.6);
      this.shapes.pickups[slot].add(x, y + 1.2 + hop, z, 1, 1, 1, PLAIN, 1, now * (high > 0 ? 9 : 2.2));
    }
  }

  private drawEffects(c: CarState, pose: Pose, views: CarView[], tuning: Tuning): void {
    const { size, radius } = tuning.cars[c.model];
    const { shapes, time } = this;
    const mark = { x: pose.x, y: pose.y + 0.07, z: pose.z };
    const ward = c.effects.find((e) => e.kind === 'invulnerable');
    if (ward) {
      const golden = has(c, 'mirror');
      const color = rgb(golden ? SLOT_COLORS[DEFENSE] : SHIELD);
      const lit = this.lit[c.id] > 0 ? 1 : 0;
      // Blown up like a bubble when the lid shuts, and flickering before it bursts.
      const up = c.slots[DEFENSE].active > 0 ? pop(((c.slots[DEFENSE].active - 1) * DT) / 0.2) : 1;
      const going = ward.time < WARNING && Math.floor(ward.time / 4) % 2 === 0;
      const breath = ((golden ? 1.32 : 1.18) + 0.025 * Math.sin(time * 9) + 0.06 * lit) * up;
      const wide = Math.hypot(size.width, size.length) * breath;
      shapes.shell.add(pose.x, pose.y + size.height * 0.48, pose.z, wide, size.height * breath * 1.06, wide, color, going ? 0.55 : 0.45 * lit, pose.yaw);
      this.ring(shapes.hoop, mark, wide / 2, 1, color, 0.95);
      this.ring(shapes.wall, pose, wide / 2, golden ? 0.9 : 0.5, color, 0.5);
      if (golden) {
        // Mirrors going round: this one sends shots back.
        for (let i = 0; i < 4; i++) {
          const a = time * 2.2 + (i * Math.PI) / 2;
          const r = wide / 2 + 0.25;
          shapes.scrap.add(pose.x + r * Math.sin(a), pose.y + size.height * (0.45 + 0.16 * Math.sin(time * 3 + i)), pose.z + r * Math.cos(a), 0.6, 0.85, 0.09, color, 1, a, 0.25);
        }
      }
    }
    if (has(c, 'root')) {
      // The plunger that caught it, pumping.
      const color = rgb(views[this.holder[c.id]]?.color ?? GRIP);
      const pump = Math.sin(time * 13);
      const s = 1.35;
      const r = radius + 0.45;
      shapes.plunger.add(pose.x, pose.y + size.height * 0.92, pose.z, s * (1 - 0.07 * pump), s * (1 + 0.16 * pump), s * (1 - 0.07 * pump), color, 0, pose.yaw + 0.8, 0.12 * Math.sin(time * 26));
      this.ring(shapes.dashes, mark, r, 1, color, 0.95, time * 2.4);
      this.ring(shapes.wall, pose, r, 0.35, color, 0.5);
    }
    /** A place on a circle around the car. `turn` 1 is once around. */
    const around = (turn: number, r: number): [x: number, z: number] => [pose.x + r * Math.sin(2 * Math.PI * turn), pose.z + r * Math.cos(2 * Math.PI * turn)];
    if (has(c, 'freeze')) {
      shapes.ice.add(pose.x, pose.y + size.height * 0.52, pose.z, size.width * 1.22, size.height * 1.1, size.length * 1.18, rgb(ICE[2]), 0.55, pose.yaw);
      for (let i = 0; i < 7; i++) {
        const [x, z] = around(i / 7 + 0.05, radius + 0.35);
        const tall = i % 2 ? 1.5 : 1;
        shapes.scrap.add(x, pose.y + tall * 0.3, z, 0.4, tall, 0.4, rgb(ICE[i % 3]), 1, i * 0.9, 0.35);
      }
    }
    if (has(c, 'invert')) {
      // Seeing stars, and bubbles
      for (let i = 0; i < 6; i++) {
        const [x, z] = around(time * 0.8 + i / 6, 1.45);
        const y = pose.y + size.height * 0.95 + 0.25 * Math.sin(time * 4 + i * 2);
        if (i % 2) shapes.star.add(x, y, z, 0.62, 0.62, 0.62, rgb('#ffdf4d'), 1, time * 4);
        else shapes.ball.add(x, y, z, 0.62, 0.62, 0.62, rgb(i % 4 ? '#ffb8e4' : '#9fe3ff'));
      }
    }
    if (has(c, 'silence')) {
      // Sparks where the skills used to be
      for (let i = 0; i < 4; i++) {
        const step = Math.floor(time * 11) + i * 7;
        const [x, z] = around((step * 0.618) % 1, 1.2);
        shapes.star.add(x, pose.y + size.height * (0.4 + 0.6 * ((step * 0.37) % 1)), z, 0.55, 0.55, 0.55, rgb(step % 2 ? '#ffe066' : '#ff9bf0'), 1, step);
      }
    }
    if (has(c, 'slow')) {
      for (let i = 0; i < 8; i++) {
        const [x, z] = around(i / 8 + 0.02 * Math.sin(time * 3 + i), radius + 0.15);
        const s = 1 + 0.25 * Math.sin(time * 5 + i * 1.7);
        shapes.ball.add(x, pose.y + 0.4, z, s, s * 0.8, s, rgb(FOAM[i % 3]), 0);
      }
    }
    if (has(c, 'stealth')) {
      // Only the player gets here, for their own car: the water it swims in.
      const r = radius + 0.3 + 0.15 * Math.sin(time * 5);
      this.ring(shapes.dashes, mark, r, 1, rgb(WATER[1]), 0.9, -time * 2.6);
      this.ring(shapes.wall, pose, r, 0.4, rgb(CAR.water), 0.6);
    }
  }

  /** What an item does to a skill can be seen by everybody: a ring of light for each, and the thing that will be thrown next. */
  private drawBoosts(c: CarState, pose: Pose, roof: number, tuning: Tuning): void {
    const spec = tuning.cars[c.model];
    let rings = 0;
    c.slots.forEach(({ boost }, slot) => {
      if (boost === 0) return;
      const r = spec.radius + 0.5 + 0.34 * rings++;
      const fading = boost < 120 && (this.time * 5) % 1 < 0.45; // nearly over
      this.ring(this.shapes.wall, pose, r, 0.6, rgb(SLOT_COLORS[slot]), fading ? 0.2 : 0.85);
    });
    if (c.slots[ATTACK].boost === 0 || has(c, 'stealth')) return;
    const ready = 1 - clamp(c.slots[ATTACK].wait / spec.boosted[ATTACK].cooldown, 0, 1);
    const s = LOADED * (0.25 + 0.75 * ready) * (ready === 1 ? 1 + 0.06 * Math.sin(this.time * 12) : 1);
    this.shapes.things[spec.id].add(pose.x, pose.y + roof + 1.25 * s, pose.z, s, s, s, PLAIN, 1, c.aimYaw);
  }

  /** What shots have left on a car goes where the car goes, runs down it and shrinks away. */
  private drawStains(car: number, pose: Pose, lag: number): void {
    const stains = this.stains[car];
    if (!stains?.length) return;
    const sin = Math.sin(pose.yaw);
    const cos = Math.cos(pose.yaw);
    for (const s of stains) {
      const age = this.time - lag - s.born;
      if (age < 0 || age >= STAIN_LIFE) continue;
      const size = s.size * pop(age / 0.08) * Math.min(1, (STAIN_LIFE - age) / 0.4);
      const { yaw, pitch } = facing({ x: s.out.x * cos + s.out.z * sin, y: s.out.y, z: -s.out.x * sin + s.out.z * cos });
      this.shapes.splat.add(
        pose.x + s.x * cos + s.z * sin, pose.y + s.y - 0.22 * age * age, pose.z - s.x * sin + s.z * cos, size, size, size, s.color, 1, yaw, pitch, s.roll,
      );
    }
  }

  // --- every tick ---

  /** What a car leaves behind while it drives. */
  private trail(c: CarState, tick: number, color: string, tuning: Tuning, me: number): void {
    if (!c.alive || (has(c, 'stealth') && c.id !== me)) return;
    const { fx } = this;
    const { size, hp } = tuning.cars[c.model];
    const turn = tick + c.id;
    const at = (lx: number, y: number, lz: number): Point => ({
      x: c.x + lx * Math.cos(c.yaw) + lz * Math.sin(c.yaw), y: c.y + y, z: c.z - lx * Math.sin(c.yaw) + lz * Math.cos(c.yaw),
    });
    if (c.grounded && turn % 2 === 0 && !has(c, 'stealth')) {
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
      // Sliding on for longer than a bump takes: there is water under the wheels.
      if (c.slipTime > tuning.ticks.bumpSlip) {
        for (const side of [-1, 1]) {
          fx.add('drop', {
            ...at(side * size.width * 0.45, 0.15, fx.random(-0.4, 0.4) * size.length), vx: fx.random(-3, 3), vy: fx.random(2, 4), vz: fx.random(-3, 3),
            size: fx.random(0.3, 0.55), life: 0.4, color: WATER[turn % 3],
          });
        }
      }
    }
    // Only the player sees the wake of their own hidden car: rings on the water, and spray from the tail.
    if (has(c, 'stealth')) {
      if (turn % 3 === 0) {
        fx.add('drop', {
          ...at(fx.random(-0.8, 0.8), 0.4, -size.length / 2), vy: fx.random(1, 3), size: fx.random(0.2, 0.4), life: 0.35, color: WATER[turn % 2 ? 1 : 2],
        });
      }
      if (turn % 7 === 0 && c.grounded) fx.hoop(at(0, 0.06, -size.length * 0.3), 1.5, WATER[1], 0.4);
    }
    // Just back up from the drain: still dripping.
    if (c.lockTime > 0 && turn % 2 === 0) {
      fx.add('drop', {
        ...at(fx.random(-0.5, 0.5) * size.width, fx.random(0.8, 2), fx.random(-0.5, 0.5) * size.length), vx: c.vx * 0.6, vy: fx.random(0, 2), vz: c.vz * 0.6,
        size: fx.random(0.2, 0.36), life: 0.5, color: fx.pick(WATER),
      });
    }
    if (c.hp < WORN * hp && turn % 7 === 0 && !has(c, 'stealth')) {
      fx.add('smoke', {
        ...at(fx.random(-0.3, 0.3), size.height * 0.75, -0.3), vx: c.vx * 0.3, vy: fx.random(2, 3.4), vz: c.vz * 0.3,
        size: fx.random(0.7, 1.2), life: fx.random(0.6, 1), color: SOOT,
      });
    }
    c.slots.forEach(({ boost }, slot) => {
      if (boost === 0 || (turn + 2 * slot) % 6 !== 0 || has(c, 'stealth')) return;
      fx.add('star', {
        ...at(fx.random(-0.6, 0.6) * size.width, fx.random(0.3, 1.2), fx.random(-0.6, 0.6) * size.length), vx: c.vx * 0.8, vy: fx.random(2, 4), vz: c.vz * 0.8,
        size: 0.55, life: 0.5, color: SLOT_COLORS[slot],
      });
    });
  }

  /** A mine that has just armed itself says so, to everybody who can see it. */
  private watchMines(world: World, views: CarView[], tuning: Tuning, me: number): void {
    const eye = world.cars[me];
    for (const m of world.mines) {
      if (m.arm > 0 || this.armed.has(m.id)) continue;
      this.armed.add(m.id);
      if (m.owner !== me && Math.hypot(m.x - eye.x, m.z - eye.z) > tuning.rules.mineSight) continue;
      const { color } = views[m.owner];
      this.fx.hoop({ x: m.x, y: m.y + 0.08, z: m.z }, m.reach, color, 0.3);
      this.fx.glints({ x: m.x, y: m.y + 1.4 * m.size, z: m.z }, 4, [color, '#ffffff'], { reach: 0.9, size: 0.7, life: 0.3 });
    }
    if (this.armed.size > world.mines.length + 8) {
      const there = new Set(world.mines.map((m) => m.id));
      for (const id of this.armed) if (!there.has(id)) this.armed.delete(id);
    }
  }

  /** A plunger lets go with a pop and flies off. The car cannot be in hiding: being caught gave it away, and it cannot hide while it is held. */
  private watchGrips(world: World, views: CarView[], tuning: Tuning): void {
    for (const c of world.cars) {
      const held = c.alive && has(c, 'root');
      if (this.held[c.id] && !held && c.alive) {
        const top = { x: c.x, y: c.y + tuning.cars[c.model].size.height * 0.92, z: c.z };
        const color = views[this.holder[c.id]]?.color ?? GRIP;
        this.fx.add('plunger', {
          ...top, vx: c.vx + this.fx.random(-3, 3), vy: 10, vz: c.vz + this.fx.random(-3, 3), size: 1.35, life: 1.2, color,
        });
        this.fx.hoop(top, 1.5, '#ffffff', 0.22);
        this.fx.glints(top, 4, ['#ffffff', color], { reach: 1.2, size: 0.8, life: 0.3 });
      }
      this.held[c.id] = held;
      if (!held) this.holder[c.id] = -1;
    }
  }

  private react(e: SimEvent, world: World, views: CarView[], tuning: Tuning, me: number): void {
    const { fx } = this;
    const { cars } = world;
    /** What happens to a hidden car must not give its place away. */
    const secret = (id: number) => id !== me && has(cars[id], 'stealth');
    switch (e.type) {
      case 'land':
        views[e.car].land(e.speed);
        if (e.speed > 5 && !secret(e.car)) fx.burst('smoke', cars[e.car], 10, [DUST], { speed: 4, height: 0.2 });
        break;
      case 'bump':
        fx.burst('smoke', e, Math.min(16, 4 + e.speed / 2), ['#fff1c4'], { speed: 5 });
        if (e.speed > tuning.handling.ramMinSpeed) fx.flash(e, 1.6 + e.speed * 0.08, SPARK);
        break;
      case 'wall': {
        if (secret(e.car)) break;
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
      case 'spark':
        shotLook(tuning.cars[e.model].id).hitWall(fx, e, fx.surface(e, { x: e.dx, y: e.dy, z: e.dz }));
        break;
      case 'spent':
        shotLook(tuning.cars[e.model].id).spent(fx, e, { x: e.dx, y: e.dy, z: e.dz });
        break;
      case 'hit':
        if (this.struck) this.land(this.struck, false, world, views, tuning);
        this.struck = e;
        break;
      case 'smash':
        LOOKS[tuning.cars[e.thing].id].smash(fx, e, { x: e.x, y: fx.floor(e), z: e.z });
        break;
      case 'mirrored':
        this.starts.delete(e.shot); // it comes from somewhere else now
        this.lit[e.car] = 0.12;
        fx.flash(e, 2.4, SLOT_COLORS[DEFENSE], 0.1);
        fx.hoop(e, 2, SLOT_COLORS[DEFENSE], 0.25, this.awayFrom(cars[e.car], e, tuning));
        fx.glints(e, 5, [SLOT_COLORS[DEFENSE], '#ffffff'], { reach: 1.6, size: 0.9, life: 0.35 });
        break;
      case 'hurt':
        views[e.car].hit();
        if (e.how === 'mine') this.holder[e.car] = e.by;
        if (e.how === 'shot' && this.struck?.car === e.car) this.land(this.struck, false, world, views, tuning);
        if (e.how !== 'mine') break; // the rest is on screen already
        fx.flash(e, 1.5, '#ff8a5c', 0.12);
        fx.burst('scrap', e, 4, [views[e.car].color, CAR.porcelain, CAR.metalLight], { speed: 5, up: 5, size: 0.2, life: 0.5 });
        break;
      case 'blocked':
        this.lit[e.car] = 0.12;
        if (this.struck?.car === e.car) {
          this.land(this.struck, true, world, views, tuning);
          break;
        }
        fx.flash(e, 1.4, SHIELD, 0.12);
        fx.hoop(e, 1.5, SHIELD, 0.25, this.awayFrom(cars[e.car], e, tuning));
        fx.burst('scrap', e, 3, [SHIELD], { speed: 6, up: 3, size: 0.13, life: 0.3 });
        break;
      case 'healed': {
        const { x, y, z } = cars[e.car];
        fx.ring({ x, y, z }, 2.6, '#6ff08a', 2.2, 0.5);
        fx.burst('star', { x, y: y + 1, z }, 12, ['#6ff08a', '#d6ffd9'], { speed: 3, up: 7, size: 0.6, life: 0.7 });
        break;
      }
      case 'landed':
        fx.ring(e, 4, SLOT_COLORS[e.slot], 0.9);
        fx.burst('smoke', e, 14, [DUST, SMOKE], { speed: 6, up: 2, size: 1.1, life: 0.6, height: 0.2 });
        break;
      case 'taken': {
        const { x, y, z } = cars[e.car];
        fx.flash({ x: e.x, y: e.y + 1.2, z: e.z }, 3, '#ffffff', 0.14);
        fx.ring({ x, y, z }, 4.5, SLOT_COLORS[e.slot], 2, 0.5);
        fx.burst('star', { x, y: y + 1, z }, 16, [SLOT_COLORS[e.slot], '#ffffff'], { speed: 6, up: 8, size: 0.7, life: 0.6 });
        break;
      }
      case 'skill': {
        // `boosted` and not `kit`: a car without skills may have borrowed this one.
        const { template } = tuning.cars[cars[e.car].model].boosted[e.slot];
        if (template === 'stealth') this.flush(cars[e.car], e.on, tuning, me);
        if (template === 'ward' && !secret(e.car)) this.lid(cars[e.car], e.on, tuning);
        break;
      }
      case 'mineSet':
        // Stuck to the ground with a smack.
        fx.hoop({ x: e.x, y: e.y + 0.08, z: e.z }, 1.3, '#ffffff', 0.22);
        fx.crown(e, 0.55, 0.7, WATER[1], 0.3);
        fx.burst('drop', e, 6, WATER, { speed: 2.5, up: 3.5, size: 0.25 });
        break;
      case 'mineBurst': {
        const { color } = views[e.owner];
        const top = { x: e.x, y: e.y + 0.8, z: e.z };
        if (!e.caught) {
          // Only broken: rubber and a little water.
          fx.flash(top, 1.6, SPARK, 0.1);
          fx.hoop({ x: e.x, y: e.y + 0.08, z: e.z }, 1.6 * e.size, '#ffffff', 0.25);
          fx.burst('scrap', top, 5, [color, '#d9b48a'], { speed: 5, up: 6, size: 0.24, life: 0.6 });
          fx.burst('drop', e, 5, WATER, { speed: 4, up: 5, size: 0.35, life: 0.5 });
          break;
        }
        fx.flash(top, 4 * e.size, '#ffffff', 0.08);
        fx.crown(e, 1.5 * e.size, 2.2 * e.size, WATER[1], 0.5);
        fx.hoop({ x: e.x, y: e.y + 0.08, z: e.z }, 3.4 * e.size + 1.6, '#ffffff', 0.3);
        fx.hoop({ x: e.x, y: e.y + 0.1, z: e.z }, 2.4 * e.size + 1.2, color, 0.45);
        fx.burst('drop', e, 16 * e.size, WATER, { speed: 3 + 2 * e.size, up: 6 + 3 * e.size, size: 0.42, life: 0.7, stain: 0.36 });
        fx.glints(top, 5, ['#ffffff', color], { reach: 1.5 * e.size, size: 0.9, life: 0.35 });
        break;
      }
      case 'knockout':
        this.explode(e, views[e.car].color);
        break;
      case 'respawn': {
        const { x, y, z } = cars[e.car];
        const { color } = views[e.car];
        this.stains[e.car] = []; // it comes back clean, however soon
        fx.ring({ x, y, z }, 4, color, 0.8, 0.45);
        if (e.car !== me) fx.column({ x, y, z }, 2.2, 14, color, 0.7);
        break;
      }
    }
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
  private land(hit: Extract<SimEvent, { type: 'hit' }>, stopped: boolean, world: World, views: CarView[], tuning: Tuning): void {
    this.struck = null;
    const c = world.cars[hit.car];
    const spec = tuning.cars[c.model];
    const look = shotLook(tuning.cars[hit.model].id);
    const out = this.awayFrom(c, hit, tuning);
    if (stopped) return look.blocked(this.fx, hit, out);
    look.hitCar(this.fx, hit, out, views[hit.car].color);
    if (!look.stain) return;
    // The shot ends on a cylinder around the car, which is wider than the car: the blot goes on the body inside it.
    const sin = Math.sin(c.yaw);
    const cos = Math.cos(c.yaw);
    const way = { x: out.x * cos - out.z * sin, y: out.y, z: out.x * sin + out.z * cos };
    const flat = Math.hypot(way.x, way.z) || 1;
    const [a, b] = [spec.size.width * 0.4, spec.size.length * 0.44];
    const edge = (a * b) / Math.hypot((b * way.x) / flat, (a * way.z) / flat);
    const stains = (this.stains[hit.car] ??= []);
    if (stains.length >= STAINS) stains.shift();
    stains.push({
      x: (way.x / flat) * edge, y: clamp(hit.y - c.y, 0.5, views[hit.car].roof), z: (way.z / flat) * edge, out: way,
      born: this.time, size: this.fx.random(0.5, 0.72), color: rgb(look.stain), roll: this.fx.random(0, 6),
    });
  }

  /** Light up the barrel a shot came from, and remember it. A giant thing just takes off from the roof. */
  private muzzle(world: World, e: Extract<SimEvent, { type: 'shot' }>, view: CarView, tuning: Tuning): void {
    const c = world.cars[e.car];
    const p = world.projectiles.find((o) => o.id === e.shot); // gone if it hit something on its very first tick
    if (p && p.thing >= 0) {
      const at = { x: c.x, y: p.y, z: c.z };
      view.kick(true);
      this.fx.flash(at, 3.4, SLOT_COLORS[ATTACK], 0.12);
      this.fx.burst('smoke', at, 8, [SMOKE], { speed: 5, up: 1.5, size: 1, life: 0.35 });
      return;
    }
    const tip = view.muzzle(c, e.barrel);
    const flat = Math.cos(c.aimPitch);
    view.kick();
    // What comes out of the barrel rides along, or a fast car would leave it behind.
    shotLook(tuning.cars[c.model].id).muzzle(this.fx, tip, { x: Math.sin(c.aimYaw) * flat, y: Math.sin(c.aimPitch), z: Math.cos(c.aimYaw) * flat }, c, view.color);
    if (!p) return;
    const from = { x: p.x - p.dx * p.flown, y: p.y - p.dy * p.flown, z: p.z - p.dz * p.flown };
    const off = { x: tip.x - from.x, y: tip.y - from.y, z: tip.z - from.z };
    const ahead = off.x * p.dx + off.y * p.dy + off.z * p.dz;
    this.starts.set(p.id, { x: off.x - p.dx * ahead, y: off.y - p.dy * ahead, z: off.z - p.dz * ahead, ahead });
  }

  /**
   * Xả Nước: down the drain in a whirlpool, or back up on a column of water. Both can be seen by everybody. The column
   * tells the others where to look. The player's own car gets none: it drives on at once, and the column would stand
   * between it and the camera.
   */
  private flush(c: CarState, going: boolean, tuning: Tuning, me: number): void {
    const { fx } = this;
    const { radius } = tuning.cars[c.model];
    const ground = { x: c.x, y: c.y, z: c.z };
    if (going) {
      fx.swirl(ground, radius * 2.3, 0.6, true);
      fx.crown(ground, radius * 1.1, 1.5, WATER[1], 0.4);
      fx.hoop({ ...ground, y: c.y + 0.08 }, radius * 2.8, '#ffffff', 0.3);
      // Whatever is around is pulled in.
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 2 * Math.PI + fx.random(0, 0.4);
        const r = radius * 2;
        fx.add('drop', {
          x: c.x + Math.sin(a) * r, y: c.y + fx.random(0.3, 1.6), z: c.z + Math.cos(a) * r,
          vx: -Math.sin(a) * 7 + Math.cos(a) * 4, vy: -1.5, vz: -Math.cos(a) * 7 - Math.sin(a) * 4,
          size: fx.random(0.3, 0.5), life: 0.32, color: WATER[i % 3],
        });
      }
      fx.burst('smoke', ground, 6, FOAM, { speed: 3, up: 1, size: 0.7, life: 0.4, height: 0.2 });
      return;
    }
    const own = c.id === me;
    fx.crown(ground, radius * 1.55, own ? 1.6 : 2.2, WATER[1], own ? 0.4 : 0.55);
    fx.hoop({ ...ground, y: c.y + 0.08 }, radius * 3.7, '#ffffff', 0.35);
    fx.hoop({ ...ground, y: c.y + 0.1 }, radius * 2.6, WATER[2], 0.5);
    fx.swirl(ground, radius * 2.2, 1.3, false);
    fx.burst('drop', { ...ground, y: c.y + 1 }, 26, WATER, { speed: 5, up: own ? 8 : 12, size: 0.5, life: 0.9, stain: 0.4 });
    if (own) return;
    fx.jet(ground, radius * 0.95, 4.6, 0.65);
    fx.burst('smoke', { ...ground, y: c.y + 4 }, 8, FOAM, { speed: 3, up: 2, size: 1.1, life: 0.5 });
    fx.column(c, 1.4, 8, CAR.water, 0.4);
  }

  /** Đậy Nắp: the lid shuts and a bubble jumps up around the car, or the bubble bursts and the lid opens. */
  private lid(c: CarState, shut: boolean, tuning: Tuning): void {
    const { fx } = this;
    const { size } = tuning.cars[c.model];
    const golden = has(c, 'mirror') || c.slots[DEFENSE].strong;
    const color = golden ? SLOT_COLORS[DEFENSE] : SHIELD;
    const wide = Math.hypot(size.width, size.length) * 0.6;
    const middle = { x: c.x, y: c.y + size.height * 0.5, z: c.z };
    if (shut) {
      fx.hoop({ x: c.x, y: c.y + 0.08, z: c.z }, wide * 1.5, '#ffffff', 0.25);
      fx.flash({ x: c.x, y: c.y + size.height * 0.6, z: c.z }, 1.6, '#ffffff', 0.06);
      fx.glints(middle, 6, ['#ffffff', color], { reach: wide * 1.2, size: 0.8, life: 0.35 });
      return;
    }
    // It bursts like a soap bubble.
    fx.hoop(middle, wide * 1.4, color, 0.25);
    fx.burst('drop', middle, 12, [color, '#ffffff', WATER[1]], { speed: 6, up: 4, size: 0.4, life: 0.45 });
    fx.glints(middle, 4, ['#ffffff'], { reach: wide, size: 0.6, life: 0.25 });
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
