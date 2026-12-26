import '@babylonjs/core/Meshes/instancedMesh'; // createInstance() needs the side effect
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { groundAt, type Arena } from '../game/arena';
import type { CarState } from '../game/car';
import { DEG, DT, clamp, lerp } from '../game/math';
import type { CarSpec, Tuning } from '../game/tuning';
import type { Materials } from './materials';
import { MeshKit } from './meshKit';
import { CAR, mix } from './palette';

// Box cars at the real sizes, until the Tripo models arrive in milestone 5.
// The body leans, dives and squashes; that is only for show and never reaches the simulation.

const MAX_LEAN = 6 * DEG;
const MAX_DIVE = 4 * DEG;
const FRONT_WHEEL_ANGLE = 25 * DEG;

/** Meshes every car shares. */
export interface CarParts {
  wheel: Mesh;
  turret: Mesh;
  shadow: Mesh;
}

/** The wheel is built 1 m wide across, the turret for a barrel of 1.5 m; both are scaled per car. */
export function buildCarParts(scene: Scene, materials: Materials, shadow: Mesh): CarParts {
  const wheel = new MeshKit(0.06)
    .cylinder({ bottom: 1, height: 0.42, sides: 18 }, [0, 0, 0], CAR.rubber, 'x')
    .cylinder({ bottom: 0.55, height: 0.46, sides: 6 }, [0, 0, 0], CAR.hub, 'x')
    .build('wheel', scene);
  const turret = new MeshKit(0.04)
    .cylinder({ bottom: 0.8, top: 0.6, height: 0.24 }, [0, 0.12, 0], CAR.metal)
    .box([0.56, 0.34, 0.8], [0, 0.4, -0.05], CAR.metalLight)
    .cylinder({ bottom: 0.17, height: 1.2, sides: 12 }, [-0.15, 0.42, 0.9], CAR.metal, 'z')
    .cylinder({ bottom: 0.17, height: 1.2, sides: 12 }, [0.15, 0.42, 0.9], CAR.metal, 'z')
    .cylinder({ bottom: 0.22, height: 0.2, sides: 12 }, [-0.15, 0.42, 1.45], CAR.glow, 'z')
    .cylinder({ bottom: 0.22, height: 0.2, sides: 12 }, [0.15, 0.42, 1.45], CAR.glow, 'z')
    .build('turret', scene);
  for (const mesh of [wheel, turret]) {
    mesh.material = materials.paint;
    mesh.isVisible = false; // only the instances show
  }
  return { wheel, turret, shadow };
}

const wheelRadius = (s: CarSpec): number => clamp(0.135 * s.size.height, 0.36, 0.46);

