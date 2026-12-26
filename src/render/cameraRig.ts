import cameraJson from '../../data/camera.json';
import { castRay, terrainAt, toLocal, type Arena, type Solid } from '../game/arena';
import type { CarState } from '../game/car';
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
  rig.pitch = clamp(rig.pitch + look.pitch, cam.pitchMin, cam.pitchMax);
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
  const room = Math.max(cam.minDistance, roomBehind(arena, rig, -dx, -dy, -dz, cam.distance));
  rig.distance = room < rig.distance ? room : rig.distance + (room - rig.distance) * ease(dt, EASE_OUT_TIME);
  rig.x = rig.pivotX - dx * rig.distance;
  rig.z = rig.pivotZ - dz * rig.distance;
  rig.y = Math.max(rig.pivotY - dy * rig.distance, terrainAt(arena, rig.x, rig.z).y + cam.groundClearance);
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
  return s.kind !== 'ramp' || y < ((lz + s.length / 2) * s.height) / s.length + grow;
}

/** How far the camera can back off before the outer wall or a big obstacle. */
function roomBehind(arena: Arena, rig: CameraRig, dx: number, dy: number, dz: number, max: number): number {
  const stride = 0.25;
  for (let d = stride; d < max + stride; d += stride) {
    const at = Math.min(d, max);
    const x = rig.pivotX + dx * at;
    const y = rig.pivotY + dy * at;
    const z = rig.pivotZ + dz * at;
    const blocked =
      Math.hypot(x, z) > arena.radius - WALL_GAP ||
      arena.solids.some((s) => s.blocksCamera && insideGrown(s, x, y, z, WALL_GAP));
    if (blocked) return at - stride;
  }
  return max;
}

/** Wheels, body and roof: under a bridge the deck hides the roof while the wheels are still in sight. */
const CAR_LEVELS = [0.6, 2, 3.4];

/** Things that hide any part of the car and should fade out. Big obstacles push the camera instead. */
export function hidesCar(s: Solid, rig: CameraRig, target: { x: number; y: number; z: number }): boolean {
  if (s.blocksCamera) return false;
  const dx = target.x - rig.x;
  const dz = target.z - rig.z;
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.4);
  for (const level of CAR_LEVELS) {
    const dy = target.y + level - rig.y;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      if (insideGrown(s, rig.x + dx * t, rig.y + dy * t, rig.z + dz * t, 0.2)) return true;
    }
  }
  return false;
}

/** With nothing under the crosshair, aim at a point this far away. */
export const AIM_RANGE = 60;

/** The first thing under the crosshair beyond the player's own car. */
export function aimPoint(rig: CameraRig, self: number, cars: CarState[], arena: Arena, tuning: Tuning): { x: number; y: number; z: number } {
  const [dx, dy, dz] = viewDirection(rig);
  let best = castRay(arena, rig.pivotX, rig.pivotY, rig.pivotZ, dx, dy, dz, AIM_RANGE);
  for (const c of cars) {
    if (c.id === self || !c.alive) continue;
    const hit = rayToCar(rig, dx, dy, dz, c, tuning.cars[c.model].radius, tuning.cars[c.model].size.height);
    if (hit < best) best = hit;
  }
  return { x: rig.pivotX + dx * best, y: rig.pivotY + dy * best, z: rig.pivotZ + dz * best };
}

/** Distance along the crosshair ray to an upright cylinder around a car. */
function rayToCar(rig: CameraRig, dx: number, dy: number, dz: number, c: CarState, radius: number, height: number): number {
  const ox = rig.pivotX - c.x;
  const oz = rig.pivotZ - c.z;
  const a = dx * dx + dz * dz;
  const b = ox * dx + oz * dz;
  const disc = b * b - a * (ox * ox + oz * oz - radius * radius);
  if (a < 1e-9 || disc < 0) return Infinity;
  const root = Math.sqrt(disc);
  const near = Math.max(0, (-b - root) / a);
  const far = (-b + root) / a;
  if (far < 0) return Infinity;
  const yNear = rig.pivotY + dy * near - c.y;
  if (yNear >= 0 && yNear <= height) return near;
  // It may come in through the roof, or from below through the floor.
  if (Math.abs(dy) < 1e-9) return Infinity;
  const through = ((yNear > height ? height : 0) + c.y - rig.pivotY) / dy;
  return through >= near && through <= far ? through : Infinity;
}
