import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { BOTTOM, terrainAt, toLocal, type Arena, type Solid } from '../game/arena';
import { fade, type ArenaLook, type CarBox, type Eye, type Worn } from './arenaLook';
import type { Materials } from './materials';
import { MeshKit } from './meshKit';
import { TRACK, mix } from './palette';

// Draws the collision shapes themselves, so what you see is exactly what you hit. For arenas without a model of their own.

const WALL_HEIGHT = 7;
/** Whatever stands on the ground goes down to here, or a slope would leave it hanging in the air on one side. */
const UNDERGROUND = -3;
/** Metres covered by one copy of the ground texture. */
const TILE = 10;

export class ArenaView implements ArenaLook {
  private readonly solids: { solid: Solid; mesh: Mesh }[];

  constructor(arena: Arena, scene: Scene, private readonly materials: Materials) {
    buildSky(scene, materials);
    if (!arena.abyss || arena.coast) buildGround(arena, scene, materials);
    if (!arena.abyss) buildWall(arena, scene, materials);
    // The ground itself shows where the land ends.
    this.solids = arena.solids.filter((s) => s.kind !== 'cliff').map((solid, i) => {
      const mesh = buildSolid(solid, `${solid.kind}${i}`, scene);
      mesh.material = materials.paint;
      mesh.position.set(solid.x, solid.foot, solid.z);
      mesh.rotation.y = solid.yaw;
      mesh.freezeWorldMatrix();
      return { solid, mesh };
    });
  }

  update(hiding: ReadonlySet<Solid>, _cars: CarBox[], dt: number, _eye: Eye, worn: readonly Worn[]): void {
    for (const { solid, mesh } of this.solids) {
      const gone = worn.some(({ thing, left }) => thing === solid.thing && left === 0);
      mesh.setEnabled(!gone);
      if (gone) mesh.visibility = 0; // it fades in when it grows back
      if (gone) continue;
      mesh.visibility = fade(mesh.visibility, hiding.has(solid), dt);
      mesh.material = mesh.visibility < 1 ? this.materials.fadedPaint : this.materials.paint;
    }
  }

  /** Nothing in here shines, and nothing moves. */
  setGlow(): void {}
  setCalm(): void {}

  rehearse(on: boolean): void {
    const [first] = this.solids;
    if (!first) return;
    first.mesh.material = on ? this.materials.fadedPaint : this.materials.paint;
    first.mesh.visibility = on ? 0.5 : 1;
    // What can be seen through is drawn twice, and Babylon only builds the first of the two shaders when it draws it.
    first.mesh.alwaysSelectAsActiveMesh = on;
  }
}

/** With its foot at 0, which is the flat ground for everything but a ramp that begins higher up. */
function buildSolid(s: Solid, name: string, scene: Scene): Mesh {
  const kit = new MeshKit(0.06);
  const { width, length } = s;
  const height = s.height - s.foot;
  const base = Math.max(s.base, UNDERGROUND) - s.foot;
  const middle = (height + base) / 2;
  switch (s.kind) {
    case 'ramp': {
      kit.wedge(width, length, height, TRACK.ramp).box([width, -base, length], [0, base / 2, 0], TRACK.ramp);
      // Stripes across the way up show how steep it is and which way it goes.
      const count = Math.floor(length / 2);
      for (let i = 0; i < count; i++) {
        const z = -length / 2 + ((i + 0.5) * length) / count;
        kit.wedgeStripe(width * 0.8, length, height, z, z + 0.35, TRACK.rampStripe);
      }
      break;
    }
    case 'floor':
      kit.prism(s.sides.map(({ x, z }) => toLocal(s, x, z)), base, height, TRACK.ground);
      break;
    case 'deck':
      kit.box([width, height - base, length], [0, middle, 0], TRACK.deck);
      for (const side of [-1, 1]) kit.box([0.15, 0.06, length], [side * (width / 2 - 0.3), height + 0.02, 0], TRACK.rampStripe);
      break;
    case 'pillar':
      kit.cylinder({ bottom: 2 * s.radius, height: height - base, sides: 28 }, [0, middle, 0], TRACK.pillar);
      kit.cylinder({ bottom: 2 * s.radius + 0.1, height: 0.5, sides: 28 }, [0, height - 0.6, 0], mix(TRACK.pillar, '#ffffff', 0.35));
      break;
    case 'box': {
      const color = s.thin ? TRACK.fence : TRACK.crate;
      kit.box([width, height - base, length], [0, middle, 0], color);
      kit.box([width + 0.06, 0.25, length + 0.06], [0, height - 0.3, 0], mix(color, '#ffffff', 0.35));
      break;
    }
  }
  return kit.build(name, scene);
}

