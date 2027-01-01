import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { Material } from '@babylonjs/core/Materials/material';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { Arena, Solid } from '../game/arena';
import { Air, BOLT_ORDER, CLOUD_ORDER, Clock, Sheets, hang, type Moving } from './arenaAir';
import { readArena, type ArenaFile, type ArenaMesh } from './arenaFile';
import { fade, type ArenaLook, type CarBox, type Eye, type Worn } from './arenaLook';
import { toneOf } from './arenaTones';
import { createArenaMaterial, type ArenaMaterialOptions, type ArenaShader } from './arenaToon';
import './lavaToon';
import { NeonGlow } from './neonGlow';
import { loadPicture } from './picture';
import { Shadows, drawDepth, drawGroundLight, sunView } from './sunlight';

// An arena that was built in Blender (tools/arena). Everything of one kind is one mesh, so all of it costs about ten
// draw calls. The rules never look at it: they have simple shapes of their own from data/arenas.json. The scripts for
// Blender read the same list, and so both agree on where things are.

/** Every arena in assets/arenas, by its id. Vite turns each into the address of a file. */
const FILES = import.meta.glob<string>('../../assets/arenas/*.glb', { query: '?url', import: 'default', eager: true });

/** Just this side of the end of the world, and a little nearer: the Earth hides the glow around it, and stars stand before the night. */
const SKY = '0.99999';
const NEAR_SKY = '0.99998';
/** The order of what is see-through: the sky, light and shadow under the cars (0 and less), the fence, all effects, and at last what fades. */
const SKY_ORDER = -100;
const PLANET_ORDER = -99;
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
    return await buildArenaModel(readArena(new Uint8Array(await response.arrayBuffer())), arena, root, any);
  } catch (e) {
    console.warn(`The model of arena "${arena.id}" did not load, its shapes are drawn instead: ${e instanceof Error ? e.message : e}`);
    root.dispose(); // with every mesh there is already
    return null;
  }
}

