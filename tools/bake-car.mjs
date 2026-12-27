// Turns a car model as Tripo exports it into the GLB the game loads (design/systems/car-models.md).
//
//   node tools/bake-car.mjs <car id>            assets/models/source/<id>.glb + tools/rigs/<id>.json -> assets/models/<id>.glb
//   node tools/bake-car.mjs <car id> --pieces   only list the loose pieces of the source, to write a rig from
//   node tools/bake-car.mjs <car id> --check    only say whether the baked file is what the source and the rig give
//
// A Smart Mesh model from Tripo is dozens of loose pieces: every wheel, pipe and plate is a mesh of its own. The rig says
// which of them move together, by naming boxes in the coordinates of the source file. Everything else is the body.
// What Tripo got wrong is put right on the way, as `fix` in the rig says. The source itself is never edited.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { MeshoptDecoder } from 'meshoptimizer';

const DEG = Math.PI / 180;

// --- read: a GLB with meshopt compression and quantized numbers, one mesh, one picture ---

const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3 };
const NUMBERS = {
  5120: [1, 'getInt8', 127], 5121: [1, 'getUint8', 255], 5122: [2, 'getInt16', 32767], 5123: [2, 'getUint16', 65535],
  5125: [4, 'getUint32', 1], 5126: [4, 'getFloat32', 1],
};

async function readSource(bytes) {
  await MeshoptDecoder.ready;
  const file = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const jsonLength = file.readUInt32LE(12);
  const gltf = JSON.parse(file.toString('utf8', 20, 20 + jsonLength));
  const binStart = 20 + jsonLength + 8;
  const bin = file.subarray(binStart, binStart + file.readUInt32LE(20 + jsonLength));
  const view = (index) => {
    const v = gltf.bufferViews[index];
    const packed = v.extensions?.EXT_meshopt_compression;
    if (!packed) return { bytes: bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), stride: v.byteStride };
    const bytes = new Uint8Array(packed.count * packed.byteStride);
    const from = bin.subarray(packed.byteOffset ?? 0, (packed.byteOffset ?? 0) + packed.byteLength);
    MeshoptDecoder.decodeGltfBuffer(bytes, packed.count, packed.byteStride, from, packed.mode, packed.filter ?? 'NONE');
    return { bytes, stride: packed.byteStride };
  };
  const numbers = (index) => {
    const a = gltf.accessors[index];
    const width = WIDTH[a.type];
    const [size, read, max] = NUMBERS[a.componentType];
    const { bytes, stride = width * size } = view(a.bufferView);
    const data = new DataView(bytes.buffer, bytes.byteOffset + (a.byteOffset ?? 0));
    const out = new Float64Array(a.count * width);
    for (let i = 0; i < out.length; i++) {
      const value = data[read](Math.floor(i / width) * stride + (i % width) * size, true);
      out[i] = a.normalized ? Math.max(-1, value / max) : value;
    }
    return out;
  };
  const [mesh] = gltf.meshes;
  const node = gltf.nodes.find((n) => n.mesh === 0);
  const plain = !node.matrix && !node.translation && !node.rotation && !node.scale;
  if (gltf.meshes.length !== 1 || mesh.primitives.length !== 1 || !plain) throw new Error('expected one mesh in one piece, not moved');
  const [p] = mesh.primitives;
  const picture = gltf.images[gltf.textures[gltf.materials[p.material].pbrMetallicRoughness.baseColorTexture.index].source];
  return {
    positions: [...numbers(p.attributes.POSITION)], normals: [...numbers(p.attributes.NORMAL)], uvs: [...numbers(p.attributes.TEXCOORD_0)],
    indices: [...numbers(p.indices)], image: { type: picture.mimeType, bytes: view(picture.bufferView).bytes }, about: gltf.asset.extras,
  };
}

