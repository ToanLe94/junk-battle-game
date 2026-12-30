// Turns a car model as Tripo exports it into the GLB the game loads (design/systems/car-models.md).
//
//   node tools/bake-car.mjs <car id>            assets/models/source/<id>.glb + tools/rigs/<id>.json -> assets/models/<id>.glb
//   node tools/bake-car.mjs <car id> --pieces   only list the loose pieces of the source, to write a rig from
//   node tools/bake-car.mjs <car id> --check    only say whether the baked file is what the source and the rig give
//
// A Smart Mesh model from Tripo is dozens of loose pieces: every wheel, pipe and plate is a mesh of its own. The rig says
// which of them move together, by naming boxes in the coordinates of the source file. Everything else is the body.
// What Tripo got wrong is put right on the way, as `fix` in the rig says. The source itself is never edited.
// A part that another car has better can come from there, as `guest` in the rig says: tools/guest.mjs makes its file,
// assets/models/source/guests/<id>.glb.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';

const DEG = Math.PI / 180;

// --- read: a GLB with meshopt compression and quantized numbers, one mesh, one picture ---

const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3 };
const NUMBERS = {
  5120: [1, 'getInt8', 127], 5121: [1, 'getUint8', 255], 5122: [2, 'getInt16', 32767], 5123: [2, 'getUint16', 65535],
  5125: [4, 'getUint32', 1], 5126: [4, 'getFloat32', 1],
};

