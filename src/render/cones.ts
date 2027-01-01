import { aimOf, muzzleHeight } from '../game/aim';
import { castRay, type Arena } from '../game/arena';
import type { CarState } from '../game/car';
import { pressureOf, runningIn } from '../game/kit';
import { ATTACK, FLAME, type ConeSkill, type Tuning } from '../game/tuning';
import type { World } from '../game/world';
import type { CarView } from './carView';
import { CONE_TAIL, type ConeLook, type ConePose } from './coneKit';
import type { Fx } from './fx';
import { TORCH } from './gearLooks';
import type { Point } from './ground';
import { kitOf } from './kits';
import type { Pen } from './pen';
import type { Stand } from './skillKit';

// Where the cones are that come out of the front of a car, and since when (effects.md, 3.11). The rules let one begin in the
// middle of the car. It is seen to come out of the gun, and ends where the rules say.

/** What is known of the cone of one car. */
interface Blow {
  skill: ConeSkill;
  look: ConeLook;
  /** On the clock of the view: when it came out, and when it was over. Infinity as long as it goes on. */
  began: number;
  over: number;
}

/** No cone is drawn shorter than this, metres: with its nose to a wall a car still shows that it fires. */
const SHORTEST = 0.8;
/** What runs into the ground runs on over it, this high. */
const OVER_GROUND = 0.5;

export const middleOf = (list: readonly Point[]): Point => {
  const mean = (axis: 'x' | 'y' | 'z') => list.reduce((sum, p) => sum + p[axis], 0) / list.length;
  return { x: mean('x'), y: mean('y'), z: mean('z') };
};

export class Cones {
  private readonly blows: (Blow | undefined)[] = [];

  constructor(private readonly pen: Pen, private readonly fx: Fx, private readonly arena: Arena) {}

  /** Call once per tick. It goes by the state and not by events: whoever hears of a cone late sees it begin late. */
  tick(world: World, standOf: (i: number) => Stand, tuning: Tuning, time: number): void {
    for (const c of world.cars) {
      const skill = c.alive ? runningIn(c, ATTACK, tuning) : null;
      const look = c.slots[ATTACK].strong === FLAME ? TORCH : kitOf(tuning.cars[c.model].id).cone;
      const on = skill?.template === 'cone' && look && pressureOf(c, ATTACK, tuning) === null ? { skill, look } : null;
      const blow = this.blows[c.id];
      const s = standOf(c.id);
      if (on) {
        if (blow?.over !== Infinity) {
          this.blows[c.id] = { ...on, began: time, over: Infinity };
          on.look.begins(this.fx, this.place(this.blows[c.id]!, s, c, time), s);
        }
        on.look.runs(this.fx, this.place(this.blows[c.id]!, s, c, time), s, world.tick + c.id);
      } else if (blow?.over === Infinity) blow.over = time;
      else if (blow && time - blow.over > CONE_TAIL) this.blows[c.id] = undefined;
    }
  }

  /** `aim` is where the player of this car aims right now, if that is known any better than the state says. */
  draw(s: Stand, aim?: { yaw: number; pitch: number }): void {
    const blow = this.blows[s.c.id];
    if (blow) blow.look.draw(this.pen, this.place(blow, s, aim ? { ...s.c, aimYaw: aim.yaw, aimPitch: aim.pitch } : s.c, s.now), s);
  }

  private place({ skill: { range, angle }, look, began, over }: Blow, s: Stand, c: CarState, now: number): ConePose {
    const { pose, spec, view } = s;
    const { x: dx, y: dy, z: dz } = aimOf(c.aimYaw, c.aimPitch);
    const from = look.from?.({ ...s, c }, pose) ?? tipOf(view, c, pose);
    const start = { x: pose.x, y: pose.y + muzzleHeight(spec), z: pose.z };
    const spot = (far: number): Point => ({ x: start.x + dx * far, y: start.y + dy * far, z: start.z + dz * far });
    // Something solid stops it. The ground does not: there it runs on, as the rules have it.
    const wall = castRay(this.arena, start.x, start.y, start.z, dx, dy, dz, range);
    const far = wall < range && this.fx.surface(spot(wall), { x: dx, y: dy, z: dz }).y < 0.7 ? wall : range;
    const end = spot(far);
    end.y = Math.max(end.y, this.fx.floor({ ...end, y: Math.max(end.y, pose.y) + 1 }) + OVER_GROUND);
    const [x, y, z] = [end.x - from.x, end.y - from.y, end.z - from.z];
    const long = Math.hypot(x, y, z);
    const forwards = x * dx + y * dy + z * dz > SHORTEST;
    return {
      ...from, way: forwards ? { x: x / long, y: y / long, z: z / long } : { x: dx, y: dy, z: dz }, long: forwards ? long : SHORTEST,
      wide: far * Math.tan(angle), since: Math.min(now, over) - began, gone: Math.max(0, now - over),
    };
  }
}

/** The end of its guns, or the middle between them. */
export const tipOf = (view: CarView, c: CarState, pose = c as Stand['pose']): Point => middleOf(view.muzzles(c, pose));
