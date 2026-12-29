import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { Material } from '@babylonjs/core/Materials/material';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex';
import type { Scene } from '@babylonjs/core/scene';

// The look of every effect: light in two or three flat steps with hard edges, a white shine on what is wet, and a dark
// line around it. Drawn like a cartoon, not like the real thing (design/systems/effects.md, section 3.1).

/** Where the sun of the arena stands, as seen from the ground. The same as the light in gameView.ts. */
export const SUN: readonly [x: number, y: number, z: number] = [0.55, 1, -0.45];
/** The dark side keeps this much of each colour: a little more blue than red, as shadows are drawn in cartoons. */
const SHADE: readonly [r: number, g: number, b: number] = [0.6, 0.55, 0.78];
/** The line around a round shape has the colour of the shape, this much darker. */
const RIM: readonly [r: number, g: number, b: number] = [0.3, 0.26, 0.42];

/**
 * Every copy brings its own place and colour. What is squashed or stretched still catches the light the right way: the
 * normals are bent with the inverse of the squash.
 */
const VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
#ifdef VERTEXCOLOR
attribute vec4 color;
#endif
#include<instancesDeclaration>
uniform mat4 viewProjection;
varying vec3 vPlace;
varying vec3 vNormal;
varying vec3 vLocal;
varying vec3 vColor;
varying vec2 vKind;
void main(void) {
#include<instancesVertex>
  vec4 place = finalWorld * vec4(position, 1.0);
  mat3 turn = mat3(finalWorld);
  vNormal = turn[0] * (normal.x / max(dot(turn[0], turn[0]), 1e-8))
    + turn[1] * (normal.y / max(dot(turn[1], turn[1]), 1e-8))
    + turn[2] * (normal.z / max(dot(turn[2], turn[2]), 1e-8));
  vPlace = place.xyz;
  vLocal = position;
  vColor = vec3(1.0);
  vKind = vec2(1.0, 1.0);
#ifdef VERTEXCOLOR
  vColor = color.rgb;
  vKind.x = color.a;
#endif
#ifdef INSTANCESCOLOR
  vColor *= instanceColor.rgb;
  vKind.y = instanceColor.a;
#endif
  gl_Position = viewProjection * place;
}`;

/**
 * `vKind.x` is 0 for the dark line around a shape, which takes no light. `vKind.y` is how wet a copy is: from 0.5 up it
 * gets a white shine.
 */
const SOLID = `
precision highp float;
uniform vec3 cameraPosition;
uniform vec3 uSun;
uniform vec3 uShade;
uniform vec3 uRim;
uniform vec4 uLook;
varying vec3 vPlace;
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vKind;
void main(void) {
  vec3 n = normalize(vNormal + vec3(0.0, 1e-6, 0.0));
  vec3 eye = normalize(cameraPosition - vPlace + vec3(0.0, 1e-6, 0.0));
  float sun = dot(n, uSun);
  float soft = fwidth(sun) + 0.002;
  float lit = smoothstep(-soft, soft, sun - uLook.y);
  float bright = smoothstep(-soft, soft, sun - uLook.z);
  vec3 color = vColor * mix(uShade, vec3(1.0), lit);
  color += (vec3(1.0) - color) * 0.26 * bright;

  float shine = dot(n, normalize(uSun + eye));
  float edge = fwidth(shine) + 0.001;
  float wet = step(0.5, vKind.y);
  color = mix(color, vec3(1.0), 0.92 * wet * smoothstep(-edge, edge, shine - uLook.w));

  // The line around a round shape: dark on what is wet, softer on smoke and dust.
  float facing = dot(n, eye);
  float line = fwidth(facing) + 0.002;
  float rim = (1.0 - smoothstep(-line, line, facing - uLook.x * mix(0.7, 1.0, wet))) * step(0.001, uLook.x);
  color = mix(color, vColor * mix(uShade * 0.86, uRim, wet), rim);

  gl_FragColor = vec4(mix(vColor, color, vKind.x), 1.0);
}`;

/**
 * A bubble: clear in the middle, with two hard bands at the edge, a window of light on it and rings that run up its
 * side. `vKind.y` is how much it lights up after stopping something. The same minus 1 is not glass but hot air: it
 * reflects nothing.
 */
const BUBBLE = `
precision highp float;
uniform vec3 cameraPosition;
uniform vec3 uSun;
uniform float uTime;
varying vec3 vPlace;
varying vec3 vNormal;
varying vec3 vLocal;
varying vec3 vColor;
varying vec2 vKind;
void main(void) {
  vec3 n = normalize(vNormal + vec3(0.0, 1e-6, 0.0));
  vec3 eye = normalize(cameraPosition - vPlace + vec3(0.0, 1e-6, 0.0));
  float rim = 1.0 - abs(dot(n, eye));
  float line = fwidth(rim) + 0.002;
  float inner = smoothstep(-line, line, rim - 0.46);
  float outer = smoothstep(-line, line, rim - 0.72);

  float glass = step(-0.5, vKind.y);
  float shine = dot(n, normalize(uSun + eye));
  float edge = fwidth(shine) + 0.001;
  float window = glass * smoothstep(-edge, edge, shine - 0.986);
  // A second, smaller one beside the first: together they read as light from a window on glass.
  vec3 beside = normalize(uSun + eye + 0.5 * cross(eye, vec3(0.0, 1.0, 0.0)) - vec3(0.0, 0.22, 0.0));
  float pane = glass * smoothstep(-edge, edge, dot(n, beside) - 0.9955) * (1.0 - window);

  float run = vLocal.y * 5.0 - uTime * 1.6;
  float wave = fwidth(run) + 0.002;
  float ring = smoothstep(-wave, wave, abs(fract(run) - 0.5) - 0.44) * (1.0 - outer);

  float glow = vKind.y + 1.0 - glass;
  float alpha = 0.06 + 0.16 * inner + 0.58 * outer + 0.12 * ring + 0.72 * max(window, pane) + glow * (0.22 + 0.3 * inner);
  vec3 color = mix(vColor, vec3(1.0), max(max(window, pane), max(0.6 * outer, 0.6 * glow)));
  gl_FragColor = vec4(color, min(alpha, 1.0));
}`;

ShaderStore.ShadersStore.junkToonVertexShader = VERTEX;
ShaderStore.ShadersStore.junkToonFragmentShader = SOLID;
ShaderStore.ShadersStore.junkBubbleVertexShader = VERTEX;
ShaderStore.ShadersStore.junkBubbleFragmentShader = BUBBLE;

const sun = (): Vector3 => new Vector3(...SUN).normalize();

export interface ToonLook {
  /** A dark line where a round shape turns away from the eye, from 0 (none) to 1 (all of it). For shapes without an outline of their own. */
  rim?: number;
  /** Where the dark side begins, as the cosine of the angle to the sun: below 0 puts more of the shape in the light. */
  shadow?: number;
}

/** Solid things: flat steps of light, hard edges. */
export function createToonMaterial(scene: Scene, name: string, { rim = 0, shadow = -0.12 }: ToonLook = {}): ShaderMaterial {
  const material = new ShaderMaterial(name, scene, 'junkToon', {
    attributes: ['position', 'normal'],
    uniforms: ['world', 'viewProjection', 'cameraPosition', 'uSun', 'uShade', 'uRim', 'uLook'],
  });
  material.setVector3('uSun', sun());
  material.setVector3('uShade', new Vector3(...SHADE));
  material.setVector3('uRim', new Vector3(...RIM));
  // The rim, where the shadow begins, where the brightest step begins, and how small the shine is.
  material.setVector4('uLook', new Vector4(rim, shadow, 0.6, 0.962));
  return material;
}

/** See-through bubbles. `setTime` keeps their rings running. */
export function createBubbleMaterial(scene: Scene, name: string): ShaderMaterial & { setTime(seconds: number): void } {
  const material = new ShaderMaterial(name, scene, 'junkBubble', {
    attributes: ['position', 'normal'],
    uniforms: ['world', 'viewProjection', 'cameraPosition', 'uSun', 'uTime'],
    needAlphaBlending: true,
  });
  material.setVector3('uSun', sun());
  material.setFloat('uTime', 0);
  material.transparencyMode = Material.MATERIAL_ALPHABLEND;
  material.disableDepthWrite = true;
  return Object.assign(material, { setTime: (seconds: number) => void material.setFloat('uTime', seconds % 600) });
}
