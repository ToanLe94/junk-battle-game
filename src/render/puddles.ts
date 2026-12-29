import { Buffer } from '@babylonjs/core/Buffers/buffer';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { Material } from '@babylonjs/core/Materials/material';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { Arena } from '../game/arena';
import { lerp } from '../game/math';
import { below, beside, type Point } from './ground';
import type { Rgb } from './palette';

// What skills leave lying on the ground: a round patch for every trap, and the strip that a car of fire has burned into it, or
// one of ice has frozen onto it. They follow the ground corner by corner like the shadows of the cars, and are drawn like
// everything else: flat colours, hard edges, a dark line around them (design/systems/effects.md, section 3).

/** What the shader draws. `SCORCH` and `SLIDE` are strips, the rest are round. */
export const SOAP = 0;
export const GREASE = 1;
export const SCORCH = 2;
export const SLIDE = 3;
export const WHIRL = 4;
export const GRIME = 5;
export const FROST = 6;
export const HEAT = 7;
export const BUTTER = 8;
export const RICE = 9;
export const WOOD = 10;
export type PuddleKind =
  | typeof SOAP | typeof GREASE | typeof SCORCH | typeof SLIDE | typeof WHIRL | typeof GRIME | typeof FROST | typeof HEAT | typeof BUTTER | typeof RICE | typeof WOOD;
/** Added to the kind of one that is about to go off. */
const BOOM = 16;

export interface Puddle {
  /** The same as long as it lies there. */
  id: number;
  kind: PuddleKind;
  /** Its middle, or for a strip the end where it began. */
  at: Point;
  /** The other end of a strip. */
  to?: Point;
  /** Metres from the middle to the edge. */
  radius: number;
  /** How far it has spread, from 0 to 1. */
  grown: number;
  /** How much of it is left, from 1 to 0, and the same at the other end of a strip. */
  left: number;
  leftThere?: number;
  /** It goes off when nothing is left: until then it does not shrink, but gets brighter and brighter. */
  bursts?: boolean;
  /** The colour of whoever put it there. */
  color: Rgb;
}

/** Metres above the ground: over what the ground may be off, and a little over the shadows of the cars. */
const LIFT = 0.065;
/** The uneven edge of a puddle goes this much further out than its radius, and that of a strip. */
const REACH = 1.14;
/** A corner: its place, where that is in the puddle in metres, whether there is ground, the colour, the kind, and four numbers of the puddle. */
const NUMBERS = 14;
/** Of these, so many stay the same as long as the puddle does. */
const SPOT = 6;

/** Many of them in one mesh, laid out anew for every picture. `across` and `along` say how many squares each is cut into. */
class Sheet {
  private readonly corners: number;
  private readonly numbers: Float32Array;
  private readonly buffer: Buffer;
  private readonly mesh: Mesh;
  /** Where the corners of each lie, by id: it takes a while to feel out the ground, and it does not change. */
  private readonly known = new Map<number, { of: string; spots: Float32Array }>();
  private readonly seen = new Set<number>();
  private count = 0;

  constructor(
    name: string, scene: Scene, material: Material,
    private readonly arena: Arena, private readonly across: number, private readonly along: number, private readonly most: number,
  ) {
    this.corners = (across + 1) * (along + 1);
    this.numbers = new Float32Array(most * this.corners * NUMBERS);
    this.buffer = new Buffer(scene.getEngine(), this.numbers, true, NUMBERS);
    const mesh = new Mesh(name, scene);
    for (const [kind, from, size] of [['position', 0, 3], ['uv', 3, 3], ['color', 6, 4], ['state', 10, 4]] as const) {
      mesh.setVerticesBuffer(this.buffer.createVertexBuffer(kind, from, size), true, most * this.corners);
    }
    const indices: number[] = [];
    for (let k = 0; k < most; k++) {
      for (let j = 0; j < along; j++) {
        for (let i = 0; i < across; i++) {
          const a = k * this.corners + j * (across + 1) + i;
          const b = a + across + 1;
          indices.push(a, a + 1, b + 1, a, b + 1, b);
        }
      }
    }
    mesh.setIndices(indices, most * this.corners);
    mesh.material = material;
    mesh.alphaIndex = -0.5; // under the shadows of the cars, which are under every other see-through thing
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.doNotSyncBoundingInfo = true;
    this.mesh = mesh;
    this.show();
  }

