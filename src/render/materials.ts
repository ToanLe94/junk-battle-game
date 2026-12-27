import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import { TRACK } from './palette';
import { createBubbleMaterial, createToonMaterial } from './toon';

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

  const shadow = glowing('shadow');
  shadow.zOffset = -2;

  // Light lying on the ground. Every copy has its own colour.
  const glow = glowing('glow');
  glow.emissiveColor = Color3.White();
  glow.zOffset = -2;
  glow.disableDepthWrite = true;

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

  // Clear in the middle and bright at the edge, like a soap bubble. The alpha of a copy is added on top: 0 is a plain bubble.
  const bubble = createBubbleMaterial(scene, 'bubble');

  // The player's own car while nobody else can see it.
  const ghost = matte('ghost');
  ghost.alpha = 0.42;
  ghost.emissiveColor = new Color3(0.1, 0.28, 0.36);
  ghost.needDepthPrePass = true;

  return { paint, fadedPaint, ground, wall, sky, shadow, glow, toon, toonRound, light, white, haze, bubble, ghost };
}
