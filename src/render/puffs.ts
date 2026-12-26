import '@babylonjs/core/Meshes/thinInstanceMesh';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { Materials } from './materials';

const LIMIT = 420;

export interface PuffOptions {
  x: number;
  y: number;
  z: number;
  /** Speed in m/s; it dies down quickly. */
  vx?: number;
  vy?: number;
  vz?: number;
  /** Diameter at its biggest, metres. */
  size: number;
  /** Seconds. */
  life: number;
  color: string;
}

/**
 * Cartoon smoke: solid little balls that grow, then shrink away. Being solid they need no sorting,
 * and all of them together cost one draw call.
 */
export class Puffs {
  private readonly mesh: Mesh;
  private readonly matrices = new Float32Array(LIMIT * 16);
  private readonly tints = new Float32Array(LIMIT * 4).fill(1);
  // x, y, z, vx, vy, vz, size, life, age, r, g, b
  private readonly data = new Float32Array(LIMIT * 12);
  private count = 0;
  private readonly colors = new Map<string, Color3>();

  constructor(scene: Scene, materials: Materials) {
    this.mesh = CreateIcoSphere('puffs', { radius: 0.5, subdivisions: 2, flat: false }, scene);
    this.mesh.material = materials.puff;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.doNotSyncBoundingInfo = true;
    this.mesh.thinInstanceSetBuffer('matrix', this.matrices, 16, false);
    this.mesh.thinInstanceSetBuffer('color', this.tints, 4, false);
    this.mesh.thinInstanceCount = 0;
  }

  add({ x, y, z, vx = 0, vy = 0.6, vz = 0, size, life, color }: PuffOptions): void {
    if (this.count >= LIMIT) return;
    let c = this.colors.get(color);
    if (!c) this.colors.set(color, (c = Color3.FromHexString(color)));
    this.data.set([x, y, z, vx, vy, vz, size, life, 0, c.r, c.g, c.b], this.count++ * 12);
  }

  update(dt: number): void {
    const d = this.data;
    const drag = Math.exp(-3 * dt);
    for (let i = 0; i < this.count; ) {
      const o = i * 12;
      d[o + 8] += dt;
      if (d[o + 8] >= d[o + 7]) {
        d.copyWithin(o, --this.count * 12, this.count * 12 + 12); // the last one takes its place
        continue;
      }
      for (let k = 0; k < 3; k++) {
        d[o + k] += d[o + 3 + k] * dt;
        d[o + 3 + k] *= drag;
      }
      const t = d[o + 8] / d[o + 7];
      const size = d[o + 6] * (t < 0.25 ? 0.4 + 2.4 * t : 1 - ((t - 0.25) / 0.75) ** 2);
      const m = i * 16;
      this.matrices.fill(0, m, m + 16);
      this.matrices[m] = this.matrices[m + 5] = this.matrices[m + 10] = size;
      this.matrices[m + 12] = d[o];
      this.matrices[m + 13] = d[o + 1];
      this.matrices[m + 14] = d[o + 2];
      this.matrices[m + 15] = 1;
      this.tints[i * 4] = d[o + 9];
      this.tints[i * 4 + 1] = d[o + 10];
      this.tints[i * 4 + 2] = d[o + 11];
      i++;
    }
    this.mesh.thinInstanceCount = this.count;
    if (this.count === 0) return;
    this.mesh.thinInstanceBufferUpdated('matrix');
    this.mesh.thinInstanceBufferUpdated('color');
  }

  get active(): number {
    return this.count;
  }
}