/** A height map with one vertex per metre: close enough that wheels never visibly sink or float. Its rim follows the wall. Beyond the edge of the land there is none, and lava has a colour of its own. */
function buildGround(arena: Arena, scene: Scene, materials: Materials): void {
  const half = Math.ceil(arena.radius) + 1;
  const n = 2 * half + 1;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const flat = Color3.FromHexString(TRACK.ground);
  const low = Color3.FromHexString(TRACK.bowl);
  const lava = Color3.FromHexString(TRACK.lava);
  const deepest = Math.max(1, ...arena.bowls.map((b) => b.depth));
  const none: boolean[] = [];
  const outside = (x: number, z: number) => Math.hypot(x, z) > arena.radius;
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      const shrink = Math.min(1, arena.radius / Math.max(1, Math.hypot(ix - half, iz - half)));
      const x = (ix - half) * shrink;
      const z = (iz - half) * shrink;
      const { y, gx, gz } = terrainAt(arena, x, z);
      const steep = Math.hypot(gx, 1, gz);
      none.push(y === BOTTOM);
      positions.push(x, y, z);
      normals.push(-gx / steep, 1 / steep, -gz / steep);
      uvs.push(x / TILE, z / TILE);
      const tint = arena.lava && y <= arena.lava.level ? lava : Color3.Lerp(flat, low, Math.max(0, -y / deepest));
      colors.push(tint.r, tint.g, tint.b, 1);
      if (ix === 0 || iz === 0) continue;
      const [cx, cz] = [ix - half, iz - half];
      if (outside(cx, cz) && outside(cx - 1, cz) && outside(cx, cz - 1) && outside(cx - 1, cz - 1)) continue;
      const a = iz * n + ix;
      if (none[a] || none[a - 1] || none[a - n] || none[a - n - 1]) continue;
      indices.push(a, a - 1, a - n - 1, a, a - n - 1, a - n);
    }
  }
  const mesh = new Mesh('ground', scene);
  const data = new VertexData();
  Object.assign(data, { positions, normals, uvs, colors, indices });
  data.applyToMesh(mesh);
  materials.ground.diffuseTexture = groundTexture(scene);
  mesh.material = materials.ground;
  mesh.freezeWorldMatrix();
}

/** White with faint lines and specks; the colour comes from the vertices. Lines are what makes speed readable. */
function groundTexture(scene: Scene): DynamicTexture {
  const size = 1024;
  const texture = new DynamicTexture('groundTexture', size, scene, true);
  const g = texture.getContext() as CanvasRenderingContext2D;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, size, size);
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 420; i++) {
    g.fillStyle = `rgba(40,44,70,${0.03 + 0.07 * next()})`;
    g.beginPath();
    g.arc(next() * size, next() * size, 2 + 12 * next() ** 3, 0, 2 * Math.PI);
    g.fill();
  }
  const line = (at: number, width: number, alpha: number) => {
    g.fillStyle = `rgba(52,58,88,${alpha})`;
    g.fillRect(at - width / 2, 0, width, size);
    g.fillRect(0, at - width / 2, size, width);
  };
  for (let i = 1; i < 4; i++) line((i * size) / 4, 5, 0.22);
  line(0, 14, 0.5);
  line(size, 14, 0.5);
  texture.update();
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 8;
  return texture;
}

/** An energy fence, seen only from inside. */
function buildWall(arena: Arena, scene: Scene, materials: Materials): void {
  const wall = CreateCylinder('wall', {
    diameter: 2 * arena.radius, height: WALL_HEIGHT, tessellation: 120, cap: Mesh.NO_CAP, sideOrientation: Mesh.BACKSIDE,
  }, scene);
  wall.position.y = terrainAt(arena, arena.radius, 0).y + WALL_HEIGHT / 2;

  const size = 256;
  const texture = new DynamicTexture('wallTexture', size, scene, true);
  texture.hasAlpha = true;
  const g = texture.getContext() as CanvasRenderingContext2D;
  g.clearRect(0, 0, size, size);
  const shade = g.createLinearGradient(0, 0, 0, size);
  shade.addColorStop(0, 'rgba(255,255,255,0.05)');
  shade.addColorStop(1, 'rgba(255,255,255,0.42)');
  g.fillStyle = shade;
  g.fillRect(0, 0, size, size);
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillRect(0, 0, 8, size);
  g.fillRect(0, 0, size, 10);
  g.fillRect(0, size - 14, size, 14);
  texture.update();
  texture.wrapU = Texture.WRAP_ADDRESSMODE; // a post every 6 metres or so
  texture.uScale = 60;
  materials.wall.opacityTexture = texture;
  wall.material = materials.wall;
  wall.alphaIndex = 1; // behind every other see-through thing but the shadows of the cars, like the fence of the Moon
  wall.freezeWorldMatrix();
}

/** Night sky with a warm horizon and one big planet, drawn once into a texture. */
function buildSky(scene: Scene, materials: Materials): void {
  const texture = new DynamicTexture('skyTexture', { width: 2048, height: 1024 }, scene, true);
  const g = texture.getContext() as CanvasRenderingContext2D;
  const shade = g.createLinearGradient(0, 0, 0, 1024);
  shade.addColorStop(0, '#0d1030');
  shade.addColorStop(0.36, '#2b2a66');
  shade.addColorStop(0.5, '#8a5a9c');
  shade.addColorStop(0.53, '#3b3560');
  shade.addColorStop(1, '#1b1b38');
  g.fillStyle = shade;
  g.fillRect(0, 0, 2048, 1024);
  let seed = 11;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(255,255,255,${0.25 + 0.6 * next()})`;
    const s = 1 + 1.6 * next();
    g.fillRect(next() * 2048, next() * 430, s, s);
  }
  for (const [x, y, r, light, dark] of [[560, 330, 120, '#ffc48a', '#b0567c'], [1500, 250, 46, '#a9f0e4', '#3f7fa6']] as const) {
    const ball = g.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.2, x, y, r);
    ball.addColorStop(0, light);
    ball.addColorStop(1, dark);
    g.fillStyle = ball;
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.fill();
  }
  texture.update(false); // the top of the picture is the top of the sky
  const sky = CreateSphere('sky', { diameter: 500, segments: 24, sideOrientation: Mesh.BACKSIDE }, scene);
  sky.infiniteDistance = true;
  materials.sky.emissiveTexture = texture;
  sky.material = materials.sky;
}
