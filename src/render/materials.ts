import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import { TRACK } from './palette';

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

  // Puffs glow a little, so smoke stays bright on the dark side.
  const puff = matte('puff');
  puff.emissiveColor = new Color3(0.35, 0.35, 0.35);

  return { paint, fadedPaint, ground, wall, sky, shadow, puff };
}
