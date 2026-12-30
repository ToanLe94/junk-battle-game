import { describe, expect, it } from 'vitest';
import cameraJson from '../../data/camera.json' with { type: 'json' };
import { readGlb, type Extras, type Glb, type GlbMesh, type GlbPart } from '../../src/render/glb';
import { withOutline } from '../../src/render/outline';
import { DEG } from '../../src/game/math';
import { feetOf, liftOf, muzzlesOf, onTurret, placeOf, reaches, roleOf, throwerOf, turnOf, ventsOf } from '../../src/render/rig';
import { bakeCar, edgesOf, settleOn, split } from '../../tools/bake-car.mjs';
import { clearance, spots } from './clearance';
import { tuning } from './helpers';
import { files, guests, rigs, sources } from './modelFiles';

// [M1] and so on are the acceptance criteria in design/systems/car-models.md, section 9.

const ids = [...files.keys()];
const models = new Map<string, Glb>(ids.map((id) => [id, readGlb(files.get(id)!)]));
const each = (check: (id: string, glb: Glb) => void) => () => models.forEach((glb, id) => check(id, glb));
const triangles = (glb: Glb, part: GlbPart) => (part.mesh < 0 ? 0 : glb.meshes[part.mesh].indices.length / 3);

/** Every corner of a model where it is when the car stands still, in metres from where the car stands. */
function corners(glb: Glb): [number, number, number][] {
  return glb.parts.flatMap((part, i) => {
    if (part.mesh < 0) return [];
    const [x, y, z] = placeOf(glb.parts, i, 0, 0);
    const { positions } = glb.meshes[part.mesh];
    const turned = Math.cos(part.yaw); // 1, or -1 for a part that is turned around
    return Array.from({ length: positions.length / 3 }, (_, k): [number, number, number] =>
      [x + positions[3 * k] * part.scale * turned, y + positions[3 * k + 1] * part.scale, z + positions[3 * k + 2] * part.scale * turned]);
  });
}

type Point = [x: number, y: number, z: number];

const listed = (numbers: Float32Array): Point[] => Array.from({ length: numbers.length / 3 }, (_, i) => [...numbers.subarray(3 * i, 3 * i + 3)] as Point);
const pointsOf = ({ positions }: GlbMesh): Point[] => listed(positions);

/** Which way the end of a gun looks, in degrees up and to the right: the plane that fits the corners of its last 5 cm best. */
function endOf(points: Point[]): number[] {
  const front = Math.max(...points.map((p) => p[2]));
  const rim = points.filter((p) => p[2] > front - 0.05);
  const mean = [0, 1, 2].map((k) => rim.reduce((sum, p) => sum + p[k], 0) / rim.length);
  const sum = (i: number, j: number) => rim.reduce((all, p) => all + (p[i] - mean[i]) * (p[j] - mean[j]), 0);
  const [xx, xy, yy, xz, yz] = [sum(0, 0), sum(0, 1), sum(1, 1), sum(0, 2), sum(1, 2)];
  const all = xx * yy - xy * xy;
  return [(xz * xy - yz * xx) / all, (yz * xy - xz * yy) / all].map((v) => Math.atan(v) / DEG);
}

/** Which way the longest loose piece of a gun runs, in degrees up and to the right: the line through the middle of its slices. */
function lineOf({ positions, indices }: GlbMesh): number[] {
  const spot = (i: number) => [0, 1, 2].map((k) => Math.round(positions[3 * i + k] * 1000)).join();
  // Triangles with a corner in the same place hang together: every place points on to another of its piece, the last to itself.
  const next = new Map<string, string>();
  const last = (a: string): string => {
    while (next.has(a) && next.get(a) !== a) a = next.get(a)!;
    return a;
  };
  for (let t = 0; t < indices.length; t += 3) for (const c of [1, 2]) next.set(last(spot(indices[t + c])), last(spot(indices[t])));
  const pieces = new Map<string, number[]>();
  for (let t = 0; t < indices.length; t += 3) {
    const piece = last(spot(indices[t]));
    if (!pieces.has(piece)) pieces.set(piece, []);
    pieces.get(piece)!.push(...indices.subarray(t, t + 3));
  }
  const ends = (list: number[]) => [Math.min, Math.max].map((pick) => list.reduce((far, i) => pick(far, positions[3 * i + 2]), positions[3 * list[0] + 2]));
  const length = (list: number[]) => ends(list)[1] - ends(list)[0];
  const longest = [...pieces.values()].reduce((a, b) => (length(b) > length(a) ? b : a));
  const surface = listed(spots({ positions, indices: Uint32Array.from(longest) } as GlbMesh, 0.01));
  const [from, to] = ends(longest);
  const SLICES = 14;
  return [1, 0].map((k) => {
    const middles = Array.from({ length: SLICES }, (_, i): [along: number, middle: number] => {
      const [a, b] = [i, i + 1].map((n) => from + ((to - from) * n) / SLICES);
      const slice = surface.filter((p) => p[2] >= a && p[2] <= b).map((p) => p[k]);
      return [(a + b) / 2, (slice.reduce((x, y) => Math.min(x, y)) + slice.reduce((x, y) => Math.max(x, y))) / 2];
    });
    const [mean, level] = [0, 1].map((n) => middles.reduce((sum, m) => sum + m[n], 0) / SLICES);
    return Math.atan(middles.reduce((sum, m) => sum + (m[0] - mean) * (m[1] - level), 0) / middles.reduce((sum, m) => sum + (m[0] - mean) ** 2, 0)) / DEG;
  });
}

const steps = (from: number, to: number, step: number) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

/** Width and height of a JPEG picture. */
function pictureSize(bytes: Uint8Array): [number, number] {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 2; at < bytes.length; at += 2 + data.getUint16(at + 2)) {
    const marker = data.getUint8(at + 1);
    if (marker >= 0xc0 && marker <= 0xc2) return [data.getUint16(at + 7), data.getUint16(at + 5)];
  }
  throw new Error('not a JPEG picture');
}

