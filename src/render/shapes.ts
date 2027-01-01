import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateIcoSphere, CreateIcoSphereVertexData } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { Material } from '@babylonjs/core/Materials/material';
import type { Scene } from '@babylonjs/core/scene';
import type { Arena } from '../game/arena';
import { auraData } from './aura';
import { AURA_KINDS, type KindOfAura } from './auraKinds';
import { CYCLONE } from './cyclone';
import { buildPoo, glintData, hoopData, jetData, splatData, swirlData, wispData } from './effectShapes';
import {
  appleData, bananaData, butterData, chickenData, eggData, fishData, popcornData, riceData, strawberryData,
} from './foodShapes';
import { buildFlyingBottle, plateData, platingData, rayData } from './gearShapes';
import { bowData, chainData, gummyData, lockData, ropeData } from './hazardShapes';
import { boardData, crescentData, slabData, springData, toastData } from './kitShapes';
import { liquidData } from './liquid';
import type { Materials } from './materials';
import { MeshKit } from './meshKit';
import { ORB } from './orb';
import { fetterData, thunderData } from './powerShapes';
import { Puddles } from './puddles';
import { HOT } from './sculpt';
import { arcData, cubeData, flakeData, flameData, gustData, soapData, spikeData, whirlData } from './skillShapes';
import { Swarm, type Eye } from './swarm';
import { SPLASH } from './splash';
import { PICKUPS, THINGS } from './things';
import { TORNADO } from './tornado';
import { bladeData, buildDoor, buildRoller, bundleData, cutleryData, dishData, knifeData, plungerData, potData, shirtData, skilletData } from './wareShapes';

export type Shapes = ReturnType<typeof createShapes>;

/**
 * The shapes all effects are made of. Solid and crisp rather than soft, and one draw call for each. There are as many copies of
 * each as ten cars of the same kind need, or a trap could be missing from the picture (tests/unit/manyCars.test.ts, E8).
 * `eye` is the place of the camera, which moves on by itself: it is looked at whenever something is added.
 */
