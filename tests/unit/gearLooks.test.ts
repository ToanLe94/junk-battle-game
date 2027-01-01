import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Logger } from '@babylonjs/core/Misc/logger';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { describe, expect, it } from 'vitest';
import { give } from '../../src/game/effects';
import { takeGear } from '../../src/game/gear';
import { dropItem } from '../../src/game/items';
import { ARMOR, BEACON, DISC, FLAME, GEAR, LASER, OVERLOAD, REPAIR, REVIVE, ROCKET, STRIKE, SWAP, WEAPONS } from '../../src/game/tuning';
import { createMaterials } from '../../src/render/materials';
import { createShapes } from '../../src/render/shapes';
import { keeps } from '../../src/ui/effectText';
import { onMap } from '../../src/ui/minimap';
import { Stage, aimAt, aimTo, flat, tuning, type Buttons } from './helpers';
import { Show, near } from './show';

// [E38] and [E39] are criteria in design/systems/effects.md, section 9: what cars pick up and keep, as it is drawn, and the map.

Logger.LogLevels = Logger.WarningLogLevel | Logger.ErrorLogLevel;
const fire = { attack: true };
const FIRST_GEAR = REPAIR;

function armed(kind: number, far = 15): Show {
  const show = new Show([[0, 0, 0], [4, 0, far]]);
  takeGear(show.car(0), kind, tuning);
  aimAt(show.stage, 0, 1);
  show.run(1);
  return show;
}

