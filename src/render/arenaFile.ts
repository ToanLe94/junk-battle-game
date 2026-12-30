import { readChunks } from './glb';

// Reads an arena as tools/arena/pack.py writes it. Its numbers go to the graphics card as they are, so all this does is
// find them. No Babylon in here, so the unit tests read the same files in Node.

/** One attribute of all corners of a mesh. */
export interface Column {
  /** Straight from the file: `stride` bytes for every corner. */
  bytes: Uint8Array;
  stride: number;
  /** How many numbers a corner has, and what kind, as WebGL counts them. */
  size: number;
  type: number;
  /** The largest number of its kind stands for 1. */
  normalized: boolean;
}

export type ColumnName = 'position' | 'normal' | 'extra' | 'color' | 'uv';

export interface ArenaMesh {
  name: string;
  columns: Partial<Record<ColumnName, Column>>;
  corners: number;
  indices: Uint16Array | Uint32Array;
  /** This many indices, from the first one on, make faces with ink around them. */
  lined: number;
  /** Positions go from 0 to 1. This is where 0 is in the arena, and how many metres further 1 is. */
  low: number[];
  size: number[];
}

export interface ArenaFile {
  meshes: Record<string, ArenaMesh>;
  pictures: Record<string, { type: string; bytes: Uint8Array }>;
  /** What it was built from: a part of data/arenas.json. */
  layout: unknown;
  /** How many metres of ground its picture shows, if it says so. */
  across?: number;
}

const NAMES: Record<string, ColumnName> = { POSITION: 'position', NORMAL: 'normal', _EXTRA: 'extra', COLOR_0: 'color', TEXCOORD_0: 'uv' };
const WIDTH: Record<string, number> = { VEC2: 2, VEC3: 3, VEC4: 4 };
const UNSIGNED_SHORT = 5123;

export function readArena(file: Uint8Array): ArenaFile {
  const { gltf, bin } = readChunks(file);
  /** A copy of a part of the file. Lists of numbers have to start at an even address, and a copy always does. */
  const cut = (view: number): Uint8Array => {
    const { byteOffset = 0, byteLength } = gltf.bufferViews[view];
    return new Uint8Array(bin.buffer, bin.byteOffset + byteOffset, byteLength).slice();
  };

  const meshes: ArenaFile['meshes'] = {};
  for (const { mesh, translation = [0, 0, 0], scale = [1, 1, 1] } of gltf.nodes) {
    const { name = '', primitives: [{ attributes, indices }], extras } = gltf.meshes[mesh!];
    const columns = Object.entries(attributes).map(([key, index]): [ColumnName, Column] => {
      const { bufferView, componentType, type, normalized = false } = gltf.accessors[index];
      return [NAMES[key], {
        bytes: cut(bufferView), stride: gltf.bufferViews[bufferView].byteStride!, size: WIDTH[type], type: componentType, normalized,
      }];
    });
    const list = gltf.accessors[indices];
    const { buffer } = cut(list.bufferView);
    meshes[name] = {
      name,
      columns: Object.fromEntries(columns),
      corners: gltf.accessors[attributes.POSITION].count,
      indices: list.componentType === UNSIGNED_SHORT ? new Uint16Array(buffer, 0, list.count) : new Uint32Array(buffer, 0, list.count),
      lined: extras?.lined ?? 0,
      low: translation,
      size: scale,
    };
  }
  const pictures = Object.fromEntries((gltf.images ?? []).map((p) => [p.name, { type: p.mimeType, bytes: cut(p.bufferView) }]));
  return { meshes, pictures, layout: gltf.asset?.extras?.layout, across: gltf.asset?.extras?.ground as number | undefined };
}
