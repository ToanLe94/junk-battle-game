import '@babylonjs/core/Meshes/instancedMesh'; // createInstance() needs the side effect
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { groundAt, type Arena } from '../game/arena';
import type { CarState } from '../game/car';
import { has } from '../game/effects';
import { DEG, DT, clamp, lerp } from '../game/math';
import type { CarSpec, Tuning } from '../game/tuning';
import { BARREL, buildBody, wheelRadius, type CarBody, type CarParts } from './carBody';
import type { Materials } from './materials';

// The body leans, dives and squashes; that is only for show and never reaches the simulation.

const MAX_LEAN = 6 * DEG;
const MAX_DIVE = 4 * DEG;
const FRONT_WHEEL_ANGLE = 25 * DEG;
const LID_OPEN = 92 * DEG;
/** Seconds. */
const FLASH = 0.09;
const VANISH = 0.32;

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
  private readonly wheels: InstancedMesh[];
  private readonly guns: InstancedMesh;
  private readonly lid: InstancedMesh;
  private readonly driver: InstancedMesh;
  private readonly shadow: InstancedMesh;
  private body: CarBody | null = null;
  private model = -1;

  private slopePitch = 0;
  private slopeRoll = 0;
  private lean = 0;
  private dive = 0;
  private spin = 0;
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

  constructor(id: number, readonly color: string, parts: CarParts, private readonly scene: Scene, private readonly materials: Materials) {
    this.root = new TransformNode(`car${id}`, scene);
    this.chassis = new TransformNode(`chassis${id}`, scene);
    this.chassis.parent = this.root;
    this.chassis.ignoreNonUniformScaling = true; // squashing it must not switch to another shader
    this.wheels = [0, 1, 2, 3].map((i) => {
      const wheel = parts.wheel.createInstance(`wheel${id}-${i}`);
      wheel.parent = this.root;
      return wheel;
    });
    [this.guns, this.lid, this.driver] = [parts.guns, parts.lid, parts.driver].map((mesh) => {
      const part = mesh.createInstance(`${mesh.name}${id}`);
      part.parent = this.chassis;
      return part;
    });
    this.shadow = parts.shadow.createInstance(`shadow${id}`);
  }

  private setModel(model: number, spec: CarSpec): void {
    this.model = model;
    this.body?.mesh.dispose();
    this.body = buildBody(spec, this.color, this.scene);
    this.body.mesh.parent = this.chassis;

    const { length, width } = spec.size;
    const r = wheelRadius(spec);
    this.wheels.forEach((wheel, i) => {
      wheel.position.set((i % 2 ? 1 : -1) * (width / 2 - r * 0.42), r, (i < 2 ? 1 : -1) * (length / 2 - r * 1.05));
      wheel.scaling.setAll(2 * r);
    });
    if (this.body.lid) this.lid.position.set(...this.body.lid);
  }

  /** The car touched down at this speed (m/s). */
  land(speed: number): void {
    this.squashSpeed -= Math.min(speed, 16) * 0.35;
  }

  /** A shot left a barrel. */
  kick(): void {
    this.recoil = 1;
  }

  /** Something hit the car. */
  hit(): void {
    this.flash = FLASH;
  }

  /** The tip of a barrel, without the lean of the body: close enough for a flash. */
  muzzle(c: CarState, barrel: number): { x: number; y: number; z: number } {
    const [mx, my, mz] = this.body?.guns ?? [0, 2, 0];
    const sin = Math.sin(c.yaw);
    const cos = Math.cos(c.yaw);
    const side = barrel % 2 ? BARREL.side : -BARREL.side;
    const reach = BARREL.length * Math.cos(c.aimPitch);
    return {
      x: c.x + mx * cos + mz * sin + side * Math.cos(c.aimYaw) + reach * Math.sin(c.aimYaw),
      y: c.y + my + BARREL.up + BARREL.length * Math.sin(c.aimPitch),
      z: c.z - mx * sin + mz * cos - side * Math.sin(c.aimYaw) + reach * Math.cos(c.aimYaw),
    };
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

    this.spin = (this.spin + (speed * dt) / wheelRadius(spec)) % (2 * Math.PI);
    this.wheels.forEach((wheel, i) => {
      wheel.rotation.set(this.spin, i < 2 ? now.steer * FRONT_WHEEL_ANGLE : 0, 0);
      wheel.setEnabled(!hidden || down > 0);
    });

    this.flash = Math.max(0, this.flash - dt);
    const { paint, white, ghost } = this.materials;
    body.mesh.material = hidden && down === 0 ? ghost : this.flash > 0 ? white : paint;
    this.updateParts(body, now, pose, dt, hidden && down === 0, own);

    // The blob stays on the ground and shrinks as the car goes up: that is how a jump reads from above.
    const drop = Math.max(0, pose.y - ground.y);
    const size = clamp(1 - drop * 0.09, 0.45, 1);
    this.shadow.setEnabled(shown && !hidden);
    this.shadow.position.set(pose.x, ground.y + 0.04, pose.z);
    this.shadow.rotation.set(-Math.atan(uphill), pose.yaw, Math.atan(sideways));
    this.shadow.scaling.set(spec.size.width * 1.25 * size, 1, spec.size.length * 1.2 * size);
  }

  /** Guns, lid and driver. A ghost has none of them. */
  private updateParts(body: CarBody, now: CarState, pose: Pose, dt: number, ghost: boolean, own?: OwnView): void {
    this.guns.setEnabled(!!body.guns && !ghost);
    if (body.guns) {
      const yaw = (own?.aim.yaw ?? now.aimYaw) - pose.yaw;
      const pitch = own?.aim.pitch ?? now.aimPitch;
      this.recoil *= Math.exp(-dt / 0.05);
      const back = -0.28 * this.recoil;
      const [x, y, z] = body.guns;
      this.guns.position.set(x + back * Math.sin(yaw), y, z + back * Math.cos(yaw));
      this.guns.rotation.set(-pitch, yaw, 0);
    }

    const shut = has(now, 'invulnerable') ? 1 : 0;
    this.closed += (shut - this.closed) * (1 - Math.exp(-dt / (shut ? 0.03 : 0.07)));
    this.lid.setEnabled(!!body.lid && !ghost);
    this.lid.rotation.x = -LID_OPEN * (1 - this.closed);
    this.driver.setEnabled(!!body.driver && !ghost && this.closed < 0.8);
    if (body.driver) {
      const [x, y, z] = body.driver;
      this.driver.position.set(x, y - 0.75 * this.closed, z);
    }
  }

  dispose(): void {
    this.body?.mesh.dispose();
    this.shadow.dispose();
    this.root.dispose();
  }
}
