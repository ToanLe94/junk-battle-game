import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { BOTTOM, levelAt, type Arena } from '../game/arena';
import type { Dome } from '../game/dome';
import { hang } from './arenaAir';

// The dome that closes in on a round: a wall of light with a honeycomb in it, bent inwards at the top, and on the ground a line
// where it is going to stand next. Both follow the ground, and each is one draw call.

const COLUMNS = 144;
/** How high above the ground each ring of corners is, in metres, and how far out, as a share of the radius. */
const PROFILE = [[-1.5, 1], [0, 1], [3, 1], [9, 1], [17, 0.985], [27, 0.93], [38, 0.82]];
/** The same for the line on the ground. It is a low fence. */
const LINE = [[-0.6, 1], [0, 1], [0.9, 1]];
/** The corners look for the ground again when the wall has moved by so many metres. */
const MOVED = 0.12;
/** Seconds until the wall is there, or gone. */
const FADE = 0.8;

const VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 viewProjection;
uniform vec3 uMiddle;
uniform float uRadius;
varying vec3 vPlace;
varying float vAround;
varying float vUp;
void main(void) {
  // x and z: which way and how far out. y: the ground there. uv: how far around, and the height above the ground.
  vPlace = vec3(uMiddle.x + position.x * uRadius, position.y + uv.y, uMiddle.z + position.z * uRadius);
  vAround = uv.x;
  vUp = uv.y;
  gl_Position = viewProjection * vec4(vPlace, 1.0);
}`;

/** `uCells`: the cells of the honeycomb around the wall, and how far the next finer one has come. It takes over as the wall gets smaller, so a cell is always about two metres wide. */
const FRAGMENT = `
precision highp float;
uniform vec3 cameraPosition;
uniform float uTime;
uniform float uPower;
uniform float uLine;
uniform float uRadius;
uniform float uCells;
uniform float uFiner;
varying vec3 vPlace;
varying float vAround;
varying float vUp;
const vec3 DARK = vec3(0.60, 0.13, 0.94);
const vec3 LIGHT = vec3(1.0, 0.62, 0.98);
const vec2 CELL = vec2(1.0, 1.7320508);
float reach(vec2 at) {
  at = abs(at);
  return max(at.x, dot(at, 0.5 * CELL));
}
float comb(float cells) {
  vec2 at = vec2(vAround * cells, vUp * cells / (6.2831853 * max(uRadius, 1.0)));
  float side = min(reach(mod(at + 0.5 * CELL, CELL) - 0.5 * CELL), reach(mod(at, CELL) - 0.5 * CELL));
  float w = fwidth(at.y) + 0.001;
  return smoothstep(0.455 - w, 0.475 + w, side) * (1.0 - smoothstep(0.12, 0.5, w));
}
void main(void) {
  float far = distance(cameraPosition, vPlace);
  if (uLine > 0.5) {
    float dash = smoothstep(0.29, 0.33, abs(fract(vAround * uCells) - 0.5));
    gl_FragColor = vec4(1.0, 1.0, 1.0, uPower * (1.0 - dash) * (1.0 - smoothstep(0.1, 0.9, vUp)));
    return;
  }
  float foot = exp(-max(vUp, 0.0) * 0.9);
  float line = mix(comb(uCells), comb(2.0 * uCells), uFiner);
  // Rings of light climb it all the time, and it shimmers where the camera is close.
  float ring = fract(vUp * 0.09 - uTime * 0.22);
  float wave = smoothstep(0.7, 0.96, ring) * (1.0 - smoothstep(0.96, 1.0, ring));
  float near = 1.0 - smoothstep(12.0, 75.0, far);
  float top = 1.0 - smoothstep(6.0, 37.0, vUp);
  float light = (0.10 + 0.10 * near + line * (0.22 + 0.45 * near) * (0.65 + 0.6 * wave) + 0.10 * wave) * (0.18 + 0.82 * top) + 0.75 * foot;
  // Nobody has it right in front of their eyes: it opens around the camera.
  light *= 0.12 + 0.88 * smoothstep(2.0, 16.0, far);
  gl_FragColor = vec4(mix(DARK, LIGHT, clamp(line * (0.4 + wave) + foot, 0.0, 1.0)), min(light, 0.92) * uPower);
}`;

Object.assign(ShaderStore.ShadersStore, { junkDomeVertexShader: VERTEX, junkDomeFragmentShader: FRAGMENT });

/** A closed strip of rings, of which the ground is still to be found. */
class Strip {
  readonly mesh: Mesh;
  readonly material: ShaderMaterial;
  private readonly places: Float32Array;
  private found = -1;

  constructor(name: string, private readonly profile: number[][], private readonly arena: Arena, scene: Scene, order: number) {
    const rows = profile.length;
    const uvs: number[] = [];
    const indices: number[] = [];
    this.places = new Float32Array(3 * rows * (COLUMNS + 1));
    for (let i = 0; i <= COLUMNS; i++) {
      profile.forEach(([up], k) => {
        uvs.push(i / COLUMNS, up);
        if (i === COLUMNS || k === rows - 1) return;
        const at = i * rows + k;
        indices.push(at, at + 1, at + rows, at + 1, at + rows + 1, at + rows);
      });
    }
    this.mesh = new Mesh(name, scene);
    Object.assign(new VertexData(), { positions: this.places, uvs, indices }).applyToMesh(this.mesh, true);
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.isPickable = false;
    this.material = new ShaderMaterial(name, scene, 'junkDome', {
      attributes: ['position', 'uv'],
      uniforms: ['viewProjection', 'cameraPosition', 'uMiddle', 'uRadius', 'uTime', 'uPower', 'uLine', 'uCells', 'uFiner'],
      needAlphaBlending: true,
    });
    const { x, z } = arena.dome;
    this.material.setVector3('uMiddle', new Vector3(x, 0, z));
    hang(this.mesh, this.material, order);
    this.stand(0);
  }

  /** Put it this far from the middle, on whatever ground is there. */
  stand(radius: number): void {
    this.material.setFloat('uRadius', radius);
    if (Math.abs(radius - this.found) < MOVED) return;
    this.found = radius;
    const { arena, places, profile } = this;
    let last = 0;
    for (let i = 0; i <= COLUMNS; i++) {
      const [sin, cos] = [Math.sin((i / COLUMNS) * 2 * Math.PI), Math.cos((i / COLUMNS) * 2 * Math.PI)];
      const y = levelAt(arena, arena.dome.x + radius * sin, arena.dome.z + radius * cos);
      if (y > BOTTOM) last = y; // over an abyss it goes on as high as before
      profile.forEach(([, out], k) => places.set([sin * out, last, cos * out], 3 * (i * profile.length + k)));
    }
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, places);
  }
}

export class DomeWall {
  private readonly wall: Strip;
  private readonly line: Strip;
  private power = 0;
  private time = 0;
  private last: Dome | null = null;
  calm = false;

  constructor(arena: Arena, scene: Scene) {
    this.wall = new Strip('dome', PROFILE, arena, scene, 1.5);
    this.line = new Strip('domeNext', LINE, arena, scene, 1.4);
    this.line.material.setFloat('uLine', 1);
    this.show(null, 0);
  }

  /** `dome`: how it stands right now, or null when there is none. */
  show(dome: Dome | null, dt: number): void {
    this.power = Math.min(1, Math.max(0, this.power + ((dome ? 1 : -1) * dt) / FADE));
    if (dome) this.last = dome;
    if (!this.calm) this.time = (this.time + dt) % 3600;
    const { wall, line, last, power } = this;
    wall.mesh.setEnabled(power > 0 && !!last);
    const next = dome && dome.next > 0 && (dome.wait === 0 || dome.wait < 900);
    line.mesh.setEnabled(!!next);
    if (!last || power === 0) return;
    const radius = Math.max(0.5, last.radius);
    // Sixteen cells around a wall of 5 metres, and twice as many whenever it is twice as big.
    const size = Math.log2(radius / 5);
    const step = Math.floor(size);
    wall.stand(radius);
    // As long as it burns nobody and does not move, it is only there to be seen.
    wall.material.setFloat('uPower', power * (last.burn > 0 || last.wait < 300 ? 1 : 0.55)).setFloat('uTime', this.time).setFloat('uLine', 0)
      .setFloat('uCells', 16 * 2 ** step).setFloat('uFiner', size - step);
    if (!next) return;
    line.stand(dome.next);
    line.material.setFloat('uPower', 0.75 * power).setFloat('uCells', Math.round((2 * Math.PI * dome.next) / 3)).setFloat('uTime', this.time);
  }

  /** Draw both once, wherever they are, so their shader is ready. */
  rehearse(on: boolean): void {
    this.power = on ? 1 : 0;
    this.show(on ? { radius: 20, burn: 1, next: 10, wait: 0 } : null, 0);
  }
}
