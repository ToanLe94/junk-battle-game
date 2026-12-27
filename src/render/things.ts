import { MeshKit } from './meshKit';
import { CAR, WATER } from './palette';

// Household things out of simple blocks, about as big as a car, with their middle at 0. The front looks along +z.
// Colours follow the concept pictures of the cars. The Tripo models may replace them in milestone 5.

const WHITE = '#ffffff';
const { porcelain: PORCELAIN, porcelainShade: SHADE, metal: DARK, metalLight: METAL, copper: BRONZE, glow: CYAN } = CAR;
const CHROME = '#c9cfdf';
const IRON = '#3d425c';
const RED = '#e5483d';
const CREAM = '#f7ecd6';
const PURPLE = '#8b52d6';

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

  lavabo: (kit) => kit
    .cylinder({ bottom: 1, top: 0.64, height: 1.3 }, [0, -0.72, -0.1], SHADE)
    .cylinder({ bottom: 1.1, top: 2.1, height: 0.72 }, [0, 0.24, 0], PORCELAIN)
    .cylinder({ bottom: 2.26, height: 0.18 }, [0, 0.66, 0], '#4f86e0')
    .cylinder({ bottom: 1.72, height: 0.04 }, [0, 0.77, 0], WATER[2])
    .cylinder({ bottom: 0.28, height: 0.62 }, [0, 1.02, -0.88], CHROME)
    .box([0.24, 0.22, 0.86], [0, 1.32, -0.5], CHROME)
    .cylinder({ bottom: 0.2, height: 0.24 }, [0, 1.14, -0.18], CHROME)
    .sphere(0.32, [-0.52, 0.9, -0.84], '#ff5d5d')
    .sphere(0.32, [0.52, 0.9, -0.84], '#4a90ff'),

  // With breakfast in it
  pan: (kit) => kit
    .cylinder({ bottom: 1.75, top: 2.1, height: 0.38, sides: 28 }, [0, 0, 0.5], IRON)
    .cylinder({ bottom: 1.8, height: 0.04, sides: 28 }, [0, 0.2, 0.5], '#5b6285')
    .box([0.32, 0.18, 0.95], [0, 0.08, -0.95], IRON)
    .box([0.4, 0.26, 0.66], [0, 0.08, -1.6], '#ff9b45')
    .cylinder({ bottom: 1.05, height: 0.08, sides: 11 }, [0.1, 0.27, 0.52], WHITE)
    .sphere(0.46, [0.16, 0.3, 0.5], '#ffc933'),

  sink: (kit) => {
    kit
      .box([2.3, 0.9, 1.6], [0, -0.2, 0], PORCELAIN)
      .box([2.52, 0.18, 1.82], [0, 0.32, 0], SHADE)
      .sphere(0.8, [-0.55, 0.45, 0.12], WHITE)
      .sphere(0.95, [0.12, 0.5, -0.12], WHITE)
      .sphere(0.7, [0.66, 0.45, 0.16], WHITE)
      .cylinder({ bottom: 0.24, height: 0.85 }, [0, 0.8, -0.78], BRONZE)
      .box([0.22, 0.22, 0.75], [0, 1.2, -0.5], BRONZE)
      .box([0.7, 0.12, 0.12], [0, 0.98, -0.78], BRONZE)
      .box([1.5, 0.5, 0.08], [0, -0.2, 0.82], '#2fa79c');
    for (const x of [-0.85, 0.85]) for (const z of [-0.5, 0.5]) kit.cylinder({ bottom: 0.2, top: 0.3, height: 0.4 }, [x, -0.82, z], BRONZE);
    return kit;
  },

  refrigerator: (kit) => {
    kit
      .box([1.5, 2.6, 1.25], [0, -0.05, 0], '#9fd3ec')
      .box([1.38, 0.82, 0.1], [0, 0.72, 0.64], '#dff5ff')
      .box([1.38, 1.5, 0.1], [0, -0.52, 0.64], '#dff5ff')
      .box([0.12, 0.42, 0.14], [-0.5, 0.66, 0.74], DARK)
      .box([0.12, 0.8, 0.14], [-0.5, -0.35, 0.74], DARK)
      .box([1.64, 0.24, 1.38], [0, 1.32, 0], WHITE)
      .box([0.24, 0.24, 0.06], [0.28, 0.82, 0.71], '#ff5d5d')
      .box([0.2, 0.2, 0.06], [0.12, -0.3, 0.71], '#ffc933')
      .box([0.24, 0.18, 0.06], [0.42, -0.62, 0.71], '#35d07f');
    for (const [x, long] of [[-0.6, 0.5], [-0.2, 0.34], [0.52, 0.56]]) {
      kit.cylinder({ bottom: 0, top: 0.24, height: long, sides: 6 }, [x, 1.2 - long / 2, 0.76], WHITE);
    }
    return kit;
  },

  washingMachine: (kit) => kit
    .box([1.95, 2.15, 1.7], [0, 0, 0], '#e8edf7')
    .box([1.97, 0.42, 0.12], [0, 0.84, 0.84], '#8d9cc4')
    .cylinder({ bottom: 0.32, height: 0.16, sides: 12 }, [0, 0.84, 0.94], WHITE, 'z')
    .box([0.5, 0.22, 0.08], [0.62, 0.84, 0.92], CYAN)
    .cylinder({ bottom: 1.42, height: 0.16, sides: 24 }, [0, -0.2, 0.88], METAL, 'z')
    .cylinder({ bottom: 1.08, height: 0.22, sides: 24 }, [0, -0.2, 0.92], '#2f9fe0', 'z')
    .box([0.86, 0.16, 0.06], [0, -0.2, 1.05], '#d8f6ff')
    .box([0.16, 0.86, 0.06], [0, -0.2, 1.05], '#d8f6ff'),

  microwave: (kit) => kit
    .box([2.45, 1.45, 1.5], [0, 0, 0], '#eab93f')
    .box([1.62, 1.14, 0.1], [-0.32, 0, 0.76], '#2b2f47')
    .box([1.32, 0.84, 0.06], [-0.32, 0, 0.83], '#ffe99a')
    .cylinder({ bottom: 0.62, height: 0.06, sides: 12 }, [-0.32, -0.12, 0.88], '#ff9b45', 'z')
    .box([0.12, 1, 0.16], [0.54, 0, 0.86], METAL)
    .box([0.44, 1.14, 0.08], [0.92, 0, 0.77], '#b98524')
    .box([0.34, 0.22, 0.06], [0.92, 0.38, 0.84], CYAN)
    .cylinder({ bottom: 0.32, height: 0.14, sides: 12 }, [0.92, -0.28, 0.86], METAL, 'z'),

  toaster: (kit) => {
    kit
      .box([2.2, 1.25, 1.3], [0, -0.2, 0], '#ea7d33')
      .box([2.34, 0.22, 1.42], [0, -0.86, 0], DARK)
      .box([2.02, 0.18, 1.12], [0, 0.46, 0], CHROME)
      .box([0.18, 0.62, 0.18], [1.18, -0.1, 0], DARK)
      .box([0.3, 0.16, 0.4], [1.24, 0.16, 0], '#2b2f47');
    for (const z of [-0.28, 0.28]) {
      kit.box([1.4, 1, 0.2], [0, 0.86, z], '#b0702f').box([1.18, 0.78, 0.24], [0, 0.88, z], '#f2c380');
    }
    for (const x of [-0.6, -0.2, 0.2]) kit.box([0.12, 0.6, 0.06], [x, -0.2, 0.67], '#ffd36b', 0, 0.4);
    return kit;
  },

  riceCooker: (kit) => {
    kit
      .cylinder({ bottom: 1.75, top: 2.05, height: 1.3, sides: 24 }, [0, -0.35, 0], CREAM)
      .cylinder({ bottom: 1.92, height: 0.24, sides: 24 }, [0, -0.98, 0], RED)
      .cylinder({ bottom: 2.16, height: 0.18, sides: 24 }, [0, 0.36, 0], RED)
      .cylinder({ bottom: 2, top: 1.1, height: 0.56, sides: 24 }, [0, 0.7, 0], CREAM)
      .box([0.8, 0.2, 0.28], [0, 1.08, 0.05], RED)
      .cylinder({ bottom: 0.24, height: 0.3 }, [0, 1.02, -0.36], METAL)
      .box([0.92, 0.68, 0.14], [0, -0.36, 0.95], RED)
      .box([0.56, 0.26, 0.08], [0, -0.24, 1.03], CYAN);
    for (const x of [-1.08, 1.08]) kit.box([0.24, 0.24, 0.56], [x, 0.1, 0], RED);
    return kit;
  },

  blender: (kit) => kit
    .cylinder({ bottom: 1.6, top: 1.2, height: 0.78, sides: 16 }, [0, -1, 0], PURPLE)
    .cylinder({ bottom: 0.4, height: 0.14, sides: 12 }, [0, -0.98, 0.72], CYAN, 'z')
    .cylinder({ bottom: 1, top: 1.24, height: 0.95, sides: 16 }, [0, -0.14, 0], '#ff7db4')
    .cylinder({ bottom: 1.24, top: 1.44, height: 0.72, sides: 16 }, [0, 0.7, 0], '#c4f5ff')
    .cylinder({ bottom: 1.56, height: 0.22, sides: 16 }, [0, 1.15, 0], PURPLE)
    .cylinder({ bottom: 0.55, height: 0.22, sides: 12 }, [0, 1.36, 0], '#5f35a3')
    .box([0.46, 0.18, 0.24], [0.88, 0.82, 0], PURPLE)
    .box([0.18, 1, 0.24], [1.06, 0.4, 0], PURPLE)
    .box([0.46, 0.18, 0.24], [0.82, -0.04, 0], PURPLE),
};

/** What falls from the sky, one for each place in KINDS, about 1.4 m big. */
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
      .box([1.1, 1.5, 0.16], [0, 0, 0], '#d99a55')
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
];
