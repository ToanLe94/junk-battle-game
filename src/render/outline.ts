import type { GlbMesh } from './glb';

/** A mesh with a colour for every corner. The colour is multiplied with the picture: white leaves it as it is. */
export interface Skin {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  colors: Float32Array;
  /** First everything as it is drawn from close by, then once more with fewer triangles, for a car that is far away. */
  indices: Uint32Array;
  /** How many of them are for close by. */
  near: number;
}

/**
 * The mesh, and around it the same mesh once more: a little bigger, black and inside out, so only its far side shows,
 * as a line around every piece. Both in one, so an outlined part still costs one draw call. It is the trick of
 * `MeshKit`, for meshes that were not made there. `thickness` is in metres.
 */
export function withOutline({ positions, normals, uvs, indices, far = new Uint32Array() }: GlbMesh, thickness: number): Skin {
  const count = positions.length / 3;
  // Corners in the same place move the same way, or the outline would tear open along every hard edge.
  const shared = new Map<string, number>();
  const group = Array.from({ length: count }, (_, i) => {
    const key = `${Math.round(positions[3 * i] * 1e4)},${Math.round(positions[3 * i + 1] * 1e4)},${Math.round(positions[3 * i + 2] * 1e4)}`;
    let g = shared.get(key);
    if (g === undefined) shared.set(key, (g = shared.size));
    return g;
  });
  // Outwards is the average of the faces around a corner. A face counts for as much as the angle it has there,
  // so it does not matter how a flat side is cut into triangles.
  const out = new Float64Array(shared.size * 3);
  const edge = (from: number, to: number) => [positions[to] - positions[from], positions[to + 1] - positions[from + 1], positions[to + 2] - positions[from + 2]];
  for (let t = 0; t < indices.length; t += 3) {
    const corners = [indices[t] * 3, indices[t + 1] * 3, indices[t + 2] * 3];
    const [ux, uy, uz] = edge(corners[0], corners[1]);
    const [vx, vy, vz] = edge(corners[0], corners[2]);
    // The faces wind the way glTF has them, seen in a mirror: this cross product points out of the mesh.
    const face = [vy * uz - vz * uy, vz * ux - vx * uz, vx * uy - vy * ux];
    const area = Math.hypot(face[0], face[1], face[2]);
    if (area < 1e-14) continue;
    corners.forEach((corner, i) => {
      const p = edge(corner, corners[(i + 1) % 3]);
      const q = edge(corner, corners[(i + 2) % 3]);
      const cos = (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / (Math.hypot(p[0], p[1], p[2]) * Math.hypot(q[0], q[1], q[2]));
      const angle = Math.acos(Math.min(1, Math.max(-1, cos)));
      for (let k = 0; k < 3; k++) out[group[corner / 3] * 3 + k] += (face[k] / area) * angle;
    });
  }

  const skin: Skin = {
    positions: new Float32Array(count * 6), normals: new Float32Array(count * 6), uvs: new Float32Array(count * 4),
    colors: new Float32Array(count * 8).fill(1), indices: new Uint32Array((indices.length + far.length) * 2), near: indices.length * 2,
  };
  skin.positions.set(positions);
  skin.normals.set(normals);
  skin.uvs.set(uvs);
  skin.uvs.set(uvs, count * 2);
  for (let i = 0; i < count; i++) {
    const g = group[i] * 3;
    const length = Math.hypot(out[g], out[g + 1], out[g + 2]);
    for (let k = 0; k < 3; k++) {
      // A corner of faces that cancel each other out falls back on its own normal.
      const n = length > 1e-12 ? out[g + k] / length : normals[3 * i + k];
      skin.positions[3 * (count + i) + k] = positions[3 * i + k] + n * thickness;
      skin.normals[3 * (count + i) + k] = n;
      skin.colors[4 * (count + i) + k] = 0;
    }
  }
  for (const [list, from] of [[indices, 0], [far, skin.near]] as const) {
    skin.indices.set(list, from);
    for (let t = 0; t < list.length; t += 3) skin.indices.set([count + list[t], count + list[t + 2], count + list[t + 1]], from + list.length + t);
  }
  return skin;
}
