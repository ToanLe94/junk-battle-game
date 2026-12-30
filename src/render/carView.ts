import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { BOTTOM, groundAt, type Arena } from '../game/arena';
import type { CarState } from '../game/car';
import { has, hides, strongest } from '../game/effects';
import { pressureOf } from '../game/kit';
import { DEG, DT, clamp, lerp } from '../game/math';
import { ATTACK, GIANT, MOVE, type CarSpec, type Tuning } from '../game/tuning';
import { BlockBody, type CarBody, type CarParts } from './carBody';
import { ModelBody, type CarModel } from './carModel';
import type { Point } from './ground';
import type { Materials } from './materials';
import { rgb, type Rgb } from './palette';
import type { Vec3 } from './rig';
import { SINKS, sunk } from './sinking';

// The body leans, dives and squashes; that is only for show and never reaches the simulation.

const MAX_LEAN = 6 * DEG;
const MAX_DIVE = 4 * DEG;
/** Seconds. */
const FLASH = 0.09;
/** A car that hides shows for so many seconds when something hits it. */
const SHOWN = 0.25;
/** How strong the light under a car is, 0..1. */
const GLOW = 0.6;
/** A car this many metres from the camera is drawn with fewer triangles, until it is this much closer again. */
const FAR = { from: 14, slack: 1.5 };

const TURN = 2 * Math.PI;
/** Radians a second: a car that spins around itself, and the drum of a washing machine at work. */
const WHIRL = 2.4 * TURN;
const DRUM = 3 * TURN;
/**
 * What becomes of a car while it rushes: something else is drawn in its place (a ball of laundry, a giant knife: kits/*.ts), or it
 * spins like a top.
 */
const RUSHING: Record<string, 'gone' | 'spins'> = { washingMachine: 'gone', choppingBoard: 'gone', blender: 'spins' };
/** A knife is drawn back, cuts from one side to the other, and goes back to its place: seconds after the cut began, and where it is then, as a share of `ARC`. */
const CUT: [at: number, where: number][] = [[0, 0], [0.04, -1], [0.17, 1], [0.24, 1], [0.5, 0]];
/** How far a knife swings to each side, radians. */
const ARC = 70 * DEG;
/** A car that sinks into the clouds rolls over this fast, radians a second, and is still there for so many seconds after they have begun to close over it. */
const ROLLS = 2.6;
const CLOSING = 0.15;

/** Where a knife is so many seconds after it began to cut. */
function cutAt(time: number): number {
  const i = CUT.findIndex(([at]) => at > time);
  if (i <= 0) return 0;
  const [[from, a], [to, b]] = [CUT[i - 1], CUT[i]];
  const t = (time - from) / (to - from);
  return lerp(a, b, t * t * (3 - 2 * t));
}

/** Where a car is drawn this frame. */
export interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** Between the last two ticks, or right at the newest one after the car was put somewhere else. */
export function interpolate(before: CarState, now: CarState, alpha: number): Pose {
  const t = before.teleports === now.teleports ? alpha : 1;
  return {
    x: lerp(before.x, now.x, t), y: lerp(before.y, now.y, t), z: lerp(before.z, now.z, t), yaw: lerp(before.yaw, now.yaw, t),
  };
}

/** A point given in metres from where a car stands, x to its right and z to its nose, in the arena. */
export function ahead({ x, y, z, yaw }: Pose, [right, up, on]: readonly [number, number, number]): Point {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return { x: x + right * cos + on * sin, y: y + up, z: z - right * sin + on * cos };
}

/** Where the exhausts end in a car whose model does not say so: low at the back, one on each side. */
const plainVents = ({ size: { width, length } }: CarSpec): Vec3[] => [-1, 1].map((side) => [side * width * 0.24, 0.72, 0.15 - length / 2]);

/** For a car without a drum: the middle of its nose. */
const plainMouth = ({ size: { height, length } }: CarSpec): Vec3 => [0, 0.5 * height, length / 2];

/** What only the player at this screen may know, or decides without waiting for the next tick. */
export interface OwnView {
  aim: { yaw: number; pitch: number };
}

export class CarView {
  /** Position, heading and the slope of the ground. */
  private readonly root: TransformNode;
  /** Everything that leans and squashes on top of the wheels. */
  private readonly chassis: TransformNode;
  private readonly light: Rgb;
  /** The model it wears, and where things come out of that. It has one from the start: effects ask for these before the car is drawn. */
  private body!: CarBody;
  private exhausts!: Vec3[];
  private front!: Vec3;
  private model!: number;

