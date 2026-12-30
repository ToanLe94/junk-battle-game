import cameraJson from '../../data/camera.json';
import { castRay, isSolidAt, levelAt, rayToCylinder, solidsNear, toLocal, topAt, type Arena, type Solid } from '../game/arena';
import type { CarState } from '../game/car';
import { has } from '../game/effects';
import { DEG, clamp, wrapAngle } from '../game/math';
import { flatten, type Tuning } from '../game/tuning';

// The chase camera (car-handling.md, 3.8). Only maths, no Babylon, so Vitest can check it.
// pitch is up-positive: -10° looks down at the road.

export type CameraData = typeof cameraJson;
export type CameraTuning = { [K in keyof CameraData['camera']['knobs']]: number };

/** data/camera.json as plain numbers. Angles are already in radians. */
export function buildCameraTuning(data: CameraData = cameraJson): CameraTuning {
  const c = flatten(data.camera.knobs);
  c.pitchDefault *= DEG;
  c.pitchMin *= DEG;
  c.pitchMax *= DEG;
  c.fovVertical *= DEG;
  c.fovVerticalFast *= DEG;
  return c;
}

export interface CameraRig {
  /** Direction of the view, which is also the direction of the crosshair. */
  yaw: number;
  pitch: number;
  /** Vertical field of view, radians. */
  fov: number;
  /** Camera position. */
  x: number;
  y: number;
  z: number;
  /** The point the camera turns around, above the car. The crosshair ray passes through it. */
  pivotX: number;
  pivotY: number;
  pivotZ: number;
  /** How far the camera sits from the pivot. Shorter than the tuning value next to walls. */
  distance: number;
  /** Seconds since the player last moved the view. */
  idle: number;
}

/** The car being followed, already interpolated between two ticks. */
export interface RigTarget {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  topSpeed: number;
}

/** Room between the camera and a wall it is pushed away from. */
const WALL_GAP = 0.5;
/** The camera eases back out after a wall pushed it in. */
const EASE_OUT_TIME = 0.3;
/** Drifting back behind the car starts gently. */
const RECENTER_EASE_IN = 0.3;
/** When the car has fallen this far below an arena, or below the lava in it, the camera swings up above it, to look down after it. */
const PLUNGE = { below: -1, pitch: -75 * DEG, time: 0.25 };

export function createRig(target: RigTarget, cam: CameraTuning): CameraRig {
  return {
    yaw: target.yaw, pitch: cam.pitchDefault, fov: cam.fovVertical,
    x: target.x, y: target.y, z: target.z,
    pivotX: target.x, pivotY: target.y + cam.pivotHeight, pivotZ: target.z,
    distance: cam.distance, idle: 0,
  };
}

/** Share of the remaining distance to cover in `dt` seconds, for a given time constant. */
const ease = (dt: number, time: number): number => (time <= 0 ? 1 : 1 - Math.exp(-dt / time));

export const viewDirection = (rig: { yaw: number; pitch: number }): [x: number, y: number, z: number] => {
  const flat = Math.cos(rig.pitch);
  return [Math.sin(rig.yaw) * flat, Math.sin(rig.pitch), Math.cos(rig.yaw) * flat];
};

export function updateRig(
  rig: CameraRig, target: RigTarget, look: { yaw: number; pitch: number },
  arena: Arena, cam: CameraTuning, dt: number, reducedMotion: boolean,
): void {
  rig.yaw += look.yaw;
  if (arena.abyss && target.y < (arena.lava?.level ?? 0) + PLUNGE.below && !reducedMotion) rig.pitch += (PLUNGE.pitch - rig.pitch) * ease(dt, PLUNGE.time);
  else if (rig.pitch < cam.pitchMin) rig.pitch = Math.min(cam.pitchMin, rig.pitch + (cam.pitchDefault - rig.pitch) * ease(dt, PLUNGE.time)); // saved: back again
  else rig.pitch = clamp(rig.pitch + look.pitch, cam.pitchMin, cam.pitchMax);
  rig.idle = look.yaw !== 0 || look.pitch !== 0 ? 0 : rig.idle + dt;

  // Hands off the mouse for a while: drift back behind the car.
  const speed = Math.hypot(target.vx, target.vz);
  if (rig.idle > cam.recenterDelay && speed > cam.recenterMinSpeed) {
    const reversing = target.vx * Math.sin(target.yaw) + target.vz * Math.cos(target.yaw) < 0;
    const behind = reversing ? target.yaw : Math.atan2(target.vx, target.vz);
    const strength = Math.min(1, (rig.idle - cam.recenterDelay) / RECENTER_EASE_IN);
    rig.yaw += wrapAngle(behind - rig.yaw) * ease(dt, cam.recenterTime) * strength;
  }

  const fast = clamp((speed / target.topSpeed - cam.fovFrom) / (cam.fovTo - cam.fovFrom || 1), 0, 1);
  const fov = reducedMotion ? cam.fovVertical : cam.fovVertical + (cam.fovVerticalFast - cam.fovVertical) * fast;
  rig.fov += (fov - rig.fov) * (reducedMotion ? 1 : ease(dt, cam.fovSmoothTime));

  // Stuck to the car sideways, smooth up and down so kerbs do not shake the crosshair.
  rig.pivotX = target.x;
  rig.pivotZ = target.z;
  rig.pivotY += (target.y + cam.pivotHeight - rig.pivotY) * ease(dt, cam.verticalSmoothTime);

  const [dx, dy, dz] = viewDirection(rig);
  const room = roomBehind(arena, rig, -dx, -dy, -dz, cam.distance);
  rig.distance = room < rig.distance ? room : rig.distance + (room - rig.distance) * ease(dt, EASE_OUT_TIME);
  rig.x = rig.pivotX - dx * rig.distance;
  rig.z = rig.pivotZ - dz * rig.distance;
  rig.y = Math.max(rig.pivotY - dy * rig.distance, levelAt(arena, rig.x, rig.z) + cam.groundClearance);
}

