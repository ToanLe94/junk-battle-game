import type { SlotName } from '../../game/tuning';
import type { ConeLook } from '../coneKit';
import type { Fx } from '../fx';
import type { Point, Way } from '../ground';
import type { ShotLook } from '../shotKit';
import type { SkillLook } from '../skillKit';
import type { MineLook, PoolLook } from '../trapKit';

/** Something of a car goes off, `reach` metres in every direction. */
export type Blast = (fx: Fx, at: Point, reach: number) => void;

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
  defense: readonly [plain: SkillLook, strong: SkillLook];
  move: readonly [plain: SkillLook, strong: SkillLook];
  /** What goes off, by the skill it came from. */
  blasts?: Partial<Record<SlotName, Blast>>;
  /** It has rushed into somebody, who is sent off this `way`. */
  slams?(fx: Fx, at: Point, way: Way): void;
}