  private slopePitch = 0;
  private slopeRoll = 0;
  private lean = 0;
  private dive = 0;
  private squash = 0;
  private squashSpeed = 0;
  /** 0 open, 1 closed. */
  private closed = 0;
  private recoil = 0;
  private toss = 0;
  private flash = 0;
  /** Seconds for which a hit goes on showing a car that hides. */
  private shown = 0;
  private far = false;
  /** How far it has spun around itself, and its drum: radians. */
  private turned = 0;
  private drum = 0;
  private drumSpeed = 0;
  /** How far it has turned over backwards since something threw it up, radians, and how fast it does. It turns around its middle, this high up. */
  private tumble = 0;
  private tumbling = 0;
  private middle = 0;
  /** Seconds since its knife began to cut, and from which side: 1 is from the left. */
  private cutting = Infinity;
  private side = 1;
  /** Seconds since it fell off the arena and was out. */
  private sinking = Infinity;
  /** Seconds, for what trembles. */
  private clock = 0;

  /** `model` is which car it is right now. `models` are the cars that have a model of their own, by car id. The others are boxes. */
  constructor(
    id: number, model: number, tuning: Tuning, readonly color: string, private readonly parts: CarParts, private readonly scene: Scene,
    private readonly materials: Materials, private readonly models: ReadonlyMap<string, CarModel>,
  ) {
    this.root = new TransformNode(`car${id}`, scene);
    this.chassis = new TransformNode(`chassis${id}`, scene);
    this.chassis.parent = this.root;
    this.chassis.ignoreNonUniformScaling = true; // squashing it must not switch to another shader
    this.light = rgb(color);
    this.setModel(model, tuning.cars[model]);
  }

  private setModel(model: number, spec: CarSpec): void {
    this.model = model;
    const design = this.models.get(spec.id);
    this.body = design
      ? new ModelBody(design, this.root, this.chassis, this.materials)
      : new BlockBody(spec, this.color, this.parts, this.root, this.chassis, this.scene, this.materials);
    this.middle = spec.size.height / 2;
    this.exhausts = this.body.vents.length ? this.body.vents : plainVents(spec);
    this.front = this.body.mouth ?? plainMouth(spec);
  }

  /** Everything of it that is drawn. */
  get meshes(): AbstractMesh[] {
    return this.root.getChildMeshes();
  }

  /** Height of whatever is above the middle of the car, in metres. */
  get roof(): number {
    return this.body.roof;
  }

  /** The car touched down at this speed (m/s). */
  land(speed: number): void {
    this.squashSpeed -= Math.min(speed, 16) * 0.35;
  }

  /** Something left the car. The guns jump back, 1 for an ordinary shot, and the body is pressed down onto its wheels. */
  kick(recoil: number, press = 0): void {
    this.recoil = Math.max(this.recoil, recoil);
    this.squashSpeed -= press;
  }

  /** The same for a trap: only the gun jumps back that threw it. */
  throwTrap(recoil: number, press = 0): void {
    this.toss = Math.max(this.toss, recoil);
    this.squashSpeed -= press;
  }

  /** Something hit the car. One that hides shows for a moment. */
  hit(): void {
    this.flash = FLASH;
    this.shown = SHOWN;
  }

  /** The car is out because it has fallen off the arena: it goes on falling. */
  sink(): void {
    this.sinking = 0;
  }

  /** Its knife cuts, once from the left and once from the right. Returns 1 when it starts on the left, otherwise -1. */
  cut(): number {
    this.cutting = 0;
    this.squashSpeed -= 1;
    return (this.side = -this.side);
  }

  /** How it really stands: one that spins around itself shows another side. */
  private stance({ x, y, z, yaw }: Pose): Pose {
    return { x, y, z, yaw: yaw + this.turned };
  }

  /** Which way it shows its nose. */
  heading(pose: Pose): number {
    return pose.yaw + this.turned;
  }

  /** How far it has turned over backwards, radians. */
  get over(): number {
    return this.tumble;
  }

