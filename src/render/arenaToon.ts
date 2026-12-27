import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { Material } from '@babylonjs/core/Materials/material';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture';
import { Vector2, Vector3, type Matrix } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import { SUN } from './toon';

// The look of an arena that was built in Blender: three flat steps of light, shadows with hard edges and lines of ink.
// The numbers are those of tools/arena/kit.py, so the game looks like the pictures it was approved from. What the
// attributes of a corner mean is written in tools/arena/pack.py.

/** How bright a colour is in the shade, in the light, and where the sun shines straight on it. */
const SHADE = 'vec3(0.762, 0.762, 0.872)';
const MID = 'vec3(0.924, 0.929, 0.968)';
const BRIGHT = 'vec3(1.022, 1.018, 1.0045)';
const INK = 'vec3(0.09, 0.10, 0.15)';

/** Most things an arena can have, and nothing at all as number 0. */
export const MOST_THINGS = 64;
/** The picture of the ground covers this many metres. Dust and pebbles are drawn finer, on a tile this big. */
export const GROUND_SIZE = 132;
const DUST_SIZE = 12;
/** Texels across the two pictures of where the sun shines: as seen from the sun, and as it falls on the ground. */
export const DEPTH_SIZE = 4096;
export const GROUND_LIGHT_SIZE = 2048;

/**
 * Everything that stands in the arena or around it. `INK` pushes the faces out to draw the line, whose thickness is
 * about a pixel far away and a little more up close. `GLOW` leaves nothing but the light of lamps and neon tubes.
 */
