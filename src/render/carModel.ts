import '@babylonjs/core/Meshes/instancedMesh'; // createInstance() needs the side effect
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { DEG } from '../game/math';
import { FRONT_WHEEL_ANGLE, GHOST, type BodyFrame, type CarBody } from './carBody';
import { paneOf } from './glass';
import { readGlb, type Glb, type GlbPart } from './glb';
import type { Materials } from './materials';
import { withOutline } from './outline';
import { loadPicture } from './picture';
import { feetOf, liftOf, mouthOf, muzzlesOf, onTurret, placeOf, reaches, roleOf, throwerOf, turnOf, ventsOf, type Foot, type Vec3 } from './rig';

// Cars that look like their design: the models in assets/models, made by Tripo from the concept pictures and cut into
// moving parts by tools/bake-car.mjs. The names of the parts say what they do (design/systems/car-models.md).

/** Every model in assets/models, by car id. Vite turns each into the address of a file. */
const FILES = import.meta.glob<string>('../../assets/models/*.glb', { query: '?url', import: 'default', eager: true });

/** Thickness of the line around every piece, metres. */
const OUTLINE = 0.035;
/** The pictures are drawings with their own light and shade. This much of them shows whatever the light of the arena does. */
const OWN_LIGHT = 0.42;
/** Metres a gun jumps back when it fires (unless its file has a `kick`), and a driver ducks under a closing lid. */
const RECOIL = 0.22;
const DUCK = 0.75;
/** Seconds in which most of the way is done when a turret swings from one end of its reach to the other. */
const SWING = 0.07;

/** A model ready to be put on wheels. */
export interface CarModel {
  parts: GlbPart[];
  /** One for each mesh of the file, outline included. Never drawn themselves: cars get copies. A pane of glass has no outline, and a material of its own. */
  meshes: Mesh[];
  /** How many of the corners each of them lists are for close by. The rest are fewer triangles for a car that is far away. */
  near: number[];
  material: StandardMaterial;
  /** The same, see-through: for a car that hides, as its own driver sees it. */
  ghost: StandardMaterial;
  roof: number;
}

/** Fetch every model there is. A car whose model does not arrive is drawn as a box, and the console says why. */
export async function loadCarModels(scene: Scene, materials: Materials): Promise<Map<string, CarModel>> {
  const models = new Map<string, CarModel>();
  await Promise.all(Object.entries(FILES).map(async ([path, url]) => {
    const id = /([^/]+)\.glb$/.exec(path)![1];
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      models.set(id, await buildCarModel(id, readGlb(new Uint8Array(await response.arrayBuffer())), scene, materials));
    } catch (e) {
      console.warn(`The model of car "${id}" did not load, it is drawn as a box: ${e instanceof Error ? e.message : e}`);
    }
  }));
  return models;
}

/** Draw a mesh the way it looks from close by, or with fewer triangles if it has them. */
function drawAs(mesh: Mesh, near: number, far: boolean): void {
  const [all] = mesh.subMeshes;
  const fewer = mesh.getTotalIndices() - near;
  [all.indexStart, all.indexCount] = far && fewer > 0 ? [near, fewer] : [0, near];
}

