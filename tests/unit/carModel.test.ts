import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Logger } from '@babylonjs/core/Misc/logger';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DEG, wrapAngle } from '../../src/game/math';
import { launch } from '../../src/game/moves';
import { FRONT_WHEEL_ANGLE, GHOST, type BodyFrame } from '../../src/render/carBody';
import { ModelBody, buildCarModel, type CarModel } from '../../src/render/carModel';
import { CarShadows } from '../../src/render/carShadows';
import { CarView } from '../../src/render/carView';
import { paneOf } from '../../src/render/glass';
import { readGlb, type GlbPart } from '../../src/render/glb';
import { createMaterials, type Materials } from '../../src/render/materials';
import { ATTACK, DEFENSE, FAN, MOVE, TRAP } from '../../src/game/tuning';
import { Stage, flat, tuning } from './helpers';
import { files } from './modelFiles';

// [M9] in design/systems/car-models.md: the game moves the parts of a model as their names say. No picture is drawn
// here: the engine only does the sums, which is enough to ask every part where it is.

Logger.LogLevels = Logger.WarningLogLevel | Logger.ErrorLogLevel; // not the greeting of the engine
const scene = new Scene(new NullEngine());
const materials: Materials = createMaterials(scene);
let toilet: CarModel;
let toaster: CarModel;
let lavabo: CarModel;
let washer: CarModel;
let board: CarModel;
let mixer: CarModel;
let fridge: CarModel;
beforeAll(async () => {
  [toilet, toaster, lavabo, washer, board, mixer, fridge] = await Promise.all(['toilet', 'toaster', 'lavabo', 'washingMachine', 'choppingBoard', 'blender', 'refrigerator']
    .map((id) => buildCarModel(id, readGlb(files.get(id)!), scene, materials)));
});

