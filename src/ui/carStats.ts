import { ATTACK, type CarSpec, type Skill } from '../game/tuning';

// What the lobby says about a car in numbers. All of it is worked out from data/, so it is always what the match goes by.

export interface Stat {
  label: string;
  text: string;
  /** How long its bar is, 0..1. The best of all cars has a full one. */
  share: number;
}

/** The bar of the car that has the least. An empty one would look like nothing at all. */
const LEAST = 0.25;

/** A number as people write it: no zeros at the end. */
const short = (v: number, digits = 1): string => String(Number(v.toFixed(digits)));
const seconds = (ticks: number): string => `${short(ticks / 60, 2)} giây`;

/** Damage a second of a gun that always hits. */
export function firepower({ kit }: CarSpec): number {
  const gun = kit?.[ATTACK];
  return gun?.template === 'gun' ? (gun.damage * gun.shots * (gun.volleys ?? 1)) / (gun.cooldown / 60) : 0;
}
export function reach({ kit }: CarSpec): number {
  const gun = kit?.[ATTACK];
  return gun?.template === 'gun' ? gun.range : 0;
}

const STATS: { label: string; of(car: CarSpec): number; text(v: number): string }[] = [
  { label: 'Máu', of: (c) => c.hp, text: (v) => short(v) },
  { label: 'Hỏa lực', of: firepower, text: (v) => `${short(v)}/giây` },
  { label: 'Tầm bắn', of: reach, text: (v) => `${short(v)} m` },
  { label: 'Tốc độ', of: (c) => c.topSpeed, text: (v) => `${short(v)} m/s` },
  { label: 'Tăng tốc', of: (c) => c.accel, text: (v) => `${short(v)} m/s²` },
  { label: 'Sức húc', of: (c) => c.mass, text: (v) => `×${short(v)}` },
];

export function statsOf(car: CarSpec, all: CarSpec[]): Stat[] {
  return STATS.map(({ label, of, text }) => {
    const values = all.map(of);
    const [low, high] = [Math.min(...values), Math.max(...values)];
    return { label, text: text(of(car)), share: high === low ? 1 : LEAST + ((1 - LEAST) * (of(car) - low)) / (high - low) };
  });
}

/** The numbers of a skill that help to choose, the most telling ones first. */
export function skillFacts(skill: Skill): string[] {
  const facts: string[] = [];
  if ('damage' in skill && skill.damage > 0) {
    const times = skill.template === 'gun' ? skill.shots * (skill.volleys ?? 1) : 1;
    facts.push(`${times > 1 ? `${times} × ` : ''}${short(skill.damage)} sát thương${skill.template === 'cone' ? '/giây' : ''}`);
  }
  if ('range' in skill) facts.push(`tầm ${short(skill.range)} m`);
  if (skill.template === 'pool') facts.push(`rộng ${short(2 * skill.radius)} m`);
  if ('root' in skill && skill.root) facts.push(`trói ${seconds(skill.root)}`);
  if ('absorb' in skill && skill.absorb) facts.push(`đỡ ${short(skill.absorb)} sát thương`);
  if ('cut' in skill && skill.cut) facts.push(`bớt ${Math.round(skill.cut * 100)}% sát thương`);
  if ('duration' in skill) facts.push(`kéo dài ${seconds(skill.duration)}`);
  if (skill.cooldown > 0) facts.push(`hồi ${seconds(skill.cooldown)}`);
  return facts;
}
