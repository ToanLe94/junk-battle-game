import type { CarState } from '../game/car';
import type { EffectKind } from '../game/effects';

const NAMES: Record<EffectKind, string> = {
  root: 'Dính tại chỗ',
  freeze: 'Đóng băng',
  invert: 'Đảo lái',
  silence: 'Câm lặng',
  launch: 'Bị hất tung',
  steady: 'Miễn khống chế',
  slow: 'Bị chậm',
  speed: 'Tăng tốc',
  invulnerable: 'Bất tử',
  mirror: 'Phản đạn',
  stealth: 'Tàng hình',
};
const GOOD: readonly EffectKind[] = ['steady', 'speed', 'invulnerable', 'mirror', 'stealth'];

/** What is stuck to a car, each kind once, with the seconds it still lasts. */
export function effectText(c: CarState): { name: string; good: boolean; seconds: number }[] {
  const longest = new Map<EffectKind, number>();
  for (const e of c.effects) longest.set(e.kind, Math.max(longest.get(e.kind) ?? 0, e.time));
  return [...longest].map(([kind, time]) => ({ name: NAMES[kind], good: GOOD.includes(kind), seconds: time / 60 }));
}
