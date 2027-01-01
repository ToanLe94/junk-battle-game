import { Constants } from '@babylonjs/core/Engines/constants';
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { ArenaTone } from './arenaTones';
import { DEPTH_SIZE, GROUND_LIGHT_SIZE, GROUND_SIZE, TO_SUN, createArenaMaterial } from './arenaToon';

// Neither the sun nor anything built in the arena ever moves, so where its light falls is worked out once, before the
// game starts. A picture taken from the sun tells how far its light gets. What stands in the arena looks itself up in
// there. For the ground, which fills half of the screen, the answer is kept in a picture of its own. Both are drawn again
// only when something has broken or grown back.

/**
 * The sun stands this many metres from the middle, and its picture is this wide and this high: as much as the player sees of the ground.
 * That is for an arena of the usual size. For a bigger one all of it grows.
 */
const DISTANCE = 130;
const WIDE = 78;
const LOW = -66;
const HIGH = 72;

/** From places in the arena to places in the picture taken from the sun, all of them -1 to 1. */
export function sunView(across = GROUND_SIZE): Matrix {
  const k = across / GROUND_SIZE;
  return Matrix.LookAtLH(TO_SUN.scale(k * DISTANCE), Vector3.Zero(), Vector3.Up())
    .multiply(Matrix.OrthoOffCenterLH(-k * WIDE, k * WIDE, k * LOW, k * HIGH, 1, 2 * k * DISTANCE));
}

/** Milliseconds to wait for a shader. A computer without a graphics card needs a few seconds. */
const PATIENCE = 30_000;

/** Draw a picture with this material for everything in it, as soon as its shaders are there. */
async function drawFirst(picture: RenderTargetTexture, meshes: Mesh[], material: ShaderMaterial): Promise<void> {
  material.backFaceCulling = false;
  picture.setMaterialForRendering(meshes, material);
  picture.renderList = meshes;
  for (const end = performance.now() + PATIENCE; !picture.isReadyForRendering(); ) {
    if (performance.now() > end) throw new Error('the graphics card does not draw its shadows');
    await new Promise((done) => setTimeout(done, 5));
  }
  picture.render();
}

/** The arena as the sun sees it: how far its light gets before it hits something. For `sunlight` in arenaToon.ts. `seen`: what is gone throws no shadow (see ArenaModel). */
export async function drawDepth(scene: Scene, meshes: Mesh[], tone: ArenaTone, view: Matrix, seen?: number[]): Promise<RenderTargetTexture> {
  const picture = new RenderTargetTexture('sunDepth', DEPTH_SIZE, scene, { noColorAttachment: true, generateDepthBuffer: false });
  picture.createDepthStencilTexture(Constants.LESS, true, false, 1, Constants.TEXTUREFORMAT_DEPTH16);
  await drawFirst(picture, meshes, createArenaMaterial(scene, 'sunDepth', 'junkThing', tone, { defines: seen ? ['DEPTH', 'BREAKS'] : ['DEPTH'], sunView: view, seen }));
  return picture;
}

/** The light on the ground, as seen from above: how much of a spot is lit at all, and how much of it the sun shines on straight. */
export async function drawGroundLight(scene: Scene, ground: Mesh, depth: InternalTexture, tone: ArenaTone, view: Matrix, across?: number): Promise<RenderTargetTexture> {
  const picture = new RenderTargetTexture('groundLight', GROUND_LIGHT_SIZE, scene, {
    generateMipMaps: true, generateDepthBuffer: false, format: Constants.TEXTUREFORMAT_RG, samplingMode: Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
  });
  picture.wrapU = picture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
  picture.anisotropicFilteringLevel = 8;
  picture.clearColor = new Color4(1, 1, 0, 1);
  await drawFirst(picture, [ground], createArenaMaterial(scene, 'groundLight', 'junkGround', tone, { defines: ['BAKE'], sunView: view, across, depth, steps: 'ground' }));
  return picture;
}

/** Draws the shadows again after something has broken or grown back: one of the two pictures with every picture of the game, so that none of those takes long. */
export class Shadows {
  private readonly left: RenderTargetTexture[] = [];

  constructor(private readonly depth: RenderTargetTexture, private readonly light: RenderTargetTexture) {}

  /** Something is different from now on. */
  change(): void {
    this.left.splice(0, Infinity, this.depth, this.light);
  }

  /** Call before every picture. */
  update(): void {
    this.left.shift()?.render();
  }
}
