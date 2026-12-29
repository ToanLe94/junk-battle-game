import { Constants } from '@babylonjs/core/Engines/constants';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { Material } from '@babylonjs/core/Materials/material';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { AURA_KINDS, INNER, OUTER, tonesOf, type AuraKind, type Cut } from './auraKinds';
import type { Rgb } from './palette';

// The auras around a car whose skills are boosted, made after the user's video (design/systems/effects.md, section 3.10). There
// are two kinds: lines of light for the attack and the trap, wind for the shield and the move. A car has one copy for
// each skill that is boosted, and they lie in each other like the rings of a target.
// The shape goes with the skill, the colour with the item that made it stronger: Nộ Cấp 1 and Nộ Cấp 2 both boost the attack.
//
// All kinds are built from the same parts, and this file puts those into their places: a sheet that lies on the ground, a round
// wall that stands on it, bands that fly, and drops. What each kind makes of them is in auraKinds.ts.

/** The shape that each of the four skills burns in: attack, trap, defense, move. */
export const AURA_OF = ['auraSpark', 'auraSpark', 'auraWind', 'auraWind'] as const;
/**
 * How many metres outside the car the ring of each skill lies, so that several lie in each other. Copies of one shape lie next to
 * each other: the shapes are drawn one after the other (shapes.ts), and the copies of one shape together.
 */
export const AURA_GAPS = [1.0, 0.84, 0.68, 0.52];
/** The skills from the car outwards: the order in which they are drawn. */
export const OUTWARDS = [0, 1, 2, 3].sort((a, b) => AURA_GAPS[a] - AURA_GAPS[b]);

/** The parts, as the shader tells them apart: a corner has its part, in quarters, in its red channel. */
const GROUND = 0;
const WALL = 1;
const BAND = 2;
const DROP = 3;

export interface AuraState {
  /** How strong it burns: 0 not at all, 1 as it should, more while it flares up. */
  burn: number;
  /** How far it is blown back, from 0 to 1. */
  lean: number;
  /** The item that made the skill stronger, a place in KINDS: it has the colour. */
  kind: number;
  /** Which car this is: no two of them burn in step. */
  car: number;
  /** Whether the player at this screen drives it, and has to look past it. */
  own: boolean;
}

/** All of this in the four numbers a copy has to spare, its colour and its alpha. The shader takes them apart again. */
export function packAura({ burn, lean, kind, car, own }: AuraState): { color: Rgb; alpha: number } {
  return { color: [burn, lean, kind], alpha: 2 * car + (own ? 1 : 0) };
}

/** 1 m from the middle to the ring, and 1 m high. */
export function auraData({ around, up, bands, along, drops }: Cut): VertexData {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  /** A sheet of `rows` by `columns` squares. `corner` is told how far along them it is, from 0 to 1. */
  const sheet = (part: number, rows: number, columns: number, corner: (row: number, column: number) => [x: number, y: number, z: number]) => {
    const first = positions.length / 3;
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= columns; c++) {
        positions.push(...corner(r / rows, c / columns));
        colors.push(part / 4, c / columns, 0, 1); // green: how far around the car, on the ground and on the wall
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns; c++) {
        const a = first + r * (columns + 1) + c;
        const b = a + columns + 1;
        indices.push(a, a + 1, b + 1, a, b + 1, b);
      }
    }
  };
  const ring = (lap: number, far: number, y: number): [number, number, number] => {
    const turn = 2 * Math.PI * lap;
    return [far * Math.sin(turn), y, far * Math.cos(turn)];
  };
  sheet(GROUND, 1, around, (r, c) => ring(c, INNER + (OUTER - INNER) * r, 0));
  sheet(WALL, up, around, (r, c) => ring(c, 1, r));
  // Not places yet: from 0 to 1 along a band, from -1 to 1 across it and along both sides of a drop, and then which one it is.
  for (let i = 0; i < bands; i++) sheet(BAND, 1, along, (r, c) => [c, 2 * r - 1, i]);
  for (let i = 0; i < drops; i++) sheet(DROP, 1, 1, (r, c) => [2 * c - 1, 2 * r - 1, i]);
  const data = new VertexData();
  data.positions = positions;
  data.colors = colors;
  data.indices = indices;
  data.normals = positions.flatMap((_, i) => (i % 3 === 1 ? 1 : 0)); // takes no light, but every shape has some
  return data;
}

