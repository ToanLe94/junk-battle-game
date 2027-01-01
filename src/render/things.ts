import { spikeData } from './skillShapes';
import { appleData, bananaData, eggData, popcornData, riceData, strawberryData } from './foodShapes';
import { buildBomb, buildChain, buildGum, buildRope } from './hazardShapes';
import { buildAid, buildArmor, buildBattery, buildBeacon, buildCharm, buildDiscGun, buildJunk, buildRemote, buildRocket, buildSprayer, buildSwap } from './gearShapes';
import { toastData } from './kitShapes';
import type { MeshKit } from './meshKit';
import { BUTTER, CAR, CLOTHES, WATER } from './palette';
import { buildClock, buildShackle, buildStorm } from './powerShapes';
import { TURN, type Vec3 } from './sculpt';
import { bundleData, knifeData, shirtData, skilletData } from './wareShapes';

// What a car hurls with Nộ Cấp 1: household things and food about as big as a car, with their middle at 0. The front looks along +z.

const { porcelain: PORCELAIN, porcelainShade: SHADE, metal: DARK, metalLight: METAL } = CAR;
const CHROME = '#c9cfdf';
const WOOD = '#d99a55';

/** From the middle to the edge, roughly. */
export const THING_RADIUS = 1.2;

/** By car id. */
export const THINGS: Record<string, (kit: MeshKit) => MeshKit> = {
  toilet: (kit) => kit
    .cylinder({ bottom: 1, top: 0.72, height: 0.5 }, [0, -1.05, 0.15], SHADE)
    .cylinder({ bottom: 0.78, top: 1.52, height: 0.78 }, [0, -0.44, 0.32], PORCELAIN)
    .cylinder({ bottom: 1.7, height: 0.15 }, [0, 0, 0.32], '#7fb4ff')
    .cylinder({ bottom: 1.12, height: 0.04 }, [0, 0.07, 0.32], WATER[2])
    .box([1.5, 1.2, 0.55], [0, 0.42, -0.78], PORCELAIN)
    .box([1.68, 0.18, 0.7], [0, 1.1, -0.78], SHADE)
    .cylinder({ bottom: 1.5, height: 0.11 }, [0, 0.78, -0.4], PORCELAIN, 'z')
    .box([0.14, 0.12, 0.4], [0.84, 0.72, -0.68], METAL),

  // A pan full of fried eggs. The fire around it is drawn while it flies (smashes.ts).
  pan: (kit) => {
    kit.shape(skilletData(), 2.1, [0, -0.1, 0.25]);
    for (const [x, z, size, turn] of [[-0.38, 0.55, 0.9, 0], [0.4, 0.46, 0.86, 1.6], [-0.04, -0.14, 0.92, 3.4]]) kit.shape(eggData(), size, [x, 0, z], [turn, 0, 0]);
    return kit;
  },

  // Full to its rim, with a wave on top
  lavabo: (kit) => {
    kit
      .cylinder({ bottom: 1, top: 0.64, height: 1.1 }, [0, -0.72, -0.1], SHADE)
      .cylinder({ bottom: 1.1, top: 2.1, height: 0.72 }, [0, 0.14, 0], PORCELAIN)
      .cylinder({ bottom: 2.26, height: 0.18 }, [0, 0.56, 0], '#4f86e0')
      .ball([1.8, 0.5, 1.8], [0, 0.64, 0], WATER[2])
      .cylinder({ bottom: 0.28, height: 0.62 }, [0, 0.98, -0.94], CHROME)
      .box([0.24, 0.22, 0.86], [0, 1.28, -0.56], CHROME)
      .cylinder({ bottom: 0.2, height: 0.24 }, [0, 1.1, -0.24], CHROME)
      .sphere(0.32, [-0.52, 0.84, -0.9], '#ff5d5d')
      .sphere(0.32, [0.52, 0.84, -0.9], '#4a90ff');
    for (const [x, z, size] of [[0.4, 0.4, 0.5], [-0.35, 0.5, 0.42], [-0.5, -0.1, 0.36]]) kit.sphere(size, [x, 0.84, z], '#ffffff', 4);
    return kit;
  },

  // A knife that would fell a tree. Tilted, so that it shows its blade from above and from the side.
  choppingBoard: (kit) => kit.shape(knifeData(), 3.1, [0, 0, 0], [0, 0, 0.7]),

  // Three scoops, frozen so hard that they have grown crystals
  refrigerator: (kit) => {
    kit
      .cylinder({ bottom: 0.12, top: 1.16, height: 1.36, sides: 12 }, [0, -0.72, 0], '#e2a659')
      .cylinder({ bottom: 0.62, height: 0.07, sides: 12 }, [0, -0.62, 0], '#b97a35')
      .cylinder({ bottom: 0.92, height: 0.07, sides: 12 }, [0, -0.3, 0], '#b97a35')
      .cylinder({ bottom: 1.24, height: 0.2, sides: 12 }, [0, 0, 0], '#e2a659')
      .sphere(1.06, [-0.36, 0.4, 0.12], '#ff9cc8')
      .sphere(1.06, [0.36, 0.4, 0.06], '#8fe3d4')
      .sphere(1.1, [0, 0.92, 0], '#fff6dc')
      .ball([0.92, 0.36, 0.92], [0, 1.28, 0], '#a9e6ff')
      .sphere(0.3, [0.06, 1.5, 0], '#ff3350', 4);
    for (const [x, y, z, tilt, yaw] of [[0.3, 1.14, 0.1, 0.3, -0.7], [-0.34, 1.1, 0.14, 0.3, 0.8], [0.06, 0.86, 0.4, 1.1, 0], [-0.7, 0.5, 0, 0, 1.2], [0.7, 0.5, 0, 0, -1.2], [0, 0.8, -0.42, -0.9, 0.1]]) kit.shape(spikeData(), 0.6, [x, y, z], [0, tilt, yaw]);
    return kit;
  },

  // All of the week's washing in one ball
  washingMachine: (kit) => {
    kit.shape(bundleData(), 2.1, [0, 0, 0], [0, 0, 0], CLOTHES[2]);
    const shirts: [Vec3, Vec3][] = [[[0, 0.86, 0.3], [0.4, -1.2, 0]], [[0.9, 0, 0.2], [1.5, 0.2, 0]], [[-0.9, 0.16, 0], [-1.6, 0.1, 0.3]], [[0.1, -0.2, 0.96], [0, 0, 0.5]], [[0, 0.1, -0.96], [3, 0, -0.4]], [[0, -0.9, 0], [1, 1.5, 0]]];
    shirts.forEach(([at, turn], i) => kit.shape(shirtData(), 1.3, at, turn, [CLOTHES[0], CLOTHES[1], CLOTHES[3], '#ffffff', CLOTHES[4]][i % 5]));
    return kit;
  },

  microwave: (kit) => kit.shape(popcornData(), 2.7, [0, -0.1, 0]),

  // Lying flat, so that the butter stays on it
  toaster: (kit) => {
    kit
      .shape(toastData(), 2.4, [0, 0, 0], [0, Math.PI / 2, 0])
      .box([0.82, 0.3, 0.82], [-0.05, 0.44, 0.08], BUTTER[0], 0.06, 0.05)
      .ball([1.5, 0.22, 1.34], [0, 0.28, 0.05], BUTTER[1]);
    for (const [x, z, long] of [[0.98, 0.42, 0.5], [-1, -0.1, 0.62], [0.3, 1.12, 0.46], [-0.5, 1.12, 0.6]]) kit.ball([0.3, long, 0.3], [x, 0.16 - long / 4, z], BUTTER[1], 4);
    return kit;
  },

  // Rice with a strip of seaweed around it
  riceCooker: (kit) => kit.shape(riceData(), 2.4),

  // A bomb of smoothie: juice in a skin of fruit, with a straw for a fuse
  blender: (kit) => {
    kit
      .sphere(1.86, [0, 0, 0], '#ff6fa8', 8)
      .cylinder({ bottom: 0.72, height: 0.24, sides: 14 }, [0, 0.96, 0], '#8b52d6')
      .cylinder({ bottom: 0.14, height: 0.66, sides: 8 }, [0.1, 1.28, 0], '#ffffff')
      .sphere(0.26, [0.1, 1.62, 0], '#ffe27a', 4);
    [strawberryData, bananaData, appleData, bananaData, strawberryData, appleData].forEach((fruit, i) => {
      const a = (i / 6) * TURN;
      kit.shape(fruit(), 0.86, [0.84 * Math.sin(a), 0.34 * Math.cos(3 * a), 0.84 * Math.cos(a)], [a, 0.3, 0]);
    });
    return kit;
  },
};

