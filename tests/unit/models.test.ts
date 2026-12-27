import { describe, expect, it } from 'vitest';
import cameraJson from '../../data/camera.json' with { type: 'json' };
import { readGlb, type Glb, type GlbMesh, type GlbPart } from '../../src/render/glb';
import { withOutline } from '../../src/render/outline';
import { DEG } from '../../src/game/math';
import { muzzlesOf, onTurret, placeOf, roleOf } from '../../src/render/rig';
import { bakeCar, split } from '../../tools/bake-car.mjs';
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

type Point = [x: number, y: number, z: number];

/** The barrels of a gun: its longest loose pieces, without the valves, gauges and pipes that are screwed onto them. */
function barrels({ positions, indices }: GlbMesh): Point[][] {
  const point = (i: number) => [...positions.subarray(3 * i, 3 * i + 3)] as Point;
  const spot = (i: number) => point(i).map((v) => Math.round(v * 1000)).join();
  // Triangles with a corner in the same place hang together: every place points on to another of its piece, the last to itself.
  const next = new Map<string, string>();
  const last = (a: string): string => {
    while (next.has(a) && next.get(a) !== a) a = next.get(a)!;
    return a;
  };
  for (let t = 0; t < indices.length; t += 3) for (const c of [1, 2]) next.set(last(spot(indices[t + c])), last(spot(indices[t])));
  const pieces = new Map<string, Point[]>();
  for (let i = 0; i < positions.length / 3; i++) {
    const piece = last(spot(i));
    if (!pieces.has(piece)) pieces.set(piece, []);
    pieces.get(piece)!.push(point(i));
  }
  const length = (piece: Point[]) => Math.max(...piece.map((p) => p[2])) - Math.min(...piece.map((p) => p[2]));
  const longest = Math.max(...[...pieces.values()].map(length));
  return [...pieces.values()].filter((piece) => length(piece) > 0.8 * longest);
}

/** Degrees something rises towards its front, seen from the side: the slope of the line that fits its corners best. */
function rise(points: Point[]): number {
  const mean = (k: number) => points.reduce((sum, p) => sum + p[k], 0) / points.length;
  const [height, length] = [mean(1), mean(2)];
  const together = points.reduce((sum, p) => sum + (p[2] - length) * (p[1] - height), 0);
  const along = points.reduce((sum, p) => sum + (p[2] - length) ** 2, 0);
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
        for (const barrel of barrels(glb.meshes[part.mesh])) expect(Math.abs(rise(barrel)), `${id}: ${part.name}`).toBeLessThan(2);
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

  it('[M5] Bồn Cầu: one heap of poo, in the hopper between the guns, and a lid that is white all over', () => {
    const { parts, meshes } = models.get('toilet')!;
    const top = (name: string) => {
      const i = parts.findIndex((p) => p.name === name);
      const { positions } = meshes[parts[i].mesh];
      const highest = Math.max(...positions.filter((_, k) => k % 3 === 1));
      const at = positions.findIndex((v, k) => k % 3 === 1 && v === highest);
      const [x, y] = placeOf(parts, i, 0, 0);
      return { x: x + positions[at - 1], y: y + highest };
    };
    // Tripo put a second one on the right gun, as high as the first. Nothing else comes near the tip of the heap now.
    expect(Math.abs(top('turret').x)).toBeLessThan(0.1);
    for (const name of ['body', 'gun', 'lid', 'driver']) expect(top(name).y, name).toBeLessThan(top('turret').y - 0.2);
    // The side of the lid that shows when it is shut came out black. It has the one colour of clean china now.
    const { uvs } = meshes[parts.find((p) => p.name === 'lid')!.mesh];
    for (let i = 0; i < uvs.length; i++) expect(uvs[i]).toBe(uvs[i % 2]);
  });
});