/** Forget all smoothing, for example after the car was moved. Keeps the direction the player looks in. */
export function snapRig(rig: CameraRig, target: RigTarget, cam: CameraTuning): void {
  rig.pivotY = target.y + cam.pivotHeight;
  rig.distance = cam.distance;
}

/** Inside a solid that is `grow` metres bigger on every side? */
function insideGrown(s: Solid, x: number, y: number, z: number, grow: number): boolean {
  if (y < s.base - grow || y > s.height + grow) return false;
  if (s.kind === 'pillar') return Math.hypot(x - s.x, z - s.z) < s.radius + grow;
  const [lx, lz] = toLocal(s, x, z);
  if (Math.abs(lx) > s.width / 2 + grow || Math.abs(lz) > s.length / 2 + grow) return false;
  return s.kind !== 'ramp' || y < topAt(s, lz) + grow;
}

/**
 * How far the camera can back off before the outer wall or a big obstacle. With its back to one, the car is out of sight
 * below. But inside of something there would be nothing to see at all.
 */
function roomBehind(arena: Arena, rig: CameraRig, dx: number, dy: number, dz: number, max: number): number {
  const { pivotX, pivotY, pivotZ } = rig;
  const free = (d: number): boolean => {
    const x = pivotX + dx * d;
    const y = pivotY + dy * d;
    const z = pivotZ + dz * d;
    // Something that leans over the car can be this close to the pivot already. Then the camera may be as close.
    const gap = (s: Solid) => (insideGrown(s, pivotX, pivotY, pivotZ, WALL_GAP) ? 0 : WALL_GAP);
    return Math.hypot(x, z) <= arena.radius - WALL_GAP && !solidsNear(arena, x, z).some((s) => s.blocksCamera && insideGrown(s, x, y, z, gap(s)));
  };
  let room = 0;
  while (room < max && free(Math.min(room + 0.25, max))) room = Math.min(room + 0.25, max);
  for (let more = 0.125; more > 0.01 && room < max; more /= 2) if (free(room + more)) room += more;
  return room;
}

/** Wheels, body and roof: under a bridge the deck hides the roof while the wheels are still in sight. */
const CAR_LEVELS = [0.6, 2, 3.4];

/** Everything that hides any part of the car and should fade out. One sees through a lattice, unless the camera is right in it. Floors and cliffs stay. */
export function hidesCar(arena: Arena, rig: CameraRig, target: { x: number; y: number; z: number }): Set<Solid> {
  const found = new Set<Solid>();
  const dx = target.x - rig.x;
  const dz = target.z - rig.z;
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.4);
  for (const level of CAR_LEVELS) {
    const dy = target.y + level - rig.y;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const x = rig.x + dx * t;
      const y = rig.y + dy * t;
      const z = rig.z + dz * t;
      for (const s of solidsNear(arena, x, z)) {
        if (s.kind !== 'floor' && s.kind !== 'cliff' && !(s.open && i > 0) && !found.has(s) && insideGrown(s, x, y, z, 0.2)) found.add(s);
      }
    }
  }
  return found;
}

/** With nothing under the crosshair, aim at a point this far away. */
export const AIM_RANGE = 60;

export interface AimPoint {
  x: number;
  y: number;
  z: number;
  /** The car it lies on, or -1. */
  car: number;
}

/** The first thing under the crosshair beyond the player's own car. A car that hides is not there to be aimed at. */
export function aimPoint(rig: CameraRig, self: number, cars: CarState[], arena: Arena, tuning: Tuning): AimPoint {
  const [dx, dy, dz] = viewDirection(rig);
  // The point above the car may be inside something that the car drives under, like a pipe: look on from behind it.
  let from = 0;
  while (from < 5 && isSolidAt(arena, rig.pivotX + dx * from, rig.pivotY + dy * from, rig.pivotZ + dz * from)) from += 0.25;
  let best = Math.min(
    AIM_RANGE,
    from + castRay(arena, rig.pivotX + dx * from, rig.pivotY + dy * from, rig.pivotZ + dz * from, dx, dy, dz, AIM_RANGE - from),
  );
  let car = -1;
  for (const c of cars) {
    if (c.id === self || !c.alive || has(c, 'cloak')) continue;
    const { radius, size } = tuning.cars[c.model];
    const d = rayToCylinder(rig.pivotX, rig.pivotY, rig.pivotZ, dx, dy, dz, c.x, c.y, c.z, radius, size.height);
    if (d >= best) continue;
    best = d;
    car = c.id;
  }
  return { x: rig.pivotX + dx * best, y: rig.pivotY + dy * best, z: rig.pivotZ + dz * best, car };
}
