import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateIcoSphere, CreateIcoSphereVertexData } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { Material } from '@babylonjs/core/Materials/material';
import type { Scene } from '@babylonjs/core/scene';
import { buildPoo, crownData, glintData, hoopData, jetData, splatData, swirlData, wispData } from './effectShapes';
import { CAR, type Rgb } from './palette';
import type { Materials } from './materials';
import { MeshKit } from './meshKit';
import { Swarm } from './swarm';
import { PICKUPS, THINGS } from './things';

/** So bright that any colour multiplied with it turns almost white. */
const HOT: Rgb = [4, 4, 4];

export type Shapes = ReturnType<typeof createShapes>;

/** The shapes all effects are made of. Solid and crisp rather than soft, and one draw call for each. */
export function createShapes(scene: Scene, materials: Materials) {
  const swarm = (mesh: Mesh, material: Material, limit: number) => {
    mesh.material = material;
    return new Swarm(mesh, limit);
  };
  const sculpted = (name: string, data: VertexData): Mesh => {
    const mesh = new Mesh(name, scene);
    data.applyToMesh(mesh);
    return mesh;
  };
  const { toon, toonRound, light, haze, bubble } = materials;
  const shapes = {
    /** 1 m wide: smoke, dust and foam. */
    ball: swarm(CreateIcoSphere('ball', { radius: 0.5, subdivisions: 3, flat: false }, scene), toonRound, 400),
    /** The same for wet drops, which shine. They are small, and there are hundreds of them in a fight: half the triangles will do. */
    drop: swarm(CreateIcoSphere('drop', { radius: 0.5, subdivisions: 2, flat: false }, scene), toonRound, 480),
    /** A 1 m block of scrap metal. */
    scrap: swarm(new MeshKit(0.09, true).box([1, 1, 1], [0, 0, 0], '#ffffff').build('scrap', scene), toon, 200),
    /** Spikes 1 m long, white in the middle: a flash. */
    star: swarm(starMesh(scene), light, 80),
    /** A twinkle with four points, 1 m high. */
    glint: swarm(sculpted('glint', glintData()), light, 120),
    /** A ring or a column of light, 2 m wide and 1 m high, standing on the ground and fading upwards. */
    wall: swarm(wallMesh(scene), haze, 120),
    /** A flat ring 2 m wide with a hard edge, and the same cut into dashes. */
    hoop: swarm(sculpted('hoop', hoopData(0.9)), haze, 160),
    dashes: swarm(sculpted('dashes', hoopData(0.86, 10)), haze, 48),
    /** A shot, 1 m wide and 1 m long: white with a rim of its colour. For cars whose shots have no look of their own. */
    bolt: swarm(
      new MeshKit(0).cylinder({ bottom: 0.2, top: 0.55, height: 1, sides: 6 }, [0, 0, 0], HOT, 'z').halo(1, 1.04, 6, '#ffffff', 'z').build('bolt', scene),
      light, 80,
    ),
    /** What the guns of Bồn Cầu fire, 1 m wide. */
    poo: swarm(buildPoo(new MeshKit(0.045, true)).build('poo', scene), toon, 96),
    /** A blot about 2 m across, lying on the ground. */
    splat: swarm(sculpted('splat', splatData()), toon, 96),
    /** A wavy line 1 m high. */
    wisp: swarm(sculpted('wisp', wispData()), haze, 64),
    /** Water: a ring of fingers 2 m wide and 1 m high, a column the same size, and a whirlpool lying on the ground. */
    crown: swarm(sculpted('crown', crownData()), toonRound, 24),
    jet: swarm(sculpted('jet', jetData()), toonRound, 32),
    swirl: swarm(sculpted('swirl', swirlData()), light, 16),
    /** Phao Thông Cống. The rubber takes the colour of its owner. */
    plunger: swarm(plungerMesh(scene), toon, 40),
    /** A bubble 1 m wide. */
    shell: swarm(CreateSphere('shell', { diameter: 1, segments: 16 }, scene), bubble, 12),
    /** A 1 m block of ice around a frozen car. */
    ice: swarm(new MeshKit(0).box([1, 1, 1], [0, 0, 0], '#ffffff').build('ice', scene), haze, 12),
  };
  /** Giant household things, by car id, and the items, one for each place in KINDS. */
  const things = Object.fromEntries(
    Object.entries(THINGS).map(([id, build]) => [id, swarm(build(new MeshKit(0.055, true)).build(`thing-${id}`, scene), toon, 24)]),
  );
  const pickups = PICKUPS.map((build, i) => swarm(build(new MeshKit(0.05, true)).build(`pickup${i}`, scene), toon, 12));
  const all = [...Object.values(shapes), ...Object.values(things), ...pickups];
  return {
    ...shapes,
    things,
    pickups,
    /** `time` in seconds keeps what moves by itself moving. */
    show: (time = 0) => {
      bubble.setTime(time);
      all.forEach((s) => s.show());
    },
    /** One tiny copy of each far below the ground, so every shader gets compiled before the game starts. */
    preload: () => all.forEach((s) => s.add(0, -50, 0, 0.1, 0.1, 0.1, [1, 1, 1])),
  };
}

