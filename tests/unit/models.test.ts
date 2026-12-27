import { describe, expect, it } from 'vitest';
import cameraJson from '../../data/camera.json' with { type: 'json' };
import { readGlb, type Glb, type GlbMesh, type GlbPart } from '../../src/render/glb';
import { withOutline } from '../../src/render/outline';
import { DEG } from '../../src/game/math';
import { muzzlesOf, onTurret, placeOf, roleOf } from '../../src/render/rig';
import { bakeCar } from '../../tools/bake-car.mjs';
import { tuning } from './helpers';
import { files, rigs, sources } from './modelFiles';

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

/** Degrees a mesh rises towards its front, seen from the side: the slope of the line that fits its corners best. */
function rise({ positions }: GlbMesh): number {
  const count = positions.length / 3;
  const mean = (k: number) => positions.reduce((sum, v, i) => (i % 3 === k ? sum + v : sum), 0) / count;
  const [height, length] = [mean(1), mean(2)];
  let [together, along] = [0, 0];
  for (let i = 0; i < count; i++) {
    together += (positions[3 * i + 2] - length) * (positions[3 * i + 1] - height);
    along += (positions[3 * i + 2] - length) ** 2;
  }
  return Math.atan(together / along) / DEG;
}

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
  it('[M1] there is one for Bồn Cầu, and every one belongs to a car and has a rig and a source', () => {
    expect(ids).toContain('toilet');
    for (const id of ids) expect(tuning.cars.map((c) => c.id)).toContain(id);
    expect([...rigs.keys()].sort()).toEqual([...ids].sort());
    expect([...sources.keys()].sort()).toEqual([...ids].sort());
  });

  it('[M1] are what their source and their rig give: nobody forgot to bake', async () => {
    for (const id of ids) {
      const { size } = tuning.cars.find((c) => c.id === id)!;
      const expected = files.get(id)!;
      const { file } = await bakeCar(sources.get(id)!, rigs.get(id), size);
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
    // And not much smaller either: one of the three fits exactly.
    expect(Math.max((right - left) / size.width, top / size.height, (front - back) / size.length), id).toBeGreaterThan(0.999);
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
      expect(wheel.extras.radius, wheel.name).toBeGreaterThan(0.25);
      expect(Math.abs(wheel.y - wheel.extras.radius), wheel.name).toBeLessThan(0.03);
      expect(wheel.parent).toBe(-1);
    }
    // Both wheels of an axle look outwards: one of them is the other turned around.
    for (const end of ['f', 'r']) {
      const [l, r] = ['l', 'r'].map((side) => wheels.find((w) => w.name === `wheel.${end}${side}`)!);
      expect(Math.abs(Math.cos(l.yaw) + Math.cos(r.yaw)), id).toBeLessThan(1e-6);
    }
  }));

  it('[M4] guns hang on turrets and lie level, barrels end ahead of them, and a lid knows how far it swings', each((id, glb) => {
    const { parts } = glb;
    parts.forEach((part, i) => expect(part.parent, part.name).toBeLessThan(i));
    for (const part of parts) {
      if (roleOf(part) === 'gun') {
        expect(roleOf(parts[part.parent]), part.name).toBe('turret');
        // The game lifts a gun by as much as its player aims up. So at rest it has to point at the horizon.
        expect(Math.abs(rise(glb.meshes[part.mesh])), `${id}: ${part.name}`).toBeLessThan(2);
      }
      if (roleOf(part) === 'muzzle') expect(onTurret(part, parts), part.name).toBe(true);
      if (roleOf(part) === 'lid') expect(part.extras.swing, id).toBeGreaterThan(45);
      if (roleOf(part) === 'driver') expect(parts.some((p) => roleOf(p) === 'lid'), id).toBe(true);
    }
    for (const muzzle of muzzlesOf(parts)) {
      const turret = parts.findIndex((p, i) => roleOf(p) === 'turret' && onTurret(parts[muzzle], parts) && placeOf(parts, i, 0, 0)[2] < placeOf(parts, muzzle, 0, 0)[2]);
      expect(turret, parts[muzzle].name).toBeGreaterThanOrEqual(0);
    }
  }));

  it('[M5] Bồn Cầu: two barrels, left before right, that turn with the turret and rise with the guns', () => {
    const { parts } = models.get('toilet')!;
    const [left, right] = muzzlesOf(parts);
    expect(muzzlesOf(parts)).toHaveLength(2);
    const ahead = placeOf(parts, left, 0, 0);
    expect(ahead[0]).toBeLessThan(-0.3);
    expect(placeOf(parts, right, 0, 0)[0]).toBeGreaterThan(0.3);
    expect(ahead[1]).toBeGreaterThan(2.5);
    expect(ahead[1]).toBeLessThan(3.3);

    const turret = placeOf(parts, parts.findIndex((p) => p.name === 'turret'), 0, 0);
    const reach = (p: number[]) => Math.hypot(p[0] - turret[0], p[2] - turret[2]);
    // Turned to the right, the barrel is to the right of the turret, as far from it as before.
    const toRight = placeOf(parts, left, Math.PI / 2, 0);
    expect(toRight[0] - turret[0]).toBeGreaterThan(1);
    expect(reach(toRight)).toBeCloseTo(reach(ahead), 6);
    expect(toRight[1]).toBeCloseTo(ahead[1], 6);
    // Turned around, it is behind.
    expect(placeOf(parts, left, Math.PI, 0)[2]).toBeLessThan(turret[2] - 1);
    // Lifted, it is higher and less far out.
    const up = placeOf(parts, left, 0, 0.5);
    expect(up[1]).toBeGreaterThan(ahead[1] + 0.5);
    expect(up[2]).toBeLessThan(ahead[2]);
    expect(up[0]).toBeCloseTo(ahead[0], 6);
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
    // The handle is the only piece of the body that sticks out of the right side of the tank, next to its top.
    const out = (side: number) => Array.from({ length: positions.length / 3 }, (_, k) => k)
      .filter((k) => positions[3 * k + 1] > 1.85 && positions[3 * k + 1] < 2.1 && positions[3 * k + 2] < -0.3 && positions[3 * k + 2] > -0.75 && side * positions[3 * k] > 0.38);
    expect(out(1).length).toBeGreaterThan(10);
    expect(out(-1).length).toBeLessThan(out(1).length / 2);
    expect(uvs.every((v) => v >= 0 && v <= 1)).toBe(true);
  });
});

