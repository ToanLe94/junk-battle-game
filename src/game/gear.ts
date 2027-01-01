import { aimOf, muzzleHeight } from './aim';
import { castRay, groundAt, levelAt, swallows, type Arena } from './arena';
import { blast } from './blast';
import { nextThing, type CarInput, type CarState } from './car';
import { axisOf } from './cone';
import { chip } from './crystals';
import { forceOf, hurt } from './damage';
import { give, has } from './effects';
import type { SimEvent } from './events';
import type { Item } from './items';
import { wrapAngle } from './math';
import { burstMine, target } from './mines';
import { swapCars } from './moves';
import { firstOn } from './projectiles';
import { nextRandom } from './rng';
import { rimAhead, stopping, strain } from './shield';
import {
  ARMOR, ATTACK, BEACON, OVERLOAD, REPAIR, REVIVE, STRIKE, SWAP, WEAPONS, gearOf, isWeapon, type BeaconSkill, type BeamSkill, type Tuning,
} from './tuning';
import type { World } from './world';

// What a car picks up and keeps, or uses up at once (items.md, section 13): health, armour, weapons that take the place of its own gun
// until they are empty, and three golden ones.

/** Is this any use to a car? Whoever does not need it leaves it to the others. */
export function needs(c: CarState, kind: number, tuning: Tuning): boolean {
  if (kind === REPAIR) return c.hp < tuning.cars[c.model].hp;
  if (kind === ARMOR) return c.armor < gearOf(ARMOR, tuning)!.amount;
  return kind !== STRIKE;
}

/** A car has picked one up. */
export function takeGear(c: CarState, kind: number, tuning: Tuning): void {
  const { amount, time, ammo } = gearOf(kind, tuning)!;
  if (isWeapon(kind)) arm(c, kind, ammo);
  else if (kind === REPAIR) c.hp = Math.min(tuning.cars[c.model].hp, c.hp + amount);
  else if (kind === ARMOR) c.armor = Math.min(amount, c.armor + amount);
  else if (kind === REVIVE) c.charm = true;
  else if (kind === SWAP) c.swap = true;
  else if (kind === OVERLOAD) {
    c.effects = c.effects.filter((e) => e.kind !== 'overload' && e.kind !== 'root' && e.kind !== 'freeze' && e.kind !== 'spin');
    give(c, 'overload', time);
  }
}

/** It fires at once, whatever its own gun has been doing. */
function arm(c: CarState, kind: number, ammo: number): void {
  Object.assign(c, { weapon: kind, ammo });
  c.slots[ATTACK].wait = 0;
}

/** Any of the weapons, full. */
export const armAtRandom = (c: CarState, world: World, tuning: Tuning): void => {
  const kind = WEAPONS[Math.floor(nextRandom(world) * WEAPONS.length)];
  arm(c, kind, gearOf(kind, tuning)!.ammo);
};

/** One shot less, or one tick of spraying. Returns whether it still had one: another weapon may have taken its place in the meantime. */
export function spend(c: CarState, kind: number): boolean {
  if (c.weapon !== kind) return false;
  if (--c.ammo <= 0) Object.assign(c, { weapon: -1, ammo: 0 });
  return true;
}

// --- a line of light ---

/** It is this thick, metres from its middle to its edge. */
const BEAM = 0.15;

/** All of it at once, as far as the first thing in its way. */
export function shine(world: World, c: CarState, { damage, range }: BeamSkill, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const { x, y, z, dx, dy, dz } = axisOf(c, tuning);
  const met = firstOn(world, { owner: c.id, x, y, z, dx, dy, dz, thickness: BEAM, thing: -1 }, range, arena, tuning);
  const rim = rimAhead(world.cars, c.id, x, y, z, dx, dy, dz, met?.distance ?? range, tuning);
  const far = rim?.distance ?? met?.distance ?? range;
  const at = { x: x + dx * far, y: y + dy * far, z: z + dz * far };
  const car = rim?.car ?? met?.car;
  events.push({ type: 'beam', car: c.id, shot: nextThing(c), hit: car?.id ?? -1, ...at });
  if (!rim && met?.mine) burstMine(world, met.mine, tuning, events);
  if (!car) {
    if (met && !met.mine) chip(world, at, damage, c.id, arena, tuning, events);
    return;
  }
  const shield = rim?.shield ?? stopping(car, dx, dz, tuning);
  if (shield || has(car, 'mirror')) {
    events.push({ type: 'blocked', car: car.id, by: c.id, ...at });
    if (shield) strain(world, car, shield, { ...at, damage }, arena, tuning, events);
  } else hurt(car, damage * forceOf(c, tuning), c.id, 'laser', at, tuning, events);
}

