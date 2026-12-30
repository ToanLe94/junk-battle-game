import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Logger } from '@babylonjs/core/Misc/logger';
import { Scene } from '@babylonjs/core/scene';
import { describe, expect, it } from 'vitest';
import { BattleSounds } from '../../src/audio/battleSounds';
import { give } from '../../src/game/effects';
import type { SimEvent } from '../../src/game/events';
import { dropItem } from '../../src/game/items';
import { isTrail } from '../../src/game/pools';
import { SEED } from '../../src/game/projectiles';
import { usePower } from '../../src/game/powers';
import { DEFENSE, FAN, GIANT, HAZARDS, KINDS, MOVE, POWERS, RAPID, SHACKLE, THUNDER, TRAP } from '../../src/game/tuning';
import { createMaterials } from '../../src/render/materials';
import { createShapes } from '../../src/render/shapes';
import { Stage, flat, tuning, type Buttons } from './helpers';
import { Show } from './show';

// Ten cars that use everything they have whenever they can, with items all the time: whatever there is to see and hear is in it
// ([E8] in design/systems/effects.md, [N9] in network.md).

Logger.LogLevels = Logger.WarningLogLevel | Logger.ErrorLogLevel; // not the greeting of the engine

const scene = new Scene(new NullEngine());
const shapes = createShapes(scene, createMaterials(scene), flat);
type Swarms = Record<string, { limit: number; mesh: Mesh } | undefined>;
const swarms = shapes as unknown as Swarms;

/** What falls from the sky besides the items for a skill, in the order of their kinds. */
const FALLING = [...HAZARDS, ...POWERS];

/** Ten cars on a circle, noses to the middle, `far` metres from it. */
const ring = (model: (i: number) => number, far: number) =>
  new Stage(Array.from({ length: 10 }, (_, i): [number, number, number, number] => [model(i), far * Math.sin(i * 0.628), far * Math.cos(i * 0.628), i * 0.628 + Math.PI]));

/**
 * Everybody aims at the car across, holds everything, and never runs out of health. `boosted` of them have every item for a skill, others
 * after a while; Nộ Cấp 1 and 2 take turns. And `rapid` of these have every skill ready again in no time.
 */
function brawl(show: Show, t: number, boosted: number, rapid = 0): SimEvent[] {
  show.world.cars.forEach((c, i) => {
    Object.assign(c, { hp: tuning.cars[c.model].hp, alive: true });
    const place = (i + 3 * Math.floor(t / 360)) % 10;
    if (t % 60 === 0 && place < boosted) for (const kind of [t % 360 < 180 ? FAN : GIANT, TRAP, DEFENSE, MOVE]) show.give(i, kind);
    if (t % 60 === 0 && place < rapid) usePower(show.world, c, RAPID, tuning);
    const across = show.car((i + 5) % 10);
    Object.assign(c, { aimYaw: Math.atan2(across.x - c.x, across.z - c.z), aimPitch: -0.03 });
  });
  return show.run(1, ...show.world.cars.map((_c, i): Buttons => ({
    attack: (t + i * 7) % 100 < 85, trap: t % 20 < 3, defense: t % 20 < 3, move: (t + 30) % 90 < 60, throttle: t % 200 < 100 ? 1 : -1, steer: Math.sin(t / 40 + i),
  })));
}

describe('ten cars of the same kind', () => {
  it.each(tuning.cars.map(({ name }, i) => [name, i] as const))('[E8] of %s, four of them with an item for every skill, and all of these ready again in no time: no shape runs out of copies', (_, car) => {
    const show = new Show(ring(() => car, 22));
    const most = new Map<string, number>();
    /** Drawn with a negative size, it would show its inside, which is black. */
    const inside = new Set<string>();
    for (let t = 0; t < 720; t++) {
      brawl(show, t, 4, 4);
      if (t % 3) continue;
      const now = new Map<string, number>();
      for (const { shape, width, height, length } of show.lasting()) {
        now.set(shape, (now.get(shape) ?? 0) + 1);
        if (!(width * height * length >= 0)) inside.add(shape);
      }
      // Of what is gone in a moment, a spark more or less is not missed. A tornado or a splash is.
      const all = show.draw();
      for (const shape of ['tornado', 'splash']) now.set(shape, all.filter((d) => d.shape === shape).length);
      for (const [shape, count] of now) most.set(shape, Math.max(most.get(shape) ?? 0, count));
    }
    expect(most.size).toBeGreaterThan(5);
    for (const [shape, count] of most) if (swarms[shape]) expect(count, shape).toBeLessThanOrEqual(swarms[shape].limit);
    expect([...inside]).toEqual([]);
  });
});