describe('the outline', () => {
  it('[M7] is the mesh once more, black, 3.5 cm further out at every corner, and inside out', each((_, glb) => {
    for (const mesh of glb.meshes) {
      const count = mesh.positions.length / 3;
      const skin = withOutline(mesh, 0.035);
      expect(skin.positions.length).toBe(count * 6);
      expect(skin.indices.length).toBe(mesh.indices.length * 2);
      expect([...skin.positions.subarray(0, count * 3)]).toEqual([...mesh.positions]);
      let outwards = 0;
      for (let i = 0; i < count; i++) {
        const move = [0, 1, 2].map((k) => skin.positions[3 * (count + i) + k] - mesh.positions[3 * i + k]);
        expect(Math.hypot(...move)).toBeCloseTo(0.035, 5);
        if (move[0] * mesh.normals[3 * i] + move[1] * mesh.normals[3 * i + 1] + move[2] * mesh.normals[3 * i + 2] > 0) outwards++;
        expect([...skin.colors.subarray(4 * i, 4 * i + 4)]).toEqual([1, 1, 1, 1]);
        expect([...skin.colors.subarray(4 * (count + i), 4 * (count + i) + 4)]).toEqual([0, 0, 0, 1]);
      }
      expect(outwards / count).toBeGreaterThan(0.97);
      // The second half is the first with two corners of every face swapped.
      const t = mesh.indices.length;
      expect([skin.indices[t], skin.indices[t + 1], skin.indices[t + 2]]).toEqual([count + mesh.indices[0], count + mesh.indices[2], count + mesh.indices[1]]);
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