const SHARED = `
precision highp float;
uniform float uTime;
varying vec4 vAt;   // which part it is, and where on that: two numbers, and a third for whatever the part needs
varying vec2 vMore; // the ground: how far away the ring is to the side and ahead. The wall: how far it faces the eye. A drop: up to its kind
varying vec4 vCar;  // how strong it burns, whether the player drives the car, the number of this aura, the item
varying vec2 vEye;  // how far it is from the middle of the picture
const float TURN = 6.2831853;

/** From 0 at one end to 1 at the other, whichever of the two is the larger number (smoothstep promises nothing if it is the first). */
float ease(float from, float to, float x) {
  x = clamp((x - from) / (to - from), 0.0, 1.0);
  return x * x * (3.0 - 2.0 * x);
}`;

const VERTEX = `
${SHARED}
attribute vec3 position;
attribute vec3 normal;
#ifdef VERTEXCOLOR
attribute vec4 color;
#endif
#include<instancesDeclaration>
uniform mat4 viewProjection;
uniform vec3 cameraPosition;
const float BAND = ${BAND}.0;
const float DROP = ${DROP}.0;

mat4 car;
float high;
float lean;

/** Four throws of the dice for a whole number. */
vec4 dice(float n) {
  vec4 p = fract(n * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  p += dot(p, p.wzxy + 33.33);
  return fract((p.xxyz + p.yzzw) * p.zywx);
}
/** A place around the car. The wind of driving blows it back, the higher the more. */
vec3 spot(float turn, float far, float up) {
  vec3 p = (car * vec4(sin(turn) * far, up, cos(turn) * far, 1.0)).xyz;
  return p - normalize(car[2].xyz) * 0.3 * high * lean * pow(max(up, 0.0), 1.5);
}
/** How many metres away the ring is there, and which way it runs. */
float metres(float turn) { return length(vec2(sin(turn) * length(car[0].xyz), cos(turn) * length(car[2].xyz))); }
vec3 beside(float turn) { return normalize(car[0].xyz * cos(turn) - car[2].xyz * sin(turn)); }

/** A corner of something small and flat that faces the eye and points a way: the more it points at the eye, the shorter. Never thinner than a pixel. */
vec3 face(vec3 middle, vec3 way, vec2 size, vec2 corner) {
  vec3 eye = middle - cameraPosition;
  float far = length(eye);
  eye /= far;
  way -= eye * dot(way, eye);
  float shown = length(way);
  way = shown > 1e-3 ? way / shown : normalize(cross(eye, vec3(0.0, 1.0, 0.01)));
  size = max(size, vec2(0.0011 * far));
  size.x = max(size.x * shown, size.y);
  return middle + way * corner.x * size.x + cross(way, eye) * corner.y * size.y;
}
/** A corner of a band that comes from one place, goes to another and turns its flat side to the eye. Never thinner than a pixel either. */
vec3 ribbon(vec3 here, vec3 before, vec3 after, float across, float wide) {
  vec3 side = cross(after - before, cameraPosition - here);
  return here + side / max(length(side), 1e-5) * across * max(wide, 0.0009 * distance(cameraPosition, here));
}
$PLACE

void main(void) {
#include<instancesVertex>
  float part = 0.0;
  float lap = 0.0;
#ifdef VERTEXCOLOR
  part = 4.0 * color.r;
  lap = color.g;
#endif
  vec4 told = vec4(1.0, 0.0, 0.0, 0.0);
#ifdef INSTANCESCOLOR
  told = instanceColor;
#endif
  car = finalWorld;
  high = length(car[1].xyz);
  lean = told.g;
  float which = floor(0.5 * told.a + 0.25);
  float number = which + 16.0 * told.b;
  vCar = vec4(told.r, told.a - 2.0 * which, number, told.b);
  vMore = vec2(0.0);
  if (part < 0.5) {
    vec3 place = (car * vec4(position, 1.0)).xyz;
    vAt = vec4(0.0, position.xz, lap);
    vMore = vec2(length(car[0].xyz), length(car[2].xyz));
    // Hidden only by what is half a metre in front of it, and so by no small bump of the ground.
    vec3 eye = cameraPosition - place;
    vec4 as = viewProjection * vec4(place + eye * min(0.5 / max(length(eye), 1e-4), 0.5), 1.0);
    gl_Position = viewProjection * vec4(place, 1.0);
    gl_Position.z = as.z / as.w * gl_Position.w;
  } else {
    vec3 place;
    if (part < 1.5) {
      vAt = vec4(1.0, lap, position.y, high);
      place = spot(TURN * lap, flare(position.y), position.y);
      vec3 eye = place - cameraPosition;
      eye -= car[1].xyz * dot(eye, car[1].xyz) / (high * high);
      vMore.x = dot(normalize(place - spot(TURN * lap, 0.0, position.y)), normalize(eye));
    } else {
      place = part < 2.5 ? band(position, number) : drop(position, number);
    }
    gl_Position = viewProjection * vec4(place, 1.0);
  }
  float wide = length(vec3(viewProjection[0].x, viewProjection[1].x, viewProjection[2].x));
  float tall = length(vec3(viewProjection[0].y, viewProjection[1].y, viewProjection[2].y));
  vEye = gl_Position.xy / max(gl_Position.w, 1e-4) * vec2(tall / wide, 1.0);
}`;

