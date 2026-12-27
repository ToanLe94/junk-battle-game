import '@babylonjs/core/Meshes/instancedMesh'; // createInstance() needs the side effect
import { Color4 } from '@babylonjs/core/Maths/math.color';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { groundAt, type Arena } from '../game/arena';
import type { CarState } from '../game/car';
import { has } from '../game/effects';
import { DEG, DT, clamp, lerp } from '../game/math';
import { ATTACK, type CarSpec, type Tuning } from '../game/tuning';
import { BlockBody, type CarBody, type CarParts } from './carBody';
import { ModelBody, type CarModel } from './carModel';
import type { Materials } from './materials';

// The body leans, dives and squashes; that is only for show and never reaches the simulation.

const MAX_LEAN = 6 * DEG;
const MAX_DIVE = 4 * DEG;
/** Seconds. */
const FLASH = 0.09;
const VANISH = 0.32;
/** How strong the light under a car is, 0..1. */
const GLOW = 0.6;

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

/** What only the player at this screen may know, or decides without waiting for the next tick. */
export interface OwnView {
  aim: { yaw: number; pitch: number };
}

export class CarView {
  /** Position, heading and the slope of the ground. */
  private readonly root: TransformNode;
  /** Everything that leans and squashes on top of the wheels. */
  private readonly chassis: TransformNode;
  private readonly shadow: InstancedMesh;
  private readonly glow: InstancedMesh;
  private readonly glowColor: Color4;
  private body: CarBody | null = null;
  private model = -1;

  private slopePitch = 0;
  private slopeRoll = 0;
  private lean = 0;
  private dive = 0;
  private squash = 0;
  private squashSpeed = 0;
  /** 0 open, 1 closed. */
  private closed = 0;
  private recoil = 0;
  private flash = 0;
  /** Seconds left of going down the drain, and where that happens: the car itself is already somewhere else. */
  private vanish = 0;
  private drain: Pose = { x: 0, y: 0, z: 0, yaw: 0 };
  private wasHidden = false;

  /** `models` are the cars that have a model of their own, by car id. The others are boxes. */
  constructor(
    id: number, readonly color: string, private readonly parts: CarParts, private readonly scene: Scene,
    private readonly materials: Materials, private readonly models: ReadonlyMap<string, CarModel>,
  ) {
    this.root = new TransformNode(`car${id}`, scene);
    this.chassis = new TransformNode(`chassis${id}`, scene);
    this.chassis.parent = this.root;
    this.chassis.ignoreNonUniformScaling = true; // squashing it must not switch to another shader
    this.shadow = parts.shadow.createInstance(`shadow${id}`);
    this.glow = parts.glow.createInstance(`glow${id}`);
    this.glowColor = Color4.FromHexString(`${color}ff`);
    this.glow.instancedBuffers.color = this.glowColor;
  }

  private setModel(model: number, spec: CarSpec): void {
    this.model = model;
    this.body?.dispose();
    const design = this.models.get(spec.id);
    this.body = design
      ? new ModelBody(design, this.root, this.chassis, this.materials)
      : new BlockBody(spec, this.color, this.parts, this.root, this.chassis, this.scene, this.materials);
  }

  /** Height of whatever is above the middle of the car, in metres. */
  get roof(): number {
    return this.body?.roof ?? 0;
  }

  /** The car touched down at this speed (m/s). */
  land(speed: number): void {
    this.squashSpeed -= Math.min(speed, 16) * 0.35;
  }

  /** A shot left a barrel, or something giant took off from the roof. */
  kick(giant = false): void {
    if (giant) this.squashSpeed -= 5;
    else this.recoil = 1;
  }

  /** Something hit the car. */
  hit(): void {
    this.flash = FLASH;
  }

  /** The tip of a barrel, without the lean of the body: close enough for a flash. */
  muzzle(c: CarState, barrel: number): { x: number; y: number; z: number } {
    const [x, y, z] = this.body?.muzzle(barrel, c.aimYaw - c.yaw, c.aimPitch) ?? [0, 0, 0];
    const sin = Math.sin(c.yaw);
    const cos = Math.cos(c.yaw);
    return { x: c.x + x * cos + z * sin, y: c.y + y, z: c.z - x * sin + z * cos };
  }

