import type { CarState } from '../game/car';
import { strongest, type EffectKind } from '../game/effects';
import { shieldOf } from '../game/kit';
import type { Tuning } from '../game/tuning';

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
};
const BAD: readonly EffectKind[] = ['root', 'freeze', 'launch', 'spin', 'slow', 'burn'];

/** What a shield can still take is a number that everybody should know, where it has one. */
const leftOf = (c: CarState, kind: EffectKind, tuning: Tuning): string =>
  (kind === 'shield' && shieldOf(c, tuning)?.absorb ? ` ${Math.ceil(strongest(c, 'shield')!.amount)}` : '');

/** What is stuck to a car, each kind once, with the seconds it still lasts. */
export function effectText(c: CarState, tuning: Tuning): { name: string; good: boolean; seconds: number }[] {
  const longest = new Map<EffectKind, number>();
  for (const { kind, time } of c.effects) longest.set(kind, Math.max(longest.get(kind) ?? 0, time));
  return [...longest].map(([kind, time]) => ({ name: NAMES[kind] + leftOf(c, kind, tuning), good: !BAD.includes(kind), seconds: time / 60 }));
}
