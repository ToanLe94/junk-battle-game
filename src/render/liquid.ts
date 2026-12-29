import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { Material } from '@babylonjs/core/Materials/material';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';

// Liquid that is thrown up: the tornado of the giant toilet and the splash that many skills begin with (design/systems/effects.md,
// section 3.15). Both are thin sheets, painted flat and torn into shreds by the noise the auras are made of (noise.ts). Everything
// goes by the clock and by how much of its life a copy has behind it, so a copy needs no more than its colour and one number.
//
// This file has what the two share: how a sheet is told where it is, the tones of a liquid, and the material.

/** One of the two: its sheets, and what the shaders make of them. */
export interface Liquid {
  /** Each this many squares around, and with rows of corners at these shares of its height, from 0 to 1. */
  sheets: readonly { rows: readonly number[]; around: number }[];
  /** The sheets from here on lie on the ground. */
  flat: number;
  /** For the corners: `spot` says where a corner of a sheet is, for `sheet`, `lap` and `up`, 1 m from the middle to the rim and 1 m high. */
  place: string;
  /** For the pixels: `paint` gives the colour there, and how solid it is. `which` is a whole number of the copy, `t` a clock of its own. */
  paint: string;
}

/** So many squares of the same height, one above the other. */
export const even = (squares: number): number[] => Array.from({ length: squares + 1 }, (_, i) => i / squares);

/** From this number on a copy does not go through its life: it stays as it is and only flows, for as long as somebody draws it. */
const STAYS = 64;
/** How far a copy is on its way from 0 to 1, and which one of 64 it is, in the one number it has to spare. No two neighbours look alike. */
export const packLife = (life: number, which: number): number => (Math.floor(which) % STAYS) + Math.min(0.999, Math.max(0, life));
/** The same for one that stays, as it looks at this moment of its life. */
export const packStill = (life: number, which = 0): number => STAYS + packLife(life, which);

/** A sheet has no places of its own yet: every corner knows how far around it is and how far up, each from 0 to 1, and which sheet it belongs to. */
export function liquidData({ sheets }: Liquid): VertexData {
  const positions: number[] = [];
  const indices: number[] = [];
  sheets.forEach(({ rows, around }, sheet) => {
    const first = positions.length / 3;
    for (const up of rows) for (let c = 0; c <= around; c++) positions.push(c / around, up, sheet);
    for (let r = 0; r + 1 < rows.length; r++) {
      for (let c = 0; c < around; c++) {
        const a = first + r * (around + 1) + c;
        const b = a + around + 1;
        indices.push(a, b + 1, a + 1, a, b, b + 1); // its outside is its front
      }
    }
  });
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.normals = positions.flatMap((_, i) => (i % 3 === 1 ? 1 : 0)); // the shader works out the real ones, but every shape has some
  return data;
}

const SHARED = `
precision highp float;
uniform float uTime;
uniform sampler2D uNoise;
const float TURN = 6.2831853;

/** From 0 at one end to 1 at the other, whichever of the two is the larger number. */
float ease(float from, float to, float x) {
  x = clamp((x - from) / (to - from), 0.0, 1.0);
  return x * x * (3.0 - 2.0 * x);
}
/** Fast at first, then settling on 1. */
float swell(float x) { x = 1.0 - clamp(x, 0.0, 1.0); return 1.0 - x * x * x; }`;

