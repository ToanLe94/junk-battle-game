import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Logger } from '@babylonjs/core/Misc/logger';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEG } from '../../src/game/math';
import { FRONT_WHEEL_ANGLE, type BodyFrame } from '../../src/render/carBody';
import { ModelBody, buildCarModel, type CarModel } from '../../src/render/carModel';
import { readGlb, type GlbPart } from '../../src/render/glb';
import { createMaterials, type Materials } from '../../src/render/materials';
import { files } from './modelFiles';

// [M9] in design/systems/car-models.md: the game moves the parts of a model as their names say. No picture is drawn
// here: the engine only does the sums, which is enough to ask every part where it is.

Logger.LogLevels = Logger.WarningLogLevel | Logger.ErrorLogLevel; // not the greeting of the engine
const scene = new Scene(new NullEngine());
const materials: Materials = createMaterials(scene);
let toilet: CarModel;
beforeAll(async () => {
  toilet = await buildCarModel('toilet', readGlb(files.get('toilet')!), scene);
});

const REST: BodyFrame = { steer: 0, rolled: 0, aimYaw: 0, aimPitch: 0, recoil: 0, closed: 0, look: 'paint', armed: true };

/** A car of its own, standing at the middle of the arena with its nose along +z. */
function car(model: CarModel) {
  const root = new TransformNode('root', scene);
  const chassis = new TransformNode('chassis', scene);
  chassis.parent = root;
  const body = new ModelBody(model, root, chassis, materials);
  const meshes = () => root.getChildMeshes(false);
  const part = (name: string): AbstractMesh => {
    const found = meshes().filter((m) => m.name === name);
    expect(found, name).toHaveLength(1);
    return found[0];
  };
  /** Where a point of a part is in the arena. `at` is in metres from the middle of the part. */
  const place = (name: string, at: [number, number, number] = [0, 0, 0]): number[] =>
    Vector3.TransformCoordinates(new Vector3(...at), part(name).computeWorldMatrix(true)).asArray();
  /** The lowest and highest corner of a part in the arena, black line included. */
  const box = (name: string) => {
    const mesh = part(name);
    mesh.computeWorldMatrix(true);
    const { minimumWorld: low, maximumWorld: high } = mesh.getBoundingInfo().boundingBox;
    return { low: low.asArray(), high: high.asArray() };
  };
  return { root, chassis, body, meshes, part, place, box, show: (frame: Partial<BodyFrame>) => body.show({ ...REST, ...frame }) };
}

const near = (got: number[], wanted: number[], what = '') => got.forEach((v, k) => expect(v, `${what} [${k}]`).toBeCloseTo(wanted[k], 4));

