import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { Material } from '@babylonjs/core/Materials/material';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture';
import { Vector2, Vector3, type Matrix } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import type { ArenaTone } from './arenaTones';
import { SUN } from './toon';

// The look of an arena that was built in Blender: three or four flat steps of light, shadows with hard edges and lines of ink.
// The colours of the light are those of the arena: see arenaTones.ts. What the attributes of a corner mean is written in
// tools/arena/pack.py, and for an arena in the clouds in tools/arena/jupiter/build.py. The sky, the clouds, lightning and fences
// of energy are in arenaAir.ts.

/** Most things an arena can have: a graphics card may have no room for the numbers of more. */
export const MOST_THINGS = 200;
/** The picture of the ground covers this many metres, if the file does not say otherwise. Dust and pebbles are drawn finer, on a tile this big. */
export const GROUND_SIZE = 132;
const DUST_SIZE = 12;
/** Metres covered by the tile of the floor plates, and by the one with the dirt on all that is built: tools/arena/jupiter/floors.py. */
const PLATES = 'vec2(14.8, 10.4)';
const GRIME_SIZE = 4;
/** Texels across the two pictures of where the sun shines: as seen from the sun, and as it falls on the ground. */
export const DEPTH_SIZE = 4096;
export const GROUND_LIGHT_SIZE = 2048;

/** Only in an arena with `AIR`: what is far away takes on its colour, and what is deep below the floors that of the abyss. */
export const IN_THE_AIR = `
#ifdef AIR
uniform vec3 cameraPosition;
vec3 airy(vec3 color, vec3 place) {
  color = mix(color, AIR, 0.55 * clamp((distance(cameraPosition, place) - 85.0) / 335.0, 0.0, 1.0));
  return mix(color, DEEP, 0.62 * (1.0 - smoothstep(-19.0, -3.0, place.y)));
}
#endif`;

/**
 * Everything that stands in the arena or around it. `INK` pushes the faces out to draw the line, whose thickness is
 * about a pixel far away and a little more up close. `GLOW` leaves nothing but the light of lamps and neon tubes.
 * `FOOT` is for what stands outside, in the clouds: it dissolves in them, 15 metres deep.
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
uniform float uSeen[THINGS];
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vUV;
varying vec3 vSun;
varying float vSeen;
#ifdef AIR
varying vec3 vPlace;
varying float vFoot;
#endif
void main(void) {
  vec4 place = world * vec4(position, 1.0);
#ifdef DEPTH
  gl_Position = uSunView * place;
#ifdef BREAKS
  if (uSeen[int(color.a * 255.0 + 0.5)] == 0.0) gl_Position = vec4(0.0, 0.0, 2.0, 1.0); // it is gone
#endif
#else
  // The matrix of the world only turns the numbers of the file back into metres, so it must not touch the normals.
  vNormal = normal;
  vColor = color.rgb;
  vUV = uv;
#ifdef FOOT
  vSeen = 1.0; // it never fades, and the number says something else
#else
  vSeen = uSeen[int(color.a * 255.0 + 0.5)];
#endif
#ifdef AIR
  vPlace = place.xyz;
  vFoot = 0.0;
#ifdef FOOT
  vFoot = color.a * 255.0 / 8.0;
#endif
#endif
#ifdef INK
  place.xyz += extra.xyz * (2.0 * extra.w * min(vSeen, 1.0) * clamp(distance(cameraPosition, place.xyz) * 0.0011, 0.008, 0.16));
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

/**
 * What nature carved is `STONE`. Light catches in some of its edges, and the lava below heats it: `vUV` has how far an edge is
 * from here, in 2 metres, and how near the lava. The numbers are those of tools/arena/mix/look.py. On `ICE` there is no lava, and
 * the second number says how clear a thing is: crystals have light in them, so the shade takes less of their colour. They can break:
 * the less is left of one, the more cracks run through it.
 */
