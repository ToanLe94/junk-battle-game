import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Engine } from '@babylonjs/core/Engines/engine';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Scene } from '@babylonjs/core/scene';
import type { Arena } from '../game/arena';
import { standing } from '../game/crystals';
import type { CarState } from '../game/car';
import { domeOf } from '../game/dome';
import type { SimEvent } from '../game/events';
import { DT } from '../game/math';
import type { Tuning } from '../game/tuning';
import { createWorld, type World } from '../game/world';
import type { ArenaLook, CarBox, Worn } from './arenaLook';
import { loadArenaModel } from './arenaModel';
import { ArenaView } from './arenaView';
import { BattleView } from './battleView';
import { hidesCar, type CameraRig } from './cameraRig';
import { buildWheel, type CarParts } from './carBody';
import { loadCarModels, type CarModel } from './carModel';
import { CarShadows } from './carShadows';
import { CarView, type Pose } from './carView';
import { DomeWall } from './domeWall';
import { createMaterials, type Materials } from './materials';
import { MeshKit } from './meshKit';
import { PLAYER_COLORS } from './palette';
import { Particles } from './particles';
import { createShapes, type Shapes } from './shapes';

/** Never draw more pixels than a 1440p screen, whatever the display scaling says. */
const MAX_PIXELS = 2560 * 1440;
/** How a picture of a car is taken: so high above the arena, from so many times its size away, turned a little. The id is nobody's. */
const PORTRAIT = { id: 999, up: 300, away: 1.86, fov: 0.55, turn: 0.6 };

export interface Frame {
  before: CarState[];
  world: World;
  /** The cars as they should be drawn, and how many seconds that is behind the last tick. */
  poses: Pose[];
  lag: number;
  /** Seconds since the last frame, or 0 while the match is paused. */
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
  /** Nothing until `load`. */
  private look: ArenaLook | null = null;
  private readonly parts: CarParts;
  private readonly shapes: Shapes;
  private readonly dome: DomeWall;
  private readonly instrumentation: SceneInstrumentation;
  /** The cars that have a model of their own, by car id. Empty until `load`. */
  private models = new Map<string, CarModel>();
  private cars: CarView[] = [];
  private particles: Particles;
  private battle: BattleView;
  /** Size of the canvas on the page in CSS pixels. Asking the page for it makes the browser lay everything out again. */
  private width = 0;
  private height = 0;
  /** Seconds of play that have been drawn: what moves by itself in a material goes by this. */
  private clock = 0;
  private calm = false;
  /** The arena as it stands right now: whoever draws something has this one, and what breaks is taken out of it. */
  private readonly arena: Arena;

