import type { CarState } from '../game/car';
import { strongest, type Effect, type EffectKind } from '../game/effects';
import { shieldOf } from '../game/kit';
import { REVIVE, SWAP, THUNDER, gearOf, type Power, type PowerId, type Tuning } from '../game/tuning';

const NAMES: Record<EffectKind, string> = {
  root: 'Bị trói bánh',
  freeze: 'Đóng băng',
  launch: 'Bị hất tung',
  spin: 'Bị quay vòng',
  steady: 'Miễn khống chế',
  slow: 'Bị chậm',
  speed: 'Tăng tốc',
  invulnerable: 'Bất tử',
  mirror: 'Phản đạn',
  burn: 'Bỏng',
  shield: 'Khiên',
  rush: 'Lao húc',
  fly: 'Đang bay',
  rapid: 'Hồi chiêu liên tục',
  doom: 'Sắp bị trói',
  cloak: 'Tàng hình',
  overload: 'Quá Tải',
  lock: 'Đang hoán đổi',
  guarded: 'Không bị đổi xe',
};
const nameOf = ({ kind, amount }: Effect): string => (kind === 'doom' && amount === THUNDER ? 'Sét sắp đánh' : NAMES[kind]);
const BAD: readonly EffectKind[] = ['root', 'freeze', 'launch', 'spin', 'slow', 'burn', 'doom'];

/** What a shield can still take is a number that everybody should know, where it has one. */
const leftOf = (c: CarState, kind: EffectKind, tuning: Tuning): string =>
  (kind === 'shield' && shieldOf(c, tuning)?.absorb ? ` ${Math.ceil(strongest(c, 'shield')!.amount)}` : '');

/** What is stuck to a car, each kind once, with the seconds it still lasts. */
export function effectText(c: CarState, tuning: Tuning): { name: string; good: boolean; seconds: number }[] {
  const longest = new Map<string, Effect>();
  for (const e of c.effects) if (e.time > (longest.get(nameOf(e))?.time ?? -1)) longest.set(nameOf(e), e);
  return [...longest].map(([name, { kind, time }]) => ({ name: name + leftOf(c, kind, tuning), good: !BAD.includes(kind), seconds: time / 60 }));
}

/** What a car keeps until it uses it, for everybody to read: a weapon, the charm and the swap. */
export const keeps = ({ weapon, charm, swap }: CarState, tuning: Tuning): string[] =>
  [weapon, charm ? REVIVE : -1, swap ? SWAP : -1].flatMap((kind) => gearOf(kind, tuning)?.name ?? []);

const DOES: Record<PowerId, (p: Power) => string> = {
  rapid: ({ cooldown, duration }) => `hồi chiêu ${cooldown / 60} giây, trong ${duration / 60} giây`,
  thunder: ({ damage }) => `${damage} sát thương mỗi xe`,
  shackle: ({ root }) => `trói ${root / 60} giây`,
};
/** What an item does that is not for one skill, in numbers. */
export const powerText = (p: Power): string => DOES[p.id](p);

/** What a car that does not get on can do about it. */
export function hintText(car: CarState, stuck: boolean, inLava: boolean): string {
  if (car.unstickTime > 0) return 'Đang gỡ kẹt, đứng yên nhé';
  if (!car.alive) return '';
  if (inLava && !stuck) return 'Dung nham đốt xe! Tìm bờ thoải để lên';
  if (car.unstickWait > 0) return `Gỡ kẹt lại được sau ${Math.ceil(car.unstickWait / 60)} giây`;
  return stuck ? 'Bấm R để gỡ kẹt' : '';
}
