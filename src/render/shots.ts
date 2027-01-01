import { clamp } from '../game/math';
import { isSeed, type Projectile } from '../game/projectiles';
import type { Tuning } from '../game/tuning';
import type { World } from '../game/world';
import type { CarView } from './carView';
import { GEAR_SHOTS } from './gearLooks';
import type { Point } from './ground';
import { kitOf } from './kits';
import { rgb } from './palette';
import type { Shapes } from './shapes';

// Where a shot is drawn. The simulation starts it in the middle of the car, but it is seen to leave the barrel (effects.md, 3.11).

/** The difference between the barrel and the simulated line is gone after this many metres. */
const STRAIGHTEN = 14;

/** From the simulated line of a shot to the end of the barrel it left: x, y and z. */
interface Start extends Point {
  /** How far along that line the barrel ends. */
  ahead: number;
}

export class Shots {
  /** By the id of the shot. */
  private readonly starts = new Map<number, Start>();

  /** Remember which barrel a shot leaves: `tip` is its end right now. */
  fired(p: Projectile, tip: Point): void {
    // From where the simulation started it to the barrel
    const [x, y, z] = [tip.x - p.x + p.dx * p.flown, tip.y - p.y + p.dy * p.flown, tip.z - p.z + p.dz * p.flown];
    const ahead = x * p.dx + y * p.dy + z * p.dz;
    this.starts.set(p.id, { x: x - p.dx * ahead, y: y - p.dy * ahead, z: z - p.dz * ahead, ahead });
  }

  /** A shield has sent it somewhere else: from now on it comes from there. */
  deflected(id: number): void {
    this.starts.delete(id);
  }

  /** Call once per tick. */
  tick(world: World): void {
    for (const id of this.starts.keys()) if (!world.projectiles.some((p) => p.id === id)) this.starts.delete(id);
  }

  /** `lag`: the picture is this many seconds behind the last tick. `now`: its time, in seconds. */
  draw(shapes: Shapes, world: World, views: CarView[], tuning: Tuning, now: number, lag: number): void {
    for (const p of world.projectiles) {
      if (p.thing >= 0) continue;
      const start = this.starts.get(p.id);
      const back = Math.min(p.flown, p.speed * lag);
      const flown = p.flown - back;
      const far = start?.ahead ?? 1;
      if (flown <= far) continue; // still in the barrel
      const off = start ? 1 - clamp((flown - far) / STRAIGHTEN, 0, 1) : 0;
      const kit = kitOf(tuning.cars[p.model].id);
      (GEAR_SHOTS[p.thing] ?? (isSeed(p) ? kit.seed : kit.shot))?.draw(shapes, {
        x: p.x - p.dx * back + (start?.x ?? 0) * off, y: p.y - p.dy * back + (start?.y ?? 0) * off, z: p.z - p.dz * back + (start?.z ?? 0) * off,
        yaw: Math.atan2(p.dx, p.dz), pitch: Math.asin(clamp(p.dy, -1, 1)), flown: flown - far, speed: p.speed, id: p.id, now,
      }, rgb(views[p.owner].color));
    }
  }
}
