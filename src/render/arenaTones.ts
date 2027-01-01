// What gives every arena a light of its own. The numbers are those of the scripts its model was built with, so the game looks
// like the pictures it was approved from: tools/arena/kit.py for the Moon, and look.py in tools/arena/jupiter, tools/arena/mix (the rock with the lava) and tools/arena/ice.

export interface ArenaTone {
  /**
   * What the shaders of arenaToon.ts and arenaAir.ts need to know, by name. `SHADE`, `MID` and `BRIGHT` are what a colour is
   * multiplied with in the shade, in the light, and where the sun shines straight on it. `LINE` is the colour of the ink, and `LAMP` how much brighter a lamp is than its colour.
   * Only arenas with nothing around them have the others: `SOFT` is the shade on a side that looks to `FILL`, where the clouds throw some
   * light back, or whatever there is. What is far away takes on the colour of the `AIR`, what is deep that of the `DEEP`, and in the `HAZE` it ends.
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
  mix: {
    defines: {
      SHADE: 'vec3(0.420, 0.445, 0.520)', MID: 'vec3(0.800, 0.810, 0.835)', BRIGHT: 'vec3(1.0)', LINE: vec3('#141620'), LAMP: '1.0',
      SOFT: 'vec3(0.545, 0.585, 0.665)', FILL: 'vec3(-0.690, 0.450, 0.566)', AIR: vec3('#5b5566'), DEEP: vec3('#1b2136'), HAZE: vec3('#1b2136'),
    },
    steps: { thing: [0.13, 0.63], ground: [0.13, 0.63], plain: [0.13, 0.63] },
    clear: '#0a1120',
  },
  ice: {
    defines: {
      SHADE: 'vec3(0.350, 0.435, 0.565)', MID: 'vec3(0.790, 0.855, 0.910)', BRIGHT: 'vec3(1.0)', LINE: vec3('#101c2b'), LAMP: '1.0',
      SOFT: 'vec3(0.505, 0.610, 0.730)', FILL: 'vec3(-0.690, 0.450, 0.566)', AIR: vec3('#8cbedb'), DEEP: vec3('#1b3e61'), HAZE: vec3('#1b3e61'),
    },
    steps: { thing: [0.13, 0.63], ground: [0.13, 0.63], plain: [0.13, 0.63] },
    clear: '#0f1e37',
  },
};

/** An arena that is new here looks like the Moon until it has a light of its own. */
export const toneOf = (arena: string): ArenaTone => TONES[arena] ?? TONES.moon;