  /** A point of the car, given in metres from where it stands: somewhere else while it turns over. */
  spot(pose: Pose, [right, up, on]: Vec3): Point {
    const [sin, cos] = [Math.sin(this.tumble), Math.cos(this.tumble)];
    const above = up - this.middle;
    return ahead(this.stance(pose), [right, this.middle + above * cos + on * sin, on * cos - above * sin]);
  }

  /**
   * The tips of the barrels that can point where the car aims, at least one, for a car that stands at `pose`. Without the
   * lean of the body: close enough for a flash.
   */
  muzzles(c: CarState, pose: Pose = c): Point[] {
    return this.body.muzzles(c.aimYaw - this.stance(pose).yaw, c.aimPitch).map((tip) => this.spot(pose, tip));
  }

  /** The tip of the gun that throws the trap of the car, if it has one for that alone. */
  thrower(c: CarState, pose: Pose = c): Point | null {
    const tip = this.body.thrower(c.aimYaw - this.stance(pose).yaw, c.aimPitch);
    return tip ? this.spot(pose, tip) : null;
  }

  /** The ends of its exhausts, the left one first. */
  vents(pose: Pose): Point[] {
    return this.exhausts.map((end) => this.spot(pose, end));
  }

  /** The middle of the drum in its front. */
  mouth(pose: Pose): Point {
    return this.spot(pose, this.front);
  }

  /** Where its wheels stand, and how big they are: front left, front right, back left, back right. */
  feet(pose: Pose): (Point & { r: number })[] {
    return this.body.feet.map(({ x, z, r }) => ({ ...this.spot(pose, [x, 0, z]), r }));
  }

  /** `eye` is where the camera is. `own` is set for the player's own car: it turns its guns at once. */
  update(before: CarState, now: CarState, pose: Pose, dt: number, arena: Arena, tuning: Tuning, eye: Point, own?: OwnView): void {
    const spec = tuning.cars[now.model];
    if (this.model !== now.model) {
      this.body.dispose();
      this.setModel(now.model, spec);
    }
    const { body } = this;
    const ease = (time: number) => 1 - Math.exp(-dt / time);
    const sin = Math.sin(pose.yaw);
    const cos = Math.cos(pose.yaw);
    const rushing = has(now, 'rush') ? RUSHING[spec.id] : undefined;
    this.move(now, dt, rushing === 'spins');

    // Follow the ground, or point the nose along the flight path.
    const ground = groundAt(arena, pose.x, pose.z, pose.y, tuning.handling.stepUpHeight);
    const uphill = ground.gx * sin + ground.gz * cos;
    const sideways = ground.gx * cos - ground.gz * sin;
    const speed = now.vx * sin + now.vz * cos;
    const flight = this.tumbling > 0 ? 0 : Math.atan2(now.vy, Math.max(8, Math.abs(speed))) * 0.5;
    const follow = ease(now.grounded ? 0.05 : 0.2);
    this.slopePitch += ((now.grounded ? Math.atan(uphill) : flight) - this.slopePitch) * follow;
    this.slopeRoll += ((now.grounded ? Math.atan(sideways) : 0) - this.slopeRoll) * follow;

    // Lean out of the corner, dive under braking.
    const turnRate = (now.yaw - before.yaw) / DT;
    const push = (now.vx - before.vx) * sin + (now.vz - before.vz) * cos;
    const lean = now.grounded ? clamp(turnRate * speed * 0.25 * DEG, -MAX_LEAN, MAX_LEAN) : 0;
    const dive = now.grounded ? clamp((push / DT) * 0.12 * DEG, -MAX_DIVE, MAX_DIVE) : 0;
    this.lean += (lean - this.lean) * ease(0.1);
    this.dive += (dive - this.dive) * ease(0.12);

    // A stiff spring for landings.
    const steps = Math.ceil(dt / 0.008);
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      this.squashSpeed += (-420 * this.squash - 22 * this.squashSpeed) * h;
      this.squash += this.squashSpeed * h;
    }
    const squash = clamp(this.squash, -0.6, 0.18);

