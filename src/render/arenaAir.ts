import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { ArenaMesh } from './arenaFile';
import type { Eye } from './arenaLook';
import { IN_THE_AIR } from './arenaToon';

// What hangs in the air of an arena: fences of energy, beams of light, and over the clouds lightning and the clouds themselves.
// What the attributes of a corner mean is written in tools/arena/jupiter/build.py, and for a fence with frames in tools/arena/ice/build.py.

/** Half of the thickest bolt in metres, as the file counts. */
const THICKEST = 0.8;
/** The light around a bolt reaches this many times as far as the bolt itself. */
const HALO = 7;

const SHEER_VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vPlace;
varying vec3 vNormal;
varying vec4 vColor;
varying vec2 vUV;
void main(void) {
  vec4 place = world * vec4(position, 1.0);
  vPlace = place.xyz;
  vNormal = normal;
  vColor = color;
  vUV = uv;
  gl_Position = viewProjection * place;
}`;

/**
 * Sheets of energy are a honeycomb of light, 62 centimetres from cell to cell, and now and then a wave of it runs along them. Those
 * with a `FRAME` around them have wider cells and are fuller, with lines in a paler shade of their own colour: tools/arena/ice/look.py.
 */
const SHEER_FRAGMENT = `
precision highp float;
uniform float uTime;
varying vec3 vPlace;
varying vec3 vNormal;
varying vec4 vColor;
varying vec2 vUV;
${IN_THE_AIR}
#ifdef FRAME
const float WIDE = 0.88;
#else
const float WIDE = 0.62;
#endif
const vec2 CELL = vec2(1.0, 1.7320508);
float reach(vec2 at) {
  at = abs(at);
  return max(at.x, dot(at, 0.5 * CELL));
}
void main(void) {
  if (vColor.a < 0.5) {
    // A beam: strongest at its foot, and soft at its sides.
    float facing = abs(dot(normalize(vNormal), normalize(cameraPosition - vPlace)));
    gl_FragColor = vec4(vColor.rgb, 0.17 * (1.0 - smoothstep(0.0, 1.0, vUV.y)) * smoothstep(0.0, 0.9, facing));
    return;
  }
  vec2 at = vUV / WIDE;
  float side = min(reach(mod(at + 0.5 * CELL, CELL) - 0.5 * CELL), reach(mod(at, CELL) - 0.5 * CELL));
  float w = fwidth(side);
  float line = smoothstep(0.449 - 0.015 - w, 0.449 + 0.015 + w, side + 0.02 * clamp((distance(cameraPosition, vPlace) - 60.0) / 100.0, 0.0, 1.0));
  float calm = 0.72 + 0.16 * sin(vUV.x * 0.7 + vPlace.x) * sin(vUV.y * 1.1 + vPlace.z);
  float wave = fract(vUV.x * 0.045 + vUV.y * 0.02 - uTime * 0.16);
  line *= calm + 0.55 * smoothstep(0.86, 0.95, wave) * (1.0 - smoothstep(0.95, 1.0, wave));
#ifdef FRAME
  float rim = 1.3 * (2.0 * vColor.a - 1.004); // metres from here to the frame, up to those 1.3
  line = min(max(line, 1.0 - smoothstep(0.07, 0.16, rim)), 1.0);
  float fill = 0.40 + 0.10 * smoothstep(0.27, 0.48, side) + 0.16 * (1.0 - smoothstep(0.1, 1.3, rim));
  gl_FragColor = vec4(mix(vColor.rgb, vec3(1.0), 0.58 * line), min(fill + 0.52 * line, 0.94));
#else
  gl_FragColor = vec4(mix(vColor.rgb, vec3(0.749, 0.914, 0.957), min(line, 1.0)), min(0.20 + 0.52 * line, 0.9));
#endif
}`;

/** Every corner knows the middle of its cloud. The sheet turns to the camera around it, and stays upright. */
const CLOUD_VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec4 extra;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
uniform vec3 cameraPosition;
uniform float uTime;
varying vec3 vPlace;
varying vec2 vUV;
varying vec2 vLook;
void main(void) {
  vec3 middle = (world * vec4(position, 1.0)).xyz;
  // They drift a few metres to and fro, each at a time of its own.
  middle.xz += 3.0 * sin(uTime * vec2(0.050, 0.043) + middle.zx * 0.09);
  vec3 ahead = normalize(middle - cameraPosition);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), ahead) + vec3(1e-5, 0.0, 0.0));
  vPlace = middle + right * extra.x + cross(ahead, right) * extra.y;
  vUV = uv;
  vLook = extra.zw;
  gl_Position = viewProjection * vec4(vPlace, 1.0);
}`;

const CLOUD_FRAGMENT = `
precision highp float;
uniform sampler2D uPicture;
uniform vec3 cameraPosition;
varying vec3 vPlace;
varying vec2 vUV;
varying vec2 vLook;
void main(void) {
  vec4 cloud = texture2D(uPicture, vUV);
  // Nobody flies through a sheet: it is gone before the camera gets there.
  float near = smoothstep(5.0, 24.0, distance(cameraPosition, vPlace));
  gl_FragColor = vec4(mix(cloud.rgb * vLook.y, HAZE, vLook.x), cloud.a * near);
}`;

