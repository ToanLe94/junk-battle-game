import type { SlotName } from '../../game/tuning';
import type { ConeLook } from '../coneKit';
import type { Fx } from '../fx';
import type { Point, Way } from '../ground';
import type { ShotLook } from '../shotKit';
import type { Pen } from '../pen';
import type { SkillLook, Stand } from '../skillKit';
import type { MineLook, PoolLook, WhirlLook } from '../trapKit';

/** Something of a car goes off, `reach` metres in every direction. `over`: the skill it came from has ended with that. `way` points away from the car. */
export type Blast = (fx: Fx, at: Point, reach: number, over: boolean, way: Way) => void;

/** What the four skills of a car look like, without and with an item. Its giant thing is in smashes.ts. */
export interface KitLook {
  /** What its gun fires, one by one or a whole volley at once. */
  shot: ShotLook;
  /** What comes out of its gun in a cone instead, with Nộ Cấp 2. */
  cone?: ConeLook;
  /** The shot that opens its trap, and what opens under the car then. */
  seed?: ShotLook;
  pool?: PoolLook;
  /** Bồn Cầu throws its trap. */
  mine?: MineLook;
  /** What stands where its giant thing has broken, if that leaves a whirl. */
  whirl?: WhirlLook;
  defense: readonly [plain: SkillLook, strong: SkillLook];
  move: readonly [plain: SkillLook, strong: SkillLook];
  /** What there is to see of its move with an item before its driver lets go of it. `ready` goes from 0 to 1 while it comes back. */
  loaded?(pen: Pen, s: Stand, ready: number): void;
  /** What goes off, by the skill it came from. */
  blasts?: Partial<Record<SlotName, Blast>>;
  /** It has rushed into somebody, who is sent off this `way`. */
  slams?(fx: Fx, at: Point, way: Way): void;
  /** What is around it has thrown out somebody who came too close, this `way`, or has taken hold of their wheels. */
  tosses?(fx: Fx, at: Point, way: Way): void;
  holds?(fx: Fx, at: Point): void;
}
