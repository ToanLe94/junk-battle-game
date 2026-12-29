import { Constants } from '@babylonjs/core/Engines/constants';
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { ArenaTone } from './arenaTones';
import { DEPTH_SIZE, GROUND_LIGHT_SIZE, TO_SUN, createArenaMaterial } from './arenaToon';

// Neither the sun nor anything built in the arena ever moves, so where its light falls is worked out once, before the
// game starts. A picture taken from the sun tells how far its light gets. What stands in the arena looks itself up in
// there. For the ground, which fills half of the screen, the answer is kept in a picture of its own.

/** The sun stands this many metres from the middle, and its picture is this wide and this high: as much as the player sees of the ground. */
const DISTANCE = 130;
const WIDE = 78;
const LOW = -66;
const HIGH = 72;

/** From places in the arena to places in the picture taken from the sun, all of them -1 to 1. */
export const SUN_VIEW: Matrix = Matrix.LookAtLH(TO_SUN.scale(DISTANCE), Vector3.Zero(), Vector3.Up())
  .multiply(Matrix.OrthoOffCenterLH(-WIDE, WIDE, LOW, HIGH, 1, 2 * DISTANCE));

/** Milliseconds to wait for a shader. A computer without a graphics card needs a few seconds. */
const PATIENCE = 30_000;

/** Draw a picture once, as soon as its shaders are there. */
async function drawOnce(picture: RenderTargetTexture, meshes: Mesh[]): Promise<void> {
  picture.renderList = meshes;
  for (const end = performance.now() + PATIENCE; !picture.isReadyForRendering(); ) {
    if (performance.now() > end) throw new Error('the graphics card does not draw its shadows');
    await new Promise((done) => setTimeout(done, 5));
  }
  picture.render();
}

/** The arena as the sun sees it: how far its light gets before it hits something. For `sunlight` in arenaToon.ts. */
export async function drawDepth(scene: Scene, meshes: Mesh[], tone: ArenaTone): Promise<RenderTargetTexture> {
  const picture = new RenderTargetTexture('sunDepth', DEPTH_SIZE, scene, { noColorAttachment: true, generateDepthBuffer: false });
  picture.createDepthStencilTexture(Constants.LESS, true, false, 1, Constants.TEXTUREFORMAT_DEPTH16);
  const material = createArenaMaterial(scene, 'sunDepth', 'junkThing', tone, { defines: ['DEPTH'], sunView: SUN_VIEW });
  material.backFaceCulling = false;
  picture.setMaterialForRendering(meshes, material);
  await drawOnce(picture, meshes);
  picture.setMaterialForRendering(meshes, undefined);
  material.dispose();
  return picture;
}

/** The light on the ground, as seen from above: how much of a spot is lit at all, and how much of it the sun shines on straight. */
export async function drawGroundLight(scene: Scene, ground: Mesh, depth: InternalTexture, tone: ArenaTone): Promise<RenderTargetTexture> {
  const picture = new RenderTargetTexture('groundLight', GROUND_LIGHT_SIZE, scene, {
    generateMipMaps: true, generateDepthBuffer: false, format: Constants.TEXTUREFORMAT_RG, samplingMode: Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
  });
  picture.wrapU = picture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
  picture.anisotropicFilteringLevel = 8;
  picture.clearColor = new Color4(1, 1, 0, 1);
  const material = createArenaMaterial(scene, 'groundLight', 'junkGround', tone, { defines: ['BAKE'], sunView: SUN_VIEW, depth, steps: 'ground' });
  material.backFaceCulling = false;
  picture.setMaterialForRendering(ground, material);
  await drawOnce(picture, [ground]);
  picture.setMaterialForRendering(ground, undefined);
  material.dispose();
  return picture;
}
