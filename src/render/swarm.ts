import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Rgb } from './palette';

/**
 * Many copies of one small mesh in a single draw call.
 * It keeps nothing from one frame to the next: `add` every copy, then `show` them.
 */
export class Swarm {
  private readonly matrices: Float32Array;
  private readonly tints: Float32Array;
  private count = 0;

  constructor(private readonly mesh: Mesh, private readonly limit: number) {
    this.matrices = new Float32Array(limit * 16);
    this.tints = new Float32Array(limit * 4);
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.doNotSyncBoundingInfo = true;
    mesh.thinInstanceSetBuffer('matrix', this.matrices, 16, false);
    mesh.thinInstanceSetBuffer('color', this.tints, 4, false);
    this.show();
  }

  /** `width`, `height` and `length` scale the mesh along its own axes. `pitch` lifts the nose. Copies over the limit are left out. */
  add(
    x: number, y: number, z: number, width: number, height: number, length: number,
    color: Rgb, alpha = 1, yaw = 0, pitch = 0,
  ): void {
    if (this.count >= this.limit) return;
    const sy = Math.sin(yaw);
    const cy = Math.cos(yaw);
    const sp = Math.sin(pitch);
    const cp = Math.cos(pitch);
    const m = this.matrices;
    let i = this.count * 16;
    m[i++] = width * cy;
    m[i++] = 0;
    m[i++] = -width * sy;
    m[i++] = 0;
    m[i++] = -height * sp * sy;
    m[i++] = height * cp;
    m[i++] = -height * sp * cy;
    m[i++] = 0;
    m[i++] = length * cp * sy;
    m[i++] = length * sp;
    m[i++] = length * cp * cy;
    m[i++] = 0;
    m[i++] = x;
    m[i++] = y;
    m[i++] = z;
    m[i] = 1;
    let k = this.count * 4;
    this.tints[k++] = color[0];
    this.tints[k++] = color[1];
    this.tints[k++] = color[2];
    this.tints[k] = alpha;
    this.count++;
  }

  /** Hand everything added since the last call to the graphics card. */
  show(): void {
    this.mesh.isVisible = this.count > 0; // with 0 copies, Babylon would draw the mesh itself at the centre of the arena
    this.mesh.thinInstanceCount = this.count;
    if (this.count > 0) {
      this.mesh.thinInstanceBufferUpdated('matrix');
      this.mesh.thinInstanceBufferUpdated('color');
    }
    this.count = 0;
  }
}