const THING_FRAGMENT = `
precision highp float;
uniform float uTime;
uniform vec3 uSun;
uniform vec2 uSteps;
uniform sampler2D uPicture;
uniform sampler2D uDust;
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vUV;
varying vec3 vSun;
varying float vSeen;
#ifdef AIR
varying vec3 vPlace;
varying float vFoot;
#endif
${SUNLIGHT}
${IN_THE_AIR}
#ifdef ICE
/** Cracks through a crystal, in broken lines: 1 on one of them. \`much\`: how far it has come, 0 to 1. */
float cracks(vec3 at, float much) {
  // They run straight for a while and then turn a corner.
  vec3 bent = at + 1.3 * abs(fract(at.yzx * 0.43) - 0.5) + 0.5 * abs(fract(at.zxy * 1.1 + 0.3) - 0.5);
  vec3 cell = vec3(dot(bent, vec3(0.83, 0.42, 0.36)), dot(bent, vec3(-0.38, 0.77, 0.51)), dot(bent, vec3(0.21, -0.52, 0.83))) * vec3(0.62, 0.55, 0.70);
  vec3 off = abs(fract(cell) - 0.5);
  vec3 wide = 0.006 + 0.026 * much + fwidth(cell);
  vec3 line = 1.0 - smoothstep(wide * 0.5, wide, off);
  // The first ones come from one side, the others later.
  return max(line.x, max(line.y * step(0.33, much), line.z * step(0.66, much)));
}
#endif
void main(void) {
  float gone = 0.0;
#ifdef FOOT
  float torn = 1.7 * (sin(vPlace.x * 0.9 + vPlace.y * 0.35) + sin(vPlace.z * 1.1 - vPlace.y * 0.25));
  gone = vFoot > 0.0 ? 1.0 - smoothstep(-vFoot - 15.0, -vFoot, vPlace.y + torn) : 0.0;
  if (gone > 0.97) discard;
#endif
#if defined(DEPTH)
  gl_FragColor = vec4(1.0);
#elif defined(GLOW)
  gl_FragColor = vec4(vColor * (1.0 - gone), 1.0);
#elif defined(INK)
  vec3 color = LINE;
#ifdef STONE
  color = mix(LINE, vColor * 0.55, 0.65); // a paler pen
#endif
#ifdef AIR
  color = mix(airy(color, vPlace), HAZE, gone);
#endif
  gl_FragColor = vec4(color, vSeen);
#else
  vec3 color = vColor;
#ifdef PICTURE
  color *= texture2D(uPicture, vUV).rgb;
#endif
  float turn = dot(normalize(vNormal + vec3(0.0, 1e-6, 0.0)), uSun);
  float soft = fwidth(turn) + 0.002;
  float texels = ${DEPTH_SIZE}.0 * max(length(dFdx(vSun.xy)), length(dFdy(vSun.xy)));
  if (dot(vNormal, vNormal) < 0.1) {
    color = min(color * LAMP, 1.0); // a lamp or a tube: it needs no sun
  } else {
    vec2 light = vec2(0.0);
    if (turn > uSteps.x - soft) light = smoothstep(-soft, soft, turn - uSteps) * crisp(vec2(sunlight(vSun)), texels).x;
    vec3 shade = SHADE;
#ifdef SOFT
    shade = mix(shade, SOFT, smoothstep(0.40, 0.55, dot(normalize(vNormal), FILL)));
#endif
#ifdef GRIME
    // Dirt runs down the walls. It is laid on from the side that a face looks to most.
    vec3 looks = abs(vNormal);
    vec2 at = looks.y > max(looks.x, looks.z) ? vPlace.xz : looks.x > looks.z ? vPlace.zy : vPlace.xy;
    vec3 dirt = 2.0 * texture2D(uDust, at / ${GRIME_SIZE}.0).rgb; // half grey changes nothing
#ifdef STONE
    dirt = mix(vec3(1.0), dirt, 0.5);
#endif
    color *= dirt;
#endif
#ifdef STONE
    float rim = 2.0 * vUV.x + 0.03 * sin(vPlace.x * 3.1 + vPlace.y * 2.3) * sin(vPlace.z * 2.7 - vPlace.y * 1.9);
    color = mix(color, vec3(0.93, 0.98, 1.0), 0.8 * (1.0 - smoothstep(0.045, 0.095 + fwidth(rim), rim)));
#endif
    vec3 tone = mix(mix(shade, MID, light.x), BRIGHT, light.y);
#ifdef ICE
    tone = mix(tone, vec3(0.94, 0.99, 1.0), 0.45 * vUV.y);
#endif
    color *= tone;
#ifdef ICE
    if (vSeen > 1.01 && vUV.y > 0.5) color = mix(color, vec3(0.95, 1.0, 1.0), 0.9 * cracks(vPlace, vSeen - 1.0));
#endif
#if defined(STONE) && !defined(ICE)
    float warm = vUV.y * (0.88 + 0.12 * sin(uTime * 1.7 + vPlace.x * 0.6) * sin(uTime * 1.1 + vPlace.z * 0.7));
    color = mix(color, color * vec3(0.98, 0.68, 0.56), 0.75 * smoothstep(0.02, 0.40, warm));
    color = mix(color, vec3(0.722, 0.263, 0.110), 0.72 * smoothstep(0.25, 0.85, warm));
    color = mix(color, vec3(0.957, 0.478, 0.133), 0.75 * smoothstep(0.70, 1.0, warm));
#endif
  }
#ifdef AIR
  color = mix(airy(color, vPlace), HAZE, gone);
#endif
  gl_FragColor = vec4(color, vSeen);
#endif
}`;

