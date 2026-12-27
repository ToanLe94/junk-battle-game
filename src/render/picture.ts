import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Scene } from '@babylonjs/core/scene';

/** Make a texture of a picture that came inside a model file, and wait until it is there. */
export async function loadPicture({ type, bytes }: { type: string; bytes: Uint8Array }, scene: Scene): Promise<Texture> {
  const address = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  try {
    return await new Promise<Texture>((done, failed) => {
      // glTF counts the rows of a picture from the top.
      const texture: Texture = new Texture(address, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE, () => done(texture), () => failed(new Error('its picture cannot be read')));
    });
  } finally {
    URL.revokeObjectURL(address);
  }
}