describe('car models', () => {
  it('[M1] there is one for every car, and every one has a rig and a source', () => {
    expect([...ids].sort()).toEqual(tuning.cars.map((c) => c.id).sort());
    expect([...rigs.keys()].sort()).toEqual([...ids].sort());
    expect([...sources.keys()].sort()).toEqual([...ids].sort());
  });

  it('[M1] are what their source and their rig give: nobody forgot to bake', async () => {
    for (const id of ids) {
      const { size } = tuning.cars.find((c) => c.id === id)!;
      const expected = files.get(id)!;
      const { file } = await bakeCar(sources.get(id)!, rigs.get(id), size, guests.get(id));
      expect(file.length, id).toBe(expected.length);
      expect(file.every((byte, i) => byte === expected[i]), id).toBe(true);
    }
  });

  it('[M2] stay in budget: 7500 triangles before the outline, one picture of 1024 pixels, 1 MB', each((id, glb) => {
    const drawn = glb.parts.reduce((sum, part) => sum + triangles(glb, part), 0);
    expect(drawn, id).toBeLessThanOrEqual(7500);
    expect(glb.image.type).toBe('image/jpeg');
    expect(Math.max(...pictureSize(glb.image.bytes)), id).toBeLessThanOrEqual(1024);
    expect(files.get(id)!.length, id).toBeLessThan(1024 * 1024);
  }));

  it('[M3] are as big as their car allows in the pose of the design: one of the three sizes fits exactly', async () => {
    // Laid level, a gun can make the car lower than that.
    for (const id of ids) {
      const { size } = tuning.cars.find((c) => c.id === id)!;
      const [width, height, length] = (await bakeCar(sources.get(id)!, rigs.get(id), size, guests.get(id))).size;
      expect(Math.max(width / size.width, height / size.height, length / size.length), id).toBeCloseTo(1, 6);
    }
  });

  it('[M3] stand on the ground in the middle, inside the size of their car', each((id, glb) => {
    const { size } = tuning.cars.find((c) => c.id === id)!;
    const all = corners(glb);
    const span = (k: number) => [Math.min(...all.map((p) => p[k])), Math.max(...all.map((p) => p[k]))];
    const [[left, right], [bottom, top], [back, front]] = [span(0), span(1), span(2)];
    expect(Math.abs(bottom), id).toBeLessThan(0.01);
    expect(Math.abs(left + right), id).toBeLessThan(0.02);
    expect(Math.abs(back + front), id).toBeLessThan(0.02);
    expect(right - left, id).toBeLessThanOrEqual(size.width + 0.001);
    expect(top, id).toBeLessThanOrEqual(size.height + 0.001);
    expect(front - back, id).toBeLessThanOrEqual(size.length + 0.001);
    // And not much smaller either, wherever the gun is.
    expect(Math.max((right - left) / size.width, top / size.height, (front - back) / size.length), id).toBeGreaterThan(0.95);
  }));

  it('[M3] never reach the line of sight of the camera, not even with their guns straight up', each((id, glb) => {
    // The crosshair looks through a point this high above the middle of the car, whatever the player sets it to.
    const sight = cameraJson.camera.knobs.pivotHeight.min;
    glb.parts.forEach((part, i) => {
      if (roleOf(part) !== 'gun') return;
      const { positions } = glb.meshes[part.mesh];
      const reach = Math.max(...Array.from({ length: positions.length / 3 }, (_, k) => Math.hypot(positions[3 * k + 1], positions[3 * k + 2])));
      expect(placeOf(glb.parts, i, 0, 0)[1] + reach * part.scale, `${id}: ${part.name}`).toBeLessThan(sight - 0.25);
    });
  }));

  it('[M4] have a body and four wheels, each with its radius, at the four corners', each((id, glb) => {
    expect(glb.parts.filter((p) => p.name === 'body' && p.mesh >= 0), id).toHaveLength(1);
    const wheels = glb.parts.filter((p) => roleOf(p) === 'wheel');
    expect(wheels.map((w) => w.name).sort(), id).toEqual(['wheel.fl', 'wheel.fr', 'wheel.rl', 'wheel.rr']);
    for (const wheel of wheels) {
      const [, end, side] = /wheel\.(.)(.)$/.exec(wheel.name)!;
      expect(Math.sign(wheel.x), wheel.name).toBe(side === 'l' ? -1 : 1);
      expect(Math.sign(wheel.z), wheel.name).toBe(end === 'f' ? 1 : -1);
      // It stands on the ground: its middle is as high as it is big.
      const radius = wheel.extras.radius!;
      expect(radius, wheel.name).toBeGreaterThan(0.25);
      expect(Math.abs(wheel.y - radius), wheel.name).toBeLessThan(0.03);
      // And it is round, not half a wheel: it reaches as far to the front and to the back as up and down.
      const { positions } = glb.meshes[wheel.mesh];
      const reach = (k: number, side: number) => Math.max(...positions.filter((_, i) => i % 3 === k).map((v) => v * side)) * wheel.scale;
      for (const k of [1, 2]) for (const side of [-1, 1]) expect(Math.abs(reach(k, side) / radius - 1), wheel.name).toBeLessThan(0.05);
      expect(wheel.parent).toBe(-1);
    }
    // The game knows them in this order: whatever holds a wheel goes there.
    const order = ['fl', 'fr', 'rl', 'rr'].map((name) => wheels.find((w) => w.name === `wheel.${name}`)!);
    expect(feetOf(glb.parts), id).toEqual(order.map(({ x, z, extras }) => ({ x, z, r: extras.radius })));
    // Both wheels of an axle look outwards: one of them is the other turned around.
    for (const end of ['f', 'r']) {
      const [l, r] = ['l', 'r'].map((side) => wheels.find((w) => w.name === `wheel.${end}${side}`)!);
      expect(Math.abs(Math.cos(l.yaw) + Math.cos(r.yaw)), id).toBeLessThan(1e-6);
    }
  }));

  it('[M4] guns hang on turrets and lie level, barrels end ahead of them, and a lid knows how far it swings', each((id, glb) => {
    const { parts } = glb;
    const armed = parts.some((part) => roleOf(part) === 'turret'); // Thớt is not: it throws its knives
    parts.forEach((part, i) => {
      expect(part.parent, part.name).toBeLessThan(i);
      if (roleOf(part) === 'gun') {
        expect(roleOf(parts[part.parent]), part.name).toBe('turret');
        // The game turns and lifts a gun by as much as its player aims. So at rest it has to look straight ahead, at the horizon.
        // Handles, valves and what it is loaded with throw off the one or the other measure. A gun that is askew is so in both.
        const mesh = glb.meshes[part.mesh];
        const [end, line] = [endOf(pointsOf(mesh)), lineOf(mesh)];
        for (const k of [0, 1]) expect(Math.min(Math.abs(end[k]), Math.abs(line[k])), `${id}: ${part.name} ${['up', 'right'][k]}`).toBeLessThan(1.5);
      }
      if (roleOf(part) === 'muzzle' && i !== throwerOf(parts)) expect(onTurret(part, parts), part.name).toBe(armed);
      if (roleOf(part) === 'lid') expect(part.extras.swing, id).toBeGreaterThan(45);
      if (roleOf(part) === 'driver') expect(parts.some((p) => roleOf(p) === 'lid'), id).toBe(true);
    });
    expect(armed, id).toBe(id !== 'choppingBoard');
    if (armed) for (const muzzle of muzzlesOf(parts)) {
      const turret = parts.findIndex((p, i) => roleOf(p) === 'turret' && onTurret(parts[muzzle], parts) && placeOf(parts, i, 0, 0)[2] < placeOf(parts, muzzle, 0, 0)[2]);
      expect(turret, parts[muzzle].name).toBeGreaterThanOrEqual(0);
    }
  }));

  it.each([['Bồn Cầu', 'toilet'], ['Lò Nướng Bánh', 'toaster'], ['Tủ Lạnh', 'refrigerator'], ['Lò Vi Sóng', 'microwave'], ['Nồi Cơm Điện', 'riceCooker']])('[M5] %s: one barrel, in the middle, that turns with the turret and rises with the gun', (_, id) => {
    const { parts } = models.get(id)!;
    const barrels = muzzlesOf(parts);
    expect(barrels).toHaveLength(1);
    const [barrel] = barrels;
    const ahead = placeOf(parts, barrel, 0, 0);
    expect(Math.abs(ahead[0])).toBeLessThan(0.05);
    expect(ahead[1]).toBeGreaterThan(2.5);
    expect(ahead[1]).toBeLessThan(3.3);

    const turret = placeOf(parts, parts.findIndex((p) => p.name === 'turret'), 0, 0);
    const reach = (p: number[]) => Math.hypot(p[0] - turret[0], p[2] - turret[2]);
    // Turned to the right, the barrel is to the right of the turret, as far from it as before.
    const up = 0.5;
    const lifted = placeOf(parts, barrel, 0, up);
    const toRight = placeOf(parts, barrel, Math.PI / 2, up);
    expect(toRight[0] - turret[0]).toBeGreaterThan(0.6);
    expect(reach(toRight)).toBeCloseTo(reach(lifted), 6);
    expect(toRight[1]).toBeCloseTo(lifted[1], 6);
    // Turned around, it is behind.
    expect(placeOf(parts, barrel, Math.PI, 0)[2]).toBeLessThan(turret[2] - 0.6);
    // Lifted, it is higher and less far out.
    expect(lifted[1]).toBeGreaterThan(ahead[1] + 0.35);
    expect(lifted[2]).toBeLessThan(ahead[2]);
    expect(lifted[0]).toBeCloseTo(ahead[0], 6);
  });

  it('[M5] Bồn Cầu: the gun never touches the helmet of the driver it lies over, however far down its player aims', () => {
    const { parts, meshes } = models.get('toilet')!;
    const [gun, driver] = ['gun', 'driver'].map((name) => parts.findIndex((p) => p.name === name));
    const CELL = 0.02; // a coarser one mixes up what is next to each other on the round helmet
    const cell = (x: number, z: number) => `${Math.round(x / CELL)},${Math.round(z / CELL)}`;
    /** The highest point of the driver above every spot of the car. */
    const tops = new Map<string, number>();
    const [seatX, seatY, seatZ] = placeOf(parts, driver, 0, 0);
    for (const [x, y, z] of listed(spots(meshes[parts[driver].mesh], CELL / 2))) {
      const at = cell(seatX + x, seatZ + z);
      tops.set(at, Math.max(tops.get(at) ?? 0, seatY + y));
    }
    const steel = listed(spots(meshes[parts[gun].mesh], 2 * CELL));
    /** Metres of air between the two, where one is above the other. */
    const air = (yaw: number, pitch: number) => {
      const marked = [...parts, ...steel.map(([x, y, z]): GlbPart => ({ name: 'spot', parent: gun, x, y, z, yaw: 0, scale: 1, mesh: -1, extras: {} }))];
      return Math.min(...steel.map((_, i) => {
        const [x, y, z] = placeOf(marked, parts.length + i, yaw * DEG, pitch * DEG);
        return y - (tops.get(cell(x, z)) ?? -Infinity);
      }));
    };
    // Aiming is a matter of the camera, and this is the furthest it can be set to look down.
    const down = cameraJson.camera.knobs.pitchMin.min;
    let least = Infinity;
    for (let yaw = -180; yaw < 180; yaw += 4) least = Math.min(least, air(yaw, down));
    // Room for the black line around both of them.
    expect(least).toBeGreaterThan(0.05);
    expect(least).toBeLessThan(0.2); // it does lie over the driver: this looked at the right place
  });

  it('[M5] Bồn Cầu: nothing that turns with the gun hangs down the tank, where it would come loose', () => {
    // The design has a hose from the gun to the back of the tank. It came off as soon as the gun turned.
    const { parts, meshes } = models.get('toilet')!;
    const i = parts.findIndex((p) => p.name === 'turret');
    const lowest = Math.min(...meshes[parts[i].mesh].positions.filter((_, k) => k % 3 === 1));
    expect(lowest).toBeGreaterThan(-0.15);
  });

  it('[M5] Bồn Cầu: one heap of poo, in the hopper on the gun, and a lid that is white all over', () => {
    const { parts, meshes } = models.get('toilet')!;
    const top = (name: string) => {
      const i = parts.findIndex((p) => p.name === name);
      const { positions } = meshes[parts[i].mesh];
      const highest = Math.max(...positions.filter((_, k) => k % 3 === 1));
      const at = positions.findIndex((v, k) => k % 3 === 1 && v === highest);
      const [x, y] = placeOf(parts, i, 0, 0);
      return { x: x + positions[at - 1], y: y + highest };
    };
    // It is the highest thing on the car: nothing else comes near its tip.
    expect(Math.abs(top('turret').x)).toBeLessThan(0.1);
    for (const name of ['body', 'gun', 'lid', 'driver']) expect(top(name).y, name).toBeLessThan(top('turret').y - 0.2);
    // Tripo painted a shadow on both sides of the lid. It has the one colour of clean china now.
    const { uvs } = meshes[parts.find((p) => p.name === 'lid')!.mesh];
    for (let i = 0; i < uvs.length; i++) expect(uvs[i]).toBe(uvs[i % 2]);
  });
});