const THING_VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec4 color;
attribute vec4 extra;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
uniform mat4 uSunView;
uniform vec3 cameraPosition;
uniform float uSeen[${MOST_THINGS}];
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vUV;
varying vec3 vSun;
varying float vSeen;
void main(void) {
  vec4 place = world * vec4(position, 1.0);
#ifdef DEPTH
  gl_Position = uSunView * place;
#else
  // The matrix of the world only turns the numbers of the file back into metres, so it must not touch the normals.
  vNormal = normal;
  vColor = color.rgb;
  vUV = uv;
  vSeen = uSeen[int(color.a * 255.0 + 0.5)];
#ifdef INK
  place.xyz += extra.xyz * (2.0 * extra.w * vSeen * clamp(distance(cameraPosition, place.xyz) * 0.0011, 0.008, 0.16));
#endif
#ifdef GLOW
  vColor = dot(normal, normal) < 0.1 ? extra.rgb : vec3(0.0);
#endif
  vSun = (uSunView * vec4(place.xyz + normal * 0.12, 1.0)).xyz * 0.5 + 0.5;
  gl_Position = viewProjection * place;
#ifndef FADING
  // Another mesh draws the things that fade. Here all their corners go to one place out of sight.
  if (vSeen < 1.0) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
#endif
#endif
}`;

/** How much of a spot the sun reaches, looked up in the picture taken from the sun. Soft over about two texels. */
const SUNLIGHT = `
uniform highp sampler2DShadow uDepth;
float sunlight(vec3 at) {
  if (at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0) return 1.0;
  // A tent three texels wide, in four looks that the graphics card blends by itself.
  vec2 spot = at.xy * ${DEPTH_SIZE}.0 + 0.5;
  vec2 st = fract(spot);
  vec2 low = 3.0 - 2.0 * st;
  vec2 high = 1.0 + 2.0 * st;
  vec2 corner = floor(spot) - 0.5;
  vec4 u = vec4(corner + (2.0 - st) / low - 1.0, corner + st / high + 1.0) / ${DEPTH_SIZE}.0;
  float z = at.z - 0.0001;
  return (low.x * low.y * texture(uDepth, vec3(u.xy, z)) + high.x * low.y * texture(uDepth, vec3(u.zy, z))
    + low.x * high.y * texture(uDepth, vec3(u.xw, z)) + high.x * high.y * texture(uDepth, vec3(u.zw, z))) / 16.0;
}
/** Make a soft edge hard again: about a pixel wide, or as soft as it is when a pixel covers more than the texels it is made of. */
vec2 crisp(vec2 light, float texels) {
  float w = clamp(0.3 * texels, 0.04, 0.5);
  return smoothstep(vec2(0.5 - w), vec2(0.5 + w), light);
}`;

const THING_FRAGMENT = `
precision highp float;
uniform vec3 uSun;
uniform vec2 uSteps;
uniform sampler2D uPicture;
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vUV;
varying vec3 vSun;
varying float vSeen;
${SUNLIGHT}
void main(void) {
#if defined(DEPTH)
  gl_FragColor = vec4(1.0);
#elif defined(GLOW)
  gl_FragColor = vec4(vColor, 1.0);
#elif defined(INK)
  gl_FragColor = vec4(${INK}, vSeen);
#else
  vec3 color = vColor;
#ifdef PICTURE
  color *= texture2D(uPicture, vUV).rgb;
#endif
  float turn = dot(normalize(vNormal + vec3(0.0, 1e-6, 0.0)), uSun);
  float soft = fwidth(turn) + 0.002;
  float texels = ${DEPTH_SIZE}.0 * max(length(dFdx(vSun.xy)), length(dFdy(vSun.xy)));
  if (dot(vNormal, vNormal) < 0.1) {
    color = min(color * 1.238, 1.0); // a lamp or a tube: it needs no sun
  } else {
    vec2 light = vec2(0.0);
    if (turn > uSteps.x - soft) light = smoothstep(-soft, soft, turn - uSteps) * crisp(vec2(sunlight(vSun)), texels).x;
    color *= mix(mix(${SHADE}, ${MID}, light.x), ${BRIGHT}, light.y);
  }
  gl_FragColor = vec4(color, vSeen);
#endif
}`;

/** The ground. Where the sun reaches it is worked out once (`BAKE`), into a picture of its own. */
const GROUND_VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
uniform mat4 world;
uniform mat4 viewProjection;
uniform mat4 uSunView;
varying vec2 vAt;
varying vec3 vNormal;
varying vec3 vSun;
void main(void) {
  vec4 place = world * vec4(position, 1.0);
  vAt = place.xz / ${GROUND_SIZE}.0 + 0.5;
#ifdef BAKE
  vNormal = normal;
  vSun = (uSunView * vec4(place.xyz + normal * 0.12, 1.0)).xyz * 0.5 + 0.5;
  gl_Position = vec4(vAt * 2.0 - 1.0, 0.0, 1.0);
#else
  gl_Position = viewProjection * place;
#endif
}`;

const GROUND_FRAGMENT = `
precision highp float;
uniform vec3 uSun;
uniform vec2 uSteps;
uniform sampler2D uPicture;
uniform sampler2D uDust;
uniform sampler2D uLight;
varying vec2 vAt;
varying vec3 vNormal;
varying vec3 vSun;
${SUNLIGHT}
void main(void) {
#ifdef BAKE
  float turn = dot(normalize(vNormal), uSun);
  float soft = 1.5 * fwidth(turn) + 0.002;
  float free = 0.0;
  for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) {
    free += texture(uDepth, vec3(vSun.xy + (vec2(float(i), float(j)) - 1.5) * 1.2 / ${DEPTH_SIZE}.0, vSun.z - 0.0001));
  }
  gl_FragColor = vec4(smoothstep(-soft, soft, turn - uSteps) * free / 16.0, 0.0, 1.0);
#else
  vec2 spot = vec2(vAt.x, 1.0 - vAt.y);
  vec3 color = texture2D(uPicture, spot).rgb;
#ifdef DUST
  color *= 2.0 * texture2D(uDust, spot * ${GROUND_SIZE / DUST_SIZE}.0).r; // half grey changes nothing
#endif
  float texels = ${GROUND_LIGHT_SIZE}.0 * max(length(dFdx(vAt)), length(dFdy(vAt)));
  vec2 light = crisp(texture2D(uLight, vAt).rg, texels);
  gl_FragColor = vec4(color * mix(mix(${SHADE}, ${MID}, light.x), ${BRIGHT}, light.y), 1.0);
#endif
}`;

