import type { Arena } from './arena';
import type { CarState } from './car';
import { blame, hurt, type Harm, type Point } from './damage';
import { slow } from './effects';
import type { SimEvent } from './events';
import { DT } from './math';
import { impulse, launch } from './moves';
import type { Impact, Tuning } from './tuning';
import type { World } from './world';

/** The car that something flew into, before it went off: it suffers this damage instead, and is pushed this way. */
export interface Struck {
  car: CarState;
  damage: number;
  dx: number;
  dz: number;
}

/**
 * Something goes off at a spot, and does harm to every enemy of `by` around it. `spared` is a car whose shield has stopped it,
 * and suffers nothing.
 */
export function blast(
  world: World, at: Point, by: number, impact: Impact, how: Harm, arena: Arena, tuning: Tuning, events: SimEvent[],
  struck: Struck | null = null, spared: CarState | null = null,
): void {
  const { area, splash, push, lift, slip, slow: share, slowTime, launch: high } = impact;
  for (const c of world.cars) {
    if (!c.alive || c.id === by || c === spared) continue;
    const { radius, mass, size } = tuning.cars[c.model];
    const [dx, dz] = [c.x - at.x, c.z - at.z];
    const far = Math.hypot(dx, dz);
    const hit = struck?.car === c ? struck : null;
    if (!hit) {
      const above = Math.max(c.y - at.y, at.y - c.y - size.height);
      if (far - radius > area || above > area) continue;
    }

    // Before the damage: a closed lid stops both.
    if (high) launch(c, high * DT, by, arena, tuning);
    if (share) slow(c, share, slowTime, by);
    hurt(c, hit ? hit.damage : splash, by, how, { x: c.x, y: c.y + size.height / 2, z: c.z }, tuning, events);

    if (!push && !slip) continue;
    // The one that was hit flies on with the thing, the others away from it. In the very middle, where the vortex of a trap has
    // drawn a car, there is no such way: it goes where its nose points.
    const [wx, wz] = hit ? [hit.dx, hit.dz] : far > 1e-6 ? [dx, dz] : [Math.sin(c.yaw), Math.cos(c.yaw)];
    const flat = Math.hypot(wx, wz) || 1;
    const v = push / mass;
    if (arena.abyss && push) blame(c, by, tuning);
    impulse(c, (wx / flat) * v, lift / mass, (wz / flat) * v, slip, tuning);
  }
}
