import '@babylonjs/core/Meshes/instancedMesh'; // createInstance() needs the side effect
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { DEG } from '../game/math';
import { FRONT_WHEEL_ANGLE, type BodyFrame, type CarBody } from './carBody';
import { readGlb, type Glb, type GlbPart } from './glb';
import type { Materials } from './materials';
import { withOutline } from './outline';
import { muzzlesOf, onTurret, placeOf, roleOf, type Vec3 } from './rig';

// Cars that look like their design: the models in assets/models, made by Tripo from the concept pictures and cut into
// moving parts by tools/bake-car.mjs. The names of the parts say what they do (design/systems/car-models.md).

/** Every model in assets/models, by car id. Vite turns each into the address of a file. */
const FILES = import.meta.glob<string>('../../assets/models/*.glb', { query: '?url', import: 'default', eager: true });

/** Thickness of the line around every piece, metres. */
const OUTLINE = 0.035;
/** The pictures are drawings with their own light and shade. This much of them shows whatever the light of the arena does. */
const OWN_LIGHT = 0.42;
/** Metres a gun jumps back when it fires, and a driver ducks under a closing lid. */
const RECOIL = 0.22;
const DUCK = 0.75;

/** A model ready to be put on wheels. */
export interface CarModel {
  parts: GlbPart[];
  /** One for each mesh of the file, outline included. Never drawn themselves: cars get copies. */
  meshes: Mesh[];
  material: StandardMaterial;
  roof: number;
}

/** Fetch every model there is. A car whose model does not arrive is drawn as a box, and the console says why. */
export async function loadCarModels(scene: Scene): Promise<Map<string, CarModel>> {
  const models = new Map<string, CarModel>();
  await Promise.all(Object.entries(FILES).map(async ([path, url]) => {
    const id = /([^/]+)\.glb$/.exec(path)![1];
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      models.set(id, await buildCarModel(id, readGlb(new Uint8Array(await response.arrayBuffer())), scene));
    } catch (e) {
      console.warn(`The model of car "${id}" did not load, it is drawn as a box: ${e instanceof Error ? e.message : e}`);
    }
  }));
  return models;
}

/** The meshes and the material of one model, from what its file holds. */
export async function buildCarModel(id: string, glb: Glb, scene: Scene): Promise<CarModel> {
  const material = new StandardMaterial(`car-${id}`, scene);
  material.specularColor = Color3.Black();
  material.emissiveColor = new Color3(OWN_LIGHT, OWN_LIGHT, OWN_LIGHT);
  const address = URL.createObjectURL(new Blob([glb.image.bytes as BlobPart], { type: glb.image.type }));
  try {
    material.diffuseTexture = await new Promise<Texture>((done, failed) => {
      // glTF counts the rows of a picture from the top.
      const texture: Texture = new Texture(address, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE, () => done(texture), () => failed(new Error('its picture cannot be read')));
    });
  } finally {
    URL.revokeObjectURL(address);
  }

  const meshes = glb.meshes.map((shape, i) => {
    const mesh = new Mesh(`${id}-${i}`, scene);
    const data = new VertexData();
    Object.assign(data, withOutline(shape, OUTLINE));
    data.applyToMesh(mesh);
    mesh.material = material;
    mesh.isVisible = false;
    return mesh;
  });
  /** Height of the top of every part above the ground, without the guns: they turn away. */
  const tops = glb.parts.flatMap((part, i) => {
    if (part.mesh < 0 || onTurret(part, glb.parts)) return [];
    const highest = Math.max(...glb.meshes[part.mesh].positions.filter((_, k) => k % 3 === 1));
    return [placeOf(glb.parts, i, 0, 0)[1] + highest * part.scale];
  });
  return { parts: glb.parts, meshes, material, roof: Math.max(...tops) };
}

interface Wheel {
  mesh: AbstractMesh;
  radius: number;
  front: boolean;
  /** Radians it is turned at rest: the wheels of one side are the others turned around. */
  yaw: number;
  angle: number;
}

/** One car built from a model. */
export class ModelBody implements CarBody {
  readonly roof: number;
  /** One for every part, or null for a part that only marks a spot. */
  private readonly nodes: (AbstractMesh | null)[];
  /** The meshes of this car alone, which can change what they are made of. */
  private readonly own: AbstractMesh[] = [];
  private readonly wheels: Wheel[] = [];
  private readonly muzzles: number[];

  /** Wheels stand on `root`. Everything else hangs on `chassis`, which leans and squashes. */
  constructor(private readonly model: CarModel, root: TransformNode, chassis: TransformNode, private readonly materials: Materials) {
    this.roof = model.roof;
    this.muzzles = muzzlesOf(model.parts);
    this.nodes = model.parts.map((part) => {
      if (part.mesh < 0) return null;
      const wheel = roleOf(part) === 'wheel';
      // All wheels of all cars of this kind are drawn in one go. They pay for it by never changing colour.
      const mesh = wheel ? model.meshes[part.mesh].createInstance(part.name) : model.meshes[part.mesh].clone(part.name);
      mesh.isVisible = true;
      mesh.position.set(part.x, part.y, part.z);
      mesh.rotation.y = part.yaw;
      mesh.scaling.setAll(part.scale);
      if (wheel) this.wheels.push({ mesh, radius: part.extras.radius ?? 0.35, front: part.z > 0, yaw: part.yaw, angle: 0 });
      else this.own.push(mesh);
      return mesh;
    });
    model.parts.forEach((part, i) => {
      const node = this.nodes[i];
      if (node) node.parent = this.nodes[part.parent] ?? (roleOf(part) === 'wheel' ? root : chassis);
    });
  }

  muzzle(barrel: number, aimYaw: number, aimPitch: number): Vec3 {
    if (this.muzzles.length === 0) return [0, this.roof, 0];
    return placeOf(this.model.parts, this.muzzles[barrel % this.muzzles.length], aimYaw, aimPitch);
  }

  show({ steer, rolled, aimYaw, aimPitch, recoil, closed, look, armed }: BodyFrame): void {
    const material = look === 'ghost' ? this.materials.ghost : look === 'white' ? this.materials.white : this.model.material;
    for (const mesh of this.own) mesh.material = material;
    this.model.parts.forEach((part, i) => {
      const node = this.nodes[i];
      if (!node) return;
      switch (roleOf(part)) {
        case 'turret':
          node.rotation.y = part.yaw + aimYaw;
          node.setEnabled(armed);
          break;
        case 'gun':
          node.rotation.x = -aimPitch;
          node.position.z = part.z - RECOIL * recoil;
          break;
        case 'lid':
          node.rotation.x = closed * (part.extras.swing ?? 90) * DEG;
          break;
        case 'driver':
          node.position.y = part.y - DUCK * closed;
          node.setEnabled(closed < 0.8);
          break;
      }
    });
    for (const wheel of this.wheels) {
      wheel.angle = (wheel.angle + rolled / wheel.radius) % (2 * Math.PI);
      // A wheel that is turned around rolls the other way to go the same way.
      wheel.mesh.rotation.set(Math.cos(wheel.yaw) * wheel.angle, wheel.yaw + (wheel.front ? steer * FRONT_WHEEL_ANGLE : 0), 0);
      wheel.mesh.setEnabled(look !== 'ghost');
    }
  }

  dispose(): void {
    for (const node of this.nodes) node?.dispose();
  }
}
