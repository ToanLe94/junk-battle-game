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
import type { Tuning } from '../game/tuning';
import type { World } from '../game/world';
import { ArenaView } from './arenaView';
import { BattleView } from './battleView';
import { hidesCar, type CameraRig } from './cameraRig';
import { buildCarParts, type CarParts } from './carBody';
import { CarView, type Pose } from './carView';
import { createMaterials, type Materials } from './materials';
import { MeshKit } from './meshKit';
import { PLAYER_COLORS } from './palette';
import { Particles } from './particles';
import { createShapes, type Shapes } from './shapes';

/** Never draw more pixels than a 1440p screen, whatever the display scaling says. */
const MAX_PIXELS = 2560 * 1440;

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
  private readonly arenaView: ArenaView;
  private readonly parts: CarParts;
  private readonly shapes: Shapes;
  private readonly instrumentation: SceneInstrumentation;
  private cars: CarView[] = [];
  private particles = new Particles();
  private battle: BattleView;
  /** Size of the canvas on the page in CSS pixels. Asking the page for it makes the browser lay everything out again. */
  private width = 0;
  private height = 0;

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
    this.arenaView = new ArenaView(arena, this.scene, this.materials);
    this.parts = buildCarParts(this.scene, this.materials, this.buildShadow());
    this.shapes = createShapes(this.scene, this.materials);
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

  /** Start over with this many cars. */
  setCars(count: number): void {
    this.particles = new Particles();
    this.battle = new BattleView(this.arena, this.shapes, this.particles);
    this.cars.forEach((c) => c.dispose());
    this.cars = Array.from({ length: count }, (_, i) =>
      new CarView(i, PLAYER_COLORS[i % PLAYER_COLORS.length], this.parts, this.scene, this.materials));
  }

  /** Call once per tick, with what happened in it. */
  tick(world: World, events: SimEvent[], tuning: Tuning, me: number): void {
    this.particles.tick();
    this.battle.tick(world, events, this.cars, tuning, me);
  }

  draw({ before, world, poses, lag, dt, me, rig, aim, roll, tuning }: Frame): void {
    this.cars.forEach((view, i) => {
      view.update(before[i], world.cars[i], poses[i], dt, this.arena, tuning, i === me ? { aim } : undefined);
    });
    this.battle.draw(world, poses, this.cars, tuning, me, lag);
    this.particles.draw(this.shapes, lag);
    this.shapes.show();
    this.arenaView.fade((s) => hidesCar(s, rig, poses[me]), dt);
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
    // A car wears the last two only after a hit, or while it hides.
    const { paint, white, ghost } = this.materials;
    const probes = [paint, white, ghost].map((material) => {
      const mesh = new MeshKit().box([1, 1, 1], [0, 0, 0], '#ffffff').build('probe', this.scene);
      mesh.material = material;
      mesh.alwaysSelectAsActiveMesh = true;
      return mesh;
    });
    // The shapes need their copies before anything asks whether they are ready: that is when Babylon decides
    // for good whether a mesh has a colour for each copy.
    const drawAll = () => {
      this.shapes.preload();
      this.shapes.show();
      this.scene.render();
    };
    this.canvas.style.visibility = 'hidden';
    drawAll();
    await this.scene.whenReadyAsync();
    drawAll(); // the graphics driver does the rest of its work when the shaders are used
    this.canvas.style.visibility = '';
    probes.forEach((p) => p.setEnabled(false)); // not disposed: Babylon throws a shader away as soon as nothing uses it
  }

  get stats(): { drawCalls: number; triangles: number; particles: number } {
    return {
      drawCalls: this.instrumentation.drawCallsCounter.current,
      triangles: this.scene.getActiveIndices() / 3,
      particles: this.particles.active,
    };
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
