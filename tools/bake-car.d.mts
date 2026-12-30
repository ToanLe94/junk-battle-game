/** The game's GLB file for one car: see bake-car.mjs. */
export function bakeCar(
  source: Uint8Array, rig: unknown, size: { length: number; width: number; height: number }, guest?: Uint8Array,
): Promise<{ file: Uint8Array; scale: number; size: number[] }>;

/** Puts the corners of a piece that are closer than `reach` to a side of a box onto that side: see bake-car.mjs. */
export function settleOn(shape: { positions: number[]; indices: number[] }, piece: { triangles: number[]; by: number[] }, box: number[][], reach: number): void;

/** The sides of an outline, for `split`: see bake-car.mjs. `outline` is { x: [[y, z], ...] }, or the same seen along y or z. */
export function edgesOf(outline: Record<string, number[][]>, why?: string): { a: number; b: number; u: number; v: number; nu: number; nv: number }[];

/**
 * Cuts some triangles of a shape along the sides of a box, and along those of an outline if there is one: see bake-car.mjs.
 * New corners are added to the lists of the shape.
 */
export function split(
  shape: { positions: number[]; normals: number[]; uvs: number[]; indices: number[] },
  piece: { triangles: number[]; by: number[] }, box: number[][], edges?: ReturnType<typeof edgesOf>,
): { inside: number[]; outside: number[] };
