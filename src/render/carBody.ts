import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { clamp } from '../game/math';
import type { CarSpec } from '../game/tuning';
import type { Materials } from './materials';
import { MeshKit } from './meshKit';
import { CAR, mix } from './palette';

// Cars out of simple blocks at their real sizes, until the Tripo models arrive in milestone 5.
// Bồn Cầu already looks like itself, because it is the car with skills. The other nine are boxes.

type Vec3 = [x: number, y: number, z: number];

/** Meshes every car shares. Only instances of them show. */
export interface CarParts {
  wheel: Mesh;
  /** Two rail guns on one mount, at their real size. */
  guns: Mesh;
  /** Bồn Cầu only. The lid turns around its back edge, and lies flat at rotation 0. */
  lid: Mesh;
  driver: Mesh;
  shadow: Mesh;
}

/** Where the moving parts sit, in metres from the middle of the car on the ground. null: this car has none. */
export interface CarBody {
  mesh: Mesh;
  guns: Vec3 | null;
  lid: Vec3 | null;
  driver: Vec3 | null;
}

/** From the mount to the tip of a barrel, and from the middle to each barrel. */
export const BARREL = { length: 1.75, side: 0.46, up: 0.3 };

const LID_LENGTH = 1.3;

export function buildCarParts(scene: Scene, materials: Materials, shadow: Mesh): CarParts {
  const wheel = new MeshKit(0.06)
    .cylinder({ bottom: 1, height: 0.42, sides: 18 }, [0, 0, 0], CAR.rubber, 'x')
    .cylinder({ bottom: 0.55, height: 0.46, sides: 6 }, [0, 0, 0], CAR.hub, 'x')
    .build('wheel', scene);

  const guns = new MeshKit(0.035).box([1.1, 0.14, 0.3], [0, 0.07, 0], CAR.metal);
  for (const side of [-1, 1]) {
    const x = side * BARREL.side;
    guns
      .box([0.34, 0.34, 0.8], [x, BARREL.up, 0.1], CAR.metalLight)
      .box([0.2, 0.12, 0.34], [x, BARREL.up + 0.2, -0.1], CAR.metal)
      .box([0.28, 0.09, 1.25], [x, BARREL.up + 0.11, BARREL.length - 0.65], CAR.metal)
      .box([0.28, 0.09, 1.25], [x, BARREL.up - 0.11, BARREL.length - 0.65], CAR.metal)
      .box([0.12, 0.1, 1.1], [x, BARREL.up, BARREL.length - 0.68], CAR.glow);
  }

  const lid = new MeshKit(0.05)
    .box([1.5, 0.12, LID_LENGTH - 0.45], [0, 0, (LID_LENGTH - 0.45) / 2], CAR.porcelain)
    .cylinder({ bottom: 1.5, height: 0.12, sides: 20 }, [0, 0, LID_LENGTH - 0.75], CAR.porcelain);

  const driver = new MeshKit(0.045)
    .cylinder({ bottom: 0.85, top: 0.62, height: 0.62, sides: 12 }, [0, 0.31, 0], CAR.suit)
    .sphere(0.56, [0, 0.82, 0.04], CAR.skin)
    .sphere(0.74, [0, 0.95, -0.03], CAR.porcelain, 8)
    .box([0.62, 0.2, 0.18], [0, 0.93, 0.3], CAR.metal)
    .box([0.5, 0.13, 0.06], [0, 0.93, 0.4], CAR.glass);

  const parts = { wheel, guns: guns.build('guns', scene), lid: lid.build('lid', scene), driver: driver.build('driver', scene) };
  for (const mesh of Object.values(parts)) {
    mesh.material = materials.paint;
    mesh.isVisible = false;
  }
  return { ...parts, shadow };
}

export const wheelRadius = (s: CarSpec): number => clamp(0.135 * s.size.height, 0.36, 0.46);

/** Stays inside the length, width and height of the spec, so the camera rules hold for the real models too. */
export function buildBody(s: CarSpec, color: string, scene: Scene): CarBody {
  return s.id === 'toilet' ? buildToilet(s, color, scene) : buildBox(s, color, scene);
}

