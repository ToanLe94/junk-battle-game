import { DEG } from '../../src/game/math';
import type { Glb, GlbMesh, GlbPart } from '../../src/render/glb';
import { onTurret, placeOf, roleOf } from '../../src/render/rig';

// How much air there is between a gun and its own car, wherever the gun points.

/** Points all over a mesh, no further apart than `step` metres: x, y, z, x, y, z ... */
export function spots({ positions: p, indices }: GlbMesh, step: number): Float32Array {
  const found: number[] = [];
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [3 * indices[t], 3 * indices[t + 1], 3 * indices[t + 2]];
    const side = (i: number, j: number) => Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1], p[i + 2] - p[j + 2]);
    const n = Math.max(1, Math.ceil(Math.max(side(a, b), side(b, c), side(c, a)) / step));
    for (let i = 0; i <= n; i++) {
      for (let j = 0; i + j <= n; j++) for (let k = 0; k < 3; k++) found.push((p[a + k] * (n - i - j) + p[b + k] * i + p[c + k] * j) / n);
    }
  }
  return Float32Array.from(found);
}

/** Where a gun comes closest to its car: how close, in metres, the way it is aimed there (degrees), and the place on the car. */
export interface Narrowest {
  gap: number;
  yaw: number;
  pitch: number;
  at: number[];
}

/**
 * Finds the narrowest place between a gun and the parts of its car that do not turn, for any way of aiming, in degrees.
 * It looks no further than `within` metres, and at points `step` metres apart: two surfaces that cut through each other
 * can still be up to that far apart here. The wheels are left out, they are never near.
 */
export function airAround({ parts, meshes }: Glb, name: string, within = 0.04, step = 0.02): (yaw: number, pitch: number) => Narrowest {
  const gun = parts.findIndex((p) => p.name === name);
  const steel = spots(meshes[parts[gun].mesh], step);
  const [hubX, hubY, hubZ] = placeOf(parts, gun, 0, 0);
  let reach = 0;
  for (let i = 0; i < steel.length; i += 3) reach = Math.max(reach, Math.hypot(steel[i], steel[i + 1], steel[i + 2]) + within);

  // The spots of the car that the gun could get near, sorted into cells as big as the distance it looks.
  const near: number[] = [];
  parts.forEach((part, index) => {
    if (part.mesh < 0 || onTurret(part, parts) || roleOf(part) === 'wheel') return;
    const [x, y, z] = placeOf(parts, index, 0, 0);
    const list = spots(meshes[part.mesh], step);
    for (let i = 0; i < list.length; i += 3) {
      const [px, py, pz] = [x + list[i], y + list[i + 1], z + list[i + 2]];
      if (Math.hypot(px - hubX, py - hubY, pz - hubZ) < reach) near.push(px, py, pz);
    }
  });
  const from = [hubX, hubY, hubZ].map((v) => v - reach - 2 * within);
  const size = from.map(() => Math.ceil((2 * reach) / within) + 4);
  const cell = (x: number, y: number, z: number) =>
    (Math.floor((x - from[0]) / within) * size[1] + Math.floor((y - from[1]) / within)) * size[2] + Math.floor((z - from[2]) / within);
  const starts = new Int32Array(size[0] * size[1] * size[2] + 1);
  for (let i = 0; i < near.length; i += 3) starts[cell(near[i], near[i + 1], near[i + 2]) + 1]++;
  for (let i = 1; i < starts.length; i++) starts[i] += starts[i - 1];
  const next = starts.slice();
  const sorted = new Float32Array(near.length);
  for (let i = 0; i < near.length; i += 3) sorted.set([near[i], near[i + 1], near[i + 2]], 3 * next[cell(near[i], near[i + 1], near[i + 2])]++);
  const around = [-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => [-1, 0, 1].map((c) => (a * size[1] + b) * size[2] + c)));
  /** Is anything in a cell or next to it? */
  const busy = new Uint8Array(starts.length);
  for (let i = 0; i + 1 < starts.length; i++) if (starts[i + 1] > starts[i]) for (const by of around) busy[i + by] = 1;

  const spot: GlbPart = { name: 'spot', parent: gun, x: 0, y: 0, z: 0, yaw: 0, scale: 1, mesh: -1, extras: {} };
  return (yaw, pitch) => {
    const best: Narrowest = { gap: within, yaw, pitch, at: [] };
    // Where the gun is, and where its own three directions point.
    const [o, u, v, w] = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([x, y, z]) => placeOf([...parts, { ...spot, x, y, z }], parts.length, yaw * DEG, pitch * DEG));
    for (let i = 0; i < steel.length; i += 3) {
      const [a, b, c] = [steel[i], steel[i + 1], steel[i + 2]];
      const x = o[0] + a * (u[0] - o[0]) + b * (v[0] - o[0]) + c * (w[0] - o[0]);
      const y = o[1] + a * (u[1] - o[1]) + b * (v[1] - o[1]) + c * (w[1] - o[1]);
      const z = o[2] + a * (u[2] - o[2]) + b * (v[2] - o[2]) + c * (w[2] - o[2]);
      const here = cell(x, y, z);
      if (!busy[here]) continue;
      for (const by of around) {
        for (let k = starts[here + by]; k < starts[here + by + 1]; k++) {
          const gap = Math.hypot(sorted[3 * k] - x, sorted[3 * k + 1] - y, sorted[3 * k + 2] - z);
          if (gap < best.gap) Object.assign(best, { gap, at: [sorted[3 * k], sorted[3 * k + 1], sorted[3 * k + 2]] });
        }
      }
    }
    return best;
  };
}

/** The narrowest of all of these ways of aiming. */
export function clearance(glb: Glb, name: string, yaws: number[], pitches: number[], within = 0.04, step = 0.02): Narrowest {
  const air = airAround(glb, name, within, step);
  return yaws.flatMap((yaw) => pitches.map((pitch) => air(yaw, pitch))).reduce((a, b) => (b.gap < a.gap ? b : a));
}