describe('[E38] what cars pick up and keep', () => {
  it('each thing that falls is drawn where it lies, as itself', () => {
    const show = new Show([[0, 0, 0]]);
    GEAR.forEach((_, i) => dropItem(show.world, FIRST_GEAR + i, { x: 20 + 3 * i, y: 0, z: 20 }, 1, flat, tuning));
    show.run(30);
    const kinds = show.all('pickup').map((d) => d.kind);
    for (const i of GEAR.keys()) expect(kinds, GEAR[i]).toContain(FIRST_GEAR + i);
  });

  it('a bottle of gas and a plate fly, and not what the car itself fires', () => {
    for (const [kind, shape] of [[ROCKET, 'gas'], [DISC, 'plate']] as const) {
      const show = armed(kind, 30);
      show.run(1, fire);
      show.run(6);
      expect(show.all(shape).length, shape).toBeGreaterThan(0);
      expect(show.all('poo')).toEqual([]);
    }
  });

  it('before the laser fires a line says where to, and then there is a brighter one', () => {
    const show = armed(LASER);
    show.run(10, fire);
    expect(show.all('ray').length).toBeGreaterThan(0);
    const events = show.run(20);
    expect(events.filter((e) => e.type === 'beam')).toHaveLength(1);
    show.run(120);
    expect(show.all('ray')).toEqual([]);
  });

  it('what somebody has called is above the spot, and everybody sees the ring where it will land', () => {
    const show = armed(BEACON, 60);
    aimTo(show.stage, 0, 0, 0, 20);
    show.run(1, fire);
    show.run(20);
    const at = { x: show.world.items[0].x, z: show.world.items[0].z };
    expect(show.all('pickup').filter((d) => d.kind === STRIKE && d.y > 5)).toHaveLength(1);
    expect(show.lasting().filter((d) => d.y < 0.5 && near(d, at, 10)).length).toBeGreaterThan(0);
  });

  it('armour hangs on a car for as long as it has some', () => {
    const show = armed(ARMOR);
    expect(show.all('plating').length).toBeGreaterThan(0);
    show.car(0).armor = 0;
    expect(show.all('plating')).toEqual([]);
  });

  it('getting up again and swapping cars can be seen, from both sides', () => {
    for (const me of [0, 1]) {
      const show = new Show([[0, 0, 0], [4, 0, 15]], flat, me);
      for (const kind of [OVERLOAD, REVIVE, SWAP]) takeGear(show.car(0), kind, tuning);
      aimAt(show.stage, 0, 1);
      show.run(1);
      const calm = show.particles.active;
      const events = show.run(80, { use: true });
      expect(events.some((e) => e.type === 'swapped')).toBe(true);
      expect(show.particles.active).toBeGreaterThan(calm);
      const lucky = show.world.cars.findIndex((c) => c.charm);
      show.car(lucky).hp = 0;
      expect(show.run(3).filter((e) => e.type === 'revived')).toHaveLength(1);
    }
  });

  it('twenty cars with armour and something golden that fire everything they get: no shape runs out of copies, and nothing is nowhere', () => {
    const scene = new Scene(new NullEngine());
    const swarms = createShapes(scene, createMaterials(scene), flat) as unknown as Record<string, { limit: number; mesh: Mesh } | undefined>;
    const show = new Show(new Stage(Array.from({ length: 20 }, (_, i): [number, number, number, number] =>
      [i % 10, 24 * Math.sin(i * 0.314), 24 * Math.cos(i * 0.314), i * 0.314 + Math.PI])));
    const most = new Map<string, number>();
    let triangles = 0;
    for (let t = 0; t < 600; t++) {
      show.world.cars.forEach((c, i) => {
        Object.assign(c, { hp: tuning.cars[c.model].hp, alive: true, charm: true, swap: true });
        if (t % 100 === 0) takeGear(c, WEAPONS[(i + Math.floor(t / 100)) % WEAPONS.length], tuning);
        if (t % 60 === 0) takeGear(c, ARMOR, tuning);
        if (t % 300 === 0) give(c, 'overload', 400);
        const across = show.car((i + 10) % 20);
        Object.assign(c, { aimYaw: Math.atan2(across.x - c.x, across.z - c.z), aimPitch: -0.03 });
      });
      show.run(1, ...show.world.cars.map((_c, i): Buttons => ({ attack: (t + 7 * i) % 50 < 40, throttle: t % 200 < 100 ? 1 : -1, steer: Math.sin(t / 40 + i), use: (t + i) % 300 < 40 })));
      if (t % 5) continue;
      const now = new Map<string, number>();
      const all = show.lasting();
      for (const d of all) {
        now.set(d.shape, (now.get(d.shape) ?? 0) + 1);
        expect(d.x + d.y + d.z + d.width + d.height + d.length + d.alpha + d.yaw + d.pitch + d.roll, d.shape).not.toBeNaN();
      }
      triangles = Math.max(triangles, all.reduce((sum, { shape }) => sum + (swarms[shape] ? swarms[shape].mesh.getTotalIndices() / 3 : 0), 0));
      for (const [shape, count] of now) most.set(shape, Math.max(most.get(shape) ?? 0, count));
    }
    for (const shape of ['gas', 'plate', 'ray', 'plating']) expect(most.get(shape), shape).toBeGreaterThan(5);
    for (const [shape, count] of most) if (swarms[shape]) expect(count, shape).toBeLessThanOrEqual(swarms[shape].limit);
    expect(triangles).toBeLessThan(200_000); // twice as many cars as the budget of ten is made for
  });
});

describe('[E39] what the player is told about it', () => {
  const { car } = new Stage([[0, 0, 0]]).world.cars.map((c) => ({ car: c }))[0];

  it('what a car keeps has its name by its health, in words', () => {
    expect(keeps(car, tuning)).toEqual([]);
    expect(keeps({ ...car, weapon: FLAME, charm: true, swap: true }, tuning)).toEqual(['Bình Xịt Lửa', 'Bùa Hồi Sinh', 'Hoán Đổi']);
  });

  it('the map has whoever is near, and whoever is in plain sight; nobody behind a wall, and nobody who hides or is out', () => {
    const [seen, hidden] = [() => true, () => false];
    expect(onMap(car, 20, hidden, false)).toBe(true);
    expect(onMap(car, 40, hidden, false)).toBe(false);
    expect(onMap(car, 40, seen, false)).toBe(true);
    expect(onMap(car, 70, seen, false)).toBe(false);
    expect(onMap({ ...car, alive: false }, 10, seen, false)).toBe(false);
    const cloaked = new Stage([[0, 0, 0]]).car(0);
    give(cloaked, 'cloak', 60);
    expect(onMap(cloaked, 10, seen, false)).toBe(false);
    expect(onMap(cloaked, 10, seen, true)).toBe(true);
  });
});