describe('a car built from a model', () => {
  it('[M9] has one mesh for each part that has a shape, wheels on the ground and the rest on the body', () => {
    const { root, chassis, meshes, part } = car(toilet);
    const shaped = toilet.parts.filter((p) => p.mesh >= 0);
    expect(meshes().map((m) => m.name).sort()).toEqual(shaped.map((p) => p.name).sort());
    for (const p of shaped) {
      const mesh = part(p.name);
      expect(mesh.isVisible, p.name).toBe(true);
      // Wheels do not lean and squash with the body. Guns turn with their turret.
      const holder = p.parent >= 0 ? part(toilet.parts[p.parent].name) : p.name.startsWith('wheel') ? root : chassis;
      expect(mesh.parent, p.name).toBe(holder);
    }
    expect(toilet.meshes.every((m) => !m.isVisible)).toBe(true);
  });

  it('[M9] the barrels end where the game says, wherever the guns point', () => {
    const { body, place, show } = car(toilet);
    const barrels = toilet.parts.filter((p) => p.name.startsWith('muzzle'));
    expect(barrels).toHaveLength(1);
    for (const [aimYaw, aimPitch] of [[0, 0], [0.7, 0], [-2.2, 0], [0, 0.4], [0, -0.3], [1.1, 0.35], [-0.6, -0.2], [Math.PI, 0.25]]) {
      show({ aimYaw, aimPitch });
      barrels.forEach((barrel, i) => near(place('gun', [barrel.x, barrel.y, barrel.z]), body.muzzle(i, aimYaw, aimPitch), `barrel ${i} at ${aimYaw}, ${aimPitch}`));
    }
    // And that is where a player expects them: to the right when aiming right, higher when aiming up.
    show({});
    const ahead = body.muzzle(0, 0, 0);
    const turret = place('turret');
    expect(body.muzzle(0, 90 * DEG, 0)[0] - turret[0]).toBeGreaterThan(1);
    expect(body.muzzle(0, 0, 20 * DEG)[1]).toBeGreaterThan(ahead[1] + 0.3);
    expect(body.muzzle(1, 0, 0)).toEqual(ahead); // there is one barrel, so every shot leaves that
  });

  it('[M9] a shot kicks the guns back along the barrels, and they hide while something giant is on the roof', () => {
    const { part, place, show } = car(toilet);
    show({ aimYaw: 90 * DEG });
    const before = place('gun');
    show({ aimYaw: 90 * DEG, recoil: 1 });
    const after = place('gun');
    expect(before[0] - after[0]).toBeCloseTo(0.22, 4); // aiming right, back is to the left
    expect(after[2]).toBeCloseTo(before[2], 4);
    expect(part('turret').isEnabled()).toBe(true);
    show({ armed: false });
    expect(part('turret').isEnabled()).toBe(false);
    expect(part('gun').isEnabled()).toBe(false);
    expect(part('body').isEnabled()).toBe(true);
  });

  it('[M9] the lid swings down over the bowl, and the driver ducks under it', () => {
    const { part, place, box, show } = car(toilet);
    show({});
    const open = box('lid');
    const seat = place('driver');
    expect(part('driver').isEnabled()).toBe(true);
    show({ closed: 0.5 });
    expect(place('driver')[1]).toBeLessThan(seat[1] - 0.3);
    expect(part('driver').isEnabled()).toBe(true);
    show({ closed: 1 });
    const shut = box('lid');
    expect(part('driver').isEnabled()).toBe(false);
    // Open it stands up behind the driver. Shut it lies flat, forward over where the driver sat.
    const [height, reach] = [(b: typeof open) => b.high[1] - b.low[1], (b: typeof open) => b.high[2] - b.low[2]];
    expect(height(open)).toBeGreaterThan(2 * reach(open));
    expect(reach(shut)).toBeGreaterThan(2 * height(shut));
    expect(open.high[2]).toBeLessThan(seat[2]);
    expect(shut.high[2]).toBeGreaterThan(seat[2]);
    expect(shut.high[1]).toBeLessThan(open.high[1] - 0.3);
    show({ closed: 0 });
    near(box('lid').high, open.high, 'open again');
    near(place('driver'), seat);
  });

  it('[M9] all four wheels roll forwards when the car does, and the front ones steer', () => {
    const { part, place, show } = car(toilet);
    const names = ['wheel.fl', 'wheel.fr', 'wheel.rl', 'wheel.rr'];
    /** Which way the spot points that was on top of a wheel when the car was built. */
    const top = (name: string) => {
      const [hub, spot] = [place(name), place(name, [0, 1, 0])];
      return spot.map((v, k) => v - hub[k]);
    };
    show({});
    for (const name of names) expect(top(name)[2], name).toBeCloseTo(0, 6);
    show({ rolled: 0.1 });
    for (const name of names) {
      const radius = toilet.parts.find((p) => p.name === name)!.extras.radius;
      const [, up, forward] = top(name);
      expect(Math.atan2(forward, up), name).toBeCloseTo(0.1 / radius, 4); // the top of a wheel goes forwards
    }
    // Steering right turns the noses of the front wheels to the right, and leaves the rear ones alone.
    const nose = (name: string) => {
      const [hub, spot] = [place(name), place(name, [0, 0, Math.cos(part(name).rotation.y) > 0 ? 1 : -1])];
      return Math.atan2(spot[0] - hub[0], spot[2] - hub[2]);
    };
    show({ steer: 0 });
    const straight = names.map(nose);
    show({ steer: 1 });
    names.forEach((name, i) => expect(nose(name) - straight[i], name).toBeCloseTo(name[6] === 'f' ? FRONT_WHEEL_ANGLE : 0, 1));
  });

  it('[M9] turns white when hit, all but the wheels, and back again', () => {
    const { meshes, part, show } = car(toilet);
    const wheels = meshes().filter((m) => m.name.startsWith('wheel'));
    const rest = meshes().filter((m) => !m.name.startsWith('wheel'));
    expect(wheels).toHaveLength(4);
    show({ look: 'white' });
    for (const mesh of rest) expect(mesh.material, mesh.name).toBe(materials.white);
    for (const wheel of wheels) expect(wheel.material, wheel.name).toBe(toilet.material); // they share one with every other wheel
    show({ look: 'paint' });
    for (const mesh of rest) expect(mesh.material, mesh.name).toBe(toilet.material);
    for (const wheel of wheels) expect(wheel.isEnabled(), wheel.name).toBe(true);
    expect(part('body').material).toBe(toilet.material);
  });

  it('[M9] takes all its meshes along when it goes, and leaves the model for the next car', () => {
    const before = scene.meshes.length;
    const { body, meshes } = car(toilet);
    expect(scene.meshes.length).toBe(before + meshes().length);
    body.dispose();
    expect(scene.meshes.length).toBe(before);
    expect(toilet.meshes.every((m) => !m.isDisposed())).toBe(true);
  });

  it('[M9] the height of the roof is that of the body, not of the guns above it', () => {
    const { body, box, show } = car(toilet);
    show({});
    const line = Math.max(...['body', 'lid', 'driver'].map((name) => box(name).high[1])) - body.roof;
    expect(line).toBeGreaterThan(0.01); // the black line around the top is not counted
    expect(line).toBeLessThan(0.04);
    expect(box('gun').high[1]).toBeGreaterThan(body.roof + 0.3);
  });
});