const REST: BodyFrame = { steer: 0, rolled: 0, aimYaw: 0, aimPitch: 0, recoil: 0, toss: 0, closed: 0, drum: 0, blade: 0, look: 'paint', armed: true, far: false, dt: 1 / 60 };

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
      barrels.forEach((barrel, i) => near(place('gun', [barrel.x, barrel.y, barrel.z]), body.muzzles(aimYaw, aimPitch)[i], `barrel ${i} at ${aimYaw}, ${aimPitch}`));
    }
    // And that is where a player expects them: to the right when aiming right, higher when aiming up.
    show({});
    const [ahead, ...more] = body.muzzles(0, 0);
    const turret = place('turret');
    expect(more).toEqual([]); // there is one barrel, so every shot leaves that
    expect(body.muzzles(90 * DEG, 0)[0][0] - turret[0]).toBeGreaterThan(1);
    expect(body.muzzles(0, 20 * DEG)[0][1]).toBeGreaterThan(ahead[1] + 0.3);
    expect(body.thrower(0, 0)).toBeNull(); // the trap leaves it too
  });

  it('[M9] Lavabo fires from the cannons that can point where its player aims, and throws from the gun on its nose', () => {
    const { body, place, show } = car(lavabo);
    const tip = (name: string, gun: string) => {
      const { x, y, z } = lavabo.parts.find((p) => p.name === name)!;
      return place(gun, [x, y, z]);
    };
    for (const [aim, guns] of [[0, ['r', 'l']], [-15, ['r', 'l']], [180, ['r', 'l']], [90, ['r']], [140, ['r']], [-90, ['l']], [-60, ['l']]] as const) {
      const { body: fresh, place: at, show: draw } = car(lavabo); // one that has not turned from somewhere else
      draw({ aimYaw: aim * DEG, aimPitch: 0.1 });
      const tips = fresh.muzzles(aim * DEG, 0.1);
      expect(tips, `aiming ${aim}°`).toHaveLength(guns.length);
      guns.forEach((side, i) => {
        const { x, y, z } = lavabo.parts.find((p) => p.name === (side === 'r' ? 'muzzle.0' : 'muzzle.1'))!;
        near(at(`gun.${side}`, [x, y, z]), tips[i], `gun.${side} aiming ${aim}°`);
      });
      fresh.dispose();
    }
    show({ aimYaw: 0.4, aimPitch: 0.2 });
    near(tip('muzzle.trap', 'gun.nose'), body.thrower(0.4, 0.2)!);
  });

  it('[M9] a turret with the car in its way swings to the other end of its reach instead of jumping there', () => {
    const { part, show } = car(lavabo);
    const right = () => part('turret.r').rotation.y / DEG;
    show({ aimYaw: 90 * DEG });
    expect(right()).toBeCloseTo(90, 6);
    // Now its player aims to the left, where only the other cannon can point.
    let last = right();
    for (let i = 0; i < 30; i++) {
      show({ aimYaw: -80 * DEG });
      expect(right()).toBeLessThan(last);
      expect(right()).toBeGreaterThan(-20);
      if (i === 0) expect(right()).toBeGreaterThan(50);
      last = right();
    }
    expect(right()).toBeLessThan(-19);
    // Past the point across from its middle, the other end is nearer: it goes all the way round on its own side.
    show({ aimYaw: -100 * DEG });
    expect(right()).toBeGreaterThan(-20);
    expect(right()).toBeLessThan(60);
    for (let i = 0; i < 60; i++) show({ aimYaw: -100 * DEG });
    expect(right()).toBeCloseTo(200, 0);
    // Back in its reach it catches up, and then it is exactly where its player aims, however fast that changes.
    for (let i = 0; i < 40; i++) show({ aimYaw: 120 * DEG });
    expect(right()).toBeCloseTo(120, 6);
    for (const aim of [30, 170, -10, 85]) {
      show({ aimYaw: aim * DEG });
      expect(right()).toBeCloseTo(aim, 6);
    }
  });

  it('[M9] of several guns only those jump back that fired', () => {
    const { part, show } = car(lavabo);
    const guns = ['gun.r', 'gun.l', 'gun.nose'];
    const moved = (frame: Partial<BodyFrame>) => {
      show({ ...frame, recoil: 0, toss: 0 });
      const still = guns.map((name) => part(name).position.z);
      show(frame);
      return guns.map((name, i) => still[i] - part(name).position.z > 0.1);
    };
    expect(moved({ recoil: 1 })).toEqual([true, true, false]);
    expect(moved({ aimYaw: 90 * DEG, recoil: 1 })).toEqual([true, false, false]);
    expect(moved({ aimYaw: -90 * DEG, recoil: 1 })).toEqual([false, true, false]);
    expect(moved({ toss: 1 })).toEqual([false, false, true]);
    // With something giant on the roof the cannons make room. The gun for the trap is still needed.
    show({ armed: false });
    expect(['turret.r', 'turret.l', 'turret.nose'].map((name) => part(name).isEnabled())).toEqual([false, false, true]);
    // A car with one gun throws with that.
    const other = car(toilet);
    other.show({});
    const before = other.place('gun')[2];
    other.show({ toss: 1 });
    expect(before - other.place('gun')[2]).toBeCloseTo(0.22, 4);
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

  it('[M9] a shot tips a crane up instead, because sliding back it would come off its shaft', () => {
    const { body, place, show } = car(toaster);
    const { x, y, z, extras } = toaster.parts.find((p) => p.name === 'muzzle.0')!;
    expect(extras).toEqual({});
    const toast = () => place('gun', [x, y, z]);
    for (const [aimYaw, aimPitch] of [[0, 0], [90 * DEG, 0], [-2, 0.2]]) {
      show({ aimYaw, aimPitch });
      const [shaft, still] = [place('gun'), toast()];
      near(still, body.muzzles(aimYaw, aimPitch)[0]);
      show({ aimYaw, aimPitch, recoil: 1 });
      near(place('gun'), shaft);
      // Ten degrees, 1.6 m from the shaft.
      expect(toast()[1] - still[1]).toBeGreaterThan(0.2);
      expect(toast()[1] - still[1]).toBeLessThan(0.35);
      show({ aimYaw, aimPitch, recoil: 0.5 });
      expect(toast()[1] - still[1]).toBeGreaterThan(0.1);
      show({ aimYaw, aimPitch });
      near(toast(), still);
    }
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
      const radius = toilet.parts.find((p) => p.name === name)!.extras.radius!;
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

  it('[M9] the drum of Máy Giặt goes round its own middle, and that is where its whirlwind comes from', () => {
    const { body, place, show } = car(washer);
    show({});
    const hub = place('drum');
    near(body.mouth!, hub);
    expect(hub[2]).toBeGreaterThan(0.8); // in its front
    near(place('drum', [0.4, 0, 0]), [hub[0] + 0.4, hub[1], hub[2]]);
    show({ drum: 90 * DEG });
    near(place('drum'), hub);
    near(place('drum', [0.4, 0, 0]), [hub[0], hub[1] + 0.4, hub[2]]);
    expect(car(toilet).body.mouth).toBeNull();
  });

  it('[M9] the knife of Thớt swings around its shaft, to the right and to the left', () => {
    const { place, show } = car(board);
    show({});
    const shaft = place('blade');
    for (const angle of [0, 40, 70, -70]) {
      show({ blade: angle * DEG });
      near(place('blade'), shaft, `${angle}°`);
      near(place('blade', [0, 0, 1]), [shaft[0] + Math.sin(angle * DEG), shaft[1], shaft[2] + Math.cos(angle * DEG)], `${angle}°`);
    }
  });

  it('[M9] a car with no gun that can point where its player aims shoots from its roof', () => {
    const { body } = car(mixer);
    // The jar is behind the gun of Máy Xay.
    const [ahead] = body.muzzles(0, 0);
    expect(ahead[2]).toBeGreaterThan(1);
    expect(ahead[1]).toBeLessThan(body.roof - 0.5);
    expect(body.muzzles(119 * DEG, 0)[0][1]).toBeLessThan(body.roof - 0.5);
    for (const aim of [121, 180, -150]) expect(body.muzzles(aim * DEG, 0.1), `${aim}°`).toEqual([[0, body.roof, 0]]);
  });

  it('[M9] Thớt has no gun at all: its knives come from the two lamps beside its driver, wherever its player aims', () => {
    const { body } = car(board);
    const sides = body.muzzles(0, 0);
    expect(sides).toHaveLength(2);
    expect(sides[0][0] + sides[1][0]).toBeCloseTo(0, 0);
    expect(Math.abs(sides[0][0])).toBeGreaterThan(0.7);
    for (const [aimYaw, aimPitch] of [[0.3, 0.1], [2, -0.2], [-3, 0.4]]) expect(body.muzzles(aimYaw, aimPitch)).toEqual(sides);
    expect(body.thrower(0.3, 0.1)).toBeNull(); // what opens its trap leaves them too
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

  it('[M14] a window is a pane of the glass that all cars share: see-through from both sides, with streaks of light and no black line, and it stays as it is when the car is hit or far away', () => {
    const { chassis, body, meshes, part, show } = car(fridge);
    const pane = part('glass') as Mesh;
    expect(pane.parent).toBe(chassis);
    expect(pane.material).toBe(materials.glass);
    expect(pane.isVisible).toBe(true);
    // What it is made of shows whatever is behind it, from inside the cab as well, and never hides what is drawn after it.
    expect(materials.glass.needAlphaBlendingForMesh(pane)).toBe(true);
    expect(materials.glass.backFaceCulling).toBe(false);
    expect(materials.glass.disableDepthWrite).toBe(true);
    expect(materials.glass.disableLighting).toBe(true);
    expect(pane.hasVertexAlpha).toBe(true);
    // The pane with its streaks, and nothing more: no second skin around it for a black line.
    const glb = readGlb(files.get('refrigerator')!);
    const made = paneOf(glb.meshes[glb.parts.find((p) => p.name === 'glass')!.mesh]);
    expect(pane.getTotalVertices()).toBe(made.positions.length / 3);
    expect(pane.getTotalIndices()).toBe(made.indices.length);
    expect(made.indices.length).toBeGreaterThan(made.plain);
    const colours = pane.getVerticesData('color')!;
    expect(colours.length).toBe(made.colors.length);
    expect(Math.max(...colours.filter((_, i) => i % 4 === 3))).toBeLessThan(0.7); // nothing of it is solid
    const drawn = () => pane.subMeshes.reduce((sum, s) => sum + s.indexCount, 0);
    expect(drawn()).toBe(made.indices.length);
    // Hit, and far from the camera: the body turns white and thins out, the glass does neither.
    show({ look: 'white', far: true });
    expect(part('body').material).toBe(materials.white);
    expect((part('body') as Mesh).subMeshes[0].indexStart).toBeGreaterThan(0);
    expect(pane.material).toBe(materials.glass);
    expect(drawn()).toBe(made.indices.length);
    expect(pane.subMeshes[0].indexStart).toBe(0);
    show({});
    expect(part('body').material).toBe(fridge.material);
    // Everything else of the car is painted with its picture, as before.
    for (const mesh of meshes()) expect(mesh.material, mesh.name).toBe(mesh === pane ? materials.glass : fridge.material);
    // The model keeps one pane to make copies of, hidden like its other meshes, and a car takes its own along when it goes.
    const kept = fridge.meshes.filter((m) => m.material === materials.glass);
    expect(kept).toHaveLength(1);
    expect(kept[0].isVisible).toBe(false);
    expect(kept[0].hasVertexAlpha).toBe(true);
    body.dispose();
    expect(pane.isDisposed()).toBe(true);
    expect(kept[0].isDisposed()).toBe(false);
    // A car without a window has nothing made of glass.
    expect(toilet.meshes.some((m) => m.material === materials.glass)).toBe(false);
  });

  it('[M13] far away it is drawn with half the triangles, all but the wheels, and nothing else about it changes', () => {
    for (const model of [toilet, toaster, lavabo, washer, board, mixer]) {
      const { meshes, body, show } = car(model);
      /** How many triangles each of its meshes is drawn with. */
      const drawn = () => meshes().map((m) => (m.isAnInstance ? (m as InstancedMesh).sourceMesh : (m as Mesh)).subMeshes.reduce((sum, s) => sum + s.indexCount / 3, 0));
      const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
      show({});
      const [near, tips] = [drawn(), body.muzzles(0.4, 0.1)];
      expect(sum(near)).toBeLessThanOrEqual(15_000); // the budget of the brief for one car, its outline included
      show({ far: true, look: 'white' });
      const far = drawn();
      meshes().forEach((m, i) => (m.isAnInstance ? expect(far[i], m.name).toBe(near[i]) : expect(far[i], m.name).toBeLessThanOrEqual(near[i])));
      expect(sum(far)).toBeLessThan(0.56 * sum(near));
      expect(body.muzzles(0.4, 0.1)).toEqual(tips);
      // Another car of the same kind, close by, does not notice.
      const other = car(model);
      other.show({});
      expect(sum(drawn())).toBe(sum(far));
      expect(sum(other.meshes().filter((m) => !m.isAnInstance).map((m) => (m as Mesh).subMeshes[0].indexCount / 3))).toBe(sum(near.filter((_, i) => !meshes()[i].isAnInstance)));
      show({});
      expect(drawn()).toEqual(near);
    }
  });

  it('[M13] the switch is 14 m from the camera, and 1.5 m closer on the way back, so a car on the edge does not flicker', () => {
    const view = new CarView(0, tuning.cars.findIndex((c) => c.id === 'toilet'), tuning, '#ff8a3d', { wheel: new Mesh('wheel', scene), shadows: new CarShadows(scene, flat) }, scene, materials, new Map([['toilet', toilet]]));
    const now = new Stage([[tuning.cars.findIndex((c) => c.id === 'toilet'), 0, 0]]).car(0);
    const body = () => scene.getTransformNodeByName('chassis0')!.getChildMeshes().find((m) => m.name === 'body') as Mesh;
    /** Is it drawn the light way, for a camera this many metres away? */
    const far = (metres: number) => {
      view.update(now, now, now, 1 / 60, flat, tuning, { x: now.x, y: now.y + 0.6 * metres, z: now.z - 0.8 * metres });
      return body().subMeshes[0].indexStart > 0;
    };
    expect([6, 13.9, 14.1, 60, 14.1, 12.6, 12.4, 13.9, 14.1].map(far)).toEqual([false, false, true, true, true, true, false, false, true]);
    view.dispose();
  });

  let seen: CarView | null = null;
  afterEach(() => {
    seen?.dispose(); // or the next test would find the car of this one
    seen = null;
  });
  /** A car as the game draws it, standing on open ground and seen from close by, and the parts of it that tests look at. It has been drawn for `first` seconds. */
  function shown(id: string, model?: CarModel, first = 0.1) {
    const models = new Map(model ? [[id, model]] : []);
    const view = new CarView(0, tuning.cars.findIndex((c) => c.id === id), tuning, '#ff8a3d', { wheel: new Mesh('wheel', scene), shadows: new CarShadows(scene, flat) }, scene, materials, models);
    seen = view;
    const stage = new Stage([[tuning.cars.findIndex((c) => c.id === id), 3, -2, 0.5]]);
    const now = stage.car(0);
    const frames = (seconds: number, each = () => undefined as void) => {
      for (let i = 0; i < Math.round(seconds * 60); i++) {
        view.update(now, now, now, 1 / 60, flat, tuning, { x: now.x, y: 5, z: now.z - 5 });
        each();
      }
    };
    frames(first);
    const chassis = scene.getTransformNodeByName('chassis0')!;
    const root = chassis.parent as TransformNode;
    const part = (name: string) => root.getChildMeshes(false).find((m) => m.name === name)!;
    return { stage, view, now, frames, root, chassis, part };
  }
  it.each([['toilet', toilet], ['washingMachine', washer], ['pan', undefined]] as const)('[N9] %s has its guns, exhausts and drum before it is drawn for the first time: whoever comes into a match may meet it in the middle of a skill', (id, model) => {
    const { view, now, frames } = shown(id, model, 0);
    const all = () => ({ roof: view.roof, muzzles: view.muzzles(now), vents: view.vents(now), mouth: view.mouth(now) });
    const before = all();
    expect(before.muzzles.length).toBeGreaterThan(0);
    expect(before.vents.length).toBeGreaterThan(0);
    expect(before.roof).toBeGreaterThan(1);
    frames(1 / 60);
    expect(all()).toEqual(before);
  });

  const effect = (kind: 'rush' | 'launch') => ({ kind, time: 600, amount: 0 });

  it('[M9] Máy Xay spins like a top while it rushes, 2.4 times a second, points its gun where its player aims whenever it can, and ends looking ahead', () => {
    const { view, now, frames, root, part } = shown('blender', mixer);
    const yaw = () => root.rotation.y - 0.5;
    expect(yaw()).toBeCloseTo(0, 6);
    const tips = view.muzzles(now);
    now.effects = [effect('rush')];
    frames(0.5);
    expect(yaw() / (2 * Math.PI)).toBeCloseTo(1.2, 1);
    // Its gun covers two thirds of the way round. It swings over the rest, and has caught up when its nose is ahead again.
    const off: number[] = [];
    frames(1, () => {
      if (Math.abs(wrapAngle(yaw())) < 30 * DEG) off.push(Math.abs(wrapAngle(part('turret').rotation.y + yaw())) / DEG);
    });
    expect(off.length).toBeGreaterThan(8);
    expect(Math.max(...off)).toBeLessThan(25);
    now.effects = [];
    frames(1 / 60);
    expect(yaw()).toBeGreaterThan(1.2 * 2 * Math.PI); // no jump back to where it looks
    frames(0.5);
    expect(yaw()).toBeCloseTo(0, 6);
    expect(view.muzzles(now)).toEqual(tips);
  });

  it('[M9] Máy Giặt and Thớt are out of sight while they rush: a ball and a knife are drawn in their place', () => {
    for (const [id, model] of [['washingMachine', washer], ['choppingBoard', board], ['blender', mixer], ['toilet', toilet]] as const) {
      const { now, frames, root } = shown(id, model);
      expect(root.isEnabled(), id).toBe(true);
      now.effects = [effect('rush')];
      frames(1 / 60);
      expect(root.isEnabled(), id).toBe(id === 'blender' || id === 'toilet');
      now.effects = [];
      frames(1 / 60);
      expect(root.isEnabled(), id).toBe(true);
      seen?.dispose();
    }
  });

  it.each([['toilet', true], ['toaster', false]] as const)('[M15] %s: a car that hides is not there for anybody else, and casts no shadow, but for the moment after a hit, when all of it lights up', (id, modelled) => {
    const model = modelled ? toilet : undefined;
    const shadows: unknown[] = [];
    const parts = { wheel: new Mesh('wheel', scene), shadows: { add: (shadow: unknown) => shadows.push(shadow) } as unknown as CarShadows };
    const view = new CarView(0, tuning.cars.findIndex((c) => c.id === id), tuning, '#ff8a3d', parts, scene, materials, new Map(model ? [[id, model]] : []));
    seen = view;
    const now = new Stage([[tuning.cars.findIndex((c) => c.id === id), 3, -2, 0.5]]).car(0);
    const root = scene.getTransformNodeByName('chassis0')!.parent as TransformNode;
    const draw = (own = false) => {
      shadows.length = 0;
      view.update(now, now, now, 1 / 60, flat, tuning, { x: now.x, y: 5, z: now.z - 5 }, own ? { aim: { yaw: 0, pitch: 0 } } : undefined);
    };
    const body = () => root.getChildMeshes(false).filter((m) => !m.name.startsWith('wheel') && !m.name.startsWith('glass'));
    const paint = model ? model.material : materials.paint;
    draw();
    expect([root.isEnabled(), shadows.length]).toEqual([true, 1]);
    now.effects = [{ kind: 'cloak', time: 600, amount: 0 }];
    draw();
    expect([root.isEnabled(), shadows.length]).toEqual([false, 0]);
    // Something hits it: there it is, white from end to end, for a quarter of a second.
    view.hit();
    let lit = 0;
    for (; lit < 60; lit++) {
      draw();
      if (!root.isEnabled()) break;
      for (const mesh of body()) expect(mesh.material, mesh.name).toBe(materials.white);
    }
    expect(lit).toBe(15);
    // When it shows again it is itself.
    now.effects = [];
    draw();
    expect([root.isEnabled(), shadows.length]).toEqual([true, 1]);
    for (const mesh of body()) expect(mesh.material, mesh.name).toBe(paint);
    // One that is out is not hidden: its wreck falls as ever.
    now.effects = [{ kind: 'cloak', time: 600, amount: 0 }];
    Object.assign(now, { alive: false });
    view.sink();
    draw();
    expect(root.isEnabled()).toBe(true);
  });

  it('[M15] what its own driver sees of a car that hides is less than half of it, and enough to know where it is', () => {
    expect(GHOST).toBeLessThan(0.5);
    expect(GHOST).toBeGreaterThan(0.2);
  });

  it.each([['toilet', true], ['toaster', false]] as const)('[M15] %s: its own driver sees through it: only its outside, without wheels, and back to paint when it shows again', (id, modelled) => {
    const model = modelled ? toilet : undefined;
    const { view, now, root } = shown(id, model);
    const draw = () => view.update(now, now, now, 1 / 60, flat, tuning, { x: now.x, y: 5, z: now.z - 5 }, { aim: { yaw: 0, pitch: 0 } });
    const wheels = () => root.getChildMeshes(false).filter((m) => m.name.startsWith('wheel'));
    const body = () => root.getChildMeshes(false).filter((m) => !m.name.startsWith('wheel') && !m.name.startsWith('glass'));
    expect(wheels()).toHaveLength(4);
    now.effects = [{ kind: 'cloak', time: 600, amount: 0 }];
    draw();
    expect(root.isEnabled()).toBe(true);
    const ghost = model ? model.ghost : materials.fadedPaint;
    for (const mesh of body()) expect(mesh.material, mesh.name).toBe(ghost);
    expect(ghost.needDepthPrePass).toBe(true); // or the driver and the seats would show through the body
    if (model) expect([model.ghost.alpha, model.ghost.diffuseTexture, model.material.alpha]).toEqual([GHOST, model.material.diffuseTexture, 1]);
    else for (const mesh of body()) expect(mesh.visibility).toBe(GHOST);
    for (const wheel of wheels()) expect(wheel.isVisible, wheel.name).toBe(false);
    // A hit still makes it flash.
    view.hit();
    draw();
    for (const mesh of body()) expect(mesh.material, mesh.name).toBe(materials.white);
    now.effects = [];
    for (let i = 0; i < 10; i++) draw();
    for (const mesh of body()) expect(mesh.material, mesh.name).toBe(model ? model.material : materials.paint);
    for (const mesh of body()) expect(mesh.visibility).toBe(1);
    for (const wheel of wheels()) expect(wheel.isVisible, wheel.name).toBe(true);
  });

  it('[M9] the drum of Máy Giặt turns as long as one of its skills runs, and comes to rest', () => {
    const { now, frames, part } = shown('washingMachine', washer);
    const angle = () => part('drum').rotation.z;
    /** Turns of the drum in so many seconds. */
    const turns = (seconds: number) => {
      let [sum, last] = [0, angle()];
      frames(seconds, () => {
        sum += (angle() - last + 2 * Math.PI) % (2 * Math.PI);
        last = angle();
      });
      return sum / (2 * Math.PI);
    };
    expect(turns(0.5)).toBe(0);
    for (const slot of [ATTACK, TRAP, DEFENSE, MOVE]) {
      now.slots[slot].active = 30;
      expect(turns(1), `slot ${slot}`).toBeGreaterThan(2.3);
      expect(turns(1), `slot ${slot}`).toBeCloseTo(3, 1);
      now.slots[slot].active = 0;
      turns(1.5);
      expect(turns(0.5), `slot ${slot}`).toBeLessThan(0.01);
    }
  });

  it.each(tuning.cars.map(({ id }) => id))('[M9] %s that does nothing is there and stands perfectly still', (id) => {
    const { root, chassis, frames } = shown(id);
    frames(0.3, () => {
      expect(root.isEnabled()).toBe(true);
      expect(root.position.asArray()).toEqual([3, 0, -2]);
      expect([...chassis.position.asArray(), ...chassis.rotation.asArray()].map((v) => v + 0)).toEqual([0, 0, 0, 0, 0, 0]);
    });
  });

  it('[M9] a car trembles while pressure rises in it, more and more, and is quiet as soon as that is let go', () => {
    const { now, frames, chassis } = shown('riceCooker');
    /** How far it is lifted at most, in so much of the way. */
    const shake = (slot: number, strong: number, active: number) => {
      Object.assign(now.slots[slot], { strong, active });
      let most = 0;
      frames(0.4, () => (most = Math.max(most, chassis.position.y)));
      return most;
    };
    for (const [slot, strong] of [[ATTACK, FAN], [MOVE, MOVE]] as const) {
      const [soon, late, after] = [6, 25, 45].map((active) => shake(slot, strong, active));
      expect(soon).toBeGreaterThan(0);
      expect(late).toBeGreaterThan(3 * soon);
      expect(late).toBeLessThan(0.036);
      expect(after).toBe(0);
      now.slots[slot].active = 0;
    }
  });

  it.each(tuning.cars.map(({ id, size }) => [id, size] as const))('[M9] %s, thrown into the air, turns over backwards once, clear of the ground, and comes down on its wheels', (id, { height, length }) => {
    const { stage, view, now, frames, root } = shown(id);
    /** Where a point of the car is: metres up, and on to its nose. */
    const at = (up: number, on: number) => Vector3.TransformCoordinates(new Vector3(0, up, on), root.computeWorldMatrix(true));
    const [exhaust] = view.vents(now);
    launch(now, 1.2, 0, flat, tuning);
    let [turned, last, lowest, ticks] = [0, 0, Infinity, 0];
    while (now.effects.length > 0) {
      stage.run(1);
      frames(1 / 60);
      turned += wrapAngle(last - root.rotation.x);
      last = root.rotation.x;
      if (++ticks === 18) expect(at(height / 2, length / 2).y).toBeGreaterThan(at(height / 2, -length / 2).y + 0.8 * length); // nose first
      lowest = Math.min(lowest, ...[0, height].flatMap((up) => [-0.5, 0.5].map((on) => at(up, on * length).y)));
      // It turns around its middle, and its exhausts turn with it.
      expect(Vector3.Distance(at(height / 2, 0), new Vector3(now.x, now.y + height / 2, now.z))).toBeLessThan(1e-6);
      const { x, y, z } = view.vents(now)[0];
      expect(Vector3.Distance(new Vector3(x, y, z), at(height / 2, 0))).toBeCloseTo(Math.hypot(exhaust.x - 3, exhaust.y - height / 2, exhaust.z + 2), 6);
      if (ticks === 36) expect(y).toBeGreaterThan(now.y + height / 2); // upside down
    }
    expect(ticks).toBeGreaterThan(65);
    expect(turned).toBeCloseTo(2 * Math.PI, 1);
    expect(lowest).toBeGreaterThan(-0.02);
    frames(0.1);
    expect(at(0, 0).y).toBeCloseTo(0, 2);
    expect(at(height, 0).y).toBeCloseTo(height, 2);
    // Nothing is left of it that would make the car turn over once more.
    frames(0.5);
    expect(root.rotation.x).toBeCloseTo(0, 3);
    expect(view.vents(now)[0]).toEqual(exhaust);
  });

  it('[M9] thrown up onto something higher it comes down sooner, and is on its wheels in no time', () => {
    const { now, frames, root } = shown('toilet');
    const turned = () => Math.abs(wrapAngle(root.rotation.x)) / DEG;
    for (const held of [false, true]) {
      const thrown = { ...effect('launch'), time: 72 };
      Object.assign(now, { effects: [thrown], grounded: false });
      frames(0.4);
      expect(turned()).toBeCloseTo(120, -1);
      Object.assign(now, { effects: held ? [thrown] : [], grounded: true });
      frames(0.25);
      expect(turned()).toBeLessThan(1);
      now.effects = [];
      frames(0.5);
      expect(turned()).toBeLessThan(1);
    }
  });

  it.each([['blender', 'rush'], ['riceCooker', 'launch']] as const)('[M9] what is stuck to %s stays where it is on its body, whatever %s does to the car', (id, kind) => {
    const { view, now, frames, chassis } = shown(id);
    const stuck = new Vector3(0.4, 1.7, -0.7);
    const before = view.spot(now, [0.4, 1.7, -0.7]);
    now.effects = [{ ...effect(kind), time: 72 }];
    now.grounded = kind !== 'launch';
    frames(0.35);
    const { x, y, z } = view.spot(now, [0.4, 1.7, -0.7]);
    expect(Vector3.Distance(new Vector3(x, y, z), Vector3.TransformCoordinates(stuck, chassis.computeWorldMatrix(true)))).toBeLessThan(0.01);
    expect(Math.hypot(x - before.x, y - before.y, z - before.z)).toBeGreaterThan(0.3);
    expect(wrapAngle(view.heading(now) - now.yaw) !== 0).toBe(kind === 'rush');
  });

  it('[M9] a car whose model could not be loaded is a box on four wheels that stand on the ground, roll and steer', () => {
    const { now, frames, part } = shown('toaster');
    const wheels = [0, 1, 2, 3].map((i) => part(`wheel${i}`));
    for (const wheel of wheels) expect(wheel.position.y).toBeCloseTo(wheel.scaling.x / 2, 9);
    Object.assign(now, { vx: 6 * Math.sin(now.yaw), vz: 6 * Math.cos(now.yaw), steer: 1 });
    frames(1 / 60);
    for (const wheel of wheels) expect(wheel.rotation.x).toBeCloseTo(0.1 / wheel.position.y, 6);
    expect(wheels.map((w) => w.rotation.y)).toEqual([FRONT_WHEEL_ANGLE, FRONT_WHEEL_ANGLE, 0, 0]);
  });

  it('[M9] the knife is drawn back, cuts across, and goes home, from the left and from the right in turn', () => {
    const { view, frames, part } = shown('choppingBoard', board);
    const swing = () => {
      const at: number[] = [];
      frames(0.6, () => at.push(part('blade').rotation.y / DEG));
      return at;
    };
    expect(swing().every((angle) => angle === 0)).toBe(true);
    const sides = [0, 1, 2].map(() => {
      const from = view.cut();
      const at = swing().map((angle) => from * angle); // as if it always began on the left
      expect(Math.min(...at)).toBeLessThan(-60);
      expect(Math.max(...at)).toBeCloseTo(70, 6);
      const [back, across] = [at.indexOf(Math.min(...at)), at.indexOf(Math.max(...at))];
      expect(back).toBeLessThan(4); // it answers the button at once
      expect(across - back).toBeGreaterThan(4);
      expect(across).toBeLessThan(12);
      expect(at[at.length - 1]).toBeCloseTo(0, 6);
      return from;
    });
    expect(sides).toEqual([-1, 1, -1]);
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
  const still = { mesh: -1, yaw: 0, scale: 1, extras: {} };
  const parts: GlbPart[] = [
    { ...still, name: 'body', parent: -1, x: 0, y: 0, z: 0, mesh: 0 },
    { ...still, name: 'turret.back', parent: -1, x: 0.5, y: 2, z: -1, mesh: 0, yaw: Math.PI, scale: 0.5 },
    { ...still, name: 'gun.back', parent: 1, x: 0.2, y: 0.4, z: 0.6, mesh: 0 },
    { ...still, name: 'muzzle.back', parent: 2, x: 0.1, y: 0.05, z: 1.5 },
    { ...still, name: 'fin', parent: 0, x: 1, y: 1, z: 1, mesh: 0, yaw: 30 * DEG, scale: 2 },
    { ...still, name: 'muzzle.last', parent: 2, x: -0.1, y: 0.05, z: 1.5 },
  ];

  it('[M9] its barrel still ends where the game says, and every part is as big and as turned as its file says', () => {
    const shape = new Mesh('shape', scene);
    const data = new VertexData();
    data.positions = [0, 0, 0, 1, 0, 0, 0, 1, 0];
    data.indices = [0, 1, 2];
    data.applyToMesh(shape);
    const { body, place, show } = car({ parts, meshes: [shape], near: [3], material: toilet.material, ghost: toilet.ghost, roof: 1 });
    show({});
    // At rest it points backwards, at half the size.
    near(body.muzzles(0, 0)[0], [0.5 - 0.5 * (0.2 + 0.1), 2 + 0.5 * (0.4 + 0.05), -1 - 0.5 * (0.6 + 1.5)], 'at rest');
    for (const [aimYaw, aimPitch] of [[0, 0], [0.9, 0], [0, 0.5], [-1.3, 0.3], [2.5, -0.25]]) {
      show({ aimYaw, aimPitch });
      near(place('gun.back', [0.1, 0.05, 1.5]), body.muzzles(aimYaw, aimPitch)[0], `at ${aimYaw}, ${aimPitch}`);
    }
    // It has a second barrel next to the first.
    const [first, second, ...more] = body.muzzles(0, 0);
    near(second, [first[0] + 0.5 * 0.2, first[1], first[2]], 'the second barrel');
    expect(more).toEqual([]);
    // A part that only sits there is turned and scaled too: its right side is twice as far out, 30° towards the back.
    near(place('fin', [1, 0, 0]), [1 + 2 * Math.cos(30 * DEG), 1, 1 - 2 * Math.sin(30 * DEG)], 'fin');
  });
});