const VERTEX = `
${SHARED}
attribute vec3 position;
attribute vec3 normal;
#include<instancesDeclaration>
uniform mat4 viewProjection;
uniform vec3 cameraPosition;
varying vec3 vAt;    // how far around, how far up, which sheet
varying vec3 vPlace; // the same corner on the shape itself, 1 m from the middle to the rim and 1 m high
varying vec3 vColor;
varying vec2 vLife;  // how much of its life is behind it, and which one it is
varying float vFacing; // 1 where it faces the eye, 0 where it turns away, -1 where its back does
float life;
float which;
$PLACE

void main(void) {
#include<instancesVertex>
  vec4 told = vec4(1.0);
#ifdef INSTANCESCOLOR
  told = instanceColor;
#endif
  which = floor(told.a);
  life = told.a - which;
  vColor = told.rgb;
  vLife = vec2(life, which);
  vAt = position;
  float sheet = floor(position.z + 0.5);
  vPlace = spot(sheet, position.x, position.y);
  vec3 place = (finalWorld * vec4(vPlace, 1.0)).xyz;
  // Which way it faces: across two short steps on it, one around and one up.
  float step = position.y > 0.5 ? -0.02 : 0.02;
  vec3 beside = (finalWorld * vec4(spot(sheet, position.x + 0.01, position.y), 1.0)).xyz - place;
  vec3 above = (finalWorld * vec4(spot(sheet, position.x, position.y + step), 1.0)).xyz - place;
  vec3 out_ = cross(beside, above) * sign(step);
  vFacing = dot(out_ / max(length(out_), 1e-9), normalize(cameraPosition - place));
  gl_Position = viewProjection * vec4(place, 1.0);
  if (sheet > $FLAT.0 - 0.5) {
    // Hidden only by what is half a metre in front of it, and so by no small bump of the ground.
    vec3 eye = cameraPosition - place;
    vec4 as = viewProjection * vec4(place + eye * min(0.5 / max(length(eye), 1e-4), 0.5), 1.0);
    gl_Position.z = as.z / as.w * gl_Position.w;
  }
}`;

const FRAGMENT = `
${SHARED}
varying vec3 vAt;
varying vec3 vPlace;
varying vec3 vColor;
varying vec2 vLife;
varying float vFacing;

/** 1 where \`x\` is above 0 and 0 where it is below, with an edge as soft as a pixel. */
float over(float x) { return clamp(0.5 + x / max(fwidth(x), 1e-5), 0.0, 1.0); }
/** The tones of a liquid: where light falls through it, where it is thick, and the line around it. The last two as in toon.ts. */
vec3 pale(vec3 c) { return 1.0 - (1.0 - c) * (1.0 - c); }
vec3 deep(vec3 c) { return c * vec3(0.6, 0.55, 0.78); }
vec3 ink(vec3 c) { return c * vec3(0.3, 0.26, 0.42); }
float smoke(vec2 at) { return texture2D(uNoise, at).r; }
float streak(vec2 at) { return texture2D(uNoise, at).b; }
$PAINT

void main(void) {
  float which = floor(vLife.y + 0.5); // whole again: on its way through a triangle it is not quite
  vec4 c = paint(floor(vAt.z + 0.5), vAt.x, vAt.y, vLife.x, which, uTime + 3.7 * which, vColor);
  if (c.a < 0.02) discard;
  gl_FragColor = c;
}`;

/** `setTime` keeps it flowing. */
export function createLiquidMaterial(scene: Scene, name: string, { flat, place, paint }: Liquid, noise: RawTexture): ShaderMaterial & { setTime(seconds: number): void } {
  const shader = `junkLiquid_${name}`;
  ShaderStore.ShadersStore[`${shader}VertexShader`] = VERTEX.replace('$PLACE', place).replace('$FLAT', String(flat));
  ShaderStore.ShadersStore[`${shader}FragmentShader`] = FRAGMENT.replace('$PAINT', paint);
  const material = new ShaderMaterial(`liquid-${name}`, scene, shader, {
    attributes: ['position', 'normal'],
    uniforms: ['world', 'viewProjection', 'cameraPosition', 'uTime'],
    samplers: ['uNoise'],
    needAlphaBlending: true,
  });
  material.setTexture('uNoise', noise);
  material.setFloat('uTime', 0);
  // Solid, but its torn edges are as soft as a pixel. It hides what is behind it like anything solid.
  material.transparencyMode = Material.MATERIAL_ALPHABLEND;
  material.forceDepthWrite = true;
  material.backFaceCulling = false;
  return Object.assign(material, { setTime: (seconds: number) => void material.setFloat('uTime', seconds % 600) });
}