/** The meshes and the material of one model, from what its file holds. Its windows are made of the glass that all cars share. */
export async function buildCarModel(id: string, glb: Glb, scene: Scene, { glass }: Pick<Materials, 'glass'>): Promise<CarModel> {
  const material = new StandardMaterial(`car-${id}`, scene);
  material.specularColor = Color3.Black();
  material.emissiveColor = new Color3(OWN_LIGHT, OWN_LIGHT, OWN_LIGHT);
  material.diffuseTexture = await loadPicture(glb.image, scene);

  const panes = new Set(glb.parts.filter((part) => roleOf(part) === 'glass').map((part) => part.mesh));
  const near: number[] = [];
  const meshes = glb.meshes.map((shape, i) => {
    const mesh = new Mesh(`${id}-${i}`, scene);
    if (panes.has(i)) {
      // No black line around a pane: the wall it sits in has one. And it looks the same from any distance.
      const { positions, normals, colors, indices } = paneOf(shape);
      Object.assign(new VertexData(), { positions, normals, colors, indices }).applyToMesh(mesh);
      mesh.hasVertexAlpha = true;
      near.push(indices.length);
      mesh.material = glass;
    } else {
      const { positions, normals, uvs, colors, indices, near: close } = withOutline(shape, OUTLINE);
      Object.assign(new VertexData(), { positions, normals, uvs, colors, indices }).applyToMesh(mesh);
      drawAs(mesh, close, false);
      near.push(close);
      mesh.material = material;
    }
    mesh.isVisible = false;
    return mesh;
  });
  /** Height of the top of every part above the ground, without the guns: they turn away. */
  const tops = glb.parts.flatMap((part, i) => {
    if (part.mesh < 0 || onTurret(part, glb.parts)) return [];
    const highest = Math.max(...glb.meshes[part.mesh].positions.filter((_, k) => k % 3 === 1));
    return [placeOf(glb.parts, i, 0, 0)[1] + highest * part.scale];
  });
  // The same picture, see-through. Only the outside of the car shows through, never the driver and the seats inside it.
  const ghost = new StandardMaterial(`car-${id}-ghost`, scene);
  ghost.specularColor = material.specularColor;
  ghost.emissiveColor = material.emissiveColor;
  ghost.diffuseTexture = material.diffuseTexture;
  ghost.alpha = GHOST;
  ghost.needDepthPrePass = true;
  return { parts: glb.parts, meshes, near, material, ghost, roof: Math.max(...tops) };
}

interface Wheel {
  mesh: AbstractMesh;
  radius: number;
  front: boolean;
  /** Radians it is turned at rest: the wheels of one side are the others turned around. */
  yaw: number;
  angle: number;
}

/** Where a turret was drawn last, how far that was from where it should be, radians, and whether it could point where its player aimed. */
interface Turn {
  yaw: number;
  off: number;
  there: boolean;
}

/** One car built from a model. */
export class ModelBody implements CarBody {
  readonly roof: number;
  readonly vents: Vec3[];
  readonly mouth: Vec3 | null;
  readonly feet: Foot[];
  /** One for every part, or null for a part that only marks a spot. */
  private readonly nodes: (AbstractMesh | null)[];
  /** The meshes of this car alone, which can change what they are made of and how fine they are. `near`: see `CarModel`. Its windows never do. */
  private readonly own: { mesh: Mesh; near: number }[] = [];
  private far = false;
  private readonly wheels: Wheel[] = [];
  private readonly barrels: number[];
  /** The end of the gun for traps, or -1, and the parts that end hangs on. */
  private readonly trap: number;
  private readonly trapGun = new Set<GlbPart>();
  private readonly turns = new Map<GlbPart, Turn>();

  /** Wheels stand on `root`. Everything else hangs on `chassis`, which leans and squashes. */
  constructor(private readonly model: CarModel, root: TransformNode, chassis: TransformNode, private readonly materials: Materials) {
    this.roof = model.roof;
    this.vents = ventsOf(model.parts);
    this.mouth = mouthOf(model.parts);
    this.feet = feetOf(model.parts);
    this.barrels = muzzlesOf(model.parts);
    this.trap = throwerOf(model.parts);
    for (let part = model.parts[this.trap]; part; part = model.parts[part.parent]) this.trapGun.add(part);
    this.nodes = model.parts.map((part) => {
      if (part.mesh < 0) return null;
      const place = (mesh: AbstractMesh) => {
        mesh.isVisible = true;
        mesh.position.set(part.x, part.y, part.z);
        mesh.rotation.y = part.yaw;
        mesh.scaling.setAll(part.scale);
        return mesh;
      };
      if (roleOf(part) === 'wheel') {
        // All wheels of all cars of this kind are drawn in one go. They pay for it by never changing colour.
        const mesh = model.meshes[part.mesh].createInstance(part.name);
        this.wheels.push({ mesh, radius: part.extras.radius ?? 0.35, front: part.z > 0, yaw: part.yaw, angle: 0 });
        return place(mesh);
      }
      const mesh = model.meshes[part.mesh].clone(part.name);
      if (roleOf(part) === 'glass') {
        mesh.hasVertexAlpha = true;
        return place(mesh);
      }
      const near = model.near[part.mesh];
      drawAs(mesh, near, false); // a copy starts with everything there is
      this.own.push({ mesh, near });
      return place(mesh);
    });
    model.parts.forEach((part, i) => {
      const node = this.nodes[i];
      if (node) node.parent = this.nodes[part.parent] ?? (roleOf(part) === 'wheel' ? root : chassis);
    });
  }

