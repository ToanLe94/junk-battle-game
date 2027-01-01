import { GEAR, HAZARDS, KINDS, POWERS } from '../../src/game/tuning';
import type { Puddle } from '../../src/render/puddles';
import type { Shapes } from '../../src/render/shapes';

/** What a test may ask for. A particle is drawn with one of these too, often under another name: chips are cubes. */
export type ShapeName = Exclude<keyof Shapes, 'things' | 'pickups' | 'puddles'> | 'thing' | 'pickup';

/** One copy of a shape, as it was asked for. */
export interface Drawn {
  shape: ShapeName;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  length: number;
  color: readonly number[];
  alpha: number;
  yaw: number;
  pitch: number;
  roll: number;
  /** Of what falls from the sky: which one it is, see `Item`. */
  kind?: number;
}

/** Stand-ins for the shapes that only write down what is drawn where. Whatever shape is asked for, there is one. */
export function paper() {
  const drawn: Drawn[] = [];
  /** What lies on the ground: soap, oil and burned strips. */
  const pools: Puddle[] = [];
  const pen = (shape: ShapeName, kind?: number) => ({
    add: (x: number, y: number, z: number, width: number, height: number, length: number, color: readonly number[], alpha = 1, yaw = 0, pitch = 0, roll = 0) =>
      drawn.push({ shape, x, y, z, width, height, length, color, alpha, yaw, pitch, roll, ...(kind === undefined ? {} : { kind }) }),
  });
  const shapes = new Proxy<Record<string, unknown>>({
    things: new Proxy({}, { get: () => pen('thing') }),
    pickups: [...KINDS, ...HAZARDS, ...POWERS, ...GEAR, 'strike'].map((_, kind) => pen('pickup', kind)),
    puddles: { add: (p: Puddle) => pools.push(p) },
  }, { get: (own, name: string) => own[name] ?? pen(name as ShapeName) });
  return { drawn, pools, shapes: shapes as unknown as Shapes };
}

/** Which way the top of a flat shape faces when it is turned like this: the same sums as in swarm.ts. */
export const topOf = ({ yaw, pitch }: { yaw: number; pitch: number }): [x: number, y: number, z: number] =>
  [-Math.sin(pitch) * Math.sin(yaw), Math.cos(pitch), -Math.sin(pitch) * Math.cos(yaw)];