    const strain = Math.max(pressureOf(now, ATTACK, tuning) ?? 0, pressureOf(now, MOVE, tuning) ?? 0);
    const stance = this.stance(pose);
    this.sinking = now.alive ? Infinity : this.sinking + dt;
    const sinks = this.sinking < SINKS + CLOSING;
    // A car that hides is not there for anybody else, but for the moment after a hit, when all of it lights up.
    const cloaked = now.alive && has(now, 'cloak');
    this.shown = Math.max(0, this.shown - dt);
    const unseen = hides(now, !!own) && this.shown === 0;
    this.root.setEnabled((now.alive || sinks) && rushing !== 'gone' && !unseen);
    const foot = this.spot(pose, [0, 0, 0]);
    this.root.position.set(foot.x, foot.y - (sinks ? sunk(arena, tuning, this.sinking) : 0), foot.z);
    // The slope is known along its real nose and across it.
    const [st, ct] = [Math.sin(this.turned), Math.cos(this.turned)];
    this.root.rotation.set(-(this.slopePitch * ct + this.slopeRoll * st) - this.tumble, stance.yaw, this.slopeRoll * ct - this.slopePitch * st + (sinks ? ROLLS * this.sinking : 0));
    this.chassis.rotation.set(-this.dive, 0, this.lean + 0.014 * strain * Math.sin(this.clock * 61));
    this.chassis.scaling.set(1 - squash * 0.4, 1 + squash, 1 - squash * 0.4);
    this.chassis.position.y = 0.035 * strain * Math.abs(Math.sin(this.clock * 47));

    const shut = has(now, 'invulnerable') ? 1 : 0;
    this.closed += (shut - this.closed) * ease(shut ? 0.03 : 0.07);
    this.recoil *= Math.exp(-dt / 0.05);
    this.toss *= Math.exp(-dt / 0.05);
    this.flash = Math.max(0, this.flash - dt);
    this.far = Math.hypot(pose.x - eye.x, pose.y - eye.y, pose.z - eye.z) > FAR.from - (this.far ? FAR.slack : 0);
    const { boost, kind } = now.slots[ATTACK];
    body.show({
      steer: now.steer, rolled: speed * dt,
      aimYaw: (own?.aim.yaw ?? now.aimYaw) - stance.yaw, aimPitch: own?.aim.pitch ?? now.aimPitch,
      recoil: this.recoil, toss: this.toss, closed: this.closed, drum: this.drum, blade: ARC * this.side * cutAt(this.cutting),
      far: this.far, dt,
      look: this.flash > 0 || (cloaked && !own) ? 'white' : cloaked ? 'ghost' : 'paint',
      armed: boost === 0 || kind !== GIANT, // a giant thing takes the place of the guns
    });

    // The shadow stays on the ground and shrinks as the car goes up: that is how a jump reads from above.
    // Around it lies light in the colour of the player, which tells two cars of the same kind apart.
    if (!now.alive || ground.y <= BOTTOM || unseen) return;
    const drop = Math.max(0, stance.y - ground.y);
    const size = clamp(1 - drop * 0.09, 0.45, 1);
    this.parts.shadows.add({
      car: stance, ground, color: this.light, light: GLOW * clamp(1 - drop * 0.25, 0, 1),
      width: spec.size.width * 1.25 * size, length: spec.size.length * 1.2 * size,
    });
  }

  /** What skills do to it: it spins, or turns over in the air. */
  private move(c: CarState, dt: number, spins: boolean): void {
    this.clock += dt;
    this.cutting += dt;
    if (spins) this.turned += WHIRL * dt;
    else if (this.turned > 0) {
      // On to where it looks ahead again
      const end = Math.ceil(this.turned / TURN - 1e-6) * TURN;
      this.turned += WHIRL * dt;
      if (this.turned >= end || !c.alive) this.turned = 0;
    }
    // Whatever a washing machine does, its drum turns for it.
    const busy = c.slots.some(({ active }) => active > 0);
    this.drumSpeed += ((busy ? DRUM : 0) - this.drumSpeed) * (1 - Math.exp(-dt / 0.15));
    this.drum = (this.drum + this.drumSpeed * dt) % TURN;
    // Once around by the time it comes down, and on its wheels at once if that is sooner. Whoever hears of it late sees it turn faster.
    const thrown = strongest(c, 'launch');
    if (thrown && this.tumbling === 0) this.tumbling = TURN / (thrown.time * DT);
    if (this.tumbling > 0) this.tumble = Math.min(TURN, this.tumble + (c.grounded ? 3 * TURN : this.tumbling) * dt);
    if ((!thrown && this.tumble === TURN) || !c.alive) this.tumble = this.tumbling = 0;
  }

  dispose(): void {
    this.body.dispose();
    this.root.dispose();
  }
}