describe('the guns of Lavabo, Chảo and Tủ Lạnh', () => {
  const [lavabo, pan] = ['lavabo', 'pan'].map((id) => models.get(id)!);
  const place = ({ parts }: Glb, name: string, yaw = 0, pitch = 0) => placeOf(parts, parts.findIndex((p) => p.name === name), yaw * DEG, pitch * DEG);
  const { pitchMin, pitchMax } = cameraJson.camera.knobs;
  const aims = [pitchMin.min, -20, -8, 0, pitchMax.value];

  it('[M5] Lavabo has a cannon on each side, one the mirror image of the other, and a gun on its nose for the trap', () => {
    const { parts } = lavabo;
    expect(muzzlesOf(parts).map((i) => parts[i].name)).toEqual(['muzzle.0', 'muzzle.1']);
    expect(parts[throwerOf(parts)].name).toBe('muzzle.trap');
    const [right, left, nose] = ['muzzle.0', 'muzzle.1', 'muzzle.trap'].map((name) => place(lavabo, name));
    expect(right[0]).toBeGreaterThan(0.8);
    [-right[0], right[1], right[2]].forEach((v, k) => expect(left[k]).toBeCloseTo(v, 2));
    expect(Math.abs(nose[0])).toBeLessThan(0.05);
    expect(nose[2]).toBeGreaterThan(1);
    // The other cars throw it with the gun they have.
    for (const other of ['toilet', 'toaster', 'pan', 'refrigerator']) expect(throwerOf(models.get(other)!.parts), other).toBe(-1);
  });

  it('[M5] each cannon of Lavabo turns away from the car on its own side, and both can fire at what is ahead or behind', () => {
    const { parts } = lavabo;
    const [r, l] = muzzlesOf(parts);
    const able = (yaw: number) => [reaches(parts, r, yaw * DEG), reaches(parts, l, yaw * DEG)];
    for (const yaw of [0, 15, -15, 180, 170, -170, 360]) expect(able(yaw), `${yaw}°`).toEqual([true, true]);
    for (const yaw of [30, 90, 150, -210]) expect(able(yaw), `${yaw}°`).toEqual([true, false]);
    for (const yaw of [-30, -90, -150, 210]) expect(able(yaw), `${yaw}°`).toEqual([false, true]);
    // Wherever it aims, one of the two can.
    for (const yaw of steps(-180, 180, 5)) expect(able(yaw), `${yaw}°`).toContain(true);
    expect(place(lavabo, 'muzzle.0', 90)[0]).toBeGreaterThan(place(lavabo, 'turret.r')[0] + 0.7);
    expect(place(lavabo, 'muzzle.1', -90)[0]).toBeLessThan(place(lavabo, 'turret.l')[0] - 0.7);
  });

  it('[M5] Chảo has three barrels close together, one above the two others', () => {
    const tips = muzzlesOf(pan.parts).map((i) => placeOf(pan.parts, i, 0, 0));
    expect(tips).toHaveLength(3);
    const [top, left, right] = tips;
    expect(Math.abs(top[0])).toBeLessThan(0.03);
    expect(top[1]).toBeGreaterThan(left[1] + 0.1);
    expect(left[1]).toBeCloseTo(right[1], 3);
    expect(left[0]).toBeLessThan(-0.04);
    expect(right[0]).toBeGreaterThan(0.04);
    for (const tip of tips) expect(tip[2]).toBeCloseTo(top[2], 3);
  });

  it.each([
    ['Lavabo, right', 'lavabo', 'gun.r', steps(-20, 200, 5)], ['Lavabo, left', 'lavabo', 'gun.l', steps(-200, 20, 5)],
    ['Lavabo, nose', 'lavabo', 'gun.nose', steps(-70, 70, 5)], ['Chảo', 'pan', 'gun', steps(-180, 180, 6)], ['Tủ Lạnh', 'refrigerator', 'gun', steps(-180, 180, 6)],
  ])('[M5] %s: the gun never cuts into its own car, wherever its player aims and however far down or up', (_, id, name, yaws) => {
    const { gap, yaw, pitch, at } = clearance(models.get(id)!, name, yaws, aims);
    expect(gap, `aiming ${yaw}° to the right and ${pitch}° up, at ${at.map((v) => v.toFixed(2)).join(', ')}`).toBeGreaterThan(0.012);
  });

  describe('Tủ Lạnh', () => {
    const fridge = models.get('refrigerator')!;
    const { parts } = fridge;
    const [turret, gun] = ['turret', 'gun'].map((name) => parts.findIndex((p) => p.name === name));
    const yoke = fridge.meshes[parts[turret].mesh];
    /** Some of the triangles of the yoke as a mesh of their own: those whose corners pass. */
    const some = (pass: (corners: Point[]) => boolean): GlbMesh => {
      const corner = pointsOf(yoke);
      const kept = [...yoke.indices].filter((_, k, all) => pass([0, 1, 2].map((c) => corner[all[k - (k % 3) + c]])));
      return { ...yoke, indices: Uint32Array.from(kept), far: undefined };
    };

    it('[M5] what turns with its cannon stays over the box behind the cab, all the way round', () => {
      // The plate under the arms is wider than the roof of the cab is long, and the box behind the cab is higher than that
      // roof. Tripo had the yoke so low that it went through the box as soon as it turned. The column in the middle stands
      // on the roof: what swings around is the plate and the arms.
      const swinging = some((corners) => corners.some(([x, , z]) => Math.hypot(x, z) > 0.24));
      expect(swinging.indices.length / 3).toBeGreaterThan(80);
      const meshes = [...fridge.meshes, swinging];
      const car = { ...fridge, meshes, parts: parts.map((p, i) => (i === turret ? { ...p, mesh: meshes.length - 1 } : p)) };
      // All the way round in big steps, and then in small ones where it is narrowest.
      const rough = clearance(car, 'turret', steps(-180, 174, 6), [0], 0.06, 0.015);
      const { gap, yaw, at } = clearance(car, 'turret', steps(rough.yaw - 5, rough.yaw + 5, 1), [0], 0.06, 0.015);
      expect(gap, `turned ${yaw}° to the right, at ${at.map((v) => v.toFixed(2)).join(', ')}`).toBeGreaterThan(0.012);
    });

    it('[M5] dipped as far as it goes, the cannon and the hose under its barrel stay clear of the plate it turns on', () => {
      // The hopper sits between the two arms and touches both: that is what a yoke is. Below their feet are the plate and
      // the column. Seen from the gun they never turn, so here they are a part of the car that stands still.
      const base = some((corners) => corners.every(([, y]) => y < 0.12));
      expect(base.indices.length / 3).toBeGreaterThan(60);
      const meshes = [...fridge.meshes, base];
      const car = { ...fridge, meshes, parts: [...parts, { ...parts[turret], name: 'plate', mesh: meshes.length - 1 }] };
      const { gap, pitch, at } = clearance(car, 'gun', [0], aims, 0.06, 0.015);
      expect(gap, `aiming ${pitch}° up, at ${at.map((v) => v.toFixed(2)).join(', ')}`).toBeGreaterThan(0.012);
      // And that is the lowest it points anywhere: ahead and to both sides its own base is what is in the way.
      expect(liftOf(parts, gun, 0, pitchMin.min * DEG) / DEG).toBeCloseTo(-8, 6);
      for (const yaw of steps(-110, 110, 10)) expect(liftOf(parts, gun, yaw * DEG, pitchMin.min * DEG), `${yaw}°`).toBe(liftOf(parts, gun, 0, pitchMin.min * DEG));
      for (const yaw of steps(120, 240, 10)) expect(liftOf(parts, gun, yaw * DEG, pitchMin.min * DEG), `${yaw}°`).toBeGreaterThan(liftOf(parts, gun, 0, pitchMin.min * DEG));
    });

    it('[M5] its shots leave the middle of the mouth of the barrel, and its cold air the back ends of the two engines', () => {
      const steel = pointsOf(fridge.meshes[parts[gun].mesh]);
      const front = Math.max(...steel.map((p) => p[2]));
      const middleOf = (ring: Point[], k: number) => (Math.min(...ring.map((p) => p[k])) + Math.max(...ring.map((p) => p[k]))) / 2;
      const rim = steel.filter((p) => p[2] > front - 0.02);
      expect(Math.max(...rim.map((p) => p[0])) - Math.min(...rim.map((p) => p[0]))).toBeGreaterThan(0.3); // a wide mouth
      const tip = parts[muzzlesOf(parts)[0]];
      expect(tip.parent).toBe(gun);
      expect(Math.hypot(tip.x - middleOf(rim, 0), tip.y - middleOf(rim, 1))).toBeLessThan(0.03);
      expect(tip.z - front).toBeGreaterThan(0);
      expect(tip.z - front).toBeLessThan(0.05);

      const [left, right, ...more] = ventsOf(parts);
      expect(more).toEqual([]);
      [-right[0], right[1], right[2]].forEach((v, k) => expect(left[k]).toBeCloseTo(v, 2));
      // An engine hangs on each side of the box. Its last corners are the ring around its mouth, and the mark is in the
      // middle of that ring.
      const body = pointsOf(fridge.meshes[parts.find((p) => p.name === 'body')!.mesh]);
      const engine = body.filter(([x, y, z]) => x > 0.8 && y > 1 && z > -1.3 && z < -0.4);
      const back = Math.min(...engine.map((p) => p[2]));
      const ring = engine.filter((p) => p[2] < back + 0.03);
      expect(ring.length).toBeGreaterThan(6);
      expect(Math.abs(right[2] - back)).toBeLessThan(0.03);
      expect(Math.hypot(right[0] - middleOf(ring, 0), right[1] - middleOf(ring, 1))).toBeLessThan(0.06);
    });

    it('[M5] what the longer engine and the hose left on the paint is painted over, in one colour each', () => {
      // Tripo paints a dark patch where two things touch. Three of them were laid bare: on the left wall where the longer
      // engine was, a spot above it where its pipe went in, and a ring on the roof where the hose of the hopper did.
      const mesh = fridge.meshes[parts.find((p) => p.name === 'body')!.mesh];
      const corner = pointsOf(mesh);
      const plain: { middle: Point; area: number }[] = [];
      for (let t = 0; t < mesh.indices.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => mesh.indices[t + k]);
        if (![b, c].every((i) => mesh.uvs[2 * i] === mesh.uvs[2 * a] && mesh.uvs[2 * i + 1] === mesh.uvs[2 * a + 1])) continue;
        const [u, v] = [b, c].map((i) => corner[i].map((n, k) => n - corner[a][k]));
        const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
        plain.push({ middle: [0, 1, 2].map((k) => (corner[a][k] + corner[b][k] + corner[c][k]) / 3) as Point, area });
      }
      const painted = (from: Point, to: Point) => plain.filter(({ middle }) => middle.every((v, k) => v > from[k] && v < to[k])).reduce((sum, p) => sum + p.area, 0);
      // Square metres: 85 by 47 cm on the wall, 12 by 12 cm above it, 25 by 25 cm on the roof.
      expect(painted([-0.8, 1.09, -1.29], [-0.74, 1.59, -0.42])).toBeCloseTo(0.4, 1);
      expect(painted([-0.8, 1.72, -0.67], [-0.74, 1.86, -0.53])).toBeCloseTo(0.0142, 2);
      expect(painted([-0.16, 2.38, -0.45], [0.12, 2.45, -0.17])).toBeCloseTo(0.0615, 2);
      // And nothing else of the body is: the rest keeps the picture Tripo made.
      expect(plain.reduce((sum, p) => sum + p.area, 0)).toBeLessThan(0.5);
    });

    it('[M5] has an engine on each side and an ice tank at each back corner, the left ones the mirror image of the right ones', () => {
      // Tripo made the left side after the picture of the back and the right side after the two pictures of the sides: a
      // longer engine on the left, and no tank behind it.
      const body = pointsOf(fridge.meshes[parts.find((p) => p.name === 'body')!.mesh]);
      const sorted = (points: Point[]) => points.map((p) => p.map((v) => Math.round(v * 1000) / 1000)).sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
      for (const [what, inside, least] of [
        ['engine', ([x, y, z]: Point) => x > 0.8 && y > 1 && z > -1.3 && z < -0.4, 100],
        ['tank', ([x, y, z]: Point) => x > 0.4 && y > 1.05 && z < -1.4, 100],
      ] as const) {
        const [right, left] = [1, -1].map((side) => sorted(body.map(([x, y, z]): Point => [side * x, y, z]).filter(inside)));
        expect(right.length, what).toBeGreaterThan(least);
        expect(left.length, what).toBe(right.length);
        right.forEach((p, i) => p.forEach((v, k) => expect(Math.abs(v - left[i][k]), `${what}, corner ${i}`).toBeLessThan(0.003)));
      }
    });
  });
});