/** Some triangles as a piece: where it is and how big. A repair may have moved it `by` this much, or given it one colour. */
function pieceOf({ positions: P, indices: I }, triangles, { by = [0, 0, 0], paint } = {}) {
  const corners = triangles.flatMap((t) => [I[3 * t], I[3 * t + 1], I[3 * t + 2]]).map((i) => [0, 1, 2].map((k) => P[3 * i + k] + by[k]));
  return { triangles, by, paint, ...bounds(corners) };
}

/** The loose pieces: triangles that hang together. Sorted from the ground up, so the list reads like the car. */
function findPieces(source) {
  const { positions: P, indices: I } = source;
  const corners = new Map();
  const corner = Array.from({ length: P.length / 3 }, (_, i) => {
    const key = [0, 1, 2].map((k) => Math.round(P[3 * i + k] * 1e4)).join();
    if (!corners.has(key)) corners.set(key, corners.size);
    return corners.get(key);
  });
  const group = Array.from({ length: corners.size }, (_, i) => i);
  const find = (a) => {
    while (group[a] !== a) a = group[a] = group[group[a]];
    return a;
  };
  for (let t = 0; t < I.length; t += 3) {
    const a = find(corner[I[t]]);
    group[find(corner[I[t + 1]])] = a;
    group[find(corner[I[t + 2]])] = a;
  }
  const pieces = new Map();
  for (let t = 0; t < I.length; t += 3) {
    const key = find(corner[I[t]]);
    if (!pieces.has(key)) pieces.set(key, []);
    pieces.get(key).push(t / 3);
  }
  return [...pieces.values()]
    .map((triangles) => pieceOf(source, triangles))
    .sort((a, b) => a.centre[1] - b.centre[1] || a.centre[2] - b.centre[2]);
}

function bounds(points) {
  const min = [0, 1, 2].map((k) => Math.min(...points.map((p) => p[k])));
  const max = [0, 1, 2].map((k) => Math.max(...points.map((p) => p[k])));
  return { min, max, centre: min.map((v, k) => (v + max[k]) / 2), size: max.map((v, k) => v - min[k]) };
}

const inside = (p, [min, max]) => p.every((v, k) => v >= min[k] && v <= max[k]);

// --- repairs: what Tripo got wrong, put right before the pieces are sorted ---

/**
 * A model can come with a piece too many or too few, one in the wrong place, two that have grown together, or black where
 * no picture showed it. Every entry of `fix` picks pieces by a box around their centre. The entries are done in the order
 * of the list:
 *   "cut": box                only what is inside this second box: it comes off, and is a piece of its own from then on
 *   "copy": { size, mirror }  leave it as it is, and go on with a copy: `size` times as big, or its image in a mirror that
 *                             stands across an axis of the file, like { "x": -0.2 }
 *   "drop": true              leave it out
 *   "move": [x, y, z]         put it this much further
 *   "paint": [u, v]           give it the one colour that is at this spot of the picture, 0 to 1 from the top left
 */
function repair(source, pieces, fixes = []) {
  const log = [];
  for (const { why, box, cut, copy, drop, move, paint } of fixes) {
    let picked = pieces.filter((piece) => inside(piece.centre, box));
    if (picked.length === 0) throw new Error(`fix "${why}": no piece has its centre in the box`);
    if (!cut && !copy && !drop && !move && !paint) throw new Error(`fix "${why}": says neither cut, copy, drop, move nor paint`);
    const rest = pieces.filter((piece) => !picked.includes(piece));
    if (cut) {
      const halves = picked.map((piece) => ({ piece, ...split(source, piece, cut) }));
      const made = (side) => halves.filter((h) => h[side].length).map((h) => pieceOf(source, h[side], h.piece));
      rest.push(...made('outside'));
      picked = made('inside');
      if (picked.length === 0) throw new Error(`fix "${why}": there is nothing in the box to cut off`);
    }
    if (copy) {
      rest.push(...picked);
      picked = picked.map((piece) => copyOf(source, piece, copy));
    }
    if (!drop) rest.push(...picked.map((piece) => pieceOf(source, piece.triangles, { by: piece.by.map((v, k) => v + (move?.[k] ?? 0)), paint: paint ?? piece.paint })));
    pieces = rest;
    const done = [cut && 'cut off', copy && 'copied', drop && 'dropped', move && 'moved', paint && 'painted'].filter(Boolean).join(' and ');
    log.push(`${done}: ${picked.reduce((sum, p) => sum + p.triangles.length, 0)} triangles, ${why}`);
  }
  return { pieces, log };
}