// --- what comes down when somebody calls it ---

/** The ids of these start here: no arena ever sees as many things fall by themselves. */
const CALLED = 1e6;

/** It is on its way to where the driver aims, or to the ground below that. */
export function call(world: World, c: CarState, { range, delay }: BeaconSkill, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const from = { x: c.x, y: c.y + muzzleHeight(tuning.cars[c.model]), z: c.z };
  const { x, y: high, z } = target(world, c, from, range, arena, tuning);
  const { y: ground } = groundAt(arena, x, z, high, tuning.handling.stepUpHeight);
  const y = swallows(arena, ground) ? levelAt(arena, x, z) : ground;
  const id = CALLED + nextThing(c);
  world.items.push({ id, kind: STRIKE, by: c.id, x, y, z, fall: delay, life: 1 });
  events.push({ type: 'called', car: c.id, item: id, x, y, z });
}

export function impact(world: World, { id, by = -1, x, y, z }: Item, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  events.push({ type: 'boom', item: id, kind: STRIKE, car: -1, x, y, z });
  blast(world, { x, y, z }, by, (gearOf(BEACON, tuning)!.skill as BeaconSkill).blast, 'orbit', arena, tuning, events);
}

// --- swapping cars ---

/** Whoever is this close to where the driver aims is meant, radians. Once it is on somebody the hand may shake a little more. */
const AIM = { find: 0.12, hold: 0.2 };

/** Who would it be? The nearest to the line of sight, and nothing solid in between. */
function victimOf(world: World, c: CarState, held: number, arena: Arena, tuning: Tuning): CarState | null {
  const { range } = gearOf(SWAP, tuning)!;
  const [x, y, z] = [c.x, c.y + muzzleHeight(tuning.cars[c.model]), c.z];
  const aim = aimOf(c.aimYaw, c.aimPitch);
  let [best, least]: [CarState | null, number] = [null, Infinity];
  for (const o of world.cars) {
    if (o === c || !o.alive || has(o, 'invulnerable') || has(o, 'guarded') || has(o, 'cloak')) continue;
    const { radius, size } = tuning.cars[o.model];
    const [dx, dy, dz] = [o.x - x, o.y + size.height / 2 - y, o.z - z];
    const far = Math.hypot(dx, dy, dz) || 1;
    if (far > range) continue;
    const turn = Math.abs(wrapAngle(Math.atan2(dx, dz) - c.aimYaw));
    const up = Math.abs(Math.asin(dy / far) - Math.asin(aim.y));
    const off = Math.max(0, Math.hypot(turn, up) - Math.atan2(radius, far));
    if (off > (o.id === held ? AIM.hold : AIM.find) || off >= least) continue;
    if (castRay(arena, x, y, z, dx / far, dy / far, dz / far, far - radius) !== Infinity) continue;
    [best, least] = [o, o.id === held ? -1 : off]; // whoever it is on already stays it
  }
  return best;
}

/** As long as its driver holds the button and keeps the aim on one car, the time runs. Everybody can see it. When it is over, the two trade cars. */
export function stepSwap(world: World, c: CarState, input: CarInput, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const lock = c.effects.find((e) => e.kind === 'lock');
  if (!c.swap && !lock) return;
  const release = () => { c.effects = c.effects.filter((e) => e.kind !== 'lock'); };
  const victim = c.swap && input.use && !has(c, 'freeze') ? victimOf(world, c, lock?.by ?? -1, arena, tuning) : null;
  if (!victim) {
    // A client knows only roughly where the others aim. Whether they have lost it is for the server to say.
    if (lock && (tuning.sure || !input.use)) release();
    else if (lock) lock.time = Math.max(2, lock.time);
    return;
  }
  const { time, guard } = gearOf(SWAP, tuning)!;
  if (lock?.by !== victim.id) {
    release();
    c.effects.push({ kind: 'lock', time: time + 1, amount: 0, by: victim.id }); // on its last tick it happens
  } else if (lock.time === 1) {
    if (!tuning.sure) return void (lock.time = 2);
    release();
    c.swap = false;
    swapCars(c, victim, tuning);
    for (const o of [c, victim]) {
      o.effects = o.effects.filter((e) => e.kind !== 'guarded');
      give(o, 'guarded', guard);
    }
    events.push({ type: 'swapped', car: victim.id, by: c.id, x: victim.x, y: victim.y, z: victim.z });
  }
}