  add(p: Puddle): void {
    if (this.count >= this.most) return;
    const spots = this.spots(p);
    const { numbers } = this;
    const [r, g, b] = p.color;
    const seed = (p.id * 2.4) % 6.28; // no two have the same edge
    let i = this.count++ * this.corners * NUMBERS;
    for (let corner = 0; corner < this.corners; corner++) {
      for (let k = 0; k < SPOT; k++) numbers[i++] = spots[corner * SPOT + k];
      numbers[i++] = r;
      numbers[i++] = g;
      numbers[i++] = b;
      numbers[i++] = p.kind + (p.bursts ? BOOM : 0);
      numbers[i++] = seed;
      numbers[i++] = p.grown;
      numbers[i++] = lerp(p.left, p.leftThere ?? p.left, Math.floor(corner / (this.across + 1)) / this.along);
      numbers[i++] = p.radius;
    }
  }

  private spots(p: Puddle): Float32Array {
    const { at, to = at, radius } = p;
    const of = [at.x, at.y, at.z, to.x, to.y, to.z, radius].join();
    this.seen.add(p.id);
    const known = this.known.get(p.id);
    if (known?.of === of) return known.spots;
    const spots = known?.spots ?? new Float32Array(this.corners * SPOT);
    this.known.set(p.id, { of, spots });
    const [dx, dz] = [to.x - at.x, to.z - at.z];
    const long = Math.hypot(dx, dz);
    const strip = p.to !== undefined;
    // Along the strip and to its right. A puddle lies the way the arena does.
    const [ax, az] = long > 1e-3 ? [dx / long, dz / long] : [0, 1];
    const [rx, rz] = [az, -ax];
    const wide = radius * REACH;
    let i = 0;
    for (let row = 0; row <= this.along; row++) {
      const v = row / this.along;
      // A strip goes along its line on the ground, a puddle spreads around its middle.
      const from = strip ? { x: lerp(at.x, to.x, v), y: lerp(at.y, to.y, v), z: lerp(at.z, to.z, v) } : at;
      const ground = below(this.arena, from);
      const ahead = strip ? 0 : (2 * v - 1) * wide;
      for (let column = 0; column <= this.across; column++) {
        const right = ((2 * column) / this.across - 1) * wide;
        const [ox, oz] = [rx * right + ax * ahead, rz * right + az * ahead];
        const y = beside(this.arena, from.x, from.z, ground, ox, oz);
        spots[i++] = from.x + ox;
        spots[i++] = (y ?? ground.y + ground.gx * ox + ground.gz * oz) + LIFT;
        spots[i++] = from.z + oz;
        spots[i++] = right;
        spots[i++] = strip ? v * long : ahead;
        spots[i++] = y === null ? 0 : 1;
      }
    }
    return spots;
  }

  /** Hand everything added since the last call to the graphics card. */
  show(): void {
    this.mesh.isVisible = this.count > 0;
    if (this.count > 0) {
      const used = this.count * this.corners;
      this.buffer.updateDirectly(this.numbers.subarray(0, used * NUMBERS), 0, used);
      this.mesh.subMeshes[0].indexCount = this.count * this.across * this.along * 6;
    }
    this.count = 0;
    if (this.known.size > this.seen.size) for (const id of this.known.keys()) if (!this.seen.has(id)) this.known.delete(id);
    this.seen.clear();
  }
}

