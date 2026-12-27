import type { Point } from './damage';
import type { CarSpec } from './tuning';

// Where the guns of a car are and which way they point. Shots and mines both leave from here.

/** On the axis of the car, high enough to clear its own roof. */
export const muzzleHeight = (spec: CarSpec): number => spec.size.height - 0.25;

/** The way it aims, as a unit vector. */
export const aimOf = (yaw: number, pitch: number): Point =>
  ({ x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) });