export function createShapes(scene: Scene, materials: Materials, arena: Arena, eye: Eye = { x: 0, y: 0, z: 0 }) {
  const swarm = (mesh: Mesh, material: Material, limit: number) => {
    mesh.material = material;
    return new Swarm(mesh, limit);
  };
  const sculpted = (name: string, data: VertexData): Mesh => {
    const mesh = new Mesh(name, scene);
    data.applyToMesh(mesh);
    return mesh;
  };
  /** The same for one that is more solid in some places than in others. */
  const sheer = (name: string, data: VertexData): Mesh => Object.assign(sculpted(name, data), { hasVertexAlpha: true });
  /** One kind of aura, and when it is drawn among all that is see-through. */
  const aura = (name: string, { cut }: KindOfAura, alphaIndex: number): Mesh => Object.assign(sculpted(name, auraData(cut)), { alphaIndex });
  /** Liquid is solid, but its edges are as soft as a pixel: it comes right after the puddles and the shadows, so all else that is see-through finds it in its way. */
  const liquid = (name: string, data: VertexData): Mesh => Object.assign(sculpted(name, data), { alphaIndex: 0.5 });
  const round = (name: string, subdivisions: number): Mesh => CreateIcoSphere(name, { radius: 0.5, subdivisions, flat: false }, scene);
  const { toon, toonRound, light, haze, bubble, auras } = materials;
  /** For what there is most of in a fight: `far` is a lighter mesh of the same shape, for copies that are far from the camera. */
  const common = (near: Mesh, far: Mesh, material: Material, limit: number) => {
    near.material = material;
    return new Swarm(near, limit, { light: swarm(far, material, limit), eye });
  };
  const shapes = {
    /** 1 m wide: smoke, dust and foam. */
    ball: common(round('ball', 3), round('ballFar', 2), toonRound, 1000),
    /** The same for wet drops, which shine, and small puffs, which do not. There are hundreds of them in a fight: half the triangles will do. */
    drop: common(round('drop', 2), round('dropFar', 1), toonRound, 2600),
    /** A 1 m block of scrap metal. */
    scrap: swarm(new MeshKit(0.09, true).box([1, 1, 1], [0, 0, 0], '#ffffff').build('scrap', scene), toon, 620),
    /** Spikes 1 m long, white in the middle: a flash. */
    star: swarm(starMesh(scene), light, 120),
    /** A twinkle with four points, 1 m high. */
    glint: swarm(sculpted('glint', glintData()), light, 240),
    /** A ring or a column of light, 2 m wide and 1 m high, standing on the ground and fading upwards. */
    wall: swarm(wallMesh(scene), haze, 120),
    /** A flat ring 2 m wide with a hard edge, and the same cut into dashes. */
    hoop: swarm(sculpted('hoop', hoopData(0.9)), haze, 320),
    dashes: swarm(sculpted('dashes', hoopData(0.86, 10)), haze, 140),
    /** The same, thin and cut into many, for a ring that is much wider: how far a bomb reaches. */
    rim: swarm(sculpted('rim', hoopData(0.965, 40)), haze, 24),
    /** A shot, 1 m wide and 1 m long: white with a rim of its colour. */
    bolt: swarm(
      new MeshKit(0).cylinder({ bottom: 0.2, top: 0.55, height: 1, sides: 6 }, [0, 0, 0], HOT, 'z').halo(1, 1.04, 6, '#ffffff', 'z').build('bolt', scene),
      light, 80,
    ),
    /** What the guns of Bồn Cầu fire, 1 m wide. */
    poo: swarm(buildPoo(new MeshKit(0.045, true)).build('poo', scene), toon, 96),
    /** A blot about 2 m across, lying on the ground. */
    splat: common(sculpted('splat', splatData()), sculpted('splatFar', splatData(true)), toon, 96),
    /** A wavy line 1 m high. */
    wisp: swarm(sculpted('wisp', wispData()), haze, 250),
    /** Water: a column 2 m wide and 1 m high, and a whirlpool lying on the ground. */
    jet: swarm(sculpted('jet', jetData()), toonRound, 56),
    swirl: swarm(sculpted('swirl', swirlData()), light, 32),
    /** Liquid that is thrown up, 1 m from its middle to its rim and 1 m high: a tornado, and a sheet that opens like a flower. */
    tornado: swarm(liquid('tornado', liquidData(TORNADO)), materials.tornado, 24),
    splash: swarm(liquid('splash', liquidData(SPLASH)), materials.splash, 60),
    /** Liquid that stays around a car for as long as its shield does: a ball of water that spins, and a tornado wide enough to drive in. 1 m to the rim and 1 m high. */
    orb: swarm(liquid('orb', liquidData(ORB)), materials.orb, 12),
    cyclone: swarm(liquid('cyclone', liquidData(CYCLONE)), materials.cyclone, 12),
    /** Phao Thông Cống. The rubber takes the colour of its owner. */
    plunger: swarm(sculpted('plunger', plungerData()), toon, 40),
    /** A bubble 1 m wide. */
    shell: swarm(CreateSphere('shell', { diameter: 1, segments: 16 }, scene), bubble, 36),
    /**
     * What burns around a car with boosted skills, 2 m wide and 1 m high, one copy for each skill: two of them share each shape.
     * They are drawn from the car outwards, so that the front of each lies over those inside it: after the fence (arenaModel.ts), and
     * before all other effects. Without a number, Babylon would change that order with the place of the camera in the arena.
     */
    auraWind: swarm(aura('auraWind', AURA_KINDS.wind, 2), auras.wind, 20),
    auraSpark: swarm(aura('auraSpark', AURA_KINDS.spark, 3), auras.spark, 20),
    /** A 1 m block of ice around a frozen car. */
    ice: swarm(new MeshKit(0).box([1, 1, 1], [0, 0, 0], '#ffffff').build('ice', scene), haze, 32),
    /** The plates of an armor of ice, and every bit that flies off ice: a cube of it, 1 m wide. */
    cube: swarm(sculpted('cube', cubeData()), toon, 240),
    /** A crystal of ice 1 m high. */
    spike: swarm(sculpted('spike', spikeData()), toon, 790),
    /** A tongue of fire 1 m high, in any colour. */
    flame: swarm(sculpted('flame', flameData()), light, 790),
    /** A snowflake 1 m across, lying flat. */
    flake: swarm(sculpted('flake', flakeData()), haze, 160),
    /** Lightning: 1 m of it from 0 along +z. */
    arc: swarm(sheer('arc', arcData()), haze, 330),
    /** The kind that strikes from the sky: 1 m high, and coming down on 0. */
    thunder: swarm(sheer('thunder', thunderData()), haze, 48),
    /** Ribbons of water or air that wind around something, 2 m wide and 1 m high. */
    whirl: swarm(sheer('whirl', whirlData()), haze, 240),
    /** What blows out of a gun in a cone, 1 m from its tip up to its end, where it is 2 m wide: wind that turns, and a straight blast. */
    gale: swarm(sheer('gale', gustData(5, 0.35)), haze, 150),
    gush: swarm(sheer('gush', gustData(9, 0.06)), haze, 150),
    /** A bar of soap 1 m long. */
    soap: swarm(sculpted('soap', soapData()), toon, 24),
    /** A small bubble, 1 m wide. */
    suds: swarm(CreateIcoSphere('suds', { radius: 0.5, subdivisions: 2, flat: false }, scene), bubble, 440),
    /** Slices of toast, giant ones with butter on them for an armor, and chopping boards, 1 m high, their middle at 0. */
    toast: swarm(sculpted('toast', toastData()), toon, 220),
    slab: swarm(sculpted('slab', slabData()), toon, 80),
    board: swarm(sculpted('board', boardData()), toon, 160),
    /** The way of a blade: an arc with a radius of 1 m. */
    crescent: swarm(sheer('crescent', crescentData()), haze, 220),
    /** What throws Chảo up: a coil 1 m high, standing on 0. */
    spring: swarm(sculpted('spring', springData()), toon, 12),
    /** Food that gets thrown, about 1 m big. */
    egg: swarm(sculpted('egg', eggData()), toon, 180),
    fish: swarm(sculpted('fish', fishData()), toon, 60),
    chicken: swarm(sculpted('chicken', chickenData()), toon, 60),
    popcorn: swarm(sculpted('popcorn', popcornData()), toon, 160),
    banana: swarm(sculpted('banana', bananaData()), toon, 140),
    strawberry: swarm(sculpted('strawberry', strawberryData()), toon, 140),
    apple: swarm(sculpted('apple', appleData()), toon, 140),
    rice: swarm(sculpted('rice', riceData()), toon, 120),
    butter: swarm(sculpted('butter', butterData()), toon, 210),
    /** What else there is in a kitchen: the pan of Chảo, the dirty dishes of Lavabo, the knives of Thớt and the blades of Máy Xay. */
    skillet: swarm(sculpted('skillet', skilletData()), toon, 60),
    dish: swarm(sculpted('dish', dishData()), toon, 460),
    pot: swarm(sculpted('pot', potData()), toon, 200),
    cutlery: swarm(sculpted('cutlery', cutleryData()), toon, 120),
    knife: common(sculpted('knife', knifeData()), sculpted('knifeFar', knifeData(true)), toon, 570),
    blade: swarm(sculpted('blade', bladeData()), toon, 80),
    /** Laundry, which takes the colour of a copy: rolled up, and as it flies out of a drum. */
    bundle: swarm(sculpted('bundle', bundleData()), toon, 80),
    shirt: swarm(sculpted('shirt', shirtData()), toon, 120),
    /** The door of Lò Vi Sóng, and what Máy Giặt rolls up into. */
    door: swarm(buildDoor(new MeshKit(0.035, true)).build('door', scene), toon, 24),
    roller: swarm(buildRoller(new MeshKit(0.03, true)).build('roller', scene), toon, 12),
    /** What the traps from the sky tie a car up with: gum from a wheel to the ground, loops 2 m wide and long, a bow 1 m wide and a padlock 1 m high. */
    gummy: swarm(sculpted('gummy', gummyData()), toon, 48),
    rope: swarm(sculpted('rope', ropeData()), toon, 36),
    chain: swarm(sculpted('chain', chainData()), toon, 24),
    bow: swarm(sculpted('bow', bowData()), toon, 48),
    lock: swarm(sculpted('lock', lockData()), toon, 64),
    /** A cuff, a chain and a ball of iron, for one wheel: from there it reaches 1.4 m away to +z. */
    fetter: common(sculpted('fetter', fetterData()), sculpted('fetterFar', fetterData(true)), toon, 80),
    /** What weapons from the sky fire, a bottle of gas and a clean plate, 1 m wide or long; a line of light; and armour for one side of a car. */
    gas: swarm(buildFlyingBottle(new MeshKit(0.05, true)).build('gas', scene), toon, 40),
    plate: swarm(sculpted('plate', plateData()), toon, 120),
    ray: swarm(sheer('ray', rayData()), haze, 40),
    plating: swarm(sculpted('plating', platingData()), toon, 120),
  };
  /** Giant household things, by car id, and what falls from the sky (things.ts). */
  const things = Object.fromEntries(
    Object.entries(THINGS).map(([id, build]) => [id, swarm(build(new MeshKit(0.055, true)).build(`thing-${id}`, scene), toon, 24)]),
  );
  const pickups = PICKUPS.map((build, i) => swarm(build(new MeshKit(0.05, true)).build(`pickup${i}`, scene), toon, 48)); // a weapon is also on the roof of whoever has it
  const all = [...Object.values(shapes), ...Object.values(things), ...pickups];
  /** What lies on the ground: soap, oil and burned strips. */
  const puddles = new Puddles(scene, arena);
  return {
    ...shapes,
    things,
    pickups,
    puddles,
    /** `time` in seconds keeps what moves by itself moving. */
    show: (time = 0) => {
      bubble.setTime(time);
      auras.setTime(time);
      for (const liquid of [materials.tornado, materials.splash, materials.orb, materials.cyclone]) liquid.setTime(time);
      all.forEach((s) => s.show());
      puddles.show(time);
    },
    /** A tiny copy of each far below the ground, so every shader gets compiled before the game starts. Once from close by, and once from afar. */
    preload: () => {
      for (const below of [20, 50]) all.forEach((s) => s.add(eye.x, eye.y - below, eye.z, 0.1, 0.1, 0.1, [1, 1, 1]));
      puddles.preload();
    },
  };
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