export class Puddles {
  private readonly material: ShaderMaterial;
  /** Two traps for each of ten cars, and ten trails of twenty pieces. */
  private readonly discs: Sheet;
  private readonly strips: Sheet;

  constructor(scene: Scene, arena: Arena) {
    const material = new ShaderMaterial('puddles', scene, 'junkPuddle', {
      attributes: ['position', 'uv', 'color', 'state'], uniforms: ['viewProjection', 'uTime'], needAlphaBlending: true,
    });
    material.transparencyMode = Material.MATERIAL_ALPHABLEND;
    material.disableDepthWrite = true;
    material.backFaceCulling = false;
    material.zOffset = -2;
    material.setFloat('uTime', 0);
    this.material = material;
    this.discs = new Sheet('puddles', scene, material, arena, 8, 8, 20);
    this.strips = new Sheet('scorches', scene, material, arena, 2, 4, 200);
  }

  add(p: Puddle): void {
    (p.to ? this.strips : this.discs).add(p);
  }

  /** `time` in seconds keeps them moving. */
  show(time = 0): void {
    this.material.setFloat('uTime', time % 600);
    this.discs.show();
    this.strips.show();
  }

  /** One of each far below the ground, for the shader to be ready before the game starts. */
  preload(): void {
    const at = { x: 0, y: -60, z: 0 };
    const common = { id: -1, at, radius: 0.01, grown: 1, left: 1, color: [1, 1, 1] as const };
    this.add({ ...common, kind: SOAP });
    this.add({ ...common, kind: SCORCH, to: { ...at, z: 0.01 } });
  }
}

ShaderStore.ShadersStore.junkPuddleVertexShader = `
precision highp float;
attribute vec3 position;
attribute vec3 uv;
attribute vec4 color;
attribute vec4 state;
uniform mat4 viewProjection;
varying vec3 vSpot;
varying vec4 vTint;
varying vec4 vState;
varying vec2 vPlace;
void main(void) {
  vSpot = uv;
  vTint = color;
  vState = state;
  vPlace = position.xz;
  gl_Position = viewProjection * vec4(position, 1.0);
}`;

/**
 * vSpot: metres to the right of the middle and ahead of it, and whether there is ground. vTint: the colour of the owner
 * and the kind. vState: a number of its own, how far it has spread, how much is left, and metres from middle to edge.
 */