describe('the crane of Lò Nướng Bánh', () => {
  const toaster = models.get('toaster')!;
  const { parts, meshes } = toaster;
  const [body, turret, gun] = ['body', 'turret', 'gun'].map((name) => parts.findIndex((p) => p.name === name));
  const [frame, crane] = [turret, gun].map((i) => pointsOf(meshes[parts[i].mesh]));
  const middle = (values: number[]) => (Math.min(...values) + Math.max(...values)) / 2;

  it('[M5] turns around the middle of its column, and swings on the shaft that goes through its arms', () => {
    const [x, y, z] = placeOf(parts, turret, 0, 0);
    const column = pointsOf(meshes[parts[body].mesh]).filter((p) => p[1] > y - 0.2 && p[1] < y - 0.1 && Math.hypot(p[0] - x, p[2] - z) < 0.3);
    expect(column.length).toBeGreaterThan(20);
    expect(Math.abs(middle(column.map((p) => p[0])) - x)).toBeLessThan(0.01);
    expect(Math.abs(middle(column.map((p) => p[2])) - z)).toBeLessThan(0.01);
    // One tube without a gap, from the roof of the car up to the turret.
    const tube = listed(spots(meshes[parts[body].mesh], 0.04)).filter((p) => Math.hypot(p[0] - x, p[2] - z) < 0.16);
    for (let h = 1.7; h < y - 0.15; h += 0.05) expect(tube.some((p) => p[1] >= h && p[1] < h + 0.05), `column ${h.toFixed(2)} m up`).toBe(true);
    // The shaft belongs to the turret. Out there it is the only thing the turret has.
    const shaft = frame.filter((p) => Math.abs(p[0]) > 0.4);
    expect(shaft.length).toBeGreaterThan(20);
    for (const p of shaft) expect(Math.hypot(p[1] - parts[gun].y, p[2] - parts[gun].z)).toBeLessThan(0.1);
    // Both hoses end on it. So close to the axis they stay on it, however far the crane swings.
    for (const side of [-1, 1]) {
      expect(crane.filter((p) => side * p[0] > 0.24 && side * p[0] < 0.46 && Math.hypot(p[1], p[2]) < 0.1).length, `side ${side}`).toBeGreaterThan(5);
    }
  });

  it('[M5] is the same on both sides, with one slice of toast between its tongs', () => {
    for (const [k, end] of [[1, 1], [1, -1], [2, 1], [2, -1]]) {
      const reach = (side: number) => Math.max(...crane.filter((p) => side * p[0] > 0.13).map((p) => p[k] * end));
      expect(Math.abs(reach(1) - reach(-1)), `${'xyz'[k]} ${end}`).toBeLessThan(0.01);
    }
    // The toast is in the middle, higher and further out than the tips of the tongs, and shots leave right in front of it.
    const slice = crane.filter((p) => Math.abs(p[0]) < 0.13 && p[2] > 0.6);
    const tips = crane.filter((p) => Math.abs(p[0]) > 0.13);
    const [top, front] = [1, 2].map((k) => Math.max(...slice.map((p) => p[k])));
    expect(Math.abs(middle(slice.map((p) => p[0])))).toBeLessThan(0.01);
    expect(top).toBeGreaterThan(Math.max(...tips.map((p) => p[1])) + 0.15);
    expect(front).toBeGreaterThan(Math.max(...tips.map((p) => p[2])) + 0.03);
    const muzzle = parts[muzzlesOf(parts)[0]];
    expect(muzzle.z - front).toBeGreaterThan(0);
    expect(muzzle.z - front).toBeLessThan(0.1);
    expect(muzzle.y).toBeGreaterThan(0.2);
    expect(muzzle.y).toBeLessThan(top - 0.2);
  });

  it('[M5] the car has springs over the wheels on both sides', () => {
    // Their upper ends are the only thing at this height, so close to the sides of the car.
    const ends = (side: number) => pointsOf(meshes[parts[body].mesh]).filter((p) => side * p[0] > 0.67 && side * p[0] < 0.77 && p[1] > 0.78 && p[1] < 0.8);
    expect(ends(1).length).toBeGreaterThan(10);
    for (const [x, y, z] of ends(1)) expect(ends(-1).some((p) => Math.hypot(p[0] + x, p[1] - y, p[2] - z) < 0.002)).toBe(true);
  });

  it('[M5] never touches the driver, the lever or its column, wherever its player aims and however far down or up', () => {
    const { pitchMin, pitchMax } = cameraJson.camera.knobs;
    // Room for the black line around both, as far down and up as the camera can be set to look.
    for (const pitch of [pitchMin.min, 0, pitchMax.max]) {
      const { gap } = clearance(toaster, 'gun', steps(-180, 180, 6), [pitch], 0.12, 0.06);
      expect(gap, `aiming ${pitch}°`).toBeGreaterThan(0.06);
      expect(gap, `aiming ${pitch}°`).toBeLessThan(0.12); // it does swing over the driver: this looked at the right place
    }
    // Nor does it stay higher than it has to over the driver, or it would not point at what its player aims at.
    expect(clearance(toaster, 'gun', steps(-34, 34, 6), [pitchMin.min], 0.12, 0.06).gap).toBeLessThan(0.12);
    // The usual limit with the kick of a shot on top is less than that.
    expect(pitchMax.value + parts[gun].extras.kick!).toBeLessThanOrEqual(pitchMax.max);
  });
});

describe('a gun with something in its way', () => {
  const part = (name: string, extras: Extras): GlbPart => ({ name, parent: -1, x: 0, y: 0, z: 0, yaw: 0, scale: 1, mesh: -1, extras });
  const lift = (extras: Extras, yaw: number, pitch: number, turret: Extras = {}) => liftOf([part('turret', turret), { ...part('gun', extras), parent: 0 }], 1, yaw * DEG, pitch * DEG) / DEG;

  it('[M9] stays up as far as its file says for the side it is turned to', () => {
    // Over the head of its driver it stays 3 degrees up, and from 16 degrees aside on it comes down degree by degree.
    const over: Extras = { floor: [[16, 3], [59, -40]] };
    for (const [yaw, down] of [[0, 3], [10, 3], [16, 3], [17, 2], [-17, 2], [30, -11], [-30, -11], [45, -26], [180, -35]]) {
      expect(lift(over, yaw, -35), `turned by ${yaw}`).toBeCloseTo(down, 6);
    }
    // Aiming higher than that is up to the player, and a full turn makes no difference.
    expect(lift(over, 0, 3.5)).toBeCloseTo(3.5, 6);
    expect(lift(over, 30, 0)).toBeCloseTo(0, 6);
    expect(lift(over, 350, -35)).toBeCloseTo(3, 6);
    expect(lift(over, -330, -35)).toBeCloseTo(-11, 6);
    // One point alone is the same limit all the way round, and with more of them it goes up and down between them.
    for (const yaw of [0, 80, 180]) expect(lift({ floor: [[40, -20]] }, yaw, -35)).toBeCloseTo(-20, 6);
    const roof: Extras = { floor: [[0, -9], [100, -4], [140, 12]] };
    for (const [yaw, down] of [[0, -9], [50, -6.5], [100, -4], [-120, 4], [140, 12], [180, 12]]) expect(lift(roof, yaw, -35), `turned by ${yaw}`).toBeCloseTo(down, 6);
  });

  it('[M9] on a turret with a reach, the limit counts from where that starts to where it ends', () => {
    // A cannon on the right side of a car: only turned inwards, over the car, does it have to stay up.
    const inwards: Extras = { floor: [[-20, -4], [0, -40]] };
    const reach: Extras = { reach: [-20, 200] };
    for (const [yaw, down] of [[-20, -4], [-10, -22], [0, -35], [20, -35], [180, -35], [-170, -35], [-60, -4], [-120, -35]]) {
      expect(lift(inwards, yaw, -35, reach), `turned by ${yaw}`).toBeCloseTo(down, 6);
    }
  });

  it('[M9] any other gun goes where its player aims', () => {
    for (const pitch of [-35, -3, 0, 15]) expect(lift({}, 0, pitch)).toBeCloseTo(pitch, 6);
  });

  it('[M9] a turret with the car beside it stops at the nearer end of its reach, and says that it is not there', () => {
    const right = part('turret', { reach: [-20, 200] });
    const left = part('turret', { reach: [-200, 20] });
    const turn = (turret: GlbPart, yaw: number) => {
      const { yaw: to, there } = turnOf(turret, yaw * DEG);
      return [Math.round((to / DEG) * 1000) / 1000, there];
    };
    for (const yaw of [-20, 0, 90, 180, 200]) expect(turn(right, yaw), `${yaw}°`).toEqual([yaw, true]);
    for (const [yaw, to] of [[-30, -20], [-89, -20], [-91, 200], [-150, 200], [230, 200]]) expect(turn(right, yaw), `${yaw}°`).toEqual([to, false]);
    // The same way of aiming with a full turn on top is the same place, and the numbers go on where they left off behind the car.
    expect(turn(right, -170)).toEqual([190, true]);
    expect(turn(right, 360 + 90)).toEqual([90, true]);
    expect(turn(left, 170)).toEqual([-190, true]);
    expect(turn(left, 90 - 1)).toEqual([20, false]);
    expect(turn(left, 90 + 1)).toEqual([-200, false]);
    // Any other turret turns all the way round.
    for (const yaw of [-179, 0, 90, 400]) expect(turn(part('turret', {}), yaw)).toEqual([yaw, true]);
  });
});

describe.each([
  // How big he is next to the one in Bồn Cầu, how far down from the top he is the same corner for corner, and of how many corners that is.
  ['Tủ Lạnh: the driver of Bồn Cầu', 'refrigerator', [0.6, 0.75], 0.42, 300],
  ['Lò Vi Sóng: his head, on the body it had', 'microwave', [0.7, 0.8], 0.55, 350],
] as const)('a guest, a part that another car has better: %s', (_, id, [least, most], down, corners) => {
  // See `guest` in the rig, and tools/guest.mjs.
  const rig = rigs.get(id) as { guest: { size: number; at: Point; triangles: number }; parts: unknown[] };
  const { size } = tuning.cars.find((c) => c.id === id)!;
  /** The car with its guest as a part of its own. */
  const apart = async () => {
    const { file, scale } = await bakeCar(sources.get(id)!, { ...rig, guest: { ...rig.guest, part: 'guest' }, parts: [...rig.parts, { name: 'guest' }] }, size, guests.get(id));
    return { scale, glb: readGlb(file) };
  };
  const spanOf = (points: Point[]) => [0, 1, 2].map((k) => Math.max(...points.map((p) => p[k])) - Math.min(...points.map((p) => p[k])));

  it('[M16] only a car whose rig says so has one, and neither the rig nor the file is without the other', async () => {
    expect([...guests.keys()]).toEqual([...rigs.entries()].filter(([, r]) => (r as typeof rig).guest).map(([name]) => name));
    expect([...guests.keys()].sort()).toEqual(['microwave', 'refrigerator']);
    await expect(bakeCar(sources.get(id)!, rig, size)).rejects.toThrow('there is no file of it');
    await expect(bakeCar(sources.get(id)!, { ...rig, guest: undefined }, size, guests.get(id))).rejects.toThrow('does not say where it sits');
  });

  it('[M16] is the one of Bồn Cầu, only smaller: the whole head, and of the rest what can be seen', async () => {
    const { glb } = await apart();
    const mesh = glb.meshes[glb.parts.find((p) => p.name === 'guest')!.mesh];
    const toilet = models.get('toilet')!;
    const donor = toilet.meshes[toilet.parts.find((p) => p.name === 'driver')!.mesh];
    expect(mesh.indices.length / 3).toBeLessThanOrEqual(rig.guest.triangles);
    // From a metre to what he measures here: the two cars are not baked at the same scale.
    const [here, there] = [spanOf(pointsOf(mesh)), spanOf(pointsOf(donor))];
    const ratio = here[0] / there[0];
    expect(ratio).toBeGreaterThan(least);
    expect(ratio).toBeLessThan(most);
    // Helmet, goggles and face, corner for corner. Both are measured from the top of the helmet.
    const head = (m: GlbMesh, by: number) => {
      const top = Math.max(...pointsOf(m).map((p) => p[1]));
      const points = pointsOf(m).filter((p) => (p[1] - top) * by > -down);
      const [middle, front] = [(Math.max(...points.map((p) => p[0])) + Math.min(...points.map((p) => p[0]))) / 2, Math.max(...points.map((p) => p[2]))];
      return points.map((p): Point => [(p[0] - middle) * by, (p[1] - top) * by, (p[2] - front) * by]);
    };
    const [mine, his] = [head(mesh, 1), head(donor, ratio)];
    expect(mine.length).toBeGreaterThan(corners);
    const far = mine.map((p) => Math.min(...his.map((q) => Math.hypot(...p.map((v, k) => v - q[k])))));
    expect(Math.max(...far)).toBeLessThan(0.01);
  });

  it('[M16] uses a place of the picture that nothing else of the car uses', async () => {
    const { glb } = await apart();
    const SIDE = 1024;
    /** The pixels under the triangles of these parts. */
    const pixels = (names: string[]) => {
      const map = new Uint8Array(SIDE * SIDE);
      for (const part of glb.parts) {
        if (part.mesh < 0 || !names.includes(part.name)) continue;
        const { uvs, indices } = glb.meshes[part.mesh];
        for (let t = 0; t < indices.length; t += 3) {
          const [a, b, c] = [0, 1, 2].map((k) => [uvs[2 * indices[t + k]] * SIDE, uvs[2 * indices[t + k] + 1] * SIDE]);
          const whole = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
          if (Math.abs(whole) < 1e-9) continue;
          for (let y = Math.floor(Math.min(a[1], b[1], c[1])); y <= Math.max(a[1], b[1], c[1]); y++) for (let x = Math.floor(Math.min(a[0], b[0], c[0])); x <= Math.max(a[0], b[0], c[0]); x++) {
            const [px, py] = [x + 0.5, y + 0.5];
            const v = ((px - a[0]) * (c[1] - a[1]) - (py - a[1]) * (c[0] - a[0])) / whole;
            const w = ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / whole;
            if (v >= 0 && w >= 0 && v + w <= 1) map[y * SIDE + x] = 1;
          }
        }
      }
      return map;
    };
    const [guest, others] = [pixels(['guest']), pixels(glb.parts.map((p) => p.name).filter((name) => name !== 'guest'))];
    const count = (map: Uint8Array) => map.reduce((sum, v) => sum + v, 0);
    expect(count(guest)).toBeGreaterThan(10_000);
    expect(count(others)).toBeGreaterThan(300_000);
    expect(count(guest.map((v, i) => v & others[i]))).toBe(0);
  });
});