function plungerMesh(scene: Scene): Mesh {
  return new MeshKit(0.05, true)
    .cylinder({ bottom: 0.95, top: 0.7, height: 0.26, sides: 16 }, [0, 0.13, 0], '#ffffff')
    .cylinder({ bottom: 0.66, top: 0.24, height: 0.24, sides: 16 }, [0, 0.38, 0], '#ffffff')
    .cylinder({ bottom: 0.15, height: 0.8, sides: 8 }, [0, 0.86, 0], '#d9b48a')
    .sphere(0.24, [0, 1.3, 0], CAR.porcelain, 4)
    .build('plunger', scene);
}

/** A ball of spikes. It looks the same from every side, so it never has to turn to the camera. */
function starMesh(scene: Scene): Mesh {
  const core = CreateIcoSphereVertexData({ radius: 0.3, subdivisions: 1, flat: true });
  const from = core.positions!;
  const corner = (i: number) => [from[3 * i], from[3 * i + 1], from[3 * i + 2]];
  const positions: number[] = [];
  const colors: number[] = [];
  for (let f = 0; f < core.indices!.length; f += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => corner(core.indices![f + k]));
    const middle = a.map((v, k) => (v + b[k] + c[k]) / 3);
    const reach = [1, 0.62, 0.82][(f / 3) % 3] / Math.hypot(...middle); // uneven spikes look like a burst, not like a sea mine
    const tip = middle.map((v) => v * reach);
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      positions.push(...p, ...q, ...tip);
      colors.push(...HOT, 1, ...HOT, 1, 1, 1, 1, 1);
    }
  }
  const data = new VertexData();
  data.positions = positions;
  data.colors = colors;
  data.indices = Array.from({ length: positions.length / 3 }, (_, i) => i);
  data.normals = positions; // the material is unlit, but the shader wants some
  const mesh = new Mesh('star', scene);
  data.applyToMesh(mesh);
  return mesh;
}

function wallMesh(scene: Scene): Mesh {
  const mesh = CreateCylinder('lightWall', { diameter: 2, height: 1, tessellation: 40, cap: Mesh.NO_CAP }, scene);
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind)!;
  const colors: number[] = [];
  for (let i = 1; i < positions.length; i += 3) {
    const top = positions[i] > 0;
    positions[i] += 0.5;
    colors.push(1, 1, 1, top ? 0 : 1);
  }
  mesh.setVerticesData(VertexBuffer.PositionKind, positions);
  mesh.setVerticesData(VertexBuffer.ColorKind, colors);
  mesh.hasVertexAlpha = true;
  return mesh;
}
