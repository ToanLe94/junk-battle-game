import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { Material } from '@babylonjs/core/Materials/material';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { Arena, Solid } from '../game/arena';
import { readArena, type ArenaFile, type ArenaMesh } from './arenaFile';
import { fade, type ArenaLook, type CarBox } from './arenaLook';
import { MOST_THINGS, createArenaMaterial, type ArenaMaterialOptions } from './arenaToon';
import { NeonGlow } from './neonGlow';
import { loadPicture } from './picture';
import { SUN_VIEW, drawDepth, drawGroundLight } from './sunlight';

// An arena that was built in Blender (tools/arena). Everything of one kind is one mesh, so all of it costs about ten
// draw calls. The rules never look at it: they have simple shapes of their own from data/arenas.json. The scripts for
// Blender read the same list, and so both agree on where things are.

/** Every arena in assets/arenas, by its id. Vite turns each into the address of a file. */
const FILES = import.meta.glob<string>('../../assets/arenas/*.glb', { query: '?url', import: 'default', eager: true });

/** The sky between the stars. */
const SPACE = new Color4(10 / 255, 13 / 255, 25 / 255, 1);
/** Just this side of the end of the world, and a little nearer: the Earth hides the glow around it. */
const SKY = '0.99999';
const NEAR_SKY = '0.99998';
/** The order of what is see-through: the sky, light and shadow under the cars (0 and less), the fence, all effects, and at last what fades. */
const SKY_ORDER = -100;
const FENCE_ORDER = 1;
const FADING_ORDER = Infinity;

/** Fetch the model of an arena. Without one, or when it does not arrive, there is null, and the console says why. */
export async function loadArenaModel(arena: Arena, scene: Scene, any: Material): Promise<ArenaModel | null> {
  const address = FILES[`../../assets/arenas/${arena.id}.glb`];
  if (!address) return null;
  const root = new TransformNode('arena', scene);
  try {
    const response = await fetch(address);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await buildArenaModel(readArena(new Uint8Array(await response.arrayBuffer())), arena.solids, root, any);
  } catch (e) {
    console.warn(`The model of arena "${arena.id}" did not load, its shapes are drawn instead: ${e instanceof Error ? e.message : e}`);
    root.dispose(); // with every mesh there is already
    return null;
  }
}