/** All meshes go below `root`. `any` is some material: what is there for the light layer alone needs one, but never shows it. */
async function buildArenaModel(file: ArenaFile, arena: Arena, root: TransformNode, any: Material): Promise<ArenaModel> {
  const scene = root.getScene();
  const tone = toneOf(arena.id);
  const names = Object.keys(file.pictures);
  const textures = await Promise.all(names.map((name) => loadPicture(file.pictures[name], scene)));
  for (const texture of textures) texture.anisotropicFilteringLevel = 8;
  const pictures = Object.fromEntries(names.map((name, i) => [name, textures[i]]));

  const { meshes, across } = file;
  /**
   * Is it built in the clouds? Then its floors are part of the scenery, and the clouds close over what is deep. Is it land with
   * a `coast`? Then nature carved what is around it, and there may be lava in it. On both there is dirt on everything that is built.
   */
  const { coast } = arena;
  const abyss = arena.abyss && !coast;
  const build = (name: string): Mesh => buildMesh(meshes[name], root);
  /** The faces with ink around them, once more. */
  const lines = (mesh: Mesh): Mesh => twin(mesh, `${mesh.name}Ink`, linedFaces(meshes[mesh.name]));
  const things = build('things');
  /** Old machines, which have a picture of their own. Not every arena has some. */
  const relics = pictures.worn ? build('relics') : null;
  /** What belongs to no thing: around the arena, or everything that nature carved. */
  const scenery = build(coast ? 'stone' : 'outside');
  const ground = build('ground');
  const [inkThings, inkScenery, inkRelics] = [lines(things), lines(scenery), relics && lines(relics)];
  const ink = [inkThings, inkRelics, inkScenery].filter((mesh) => mesh !== null);

  // Whatever has lines is solid enough to throw a shadow. Ground is never so steep that it throws one on itself, but floors
  // throw theirs on what lies deeper.
  const view = sunView(across);
  /**
   * How well each thing is to be seen, by its number in the file. Number 0 is everything that never fades. What can break shows
   * how near that is with numbers above 1, and it is gone at 0.
   */
  const seen: number[] = Array.from({ length: 1 + mostThings(...[meshes.things, meshes.relics, meshes.stone].filter(Boolean)) }, () => 1);
  const breaks = arena.crystals.all.length > 0;
  const fromSun = await drawDepth(scene, abyss ? [...ink, ground] : ink, tone, view, breaks ? seen : undefined);
  const depth = fromSun.depthStencilTexture!;
  const light = await drawGroundLight(scene, ground, depth, tone, view, across);
  const dirt = { dust: pictures.grime, defines: pictures.grime ? ['GRIME'] : [] };
  /** What is special about the scenery: it stands in the clouds, or nature carved it, on ice where there is no lava. */
  const kind = abyss ? ['FOOT'] : meshes.lava ? ['STONE'] : coast ? ['STONE', 'ICE'] : [];
  /** Snow is clean. */
  const weather = coast && !meshes.lava ? {} : dirt;
  const worn = { picture: pictures.worn, defines: ['PICTURE'] };
  const make = (name: string, shader: ArenaShader, options?: ArenaMaterialOptions) => createArenaMaterial(scene, name, shader, tone, options);
  const solid = (name: string, options: ArenaMaterialOptions, ...defines: string[]) =>
    make(name, 'junkThing', { sunView: view, depth, seen, steps: 'thing', ...options, defines: [...(options.defines ?? []), ...defines] });
  const drawing = (name: string, options: ArenaMaterialOptions, ...defines: string[]) => {
    const material = solid(name, options, 'INK', ...defines);
    material.cullBackFaces = false; // only the far side of the bigger copy shows, as a line around the thing
    return material;
  };
  things.material = solid('things', dirt);
  if (relics) relics.material = solid('relics', worn);
  const natural = scenery.material = solid(scenery.name, weather, ...kind);
  ground.material = make('arenaGround', 'junkGround', abyss
    ? { light, picture: pictures.steel, dust: pictures.grime, stains: pictures.stains, defines: ['DECKS'] }
    : { light, across, picture: pictures.ground, dust: pictures.dust, stains: pictures.gloss, defines: ['DUST', ...(coast ? ['ROCK'] : []), ...(pictures.gloss ? ['GLOSS'] : [])] });
  if (meshes.plain) build('plain').material = solid('plain', { steps: 'plain' });
  inkThings.material = drawing('ink', {});
  if (inkRelics) inkRelics.material = inkThings.material;
  inkScenery.material = drawing('inkOutside', {}, ...kind);

  // While something fades, it is drawn by copies of these meshes that show nothing else: first its faces, so that
  // nothing inside it shows through, and then the lines around it.
  const faded = { seen, blend: true };
  const fadedLine = drawing('inkFading', faded, 'FADING');
  const fading = [
    new Excerpt(things, meshes.things, meshes.things.indices, solid('thingsFading', { ...faded, ...dirt }, 'FADING')),
    ...(relics ? [new Excerpt(relics, meshes.relics, meshes.relics.indices, solid('relicsFading', { ...faded, ...worn }, 'FADING'))] : []),
    new Excerpt(inkThings, meshes.things, linedFaces(meshes.things), fadedLine),
    ...(inkRelics ? [new Excerpt(inkRelics, meshes.relics, linedFaces(meshes.relics), fadedLine)] : []),
  ];
  if (coast) {
    fading.push(
      new Excerpt(scenery, meshes.stone, meshes.stone.indices, solid('stoneFading', { ...faded, ...weather }, 'FADING', ...kind)),
      new Excerpt(inkScenery, meshes.stone, linedFaces(meshes.stone), drawing('inkStoneFading', faded, 'FADING', ...kind)),
    );
  }

  /** Sheets that say where on them a corner is can show a honeycomb. */
  const energy = make('sheer', meshes.sheer?.columns.uv ? 'junkSheer' : 'junkFlat', { blend: true, defines: coast ? ['FRAME'] : [] });
  if (meshes.sheer) hang(build('sheer'), energy, FENCE_ORDER);

  if (meshes.earth) build('earth').material = make('earth', 'junkFlat', { picture: pictures.earth, defines: ['PICTURE', `SKY ${NEAR_SKY}`] });
  if (meshes.sky) {
    const sky = build('sky');
    hang(sky, make('stars', 'junkFlat', { blend: true, defines: [`SKY ${meshes.dome ? NEAR_SKY : SKY}`] }), SKY_ORDER);
  }
  if (meshes.dome) {
    const dome = build('dome');
    dome.material = make('dome', 'junkFlat', { picture: pictures.sky, defines: ['PICTURE', `SKY ${meshes.sky ? SKY : NEAR_SKY}`] });
    dome.material.backFaceCulling = false;
  }
  if (meshes.planets) hang(build('planets'), make('planets', 'junkFlat', { picture: pictures.planets, blend: true, defines: ['CLEAR', `SKY ${NEAR_SKY}`] }), PLANET_ORDER);
  scene.clearColor = Color4.FromHexString(`${tone.clear}ff`);

  // The light around the lamps comes from a picture of its own, with everything black that is not a lamp.
  const lamps = (of: Mesh, name: string, faces: Faces, ...defines: string[]) => {
    const mesh = twin(of, name, faces);
    mesh.layerMask = 0;
    return { mesh, material: solid(name, { defines }, 'GLOW') };
  };
  // On the ground only lamps count, and the things they are part of. All others have simple shapes there. Between decks there
  // are lamps below the floor as well, so everything has to be there to hide them.
  const lit = litThings(meshes.things);
  const boxes = arena.solids.filter((s) => !s.open && s.kind !== 'cliff' && !lit.has(s.thing + 1));
  const dark = relics ? [relics] : [];
  if (abyss) {
    const glow = new NeonGlow(scene, [lamps(things, 'lamps', meshes.things.indices), lamps(scenery, 'farLamps', meshes.outside.indices, ...kind)], [...dark, ground], [], any);
    return new ArenaModel(seen, fading, glow, hangAir(build, meshes, pictures, make, energy));
  }
  const inside = lamps(things, 'lamps', shiningFaces(meshes.things, lit));
  if (meshes.lava) {
    // Lava shines as well. What hides it is the ground it lies in.
    const lava = build('lava');
    const runs = make('lava', 'junkLava', { picture: pictures.crust });
    const shines = make('lavaLight', 'junkLava', { picture: pictures.crust, defines: ['GLOW'] });
    runs.backFaceCulling = shines.backFaceCulling = false;
    lava.material = runs;
    return new ArenaModel(seen, fading, new NeonGlow(scene, [inside, { mesh: lava, material: shines }], [...dark, ground, scenery], boxes, any), new Clock([runs, shines, natural]));
  }
  if (coast) return new ArenaModel(seen, fading, new NeonGlow(scene, [inside], dark, boxes, any), new Clock([energy]), breaks ? new Shadows(fromSun, light) : null);
  return new ArenaModel(seen, fading, new NeonGlow(scene, [inside, lamps(scenery, 'farLamps', shiningFaces(meshes.outside))], dark, boxes, any), null);
}