describe('a model with turned and scaled parts', () => {
  // A second turret that is the first one turned around and half its size, as the bake tool makes them with "like".
  const flat = { mesh: -1, yaw: 0, scale: 1, extras: {} };
  const parts: GlbPart[] = [
    { ...flat, name: 'body', parent: -1, x: 0, y: 0, z: 0, mesh: 0 },
    { ...flat, name: 'turret.back', parent: -1, x: 0.5, y: 2, z: -1, mesh: 0, yaw: Math.PI, scale: 0.5 },
    { ...flat, name: 'gun.back', parent: 1, x: 0.2, y: 0.4, z: 0.6, mesh: 0 },
    { ...flat, name: 'muzzle.back', parent: 2, x: 0.1, y: 0.05, z: 1.5 },
    { ...flat, name: 'fin', parent: 0, x: 1, y: 1, z: 1, mesh: 0, yaw: 30 * DEG, scale: 2 },
    { ...flat, name: 'muzzle.last', parent: 2, x: -0.1, y: 0.05, z: 1.5 },
  ];

  it('[M9] its barrel still ends where the game says, and every part is as big and as turned as its file says', () => {
    const shape = new Mesh('shape', scene);
    const data = new VertexData();
    data.positions = [0, 0, 0, 1, 0, 0, 0, 1, 0];
    data.indices = [0, 1, 2];
    data.applyToMesh(shape);
    const { body, place, show } = car({ parts, meshes: [shape], material: toilet.material, roof: 1 });
    show({});
    // At rest it points backwards, at half the size.
    near(body.muzzle(0, 0, 0), [0.5 - 0.5 * (0.2 + 0.1), 2 + 0.5 * (0.4 + 0.05), -1 - 0.5 * (0.6 + 1.5)], 'at rest');
    for (const [aimYaw, aimPitch] of [[0, 0], [0.9, 0], [0, 0.5], [-1.3, 0.3], [2.5, -0.25]]) {
      show({ aimYaw, aimPitch });
      near(place('gun.back', [0.1, 0.05, 1.5]), body.muzzle(0, aimYaw, aimPitch), `at ${aimYaw}, ${aimPitch}`);
    }
    // It has a second barrel next to the first. They fire in turns.
    const [first, second, third] = [0, 1, 2].map((shot) => body.muzzle(shot, 0, 0));
    near(second, [first[0] + 0.5 * 0.2, first[1], first[2]], 'the second barrel');
    near(third, first, 'the third shot');
    // A part that only sits there is turned and scaled too: its right side is twice as far out, 30° towards the back.
    near(place('fin', [1, 0, 0]), [1 + 2 * Math.cos(30 * DEG), 1, 1 - 2 * Math.sin(30 * DEG)], 'fin');
  });
});
