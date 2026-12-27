/** The game's GLB file for one car: see bake-car.mjs. */
export function bakeCar(
  source: Uint8Array, rig: unknown, size: { length: number; width: number; height: number },
): Promise<{ file: Uint8Array; scale: number; size: number[] }>;