describe('repairing a model', () => {
  // The model of Bồn Cầu as it came from Tripo, with other repairs than its own. Boxes are in the coordinates of that file.
  const source = sources.get('toilet')!;
  const { size } = tuning.cars.find((c) => c.id === 'toilet')!;
  const around = ([x, y, z]: number[], by = 0.004) => [[x - by, y - by, z - by], [x + by, y + by, z + by]];
  const tank = around([-0.225, 0.542, -0.001]);
  const front = [[-0.14, 0.45, -0.1], [-0.1, 0.6, 0.1]]; // a window in the front of the tank, across both of its triangles
  const handle = [0.055, 0.609, 0.159];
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

  it('[M12] moves, paints and drops the pieces it is told to, and no others', async () => {
    const one = (box: number[][]) => [{ name: 'handle', box }];
    const before = await baked([], one(around(handle)));
    const moved = await baked([{ why: 'moved', box: around(handle), move: [-0.175, 0.01, 0.02] }], one(around([handle[0] - 0.175, handle[1] + 0.01, handle[2] + 0.02])));
    expect(moved.part('handle').x - before.part('handle').x).toBeCloseTo(0.02 * before.scale, 3); // +z of the file is to the right of the car
    expect(moved.part('handle').y - before.part('handle').y).toBeCloseTo(0.01 * before.scale, 3);
    expect(moved.part('handle').z - before.part('handle').z).toBeCloseTo(-0.175 * before.scale, 3);
    moved.mesh('handle').positions.forEach((v, i) => expect(v).toBeCloseTo(before.mesh('handle').positions[i], 5));
    expect(moved.mesh('body')).toEqual(before.mesh('body'));
    // Two moves add up.
    const halfway = [handle[0] - 0.1, handle[1], handle[2]];
    const twice = await baked([{ why: 'once', box: around(handle), move: [-0.1, 0, 0] }, { why: 'twice', box: around(halfway), move: [-0.075, 0.01, 0.02] }], one(around([handle[0] - 0.175, handle[1] + 0.01, handle[2] + 0.02])));
    for (const k of ['x', 'y', 'z'] as const) expect(twice.part('handle')[k]).toBeCloseTo(moved.part('handle')[k], 4);

    const painted = await baked([{ why: 'painted', box: around(handle), paint: [0.25, 0.75] }], one(around(handle)));
    expect(new Set(painted.mesh('handle').uvs)).toEqual(new Set([0.25, 0.75]));
    expect(painted.mesh('handle').positions).toEqual(before.mesh('handle').positions);
    expect(painted.mesh('body')).toEqual(before.mesh('body'));

    // Without a part of its own, a piece belongs to the body: dropped, it is what the body is without it.
    const dropped = await baked([{ why: 'dropped', box: around(handle), drop: true }]);
    expect(dropped.mesh('body')).toEqual(before.mesh('body'));
  });

  it('[M12] says so when a repair no longer finds what it was written for', async () => {
    const nowhere = around([2, 2, 2]);
    await expect(baked([{ why: 'gone', box: nowhere, drop: true }])).rejects.toThrow(/"gone": no piece has its centre in the box/);
    await expect(baked([{ why: 'missed', box: tank, cut: nowhere }])).rejects.toThrow(/"missed": there is nothing in the box to cut off/);
    await expect(baked([{ why: 'idle', box: tank }])).rejects.toThrow(/"idle": says neither cut, drop, move nor paint/);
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
    // Its knob is the only thing that sticks out of the front of the tank, near the top. It is fixed there: Tripo had it
    // floating next to the driver's head.
    const knob = (side: number) => Array.from({ length: positions.length / 3 }, (_, k) => [...positions.subarray(3 * k, 3 * k + 3)])
      .filter(([x, y, z]) => y > 1.9 && y < 2.15 && z > -0.36 && z < 0.3 && side * x > 0.42 && side * x < 0.65);
    expect(knob(1).length).toBeGreaterThan(10);
    expect(knob(-1)).toHaveLength(0);
    expect(Math.max(...knob(1).map(([, , z]) => z))).toBeLessThan(-0.15);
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
