import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Engine } from '@babylonjs/core/Engines/engine';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import type { Arena } from '../game/arena';
import type { CarState } from '../game/car';
import type { SimEvent } from '../game/events';
import { DT } from '../game/math';
import { nextRandom } from '../game/rng';
import type { Tuning } from '../game/tuning';
import { ArenaView } from './arenaView';
import { hidesCar, type CameraRig } from './cameraRig';
import { CarView, buildCarParts, interpolate, type CarParts } from './carView';
import { createMaterials, type Materials } from './materials';
import { DUST, PLAYER_COLORS, SMOKE } from './palette';
import { Puffs } from './puffs';

/** Never draw more pixels than a 1440p screen, whatever the display scaling says. */
const MAX_PIXELS = 2560 * 1440;

export interface Frame {
  before: CarState[];
  now: CarState[];
  /** 0..1: how far we are between those two ticks. */
  alpha: number;
  /** Seconds since the last frame. */
  dt: number;
  me: number;
  rig: CameraRig;
  aim: { yaw: number; pitch: number };
  /** Radians. Rolling the picture shakes it without moving the crosshair. */
  roll: number;
  tuning: Tuning;
}

/** Everything Babylon. It reads the simulation and never changes it. */
export class GameView {
  readonly engine: Engine;
  readonly camera: FreeCamera;
  private readonly scene: Scene;
  private readonly materials: Materials;
  private readonly arenaView: ArenaView;
  private readonly parts: CarParts;
  private readonly puffs: Puffs;
  private readonly instrumentation: SceneInstrumentation;
  /** For show only: the simulation has its own random numbers. */
  private readonly dice = { rngState: 1 };
  private cars: CarView[] = [];

