/** The game's GLB file for one car: see bake-car.mjs. */
export function bakeCar(
  source: Uint8Array, rig: unknown, size: { length: number; width: number; height: number },
): Promise<{ file: Uint8Array; scale: number; size: number[] }>;

/** Cuts some triangles of a shape along the sides of a box: see bake-car.mjs. New corners are added to the lists of the shape. */
export function split(
  shape: { positions: number[]; normals: number[]; uvs: number[]; indices: number[] },
  piece: { triangles: number[]; by: number[] }, box: number[][],
): { inside: number[]; outside: number[] };