describe('the driver of Lò Vi Sóng', () => {
  const rig = rigs.get('microwave') as { guest: { at: Point; size: number }; parts: unknown[] };
  const { size } = tuning.cars.find((c) => c.id === 'microwave')!;
  const apart = async () => {
    const glb = readGlb((await bakeCar(sources.get('microwave')!, { ...rig, guest: { ...rig.guest, part: 'guest' }, parts: [...rig.parts, { name: 'guest' }] }, size, guests.get('microwave'))).file);
    const of = (name: string) => pointsOf(glb.meshes[glb.parts.find((p) => p.name === name)!.mesh]);
    const { x, y, z } = glb.parts.find((p) => p.name === 'guest')!;
    return { head: of('guest').map((p): Point => [p[0] + x, p[1] + y, p[2] + z]), rest: of('body') };
  };
  const middleOf = (points: Point[]) => [0, 1, 2].map((k) => (Math.max(...points.map((p) => p[k])) + Math.min(...points.map((p) => p[k]))) / 2);

  it('[M16] has a round head: from the front and from behind it reaches about as far in every direction', async () => {
    const { head } = await apart();
    const [mx, my] = middleOf(head);
    // The one that Tripo made reached 22 cm up and 36 cm to the corners of its jaw, 1.67 times as far.
    const reach = Array.from({ length: 24 }, (_, i) => {
      const [sin, cos] = [Math.sin((i * Math.PI) / 12), Math.cos((i * Math.PI) / 12)];
      return Math.max(...head.map(([x, y]) => (x - mx) * cos + (y - my) * sin));
    });
    expect(Math.min(...reach)).toBeGreaterThan(0.28);
    expect(Math.max(...reach) / Math.min(...reach)).toBeLessThan(1.25);
  });

  it('[M16] has one head: nothing is left of the old one inside it but the neck, and the roof is clear of it', async () => {
    const { head, rest } = await apart();
    const [mx, my, mz] = middleOf(head);
    const [top, low] = [Math.max(...head.map((p) => p[1])), Math.min(...head.map((p) => p[1]))];
    expect(rest.filter(([x, y, z]) => Math.abs(x - mx) < 0.3 && y > low + 0.07 && y < my + 0.2 && Math.abs(z - mz) < 0.25)).toEqual([]);
    // The lowest thing that is higher than he is are the straps around the front bar of the roof. The roof itself is 6 cm above those.
    const roof = Math.min(...rest.filter(([x, y, z]) => Math.abs(x) < 0.8 && y > top && z > -0.4 && z < 0.4).map((p) => p[1]));
    expect(roof - top).toBeGreaterThan(0.03);
  });
});