describe('ten different cars', () => {
  it('[E8] that use everything they have whenever they can, among as many traps from the sky as there can be: the effects take at most half of the triangles of a picture', () => {
    const show = new Show(ring((i) => i, 14));
    let most = 0;
    for (let t = 0; t < 900; t++) {
      // Two come every 12 s and lie there for 30 s. Whoever drives into one gets another one.
      for (let n = show.world.items.length; n < 6; n++) {
        dropItem(show.world, KINDS.length + (show.world.nextItem % HAZARDS.length), { x: 26 * Math.sin(t + n), y: 0, z: 26 * Math.cos(t + n) }, 60, flat, tuning);
      }
      brawl(show, t, 1, 1);
      if (t % 3) continue;
      const triangles = show.draw().reduce((sum, { shape }) => sum + (swarms[shape] ? swarms[shape].mesh.getTotalIndices() / 3 : 0), 0);
      most = Math.max(most, triangles);
    }
    expect(most).toBeGreaterThan(20000);
    expect(most).toBeLessThan(150000);
  });

  it('[N9] whoever comes into the middle of their fight sees and hears all of it from the first moment on', () => {
    const stage = ring((i) => i, 14);
    const { world } = stage;
    const harm = ['root', 'freeze', 'spin', 'launch', 'burn', 'slow'] as const;
    /** What was going on when somebody came in. */
    const met = new Set<string>();
    for (let guest = 0; guest < 300; guest++) {
      const show = new Show(stage);
      const sounds = new BattleSounds();
      for (const c of world.cars) for (const { kind } of c.effects) met.add(kind);
      for (const { thing } of world.projectiles) met.add(thing === SEED ? 'seed' : thing < 0 ? 'shot' : 'thing');
      for (const m of world.mines) met.add(m.flying ? 'mine in the air' : 'mine');
      for (const p of world.pools) met.add(isTrail(p) ? 'trail' : 'trap');
      for (const { kind, fall } of world.items) met.add(`${FALLING[kind - KINDS.length]} ${fall > 0 ? 'falls' : 'lies there'}`);
      for (let k = 0; k < 4; k++) {
        const t = 4 * guest + k;
        // Every car has some harm now and then, wherever it comes from.
        if (t % 40 === 0) give(show.car((t / 40) % 10), harm[(t / 40) % harm.length], 60, 0.4);
        // And something from the sky, where somebody may drive into it or not
        if (t % 40 === 0) dropItem(world, KINDS.length + ((t / 40) % FALLING.length), { x: 26 * Math.sin(t), y: 0, z: 26 * Math.cos(t) }, 60, flat, tuning);
        if (t % 170 === 0) usePower(world, show.car((t / 170) % 10), t % 340 ? THUNDER : SHACKLE, tuning);
        const events = brawl(show, t, 4, 1);
        for (const { x, y, z, volume } of sounds.tick(world, events, tuning, 0)) expect(x + y + z + volume).not.toBeNaN();
        for (const { x, y, z, volume, rate } of sounds.hums(world, tuning, 0)) expect(x + y + z + volume + rate).not.toBeNaN();
        for (const { shape, x, y, z, width, height, length, yaw, pitch, roll } of show.draw()) expect(x + y + z + width + height + length + yaw + pitch + roll, `${shape} ${[x, y, z, width, height, length, yaw, pitch, roll]} at ${t}`).not.toBeNaN();
      }
    }
    expect([...met]).toEqual(expect.arrayContaining([
      'shot', 'seed', 'thing', 'mine in the air', 'mine', 'trap', 'trail', ...harm, 'steady', 'speed', 'invulnerable', 'mirror', 'shield', 'rush', 'fly',
      'rapid', 'doom', ...FALLING.flatMap((id) => [`${id} falls`, `${id} lies there`]),
    ]));
  });
});
