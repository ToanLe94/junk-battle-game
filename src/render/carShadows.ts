import { Buffer } from '@babylonjs/core/Buffers/buffer';
import { Constants } from '@babylonjs/core/Engines/constants';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { Material } from '@babylonjs/core/Materials/material';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { Arena, Surface } from '../game/arena';
import { beside } from './ground';
import type { Rgb } from './palette';

// The shadow under every car, and around it the light in the colour of its player. Both follow the ground, corner by
// corner: down into a crater, up a ramp, over a bridge. All of them are one mesh, laid out anew for every picture.

/** Most cars there can be. */
const MOST = 10;
/** Each patch is this many squares wide and long: fine enough for the smallest crater. */
const SIDE = 6;
export const CORNERS = (SIDE + 1) ** 2;
/** The light goes this much further out than the shadow. */
const REACH = 1.5;
/** Metres above the ground. What is seen of it is up to 3 cm off what the rules say. */
const LIFT = 0.06;
/** A corner: its place, its place in the patch (-1 to 1) and how much there is of all this, the light's colour and its strength. */
export const NUMBERS = 10;

/** A car's shadow: where the car is, the ground under its middle, how many metres the shadow is wide and long, and how strong the light around it is, 0 to 1. */
export interface Patch {
  car: { x: number; z: number; yaw: number };
  ground: Surface;
  width: number;
  length: number;
  color: Rgb;
  light: number;
}

/** Write the corners of one patch into a list, from place `i` on. */
export function layPatch({ car, ground, width, length, color: [r, g, b], light }: Patch, arena: Arena, numbers: Float32Array, i: number): void {
  const sin = Math.sin(car.yaw);
  const cos = Math.cos(car.yaw);
  for (let row = 0; row <= SIDE; row++) {
    const v = (2 * row) / SIDE - 1;
    const lz = (v * length * REACH) / 2;
    for (let column = 0; column <= SIDE; column++) {
      const u = (2 * column) / SIDE - 1;
      const lx = (u * width * REACH) / 2;
      const dx = lx * cos + lz * sin;
      const dz = lz * cos - lx * sin;
      const y = beside(arena, car.x, car.z, ground, dx, dz);
      numbers[i++] = car.x + dx;
      numbers[i++] = (y ?? ground.y + ground.gx * dx + ground.gz * dz) + LIFT;
      numbers[i++] = car.z + dz;
      numbers[i++] = u;
      numbers[i++] = v;
      numbers[i++] = y === null ? 0 : 1;
      numbers[i++] = r;
      numbers[i++] = g;
      numbers[i++] = b;
      numbers[i++] = light;
    }
  }
}

ShaderStore.ShadersStore.junkShadowVertexShader = `
precision highp float;
attribute vec3 position;
attribute vec3 uv;
attribute vec4 color;
uniform mat4 viewProjection;
varying vec3 vSpot;
varying vec4 vColor;
void main(void) {
  vSpot = uv;
  vColor = color;
  gl_Position = viewProjection * vec4(position, 1.0);
}`;

ShaderStore.ShadersStore.junkShadowFragmentShader = `
precision highp float;
varying vec3 vSpot;
varying vec4 vColor;
float rise(float from, float to, float x) { return clamp((x - from) / (to - from), 0.0, 1.0); }
void main(void) {
  float r = length(vSpot.xy);
  float s = r * ${REACH};
  float shade = vSpot.z * (0.62 - 0.2 * rise(0.12, 0.7, s) - 0.42 * rise(0.7, 1.0, s));
  float light = vSpot.z * vColor.a * (rise(0.35, 0.62, r) - 0.6 * rise(0.62, 0.8, r) - 0.4 * rise(0.8, 1.0, r));
  // The shadow lies on top of the light.
  gl_FragColor = vec4(vColor.rgb * light * (1.0 - shade), 1.0 - (1.0 - shade) * (1.0 - light));
}`;

export class CarShadows {
  private readonly numbers = new Float32Array(MOST * CORNERS * NUMBERS);
  private readonly buffer: Buffer;
  private readonly mesh: Mesh;
  private count = 0;

  constructor(scene: Scene, private readonly arena: Arena) {
    this.buffer = new Buffer(scene.getEngine(), this.numbers, true, NUMBERS);
    const mesh = new Mesh('carShadows', scene);
    for (const [kind, from, size] of [['position', 0, 3], ['uv', 3, 3], ['color', 6, 4]] as const) {
      mesh.setVerticesBuffer(this.buffer.createVertexBuffer(kind, from, size), true, MOST * CORNERS);
    }
    const indices: number[] = [];
    for (let car = 0; car < MOST; car++) {
      for (let j = 0; j < SIDE; j++) {
        for (let i = 0; i < SIDE; i++) {
          const a = car * CORNERS + j * (SIDE + 1) + i;
          const b = a + SIDE + 1;
          indices.push(a, a + 1, b + 1, a, b + 1, b);
        }
      }
    }
    mesh.setIndices(indices, MOST * CORNERS);
    const material = new ShaderMaterial('carShadows', scene, 'junkShadow', {
      attributes: ['position', 'uv', 'color'], uniforms: ['viewProjection'], needAlphaBlending: true,
    });
    material.transparencyMode = Material.MATERIAL_ALPHABLEND;
    material.alphaMode = Constants.ALPHA_PREMULTIPLIED;
    material.disableDepthWrite = true;
    material.backFaceCulling = false;
    material.zOffset = -2;
    mesh.material = material;
    mesh.alphaIndex = 0; // below every other see-through thing, but for the sky
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.doNotSyncBoundingInfo = true;
    this.mesh = mesh;
    this.show();
  }

  /** One more car. */
  add(patch: Patch): void {
    if (this.count < MOST) layPatch(patch, this.arena, this.numbers, this.count++ * CORNERS * NUMBERS);
  }

  /** Hand everything added since the last call to the graphics card. */
  show(): void {
    this.mesh.isVisible = this.count > 0;
    if (this.count > 0) {
      this.buffer.update(this.numbers);
      this.mesh.subMeshes[0].indexCount = this.count * SIDE * SIDE * 6;
    }
    this.count = 0;
  }
}
