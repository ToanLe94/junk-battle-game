import type { Arena } from '../game/arena';
import { control } from '../game/effects';
import type { SimEvent } from '../game/events';
import { toTicks } from '../game/math';
import { takeGear } from '../game/gear';
import { usePower } from '../game/powers';
import { createMatch } from '../game/rounds';
import { ARMOR, ATTACK, DEFENSE, DISC, FAN, GIANT, KINDS, MOVE, OVERLOAD, RAPID, SHACKLE, SWAP, THUNDER, TRAP, type Tuning } from '../game/tuning';
import { createWorld } from '../game/world';
import type { Hud } from './hud';

const nextFrame = () => new Promise(requestAnimationFrame);

/**
 * Show every part of the HUD once, all but invisible. Browsers prepare each kind of drawing at its first use,
 * and that takes long enough to be felt in the middle of a fight. The HUD needs a `reset` afterwards. `car` is the
 * player's car: its skills are the ones that will be on the screen.
 */
export async function rehearse(hud: Hud, arena: Arena, tuning: Tuning, car: number): Promise<void> {
  const armed = tuning.cars[car].kit ? car : tuning.cars.findIndex((c) => c.kit);
  const world = createWorld(arena, tuning, 1, [armed, tuning.cars.findIndex((c) => c.id === 'lavabo')]); // whose trap comes with a sign
  world.match = { ...createMatch(2, false), round: 1, start: -toTicks(100) }; // the dome has begun to close in, and the first car is outside
  const { cars, items } = world;
  const [me, other] = cars;
  const at = { x: 0, y: 0, z: 0 };
  const spot = (x: number, y: number) => (y === 1.2 ? null : { x: 300 + x, y: 300 }); // the point where an item would be is out of the picture

  const acts: { set(): void; events: SimEvent[]; aimedAt: number }[] = [
    {
      set: () => {
        for (const c of cars) control(c, 'root', 60, 1);
        me.hp = other.hp = 20;
        usePower(world, me, RAPID, tuning);
        usePower(world, other, THUNDER, tuning);
        for (const c of cars) for (const kind of [ARMOR, DISC, SWAP]) takeGear(c, kind, tuning);
        me.slots[TRAP].wait = 600;
        me.slots[DEFENSE].active = 30;
        me.slots.forEach((slot, i) => Object.assign(slot, { boost: 300, kind: tuning.items.findIndex((item) => item.slot === i) }));
        items.push(...[...tuning.items, ...tuning.hazards, ...tuning.powers, ...tuning.gear].map((_, kind) => ({ id: kind + 1, kind, x: me.x, y: 0, z: me.z, fall: 0, life: 600 })));
      },
      events: [
        { type: 'hurt', car: 0, by: 1, how: 'shot', amount: 5, ...at }, { type: 'hurt', car: 1, by: 0, how: 'shot', amount: 5, ...at },
        { type: 'taken', car: 0, kind: GIANT, ...at }, { type: 'smash', shot: 0, thing: 0, by: 0, car: 1, ...at },
        { type: 'snared', item: 0, kind: KINDS.length + 1, car: 0, held: true, ...at }, { type: 'boom', item: 0, kind: KINDS.length, car: -1, ...at },
        { type: 'taken', car: 1, kind: SHACKLE, ...at }, { type: 'struck', kind: THUNDER, car: 0, by: 1, safe: false, ...at },
        { type: 'taken', car: 1, kind: OVERLOAD, ...at },
      ],
      aimedAt: 1,
    },
    {
      set: () => {
        me.slots[MOVE].active = 30;
        me.slots[ATTACK].kind = FAN;
      },
      events: [{ type: 'blocked', car: 1, by: 0, ...at }],
      aimedAt: -1,
    },
    { set: () => { me.slots[ATTACK].boost = 0; }, events: [], aimedAt: 1 }, // the weapon it has picked up
    { set: () => { me.alive = false; }, events: [{ type: 'knockout', car: 1, by: 0, ...at }], aimedAt: -1 },
  ];

  hud.element.style.opacity = '0.01';
  hud.reset(['', ''], ['#ffffff', '#ffffff']);
  for (const { set, events, aimedAt } of acts) {
    set();
    hud.show(events, cars, tuning, spot);
    hud.update({ world, arena, eye: 0, table: true, poses: cars, tuning, dt: 1, stuck: true, inLava: false, viewYaw: 0, aimedAt: { x: 0, y: 1, z: 20, car: aimedAt }, sees: () => true, spot });
    await nextFrame();
    await nextFrame();
    items.length = 0;
  }
  hud.element.getAnimations({ subtree: true }).forEach((a) => a.finish());
  hud.element.style.opacity = '';
}
