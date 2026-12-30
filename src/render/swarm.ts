import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Rgb } from './palette';

/** Copies further from the camera than this, metres, are drawn with the lighter mesh, if there is one. Nobody sees the difference from there. */
export const FAR = 24;

/** Where the camera is. */
export interface Eye {
  x: number;
  y: number;
  z: number;
}

/**
 * Many copies of one small mesh in a single draw call.
 * It keeps nothing from one frame to the next: `add` every copy, then `show` them.
 */
export class Swarm {
  private readonly matrices: Float32Array;
  private readonly tints: Float32Array;
  private count = 0;

  /** `light` is the same shape with fewer triangles, for what is far from the `eye`: another draw call, and room for as many copies. */
  constructor(private readonly mesh: Mesh, readonly limit: number, private readonly far?: { light: Swarm; eye: Eye }) {
    this.matrices = new Float32Array(limit * 16);
    this.tints = new Float32Array(limit * 4);
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.doNotSyncBoundingInfo = true;
    mesh.thinInstanceSetBuffer('matrix', this.matrices, 16, false);
    mesh.thinInstanceSetBuffer('color', this.tints, 4, false);
    this.show();
  }

  /**
   * `width`, `height` and `length` scale the mesh along its own axes. `pitch` lifts the nose, and `roll` then turns
   * the mesh around its own upright. `alpha` is how solid a see-through shape is; for a toon shape it is how wet
   * (toon.ts). `twist` turns it around its own upright before it is stretched, so something flat can turn and stay
   * flat. Copies over the limit are left out.
   */
  add(
    x: number, y: number, z: number, width: number, height: number, length: number,
    color: Rgb, alpha = 1, yaw = 0, pitch = 0, roll = 0, twist = 0,
  ): void {
    if (this.far) {
      const { light, eye } = this.far;
      if ((x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 > FAR ** 2) return light.add(x, y, z, width, height, length, color, alpha, yaw, pitch, roll, twist);
    }
    if (this.count >= this.limit) return;
    const sy = Math.sin(yaw);
    const cy = Math.cos(yaw);
    const sp = Math.sin(pitch);
    const cp = Math.cos(pitch);
    // Where the three axes of the mesh point: to its right, up and ahead.
    let [rx, ry, rz] = [cy, 0, -sy];
    let [ax, ay, az] = [cp * sy, sp, cp * cy];
    if (roll !== 0) {
      const sr = Math.sin(roll);
      const cr = Math.cos(roll);
      [rx, ry, rz, ax, ay, az] = [cr * rx - sr * ax, cr * ry - sr * ay, cr * rz - sr * az, sr * rx + cr * ax, sr * ry + cr * ay, sr * rz + cr * az];
    }
    [rx, ry, rz, ax, ay, az] = [width * rx, width * ry, width * rz, length * ax, length * ay, length * az];
    if (twist !== 0) {
      const st = Math.sin(twist);
      const ct = Math.cos(twist);
      [rx, ry, rz, ax, ay, az] = [ct * rx - st * ax, ct * ry - st * ay, ct * rz - st * az, st * rx + ct * ax, st * ry + ct * ay, st * rz + ct * az];
    }
    const m = this.matrices;
    let i = this.count * 16;
    m[i++] = rx;
    m[i++] = ry;
    m[i++] = rz;
    m[i++] = 0;
    m[i++] = -height * sp * sy;
    m[i++] = height * cp;
    m[i++] = -height * sp * cy;
    m[i++] = 0;
    m[i++] = ax;
    m[i++] = ay;
    m[i++] = az;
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
    this.far?.light.show();
    this.mesh.isVisible = this.count > 0; // with 0 copies, Babylon would draw the mesh itself at the centre of the arena
    this.mesh.thinInstanceCount = this.count;
    if (this.count > 0) {
      this.mesh.thinInstanceBufferUpdated('matrix');
      this.mesh.thinInstanceBufferUpdated('color');
    }
    this.count = 0;
  }
}