  /** `keepPixels` lets tests read the canvas back; it costs speed, so the game itself leaves it off. */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly arena: Arena, keepPixels: boolean) {
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: keepPixels, powerPreference: 'high-performance' });
    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.1, 0.1, 0.22, 1);
    this.scene.skipPointerMovePicking = true;
    this.scene.detachControl();

    this.camera = new FreeCamera('camera', Vector3.Zero(), this.scene);
    this.camera.minZ = 0.3;
    this.camera.maxZ = 600;

    const sky = new HemisphericLight('skyLight', new Vector3(0.1, 1, 0), this.scene);
    sky.intensity = 0.8;
    sky.diffuse = Color3.FromHexString('#e6ecff');
    sky.groundColor = Color3.FromHexString('#8f8ac0');
    const sun = new DirectionalLight('sun', new Vector3(-0.55, -1, 0.45), this.scene);
    sun.intensity = 0.65;
    sun.diffuse = Color3.FromHexString('#ffe9c9');

    this.materials = createMaterials(this.scene);
    this.arenaView = new ArenaView(arena, this.scene, this.materials);
    this.parts = buildCarParts(this.scene, this.materials, this.buildShadow());
    this.puffs = new Puffs(this.scene, this.materials);
    this.instrumentation = new SceneInstrumentation(this.scene);
    this.resize();
  }

  resize(): void {
    const ratio = window.devicePixelRatio || 1;
    const pixels = this.canvas.clientWidth * this.canvas.clientHeight * ratio * ratio;
    const scale = ratio * Math.min(1, Math.sqrt(MAX_PIXELS / Math.max(1, pixels)));
    this.engine.setHardwareScalingLevel(1 / scale);
    this.engine.resize();
  }

  /** Start over with this many cars. */
  setCars(count: number): void {
    this.cars.forEach((c) => c.dispose());
    this.cars = Array.from({ length: count }, (_, i) =>
      new CarView(i, PLAYER_COLORS[i % PLAYER_COLORS.length], this.parts, this.scene, this.materials));
  }

  /** Call once per tick: smoke, dust and bumps. */
  tick(cars: CarState[], tick: number, events: SimEvent[], tuning: Tuning): void {
    this.puffs.update(DT);
    for (const c of cars) {
      if (!c.alive || !c.grounded || (tick + c.id) % 2) continue;
      if (c.drifting) this.tyreSmoke(c, c.charge >= tuning.ticks.driftCharge ? this.cars[c.id].color : SMOKE, tuning);
      if (c.boostTime > 0) this.exhaust(c, tuning);
    }
    for (const e of events) {
      if (e.type === 'land') {
        this.cars[e.car].land(e.speed);
        if (e.speed > 5) this.burst(cars[e.car], 10, DUST, 4, 0.2);
      } else if (e.type === 'bump') {
        this.burst(e, Math.min(16, 4 + e.speed / 2), '#fff1c4', 5, 1.4);
      } else if (e.type === 'wall') {
        const c = cars[e.car];
        const r = tuning.cars[c.model].radius;
        this.burst({ x: c.x - e.nx * r, y: c.y, z: c.z - e.nz * r }, Math.min(10, e.speed / 2), DUST, 3, 0.8);
      } else if (e.type === 'unstick') {
        this.burst(cars[e.car], 18, SMOKE, 5, 0.8);
      }
    }
  }

  draw({ before, now, alpha, dt, me, rig, aim, roll, tuning }: Frame): void {
    this.cars.forEach((view, i) => {
      view.update(before[i], now[i], interpolate(before[i], now[i], alpha), dt, this.arena, tuning, i === me ? aim : undefined);
    });
    const target = interpolate(before[me], now[me], alpha);
    this.arenaView.fade((s) => hidesCar(s, rig, target), dt);
    this.camera.position.set(rig.x, rig.y, rig.z);
    this.camera.rotation.set(-rig.pitch, rig.yaw, roll);
    this.camera.fov = rig.fov;
    this.scene.render();
  }

  /** Compile every shader now instead of on the first drift. */
  async warmUp(): Promise<void> {
    this.puffs.add({ x: 0, y: -50, z: 0, size: 0.1, life: 0.2, color: SMOKE });
    this.puffs.update(0.01);
    await this.scene.whenReadyAsync();
  }

  get stats(): { drawCalls: number; triangles: number; puffs: number } {
    return {
      drawCalls: this.instrumentation.drawCallsCounter.current,
      triangles: this.scene.getActiveIndices() / 3,
      puffs: this.puffs.active,
    };
  }

  private random(from: number, to: number): number {
    return from + (to - from) * nextRandom(this.dice);
  }

  private tyreSmoke(c: CarState, color: string, tuning: Tuning): void {
    const { width, length } = tuning.cars[c.model].size;
    const sin = Math.sin(c.yaw);
    const cos = Math.cos(c.yaw);
    for (const side of [-1, 1]) {
      const lx = side * width * 0.42;
      const lz = -length * 0.38;
      this.puffs.add({
        x: c.x + lx * cos + lz * sin, y: c.y + 0.25, z: c.z - lx * sin + lz * cos,
        vx: c.vx * 0.25 + this.random(-1, 1), vy: this.random(0.6, 1.8), vz: c.vz * 0.25 + this.random(-1, 1),
        size: this.random(0.6, 1.1), life: this.random(0.3, 0.55), color,
      });
    }
  }

  private exhaust(c: CarState, tuning: Tuning): void {
    const { width, length } = tuning.cars[c.model].size;
    const sin = Math.sin(c.yaw);
    const cos = Math.cos(c.yaw);
    for (const side of [-1, 1]) {
      const lx = side * width * 0.2;
      const lz = -length / 2 - 0.2;
      this.puffs.add({
        x: c.x + lx * cos + lz * sin, y: c.y + 0.75, z: c.z - lx * sin + lz * cos,
        vx: c.vx * 0.55, vy: 0.3, vz: c.vz * 0.55,
        size: this.random(0.45, 0.7), life: this.random(0.16, 0.26), color: this.cars[c.id].color,
      });
    }
  }

  private burst(at: { x: number; y: number; z: number }, count: number, color: string, speed: number, height: number): void {
    for (let i = 0; i < count; i++) {
      const a = this.random(0, 2 * Math.PI);
      const v = this.random(0.4, 1) * speed;
      this.puffs.add({
        x: at.x + Math.sin(a) * 0.4, y: at.y + height, z: at.z + Math.cos(a) * 0.4,
        vx: Math.sin(a) * v, vy: this.random(0.5, 3), vz: Math.cos(a) * v,
        size: this.random(0.35, 0.8), life: this.random(0.25, 0.5), color,
      });
    }
  }

  /** A soft round blob, 1 x 1 m, scaled to each car. */
  private buildShadow(): Mesh {
    const size = 128;
    const texture = new DynamicTexture('shadowTexture', size, this.scene, true);
    texture.hasAlpha = true;
    const g = texture.getContext() as CanvasRenderingContext2D;
    g.clearRect(0, 0, size, size);
    const shade = g.createRadialGradient(size / 2, size / 2, size * 0.12, size / 2, size / 2, size / 2);
    shade.addColorStop(0, 'rgba(0,0,0,0.62)');
    shade.addColorStop(0.7, 'rgba(0,0,0,0.42)');
    shade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = shade;
    g.fillRect(0, 0, size, size);
    texture.update();
    this.materials.shadow.opacityTexture = texture;
    const mesh = CreateGround('shadow', { width: 1, height: 1 }, this.scene);
    mesh.material = this.materials.shadow;
    mesh.alphaIndex = 0; // under every other see-through thing
    mesh.isVisible = false; // only the instances show
    return mesh;
  }
}
