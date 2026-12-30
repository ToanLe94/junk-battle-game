import { DEG, clamp, lerp, wrapAngle } from '../game/math';
import type { GlbPart } from './glb';

// What the names of the parts of a car model mean (design/systems/car-models.md). Only maths, so it can be tested.

export type Vec3 = [x: number, y: number, z: number];

/** What a part does, going by the start of its name. */
export type Role = 'wheel' | 'turret' | 'gun' | 'muzzle' | 'vent' | 'lid' | 'driver' | 'drum' | 'blade' | 'glass' | 'body';
const ROLES: Role[] = ['wheel', 'turret', 'gun', 'muzzle', 'vent', 'lid', 'driver', 'drum', 'blade', 'glass'];
export const roleOf = (part: GlbPart): Role => ROLES.find((role) => part.name.startsWith(role)) ?? 'body';

/** Turn a point around the vertical axis, to the right. */
const turn = ([x, y, z]: Vec3, yaw: number): Vec3 => [x * Math.cos(yaw) + z * Math.sin(yaw), y, z * Math.cos(yaw) - x * Math.sin(yaw)];
/** Lift the nose of something that points along +z. */
const lift = ([x, y, z]: Vec3, pitch: number): Vec3 => [x, y * Math.cos(pitch) + z * Math.sin(pitch), z * Math.cos(pitch) - y * Math.sin(pitch)];

/**
 * How far a turret is really turned when its player aims `aimYaw` to the right, radians, and whether that is where they
 * aim. A cannon on the side of a car has the car next to it: its turret stops at the nearer end of its `reach`.
 */
export function turnOf({ extras: { reach } }: GlbPart, aimYaw: number): { yaw: number; there: boolean } {
  if (!reach) return { yaw: aimYaw, there: true };
  const middle = ((reach[0] + reach[1]) / 2) * DEG;
  const half = ((reach[1] - reach[0]) / 2) * DEG;
  const off = wrapAngle(aimYaw - middle);
  return { yaw: middle + clamp(off, -half, half), there: Math.abs(off) <= half };
}

/** The turret that a part hangs on. */
const turretOf = (part: GlbPart | undefined, parts: GlbPart[]): GlbPart | undefined =>
  !part || roleOf(part) === 'turret' ? part : turretOf(parts[part.parent], parts);

/** Does a part turn with a turret: is it one, or does it hang on one? */
export const onTurret = (part: GlbPart, parts: GlbPart[]): boolean => !!turretOf(part, parts);

/** Can a part point at what its player aims at, or is the car in the way of its turret? */
export function reaches(parts: GlbPart[], index: number, aimYaw: number): boolean {
  const turret = turretOf(parts[index], parts);
  return !turret || turnOf(turret, aimYaw).there;
}

/**
 * How far a gun is really lifted when its player aims `aimPitch` up, radians. Aiming down, it could go through the roof
 * or the head of the driver below it. Its file says how low it may point, as a line over how far it is turned: straight
 * between the points it gives, and level before the first and after the last. That is to either side of the nose, or for
 * a turret with a `reach` from where that starts to where it ends.
 */
export function liftOf(parts: GlbPart[], index: number, aimYaw: number, aimPitch: number): number {
  const { floor } = parts[index].extras;
  if (!floor) return aimPitch;
  const turret = turretOf(parts[index], parts);
  const turned = (turret?.extras.reach ? turnOf(turret, aimYaw).yaw : Math.abs(wrapAngle(aimYaw))) / DEG;
  const i = floor.findIndex(([at]) => at >= turned);
  const [to, high] = floor[i] ?? floor[floor.length - 1];
  const [from, low] = floor[i - 1] ?? [to, high];
  const least = to > from ? lerp(low, high, (turned - from) / (to - from)) : high;
  return Math.max(aimPitch, least * DEG);
}

/**
 * Where a part is, in metres from where the car stands with its nose along +z, when its turrets are turned `aimYaw` to
 * the right and its player aims `aimPitch` up. Radians. The game moves the parts the same way (carModel.ts).
 */
export function placeOf(parts: GlbPart[], index: number, aimYaw: number, aimPitch: number): Vec3 {
  let point: Vec3 = [0, 0, 0];
  // From the part down to the car: what hangs on a part is scaled, lifted and turned with it, and then sits where it sits.
  for (let i = index; i >= 0; i = parts[i].parent) {
    const part = parts[i];
    const role = roleOf(part);
    point = [point[0] * part.scale, point[1] * part.scale, point[2] * part.scale];
    if (role === 'gun') point = lift(point, liftOf(parts, i, aimYaw, aimPitch));
    point = turn(point, part.yaw + (role === 'turret' ? turnOf(part, aimYaw).yaw : 0));
    point = [point[0] + part.x, point[1] + part.y, point[2] + part.z];
  }
  return point;
}

/** A car whose trap comes out of something else than its ordinary guns marks that spot with this name. It may be on a gun of its own, or on the body. */
const TRAP = 'muzzle.trap';

/** The ends of the barrels that shots come from, in the order the guns fire. */
export const muzzlesOf = (parts: GlbPart[]): number[] =>
  parts.flatMap((part, i) => (roleOf(part) === 'muzzle' && part.name !== TRAP ? [i] : [])).sort((a, b) => parts[a].name.localeCompare(parts[b].name));

/** The end of the gun that throws the trap, or -1 for a car whose trap leaves its ordinary guns. */
export const throwerOf = (parts: GlbPart[]): number => parts.findIndex((part) => part.name === TRAP);

/** The middle of the drum in the front of a car: its whirlwind comes out of there. Null for a car without one. */
export function mouthOf(parts: GlbPart[]): Vec3 | null {
  const i = parts.findIndex((part) => roleOf(part) === 'drum');
  return i < 0 ? null : placeOf(parts, i, 0, 0);
}

/** A wheel: metres to the right of the middle of its car, metres ahead of it, and from its middle to the ground. */
export interface Foot {
  x: number;
  z: number;
  r: number;
}

/** The wheels: front left, front right, back left, back right. */
export const feetOf = (parts: GlbPart[]): Foot[] =>
  parts.filter((part) => roleOf(part) === 'wheel').map(({ x, z, extras }) => ({ x, z, r: extras.radius ?? 0.35 }))
    .sort((a, b) => Math.sign(b.z) - Math.sign(a.z) || a.x - b.x);

/** The ends of the exhausts, from the left to the right: fire or water comes out of them when the car drives itself on. */
export const ventsOf = (parts: GlbPart[]): Vec3[] =>
  parts.flatMap((part, i) => (roleOf(part) === 'vent' ? [placeOf(parts, i, 0, 0)] : [])).sort(([a], [b]) => a - b);