/** Stays inside the length, width and height of the spec, so the camera rules hold for the real models too. */
function buildBody(s: CarSpec, color: string, scene: Scene): { mesh: Mesh; roof: number } {
  const { length: l, width: w, height: h } = s.size;
  const r = wheelRadius(s);
  const floor = r + 0.12;
  const bodyHeight = 0.36 * h;
  const cabinHeight = 0.22 * h;
  const top = floor + bodyHeight;
  const roof = top + cabinHeight;
  const cabinZ = -0.12 * l;
  const light = mix(color, '#ffffff', 0.55);
  const mesh = new MeshKit()
    .box([w * 0.62, 0.24, l * 0.94], [0, r, 0], CAR.metal)
    .box([w * 0.8, bodyHeight, l * 0.9], [0, floor + bodyHeight / 2, 0], color)
    .box([w * 0.62, cabinHeight, l * 0.52], [0, top + cabinHeight / 2, cabinZ], light)
    .box([w * 0.52, cabinHeight * 0.6, 0.1], [0, top + cabinHeight * 0.52, cabinZ + l * 0.26 + 0.03], CAR.glass)
    .box([w * 0.88, 0.26, 0.22], [0, floor + 0.1, l / 2 - 0.12], CAR.bumper)
    .box([w * 0.18, 0.05, l * 0.24], [0, top + 0.02, l * 0.3], light)
    .box([w * 0.2, 0.22, 0.12], [-w * 0.26, top - 0.3, l * 0.45 + 0.03], CAR.lamp)
    .box([w * 0.2, 0.22, 0.12], [w * 0.26, top - 0.3, l * 0.45 + 0.03], CAR.lamp)
    .box([w * 0.6, 0.16, 0.1], [0, top - 0.3, -l * 0.45 - 0.02], CAR.tailLamp)
    .cylinder({ bottom: 0.3, height: 0.24, sides: 12 }, [-w * 0.2, floor + 0.12, -l * 0.45 - 0.06], CAR.metalLight, 'z')
    .cylinder({ bottom: 0.3, height: 0.24, sides: 12 }, [w * 0.2, floor + 0.12, -l * 0.45 - 0.06], CAR.metalLight, 'z')
    .build(`car-${s.id}`, scene);
  return { mesh, roof };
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

export class CarView {
  /** Position, heading and the slope of the ground. */
  private readonly root: TransformNode;
  /** Everything that leans and squashes on top of the wheels. */
  private readonly chassis: TransformNode;
  private readonly wheels: InstancedMesh[];
  private readonly turret: InstancedMesh;
  private readonly shadow: InstancedMesh;
  private body: Mesh | null = null;
  private model = -1;

  private slopePitch = 0;
  private slopeRoll = 0;
  private lean = 0;
  private dive = 0;
  private spin = 0;
  private squash = 0;
  private squashSpeed = 0;

  constructor(id: number, readonly color: string, parts: CarParts, private readonly scene: Scene, private readonly materials: Materials) {
    this.root = new TransformNode(`car${id}`, scene);
    this.chassis = new TransformNode(`chassis${id}`, scene);
    this.chassis.parent = this.root;
    this.wheels = [0, 1, 2, 3].map((i) => {
      const wheel = parts.wheel.createInstance(`wheel${id}-${i}`);
      wheel.parent = this.root;
      return wheel;
    });
    this.turret = parts.turret.createInstance(`turret${id}`);
    this.turret.parent = this.chassis;
    this.shadow = parts.shadow.createInstance(`shadow${id}`);
  }

  private setModel(model: number, spec: CarSpec): void {
    this.model = model;
    this.body?.dispose();
    const { mesh, roof } = buildBody(spec, this.color, this.scene);
    mesh.material = this.materials.paint;
    mesh.parent = this.chassis;
    this.body = mesh;

    const { length, width, height } = spec.size;
    const r = wheelRadius(spec);
    this.wheels.forEach((wheel, i) => {
      wheel.position.set((i % 2 ? 1 : -1) * (width / 2 - r * 0.42), r, (i < 2 ? 1 : -1) * (length / 2 - r * 1.05));
      wheel.scaling.setAll(2 * r);
    });
    this.turret.position.set(0, roof, -0.12 * length);
    this.turret.scaling.setAll((height - roof) / 0.6);
  }

  /** The car touched down at this speed (m/s). */
  land(speed: number): void {
    this.squashSpeed -= Math.min(speed, 16) * 0.35;
  }

  /** `aim` overrides the turret direction from the last tick, so the player's own turret never lags. */
  update(before: CarState, now: CarState, pose: Pose, dt: number, arena: Arena, tuning: Tuning, aim?: { yaw: number; pitch: number }): void {
    const spec = tuning.cars[now.model];
    if (this.model !== now.model) this.setModel(now.model, spec);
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

    // A stiff spring for landings.
    const steps = Math.ceil(dt / 0.008);
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      this.squashSpeed += (-420 * this.squash - 22 * this.squashSpeed) * h;
      this.squash += this.squashSpeed * h;
    }
    const squash = clamp(this.squash, -0.22, 0.12);

    this.root.setEnabled(now.alive);
    this.root.position.set(pose.x, pose.y, pose.z);
    this.root.rotation.set(-this.slopePitch, pose.yaw, this.slopeRoll);
    this.chassis.rotation.set(-this.dive, 0, this.lean);
    this.chassis.scaling.set(1 - squash * 0.4, 1 + squash, 1 - squash * 0.4);

    this.spin = (this.spin + (speed * dt) / wheelRadius(spec)) % (2 * Math.PI);
    this.wheels.forEach((wheel, i) => wheel.rotation.set(this.spin, i < 2 ? now.steer * FRONT_WHEEL_ANGLE : 0, 0));

    this.turret.rotation.set(-(aim?.pitch ?? now.aimPitch), (aim?.yaw ?? now.aimYaw) - pose.yaw, 0);

    // The blob stays on the ground and shrinks as the car goes up: that is how a jump reads from above.
    const drop = Math.max(0, pose.y - ground.y);
    const size = clamp(1 - drop * 0.09, 0.45, 1);
    this.shadow.setEnabled(now.alive);
    this.shadow.position.set(pose.x, ground.y + 0.04, pose.z);
    this.shadow.rotation.set(-Math.atan(uphill), pose.yaw, Math.atan(sideways));
    this.shadow.scaling.set(spec.size.width * 1.25 * size, 1, spec.size.length * 1.2 * size);
  }

  dispose(): void {
    this.shadow.dispose();
    this.root.dispose();
  }
}