/** All meshes go below `root`. `any` is some material: what is there for the light layer alone needs one, but never shows it. */
async function buildArenaModel(file: ArenaFile, solids: Solid[], root: TransformNode, any: Material): Promise<ArenaModel> {
  const scene = root.getScene();
  const names = Object.keys(file.pictures);
  const textures = await Promise.all(names.map((name) => loadPicture(file.pictures[name], scene)));
  for (const texture of textures) texture.anisotropicFilteringLevel = 8;
  const pictures = Object.fromEntries(names.map((name, i) => [name, textures[i]]));

  const { meshes } = file;
  const build = (name: string): Mesh => buildMesh(meshes[name], root);
  /** The faces with ink around them, once more. */
  const lines = (mesh: Mesh): Mesh => twin(mesh, `${mesh.name}Ink`, linedFaces(meshes[mesh.name]));
  const things = build('things');
  const relics = build('relics');
  const outside = build('outside');
  const ground = build('ground');
  const plain = build('plain');
  const ink = [things, relics, outside].map(lines);

  // Whatever has lines is solid enough to throw a shadow. The ground is never so steep that it throws one on itself.
  const depth = (await drawDepth(scene, ink)).depthStencilTexture!;
  const light = await drawGroundLight(scene, ground, depth);

  /** How well each thing is to be seen, by its number in the file. Number 0 is everything that never fades. */
  const seen: number[] = Array.from({ length: MOST_THINGS }, () => 1);
  const solid = (name: string, options: ArenaMaterialOptions) =>
    createArenaMaterial(scene, name, 'junkThing', { sunView: SUN_VIEW, depth, seen, steps: 'thing', ...options });
  const drawing = (name: string, options: ArenaMaterialOptions = {}, ...defines: string[]) => {
    const material = solid(name, { ...options, defines: ['INK', ...defines] });
    material.cullBackFaces = false; // only the far side of the bigger copy shows, as a line around the thing
    return material;
  };
  const worn: ArenaMaterialOptions = { picture: pictures.worn };
  things.material = outside.material = solid('things', {});
  relics.material = solid('relics', { ...worn, defines: ['PICTURE'] });
  plain.material = solid('plain', { steps: 'plain' });
  ground.material = createArenaMaterial(scene, 'arenaGround', 'junkGround', {
    light, picture: pictures.ground, dust: pictures.dust, defines: pictures.dust ? ['DUST'] : [],
  });
  const line = drawing('ink');
  for (const mesh of ink) mesh.material = line;

  // While something fades, it is drawn by copies of these meshes that show nothing else: first its faces, so that
  // nothing inside it shows through, and then the lines around it.
  const faded = { seen, blend: true };
  const fadedLine = drawing('inkFading', faded, 'FADING');
  const fading = [
    new Excerpt(things, meshes.things, meshes.things.indices, solid('thingsFading', { ...faded, defines: ['FADING'] })),
    new Excerpt(relics, meshes.relics, meshes.relics.indices, solid('relicsFading', { ...faded, ...worn, defines: ['FADING', 'PICTURE'] })),
    new Excerpt(ink[0], meshes.things, linedFaces(meshes.things), fadedLine),
    new Excerpt(ink[1], meshes.relics, linedFaces(meshes.relics), fadedLine),
  ];

  const sheer = build('sheer');
  const sheerMaterial = createArenaMaterial(scene, 'sheer', 'junkFlat', { blend: true });
  sheerMaterial.backFaceCulling = false;
  sheerMaterial.disableDepthWrite = true;
  sheer.material = sheerMaterial;
  sheer.alphaIndex = FENCE_ORDER;

  const earth = build('earth');
  earth.material = createArenaMaterial(scene, 'earth', 'junkFlat', { picture: pictures.earth, defines: ['PICTURE', `SKY ${NEAR_SKY}`] });
  const sky = build('sky');
  const skyMaterial = createArenaMaterial(scene, 'stars', 'junkFlat', { blend: true, defines: [`SKY ${SKY}`] });
  skyMaterial.backFaceCulling = false;
  skyMaterial.disableDepthWrite = true;
  sky.material = skyMaterial;
  sky.alphaIndex = SKY_ORDER;
  scene.clearColor = SPACE;

  // For the light around the lamps, only they count, and the things they are part of. All others have simple shapes there.
  const lit = litThings(meshes.things);
  const lamps = [twin(things, 'lamps', shiningFaces(meshes.things, lit)), twin(outside, 'farLamps', shiningFaces(meshes.outside))];
  for (const mesh of lamps) mesh.layerMask = 0;
  const shapes = solids.filter((s) => !s.open && !lit.has(s.thing + 1));
  const glow = new NeonGlow(scene, lamps, solid('neon', { defines: ['GLOW'] }), [relics], shapes, any);
  return new ArenaModel(seen, fading, glow);
}

export class ArenaModel implements ArenaLook {
  /** The numbers of the things that are not quite solid right now, as the meshes in `fading` show them. */
  private shown = '';

  /** `seen` is read by the shaders for every picture. */
  constructor(private readonly seen: number[], private readonly fading: Excerpt[], private readonly glow: NeonGlow) {}

  update(hiding: ReadonlySet<Solid>, cars: CarBox[], dt: number): void {
    const hidden = new Set([...hiding].map((s) => s.thing + 1));
    for (let i = 1; i < this.seen.length; i++) this.seen[i] = fade(this.seen[i], hidden.has(i), dt);
    this.showFading();
    this.glow.update(cars, hiding);
  }

  setGlow(on: boolean): void {
    this.glow.on = on;
  }

  rehearse(on: boolean): void {
    this.seen.fill(on ? 0.5 : 1, 1);
    this.showFading();
  }