/** Clouds and lightning, and what makes them move. */
function hangAir(
  build: (name: string) => Mesh, meshes: ArenaFile['meshes'], pictures: Record<string, BaseTexture>,
  make: (name: string, shader: ArenaShader, options?: ArenaMaterialOptions) => ShaderMaterial, energy: ShaderMaterial,
): Air {
  const clouds = build('clouds');
  clouds.setIndices(meshes.clouds.indices, meshes.clouds.corners, true);
  const cloudy = make('clouds', 'junkCloud', { picture: pictures.clouds, blend: true });
  hang(clouds, cloudy, CLOUD_ORDER);
  const bolts = make('bolts', 'junkBolt', { blend: true });
  bolts.alphaMode = Constants.ALPHA_ADD;
  hang(build('bolts'), bolts, BOLT_ORDER);
  return new Air(new Sheets(meshes.clouds, (faces) => clouds.updateIndices(faces)), [energy, cloudy, bolts], bolts);
}

export class ArenaModel implements ArenaLook {
  /** The numbers of the things that are not quite solid right now, as the meshes in `fading` show them. */
  private shown = '';
  /** The things that are broken. */
  private gone: ReadonlySet<number> = new Set();

  /** `seen` is read by the shaders for every picture. `shadows` is there when something can break. */
  constructor(
    private readonly seen: number[], private readonly fading: Excerpt[], private readonly glow: NeonGlow, private readonly air: Moving | null, private readonly shadows: Shadows | null = null,
  ) {}

  update(hiding: ReadonlySet<Solid>, cars: CarBox[], dt: number, eye: Eye, worn: readonly Worn[]): void {
    const hidden = new Set([...hiding].map((s) => s.thing + 1));
    for (let i = 1; i < this.seen.length; i++) this.seen[i] = fade(Math.min(1, this.seen[i]), hidden.has(i), dt);
    for (const { thing, left } of worn) {
      if (left === 0) this.seen[thing + 1] = 0; // when it grows back it fades in
      else if (this.seen[thing + 1] === 1) this.seen[thing + 1] = 2 - left;
    }
    const gone = new Set(worn.flatMap(({ thing, left }) => (left === 0 ? [thing] : [])));
    if (`${[...gone]}` !== `${[...this.gone]}`) this.shadows?.change();
    this.gone = gone;
    this.shadows?.update();
    this.showFading();
    this.glow.update(cars, hiding, gone);
    this.air?.update(eye, dt);
  }

  setGlow(on: boolean): void {
    this.glow.on = on;
  }

  setCalm(on: boolean): void {
    if (this.air) this.air.calm = on;
  }

  rehearse(on: boolean): void {
    this.seen.fill(on ? 0.5 : 1, 1);
    this.showFading();
  }

  private showFading(): void {
    const things = this.seen.flatMap((s, i) => (s > 0 && s < 1 ? [i] : []));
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
    this.parts = Array.from({ length: 1 + mostThings(data) }, () => []);
    for (let i = 0; i < faces.length; i += 3) this.parts[thingAt(data, faces[i])].push(faces[i], faces[i + 1], faces[i + 2]);
    this.mesh = twin(of, `${of.name}Fading`, faces);
    material.needDepthPrePass = true;
    this.mesh.material = material;
    this.mesh.alphaIndex = FADING_ORDER;
    this.mesh.setEnabled(false);
  }

  show(things: number[]): void {
    const faces = things.flatMap((t) => this.parts[t] ?? []);
    this.mesh.setEnabled(faces.length > 0);
    if (faces.length > 0) this.mesh.updateIndices(faces);
  }
}

/** The faces of a mesh that have ink around them. */
const linedFaces = ({ indices, lined }: ArenaMesh): Faces => indices.subarray(0, lined);

/** The number of the thing a corner belongs to. */
const thingAt = ({ columns: { color } }: ArenaMesh, corner: number): number => color!.bytes[corner * color!.stride + 3];

/** The highest number of a thing in some meshes. */
function mostThings(...all: ArenaMesh[]): number {
  let most = 0;
  for (const mesh of all) for (let corner = 0; corner < mesh.corners; corner++) most = Math.max(most, thingAt(mesh, corner));
  return most;
}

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
