import {
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  MeshBuilder,
  Scene,
  StandardMaterial,
  UniversalCamera,
  Vector3,
  type Mesh,
} from '@babylonjs/core';
import config from '../data/config.json';
import { clock, debug, install, manual, seedFrom } from './hook';
import { createWorld, stepWorld, type Input, type Tuning } from './game/rules';

const FIXED_DT = 1 / 60;
const MAX_STEPS_PER_FRAME = 5;

const v = <T extends { value: number }>(o: T) => o.value;
const tuning: Tuning = {
  maxSpeed: v(config.car.maxSpeed),
  accel: v(config.car.accel),
  brake: v(config.car.brake),
  drag: v(config.car.drag),
  turnRate: v(config.car.turnRate),
  arenaHalfSize: v(config.arena.halfSize),
};

// --- simulation (pure) ---
const world = createWorld(seedFrom(config.seed), 1);
let sceneName = 'play';

// --- input ---
const held = new Set<string>();
const pressedOnce = new Set<string>();
window.addEventListener('keydown', (e) => held.add(e.code));
window.addEventListener('keyup', (e) => held.delete(e.code));
const down = (c: string) => held.has(c) || pressedOnce.has(c);
function readInput(): Input {
  const throttle = (down('KeyW') || down('ArrowUp') ? 1 : 0) - (down('KeyS') || down('ArrowDown') ? 1 : 0);
  const steer = (down('KeyD') || down('ArrowRight') ? 1 : 0) - (down('KeyA') || down('ArrowLeft') ? 1 : 0);
  return { throttle, steer };
}

// --- rendering (Babylon reads the simulation, never writes it) ---
const canvas = document.getElementById('game') as HTMLCanvasElement;
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
const scene = new Scene(engine);
scene.clearColor = new Color4(0.55, 0.75, 0.95, 1);

const camera = new UniversalCamera('cam', new Vector3(0, 6, -12), scene);
new HemisphericLight('sky', new Vector3(0, 1, 0), scene).intensity = 0.6;
const sun = new DirectionalLight('sun', new Vector3(-0.5, -1, 0.3), scene);
sun.intensity = 0.9;

const ground = MeshBuilder.CreateGround('ground', { width: tuning.arenaHalfSize * 2, height: tuning.arenaHalfSize * 2 }, scene);
const groundMat = new StandardMaterial('groundMat', scene);
groundMat.diffuseColor = new Color3(0.45, 0.4, 0.35);
ground.material = groundMat;

const carMeshes: Mesh[] = world.cars.map((_, i) => {
  const m = MeshBuilder.CreateBox(`car${i}`, { width: 2, height: 1, depth: 3.5 }, scene);
  const mat = new StandardMaterial(`carMat${i}`, scene);
  mat.diffuseColor = Color3.FromHexString(['#ff6a00', '#2fa8ff', '#7ad13a', '#ff3fa4'][i % 4]);
  m.material = mat;
  return m;
});

function syncView(): void {
  world.cars.forEach((c, i) => {
    carMeshes[i].position.set(c.x, 0.5, c.z);
    carMeshes[i].rotation.y = c.heading;
  });
  const p = world.cars[0];
  const behind = new Vector3(p.x - Math.sin(p.heading) * 12, 6, p.z - Math.cos(p.heading) * 12);
  camera.position = Vector3.Lerp(camera.position, behind, 0.15);
  camera.setTarget(new Vector3(p.x, 1, p.z));
}

function simStep(): void {
  stepWorld(world, [readInput()], tuning, FIXED_DT);
  pressedOnce.clear();
}

// --- loop: fixed-step simulation, variable-rate render ---
let last = clock.now();
let acc = 0;
engine.runRenderLoop(() => {
  if (!manual) {
    const now = clock.now();
    acc += Math.min(0.25, now - last);
    last = now;
    let steps = 0;
    while (acc >= FIXED_DT && steps++ < MAX_STEPS_PER_FRAME) {
      simStep();
      acc -= FIXED_DT;
    }
  }
  syncView();
  scene.render();
});
window.addEventListener('resize', () => engine.resize());

if (debug) void import('@babylonjs/inspector').then(() => scene.debugLayer.show());

install({
  get scene() { return sceneName; },
  get state() { return JSON.parse(JSON.stringify(world)); },
  press: (code) => pressedOnce.add(code),
  hold: (code, on) => (on ? held.add(code) : held.delete(code)),
  step: (n = 1, draw = true) => {
    for (let i = 0; i < n; i++) simStep();
    if (draw) { syncView(); scene.render(); }
  },
});