/**
 * What falls from the sky: one for each place in KINDS, about 1.4 m big with its middle at 0, then one for each in HAZARDS, which stand
 * on 0, one for each in POWERS and one for each in GEAR, which are like the first, and last what a beacon calls down.
 */
export const PICKUPS: ((kit: MeshKit) => MeshKit)[] = [
  // A red-hot chili
  (kit) => {
    for (let i = 0; i < 9; i++) {
      const a = i * 0.24;
      kit.sphere(0.62 * (1 - (i / 9.5) ** 2) + 0.06, [0.75 * Math.cos(a) - 0.42, 0.55 - 1.15 * Math.sin(a) * (0.6 + 0.05 * i), 0], '#ff3524', 4);
    }
    return kit
      .cylinder({ bottom: 0.5, top: 0.28, height: 0.16, sides: 8 }, [0.33, 0.84, 0], '#3fbf5a')
      .cylinder({ bottom: 0.14, height: 0.4, sides: 8 }, [0.33, 1.02, 0], '#3fbf5a');
  },
  // A mousetrap, cheese included
  (kit) => {
    kit
      .box([1.1, 1.5, 0.16], [0, 0, 0], WOOD)
      .cylinder({ bottom: 0.2, height: 0.72, sides: 10 }, [0, 0, 0.16], CHROME, 'x')
      .box([0.94, 0.1, 0.1], [0, 0.62, 0.22], CHROME)
      .box([0.42, 0.3, 0.26], [0, -0.42, 0.2], '#ffc933')
      .sphere(0.1, [0.1, -0.38, 0.34], '#e09a1f', 4);
    for (const x of [-0.42, 0.42]) kit.box([0.1, 0.66, 0.1], [x, 0.31, 0.22], CHROME);
    return kit;
  },
  // The lid of a pot, held like a shield
  (kit) => kit
    .cylinder({ bottom: 1.55, height: 0.12, sides: 28 }, [0, 0, -0.08], CHROME, 'z')
    .cylinder({ bottom: 1.4, top: 0.7, height: 0.24, sides: 28 }, [0, 0, 0.08], '#ffc933', 'z')
    .cylinder({ bottom: 0.2, height: 0.2, sides: 10 }, [0, 0, 0.28], DARK, 'z')
    .cylinder({ bottom: 0.42, height: 0.12, sides: 14 }, [0, 0, 0.42], DARK, 'z'),
  // A can of energy drink
  (kit) => {
    kit
      .cylinder({ bottom: 0.84, height: 1.2, sides: 20 }, [0, 0, 0], '#2fd67f')
      .cylinder({ bottom: 0.84, top: 0.68, height: 0.14, sides: 20 }, [0, 0.67, 0], CHROME)
      .cylinder({ bottom: 0.68, top: 0.84, height: 0.14, sides: 20 }, [0, -0.67, 0], CHROME);
    for (const z of [-0.42, 0.42]) {
      const side = Math.sign(z); // so that it reads the same from the front and from behind
      kit
        .box([0.18, 0.56, 0.08], [-0.09 * side, 0.22, z], '#fff27a', 0, 0.45 * side)
        .box([0.18, 0.56, 0.08], [0.09 * side, -0.22, z], '#fff27a', 0, 0.45 * side)
        .box([0.4, 0.13, 0.08], [0, 0, z], '#fff27a');
    }
    return kit;
  },
  // A bunch of small chilies, spreading like the shots they bring
  (kit) => {
    for (const side of [-1, 0, 1]) {
      const a = side * 0.66;
      for (let i = 0; i < 7; i++) {
        const t = i / 6.4;
        kit.sphere(
          0.46 * (1 - t ** 2) + 0.05, [(1.3 * t + 0.1) * Math.sin(a) + side * 0.1 * t, 0.58 - (1.3 * t + 0.05) * Math.cos(a), side * 0.13],
          side === 0 ? '#ffa52e' : '#ff7d14', i < 4 ? 3 : 2,
        );
      }
    }
    return kit
      .cylinder({ bottom: 0.6, top: 0.3, height: 0.18, sides: 8 }, [0, 0.78, 0], '#3fbf5a')
      .cylinder({ bottom: 0.14, height: 0.36, sides: 8 }, [0, 0.98, 0], '#3fbf5a');
  },
  buildBomb, buildGum, buildRope, buildChain,
  buildClock, buildStorm, buildShackle,
  buildAid, buildArmor, buildRocket, buildDiscGun, buildRemote, buildSprayer, buildBeacon, buildBattery, buildCharm, buildSwap, buildJunk,
];