/** A piece once more, with corners of its own. It grows around its middle, and then goes behind the mirror. */
function copyOf(source, { triangles, by, paint, centre }, { size = 1, mirror = {} }) {
  const { positions: P, normals: N, uvs: U, indices: I } = source;
  const planes = ['x', 'y', 'z'].map((axis) => mirror[axis]);
  const twins = new Map(); // by the corner they are a copy of
  const twin = (i) => {
    if (!twins.has(i)) {
      twins.set(i, P.length / 3);
      planes.forEach((plane, k) => {
        const v = centre[k] + (P[3 * i + k] + by[k] - centre[k]) * size;
        P.push(plane === undefined ? v : 2 * plane - v);
        N.push(plane === undefined ? N[3 * i + k] : -N[3 * i + k]);
      });
      U.push(U[2 * i], U[2 * i + 1]);
    }
    return twins.get(i);
  };
  // An image is inside out until its corners run the other way round.
  const order = planes.filter((plane) => plane !== undefined).length % 2 ? [0, 2, 1] : [0, 1, 2];
  return pieceOf(source, triangles.map((t) => I.push(...order.map((k) => twin(I[3 * t + k]))) / 3 - 1), { paint });
}

/** The triangles of a piece inside a box and outside it. Those across the border are cut along it. */
export function split({ positions: P, normals: N, uvs: U, indices: I }, { triangles, by }, [min, max]) {
  const sides = { inside: [], outside: [] };
  /** A new corner on the line between two others. */
  const between = (a, b, part) => {
    for (const [list, width] of [[P, 3], [N, 3], [U, 2]]) for (let k = 0; k < width; k++) list.push(list[width * a + k] * (1 - part) + list[width * b + k] * part);
    return P.length / 3 - 1;
  };
  const fan = (ring) => ring.slice(2).map((corner, c) => I.push(ring[0], ring[c + 1], corner) / 3 - 1);
  for (const t of triangles) {
    // One side of the box after the other takes off what is beyond it.
    let ring = [I[3 * t], I[3 * t + 1], I[3 * t + 2]];
    const beyond = [];
    for (const [k, edge, sign] of [0, 1, 2].flatMap((k) => [[k, min[k], 1], [k, max[k], -1]])) {
      const depth = ring.map((i) => sign * (P[3 * i + k] + by[k] - edge));
      if (depth.every((d) => d >= 0)) continue; // nothing is beyond this side, also when all of it lies on the border
      const [near, far] = [[], []];
      ring.forEach((i, c) => {
        const next = (c + 1) % ring.length;
        if (depth[c] >= 0) near.push(i);
        if (depth[c] <= 0) far.push(i);
        if (depth[c] * depth[next] < 0) {
          const corner = between(i, ring[next], depth[c] / (depth[c] - depth[next]));
          near.push(corner);
          far.push(corner);
        }
      });
      if (far.length > 2) beyond.push(far);
      ring = near.length > 2 ? near : [];
      if (ring.length === 0) break;
    }
    if (ring.length === 0) sides.outside.push(t);
    else if (beyond.length === 0) sides.inside.push(t);
    else {
      sides.inside.push(...fan(ring));
      sides.outside.push(...beyond.flatMap(fan));
    }
  }
  return sides;
}

// --- the rig: which pieces make which part ---

