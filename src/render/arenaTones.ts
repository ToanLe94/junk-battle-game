// What gives every arena a light of its own. The numbers are those of the scripts its model was built with, so the game looks
// like the pictures it was approved from: tools/arena/kit.py for the Moon, tools/arena/jupiter/look.py for Jupiter.

export interface ArenaTone {
  /**
   * What the shaders of arenaToon.ts and arenaAir.ts need to know, by name. `SHADE`, `MID` and `BRIGHT` are what a colour is
   * multiplied with in the shade, in the light, and where the sun shines straight on it. `LINE` is the colour of the ink, and `LAMP` how much brighter a lamp is than its colour.
   * Only an arena in the clouds has the others: `SOFT` is the shade on a side that looks to `FILL`, where the clouds throw some
   * light back. What is far away takes on the colour of the `AIR`, what is deep that of the `DEEP`, and in the `HAZE` it ends.
   */
  defines: Record<string, string>;
  /** Where the light on a surface goes one step up, as the cosine of its angle to the sun. */
  steps: Record<'thing' | 'ground' | 'plain', readonly [mid: number, bright: number]>;
  /** What there is to see where nothing is drawn. */
  clear: string;
}

/** A colour of a picture, as the shaders write it. */
const vec3 = (hex: string): string => `vec3(${[1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4)).join(', ')})`;

const TONES: Record<string, ArenaTone> = {
  moon: {
    defines: {
      SHADE: 'vec3(0.762, 0.762, 0.872)', MID: 'vec3(0.924, 0.929, 0.968)', BRIGHT: 'vec3(1.022, 1.018, 1.0045)', LINE: 'vec3(0.09, 0.10, 0.15)', LAMP: '1.238',
    },
    steps: { thing: [0.12, 0.72], ground: [0.12, 0.78], plain: [0.12, 0.6] },
    clear: '#0a0d19',
  },
  jupiter: {
    defines: {
      SHADE: 'vec3(0.464, 0.461, 0.497)', MID: 'vec3(0.793, 0.778, 0.762)', BRIGHT: 'vec3(1.0)', LINE: vec3('#1a110b'), LAMP: '1.0',
      SOFT: 'vec3(0.587, 0.565, 0.561)', FILL: 'vec3(-0.250, 0.360, -0.899)', AIR: vec3('#cf9a68'), DEEP: vec3('#7a4c3a'), HAZE: vec3('#a0664b'),
    },
    steps: { thing: [0.13, 0.63], ground: [0.13, 0.63], plain: [0.13, 0.63] },
    clear: '#a0664b',
  },
};

/** An arena that is new here looks like the Moon until it has a light of its own. */
export const toneOf = (arena: string): ArenaTone => TONES[arena] ?? TONES.moon;
