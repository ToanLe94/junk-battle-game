import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import { createAuraMaterials } from './aura';
import { CYCLONE } from './cyclone';
import { createLiquidMaterial } from './liquid';
import { NOISE_SIZE, noisePixels } from './noise';
import { ORB } from './orb';
import { TRACK } from './palette';
import { SPLASH } from './splash';
import { createBubbleMaterial, createToonMaterial } from './toon';
import { TORNADO } from './tornado';

export type Materials = ReturnType<typeof createMaterials>;

/** The few materials everything shares. Colours of cars and obstacles live in their vertices. */
export function createMaterials(scene: Scene) {
  const matte = (name: string) => {
    const m = new StandardMaterial(name, scene);
    m.specularColor = Color3.Black();
    return m;
  };
  const glowing = (name: string) => {
    const m = matte(name);
    m.disableLighting = true;
    m.diffuseColor = Color3.Black();
    return m;
  };

  const paint = matte('paint');

  // Shows only the front of a faded object, not its insides.
  const fadedPaint = matte('fadedPaint');
  fadedPaint.needDepthPrePass = true;

  const ground = matte('ground');

  const wall = glowing('wall');
  wall.emissiveColor = Color3.FromHexString(TRACK.wall);

  const sky = glowing('sky');

  // Everything an effect is made of that is solid: light in flat steps, drawn like a cartoon. Shapes that bring a
  // dark line of their own take the first, round ones without get the line from the second.
  const toon = createToonMaterial(scene, 'toon');
  const toonRound = createToonMaterial(scene, 'toonRound', { rim: 0.36 });

  // Light itself: exactly the colour of the vertices times the colour of the copy.
  const light = glowing('light');
  light.emissiveColor = Color3.White();

  // A car that has just been hit: one flat colour, whatever its vertices say.
  const white = glowing('white');
  white.emissiveColor = new Color3(1, 0.97, 0.9);
  white.useEmissiveAsIllumination = true;

  // The same, see-through. It never hides anything behind it.
  const haze = glowing('haze');
  haze.emissiveColor = Color3.White();
  haze.transparencyMode = Material.MATERIAL_ALPHABLEND;
  haze.disableDepthWrite = true;
  haze.backFaceCulling = false;

  // The windows of a car: each corner has its colour and says how much of it lies over what is behind. Seen from inside too.
  const glass = glowing('glass');
  glass.emissiveColor = Color3.White();
  glass.transparencyMode = Material.MATERIAL_ALPHABLEND;
  glass.disableDepthWrite = true;
  glass.backFaceCulling = false;

  // Clear in the middle and bright at the edge, like a soap bubble. The alpha of a copy is added on top: 0 is a plain bubble.
  const bubble = createBubbleMaterial(scene, 'bubble');

  // What burns around a car with boosted skills, and liquid that is thrown up: both are torn out of the same noise.
  const noise = RawTexture.CreateRGBATexture(noisePixels(), NOISE_SIZE, NOISE_SIZE, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  noise.wrapU = noise.wrapV = Texture.WRAP_ADDRESSMODE; // otherwise its edge goes on forever
  const auras = createAuraMaterials(scene, noise);
  const tornado = createLiquidMaterial(scene, 'tornado', TORNADO, noise);
  const splash = createLiquidMaterial(scene, 'splash', SPLASH, noise);
  const orb = createLiquidMaterial(scene, 'orb', ORB, noise);
  const cyclone = createLiquidMaterial(scene, 'cyclone', CYCLONE, noise);

  return { paint, fadedPaint, ground, wall, sky, toon, toonRound, light, white, haze, glass, bubble, auras, tornado, splash, orb, cyclone };
}