  private showFading(): void {
    const things = this.seen.flatMap((s, i) => (s < 1 ? [i] : []));
    if (`${things}` === this.shown) return;
    this.shown = `${things}`;
    for (const part of this.fading) part.show(things);
  }
}

type Faces = ArenaMesh['indices'];

/** A copy of a mesh that shows only the things it is told to. They are see-through, and drawn after everything else. */
class Excerpt {
  private readonly mesh: Mesh;
  /** The faces of every thing, by its number. */
  private readonly parts: number[][];

  constructor(of: Mesh, data: ArenaMesh, faces: Faces, material: ShaderMaterial) {
    this.parts = Array.from({ length: MOST_THINGS }, () => []);
    for (let i = 0; i < faces.length; i += 3) this.parts[thingAt(data, faces[i])].push(faces[i], faces[i + 1], faces[i + 2]);
    this.mesh = twin(of, `${of.name}Fading`, faces);
    material.needDepthPrePass = true;
    this.mesh.material = material;
    this.mesh.alphaIndex = FADING_ORDER;
    this.mesh.setEnabled(false);
  }

  show(things: number[]): void {
    const faces = things.flatMap((t) => this.parts[t]);
    this.mesh.setEnabled(faces.length > 0);
    if (faces.length > 0) this.mesh.updateIndices(faces);
  }
}

/** The faces of a mesh that have ink around them. */
const linedFaces = ({ indices, lined }: ArenaMesh): Faces => indices.subarray(0, lined);

/** The number of the thing a corner belongs to. */
const thingAt = ({ columns: { color } }: ArenaMesh, corner: number): number => color!.bytes[corner * color!.stride + 3];

/** Is it the corner of a lamp or a neon tube? They look nowhere, because they need no light. */
function shines({ columns: { normal } }: ArenaMesh, corner: number): boolean {
  const { bytes, stride } = normal!;
  return bytes.subarray(corner * stride, corner * stride + 3).every((b) => b === 0);
}

/** The numbers of the things that have a lamp. */
const litThings = (mesh: ArenaMesh): Set<number> =>
  new Set([...mesh.indices].filter((corner) => shines(mesh, corner)).map((corner) => thingAt(mesh, corner)).filter((thing) => thing > 0));

/** The lamps and neon tubes of a mesh, and all other faces of these things. */
function shiningFaces(mesh: ArenaMesh, things?: ReadonlySet<number>): Faces {
  const { indices } = mesh;
  const first = (i: number) => indices[i - (i % 3)];
  return indices.filter((_, i) => shines(mesh, first(i)) || things?.has(thingAt(mesh, first(i))));
}

/** Hand the numbers of a mesh to the graphics card just as they are in the file. */
function buildMesh({ name, columns, corners, indices, low, size }: ArenaMesh, root: TransformNode): Mesh {
  const mesh = new Mesh(name, root.getScene(), root);
  for (const [kind, { bytes, ...options }] of Object.entries(columns)) {
    mesh.setVerticesBuffer(new VertexBuffer(mesh.getEngine(), bytes, kind, { ...options, useBytes: true }), true, corners);
  }
  mesh.setIndices(indices, corners);
  mesh.position.fromArray(low);
  mesh.scaling.fromArray(size);
  return settle(mesh);
}

/** Another mesh with the same corners. It may be made of something else, and have other faces between them. */
function twin(of: Mesh, name: string, faces: Faces): Mesh {
  const mesh = new Mesh(name, of.getScene(), of.parent);
  const corners = of.getTotalVertices();
  for (const buffer of Object.values(of.geometry!.getVertexBuffers()!)) mesh.setVerticesBuffer(buffer!, false, corners);
  mesh.setIndices(faces, corners, true);
  mesh.position.copyFrom(of.position);
  mesh.scaling.copyFrom(of.scaling);
  return settle(mesh);
}

/** It stays where it is, and the camera is always in the middle of it. */
function settle(mesh: Mesh): Mesh {
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.freezeWorldMatrix();
  mesh.doNotSyncBoundingInfo = true;
  return mesh;
}