  /** `own` is set for the player's own car: it turns its guns at once, and stays in sight while it hides from the others. */
  update(before: CarState, now: CarState, pose: Pose, dt: number, arena: Arena, tuning: Tuning, own?: OwnView): void {
    const spec = tuning.cars[now.model];
    if (this.model !== now.model) this.setModel(now.model, spec);
    const body = this.body!;
    const ease = (time: number) => 1 - Math.exp(-dt / time);
    const sin = Math.sin(pose.yaw);
    const cos = Math.cos(pose.yaw);

    // Follow the ground, or point the nose along the flight path.
    const ground = groundAt(arena, pose.x, pose.z, pose.y, tuning.handling.stepUpHeight);
    const uphill = ground.gx * sin + ground.gz * cos;
    const sideways = ground.gx * cos - ground.gz * sin;
    const speed = now.vx * sin + now.vz * cos;
    const flight = Math.atan2(now.vy, Math.max(8, Math.abs(speed))) * 0.5;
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

    // Down the drain, and back up.
    const hidden = now.alive && has(now, 'stealth');
    if (hidden !== this.wasHidden) {
      this.wasHidden = hidden;
      if (hidden) this.drain = { ...pose };
      this.vanish = hidden && !own ? VANISH : 0;
      if (!hidden) {
        this.squash = -0.6;
        this.squashSpeed = 9;
      }
    }
    this.vanish = Math.max(0, this.vanish - dt);
    const down = this.vanish > 0 ? 1 - this.vanish / VANISH : 0;
    const shown = now.alive && (!hidden || !!own || this.vanish > 0);
    const place = down > 0 ? this.drain : pose;

    // A stiff spring for landings.
    const steps = Math.ceil(dt / 0.008);
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      this.squashSpeed += (-420 * this.squash - 22 * this.squashSpeed) * h;
      this.squash += this.squashSpeed * h;
    }
    const squash = clamp(this.squash, -0.6, 0.18);

    this.root.setEnabled(shown);
    this.root.position.set(place.x, place.y - down * 1.2, place.z);
    this.root.rotation.set(-this.slopePitch, place.yaw + down * down * 9, this.slopeRoll);
    this.root.scaling.setAll(1 - 0.75 * down);
    this.chassis.rotation.set(-this.dive, 0, this.lean);
    this.chassis.scaling.set(1 - squash * 0.4, 1 + squash, 1 - squash * 0.4);

    const shut = has(now, 'invulnerable') ? 1 : 0;
    this.closed += (shut - this.closed) * ease(shut ? 0.03 : 0.07);
    this.recoil *= Math.exp(-dt / 0.05);
    this.flash = Math.max(0, this.flash - dt);
    const ghost = hidden && down === 0;
    body.show({
      steer: now.steer, rolled: speed * dt,
      aimYaw: (own?.aim.yaw ?? now.aimYaw) - pose.yaw, aimPitch: own?.aim.pitch ?? now.aimPitch,
      recoil: this.recoil, closed: this.closed,
      look: ghost ? 'ghost' : this.flash > 0 ? 'white' : 'paint',
      armed: now.slots[ATTACK].boost === 0, // a giant thing takes the place of the guns
    });

    // The blob stays on the ground and shrinks as the car goes up: that is how a jump reads from above.
    // Around it lies light in the colour of the player, which tells two cars of the same kind apart.
    const drop = Math.max(0, pose.y - ground.y);
    const size = clamp(1 - drop * 0.09, 0.45, 1);
    for (const [blob, grow, lift] of [[this.shadow, 1, 0.04], [this.glow, 1.5, 0.03]] as const) {
      blob.setEnabled(shown && !hidden);
      blob.position.set(pose.x, ground.y + lift, pose.z);
      blob.rotation.set(-Math.atan(uphill), pose.yaw, Math.atan(sideways));
      blob.scaling.set(spec.size.width * 1.25 * size * grow, 1, spec.size.length * 1.2 * size * grow);
    }
    this.glowColor.a = GLOW * (1 - down) * clamp(1 - drop * 0.25, 0, 1);
  }

  dispose(): void {
    this.body?.dispose();
    this.shadow.dispose();
    this.glow.dispose();
    this.root.dispose();
  }
}
