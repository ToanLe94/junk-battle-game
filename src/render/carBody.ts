import '@babylonjs/core/Meshes/instancedMesh'; // createInstance() needs the side effect
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { DEG, clamp } from '../game/math';
import type { CarSpec } from '../game/tuning';
import type { CarShadows } from './carShadows';
import type { Materials } from './materials';
import { MeshKit } from './meshKit';
import { CAR, mix } from './palette';
import type { Foot, Vec3 } from './rig';

// What stands on the wheels of a car. A car with a model in assets/models looks like its design (carModel.ts);
// the others are boxes of their real size, in the colour of their player, until their models are made.

export const FRONT_WHEEL_ANGLE = 25 * DEG;
/** How much of a car that hides is left for its own driver to see, from 0 to 1. */
export const GHOST = 0.36;

/** How a car looks this frame, apart from where it stands and how it leans. */
export interface BodyFrame {
  /** -1..1, as the driver holds the wheel. */
  steer: number;
  /** Metres the car rolled forward since the last frame. */
  rolled: number;
  /** Where the guns point, seen from the nose of the car. Radians. */
  aimYaw: number;
  aimPitch: number;
  /** 1 right after a shot, then back to 0. More after a volley. */
  recoil: number;
  /** The same for the gun that throws traps. */
  toss: number;
  /** 0 open, 1 closed: the lid over the driver of a car that cannot be hurt. */
  closed: number;
  /** How far the drum in its front has gone round, and how far its knife is swung to the right. Radians. */
  drum: number;
  blade: number;
  /** `white` for a moment after a hit. `ghost`: nobody else sees it, and its driver sees through it. */
  look: 'paint' | 'white' | 'ghost';
  /** Are the guns in their place? Not while something giant waits on the roof. */
  armed: boolean;
  /** So far from the camera that fewer triangles will do. */
  far: boolean;
  /** Seconds since the last frame. */
  dt: number;
}

export interface CarBody {
  /** Height of whatever is above the middle of the car, in metres. */
  readonly roof: number;
  /** The ends of the exhausts, the left one first, in metres like `muzzles`. Empty when nothing marks them. */
  readonly vents: Vec3[];
  /** The middle of the drum in its front, or null for a car without one. */
  readonly mouth: Vec3 | null;
  /** Its wheels: front left, front right, back left, back right. */
  readonly feet: Foot[];
  /**
   * The ends of all barrels that can point where the player aims, at least one, in the order they fire. Metres from
   * where the car stands with its nose along +z; the angles as in `BodyFrame`.
   */
  muzzles(aimYaw: number, aimPitch: number): Vec3[];
  /** The end of the gun that throws the trap, or null for a car whose trap leaves the ordinary guns. */
  thrower(aimYaw: number, aimPitch: number): Vec3 | null;
  show(frame: BodyFrame): void;
  dispose(): void;
}

/** What all cars share. */
export interface CarParts {
  /** The wheel of a box car, 1 m across. Only instances of it show. */
  wheel: Mesh;
  shadows: CarShadows;
}

export function buildWheel(scene: Scene, materials: Materials): Mesh {
  const wheel = new MeshKit(0.06)
    .cylinder({ bottom: 1, height: 0.42, sides: 18 }, [0, 0, 0], CAR.rubber, 'x')
    .cylinder({ bottom: 0.55, height: 0.46, sides: 6 }, [0, 0, 0], CAR.hub, 'x')
    .build('wheel', scene);
  wheel.material = materials.paint;
  wheel.isVisible = false;
  return wheel;
}

const wheelRadius = (s: CarSpec): number => clamp(0.135 * s.size.height, 0.36, 0.46);

/** A box on four wheels. It stays inside the length, width and height of the spec, so the camera rules hold for the real models too. */
export class BlockBody implements CarBody {
  readonly roof: number;
  readonly vents: Vec3[] = [];
  readonly mouth = null;
  readonly feet: Foot[];
  private readonly mesh: Mesh;
  private readonly wheels: InstancedMesh[];
  private readonly radius: number;
  private spin = 0;

  /** The body hangs on `chassis`, which leans and squashes. The wheels stand on `root`. */
  constructor(spec: CarSpec, color: string, parts: CarParts, root: TransformNode, chassis: TransformNode, scene: Scene, private readonly materials: Materials) {
    const { length: l, width: w, height: h } = spec.size;
    const r = (this.radius = wheelRadius(spec));
    const floor = r + 0.12;
    const bodyHeight = 0.36 * h;
    const cabinHeight = 0.22 * h;
    const top = floor + bodyHeight;
    const cabinZ = -0.12 * l;
    const light = mix(color, '#ffffff', 0.55);
    this.roof = top + cabinHeight;
    this.mesh = new MeshKit()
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
      .build(`car-${spec.id}`, scene);
    this.mesh.parent = chassis;
    this.feet = [0, 1, 2, 3].map((i) => ({ x: (i % 2 ? 1 : -1) * (w / 2 - r * 0.42), z: (i < 2 ? 1 : -1) * (l / 2 - r * 1.05), r }));
    this.wheels = this.feet.map(({ x, z }, i) => {
      const wheel = parts.wheel.createInstance(`wheel${i}`);
      wheel.parent = root;
      wheel.position.set(x, r, z);
      wheel.scaling.setAll(2 * r);
      return wheel;
    });
  }

  /** It has no guns: whatever it throws comes off the roof. */
  muzzles(): Vec3[] {
    return [[0, this.roof, 0]];
  }

  thrower(): null {
    return null;
  }

  show({ steer, rolled, look }: BodyFrame): void {
    const { white, paint, fadedPaint } = this.materials;
    this.mesh.material = look === 'white' ? white : look === 'ghost' ? fadedPaint : paint;
    this.mesh.visibility = look === 'ghost' ? GHOST : 1;
    this.spin = (this.spin + rolled / this.radius) % (2 * Math.PI);
    this.wheels.forEach((wheel, i) => {
      wheel.rotation.set(this.spin, i < 2 ? steer * FRONT_WHEEL_ANGLE : 0, 0);
      wheel.isVisible = look !== 'ghost'; // all wheels are drawn in one go, so one of them cannot fade
    });
  }

  dispose(): void {
    this.mesh.dispose();
    for (const wheel of this.wheels) wheel.dispose();
  }
}
