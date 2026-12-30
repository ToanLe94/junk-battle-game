import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { Eye } from './arenaLook';
import { IN_THE_AIR } from './arenaToon';

// The lava of an arena on a rock: plates of crust that swim in it with bright veins between them, and the falls where it runs over
// the edge. The colours are those of tools/arena/mix/look.py, which the pictures from Blender were made with. What the attributes
// of a corner mean is written in tools/arena/mix/build.py.

/** Metres covered by the tile with the crust, and how much its white stands for: see `crust` in tools/arena/mix/build.py. */
const CRUST_SIZE = 21.6;
const CRUST_MOST = 1.2;
/** Metres a second that rivers run, and falls fall. */
const RUNS = 0.55;
const FALLS = 5;
/** After so many seconds a river starts again from the tile as it lies there. Two of them take turns, so nobody sees it. */
const TURN = 12;

const VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vPlace;
varying vec2 vWay;
varying vec4 vColor;
varying vec2 vUV;
void main(void) {
  vec4 place = world * vec4(position, 1.0);
  vPlace = place.xyz;
  vWay = normal.xz;
  vColor = color;
  vUV = uv;
  gl_Position = viewProjection * place;
}`;

const FRAGMENT = `
precision highp float;
uniform sampler2D uPicture;
uniform float uTime;
varying vec3 vPlace;
varying vec2 vWay;
varying vec4 vColor;
varying vec2 vUV;
${IN_THE_AIR}
float crust(vec2 at) { return ${CRUST_MOST.toFixed(1)} * texture2D(uPicture, at / ${CRUST_SIZE.toFixed(1)}).r; }
vec3 ramp(vec3 below, vec3 above, float at, float x, float w) { return mix(below, above, smoothstep(at - w, at + w, x)); }
void main(void) {
  vec3 color;
  vec3 shine;
  if (vColor.g > 0.5) {
    // It falls: streaks that are long and thin, hottest where it turns over the edge.
    float gone = vColor.a * 64.0;
    vec2 at = vec2(vUV.x, 0.20 * (vUV.y - uTime * ${FALLS.toFixed(1)}));
    float broad = crust(at * 1.1) - 0.45;
    float thin = crust(at * 2.6 + 7.0) - 0.45;
    float x = 0.46 - 0.42 * broad - 0.42 * thin + 0.13 * smoothstep(1.6, 3.4, gone) * smoothstep(7.0, 4.0, gone) - 0.10 * smoothstep(9.0, 46.0, gone);
    if (0.62 * vColor.b + 0.30 - 0.45 * broad - 0.2 * thin - 0.36 * smoothstep(10.0, 46.0, gone) < 0.39) discard;
    float w = max(0.022, 0.7 * fwidth(x));
    color = ramp(vec3(0.435, 0.122, 0.078), vec3(0.651, 0.173, 0.090), 0.27, x, w);
    color = ramp(color, vec3(0.847, 0.255, 0.106), 0.35, x, w);
    color = ramp(color, vec3(0.933, 0.373, 0.122), 0.43, x, w);
    color = ramp(color, vec3(0.976, 0.518, 0.153), 0.51, x, w);
    color = ramp(color, vec3(0.992, 0.690, 0.220), 0.59, x, w);
    color = ramp(color, vec3(1.0, 0.843, 0.361), 0.68, x, w);
    shine = vec3(0.40, 0.10, 0.02) * smoothstep(0.30, 0.65, x);
  } else {
    // It runs: the tile is carried along, a little faster in the middle of the river than at its banks.
    float shore = vColor.r;
    vec2 way = vWay * ${RUNS.toFixed(2)} * (0.45 + 0.55 * shore);
    vec2 turn = fract(uTime / ${TURN.toFixed(1)} + vec2(0.0, 0.5));
    vec2 from = vPlace.xz;
    float one = crust(from - way * (turn.x - 0.5) * ${TURN.toFixed(1)});
    float two = crust(from - way * (turn.y - 0.5) * ${TURN.toFixed(1)} + 9.7);
    float slow = crust(from * 0.19 + 0.02 * uTime) - 0.45;
    float x = mix(one, two, smoothstep(0.25, 0.75, abs(2.0 * turn.x - 1.0))) + 0.30 * slow - 0.17 * smoothstep(1.0, 0.1, shore);
    float w = max(0.014, 0.7 * fwidth(x));
    color = ramp(vec3(1.0, 0.859, 0.420), vec3(0.992, 0.710, 0.251), 0.110, x, w);
    color = ramp(color, vec3(0.961, 0.502, 0.165), 0.180, x, w);
    color = ramp(color, vec3(0.902, 0.322, 0.122), 0.235, x, w);
    color = ramp(color, vec3(0.796, 0.224, 0.106), 0.330, x, w);
    color = ramp(color, vec3(0.561, 0.157, 0.090), 0.445, x, w);
    color = ramp(color, vec3(0.341, 0.110, 0.078), 0.510, x, w);
    shine = mix(vec3(0.46, 0.17, 0.03), vec3(0.05, 0.006, 0.0), smoothstep(0.08, 0.42, x));
  }
#ifdef GLOW
  gl_FragColor = vec4(shine, 1.0);
#else
  gl_FragColor = vec4(mix(color, AIR, 0.3 * clamp((distance(cameraPosition, vPlace) - 85.0) / 335.0, 0.0, 1.0)), 1.0);
#endif
}`;

ShaderStore.ShadersStore.junkLavaVertexShader = VERTEX;
ShaderStore.ShadersStore.junkLavaFragmentShader = FRAGMENT;

/** Lets the lava run, and what it lights flicker. */
export class Molten {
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