/**
 * The ground. Where the sun reaches it is worked out once (`BAKE`), into a picture of its own. `DECKS` is for floors that are
 * built: every corner has a colour, and in the last part of it what the floor is made of, from 0 to 3: steel plates, a grate,
 * paint, or something else. On a `ROCK` a corner knows what the shade there leaves of a colour, and how much light of lava it gets.
 * With `GLOSS` there is slick ice on it: `uStains` says where. The sky shines in that, in bands that move with the camera.
 */
const GROUND_VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
#ifdef DECKS
attribute vec4 color;
attribute vec2 uv;
varying vec4 vColor;
varying vec2 vMetres;
varying vec3 vPlace;
#endif
#ifdef ROCK
attribute vec4 color;
varying vec4 vColor;
varying vec3 vPlace;
#endif
uniform mat4 world;
uniform mat4 viewProjection;
uniform mat4 uSunView;
varying vec2 vAt;
varying vec3 vNormal;
varying vec3 vSun;
void main(void) {
  vec4 place = world * vec4(position, 1.0);
  vAt = place.xz / ACROSS + 0.5;
#ifdef DECKS
  vColor = color;
  vMetres = uv;
  vPlace = place.xyz;
#endif
#ifdef ROCK
  vColor = color;
  vPlace = place.xyz;
#endif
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
uniform sampler2D uStains;
uniform sampler2D uLight;
varying vec2 vAt;
varying vec3 vNormal;
varying vec3 vSun;
#ifdef DECKS
varying vec4 vColor;
varying vec2 vMetres;
varying vec3 vPlace;
/** The wires of a grate, 34 by 24 centimetres from one to the next, in the shape of diamonds. 1 is wire, 0 a hole. */
float wires(vec2 at) {
  vec2 cell = at / vec2(0.34, 0.24);
  vec2 way = vec2(cell.x + cell.y, cell.x - cell.y);
  vec2 off = abs(fract(way) - 0.5);
  float w = max(fwidth(way.x), fwidth(way.y));
  return mix(smoothstep(0.38 - 0.03 - w, 0.38 + 0.03 + w, max(off.x, off.y)), 0.42, clamp(1.6 * w - 0.4, 0.0, 1.0));
}
#endif
#ifdef ROCK
varying vec4 vColor;
varying vec3 vPlace;
#endif
${SUNLIGHT}
${IN_THE_AIR}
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
#ifdef DECKS
  float kind = vColor.a * 3.0;
  // The plates or the dirt on what is not steel, and the stains of the whole arena. In all of them half grey changes nothing.
  vec3 worn = mix(texture2D(uDust, vMetres / ${GRIME_SIZE}.0).rgb, texture2D(uPicture, vMetres / ${PLATES}).rgb, step(kind, 0.5));
  vec3 color = vColor.rgb * 4.0 * worn * texture2D(uStains, spot).rgb;
  float grate = step(0.5, kind) * step(kind, 1.5);
  color *= mix(vec3(1.0), mix(vec3(0.46, 0.43, 0.41), vec3(1.0), wires(vMetres)), grate);
#else
  vec3 color = texture2D(uPicture, spot).rgb;
#endif
#ifdef DUST
  color *= 2.0 * texture2D(uDust, spot * ACROSS / ${DUST_SIZE}.0).r; // half grey changes nothing
#endif
  float texels = ${GROUND_LIGHT_SIZE}.0 * max(length(dFdx(vAt)), length(dFdy(vAt)));
  vec2 light = crisp(texture2D(uLight, vAt).rg, texels);
#ifdef ROCK
  color *= mix(mix(vColor.rgb, MID, light.x), BRIGHT, light.y);
  color = mix(color, color * vec3(1.12, 0.80, 0.62) + vec3(0.10, 0.02, 0.0), 0.75 * vColor.a);
#else
  color *= mix(mix(SHADE, MID, light.x), BRIGHT, light.y);
#endif
#ifdef GLOSS
  float slick = texture2D(uStains, spot).r;
  if (slick > 0.01) {
    vec3 way = normalize(cameraPosition - vPlace);
    // Where a mirror would show the sky: higher up near the camera, close to the horizon far away. The ice is not quite flat.
    vec2 sky = way.xz / max(way.y, 0.08) + 0.10 * sin(vPlace.zx * vec2(0.9, 1.3)) + 0.05 * sin(vPlace.xz * vec2(2.9, 2.3));
    float band = fract(dot(sky, vec2(0.34, 0.29)) + 0.5) - 0.5;
    float w = fwidth(band) + 0.004;
    w = w > 0.4 ? 0.004 : w;
    float streak = smoothstep(0.085 + w, 0.085 - w, abs(band)) + smoothstep(0.022 + w, 0.022 - w, abs(band - 0.15));
    float low = pow(1.0 - clamp(way.y, 0.0, 1.0), 4.0);
    color = mix(color, vec3(0.62, 0.84, 0.96), slick * 0.55 * low);
    color = mix(color, vec3(0.86, 0.97, 1.0), slick * (0.20 + 0.16 * light.x) * min(streak, 1.0));
  }
#endif
#if defined(DECKS) || defined(ROCK)
  color = airy(color, vPlace);
#endif
  gl_FragColor = vec4(color, 1.0);
#endif
}`;

/**
 * Plain colours or a picture, without any light. In the `SKY` only the direction of a corner counts, and everything is
 * drawn at the far end of the world, whatever the camera thinks is too far to see. A `CLEAR` picture has holes to look through.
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
#ifdef CLEAR
  gl_FragColor = texture2D(uPicture, vUV);
#elif defined(PICTURE)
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

export interface ArenaMaterialOptions {
  /** Which of its variants, by the names in the shader. */
  defines?: string[];
  picture?: BaseTexture;
  /** How many metres of ground its picture shows, and the one of the light on it. */
  across?: number;
  /** What lies on the ground, too small for its own picture: a tile that repeats. In an arena that is built: the dirt on everything. */
  dust?: BaseTexture;
  /** For all of the arena: broad stains on built floors, or where the ice is slick. */
  stains?: BaseTexture;
  /** Where the sun sees everything from, and what it sees. */
  sunView?: Matrix;
  depth?: InternalTexture;
  steps?: keyof ArenaTone['steps'];
  /** The light on the ground, once it is worked out. */
  light?: BaseTexture;
  /** How well each thing is to be seen, by its number: 1 is solid. The list is read again for every picture. */
  seen?: number[];
  blend?: boolean;
}

export type ArenaShader = 'junkThing' | 'junkGround' | 'junkFlat' | 'junkSheer' | 'junkCloud' | 'junkBolt' | 'junkLava';

export function createArenaMaterial(
  scene: Scene, name: string, shader: ArenaShader, tone: ArenaTone,
  { defines = [], picture, across = GROUND_SIZE, dust, stains, sunView, depth, steps, light, seen, blend = false }: ArenaMaterialOptions = {},
): ShaderMaterial {
  const all = [...defines, ...Object.entries(tone.defines).map(([key, value]) => `${key} ${value}`), `THINGS ${seen?.length ?? 1}`, `ACROSS ${across.toFixed(1)}`];
  const material = new ShaderMaterial(name, scene, shader, {
    attributes: ['position', 'normal', 'color', 'extra', 'uv'],
    uniforms: ['world', 'viewProjection', 'cameraPosition', 'uSunView', 'uSun', 'uSteps', 'uSeen', 'uTime', 'uStill'],
    samplers: ['uPicture', 'uDust', 'uStains', 'uDepth', 'uLight'],
    defines: all.map((d) => `#define ${d}`),
    needAlphaBlending: blend,
  });
  if (picture) material.setTexture('uPicture', picture);
  if (dust) material.setTexture('uDust', dust);
  if (stains) material.setTexture('uStains', stains);
  if (light) material.setTexture('uLight', light);
  if (depth) material.setInternalTexture('uDepth', depth);
  if (sunView) material.setMatrix('uSunView', sunView);
  if (steps) {
    material.setVector3('uSun', TO_SUN);
    material.setVector2('uSteps', new Vector2(...tone.steps[steps]));
  }
  if (seen) material.setFloats('uSeen', seen);
  if (blend) material.transparencyMode = Material.MATERIAL_ALPHABLEND;
  return material;
}
