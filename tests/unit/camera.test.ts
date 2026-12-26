import { describe, expect, it } from 'vitest';
import { terrainAt } from '../../src/game/arena';
import { DEG } from '../../src/game/math';
import {
  aimPoint, buildCameraTuning, createRig, hidesCar, updateRig, viewDirection, type CameraRig, type RigTarget,
} from '../../src/render/cameraRig';
import { ALL_CARS, flat, newCar, track, tuning } from './helpers';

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

  it('the outer wall pushes it in, but never closer than 3 m', () => {
    const near = settled(-10, target({ z: -55 }), track);
    expect(Math.hypot(near.x, near.z)).toBeLessThan(track.radius);
    expect(near.distance).toBeLessThan(cam.distance);
    const touching = settled(-10, target({ z: -58.7 }), track);
    expect(touching.distance).toBeCloseTo(cam.minDistance, 5);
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

  it('a bridge between the camera and the car is reported, a pillar is not', () => {
    const under = target({ x: -28, z: 0, yaw: Math.PI / 2 });
    const rig = settled(-10, under, track);
    const hiding = track.solids.filter((s) => hidesCar(s, rig, under));
    expect(hiding.map((s) => s.kind)).toContain('deck');
    expect(hiding.some((s) => s.blocksCamera)).toBe(false);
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

    const sky = aimPoint(settled(15), 0, [me], flat, tuning);
    expect(Math.hypot(sky.x, sky.y - cam.pivotHeight, sky.z)).toBeCloseTo(60, 5);
  });
});