describe('repairing a model', () => {
  // The model of Bồn Cầu as it came from Tripo, with other repairs than its own. Boxes are in the coordinates of that file.
  const source = sources.get('toilet')!;
  const { size } = tuning.cars.find((c) => c.id === 'toilet')!;
  const around = ([x, y, z]: number[], by = 0.004) => [[x - by, y - by, z - by], [x + by, y + by, z + by]];
  const tank = around([-0.221, 0.509, 0]);
  const front = [[-0.14, 0.45, -0.1], [-0.1, 0.6, 0.1]]; // a window in the front of the tank, across both of its triangles
  const flange = [-0.336, 0.565, -0.001]; // a brass ring on the back of the tank
  const baked = async (fix: unknown[], parts: unknown[] = []) => {
    const { file, scale } = await bakeCar(source, { source: 'a test', front: '+x', fix, parts }, size);
    const glb = readGlb(file);
    const mesh = (name: string) => glb.meshes[glb.parts.find((p) => p.name === name)!.mesh];
    return { scale, mesh, part: (name: string) => glb.parts.find((p) => p.name === name)! };
  };
  /** Surface of a mesh, in the arena or on the picture. */
  const area = ({ indices }: GlbMesh, list: Float32Array, width: number) => {
    let sum = 0;
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((d) => (d < width ? list[width * indices[t + k] + d] : 0)));
      const [u, v] = [b.map((q, d) => q - a[d]), c.map((q, d) => q - a[d])];
      sum += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
    }
    return sum;
  };

  it('[M12] cuts along the sides of the box, and what comes off keeps its shape and its picture', async () => {
    const before = (await baked([], [{ name: 'tank', box: tank }])).mesh('tank');
    const { mesh, part, scale } = await baked([{ why: 'a window', box: tank, cut: front }], [{ name: 'tank', box: tank }, { name: 'window', box: front }]);
    const [rest, piece] = [mesh('tank'), mesh('window')];
    // Nothing is lost and nothing is there twice, neither of the surface nor of the picture on it.
    expect(area(rest, rest.positions, 3) + area(piece, piece.positions, 3)).toBeCloseTo(area(before, before.positions, 3), 4);
    expect(area(rest, rest.uvs, 2) + area(piece, piece.uvs, 2)).toBeCloseTo(area(before, before.uvs, 2), 6);
    // The piece is as big as the window. Of the tank, no triangle has its middle in there any more.
    const reach = (k: number) => Math.max(...piece.positions.filter((_, i) => i % 3 === k)) - Math.min(...piece.positions.filter((_, i) => i % 3 === k));
    expect(reach(0)).toBeCloseTo(0.2 * scale, 3);
    expect(reach(1)).toBeCloseTo(0.15 * scale, 3);
    const [x, y, z] = [part('window').x, part('window').y, part('window').z];
    const from = part('tank');
    for (let t = 0; t < rest.indices.length; t += 3) {
      const middle = [0, 1, 2].map((k) => [0, 1, 2].reduce((sum, c) => sum + rest.positions[3 * rest.indices[t + c] + k], 0) / 3);
      const inWindow = Math.abs(from.x + middle[0] - x) < 0.1 * scale - 1e-3 && Math.abs(from.y + middle[1] - y) < 0.075 * scale - 1e-3 && Math.abs(from.z + middle[2] - z) < 0.02;
      expect(inWindow).toBe(false);
    }
  });

  it('[M12] cuts through corners and along edges without losing or doubling anything, also after a move', () => {
    // A square of two triangles in the plane y = 0, from (0, 0) to (2, 2), and one more triangle that hangs down from it.
    const shape = () => ({
      positions: [0, 0, 0, 2, 0, 0, 2, 0, 2, 0, 0, 2, 0, -1, 0], normals: Array.from({ length: 5 }, () => [0, 1, 0]).flat(),
      uvs: [0, 0, 1, 0, 1, 1, 0, 1, 0.5, 0.5], indices: [0, 1, 2, 0, 2, 3, 0, 4, 1],
    });
    const cut = (triangles: number[], box: number[][], by = [0, 0, 0]) => {
      const s = shape();
      const sides = split(s, { triangles, by }, box);
      const surface = (list: number[]) => area({ indices: new Uint32Array(list.flatMap((t) => s.indices.slice(3 * t, 3 * t + 3))) } as GlbMesh, new Float32Array(s.positions), 3);
      return { ...sides, in: surface(sides.inside), out: surface(sides.outside) };
    };
    // The border x = 1 crosses both triangles. x = 2 only touches one. y = 0 holds the whole square: that is inside, once.
    expect(cut([0, 1], [[0, -1, 0], [1, 1, 2]])).toMatchObject({ in: 2, out: 2 });
    expect(cut([0, 1], [[2, -1, 0], [3, 1, 2]])).toMatchObject({ in: 0, out: 4, outside: [0, 1] });
    expect(cut([0, 1, 2], [[-1, 0, -1], [3, 1, 3]])).toMatchObject({ in: 4, out: 1, inside: [0, 1], outside: [2] });
    // A side of the box that runs right through a corner, with one of the other two on each side of it.
    const s = { ...shape(), positions: [0, 0, 1, 1, 0, 0, 2, 0, 2], indices: [0, 1, 2] };
    const { inside, outside } = split(s, { triangles: [0], by: [0, 0, 0] }, [[-1, -1, 1], [3, 1, 3]]);
    const of = (list: number[]) => area({ indices: new Uint32Array(list.flatMap((t) => s.indices.slice(3 * t, 3 * t + 3))) } as GlbMesh, new Float32Array(s.positions), 3);
    expect(of(inside)).toBeCloseTo(0.75, 6);
    expect(of(outside)).toBeCloseTo(0.75, 6);
    // A piece that has been moved is cut where it is now: half a metre further to the right, less of it is left of the border.
    expect(cut([0, 1], [[0, -1, 0], [1, 1, 2]], [0.5, 0, 0])).toMatchObject({ in: 1, out: 3 });
  });

  it('[M12] puts the corners close to a side of the box onto it, where the piece is now, and leaves the others alone', () => {
    // Moved half a metre to the right, the first triangle has corners 2 cm before the near side, 3 cm behind the far one,
    // and 1 cm below the upper one. The second triangle is as close, but belongs to another piece.
    const shape = { positions: [0.48, 0, 0, 1.53, 0.2, 0, 1, 0.99, 0.2, 0.49, 0, 0, 0.8, 0, 0, 0.8, 0.5, 0], indices: [0, 1, 2, 3, 4, 5] };
    settleOn(shape, { triangles: [0], by: [0.5, 0, 0] }, [[1, -1, -1], [2, 1, 1]], 0.05);
    [0.5, 0, 0, 1.5, 0.2, 0, 1, 1, 0.2, 0.49, 0, 0, 0.8, 0, 0, 0.8, 0.5, 0].forEach((v, i) => expect(shape.positions[i], `number ${i}`).toBeCloseTo(v, 9));
  });

  it('[M12] cuts next to a row of corners without leaving splinters, if it may put them on the border first', async () => {
    // The left rear wheel of Lò Nướng Bánh. The corners around its middle are in three rows, 6 mm apart.
    const [wheel, half] = [[[-0.24, 0.09, -0.258], [-0.13, 0.106, -0.238]], [[-0.1836, -0.01, -0.32], [-0.05, 0.21, -0.18]]];
    const cut = async (snap?: number) => {
      const fix = [{ why: 'in half', box: wheel, cut: half, ...(snap ? { snap } : {}) }];
      const { file, scale } = await bakeCar(sources.get('toaster')!, { source: 'a test', front: '+x', fix, parts: [{ name: 'back', box: [wheel[0], [-0.2, 0.106, -0.238]], origin: [-0.1836, 0, 0] }, { name: 'front', box: wheel, origin: [-0.1836, 0, 0] }] }, size);
      const glb = readGlb(file);
      const [back, front] = ['back', 'front'].map((name) => glb.meshes[glb.parts.find((p) => p.name === name)!.mesh]);
      return { scale, back, front, count: (back.indices.length + front.indices.length) / 3 };
    };
    const [rough, clean] = [await cut(), await cut(0.005)];
    expect(clean.count).toBeLessThan(330); // it has 322 triangles
    expect(rough.count).toBeGreaterThan(400);
    // The two halves meet where they are cut, and nothing else has moved.
    const rim = (mesh: GlbMesh) => pointsOf(mesh).filter(([, , z]) => Math.abs(z) < 1e-5).length;
    expect(rim(clean.back)).toBeGreaterThan(20);
    expect(rim(clean.front)).toBeGreaterThan(20);
    for (const [mesh, side] of [[clean.back, -1], [clean.front, 1]] as const) {
      for (const [, , z] of pointsOf(mesh)) expect(Math.abs(z) < 1e-5 || side * z > 0.005 * clean.scale - 1e-5).toBe(true);
    }
    expect(clean.back.positions.filter((_, i) => i % 3 === 2).reduce((a, b) => Math.min(a, b))).toBeCloseTo(rough.back.positions.filter((_, i) => i % 3 === 2).reduce((a, b) => Math.min(a, b)), 5);
  });

  it('[M12] moves, paints and drops the pieces it is told to, and no others', async () => {
    const one = (box: number[][]) => [{ name: 'flange', box }];
    const there = around([flange[0] + 0.05, flange[1] + 0.01, flange[2] + 0.02]);
    const before = await baked([], one(around(flange)));
    const moved = await baked([{ why: 'moved', box: around(flange), move: [0.05, 0.01, 0.02] }], one(there));
    expect(moved.part('flange').x - before.part('flange').x).toBeCloseTo(0.02 * before.scale, 3); // +z of the file is to the right of the car
    expect(moved.part('flange').y - before.part('flange').y).toBeCloseTo(0.01 * before.scale, 3);
    expect(moved.part('flange').z - before.part('flange').z).toBeCloseTo(0.05 * before.scale, 3);
    moved.mesh('flange').positions.forEach((v, i) => expect(v).toBeCloseTo(before.mesh('flange').positions[i], 5));
    expect(moved.mesh('body')).toEqual(before.mesh('body'));
    // Two moves add up.
    const halfway = around([flange[0] + 0.03, flange[1], flange[2]]);
    const twice = await baked([{ why: 'once', box: around(flange), move: [0.03, 0, 0] }, { why: 'twice', box: halfway, move: [0.02, 0.01, 0.02] }], one(there));
    for (const k of ['x', 'y', 'z'] as const) expect(twice.part('flange')[k]).toBeCloseTo(moved.part('flange')[k], 4);

    const painted = await baked([{ why: 'painted', box: around(flange), paint: [0.25, 0.75] }], one(around(flange)));
    expect(new Set(painted.mesh('flange').uvs)).toEqual(new Set([0.25, 0.75]));
    expect(painted.mesh('flange').positions).toEqual(before.mesh('flange').positions);
    expect(painted.mesh('body')).toEqual(before.mesh('body'));

    // Without a part of its own, a piece belongs to the body: dropped, it is what the body is without it.
    const dropped = await baked([{ why: 'dropped', box: around(flange), drop: true }]);
    expect(dropped.mesh('body')).toEqual(before.mesh('body'));
  });

  it('[M12] copies a piece, as big as it says, and the first one stays as it was', async () => {
    const there = [flange[0] + 0.05, flange[1] + 0.01, flange[2] + 0.02];
    const before = await baked([], [{ name: 'first', box: around(flange) }]);
    const both = [{ name: 'first', box: around(flange) }, { name: 'copy', box: around(there) }];
    const { mesh, part, scale } = await baked([{ why: 'one more', box: around(flange), copy: { size: 1.5 }, move: [0.05, 0.01, 0.02] }], both);
    expect(mesh('first')).toEqual(before.mesh('first'));
    expect(mesh('body')).toEqual(before.mesh('body'));
    // It grows around its middle, so it is where the move puts it.
    expect(part('copy').x - part('first').x).toBeCloseTo(0.02 * scale, 3);
    expect(part('copy').y - part('first').y).toBeCloseTo(0.01 * scale, 3);
    expect(part('copy').z - part('first').z).toBeCloseTo(0.05 * scale, 3);
    mesh('copy').positions.forEach((v, i) => expect(v).toBeCloseTo(1.5 * mesh('first').positions[i], 4));
    for (const same of ['normals', 'uvs', 'indices'] as const) expect(mesh('copy')[same], same).toEqual(mesh('first')[same]);
    // Colour and drop are for the copy alone too, and a copy of something that was moved and painted is of how it is now.
    const painted = await baked([{ why: 'a red one', box: around(flange), copy: {}, move: [0.05, 0.01, 0.02], paint: [0.25, 0.75] }], both);
    expect(painted.mesh('first')).toEqual(before.mesh('first'));
    expect(new Set(painted.mesh('copy').uvs)).toEqual(new Set([0.25, 0.75]));
    const later = await baked([
      { why: 'changed', box: around(flange), move: [0.03, 0, 0], paint: [0.25, 0.75] },
      { why: 'then copied', box: around([flange[0] + 0.03, flange[1], flange[2]]), copy: {}, move: [0.02, 0.01, 0.02] },
    ], [{ name: 'copy', box: around(there) }]);
    for (const k of ['x', 'y', 'z'] as const) expect(later.part('copy')[k]).toBeCloseTo(part('copy')[k], 4);
    expect(new Set(later.mesh('copy').uvs)).toEqual(new Set([0.25, 0.75]));
  });

  it('[M12] a copy can grow by another factor along each axis, and still faces the way its surface does', async () => {
    const both = [{ name: 'first', box: around(flange) }, { name: 'copy', box: around([flange[0] + 0.05, flange[1], flange[2]]) }];
    const { mesh } = await baked([{ why: 'longer and thinner', box: around(flange), copy: { size: [1.5, 1, 0.5] }, move: [0.05, 0, 0] }], both);
    // The file has x along the car, which is z in the game, and z across it, which is x.
    const [first, copy] = [mesh('first'), mesh('copy')];
    const grown = [0.5, 1, 1.5];
    copy.positions.forEach((v, i) => expect(v).toBeCloseTo(grown[i % 3] * first.positions[i], 4));
    for (let i = 0; i < copy.normals.length; i += 3) {
      // What is stretched along an axis faces less that way.
      const wanted = [0, 1, 2].map((k) => first.normals[i + k] / grown[k]);
      const long = Math.hypot(...wanted);
      for (const k of [0, 1, 2]) expect(copy.normals[i + k]).toBeCloseTo(wanted[k] / long, 2);
    }
    expect(copy.uvs).toEqual(first.uvs);
  });

  it('[M12] a copy can be turned around its middle, so many degrees around each axis of the file, and nothing else about it changes', async () => {
    const there = [flange[0] + 0.05, flange[1], flange[2]];
    const both = [{ name: 'first', box: around(flange) }, { name: 'copy', box: around(there) }];
    /** Around z of the file, which is across the car: its nose goes up by 30 degrees. Then the same around y: to the left. */
    const up = ([x, y, z]: number[]) => [x, y * Math.cos(30 * DEG) + z * Math.sin(30 * DEG), z * Math.cos(30 * DEG) - y * Math.sin(30 * DEG)];
    const left = ([x, y, z]: number[]) => [x * Math.cos(40 * DEG) - z * Math.sin(40 * DEG), y, z * Math.cos(40 * DEG) + x * Math.sin(40 * DEG)];
    for (const [turn, by] of [[[0, 0, 30], up], [[0, 40, 0], left], [[0, 40, 30], (v: number[]) => up(left(v))]] as const) {
      const { mesh, part, scale } = await baked([{ why: 'askew', box: around(flange), copy: { turn }, move: [0.05, 0, 0] }], both);
      const [first, copy] = [mesh('first'), mesh('copy')];
      // From the middle of the first one, where it turns, to the middle of the copy. A ring that stands askew has a wider box, with its middle elsewhere.
      const off = (['x', 'y', 'z'] as const).map((k) => part('copy')[k] - part('first')[k] - (k === 'z' ? 0.05 * scale : 0));
      for (let i = 0; i < first.positions.length; i += 3) {
        by([...first.positions.subarray(i, i + 3)]).forEach((v, k) => expect(off[k] + copy.positions[i + k], `${turn}, corner ${i / 3}`).toBeCloseTo(v, 3));
        by([...first.normals.subarray(i, i + 3)]).forEach((v, k) => expect(copy.normals[i + k], `${turn}, normal ${i / 3}`).toBeCloseTo(v, 1));
      }
      expect(copy.uvs).toEqual(first.uvs);
      expect(copy.indices).toEqual(first.indices);
    }
  });

  it('[M12] brings a gun that points to the side back to straight ahead, with all that hangs on it', async () => {
    const hub = [flange[0] + 0.1, flange[1], flange[2] - 0.05];
    const tip = [flange[0] - 0.02, flange[1] + 0.03, flange[2] + 0.08];
    const parts = (more: object) => [{ name: 'turret', box: around(flange), origin: hub, ...more }, { name: 'muzzle.0', parent: 'turret', origin: tip }];
    const [askew, straight] = [await baked([], parts({})), await baked([], parts({ turn: 30 }))];
    /** 30 degrees to the left, as seen from above. */
    const back = ([x, y, z]: number[]) => [x * Math.cos(30 * DEG) - z * Math.sin(30 * DEG), y, z * Math.cos(30 * DEG) + x * Math.sin(30 * DEG)];
    for (const [list, digits, size] of [['positions', 4, straight.scale / askew.scale], ['normals', 2, 1]] as const) {
      const [before, after] = [askew.mesh('turret')[list], straight.mesh('turret')[list]];
      for (let i = 0; i < before.length; i += 3) back([...before.subarray(i, i + 3)]).forEach((v, k) => expect(after[i + k], `${list} ${i}`).toBeCloseTo(v * size, digits));
    }
    const at = ({ part, scale }: typeof askew) => [part('muzzle.0').x, part('muzzle.0').y, part('muzzle.0').z].map((v) => v / scale);
    back(at(askew)).forEach((v, k) => expect(at(straight)[k]).toBeCloseTo(v, 4));
    // The turret itself stays where it is, and so does the rest of the car.
    expect(straight.part('turret').yaw).toBeCloseTo(0, 9);
    expect(straight.mesh('body').indices.length).toBe(askew.mesh('body').indices.length);
  });

  it('[M12] puts the copy behind a mirror, with its right side out', async () => {
    /** How many triangles of a mesh are seen from the side their corners say. Babylon has them run clockwise. */
    const rightSideOut = ({ positions: P, normals: N, indices: I }: GlbMesh) => {
      let count = 0;
      for (let t = 0; t < I.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => P.subarray(3 * I[t + k], 3 * I[t + k] + 3));
        const [u, v] = [b.map((q, d) => q - a[d]), c.map((q, d) => q - a[d])];
        const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        if (face.reduce((sum, f, d) => sum + f * [0, 1, 2].reduce((all, k) => all + N[3 * I[t + k] + d], 0), 0) < 0) count++;
      }
      return count;
    };
    // The mirrors stand a little off the piece. Across x of the file is along the car (z in the game), across z is across it (x).
    for (const [mirror, flip] of [[{ x: -0.3 }, [1, 1, -1]], [{ z: 0.05 }, [-1, 1, 1]], [{ x: -0.3, z: 0.05 }, [-1, 1, -1]]] as const) {
      const image = ['x', 'y', 'z'].map((axis, k) => (axis in mirror ? 2 * (mirror as Record<string, number>)[axis] - flange[k] : flange[k]));
      const { mesh, part, scale } = await baked([{ why: 'an image', box: around(flange), copy: { mirror } }], [{ name: 'first', box: around(flange) }, { name: 'image', box: around(image) }]);
      const [first, copy] = [mesh('first'), mesh('image')];
      expect(part('image').x - part('first').x).toBeCloseTo((image[2] - flange[2]) * scale, 3);
      expect(part('image').z - part('first').z).toBeCloseTo((image[0] - flange[0]) * scale, 3);
      // Corner by corner it is the first one with one or two directions turned around, and the same picture on it.
      expect(copy.indices.length).toBe(first.indices.length);
      const corners = ({ positions: P, normals: N, uvs: U }: GlbMesh, turned: readonly number[]) => Array.from({ length: P.length / 3 }, (_, i) =>
        [...[0, 1, 2].map((k) => P[3 * i + k] * turned[k] * 1000), ...[0, 1, 2].map((k) => N[3 * i + k] * turned[k] * 100), U[2 * i] * 1000, U[2 * i + 1] * 1000].map((v) => Math.round(v) || 0).join()).sort();
      expect(corners(copy, flip), JSON.stringify(mirror)).toEqual(corners(first, [1, 1, 1]));
      expect(rightSideOut(copy), JSON.stringify(mirror)).toBe(rightSideOut(first));
      expect(rightSideOut(first)).toBeGreaterThan(0.9 * first.indices.length / 3);
    }
  });

  it('[M12] thins a piece out: fewer triangles over corners it already had, and nowhere further off than it may be', async () => {
    const helmet = around([0.055, 0.63, 0.001]);
    const parts = [{ name: 'helmet', box: helmet }];
    const [before, after] = [await baked([], parts), await baked([{ why: 'rough', box: helmet, thin: 0.004 }], parts)];
    const [full, thin] = [before.mesh('helmet'), after.mesh('helmet')];
    expect(full.indices.length / 3).toBe(318);
    expect(thin.indices.length / 3).toBeLessThan(270);
    expect(thin.indices.length / 3).toBeGreaterThan(100);
    // Its middle may be a hair off, when a corner at one of its ends is gone.
    const from = ['x', 'y', 'z'].map((k) => (after.part('helmet') as unknown as Record<string, number>)[k] - (before.part('helmet') as unknown as Record<string, number>)[k]);
    const old = pointsOf(full);
    for (const p of pointsOf(thin)) expect(Math.min(...old.map((q) => Math.hypot(...p.map((v, k) => v + from[k] - q[k]))))).toBeLessThan(1e-3);
    expect(area(thin, thin.positions, 3) / area(full, full.positions, 3)).toBeGreaterThan(0.95);
    expect(area(thin, thin.positions, 3) / area(full, full.positions, 3)).toBeLessThan(1.02);
    // Nothing else of the car has changed.
    expect(after.mesh('body').indices.length).toBe(before.mesh('body').indices.length);
  });

  it('[M12] says so when a repair no longer finds what it was written for', async () => {
    const nowhere = around([2, 2, 2]);
    await expect(baked([{ why: 'gone', box: nowhere, drop: true }])).rejects.toThrow(/"gone": no piece has its centre in the box/);
    await expect(baked([{ why: 'missed', box: tank, cut: nowhere }])).rejects.toThrow(/"missed": there is nothing in the box to cut off/);
    await expect(baked([{ why: 'idle', box: tank }])).rejects.toThrow(/"idle": says neither cut, copy, drop, move, paint, thin nor part/);
    await expect(baked([{ why: 'loose', box: tank, outline: { x: [[0, 0], [1, 0], [0, 1]] }, drop: true }])).rejects.toThrow(/"loose": an outline needs a cut/);
    await expect(baked([{ why: 'lost', box: tank, part: 'pane' }])).rejects.toThrow(/gives a piece to the part "pane", and there is none of that name/);
  });

  it('[M12] cuts along an outline as well: a shape with slanted sides, as deep as the box', () => {
    // The square of two triangles in the plane y = 0 again, from (0, 0) to (2, 2), and the same square a metre below it.
    const shape = () => ({
      positions: [0, 0, 0, 2, 0, 0, 2, 0, 2, 0, 0, 2, 0, -1, 0, 2, -1, 0, 2, -1, 2, 0, -1, 2], normals: Array.from({ length: 8 }, () => [0, 1, 0]).flat(),
      uvs: [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], indices: [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7],
    });
    const upper = [[-1, -0.5, -1], [3, 0.5, 3]]; // only the upper square is in this box
    const cut = (outline: Record<string, number[][]>, box = upper, by = [0, 0, 0]) => {
      const s = shape();
      const sides = split(s, { triangles: [0, 1, 2, 3], by }, box, edgesOf(outline));
      const surface = (list: number[]) => area({ indices: new Uint32Array(list.flatMap((t) => s.indices.slice(3 * t, 3 * t + 3))) } as GlbMesh, new Float32Array(s.positions), 3);
      const picture = (list: number[]) => area({ indices: new Uint32Array(list.flatMap((t) => s.indices.slice(3 * t, 3 * t + 3))) } as GlbMesh, new Float32Array(s.uvs), 2);
      return { ...sides, in: surface(sides.inside), out: surface(sides.outside), inPicture: picture(sides.inside), outPicture: picture(sides.outside) };
    };
    const near = (got: { in: number; out: number }, inside: number, outside: number) => {
      expect(got.in).toBeCloseTo(inside, 6);
      expect(got.out).toBeCloseTo(outside, 6);
    };
    // Seen from above, along y, a corner is [x, z]. A triangle with two slanted sides holds half of the square.
    const half = cut({ y: [[0, 0], [2, 0], [1, 2]] });
    near(half, 2, 6);
    expect(half.inPicture).toBeCloseTo(0.5, 6); // and half of its picture: nothing is lost, nothing is there twice
    expect(half.outPicture).toBeCloseTo(1.5, 6);
    // Its corners the other way round are the same shape.
    near(cut({ y: [[1, 2], [2, 0], [0, 0]] }), 2, 6);
    // A diamond in the middle of the square, with all four of its sides askew.
    near(cut({ y: [[1, 0.5], [1.5, 1], [1, 1.5], [0.5, 1]] }), 0.5, 7.5);
    // The box says how deep the cut goes: one that holds both squares takes the shape out of both.
    near(cut({ y: [[0, 0], [2, 0], [1, 2]] }, [[-1, -1.5, -1], [3, 0.5, 3]]), 4, 4);
    // And only what is inside both: the box ends at x = 1, in the middle of the triangle.
    near(cut({ y: [[0, 0], [2, 0], [1, 2]] }, [[-1, -0.5, -1], [1, 0.5, 3]]), 1, 7);
    // A piece that has been moved is cut where it is now: two metres further on it is past the diamond, and half a metre
    // further on it ends before the far tip of a bigger one.
    near(cut({ y: [[1, 0.5], [1.5, 1], [1, 1.5], [0.5, 1]] }, upper, [2, 0, 0]), 0, 8);
    near(cut({ y: [[2, 0.5], [3, 1], [2, 1.5], [1, 1]] }, upper, [0.5, 0, 0]), 0.875, 7.125);
    // An outline through the very corners of the square takes the square as it is: no triangle is cut, none of the lower square is touched.
    expect(cut({ y: [[0, 0], [2, 0], [2, 2], [0, 2]] })).toMatchObject({ inside: [0, 1], outside: [2, 3] });
    // Seen along the two other axes the square is a line, and the cut a strip across it.
    near(cut({ x: [[-0.5, 0.5], [0.5, 0.5], [0.5, 1.5], [-0.5, 1.5]] }), 2, 6);
    near(cut({ z: [[0.5, -0.5], [1.5, -0.5], [1.5, 0.5], [0.5, 0.5]] }), 2, 6);
  });

  it('[M12] an outline has three corners or more, is seen along one axis, and has no dent', () => {
    expect(edgesOf({ y: [[0, 0], [2, 0], [1, 2]] })).toHaveLength(3);
    expect(() => edgesOf({ y: [[0, 0], [2, 0], [1, 0.5], [1, 2]] })).toThrow(/dent/);
    expect(() => edgesOf({ y: [[0, 0], [2, 0], [2, 0], [1, 2]] })).toThrow(/corner twice/);
    expect(() => edgesOf({ y: [[0, 0], [1, 0], [2, 0]] })).toThrow(/dent, or a corner twice/); // all on one line: it holds nothing
    expect(() => edgesOf({ y: [[0, 0], [2, 0]] })).toThrow(/three corners or more/);
    expect(() => edgesOf({ w: [[0, 0], [2, 0], [1, 2]] })).toThrow(/along x, y or z/);
    expect(() => edgesOf({ x: [[0, 0], [2, 0], [1, 2]], y: [[0, 0], [2, 0], [1, 2]] })).toThrow(/along x, y or z/);
  });

  it('[M12] a repair can say which part a piece is: a pane cut out of a wall is glass, whatever the boxes say', async () => {
    // A window with slanted sides in the front of the tank. Seen along x, a corner is [y, z].
    const pane = { x: [[0.47, -0.08], [0.47, 0.08], [0.58, 0.04], [0.58, -0.04]] };
    const wide = [[-0.4, 0.3, -0.2], [0, 0.7, 0.2]]; // a box around the whole tank, the middle of the pane included
    const before = (await baked([], [{ name: 'tank', box: wide }])).mesh('tank');
    const { mesh, part, scale } = await baked([{ why: 'a pane', box: tank, cut: front, outline: pane, part: 'glass' }], [{ name: 'tank', box: wide }, { name: 'glass' }]);
    const [rest, piece] = [mesh('tank'), mesh('glass')];
    expect(area(rest, rest.positions, 3) + area(piece, piece.positions, 3)).toBeCloseTo(area(before, before.positions, 3), 4);
    expect(area(rest, rest.uvs, 2) + area(piece, piece.uvs, 2)).toBeCloseTo(area(before, before.uvs, 2), 6);
    // It is as big as its outline: 16 cm wide at the bottom, 8 at the top, 11 high, on a wall that leans a little.
    const reach = (k: number, list = piece.positions) => Math.max(...list.filter((_, i) => i % 3 === k)) - Math.min(...list.filter((_, i) => i % 3 === k));
    expect(reach(0)).toBeCloseTo(0.16 * scale, 3);
    expect(reach(1)).toBeCloseTo(0.11 * scale, 3);
    expect(area(piece, piece.positions, 3)).toBeGreaterThan(0.12 * 0.11 * scale * scale);
    expect(area(piece, piece.positions, 3)).toBeLessThan(1.03 * 0.12 * 0.11 * scale * scale);
    const top = pointsOf(piece).filter((p) => p[1] > Math.max(...pointsOf(piece).map((q) => q[1])) - 1e-4);
    expect(reach(0, new Float32Array(top.flat()))).toBeCloseTo(0.08 * scale, 3);
    expect(part('glass').mesh).not.toBe(part('tank').mesh);
    // A pane is a handful of triangles, the same from any distance: it has no second list of them.
    expect(piece.far).toBeUndefined();
    expect(rest.far).toBeDefined();
    // Without the word, the first part with a box around its middle has it, and nothing is left for the glass.
    await expect(baked([{ why: 'a pane', box: tank, cut: front, outline: pane }], [{ name: 'tank', box: wide }, { name: 'glass', box: front }])).rejects.toThrow(/glass: no piece has its centre in the box/);
    // It stays glass when a later repair moves it, and a copy of it is glass too.
    const moved = await baked([{ why: 'a pane', box: tank, cut: front, outline: pane, part: 'glass' }, { why: 'further out', box: front, move: [0.02, 0, 0] }], [{ name: 'tank', box: wide }, { name: 'glass' }]);
    expect(moved.part('glass').z - part('glass').z).toBeCloseTo(0.02 * scale, 3);
    expect(moved.mesh('glass').indices.length).toBe(piece.indices.length);
    const twice = await baked([{ why: 'a pane', box: tank, cut: front, outline: pane, part: 'glass' }, { why: 'one more', box: front, copy: {}, move: [0.02, 0, 0] }], [{ name: 'tank', box: wide }, { name: 'glass' }]);
    expect(twice.mesh('glass').indices.length).toBe(2 * piece.indices.length);
  });
});