ShaderStore.ShadersStore.junkPuddleFragmentShader = `
precision highp float;
uniform float uTime;
varying vec3 vSpot;
varying vec4 vTint;
varying vec4 vState;
varying vec2 vPlace;
const float TURN = 6.2831853;

float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dice(i), dice(i + vec2(1.0, 0.0)), f.x), mix(dice(i + vec2(0.0, 1.0)), dice(i + vec2(1.0, 1.0)), f.x), f.y);
}
float edge(float d, float soft) { return smoothstep(-soft, soft, d); }

/** Bubbles that grow and pop, each in its own time and then somewhere else. x: the skin of one, y: the light on it, z: inside. */
vec3 bubbles(vec2 p, float size, float rate) {
  vec2 q = p / size;
  vec2 cell = floor(q);
  float own = dice(cell + 3.7);
  float clock = uTime * rate * (0.6 + 0.8 * own) + own * 7.0;
  float turn = floor(clock);
  float t = clock - turn;
  float r = (0.17 + 0.17 * own) * smoothstep(0.0, 0.7, t) * step(t, 0.93);
  vec2 f = fract(q) - 0.5 - 0.15 * (2.0 * vec2(dice(cell + turn), dice(cell + turn + 17.3)) - 1.0);
  float d = length(f);
  float soft = length(fwidth(q)) * 0.7 + 0.001;
  float inside = edge(r - d, soft) * step(0.03, r);
  float skin = inside * edge(d - r + 0.05, soft);
  float light = edge(0.055 - length(f + vec2(-0.4, 0.33) * r), soft) * step(0.1, r);
  return vec3(skin, light, inside);
}

/** Small things lying around, each somewhere else in its square and turned another way. x: is there one, y: how bright it is. */
vec2 crumbs(vec2 p, float size, vec2 shape, float share) {
  vec2 q = p / size;
  vec2 cell = floor(q);
  vec2 f = fract(q) - 0.5 - 0.4 * (vec2(dice(cell), dice(cell + 7.7)) - 0.5);
  float turn = 3.1416 * dice(cell + 2.3);
  f = vec2(f.x * cos(turn) + f.y * sin(turn), f.y * cos(turn) - f.x * sin(turn)) / shape;
  float soft = (length(fwidth(q)) * 0.7 + 0.001) / min(shape.x, shape.y);
  return vec2(edge(1.0 - length(f), soft) * step(dice(cell + 5.1), share), dice(cell + 9.4));
}

void main(void) {
  if (vSpot.z < 0.5) discard;
  vec2 p = vSpot.xy;
  float seed = vState.x;
  float left = vState.z;
  float soft = 0.5 * (length(dFdx(p)) + length(dFdy(p))) + 0.001; // metres in a pixel

  float kind = floor(vTint.w + 0.5);
  float boom = step(15.5, kind);
  kind -= 16.0 * boom;
  /** From 0 to 1 while it gets ready to go off, flickering. */
  float angry = boom * (1.0 - left) * (0.55 + 0.45 * step(0.5, fract(uTime * 9.0)));
  left = max(left, boom);

  if (kind == 2.0 || kind == 3.0) {
    // A strip. Its edge goes by the place, so one runs on into the next.
    float wide = vState.w * (0.45 + 0.55 * left) * (0.74 + 0.5 * noise(vPlace * 1.9));
    float d = wide - abs(p.x);
    if (d < -soft) discard;
    if (kind == 3.0) {
      // Ice: pale, with the scratches of what has slid over it, and snow along both sides.
      vec3 ice = mix(vec3(0.66, 0.89, 0.99), vec3(0.82, 0.96, 1.0), edge(noise(vPlace * 0.9) - 0.5, 0.01));
      float scratch = edge(0.035 - abs(abs(p.x) - 0.5 * vState.w * (0.55 + 0.2 * noise(vPlace.yx * 1.1))), soft);
      ice = mix(ice, vec3(1.0), 0.9 * max(scratch, edge(0.016 - abs(noise(vPlace * 1.4 + 3.0) - 0.5), 0.008)));
      ice = mix(ice, vec3(1.0), 1.0 - edge(d - 0.34, soft));
      ice = mix(ice, vTint.rgb, 1.0 - edge(d - 0.13, soft));
      ice = mix(ice, vec3(0.25, 0.5, 0.72), 1.0 - edge(d - 0.05, soft));
      gl_FragColor = vec4(ice, 0.9 * edge(d, soft) * smoothstep(0.0, 0.35, left));
      return;
    }
    // Burned ground: charred, with a rim that glows and cracks that pulse.
    float beat = 0.5 + 0.5 * sin(uTime * 8.0 + vPlace.x * 1.9 + vPlace.y * 1.4);
    float crack = edge(0.055 - abs(noise(vPlace * 2.7) - 0.5), 0.02);
    vec3 hot = mix(vec3(1.0, 0.42, 0.1), vec3(1.0, 0.78, 0.3), beat);
    hot = mix(vec3(0.62, 0.13, 0.08), hot, smoothstep(0.0, 0.6, left));
    float glow = max(1.0 - edge(d - 0.15, soft), crack * smoothstep(0.1, 0.7, left));
    vec3 color = mix(vec3(0.17, 0.1, 0.14), hot, glow);
    gl_FragColor = vec4(color, edge(d, soft) * mix(0.72, 0.95, glow) * smoothstep(0.0, 0.35, left));
    return;
  }

  float a = atan(p.x, p.y);
  float r = length(p);
  float wave = 0.045 * sin(3.0 * a + seed) + 0.03 * sin(5.0 * a - 1.7 * seed) + 0.022 * sin(9.0 * a + 2.3 * seed + 0.6 * sin(uTime * 1.3 + a));
  if (kind == 6.0) wave = 0.09 * abs(sin(4.5 * a + seed)) + 0.05 * abs(sin(8.0 * a - 1.3 * seed)) - 0.05; // ice breaks off in points
  if (kind == 10.0) wave = 0.0; // a board is round
  float reach = vState.w * vState.y * (1.0 + wave) * (0.7 + 0.3 * left);
  float d = reach - r;
  if (d < -soft) discard;

  // What everything wet has: light from the sun as a hard-edged bow on the side where it stands, and a dot beside it.
  float side = a - 2.257; // atan(0.55, -0.45)
  side = abs(side + (side < -3.1415927 ? TURN : 0.0));
  float bow = edge(0.055 * vState.w - abs(r - 0.6 * reach) - 0.09 * side * vState.w, soft) * step(side, 0.62);
  float spot = edge(0.045 * vState.w - length(p - 0.6 * reach * vec2(sin(2.257 + 0.8), cos(2.257 + 0.8))), soft);
  float shine = max(bow, spot);

  vec3 ink;
  vec3 color;
  float alpha = 0.94;
  if (kind == 4.0) {
    // A whirl: arms of wind and fruit that wind into the middle. The ground shows through between them.
    ink = vec3(0.42, 0.08, 0.34);
    float turn = fract(4.0 * a / TURN + 1.3 * log(r + 0.2) - 2.6 * uTime + seed);
    float arm = edge(0.34 - turn, 0.03) + edge(turn - 0.97, 0.03);
    float fruit = edge(turn - 0.34, 0.03) * edge(0.62 - turn, 0.03);
    color = mix(vec3(0.52, 0.2, 0.48), vec3(1.0, 0.44, 0.68), fruit);
    color = mix(color, vec3(1.0, 0.95, 0.98), arm);
    alpha = mix(0.38, 0.86, clamp(arm + fruit, 0.0, 1.0));
    alpha = max(alpha, 0.94 * (1.0 - edge(d - 0.15, soft)));
  } else if (kind == 0.0) {
    // Soap: pale stripes of all colours that drift, bubbles, and foam all around.
    ink = vec3(0.2, 0.42, 0.66);
    float swirl = noise(p * 0.85 + vec2(seed, uTime * 0.16)) + 0.4 * noise(p * 1.9 - vec2(uTime * 0.2, seed));
    color = mix(vec3(0.66, 0.87, 0.97), vec3(0.83, 0.95, 1.0), edge(swirl - 0.7, 0.02));
    color = mix(vec3(0.95, 0.83, 0.97), color, edge(swirl - 0.47, 0.02));
    vec3 bubble = bubbles(p, 0.62, 0.45);
    color = mix(color, vec3(0.42, 0.72, 0.93), 0.75 * bubble.x);
    color = mix(color, vec3(1.0), max(bubble.y, 0.9 * shine));
    float foam = 0.3 + 0.13 * abs(sin(6.0 * a + seed + 0.2 * uTime)) + 0.08 * abs(sin(11.0 * a - 1.3 * seed));
    foam *= 1.2;
    color = mix(color, vec3(0.6, 0.83, 0.95), 1.0 - edge(d - foam - 0.05, soft));
    color = mix(color, vec3(1.0), 1.0 - edge(d - foam, soft));
    alpha = 0.9;
  } else if (kind == 5.0) {
    // Dirty dishwater: brown puddles and cream foam in a ring, with nothing in the middle, tied together by lightning.
    ink = vec3(0.24, 0.14, 0.07);
    float out1 = smoothstep(0.3, 0.52, r / reach);
    float mud = edge((noise(p * 0.95 + seed) + 0.45 * noise(p * 2.3 - seed)) * out1 - 0.6, 0.02);
    float foam = edge(noise(p * 1.25 + 9.0 + seed) * out1 - 0.62, 0.02);
    color = mix(vec3(0.42, 0.28, 0.13), vec3(0.62, 0.43, 0.2), edge(noise(p * 1.9 + 4.0) - 0.5, 0.03));
    color = mix(color, vec3(0.98, 0.95, 0.86), foam);
    float beat = 0.5 + 0.5 * sin(uTime * 7.0 + 2.0 * a);
    float jag = abs(fract(11.0 * a / TURN + 0.35 * floor(uTime * 9.0)) * 2.0 - 1.0) - 0.5;
    float bolt = abs(r - reach * (0.69 + 0.05 * jag));
    float glow = edge(0.13 - bolt, soft) * (0.35 + 0.35 * beat);
    float core = edge(0.045 - bolt, soft);
    alpha = max(0.92 * mud, 0.95 * foam);
    color = mix(color, vec3(0.18, 0.75, 1.0), max(glow, core));
    color = mix(color, vec3(0.85, 1.0, 1.0), core);
    alpha = max(alpha, max(glow, core));
    alpha = max(alpha, 0.94 * (1.0 - edge(d - 0.15, soft)));
  } else if (kind == 6.0) {
    // Ice: big pale plates with white cracks between them, and snow all around.
    ink = vec3(0.25, 0.5, 0.72);
    float tone = noise(p * 0.55 + 3.0 * seed);
    color = mix(vec3(0.62, 0.86, 0.98), vec3(0.76, 0.93, 1.0), edge(tone - 0.36, 0.01));
    color = mix(color, vec3(0.88, 0.98, 1.0), edge(tone - 0.62, 0.01));
    float crack = max(edge(0.02 - abs(noise(p * 0.8 + seed) - 0.5), 0.008), edge(0.013 - abs(noise(p * 1.7 - seed) - 0.5), 0.007));
    color = mix(color, vec3(1.0), 0.95 * max(crack, shine));
    float snow = 0.55 + 0.5 * noise(p * 1.6 + seed);
    color = mix(color, vec3(0.8, 0.92, 1.0), 1.0 - edge(d - snow - 0.08, soft));
    color = mix(color, vec3(1.0), 1.0 - edge(d - snow, soft));
    alpha = 0.92;
  } else if (kind == 7.0) {
    // The coil of a hotplate. It glows, and from its middle the heat runs outwards.
    ink = vec3(0.25, 0.06, 0.06);
    float turn = r / 0.72 - a / TURN;
    float off = abs(fract(turn) - 0.5);
    float inside = edge(d - 0.42, soft) * edge(r - 0.28, soft);
    float coil = edge(0.31 - off, soft / 0.72) * inside;
    float beat = 0.5 + 0.5 * sin(uTime * 5.0 - r * 1.6);
    vec3 hot = mix(vec3(0.98, 0.3, 0.1), vec3(1.0, 0.58, 0.18), beat);
    color = mix(vec3(0.34, 0.09, 0.09), hot, coil);
    color = mix(color, mix(vec3(1.0, 0.72, 0.3), vec3(1.0, 0.95, 0.7), beat), edge(0.12 - off, soft / 0.72) * inside);
    color = mix(color, vec3(1.0, 0.97, 0.8), 0.9 * angry);
    alpha = mix(0.8, 0.96, max(coil, angry));
  } else if (kind == 8.0) {
    // Melted butter: light yellow, creamy at its rim, with crumbs of toast in it.
    ink = vec3(0.55, 0.34, 0.04);
    float swirl = noise(p * 0.6 + vec2(seed, uTime * 0.07)) + 0.3 * noise(p * 1.5 - vec2(uTime * 0.09, seed));
    color = mix(vec3(1.0, 0.85, 0.24), vec3(1.0, 0.92, 0.47), edge(swirl - 0.62, 0.015));
    color = mix(vec3(0.98, 0.76, 0.14), color, edge(swirl - 0.4, 0.015));
    vec2 crumb = crumbs(p, 0.7, vec2(0.17, 0.11), 0.5);
    color = mix(color, mix(vec3(0.6, 0.35, 0.13), vec3(0.8, 0.54, 0.25), crumb.y), crumb.x);
    color = mix(color, vec3(1.0, 1.0, 0.94), shine);
    color = mix(color, vec3(1.0, 0.95, 0.66), 1.0 - edge(d - 0.42, soft));
    alpha = 0.95;
  } else if (kind == 9.0) {
    // Sticky rice: grain beside grain, white on a little less white.
    ink = vec3(0.5, 0.4, 0.34);
    color = mix(vec3(0.84, 0.79, 0.73), vec3(0.93, 0.9, 0.85), edge(noise(p * 0.8 + seed) - 0.45, 0.02));
    vec2 under = crumbs(p + 0.17, 0.36, vec2(0.5, 0.26), 1.0);
    vec2 over = crumbs(p, 0.4, vec2(0.52, 0.27), 0.92);
    color = mix(color, vec3(0.95, 0.93, 0.89), under.x);
    color = mix(color, mix(vec3(0.99, 0.98, 0.95), vec3(1.0), over.y), over.x);
    color = mix(color, vec3(1.0), 1.0 - edge(d - 0.32, soft));
    alpha = 0.97;
  } else if (kind == 10.0) {
    // A round chopping board: the rings of the tree, a groove for the juice, and old cuts.
    ink = vec3(0.35, 0.2, 0.12);
    float ring = fract((r + 0.3 * noise(p * 0.7 + seed)) / 0.42);
    color = mix(vec3(0.84, 0.58, 0.31), vec3(0.93, 0.72, 0.44), edge(ring - 0.42, 0.05));
    color = mix(color, vec3(0.74, 0.48, 0.24), edge(0.07 - ring, 0.03));
    vec2 cut = crumbs(p, 1.3, vec2(0.46, 0.022), 0.8);
    color = mix(color, vec3(0.56, 0.33, 0.17), cut.x);
    float groove = edge(0.09 - abs(d - 0.5), soft);
    color = mix(color, vec3(0.6, 0.37, 0.2), groove);
    color = mix(color, vec3(0.98, 0.82, 0.58), edge(0.03 - abs(d - 0.62), soft));
    alpha = 1.0;
  } else {
    // Cooking oil: golden and clear, with a dark rim and light that lies on it.
    ink = vec3(0.45, 0.2, 0.05);
    float swirl = noise(p * 0.5 + vec2(uTime * 0.13, seed)) + 0.3 * noise(p * 1.2 - vec2(uTime * 0.1, seed));
    color = mix(vec3(0.95, 0.6, 0.08), vec3(1.0, 0.72, 0.16), edge(swirl - 0.5, 0.015));
    color = mix(color, vec3(1.0, 0.83, 0.32), edge(swirl - 0.78, 0.015));
    float gloss = edge(0.028 - abs(noise(p * 0.7 + 2.0 * seed + vec2(0.0, uTime * 0.1)) - 0.5), 0.01) * edge(d - 0.6, soft);
    color = mix(color, vec3(1.0, 0.93, 0.62), gloss);
    color = mix(color, vec3(1.0, 1.0, 0.92), shine);
    color = mix(color, vec3(0.86, 0.47, 0.05), 1.0 - edge(d - 0.34, soft));
    alpha = 0.92;
  }
  color = mix(color, vec3(1.0), 0.6 * angry * step(kind, 6.5));
  // Whose it is, just inside the dark line around it.
  color = mix(color, vTint.rgb, 1.0 - edge(d - 0.15, soft));
  color = mix(color, ink, 1.0 - edge(d - 0.055, soft));
  gl_FragColor = vec4(color, alpha * edge(d, soft) * smoothstep(0.0, 0.5, left));
}`;