  muzzles(aimYaw: number, aimPitch: number): Vec3[] {
    const { parts } = this.model;
    const able = this.barrels.filter((i) => reaches(parts, i, aimYaw));
    if (able.length === 0) return [[0, this.roof, 0]];
    return able.map((i) => placeOf(parts, i, aimYaw, aimPitch));
  }

  thrower(aimYaw: number, aimPitch: number): Vec3 | null {
    return this.trap < 0 ? null : placeOf(this.model.parts, this.trap, aimYaw, aimPitch);
  }

  /** A turret points where its player aims. When it cannot, or could not a moment ago, it swings over instead of jumping. */
  private turn(part: GlbPart, aimYaw: number, dt: number): number {
    const { yaw, there } = turnOf(part, aimYaw);
    const last = this.turns.get(part);
    // While it can follow its player it only makes up for what it was behind, or it would trail after them on a car that spins.
    let off = last ? (there && last.there ? last.off : last.yaw - yaw) * Math.exp(-dt / SWING) : 0;
    if (there && Math.abs(off) < 1 * DEG) off = 0; // nobody could see the difference
    this.turns.set(part, { yaw: yaw + off, off, there });
    return yaw + off;
  }

  show({ steer, rolled, aimYaw, aimPitch, recoil, toss, closed, drum, blade, look, armed, far, dt }: BodyFrame): void {
    const material = look === 'white' ? this.materials.white : look === 'ghost' ? this.model.ghost : this.model.material;
    for (const { mesh, near } of this.own) {
      mesh.material = material;
      if (far !== this.far) drawAs(mesh, near, far);
    }
    this.far = far;
    for (const { mesh } of this.wheels) mesh.isVisible = look !== 'ghost'; // all wheels of a kind are drawn in one go, so one of them cannot fade
    const { parts } = this.model;
    parts.forEach((part, i) => {
      const node = this.nodes[i];
      if (!node) return;
      const throws = this.trapGun.has(part);
      switch (roleOf(part)) {
        case 'turret':
          node.rotation.y = part.yaw + this.turn(part, aimYaw, dt);
          node.setEnabled(armed || throws);
          break;
        case 'gun': {
          const kicked = this.trap < 0 ? Math.max(recoil, toss) : throws ? toss : reaches(parts, i, aimYaw) ? recoil : 0;
          // It jumps back when it fires. One that swings on a shaft would come off it: its file says how far it tips up instead.
          const { kick = 0 } = part.extras;
          node.rotation.x = -liftOf(parts, i, aimYaw, aimPitch) - kick * DEG * kicked;
          node.position.z = part.z - (kick ? 0 : RECOIL * kicked);
          break;
        }
        case 'lid':
          node.rotation.x = closed * (part.extras.swing ?? 90) * DEG;
          break;
        case 'driver':
          node.position.y = part.y - DUCK * closed;
          node.setEnabled(closed < 0.8);
          break;
        case 'drum':
          node.rotation.z = drum;
          break;
        case 'blade':
          node.rotation.y = part.yaw + blade;
          break;
      }
    });
    for (const wheel of this.wheels) {
      const { mesh, radius } = wheel;
      wheel.angle = (wheel.angle + rolled / radius) % (2 * Math.PI);
      // A wheel that is turned around rolls the other way to go the same way.
      mesh.rotation.set(Math.cos(wheel.yaw) * wheel.angle, wheel.yaw + (wheel.front ? steer * FRONT_WHEEL_ANGLE : 0), 0);
    }
  }

  dispose(): void {
    for (const node of this.nodes) node?.dispose();
  }
}
