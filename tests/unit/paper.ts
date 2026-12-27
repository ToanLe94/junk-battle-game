import { KINDS } from '../../src/game/tuning';
import type { Shapes } from '../../src/render/shapes';

/** One copy of a shape, as it was asked for. */
export interface Drawn {
  shape: string;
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
}

/** Stand-ins for the shapes that only write down what is drawn where. Whatever shape is asked for, there is one. */
export function paper() {
  const drawn: Drawn[] = [];
  const pen = (shape: string) => ({
    add: (x: number, y: number, z: number, width: number, height: number, length: number, color: readonly number[], alpha = 1, yaw = 0, pitch = 0, roll = 0) =>
      drawn.push({ shape, x, y, z, width, height, length, color, alpha, yaw, pitch, roll }),
  });
  const shapes = new Proxy<Record<string, unknown>>({
    things: new Proxy({}, { get: () => pen('thing') }),
    pickups: KINDS.map(() => pen('pickup')),
  }, { get: (own, name: string) => own[name] ?? pen(name) });
  return { drawn, shapes: shapes as unknown as Shapes };
}

/** Which way the top of a flat shape faces when it is turned like this: the same sums as in swarm.ts. */
export const topOf = ({ yaw, pitch }: { yaw: number; pitch: number }): [x: number, y: number, z: number] =>
  [-Math.sin(pitch) * Math.sin(yaw), Math.cos(pitch), -Math.sin(pitch) * Math.cos(yaw)];