/** Every piece goes to the first part with a box around its centre. What nobody claims is the body. */
function sortPieces(pieces, rig) {
  const parts = [{ name: 'body', pieces: [] }, ...rig.parts.map((part) => ({ ...part, pieces: [] }))];
  for (const piece of pieces) {
    const owner = parts.find((part) => [part.box, ...(part.boxes ?? [])].some((box) => box && inside(piece.centre, box)));
    (owner ?? parts[0]).pieces.push(piece);
  }
  for (const part of parts) {
    if ((part.box || part.boxes) && part.pieces.length === 0) throw new Error(`${part.name}: no piece has its centre in the box`);
    if (part.parent && !parts.some((p) => p.name === part.parent)) throw new Error(`${part.name}: there is no part "${part.parent}"`);
  }
  return parts;
}

// --- write: plain glTF, front to +z, metres, standing on the ground in the middle ---

/** From the axes of the source to glTF's, where the front looks along +z. */
const TURN = { '+x': ([x, y, z]) => [-z, y, x], '-x': ([x, y, z]) => [z, y, -x], '+z': (p) => p, '-z': ([x, y, z]) => [-x, y, -z] };

/** Tip something that points `degrees` above the horizon down to level, around the sideways axis through `origin`. */
function level([x, y, z], origin, degrees) {
  const [dy, dz] = [y - origin[1], z - origin[2]];
  const [sin, cos] = [Math.sin(degrees * DEG), Math.cos(degrees * DEG)];
  return [x, origin[1] + dy * cos - dz * sin, origin[2] + dy * sin + dz * cos];
}

function bake(source, pieces, rig, size) {
  const turn = TURN[rig.front];
  const sorted = sortPieces(pieces, rig);
  const boxOf = (part) => bounds(part.pieces.flatMap((piece) => [piece.min, piece.max]));
  /** The corners of the room a part takes as it is drawn. One that borrows the mesh of another may be wider or narrower than its own pieces. */
  const drawn = (part) => {
    if (!part.pieces.length) return [];
    const { min, max, centre, size } = boxOf(part);
    const like = part.like && boxOf(sorted.find((p) => p.name === part.like)).size;
    if (!like) return [min, max];
    return [-1, 1].map((side) => centre.map((v, k) => v + (side * like[k] * size[1]) / like[1] / 2));
  };
  const all = bounds(sorted.flatMap(drawn).map(turn));
  const scale = Math.min(size.width / all.size[0], size.height / all.size[1], size.length / all.size[2]);
  /** A point of the source, in metres from where the car stands. */
  const place = (p) => {
    const [x, y, z] = turn(p);
    return [(x - all.centre[0]) * scale, (y - all.min[1]) * scale, (z - all.centre[2]) * scale];
  };

  const parts = sorted.map((part) => {
    const corners = part.pieces.flatMap((piece) => [piece.min, piece.max]).map(place);
    const box = corners.length ? bounds(corners) : null;
    const origin = part.name === 'body' ? [0, 0, 0] : part.origin ? place(part.origin) : box?.centre;
    if (!origin) throw new Error(`${part.name}: a part without pieces needs an origin`);
    return { ...part, box, origin };
  });
  const named = (name) => parts.find((p) => p.name === name);
  /** A point of the car, or a direction, once this part and what it hangs on have been put level. */
  const settle = (point, part, direction = false) => {
    for (let p = part; p; p = named(p.parent)) if (p.level) point = level(point, direction ? [0, 0, 0] : p.origin, p.level);
    return point;
  };
  /** Meshes are numbered in the order of the parts that have one of their own. */
  const meshOf = (part) => parts.filter((p) => p.pieces.length && !p.like).indexOf(part);

  const meshes = [];
  const nodes = parts.map((part) => {
    const parent = named(part.parent);
    const origin = parent ? settle(part.origin, parent) : part.origin;
    const from = parent ? settle(parent.origin, named(parent.parent)) : [0, 0, 0];
    const node = { name: part.name, translation: origin.map((v, k) => round(v - from[k])), extras: { ...part.extras } };
    const like = named(part.like);
    if (like) {
      // The same mesh once more: turned around on the other side of the car, and as big as the pieces it stands in for.
      if (Math.sign(like.origin[0]) !== Math.sign(part.origin[0])) node.rotation = [0, 1, 0, 0];
      const ratio = round(part.box.size[1] / like.box.size[1]);
      if (ratio !== 1) node.scale = [ratio, ratio, ratio];
    } else if (part.pieces.length) {
      meshes.push(cutOut(source, part, (p) => settle(place(p), part).map((v, k) => v - part.origin[k]), (n) => settle(turn(n), part, true)));
    }
    if (part.pieces.length) node.mesh = meshOf(like ?? part);
    if (part.name.startsWith('wheel')) node.extras.radius = round(part.box.size[1] / 2);
    if (Object.keys(node.extras).length === 0) delete node.extras;
    return node;
  });
  parts.forEach((part, i) => {
    const parent = parts.findIndex((p) => p.name === part.parent);
    if (parent >= 0) (nodes[parent].children ??= []).push(i);
  });
  const roots = parts.flatMap((part, i) => (part.parent ? [] : [i]));
  return { nodes, roots, meshes, scale, size: all.size.map((v) => v * scale), parts };
}