/**
 * Plain colours or a picture, without any light. In the `SKY` only the direction of a corner counts, and everything is
 * drawn at the far end of the world, whatever the camera thinks is too far to see.
 */
const FLAT_VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec4 vColor;
varying vec2 vUV;
void main(void) {
  vColor = color;
  vUV = uv;
#ifdef SKY
  gl_Position = viewProjection * vec4(position, 0.0);
  gl_Position.z = gl_Position.w * SKY;
#else
  gl_Position = viewProjection * world * vec4(position, 1.0);
#endif
}`;

const FLAT_FRAGMENT = `
precision highp float;
uniform sampler2D uPicture;
varying vec4 vColor;
varying vec2 vUV;
void main(void) {
#ifdef PICTURE
  gl_FragColor = vec4(texture2D(uPicture, vUV).rgb, 1.0);
#else
  gl_FragColor = vColor;
#endif
}`;

ShaderStore.ShadersStore.junkThingVertexShader = THING_VERTEX;
ShaderStore.ShadersStore.junkThingFragmentShader = THING_FRAGMENT;
ShaderStore.ShadersStore.junkGroundVertexShader = GROUND_VERTEX;
ShaderStore.ShadersStore.junkGroundFragmentShader = GROUND_FRAGMENT;
ShaderStore.ShadersStore.junkFlatVertexShader = FLAT_VERTEX;
ShaderStore.ShadersStore.junkFlatFragmentShader = FLAT_FRAGMENT;

/** Towards the sun, 1 m long. */
export const TO_SUN = new Vector3(...SUN).normalize();
/** Where the light on a surface goes one step up, as the cosine of its angle to the sun. */
const STEPS = { thing: [0.12, 0.72], ground: [0.12, 0.78], plain: [0.12, 0.6] } as const;

export interface ArenaMaterialOptions {
  /** Which of its variants, by the names in the shader. */
  defines?: string[];
  picture?: BaseTexture;
  /** What lies on the ground, too small for its own picture: a tile that repeats. */
  dust?: BaseTexture;
  /** Where the sun sees everything from, and what it sees. */
  sunView?: Matrix;
  depth?: InternalTexture;
  steps?: keyof typeof STEPS;
  /** The light on the ground, once it is worked out. */
  light?: BaseTexture;
  /** How well each thing is to be seen, by its number: 1 is solid. The list is read again for every picture. */
  seen?: number[];
  blend?: boolean;
}

export function createArenaMaterial(
  scene: Scene, name: string, shader: 'junkThing' | 'junkGround' | 'junkFlat',
  { defines = [], picture, dust, sunView, depth, steps, light, seen, blend = false }: ArenaMaterialOptions = {},
): ShaderMaterial {
  const material = new ShaderMaterial(name, scene, shader, {
    attributes: ['position', 'normal', 'color', 'extra', 'uv'],
    uniforms: ['world', 'viewProjection', 'cameraPosition', 'uSunView', 'uSun', 'uSteps', 'uSeen'],
    samplers: ['uPicture', 'uDust', 'uDepth', 'uLight'],
    defines: defines.map((d) => `#define ${d}`),
    needAlphaBlending: blend,
  });
  if (picture) material.setTexture('uPicture', picture);
  if (dust) material.setTexture('uDust', dust);
  if (light) material.setTexture('uLight', light);
  if (depth) material.setInternalTexture('uDepth', depth);
  if (sunView) material.setMatrix('uSunView', sunView);
  if (steps) {
    material.setVector3('uSun', TO_SUN);
    material.setVector2('uSteps', new Vector2(...STEPS[steps]));
  }
  if (seen) material.setFloats('uSeen', seen);
  if (blend) material.transparencyMode = Material.MATERIAL_ALPHABLEND;
  return material;
}