describe('reading a model', () => {
  it('[M6] refuses what Tripo exports until it is baked, and anything that is not a model', () => {
    expect(() => readGlb(sources.get('toilet')!)).toThrow(/bake the model first.*EXT_meshopt_compression/);
    expect(() => readGlb(new Uint8Array(64))).toThrow(/not a GLB file/);
    expect(() => readGlb(files.get('toilet')!.subarray(0, 12))).toThrow();
  });

  it('[M6] puts x to the right: the flush handle of Bồn Cầu is on the right of the tank, as in the design', () => {
    const glb = models.get('toilet')!;
    const { positions, uvs } = glb.meshes[glb.parts.find((p) => p.name === 'body')!.mesh];
    // Its knob stands out further from the front of the tank than anything else near the top, its own lever included.
    // Tripo left both out: the rig makes them from copies of two other pieces.
    const tank = glb.parts.find((p) => p.name === 'turret')!; // it turns around the middle of the tank
    const knob = (side: number) => Array.from({ length: positions.length / 3 }, (_, k) => [...positions.subarray(3 * k, 3 * k + 3)])
      .filter(([x, y, z]) => y > tank.y - 0.45 && y < tank.y - 0.2 && z > tank.z + 0.44 && z < 0.3 && side * x > 0.42 && side * x < 0.65);
    expect(knob(1).length).toBeGreaterThan(10);
    expect(knob(-1)).toHaveLength(0);
    expect(Math.max(...knob(1).map(([, , z]) => z))).toBeLessThan(tank.z + 0.55);
    expect(uvs.every((v) => v >= 0 && v <= 1)).toBe(true);
  });
});