function buildToilet(s: CarSpec, color: string, scene: Scene): CarBody {
  const { width: w, length: l } = s.size;
  const r = wheelRadius(s);
  const tankZ = -0.86;
  const bowlZ = 0.26;
  const kit = new MeshKit()
    // Underneath
    .box([w * 0.6, 0.28, l * 0.92], [0, r + 0.04, 0], CAR.metal)
    .box([w * 0.8, 0.2, 0.9], [0, r + 0.2, -0.05], color)
    .box([w * 0.84, 0.3, 0.2], [0, r + 0.02, l / 2 - 0.12], CAR.metalLight)
    // The bowl
    .cylinder({ bottom: 0.95, top: 1.1, height: 0.45, sides: 16 }, [0, 0.9, bowlZ], CAR.porcelainShade)
    .cylinder({ bottom: 1.1, top: 1.62, height: 0.55, sides: 20 }, [0, 1.38, bowlZ], CAR.porcelain)
    .cylinder({ bottom: 1.74, height: 0.14, sides: 20 }, [0, 1.7, bowlZ], color)
    .cylinder({ bottom: 1.26, height: 0.03, sides: 20 }, [0, 1.775, bowlZ], CAR.metal)
    // The tank, which is what its driver sees all the time
    .box([0.95, 0.62, 0.5], [0, 1.14, tankZ], CAR.porcelainShade)
    .box([1.62, 1.12, 0.62], [0, 1.98, tankZ], CAR.porcelain)
    .box([1.78, 0.16, 0.76], [0, 2.62, tankZ], color)
    .box([1.64, 0.13, 0.05], [0, 1.72, tankZ - 0.32], color)
    .box([0.06, 0.74, 0.04], [-0.52, 2.15, tankZ - 0.32], CAR.glow)
    .box([0.06, 0.74, 0.04], [0.52, 2.15, tankZ - 0.32], CAR.glow)
    // The heart of it, front and back
    .cylinder({ bottom: 0.58, height: 0.16, sides: 6 }, [0, 0.98, -l / 2 + 0.18], CAR.metalLight, 'z')
    .cylinder({ bottom: 0.38, height: 0.22, sides: 6 }, [0, 0.98, -l / 2 + 0.18], CAR.glow, 'z')
    .cylinder({ bottom: 0.34, height: 0.12, sides: 6 }, [0, 1.25, bowlZ + 0.68], CAR.glow, 'z');
  for (const side of [-1, 1]) {
    kit
      .cylinder({ bottom: 0.4, top: 0.32, height: 0.6, sides: 12 }, [side * 0.7, 1.12, -0.86], CAR.metal, 'z')
      .cylinder({ bottom: 0.26, height: 0.1, sides: 12 }, [side * 0.7, 1.12, -1.18], CAR.glow, 'z')
      .cylinder({ bottom: 0.2, height: 0.42, sides: 10 }, [side * 0.92, 2.0, tankZ], CAR.water)
      .cylinder({ bottom: 0.26, height: 0.08, sides: 10 }, [side * 0.92, 2.22, tankZ], CAR.copper)
      .cylinder({ bottom: 0.26, height: 0.08, sides: 10 }, [side * 0.92, 1.78, tankZ], CAR.copper)
      .sphere(0.28, [side * 0.55, 0.98, l / 2 - 0.2], CAR.lamp);
  }
  return {
    mesh: kit.build(`car-${s.id}`, scene),
    guns: [0, 2.7, tankZ],
    lid: [0, 1.84, tankZ + 0.42],
    driver: [0, 1.5, bowlZ - 0.02],
  };
}

function buildBox(s: CarSpec, color: string, scene: Scene): CarBody {
  const { length: l, width: w, height: h } = s.size;
  const r = wheelRadius(s);
  const floor = r + 0.12;
  const bodyHeight = 0.36 * h;
  const cabinHeight = 0.22 * h;
  const top = floor + bodyHeight;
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
  return { mesh, guns: null, lid: null, driver: null };
}