/** The triangles of a part as a mesh of its own. `place` moves a point of the source, `direct` turns a direction. */
function cutOut(source, part, place, direct) {
  const { positions: P, normals: N, uvs: U, indices: I } = source;
  const mesh = { positions: [], normals: [], uvs: [], indices: [] };
  for (const piece of part.pieces) {
    const renumber = new Map(); // of its own: two halves of a cut share corners, and one of them may be moved or painted
    const first = mesh.positions.length / 3;
    for (const t of piece.triangles) {
      for (let k = 0; k < 3; k++) {
        const i = I[3 * t + k];
        if (!renumber.has(i)) {
          renumber.set(i, first + renumber.size);
          mesh.positions.push(...place([0, 1, 2].map((k) => P[3 * i + k] + piece.by[k])));
          const normal = direct(N.slice(3 * i, 3 * i + 3));
          mesh.normals.push(...normal.map((v) => v / Math.hypot(...normal)));
          mesh.uvs.push(...(piece.paint ?? [U[2 * i], U[2 * i + 1]]));
        }
        mesh.indices.push(renumber.get(i));
      }
    }
  }
  return mesh;
}

const round = (v) => Math.round(v * 1e5) / 1e5;

/** Put it all into one GLB file. */
function writeGlb({ nodes, roots, meshes }, source, generator) {
  const chunks = [];
  let length = 0;
  const bufferViews = [];
  const accessors = [];
  const add = (bytes, target) => {
    bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.byteLength, ...(target ? { target } : {}) });
    const padded = Buffer.alloc(Math.ceil(bytes.byteLength / 4) * 4);
    padded.set(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    chunks.push(padded);
    length += padded.length;
    return bufferViews.length - 1;
  };
  const floats = (list, type, withBounds) => {
    const width = WIDTH[type];
    const view = add(new Float32Array(list), 34962);
    const range = (pick) => Array.from({ length: width }, (_, k) => pick(...list.filter((_, i) => i % width === k).map(Math.fround)));
    accessors.push({ bufferView: view, componentType: 5126, count: list.length / width, type, ...(withBounds ? { min: range(Math.min), max: range(Math.max) } : {}) });
    return accessors.length - 1;
  };
  const gltfMeshes = meshes.map((m) => {
    const attributes = { POSITION: floats(m.positions, 'VEC3', true), NORMAL: floats(m.normals, 'VEC3'), TEXCOORD_0: floats(m.uvs, 'VEC2') };
    const big = m.positions.length / 3 > 65535;
    accessors.push({ bufferView: add(big ? new Uint32Array(m.indices) : new Uint16Array(m.indices), 34963), componentType: big ? 5125 : 5123, count: m.indices.length, type: 'SCALAR' });
    return { primitives: [{ attributes, indices: accessors.length - 1, material: 0 }] };
  });
  const picture = add(source.image.bytes);
  const gltf = {
    asset: { version: '2.0', generator, extras: source.about },
    scene: 0,
    scenes: [{ nodes: roots }],
    nodes,
    meshes: gltfMeshes,
    materials: [{ name: 'paint', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.9 } }],
    textures: [{ sampler: 0, source: 0 }],
    samplers: [{ magFilter: 9729, minFilter: 9987 }],
    images: [{ bufferView: picture, mimeType: source.image.type }],
    accessors,
    bufferViews,
    buffers: [{ byteLength: length }],
  };
  const text = Buffer.from(JSON.stringify(gltf));
  const json = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
  const header = Buffer.alloc(12);
  const chunk = (kind, bytes) => {
    const head = Buffer.alloc(8);
    head.writeUInt32LE(bytes.length, 0);
    head.writeUInt32LE(kind, 4);
    return [head, bytes];
  };
  const body = [...chunk(0x4e4f534a, json), ...chunk(0x004e4942, Buffer.concat(chunks))];
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + body.reduce((sum, b) => sum + b.length, 0), 8);
  return Buffer.concat([header, ...body]);
}