const FRAGMENT = `
${SHARED}
uniform sampler2D uNoise;
vec3 DEEP;
vec3 EDGE;
vec3 MAIN;
vec3 PALE;

/** 1 up to so many metres beside a line and 0 further away, with an edge as soft as a pixel. It never gets thinner than one. */
float line(float off, float wide, float pixel) { return clamp(0.5 + (max(wide, 0.6 * pixel) - abs(off)) / pixel, 0.0, 1.0); }
/** Something solid that glows this hot, from its dark edge to its light heart. */
vec4 ramp(float heat) {
  vec3 ink = mix(DEEP, EDGE, ease(0.08, 0.3, heat));
  ink = mix(ink, MAIN, ease(0.32, 0.56, heat));
  ink = mix(ink, PALE, ease(0.68, 0.98, heat));
  return vec4(ink, 1.0) * ease(0.04, 0.24, heat);
}
vec4 glow(vec3 tone, float strength) { return vec4(tone, 1.0) * clamp(strength, 0.0, 1.0); }
vec4 over(vec4 top, vec4 under) { return top + under * (1.0 - top.a); }
$PAINT

void main(void) {
  float burn = vCar.x;
  if (burn < 0.004) discard;
  $TONES
  float t = uTime + 3.7 * vCar.z;
  vec4 c;
  if (vAt.x < 0.5) {
    float r = length(vAt.yz);
    c = ground(vAt.w, atan(vAt.y, vAt.z), r, length(vAt.yz * vMore) / r, t, burn);
  } else if (vAt.x < 1.5) c = wall(vAt.y, vAt.z, vAt.w, t, burn);
  else if (vAt.x < 2.5) c = band(vAt.y, vAt.z) * vAt.w;
  else c = drop(vAt.yz) * vAt.w;
  // The player has to see what the crosshair lies on.
  gl_FragColor = c * min(burn, 1.0) * mix(1.0, ease(0.04, 0.2, length(vEye)), vCar.y);
}`;

const names = Object.keys(AURA_KINDS) as AuraKind[];
for (const name of names) {
  const kind = AURA_KINDS[name];
  ShaderStore.ShadersStore[`junkAura_${name}VertexShader`] = VERTEX.replace('$PLACE', kind.place);
  ShaderStore.ShadersStore[`junkAura_${name}FragmentShader`] = FRAGMENT.replace('$PAINT', kind.paint).replace('$TONES', tonesOf(kind));
}

/** One material for each kind. `setTime` keeps all of them moving. */
export function createAuraMaterials(scene: Scene, noise: RawTexture): Record<AuraKind, ShaderMaterial> & { setTime(seconds: number): void } {
  const create = (name: AuraKind): ShaderMaterial => {
    const material = new ShaderMaterial(`aura-${name}`, scene, `junkAura_${name}`, {
      attributes: ['position', 'normal'],
      uniforms: ['world', 'viewProjection', 'cameraPosition', 'uTime'],
      samplers: ['uNoise'],
      needAlphaBlending: true,
    });
    material.setTexture('uNoise', noise);
    material.setFloat('uTime', 0);
    material.transparencyMode = Material.MATERIAL_ALPHABLEND;
    material.alphaMode = Constants.ALPHA_PREMULTIPLIED;
    material.disableDepthWrite = true;
    material.backFaceCulling = false;
    return material;
  };
  const materials = { spark: create('spark'), wind: create('wind') };
  return {
    ...materials,
    setTime(seconds: number) {
      for (const name of names) materials[name].setFloat('uTime', seconds % 600);
    },
  };
}
