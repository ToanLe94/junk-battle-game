import type { Arena } from './arena';
import type { CarState } from './car';
import { hurt } from './damage';
import { control, slow } from './effects';
import type { SimEvent } from './events';
import { DT } from './math';
import { impulse, launch } from './moves';
import type { Projectile } from './projectiles';
import { ATTACK, type HurlSkill, type Tuning } from './tuning';
import type { World } from './world';

/** A giant thing breaks: on a car, on something solid, or in the air at the end of its flight. Each kind does something else (items.md, 3.4). */
export function smash(world: World, p: Projectile, hit: CarState | null, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const { impact } = tuning.cars[p.thing].boosted[ATTACK] as HurlSkill;
  const { x, y, z } = p;
  events.push({ type: 'smash', thing: p.thing, by: p.owner, car: hit?.id ?? -1, x, y, z });
  const flat = Math.hypot(p.dx, p.dz) || 1;

  for (const c of world.cars) {
    if (!c.alive || c.id === p.owner) continue;
    const { radius, mass, size } = tuning.cars[c.model];
    const dx = c.x - x;
    const dz = c.z - z;
    const far = Math.hypot(dx, dz);
    if (c !== hit) {
      const above = Math.max(c.y - y, y - c.y - size.height);
      if (impact.area === 0 || far - radius > impact.area || above > impact.area) continue;
    }

    // Before the damage: a closed lid stops both.
    if (impact.freeze) control(c, 'freeze', impact.freeze);
    if (impact.invert) control(c, 'invert', impact.invert);
    if (impact.silence) control(c, 'silence', impact.silence);
    if (impact.launch) launch(c, impact.launch * DT, arena, tuning);
    if (impact.slow) slow(c, impact.slow, impact.slowTime);
    const lost = hurt(c, c === hit ? p.damage : impact.splash, p.owner, 'thing', { x: c.x, y: c.y + size.height / 2, z: c.z }, tuning.rules, events);

    if (impact.push || impact.slip) {
      // The one that was hit flies on with the thing, the others away from it.
      const away = c !== hit && far > 1e-6;
      const nx = away ? dx / far : p.dx / flat;
      const nz = away ? dz / far : p.dz / flat;
      const v = impact.push / mass;
      impulse(c, nx * v, impact.lift / mass, nz * v, impact.slip, tuning);
    }
    if (impact.heal && lost > 0) heal(world.cars[p.owner], lost * impact.heal, tuning, events);
  }
}

function heal(c: CarState, amount: number, tuning: Tuning, events: SimEvent[]): void {
  const gain = Math.min(amount, tuning.cars[c.model].hp - c.hp);
  if (!c.alive || c.hp <= 0 || gain <= 0) return;
  c.hp += gain;
  events.push({ type: 'healed', car: c.id, amount: gain });
}