/**
 * The game's GLB file for one car. `source` is the file from Tripo, `rig` what tools/rigs says about it, and `size` the
 * length, width and height the car may have, from data/cars.json.
 */
export async function bakeCar(source, rig, size) {
  const model = await readSource(source);
  const { pieces, log } = repair(model, findPieces(model), rig.fix);
  const baked = bake(model, pieces, rig, size);
  return { ...baked, log, file: writeGlb(baked, model, `Junk Battle tools/bake-car.mjs, from ${rig.source}`) };
}

// --- run ---

const column = (list) => list.map((v) => v.toFixed(3).padStart(7)).join('');

async function run([id, flag]) {
  if (!id) throw new Error('which car? node tools/bake-car.mjs <car id> [--pieces | --check]');
  const path = (name) => new URL(`../${name}`, import.meta.url);
  const source = readFileSync(path(`assets/models/source/${id}.glb`));
  if (flag === '--pieces') {
    const model = await readSource(source);
    const pieces = findPieces(model);
    console.log(`${id}: ${pieces.length} pieces, ${model.indices.length / 3} triangles. Coordinates of the source file.`);
    console.log('  #  triangles   centre x      y      z     size x      y      z');
    pieces.forEach((p, i) => console.log(String(i).padStart(3), String(p.triangles.length).padStart(8), '  ', column(p.centre), '  ', column(p.size)));
    return;
  }
  const rig = JSON.parse(readFileSync(path(`tools/rigs/${id}.json`), 'utf8'));
  const car = JSON.parse(readFileSync(path('data/cars.json'), 'utf8')).cars.find((c) => c.id === id);
  if (!car) throw new Error(`data/cars.json has no car "${id}"`);
  const baked = await bakeCar(source, rig, car.size);
  const target = path(`assets/models/${id}.glb`);
  if (flag === '--check') {
    const same = existsSync(target) && readFileSync(target).equals(baked.file);
    console.log(`assets/models/${id}.glb ${same ? 'is what the source and the rig give' : 'is out of date: bake it again'}`);
    process.exitCode = same ? 0 : 1;
    return;
  }
  writeFileSync(target, baked.file);
  for (const line of baked.log) console.log(line);
  let total = 0;
  for (const part of baked.parts) {
    const triangles = part.pieces.reduce((sum, p) => sum + p.triangles.length, 0);
    total += triangles;
    console.log(part.name.padEnd(10), String(part.pieces.length).padStart(3), 'pieces', String(triangles).padStart(5), 'triangles', part.like ? `(drawn as ${part.like})` : '', '  at', column(part.origin));
  }
  const [width, height, length] = baked.size;
  console.log(`${id}: ${(baked.file.length / 1024).toFixed(0)} kB, ${total} triangles, 1 unit of the source = ${baked.scale.toFixed(3)} m`);
  console.log(`  ${length.toFixed(2)} m long, ${width.toFixed(2)} m wide, ${height.toFixed(2)} m high (may be ${car.size.length} x ${car.size.width} x ${car.size.height})`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await run(process.argv.slice(2));