  /** `keepPixels` lets tests read the canvas back; it costs speed, so the game itself leaves it off. */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly whole: Arena, keepPixels: boolean) {
    const arena = this.arena = { ...whole };
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: keepPixels, powerPreference: 'high-performance' });
    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.1, 0.1, 0.22, 1);
    this.scene.skipPointerMovePicking = true;
    this.scene.detachControl();

    this.camera = new FreeCamera('camera', Vector3.Zero(), this.scene);
    this.camera.minZ = 0.3;
    this.camera.maxZ = 600;
    // Otherwise Babylon works out which way is up only when the roll changes, and keeps the pitch of that moment as a tilt.
    this.camera.updateUpVectorFromRotation = true;

    const sky = new HemisphericLight('skyLight', new Vector3(0.1, 1, 0), this.scene);
    sky.intensity = 0.8;
    sky.diffuse = Color3.FromHexString('#e6ecff');
    sky.groundColor = Color3.FromHexString('#8f8ac0');
    const sun = new DirectionalLight('sun', new Vector3(-0.55, -1, 0.45), this.scene);
    sun.intensity = 0.65;
    sun.diffuse = Color3.FromHexString('#ffe9c9');

    this.materials = createMaterials(this.scene);
    this.parts = { wheel: buildWheel(this.scene, this.materials), shadows: new CarShadows(this.scene, arena) };
    this.shapes = createShapes(this.scene, this.materials, arena, this.camera.position);
    this.dome = new DomeWall(arena, this.scene);
    this.particles = new Particles(arena);
    this.battle = new BattleView(arena, this.shapes, this.particles);
    this.instrumentation = new SceneInstrumentation(this.scene);
    this.resize();
  }

  resize(): void {
    const ratio = window.devicePixelRatio || 1;
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    const pixels = this.width * this.height * ratio * ratio;
    const scale = ratio * Math.min(1, Math.sqrt(MAX_PIXELS / Math.max(1, pixels)));
    this.engine.setHardwareScalingLevel(1 / scale);
    this.engine.resize();
  }

  /** Fetch the models of the arena and of the cars. What has none, or does not arrive, is drawn as simple shapes. */
  async load(): Promise<void> {
    const { arena, scene, materials } = this;
    const [models, look] = await Promise.all([loadCarModels(scene, materials), loadArenaModel(arena, scene, materials.paint)]);
    this.models = models;
    this.look = look ?? new ArenaView(arena, scene, materials);
  }

  /** Let the lamps and neon tubes of the arena light up the air around them, or save the graphics card that work. */
  setGlow(on: boolean): void {
    this.look?.setGlow(on);
  }

  /** Hold still what moves and flickers around the arena by itself, and let lightning strike without a flicker. */
  setCalm(on: boolean): void {
    this.calm = on;
    this.look?.setCalm(on);
    this.dome.calm = on;
    this.battle.setCalm(on);
  }

  /** Start over with the cars of this match. It may be in the middle of a fight. */
  setCars({ cars }: World, tuning: Tuning): void {
    this.particles = new Particles(this.arena);
    this.battle = new BattleView(this.arena, this.shapes, this.particles);
    this.battle.setCalm(this.calm);
    this.cars.forEach((c) => c.dispose());
    this.cars = cars.map(({ model }, i) =>
      new CarView(i, model, tuning, PLAYER_COLORS[i % PLAYER_COLORS.length], this.parts, this.scene, this.materials, this.models));
  }

  /** Crystals break and grow back. */
  private standAs({ crystals }: World): void {
    const { solids, grid, gravity } = standing(this.whole, crystals);
    Object.assign(this.arena, { solids, grid, gravity });
  }

  /** Call once per tick, with what happened in it. */
  tick(world: World, events: SimEvent[], tuning: Tuning, me: number): void {
    this.standAs(world);
    this.particles.tick();
    this.battle.tick(world, events, this.cars, tuning, me);
  }

  draw({ before, world, poses, lag, dt, me, rig, aim, roll, tuning }: Frame): void {
    this.standAs(world);
    this.cars.forEach((view, i) => {
      view.update(before[i], world.cars[i], poses[i], dt, this.arena, tuning, rig, i === me ? { aim } : undefined);
    });
    this.parts.shadows.show();
    this.battle.draw(world, poses, this.cars, tuning, me, lag, aim);
    this.particles.draw(this.shapes, lag);
    this.clock += dt;
    this.shapes.show(this.clock);
    const cars = world.cars.flatMap((c, i): CarBox[] => (c.alive ? [{ ...poses[i], ...tuning.cars[c.model].size }] : []));
    const worn = this.whole.crystals.all.map(({ thing, hp }, i): Worn => ({ thing, left: world.crystals[i].hp / hp }));
    this.look?.update(hidesCar(this.arena, rig, poses[me]), cars, dt, rig, worn);
    this.dome.show(domeOf(world, this.arena, tuning, -lag / DT), dt);
    this.camera.position.set(rig.x, rig.y, rig.z);
    this.camera.rotation.set(-rig.pitch, rig.yaw, roll);
    this.camera.fov = rig.fov;
    this.scene.render();
  }

  /** Where a point is on the page right now, in CSS pixels, or null when it is behind the camera. */
  toScreen(x: number, y: number, z: number): { x: number; y: number } | null {
    const m = this.scene.getTransformMatrix().m;
    const w = x * m[3] + y * m[7] + z * m[11] + m[15];
    if (w <= this.camera.minZ) return null;
    return {
      x: (0.5 + (x * m[0] + y * m[4] + z * m[8] + m[12]) / w / 2) * this.width,
      y: (0.5 - (x * m[1] + y * m[5] + z * m[9] + m[13]) / w / 2) * this.height,
    };
  }

  /** Draw one of everything before the game starts, so no shader has to be compiled in the middle of a fight. */
  async warmUp(): Promise<void> {
    // A car wears the second one only for a moment after a hit, and the third one only while it hides, on the screen of its own driver.
    const { paint, white, fadedPaint } = this.materials;
    const probes: AbstractMesh[] = [paint, white, fadedPaint].map((material) => {
      const mesh = new MeshKit().box([1, 1, 1], [0, 0, 0], '#ffffff').build('probe', this.scene);
      mesh.material = material;
      return mesh;
    });
    // Every model has a picture that takes a moment to reach the graphics card, and its wheels are drawn another way
    // than the rest. Its meshes also carry more than the boxes do, which makes them another case for the white look.
    for (const { meshes, ghost } of this.models.values()) {
      const [first] = meshes;
      const hit = first.clone('probe');
      hit.material = white;
      const hidden = first.clone('probe');
      hidden.material = ghost;
      probes.push(first.clone('probe'), first.createInstance('probe'), hit, hidden);
      // A window is made of something else again. Its shader is built with all the others, because the pane that cars copy
      // is a mesh of the scene: this draws with it once, so the graphics card has used it before a match needs it.
      const pane = meshes.find((mesh) => mesh.material === this.materials.glass);
      if (pane) probes.push(pane.clone('probe'));
    }
    // Without a copy Babylon readies the shader for a single wheel. The first copies would be drawn with that until
    // theirs is ready: all wheels in one place, in the middle of the arena.
    probes.push(this.parts.wheel.createInstance('probe'));
    for (const probe of probes) {
      probe.isVisible = true;
      probe.alwaysSelectAsActiveMesh = true;
      probe.position.y = -60;
      probe.scaling.setAll(0.01);
    }
    // The shapes need their copies before anything asks whether they are ready: that is when Babylon decides
    // for good whether a mesh has a colour for each copy.
    const drawAll = () => {
      this.shapes.preload();
      this.shapes.show();
      this.parts.shadows.add({ car: { x: 0, z: 0, yaw: 0 }, ground: { y: -60, gx: 0, gz: 0 }, width: 0.01, length: 0.01, color: [1, 1, 1], light: 1 });
      this.parts.shadows.show();
      this.scene.render();
    };
    this.canvas.style.visibility = 'hidden';
    this.look?.update(new Set(), [{ x: 0, y: -60, z: 0, yaw: 0, width: 0.01, height: 0.01, length: 0.01 }], 0, this.camera.position, []);
    this.look?.rehearse(true);
    this.dome.rehearse(true);
    drawAll();
    await this.scene.whenReadyAsync();
    drawAll(); // the graphics driver does the rest of its work when the shaders are used
    this.look?.rehearse(false);
    this.dome.rehearse(false);
    this.canvas.style.visibility = '';
    probes.forEach((p) => p.setEnabled(false)); // not disposed: Babylon throws a shader away as soon as nothing uses it
  }

  /**
   * A picture of every car by itself, in the order of `tuning.cars`, for the lobby and the HUD. They are taken from the models, so
   * they are always those of the cars that drive around. Call it after `warmUp`.
   */
  async portraits(tuning: Tuning, width: number, height: number): Promise<string[]> {
    const { scene, engine } = this;
    const film = new RenderTargetTexture('portrait', { width, height }, scene, { generateMipMaps: false, samples: 4 });
    film.clearColor = new Color4(0, 0, 0, 0);
    const camera = new FreeCamera('portrait', Vector3.Zero(), scene);
    camera.minZ = 0.5;
    camera.fov = PORTRAIT.fov;
    film.activeCamera = camera;
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const paper = canvas.getContext('2d')!;
    const pictures: string[] = [];
    const [probe] = createWorld(this.arena, tuning, 1, [0], 1, 'still', false).cars;
    try {
      for (const [model, { size }] of tuning.cars.entries()) {
        const pose = { x: 0, y: PORTRAIT.up, z: 0, yaw: Math.PI + PORTRAIT.turn };
        const car = { ...probe, ...pose, model, aimYaw: pose.yaw, aimPitch: 0 };
        const far = PORTRAIT.away * Math.max(size.height, (size.length + size.width) * 0.62);
        camera.position.set(0, PORTRAIT.up + size.height * 0.5 + far * 0.22, -far);
        camera.setTarget(new Vector3(0, PORTRAIT.up + size.height * 0.47, 0));
        const view = new CarView(PORTRAIT.id, model, tuning, '#ffffff', this.parts, scene, this.materials, this.models);
        view.update(car, car, pose, 0, this.arena, tuning, camera.position, { aim: { yaw: pose.yaw, pitch: 0 } });
        film.renderList = view.meshes;
        film.render();
        const pixels = new Uint8ClampedArray((await film.readPixels())!.buffer.slice(0));
        view.dispose();
        paper.putImageData(new ImageData(upright(pixels, width), width), 0, 0);
        pictures.push(canvas.toDataURL());
      }
    } finally {
      this.parts.shadows.show(); // those of the pictures are not for the arena
      film.dispose();
      camera.dispose();
      engine.restoreDefaultFramebuffer();
    }
    return pictures;
  }

  get stats(): { drawCalls: number; triangles: number; particles: number; models: string[] } {
    return {
      models: [...this.models.keys()].sort(),
      drawCalls: this.instrumentation.drawCallsCounter.current,
      triangles: this.scene.getActiveIndices() / 3,
      particles: this.particles.active,
    };
  }
}

/** The graphics card hands out the lowest row first. */
function upright(pixels: Uint8ClampedArray, width: number): Uint8ClampedArray<ArrayBuffer> {
  const row = width * 4;
  const turned = new Uint8ClampedArray(pixels.length);
  for (let from = 0; from < pixels.length; from += row) turned.set(pixels.subarray(from, from + row), pixels.length - row - from);
  return turned;
}