/** A ribbon that turns to the camera around the line it runs along. Every bolt strikes in a rhythm of its own. */
const BOLT_VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec4 color;
uniform mat4 world;
uniform mat4 viewProjection;
uniform vec3 cameraPosition;
uniform float uTime;
uniform float uStill;
varying float vSide;
varying float vLight;
float dice(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main(void) {
  vec3 place = (world * vec4(position, 1.0)).xyz;
  float number = floor(color.a * 255.0 + 0.5);
  // It strikes, flickers once, stands for a moment and is gone. A strike comes every two to five seconds.
  float every = 2.0 + 3.0 * dice(number);
  float at = fract(uTime / every + dice(number + 7.0)) * every;
  float strike = at < 0.07 ? 1.0 : at < 0.13 ? 0.25 : 1.0 - smoothstep(0.35, 0.75, at);
  vLight = uStill > 0.5 ? 0.8 * step(0.4, dice(number)) : strike;
  vec3 eye = cameraPosition - place;
  vec3 side = normalize(cross(normal, eye) + vec3(1e-5, 0.0, 0.0));
  // Never thinner than about a pixel.
  float thick = max(color.b * ${THICKEST}, 0.0007 * length(eye));
  vSide = (color.r * 2.0 - 1.0) * ${HALO}.0;
  place += side * vSide * thick;
  gl_Position = vLight > 0.0 ? viewProjection * vec4(place, 1.0) : vec4(0.0, 0.0, 2.0, 1.0);
}`;

const BOLT_FRAGMENT = `
precision highp float;
varying float vSide;
varying float vLight;
void main(void) {
  float off = abs(vSide);
  float core = 1.0 - smoothstep(0.7, 1.3, off);
  float halo = 0.42 * pow(max(0.0, 1.0 - off / ${HALO}.0), 2.2);
  gl_FragColor = vec4((core * vec3(0.914, 0.984, 1.0) + halo * vec3(0.247, 0.663, 1.0)) * vLight, 1.0);
}`;

Object.assign(ShaderStore.ShadersStore, {
  junkSheerVertexShader: SHEER_VERTEX, junkSheerFragmentShader: SHEER_FRAGMENT,
  junkCloudVertexShader: CLOUD_VERTEX, junkCloudFragmentShader: CLOUD_FRAGMENT,
  junkBoltVertexShader: BOLT_VERTEX, junkBoltFragmentShader: BOLT_FRAGMENT,
});

/** The order of what is see-through in the sky: clouds, and lightning before them. Everything in the arena comes after both. */
export const CLOUD_ORDER = -90;
export const BOLT_ORDER = -80;

/** What moves and flickers by itself. */
export interface Moving {
  /** Let everything hold still. */
  calm: boolean;
  update(eye: Eye, dt: number): void;
}

/** Lets lava run and energy flow: all they need is the time. */
export class Clock implements Moving {
  private time = 0;
  /** For whoever asked for less motion it stands still. */
  calm = false;

  constructor(private readonly moving: ShaderMaterial[]) {
    this.update({ x: 0, y: 0, z: 0 }, 0);
  }

  update(_eye: Eye, dt: number): void {
    if (!this.calm) this.time = (this.time + dt) % 3600;
    for (const material of this.moving) material.setFloat('uTime', this.time);
  }
}

/** Clouds, lightning and energy. */
export class Air implements Moving {
  private time = 0;
  private still = false;

  constructor(private readonly clouds: Sheets, private readonly moving: ShaderMaterial[], private readonly bolts: ShaderMaterial) {
    this.calm = false;
    this.update({ x: 0, y: 0, z: 0 }, 0);
  }

  get calm(): boolean {
    return this.still;
  }

  /** Some of the bolts are there then, and stay. */
  set calm(on: boolean) {
    this.still = on;
    this.bolts.setFloat('uStill', on ? 1 : 0);
  }

  update(eye: Eye, dt: number): void {
    if (!this.still) this.time = (this.time + dt) % 3600;
    for (const material of this.moving) material.setFloat('uTime', this.time);
    this.clouds.sort(eye);
  }
}

/** See-through sheets, which have to be drawn from the farthest to the nearest. */
export class Sheets {
  /** The middle of every sheet: x, y, z. */
  private readonly middles: number[] = [];
  /** Their numbers, the farthest first. */
  private readonly order: number[];
  private readonly far: number[];

  /** `draw` gets the corners of their faces, whenever the order has changed. */
  constructor(private readonly data: Pick<ArenaMesh, 'columns' | 'indices' | 'low' | 'size'>, private readonly draw: (faces: number[]) => void) {
    const { columns: { position }, indices, low, size } = data;
    const { bytes, stride } = position!;
    const numbers = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let i = 0; i < indices.length; i += 6) {
      for (let axis = 0; axis < 3; axis++) this.middles.push(low[axis] + (numbers.getUint16(indices[i] * stride + 2 * axis, true) / 65535) * size[axis]);
    }
    this.order = Array.from({ length: indices.length / 6 }, (_, i) => i);
    this.far = this.order.map(() => 0);
  }

  sort({ x, y, z }: Eye): void {
    const { middles, order, far } = this;
    for (let i = 0; i < far.length; i++) far[i] = (middles[3 * i] - x) ** 2 + (middles[3 * i + 1] - y) ** 2 + (middles[3 * i + 2] - z) ** 2;
    let changed = false;
    // Hardly anything changes from one picture to the next, and then this way is the shortest.
    for (let i = 1; i < order.length; i++) {
      const sheet = order[i];
      let j = i;
      for (; j > 0 && far[order[j - 1]] < far[sheet]; j--) order[j] = order[j - 1];
      if (j !== i) changed = true;
      order[j] = sheet;
    }
    if (changed) this.draw(order.flatMap((sheet) => [...this.data.indices.subarray(6 * sheet, 6 * sheet + 6)]));
  }
}

/** Give a mesh a material that one sees through from both sides. */
export function hang(mesh: Mesh, material: ShaderMaterial, order: number): void {
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  mesh.material = material;
  mesh.alphaIndex = order;
}
