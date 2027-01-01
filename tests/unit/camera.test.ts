import { describe, expect, it } from 'vitest';
import { terrainAt } from '../../src/game/arena';
import { DEG } from '../../src/game/math';
import { createWorld, stepWorld } from '../../src/game/world';
import {
  aimPoint, buildCameraTuning, createRig, hidesCar, updateRig, viewDirection, type CameraRig, type RigTarget,
} from '../../src/render/cameraRig';
import { ALL_CARS, flat, ice, isle, jupiter, mix, moon, newCar, openField, rafts, track, tuning } from './helpers';

const cam = buildCameraTuning();
const still = { yaw: 0, pitch: 0 };

const target = (over: Partial<RigTarget> = {}): RigTarget => ({ x: 0, y: 0, z: 0, vx: 0, vz: 0, yaw: 0, topSpeed: 18, ...over });

/** A rig that has settled behind a parked car, looking at the given pitch. */
function settled(pitchDegrees: number, t = target(), arena = flat): CameraRig {
  const rig = createRig(t, cam);
  rig.pitch = pitchDegrees * DEG;
  for (let i = 0; i < 120; i++) updateRig(rig, t, still, arena, cam, 1 / 60, false);
  return rig;
}

describe('camera', () => {
  it('sits 9.8 m behind and 6.9 m above the car', () => {
    const rig = settled(-10);
    expect(rig.z).toBeCloseTo(-9.85, 2);
    expect(rig.y).toBeCloseTo(6.94, 2);
    expect(rig.x).toBeCloseTo(0, 5);
  });

  it('[16] the crosshair clears the roof of every car at every pitch', () => {
    for (const pitch of [-35, -10, 0, 15]) {
      const rig = settled(pitch);
      const [, dy, dz] = viewDirection(rig);
      for (const model of ALL_CARS) {
        const { length, height } = tuning.cars[model].size;
        for (const end of [-length / 2, length / 2]) {
          const over = rig.y + (dy / dz) * (end - rig.z);
          expect(over).toBeGreaterThan(height + 0.3);
        }
      }
    }
  });

  it('[17] the view widens from 62° to 70° with speed, unless motion is reduced', () => {
    const at = (share: number, reduced = false) => {
      const t = target({ vz: share * 18 });
      const rig = createRig(t, cam);
      for (let i = 0; i < 180; i++) updateRig(rig, t, still, flat, cam, 1 / 60, reduced);
      return rig.fov / DEG;
    };
    expect(at(0)).toBeCloseTo(62, 2);
    expect(at(0.6)).toBeCloseTo(62, 2);
    expect(at(1.5)).toBeCloseTo(70, 2);
    expect(at(1.5, true)).toBe(62);
  });

  it('[18] drifts back behind the car after 2 s, and stops as soon as the mouse moves', () => {
    const t = target({ vz: 18 });
    const rig = createRig(t, cam);
    rig.yaw = Math.PI / 2;
    const run = (seconds: number, look = still) => {
      for (let i = 0; i < Math.round(seconds * 60); i++) updateRig(rig, t, look, flat, cam, 1 / 60, false);
    };
    run(1.95);
    expect(rig.yaw).toBe(Math.PI / 2);
    run(0.5);
    const moving = rig.yaw;
    expect(moving).toBeLessThan(Math.PI / 2);
    run(1.05);
    expect(rig.yaw / DEG).toBeLessThan(5);

    rig.yaw = Math.PI / 2;
    run(1 / 60, { yaw: 0.001, pitch: 0 });
    const held = rig.yaw;
    run(1.9);
    expect(rig.yaw).toBe(held);
  });

  it('does not follow the nose when the car is slow, and looks along the nose in reverse', () => {
    const slow = createRig(target(), cam);
    slow.yaw = 1;
    for (let i = 0; i < 300; i++) updateRig(slow, target({ vz: 3 }), still, flat, cam, 1 / 60, false);
    expect(slow.yaw).toBe(1);

    const back = target({ vz: -8 });
    const rig = createRig(back, cam);
    rig.yaw = 1;
    for (let i = 0; i < 300; i++) updateRig(rig, back, still, flat, cam, 1 / 60, false);
    expect(Math.abs(rig.yaw)).toBeLessThan(0.02);
  });

  it('[R13] swings up over a car that has fallen off, to look down after it, and is back behind it as soon as it is on a floor again', () => {
    /** The pitch after so many seconds with a car at this height, while the mouse looks up. */
    const fall = (rig: CameraRig, y: number, seconds: number, arena = rafts, reduced = false) => {
      for (let i = 0; i < seconds * 60; i++) updateRig(rig, target({ x: 14, y }), { yaw: 0, pitch: 0.002 }, arena, cam, 1 / 60, reduced);
      return rig.pitch / DEG;
    };
    const lowest = cam.pitchMin / DEG;
    const rig = settled(-10, target({ x: 14 }), rafts);
    expect(fall(rig, -0.9, 0.2)).toBeGreaterThan(-10); // it may still be saved, and the player still looks around
    expect(fall(rig, -6, 0.6)).toBeLessThan(-65);
    expect(rig.y).toBeGreaterThan(0);
    expect(fall(rig, 0, 0.5)).toBeGreaterThanOrEqual(lowest);
    expect(fall(rig, 0, 0.5)).toBeLessThan(15);

    expect(fall(settled(-10), -6, 0.6, flat)).toBeGreaterThan(-10); // a deep crater is no abyss
    expect(fall(settled(-10, target({ x: 14 }), rafts), -6, 0.6, rafts, true)).toBeGreaterThan(-10); // nor with less motion
  });

  it('[R17] looks at a car in the lava as anywhere else, and past the bank beside it, which stays as it is', () => {
    const swimmer = target({ x: 0, z: -20, y: -2 });
    const rig = settled(-10, swimmer, isle);
    expect(rig.pitch / DEG).toBeCloseTo(-10, 5);
    // With a bank right between the two: the camera is over the land, and the car close to the edge below it.
    const beside = target({ x: -2.6, z: 4, y: -2, yaw: Math.PI / 2 });
    expect([...hidesCar(isle, settled(-10, beside, isle), beside)].map((s) => s.kind)).not.toContain('cliff');
    const steep = target({ x: 0, z: -24, y: -2 - 4 });
    for (let i = 0; i < 36; i++) updateRig(rig, steep, still, isle, cam, 1 / 60, false);
    expect(rig.pitch / DEG).toBeLessThan(-50); // over the rim it has fallen
  });

  it('[R1] has all the room it needs behind everybody at the start, wherever that is, and nobody rolls away from there', () => {
    for (const arena of [track, moon, jupiter, mix, ice]) {
      const world = createWorld(arena, tuning, 1, ALL_CARS, 0, 'still', false);
      for (let i = 0; i < 180; i++) stepWorld(world, [], arena, tuning);
      arena.spawns.forEach(({ x, z, yaw }, i) => {
        const car = world.cars[i];
        expect(Math.hypot(car.x - x, car.z - z), `${arena.id} ${i}`).toBeLessThan(0.1);
        for (const turn of [-10, 0, 10]) { // a first look around
          const rig = settled(-10, target({ x, z, y: car.y, yaw: yaw + turn * DEG }), arena);
          expect(rig.distance, `${arena.id} ${i} ${turn}`).toBeCloseTo(cam.distance, 1);
        }
      });
    }
  });

  it('the outer wall pushes it in, right up to the car', () => {
    for (let z = -50; z >= -58.8; z -= 0.4) {
      for (const pitch of [-35, -10, 15]) {
        const rig = settled(pitch, target({ z }), track);
        expect(Math.hypot(rig.x, rig.z)).toBeLessThanOrEqual(track.radius - 0.5);
        expect(rig.distance).toBeLessThanOrEqual(cam.distance);
      }
    }
    expect(settled(-10, target({ z: -58.7 }), track).distance).toBeCloseTo(0.8, 1);
  });

  it('stays above the ground at the rim of a bowl, looking up', () => {
    for (let i = 0; i < 400; i++) {
      const a = i * 2.4;
      const r = Math.sqrt(i / 400) * 12;
      const x = r * Math.sin(a);
      const z = r * Math.cos(a);
      const rig = settled(15, target({ x, z, y: terrainAt(track, x, z).y, yaw: i }), track);
      expect(rig.y - terrainAt(track, rig.x, rig.z).y).toBeGreaterThanOrEqual(cam.groundClearance - 1e-9);
    }
  });

  it('a bridge between it and the car is reported', () => {
    const under = target({ x: -28, z: 0, yaw: Math.PI / 2 });
    expect([...hidesCar(track, settled(-10, under, track), under)].map((s) => s.kind)).toContain('deck');
  });

  it('something big behind the car pushes it in instead of fading', () => {
    const wall = openField([{ kind: 'box', x: 0, z: 0, width: 20, length: 8, height: 9, blocksCamera: true }]);
    for (let z = 5.2; z < 15; z += 0.1) {
      const car = target({ z });
      const rig = settled(-20, car, wall);
      expect(rig.z).toBeGreaterThan(4.49);
      expect(rig.distance).toBeCloseTo(Math.min(cam.distance, (z - 4.5) / Math.cos(20 * DEG)), 1);
      expect(hidesCar(wall, rig, car).size).toBe(0);
    }
  });

  it('something big that it looks over fades when the car is behind it', () => {
    const wall = openField([{ kind: 'box', x: 0, z: 0, width: 20, length: 8, height: 5.3, blocksCamera: true }]);
    const car = target({ z: 8 });
    const rig = settled(-10, car, wall);
    expect(rig.distance).toBe(cam.distance);
    expect(hidesCar(wall, rig, car).size).toBe(1);
  });

  it('does not look for room behind something big, however thin that is', () => {
    const door = openField([{ kind: 'box', x: 0, z: 0, width: 6, length: 0.6, height: 9, blocksCamera: true }]);
    expect(settled(-10, target({ z: 1.8 }), door).distance).toBeCloseTo(1 / Math.cos(10 * DEG), 1);
  });

  it('gets no closer to the car because of something that leans over it', () => {
    const eaves = openField([{ kind: 'box', x: 5, z: 0, width: 9.4, length: 60, height: 9, base: 4, blocksCamera: true }]); // 0.3 m to the right of the car
    expect(settled(-10, target(), eaves).distance).toBe(cam.distance);
    expect(settled(-10, target({ yaw: -90 * DEG }), eaves).x).toBeLessThan(0.3);
  });

  const bridge = openField([{ kind: 'bridge', x: 0, z: 0, width: 7.5, length: 12, height: 4.6, thick: 0.6, rampAngle: 24.5, rails: 1.4 }]);

  it('the rails of a bridge neither hide a car nor stand in the way of the crosshair', () => {
    const across = target({ x: -2.1, y: 4.6, yaw: 90 * DEG }); // one rail is right behind it, and the other one in front of it
    expect(hidesCar(bridge, settled(0, across, bridge), across).size).toBe(0);
    const rig = settled(-35, across, bridge);
    const ground = aimPoint(rig, 0, [{ ...newCar(0), ...across }], bridge, tuning);
    expect(ground.y).toBeCloseTo(0, 1);
    expect(ground.x).toBeCloseTo(-2.1 + (4.6 + cam.pivotHeight) / Math.tan(35 * DEG), 0);
  });

  it('a rail that it is right in the middle of is reported', () => {
    const car = target({ x: 13.6, yaw: 90 * DEG });
    const rig = settled(0, car, bridge);
    expect(rig.x).toBeCloseTo(3.6, 1);
    expect([...hidesCar(bridge, rig, car)].map((s) => s.open)).toEqual([true]);
  });
});

