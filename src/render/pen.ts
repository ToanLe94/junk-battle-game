import type { Arena } from '../game/arena';
import { below, lie, type Point } from './ground';
import type { Rgb } from './palette';
import type { Shapes } from './shapes';
import type { Swarm } from './swarm';

/** What every effect is drawn with: the shapes, and the ground they lie on. */
export class Pen {
  constructor(readonly arena: Arena, readonly shapes: Shapes) {}

  /** A ring that lies on the ground or stands on it, however that slopes. `r` is from its middle to its rim. */
  ring(shape: Swarm, at: Point, r: number, height: number, color: Rgb, alpha: number, turn = 0): void {
    const { y, yaw, pitch } = lie(this.arena, at, r);
    shape.add(at.x, y, at.z, r, height, r, color, alpha, yaw, pitch, turn);
  }

  /** The height of the ground below a point. */
  floor(at: Point): number {
    return below(this.arena, at).y;
  }
}
