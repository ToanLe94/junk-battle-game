// Reads a car model: a GLB file as `tools/bake-car.mjs` writes it (design/systems/car-models.md).
// That is plain glTF 2.0 without extensions: named nodes that are moved, turned around the vertical axis and scaled,
// float attributes and one picture. No Babylon in here, so the unit tests read the same files in Node.

export interface GlbMesh {
  /** Metres from the origin of the part. Game axes: x to the right, y up, z forward. */
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
  /** Fewer triangles over the same corners, for a car that is far away. Wheels have none. */
  far?: Uint32Array;
}

/** What the file says about a part on top of its shape. Angles in degrees. Where each comes from: design/systems/car-models.md, 4.8. */
export interface Extras {
  /** Of a wheel, metres. */
  radius?: number;
  /** How far a lid turns to close. */
  swing?: number;
  /** How far a gun tips up when it fires, instead of jumping back. */
  kick?: number;
  /** How low a gun may point: how far up it has to stay when it is turned this far. See `liftOf` in rig.ts. */
  floor?: [turned: number, least: number][];
  /** From where to where a turret can turn, to the right of the nose. Without it, all the way round. See `turnOf` in rig.ts. */
  reach?: [from: number, to: number];
}

/** A named piece of a model. Without a mesh it only marks a spot, like the end of a barrel. */
export interface GlbPart {
  name: string;
  /** Place in `parts` of the part it hangs on, or -1. Parents come before their children. */
  parent: number;
  /** Its origin, in metres from the origin of its parent. */
  x: number;
  y: number;
  z: number;
  /** Turned this far to the right around the vertical axis, radians. */
  yaw: number;
  scale: number;
  /** Place in `meshes`, or -1. Several parts may share one mesh. */
  mesh: number;
  extras: Extras;
}

export interface Glb {
  parts: GlbPart[];
  meshes: GlbMesh[];
  /** The one picture every mesh is painted with. */
  image: { type: string; bytes: Uint8Array };
}

const GLTF = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;
const FLOAT = 5126;
const INDEX_BYTES: Record<number, number> = { 5123: 2, 5125: 4 };
const WIDTH: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3 };

interface Node {
  name?: string;
  mesh?: number;
  children?: number[];
  translation?: number[];
  rotation?: number[];
  scale?: number[];
  matrix?: number[];
  extras?: Extras;
}
interface Gltf {
  asset?: { extras?: Record<string, unknown> };
  extensionsRequired?: string[];
  scene?: number;
  scenes: { nodes: number[] }[];
  nodes: Node[];
  meshes: {
    name?: string;
    primitives: { attributes: Record<string, number>; indices: number; mode?: number; extras?: { far?: number } }[];
    extras?: Record<string, number>;
  }[];
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string; normalized?: boolean }[];
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
  images?: { name?: string; bufferView: number; mimeType: string }[];
}

/** The two chunks of a GLB file: a list of what it holds, and the numbers. */
export function readChunks(file: Uint8Array): { gltf: Gltf; bin: DataView } {
  const data = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (file.byteLength < 20 || data.getUint32(0, true) !== GLTF || data.getUint32(4, true) !== 2) throw new Error('not a GLB file, version 2');
  let gltf: Gltf | null = null;
  let bin: DataView | null = null;
  for (let at = 12; at + 8 <= file.byteLength; ) {
    const length = data.getUint32(at, true);
    const kind = data.getUint32(at + 4, true);
    const chunk = file.subarray(at + 8, at + 8 + length);
    if (kind === JSON_CHUNK) gltf = JSON.parse(new TextDecoder().decode(chunk));
    else if (kind === BIN_CHUNK) bin = new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength);
    at += 8 + length;
  }
  if (!gltf || !bin) throw new Error('a GLB file needs a JSON and a BIN chunk');
  return { gltf, bin };
}

export function readGlb(file: Uint8Array): Glb {
  const { gltf, bin } = readChunks(file);
  if (gltf.extensionsRequired?.length) throw new Error(`bake the model first: it needs ${gltf.extensionsRequired.join(', ')}`);
  const [picture] = gltf.images ?? [];
  if (!picture || gltf.images!.length !== 1) throw new Error('a model has exactly one picture');

  /** Where each number of an accessor is in the file, `width` of them for every element. */
  const layout = (index: number, width: number, float: boolean) => {
    const a = gltf.accessors[index];
    const bytes = float ? (a.componentType === FLOAT ? 4 : 0) : (INDEX_BYTES[a.componentType] ?? 0);
    if (WIDTH[a.type] !== width || !bytes) throw new Error(`accessor ${index}: unexpected kind of numbers`);
    const view = gltf.bufferViews[a.bufferView];
    const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const stride = view.byteStride ?? width * bytes;
    return { length: a.count * width, bytes, at: (i: number) => start + Math.floor(i / width) * stride + (i % width) * bytes };
  };
  const floats = (index: number, width: number): Float32Array => {
    const { length, at } = layout(index, width, true);
    return Float32Array.from({ length }, (_, i) => bin.getFloat32(at(i), true));
  };
  const indices = (index: number): Uint32Array => {
    const { length, bytes, at } = layout(index, 1, false);
    return Uint32Array.from({ length }, (_, i) => (bytes === 2 ? bin.getUint16(at(i), true) : bin.getUint32(at(i), true)));
  };

  const meshes = gltf.meshes.map(({ primitives }, i): GlbMesh => {
    const [p] = primitives;
    if (primitives.length !== 1 || (p.mode ?? 4) !== 4) throw new Error(`mesh ${i}: expected one list of triangles`);
    const far = p.extras?.far;
    const mesh = {
      positions: floats(p.attributes.POSITION, 3), normals: floats(p.attributes.NORMAL, 3), uvs: floats(p.attributes.TEXCOORD_0, 2),
      indices: indices(p.indices), ...(far === undefined ? {} : { far: indices(far) }),
    };
    // In glTF, x is to the left of something that faces +z. In the game it is to the right.
    for (const list of [mesh.positions, mesh.normals]) for (let k = 0; k < list.length; k += 3) list[k] = -list[k];
    return mesh;
  });

  const parts: GlbPart[] = [];
  const visit = (index: number, parent: number): void => {
    const node = gltf.nodes[index];
    const [x = 0, y = 0, z = 0] = node.translation ?? [];
    const [qx = 0, qy = 0, qz = 0, qw = 1] = node.rotation ?? [];
    const [sx = 1, sy = 1, sz = 1] = node.scale ?? [];
    const even = Math.abs(sx - sy) < 1e-6 && Math.abs(sx - sz) < 1e-6;
    if (node.matrix || Math.abs(qx) > 1e-6 || Math.abs(qz) > 1e-6 || !even) throw new Error(`part ${node.name}: may only be moved, turned around y and scaled evenly`);
    const place = parts.push({
      name: node.name ?? '', parent, x: -x, y, z, yaw: -2 * Math.atan2(qy, qw), scale: sx, mesh: node.mesh ?? -1, extras: node.extras ?? {},
    }) - 1;
    for (const child of node.children ?? []) visit(child, place);
  };
  for (const root of gltf.scenes[gltf.scene ?? 0].nodes) visit(root, -1);

  const view = gltf.bufferViews[picture.bufferView];
  const bytes = new Uint8Array(bin.buffer, bin.byteOffset + (view.byteOffset ?? 0), view.byteLength);
  return { parts, meshes, image: { type: picture.mimeType, bytes } };
}
