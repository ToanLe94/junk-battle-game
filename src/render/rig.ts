import type { GlbPart } from './glb';

// What the names of the parts of a car model mean (design/systems/car-models.md). Only maths, so it can be tested.

export type Vec3 = [x: number, y: number, z: number];

/** What a part does, going by the start of its name. */
export type Role = 'wheel' | 'turret' | 'gun' | 'muzzle' | 'lid' | 'driver' | 'body';
const ROLES: Role[] = ['wheel', 'turret', 'gun', 'muzzle', 'lid', 'driver'];
export const roleOf = (part: GlbPart): Role => ROLES.find((role) => part.name.startsWith(role)) ?? 'body';

/** Does a part turn with a turret: is it one, or does it hang on one? */
export const onTurret = (part: GlbPart | undefined, parts: GlbPart[]): boolean =>
  !!part && (roleOf(part) === 'turret' || onTurret(parts[part.parent], parts));

/** Turn a point around the vertical axis, to the right. */
const turn = ([x, y, z]: Vec3, yaw: number): Vec3 => [x * Math.cos(yaw) + z * Math.sin(yaw), y, z * Math.cos(yaw) - x * Math.sin(yaw)];
/** Lift the nose of something that points along +z. */
const lift = ([x, y, z]: Vec3, pitch: number): Vec3 => [x, y * Math.cos(pitch) + z * Math.sin(pitch), z * Math.cos(pitch) - y * Math.sin(pitch)];

/**
 * Where a part is, in metres from where the car stands with its nose along +z, when its turrets are turned `aimYaw` to
 * the right and its guns lifted by `aimPitch`. Radians. The game moves the parts the same way (carModel.ts).
 */
export function placeOf(parts: GlbPart[], index: number, aimYaw: number, aimPitch: number): Vec3 {
  let point: Vec3 = [0, 0, 0];
  // From the part down to the car: what hangs on a part is scaled, lifted and turned with it, and then sits where it sits.
  for (let part: GlbPart | undefined = parts[index]; part; part = parts[part.parent]) {
    const role = roleOf(part);
    point = [point[0] * part.scale, point[1] * part.scale, point[2] * part.scale];
    if (role === 'gun') point = lift(point, aimPitch);
    point = turn(point, part.yaw + (role === 'turret' ? aimYaw : 0));
    point = [point[0] + part.x, point[1] + part.y, point[2] + part.z];
  }
  return point;
}

/** The ends of the barrels, in the order the guns fire. */
export const muzzlesOf = (parts: GlbPart[]): number[] =>
  parts.flatMap((part, i) => (roleOf(part) === 'muzzle' ? [i] : [])).sort((a, b) => parts[a].name.localeCompare(parts[b].name));