describe('aiming', () => {
  it('finds the ground, an obstacle, another car, or a point 60 m away', () => {
    const rig = settled(-10);
    const me = newCar(0);
    const ground = aimPoint(rig, 0, [me], flat, tuning);
    expect(ground.y).toBeCloseTo(0, 1);
    expect(ground.z).toBeCloseTo(cam.pivotHeight / Math.tan(10 * DEG), 0);

    const other = { ...newCar(4, 0, 20), id: 1 };
    const hit = aimPoint(rig, 0, [me, other], flat, tuning);
    expect(hit.z).toBeGreaterThan(18);
    expect(hit.z).toBeLessThan(20);
    expect(aimPoint(rig, 0, [me, { ...other, alive: false }], flat, tuning)).toEqual(ground);
    // A car that hides is not there to be aimed at: the crosshair lies on whatever is behind it.
    expect(aimPoint(rig, 0, [me, { ...other, effects: [{ kind: 'cloak', time: 60, amount: 0 }] }], flat, tuning)).toEqual(ground);

    const sky = aimPoint(settled(15), 0, [me], flat, tuning);
    expect(Math.hypot(sky.x, sky.y - cam.pivotHeight, sky.z)).toBeCloseTo(60, 5);
  });

  it('looks past the pipe the car is under', () => {
    const pipe = openField([{ kind: 'deck', x: 0, z: 0, width: 6, length: 2.4, height: cam.pivotHeight + 1, thick: 2.4 }]);
    const ground = aimPoint(settled(-10, target(), pipe), 0, [newCar(0)], pipe, tuning);
    expect(ground.y).toBeCloseTo(0, 1);
    expect(ground.z).toBeCloseTo(cam.pivotHeight / Math.tan(10 * DEG), 0);
  });
});