export async function readSource(bytes) {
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

/** Some triangles as a piece: where it is and how big. A repair may have moved it `by` this much, given it one colour, or said which part it is. */
function pieceOf({ positions: P, indices: I }, triangles, { by = [0, 0, 0], paint, part } = {}) {
  const corners = triangles.flatMap((t) => [I[3 * t], I[3 * t + 1], I[3 * t + 2]]).map((i) => [0, 1, 2].map((k) => P[3 * i + k] + by[k]));
  return { triangles, by, paint, part, ...bounds(corners) };
}

/** The loose pieces: triangles that hang together. Sorted from the ground up, so the list reads like the car. */
export function findPieces(source) {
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

export const inside = (p, [min, max]) => p.every((v, k) => v >= min[k] && v <= max[k]);

// --- repairs: what Tripo got wrong, put right before the pieces are sorted ---

/**
 * A model can come with a piece too many or too few, one in the wrong place, two that have grown together, or black where
 * no picture showed it. Every entry of `fix` picks pieces by a box around their centre. The entries are done in the order
 * of the list:
 *   "cut": box                only what is inside this second box: it comes off, and is a piece of its own from then on
 *   "outline": { x: corners } with a cut: of what is inside the box, only what is also inside this shape, seen along that
 *                             axis of the file: its corners one after the other, each with the two other axes in the order
 *                             x, y, z. It has no dents. That is how a window gets slanted sides and blunt corners
 *   "snap": distance          with a cut: corners closer than this to a side of the box go onto it first. Without it, a cut
 *                             right next to a row of corners leaves splinters, and the black line shows through them
 *   "copy": { size, turn, mirror }  leave it as it is, and go on with a copy: `size` times as big, one number or one for
 *                             each axis, then turned by [x, y, z] degrees around the axes of the file, one after the other,
 *                             or its image in a mirror that stands across an axis of the file, like { "x": -0.2 }
 *   "drop": true              leave it out
 *   "move": [x, y, z]         put it this much further
 *   "paint": [u, v]           give it the one colour that is at this spot of the picture, 0 to 1 from the top left
 *   "thin": distance         with fewer triangles over the same corners, nowhere further off than this. It pays for
 *                             triangles that are needed elsewhere. For places that nobody looks at
 *   "part": name              it belongs to this part from now on, whatever the boxes of the parts say. A pane that was cut
 *                             out of a wall has its middle where the rest of that wall has it: no box could tell them apart
 */
export function repair(source, pieces, fixes = []) {
  const log = [];
  for (const { why, box, cut, outline, snap = 0, copy, drop, move, paint, thin, part } of fixes) {
    let picked = pieces.filter((piece) => inside(piece.centre, box));
    if (picked.length === 0) throw new Error(`fix "${why}": no piece has its centre in the box`);
    if (!cut && !copy && !drop && !move && !paint && !thin && !part) throw new Error(`fix "${why}": says neither cut, copy, drop, move, paint, thin nor part`);
    if (outline && !cut) throw new Error(`fix "${why}": an outline needs a cut, whose box says how deep it goes`);
    const rest = pieces.filter((piece) => !picked.includes(piece));
    if (cut) {
      for (const piece of picked) settleOn(source, piece, cut, snap);
      const edges = outline && edgesOf(outline, why);
      const halves = picked.map((piece) => ({ piece, ...split(source, piece, cut, edges) }));
      const made = (side) => halves.filter((h) => h[side].length).map((h) => pieceOf(source, h[side], h.piece));
      rest.push(...made('outside'));
      picked = made('inside');
      if (picked.length === 0) throw new Error(`fix "${why}": there is nothing in the box to cut off`);
    }
    if (copy) {
      rest.push(...picked);
      picked = picked.map((piece) => copyOf(source, piece, copy));
    }
    if (thin) picked = picked.map((piece) => thinned(source, piece, thin));
    if (!drop) rest.push(...picked.map((piece) => pieceOf(source, piece.triangles, { by: piece.by.map((v, k) => v + (move?.[k] ?? 0)), paint: paint ?? piece.paint, part: part ?? piece.part })));
    pieces = rest;
    const done = [cut && 'cut off', copy && 'copied', drop && 'dropped', move && 'moved', paint && 'painted', thin && 'thinned out', part && `made "${part}"`].filter(Boolean).join(' and ');
    log.push(`${done}: ${picked.reduce((sum, p) => sum + p.triangles.length, 0)} triangles, ${why}`);
  }
  return { pieces, log };
}

/** Turn a point by so many degrees around x, then around y, then around z. */
function turned(point, degrees) {
  degrees.forEach((angle, axis) => {
    const [a, b] = [(axis + 1) % 3, (axis + 2) % 3];
    const [sin, cos] = [Math.sin(angle * DEG), Math.cos(angle * DEG)];
    [point[a], point[b]] = [point[a] * cos - point[b] * sin, point[a] * sin + point[b] * cos];
  });
  return point;
}

/** A piece once more, with corners of its own. It grows around its middle, turns around it, and then goes behind the mirror. */
function copyOf(source, { triangles, by, paint, part, centre }, { size = 1, turn = [0, 0, 0], mirror = {} }) {
  const { positions: P, normals: N, uvs: U, indices: I } = source;
  const grown = [0, 1, 2].map((k) => (Array.isArray(size) ? size[k] : size));
  const planes = ['x', 'y', 'z'].map((axis) => mirror[axis]);
  const twins = new Map(); // by the corner they are a copy of
  const twin = (i) => {
    if (!twins.has(i)) {
      twins.set(i, P.length / 3);
      const off = turned([0, 1, 2].map((k) => (P[3 * i + k] + by[k] - centre[k]) * grown[k]), turn);
      // What is stretched along an axis faces that way less than it did. How long a normal is does not matter here.
      const normal = turned([0, 1, 2].map((k) => N[3 * i + k] / grown[k]), turn);
      planes.forEach((plane, k) => {
        const v = centre[k] + off[k];
        P.push(plane === undefined ? v : 2 * plane - v);
        N.push(plane === undefined ? normal[k] : -normal[k]);
      });
      U.push(U[2 * i], U[2 * i + 1]);
    }
    return twins.get(i);
  };
  // An image is inside out until its corners run the other way round.
  const order = planes.filter((plane) => plane !== undefined).length % 2 ? [0, 2, 1] : [0, 1, 2];
  return pieceOf(source, triangles.map((t) => I.push(...order.map((k) => twin(I[3 * t + k]))) / 3 - 1), { paint, part });
}

/** What a corner may not lose when triangles go, next to its place: its normal and its spot of the picture. */
export function detailsOf({ positions, normals, uvs }) {
  return Float32Array.from({ length: (positions.length / 3) * 5 }, (_, i) => {
    const [corner, k] = [Math.floor(i / 5), i % 5];
    return k < 3 ? normals[3 * corner + k] : uvs[2 * corner + k - 3];
  });
}

/** What a whole unit of those counts, against distances in units of the source. */
export const THIN_WEIGHTS = [0.004, 0.004, 0.004, 0.3, 0.3];

/** A piece with fewer triangles, over some of its corners. */
function thinned(source, piece, distance) {
  const shape = cutOut(source, { pieces: [{ ...piece, paint: undefined }] }, (p) => p, (n) => n);
  const [left] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(shape.indices), Float32Array.from(shape.positions), 3, detailsOf(shape), 5, THIN_WEIGHTS, null, 0, distance, ['ErrorAbsolute'],
  );
  const { positions: P, indices: I } = source;
  // Its corners are numbered in the order in which its triangles meet them.
  const corners = [...new Set(piece.triangles.flatMap((t) => I.slice(3 * t, 3 * t + 3)))];
  const first = I.length / 3;
  for (const i of left) I.push(corners[i]);
  return { ...piece, ...pieceOf({ positions: P, indices: I }, Array.from({ length: left.length / 3 }, (_, t) => first + t), piece) };
}

/** Put the corners of a piece that are closer than `reach` to a side of the box onto that side. */
export function settleOn({ positions: P, indices: I }, { triangles, by }, sides, reach) {
  for (const i of new Set(triangles.flatMap((t) => I.slice(3 * t, 3 * t + 3)))) {
    for (let k = 0; k < 3; k++) for (const side of sides) if (Math.abs(P[3 * i + k] + by[k] - side[k]) < reach) P[3 * i + k] = side[k] - by[k];
  }
}

/**
 * The sides of an outline, for `split`: for each, the two axes it is drawn on, a point of it, and the direction that
 * points into the shape. `outline` is { x: [[y, z], ...] }, or the same with y and [x, z], or with z and [x, y].
 */
export function edgesOf(outline, why = 'a cut') {
  const [[name, corners], ...more] = Object.entries(outline);
  const axis = ['x', 'y', 'z'].indexOf(name);
  if (axis < 0 || more.length || !Array.isArray(corners) || corners.length < 3) throw new Error(`fix "${why}": an outline is seen along x, y or z, and has three corners or more`);
  const [a, b] = [0, 1, 2].filter((k) => k !== axis);
  const next = (i) => corners[(i + 1) % corners.length];
  // Twice what it holds, with a sign for the way its corners run.
  const round = Math.sign(corners.reduce((sum, [u, v], i) => sum + u * next(i)[1] - next(i)[0] * v, 0));
  return corners.map(([u, v], i) => {
    const [du, dv] = [next(i)[0] - u, next(i)[1] - v];
    const [fu, fv] = [next(i + 1)[0] - next(i)[0], next(i + 1)[1] - next(i)[1]];
    const long = Math.hypot(du, dv);
    if (!round || long < 1e-9 || (du * fv - dv * fu) * round < -1e-12) throw new Error(`fix "${why}": the outline has a dent, or a corner twice`);
    return { a, b, u, v, nu: (-dv * round) / long, nv: (du * round) / long };
  });
}

/**
 * The triangles of a piece inside a box and outside it. Those across the border are cut along it. With `edges`, from
 * `edgesOf`, inside is only what is inside that outline too.
 */
export function split({ positions: P, normals: N, uvs: U, indices: I }, { triangles, by }, [min, max], edges = []) {
  const sides = { inside: [], outside: [] };
  /** How far a corner is inside each side of the border, one after the other. */
  const borders = [
    ...[0, 1, 2].flatMap((k) => [[k, min[k], 1], [k, max[k], -1]]).map(([k, edge, sign]) => (i) => sign * (P[3 * i + k] + by[k] - edge)),
    // A corner of the outline that is a corner of the piece is on the border, not a hair inside or outside it: an outline
    // drawn through the corners of a plate takes that plate and nothing of its neighbours.
    ...edges.map(({ a, b, u, v, nu, nv }) => (i) => {
      const depth = (P[3 * i + a] + by[a] - u) * nu + (P[3 * i + b] + by[b] - v) * nv;
      return Math.abs(depth) < 1e-9 ? 0 : depth;
    }),
  ];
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
    for (const border of borders) {
      const depth = ring.map(border);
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

// --- a guest: a part that another car has better ---

/** The guest as it sits in this car: `size` times as big as in its own, with its middle `at` this point of the source. */
export function guestOf(guest, { size, at }) {
  const corners = Array.from({ length: guest.positions.length / 3 }, (_, i) => guest.positions.slice(3 * i, 3 * i + 3));
  const { centre } = bounds(corners);
  return { ...guest, positions: corners.flatMap((p) => p.map((v, k) => (v - centre[k]) * size + at[k])) };
}

/** Its pieces join those of the car. They come after the repairs: no box of those has to look out for them. The picture it brings has all of the car's own in it. */
function seat(source, guest, about) {
  const { positions, normals, uvs, indices } = guestOf(guest, about);
  const [corners, triangles] = [source.positions.length / 3, source.indices.length / 3];
  for (const [list, more] of [['positions', positions], ['normals', normals], ['uvs', uvs], ['indices', indices.map((i) => i + corners)]]) for (const v of more) source[list].push(v);
  source.image = guest.image;
  return findPieces(guest).map((piece) => pieceOf(source, piece.triangles.map((t) => t + triangles), { part: about.part ?? 'body' }));
}

// --- the rig: which pieces make which part ---

/** Every piece goes to the first part with a box around its centre. What nobody claims is the body. */
export function sortPieces(pieces, rig) {
  const parts = [{ name: 'body', pieces: [] }, ...rig.parts.map((part) => ({ ...part, pieces: [] }))];
  for (const piece of pieces) {
    const owner = parts.find((part) => (piece.part ? part.name === piece.part : [part.box, ...(part.boxes ?? [])].some((box) => box && inside(piece.centre, box))));
    if (piece.part && !owner) throw new Error(`a fix gives a piece to the part "${piece.part}", and there is none of that name`);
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

/** Bring something that points `degrees` to the right back to straight ahead, around the upright axis through `origin`. */
function straighten([x, y, z], origin, degrees) {
  const [dx, dz] = [x - origin[0], z - origin[2]];
  const [sin, cos] = [Math.sin(degrees * DEG), Math.cos(degrees * DEG)];
  return [origin[0] + dx * cos + dz * sin, y, origin[2] + dz * cos - dx * sin];
}

/**
 * For parts that hang on each other: `turns` says whether a part or what it hangs on is brought back to straight ahead,
 * and `face` does that with a point of it, or with a direction. `home` says where the origin of a part is.
 */
function facer(parts, home) {
  const parentOf = (part) => parts.find((p) => p.name === part.parent);
  const turns = (part) => !!part && (!!part.turn || turns(parentOf(part)));
  const face = (point, part, direction = false) => {
    if (!turns(part)) return point;
    const outer = face(point, parentOf(part), direction);
    return part.turn ? straighten(outer, direction ? [0, 0, 0] : face(home(part), parentOf(part)), part.turn) : outer;
  };
  return { turns, face };
}

/** Every corner of the triangles of a part, where the repairs have put them. */
const cornersOf = ({ positions: P, indices: I }, part) =>
  part.pieces.flatMap(({ triangles, by }) => triangles.flatMap((t) => [0, 1, 2].map((c) => [0, 1, 2].map((k) => P[3 * I[3 * t + c] + k] + by[k]))));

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
  /** A gun that points to the side is measured the way it ends up: straight ahead. */
  const ahead = facer(sorted, (part) => turn(part.origin ?? boxOf(part).centre));
  const all = bounds(sorted.flatMap((part) => (ahead.turns(part) ? cornersOf(source, part).map((p) => ahead.face(turn(p), part)) : drawn(part).map(turn))));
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
  const { face } = facer(parts, (part) => part.origin);
  /** A point of the car, or a direction, once this part and what it hangs on point straight ahead and are level. */
  const settle = (point, part, direction = false) => {
    point = face(point, part, direction);
    for (let p = part; p; p = named(p.parent)) if (p.level) point = level(point, direction ? [0, 0, 0] : face(p.origin, named(p.parent)), p.level);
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
      const mesh = cutOut(source, part, (p) => settle(place(p), part).map((v, k) => v - origin[k]), (n) => settle(turn(n), part, true));
      // The wheels of all cars are drawn in one go, near or far, and a pane of glass is a handful of triangles.
      if (!part.name.startsWith('wheel') && !part.name.startsWith('glass')) mesh.far = thin(mesh);
      meshes.push(mesh);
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
export function cutOut(source, part, place, direct) {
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

/** How far the surface of a car may be from its real place when it is drawn with fewer triangles, metres. See `far` in src/render/glb.ts. */
const FAR_OFF = 0.03;
/** What turns a corner of the picture, or a normal, counts against that: metres for a whole unit of it. */
const FAR_WEIGHTS = [0.02, 0.02, 0.02, 1, 1];

/** Fewer triangles over the same corners, for a car that is far away. */
function thin({ positions, normals, uvs, indices }) {
  const details = detailsOf({ positions, normals, uvs });
  const [left] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(indices), Float32Array.from(positions), 3, details, 5, FAR_WEIGHTS, null, 0, FAR_OFF, ['ErrorAbsolute', 'Prune'],
  );
  return [...left];
}

const round = (v) => Math.round(v * 1e5) / 1e5;

/** Put it all into one GLB file. */
export function writeGlb({ nodes, roots, meshes }, source, generator) {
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
    const triangles = (list) => {
      accessors.push({ bufferView: add(big ? new Uint32Array(list) : new Uint16Array(list), 34963), componentType: big ? 5125 : 5123, count: list.length, type: 'SCALAR' });
      return accessors.length - 1;
    };
    const indices = triangles(m.indices);
    return { primitives: [{ attributes, indices, material: 0, ...(m.far ? { extras: { far: triangles(m.far) } } : {}) }] };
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
 * length, width and height the car may have, from data/cars.json. `guest` is the file of its guest, if the rig has one.
 */
export async function bakeCar(source, rig, size, guest) {
  const model = await readSource(source);
  await MeshoptSimplifier.ready;
  const { pieces, log } = repair(model, findPieces(model), rig.fix);
  if (!rig.guest !== !guest) throw new Error(rig.guest ? 'the rig has a guest, and there is no file of it' : 'there is a guest, and the rig does not say where it sits');
  if (guest) {
    pieces.push(...seat(model, await readSource(guest), rig.guest));
    log.push(`seated: ${rig.guest.why}`);
  }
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
  const baked = await bakeCar(source, rig, car.size, rig.guest && readFileSync(path(`assets/models/source/guests/${id}.glb`)));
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
  const fewer = baked.meshes.reduce((sum, m) => sum + (m.far ? (m.indices.length - m.far.length) / 3 : 0), 0);
  console.log(`${id}: ${(baked.file.length / 1024).toFixed(0)} kB, ${total} triangles, ${total - fewer} from far away, 1 unit of the source = ${baked.scale.toFixed(3)} m`);
  console.log(`  ${length.toFixed(2)} m long, ${width.toFixed(2)} m wide, ${height.toFixed(2)} m high (may be ${car.size.length} x ${car.size.width} x ${car.size.height})`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await run(process.argv.slice(2));