describe('a car that is far away', () => {
  /** For triangles in groups of 40: the box around each group. Whatever is further away than that box needs no closer look. */
  const boxesOf = ({ positions: P }: GlbMesh, list: Uint32Array): number[][] => Array.from({ length: Math.ceil(list.length / 120) }, (_, i) => {
    const part = [...list.subarray(120 * i, 120 * (i + 1))];
    return [Math.min, Math.max].flatMap((pick) => [0, 1, 2].map((k) => pick(...part.map((c) => P[3 * c + k]))));
  });

  /** Metres from a point to the nearest place on some triangles. `boxes`: around them, as above. */
  function off(p: Point, { positions: P }: GlbMesh, list: Uint32Array, boxes: number[][]): number {
    let best = Infinity;
    for (let t = 0; t < list.length; t += 3) {
      if (t % 120 === 0) {
        const box = boxes[t / 120];
        if (Math.hypot(...p.map((v, k) => Math.max(0, box[k] - v, v - box[3 + k]))) >= best) {
          t += 117;
          continue;
        }
      }
      const [a, b, c] = [0, 1, 2].map((k): Point => [P[3 * list[t + k]], P[3 * list[t + k] + 1], P[3 * list[t + k] + 2]]);
      const minus = (u: number[], v: number[]) => u.map((n, k) => n - v[k]);
      const dot = (u: number[], v: number[]) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
      const [ab, ac, ap] = [minus(b, a), minus(c, a), minus(p, a)];
      const [d1, d2, bb, cc, bc] = [dot(ab, ap), dot(ac, ap), dot(ab, ab), dot(ac, ac), dot(ab, ac)];
      const whole = bb * cc - bc * bc;
      let [v, w] = whole > 1e-14 ? [(cc * d1 - bc * d2) / whole, (bb * d2 - bc * d1) / whole] : [-1, -1];
      if (v < 0 || w < 0 || v + w > 1) {
        // Outside: the nearest place is on one of its sides.
        const side = (from: number[], to: number[]): [number, number[]] => {
          const [way, there] = [minus(to, from), minus(p, from)];
          const s = Math.min(1, Math.max(0, dot(way, there) / (dot(way, way) || 1)));
          const at = from.map((n, k) => n + way[k] * s);
          return [Math.hypot(...minus(p, at)), at];
        };
        best = Math.min(best, side(a, b)[0], side(b, c)[0], side(c, a)[0]);
        continue;
      }
      best = Math.min(best, Math.hypot(...a.map((n, k) => n + ab[k] * v + ac[k] * w - p[k])));
    }
    return best;
  }

  it.each([...models])('[M13] %s has fewer triangles over the same corners, about half of them, but keeps its shape and its size', (id, glb) => {
    let [near, far] = [0, 0];
    glb.parts.forEach((part) => {
      if (part.mesh < 0) return;
      const mesh = glb.meshes[part.mesh];
      near += mesh.indices.length / 3;
      far += (mesh.far ?? mesh.indices).length / 3;
      // All wheels are drawn in one go, and a pane of glass is a handful of triangles.
      if (roleOf(part) === 'wheel' || roleOf(part) === 'glass') return expect(mesh.far, `${id} ${part.name}`).toBeUndefined();
      expect(mesh.far!.length % 3).toBe(0);
      expect(mesh.far!.every((i) => i < mesh.positions.length / 3)).toBe(true);
      // As big as before in every direction, near enough.
      const reach = (list: Uint32Array) => [0, 1, 2].flatMap((k) => [Math.min, Math.max].map((pick) => list.reduce((best, i) => pick(best, mesh.positions[3 * i + k]), mesh.positions[3 * list[0] + k])));
      const [full, thin] = [reach(mesh.indices), reach(mesh.far!)];
      full.forEach((v, k) => expect(Math.abs(v - thin[k]), `${id} ${part.name}, side ${k}`).toBeLessThan(0.05));
      const boxes = boxesOf(mesh, mesh.far!);
      const gaps = pointsOf(mesh).filter((_, i) => i % 23 === 0).map((p) => off(p, mesh, mesh.far!, boxes)).sort((a, b) => a - b);
      expect(gaps[Math.floor(gaps.length / 2)], `${id} ${part.name}`).toBeLessThan(0.025);
      // Four pixels at 14 m, where the switch is. Tủ Lạnh has a corner under the floor of its cab, where nobody looks, that is six off.
      expect(gaps.at(-1), `${id} ${part.name}`).toBeLessThan(id === 'refrigerator' && part.name === 'body' ? 0.08 : 0.06);
    });
    // A bigger car keeps more of them: what may be left out is measured in centimetres, not as a share of the car.
    expect(far / near, id).toBeLessThan(0.6);
    expect(far / near, id).toBeGreaterThan(0.3);
  });

  it('[M13] Tủ Lạnh: nothing in the hopper of its cannon is so thin that it is gone when the car is far away', () => {
    // Tripo put a leaf beside the apple, a few millimetres thick. Thinning the mesh took all of it away, so it was there
    // from near and not from far. The test above looks at one corner in 23 and can miss a piece that small: this one looks
    // at every corner of the gun.
    const { parts, meshes } = models.get('refrigerator')!;
    const mesh = meshes[parts.find((p) => p.name === 'gun')!.mesh];
    const boxes = boxesOf(mesh, mesh.far!);
    const gaps = pointsOf(mesh).map((p) => off(p, mesh, mesh.far!, boxes));
    expect(Math.max(...gaps)).toBeLessThan(0.08);
  });
});

describe('the outline', () => {
  it('[M7] is the mesh once more, black, 3.5 cm further out at every corner, and inside out', each((_, glb) => {
    for (const mesh of glb.meshes) {
      const count = mesh.positions.length / 3;
      const skin = withOutline(mesh, 0.035);
      expect(skin.positions.length).toBe(count * 6);
      expect(skin.near).toBe(mesh.indices.length * 2);
      expect(skin.indices.length).toBe((mesh.indices.length + (mesh.far?.length ?? 0)) * 2);
      expect([...skin.positions.subarray(0, count * 3)]).toEqual([...mesh.positions]);
      let outwards = 0;
      for (let i = 0; i < count; i++) {
        const move = [0, 1, 2].map((k) => skin.positions[3 * (count + i) + k] - mesh.positions[3 * i + k]);
        expect(Math.hypot(...move)).toBeCloseTo(0.035, 5);
        if (move[0] * mesh.normals[3 * i] + move[1] * mesh.normals[3 * i + 1] + move[2] * mesh.normals[3 * i + 2] > 0) outwards++;
        expect([...skin.colors.subarray(4 * i, 4 * i + 4)]).toEqual([1, 1, 1, 1]);
        expect([...skin.colors.subarray(4 * (count + i), 4 * (count + i) + 4)]).toEqual([0, 0, 0, 1]);
      }
      // Not all of them: along an open edge, where a piece was cut off, the faces on one side pull a corner inwards.
      expect(outwards / count).toBeGreaterThan(0.9);
      // The second half is the first with two corners of every face swapped, close by and far away.
      for (const [list, from] of [[mesh.indices, 0], [mesh.far ?? [], skin.near]] as const) {
        expect(Array.from(skin.indices.subarray(from, from + list.length))).toEqual(Array.from(list));
        const swapped = Array.from(list, (_, i) => count + list[i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1]);
        expect(Array.from(skin.indices.subarray(from + list.length, from + 2 * list.length))).toEqual(swapped);
      }
    }
  }));

  it('[M7] does not tear open along hard edges: corners in one place move together', () => {
    // A cube with corners of its own for every side, as models have them.
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    for (const axis of [0, 1, 2]) {
      for (const side of [-1, 1]) {
        const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
        const start = positions.length / 3;
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const p = [0, 0, 0];
          p[axis] = side;
          p[u] = a;
          p[v] = b;
          positions.push(...p);
          normals.push(...[0, 1, 2].map((k) => (k === axis ? side : 0)));
        }
        // Wound so that the corners run the way the reader hands them out.
        indices.push(...(side > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map((k) => start + k));
      }
    }
    const cube = { positions: new Float32Array(positions), normals: new Float32Array(normals), uvs: new Float32Array(48), indices: new Uint32Array(indices) };
    const skin = withOutline(cube, 0.1);
    for (let i = 24; i < 48; i++) {
      const p = [...skin.positions.subarray(3 * i, 3 * i + 3)];
      // Every corner of the cube went out along its diagonal, the same for the three faces that meet there.
      for (const v of p) expect(Math.abs(v)).toBeCloseTo(1 + 0.1 / Math.sqrt(3), 5);
    }
  });
});
