import cameraJson from '../data/camera.json';
import carsJson from '../data/cars.json';
import handlingJson from '../data/handling.json';
import { Controls } from './controls';
import { arenaData, buildArena } from './game/arena';
import { groundSpeed, setModel, type CarState } from './game/car';
import type { SimEvent } from './game/events';
import { DT } from './game/math';
import { buildTuning } from './game/tuning';
import { createWorld, stepWorld } from './game/world';
import { clock, debug, install, manual, params, seedFrom } from './hook';
import { aimPoint, buildCameraTuning, createRig, snapRig, updateRig, type RigTarget } from './render/cameraRig';
import { interpolate } from './render/carView';
import { GameView } from './render/gameView';
import { PLAYER_COLORS } from './render/palette';
import { DEFAULTS, loadSettings, prefersReducedMotion, saveSettings, type Settings } from './settings';
import { el } from './ui/dom';
import { Hud } from './ui/hud';
import { Impact } from './ui/impact';
import { Menu } from './ui/menu';
import './ui/style.css';
import { TuningPanel, type KnobGroup } from './ui/tuningPanel';

/** After a hiccup, catch up by at most this many ticks and forget the rest. */
const MAX_TICKS_PER_FRAME = 5;
/** Closing speed, in m/s, that earns an impact frame. */
const IMPACT_SPEED = 20;
/** Ticks of stepping on it without moving before the HUD mentions the R key. */
const STUCK_TICKS = 60;
/** The player's car. */
const ME = 0;

// --- numbers: a private copy of data/*.json that the tuning panel may change ---
const data = structuredClone({ handling: handlingJson, cars: carsJson, camera: cameraJson, arena: arenaData.testTrack });
const knobGroups: KnobGroup[] = [
  ...Object.entries(data.handling).map(([id, g]) => ({ label: g.label, path: `handling.${id}`, knobs: g.knobs })),
  ...Object.entries(data.cars.classes).map(([id, c]) => ({ label: `Xe hạng ${c.label.toLowerCase()}`, path: `cars.classes.${id}`, knobs: c.knobs })),
  {
    label: 'Tốc độ tối đa từng xe (m/s)', path: 'cars.topSpeed',
    knobs: Object.fromEntries(data.cars.cars.map((c) => [c.id, Object.assign(c.topSpeed, { label: c.name })])),
  },
  { label: data.camera.camera.label, path: 'camera', knobs: data.camera.camera.knobs },
  { label: 'Sân thử', path: 'arenas.testTrack', knobs: { gravity: data.arena.gravity } },
];
const tuningPanel = debug && !manual ? new TuningPanel(knobGroups, applyTuning) : null;
let tuning = buildTuning(data.handling, data.cars);
let cam = buildCameraTuning(data.camera);
const arena = buildArena('testTrack', data.arena);

function applyTuning(): void {
  tuning = buildTuning(data.handling, data.cars);
  cam = buildCameraTuning(data.camera);
  arena.gravity = data.arena.gravity.value;
}

// --- settings: saved ones, unless a test or the address bar says otherwise ---
const settings: Settings = manual ? { ...DEFAULTS } : loadSettings();
settings.car = params.get('car') ?? settings.car;
if (params.has('bots')) settings.bots = Math.min(9, Math.max(0, Math.round(Number(params.get('bots'))) || 0));
if (!tuning.cars.some((c) => c.id === settings.car)) settings.car = DEFAULTS.car;
let reducedMotion = prefersReducedMotion(settings);

const modelOf = (id: string): number => tuning.cars.findIndex((c) => c.id === id);

/** The player's car first, then bots in the other cars. */
function newWorld() {
  const mine = modelOf(settings.car);
  const models = Array.from({ length: settings.bots + 1 }, (_, i) => (mine + i) % tuning.cars.length);
  return createWorld(arena, tuning, seedFrom(1), models);
}

// --- state ---
let world = newWorld();
let before: CarState[] = world.cars.map((c) => ({ ...c }));
let rig = createRig(followed(1), cam);
let teleports = 0;
let stuck = 0;
let aim = { yaw: rig.yaw, pitch: 0 };
let aimedAt = { x: 0, y: 0, z: 0 };

function followed(alpha: number): RigTarget {
  const car = world.cars[ME];
  return { ...interpolate(before[ME], car, alpha), vx: car.vx, vz: car.vz, topSpeed: tuning.cars[car.model].topSpeed };
}

// --- page ---
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui')!;
const hud = new Hud(debug);
const impact = new Impact();
const menu = new Menu(tuning.cars, settings, { play: () => void controls.capture(), restart, change }, tuningPanel?.element ?? null);
const controls = new Controls(canvas, {
  change: (active) => menu.show(!active),
  key: (code) => {
    const digit = /^Digit(\d)$/.exec(code)?.[1];
    if (digit) change({ car: tuning.cars[(Number(digit) + 9) % 10].id });
  },
});
ui.append(impact.element, hud.element, menu.element);

let view: GameView;
try {
  view = new GameView(canvas, arena, manual);
} catch (e) {
  ui.replaceChildren(el('div', { className: 'menu' }, el('section', { className: 'panel intro' },
    el('h1', {}, 'Junk Battle'),
    el('p', {}, 'Trình duyệt này không bật được WebGL 2. Hãy bật tăng tốc phần cứng trong cài đặt, hoặc thử Chrome hay Edge bản mới.'))));
  throw e;
}
view.setCars(world.cars.length);
window.addEventListener('resize', () => view.resize());

function change(next: Partial<Settings>): void {
  const bots = settings.bots;
  Object.assign(settings, next);
  reducedMotion = prefersReducedMotion(settings);
  if (next.car) {
    setModel(world.cars[ME], modelOf(next.car), tuning);
    menu.markCar(next.car);
  }
  if (settings.bots !== bots) restart();
  if (!manual) saveSettings(settings);
}

function restart(): void {
  world = newWorld();
  before = world.cars.map((c) => ({ ...c }));
  rig = createRig(followed(1), cam);
  teleports = stuck = 0;
  view.setCars(world.cars.length);
}

// --- one tick, one frame ---
function tick(): void {
  before = world.cars.map((c) => ({ ...c }));
  const drive = controls.drive();
  const events = stepWorld(world, [{ ...drive, aimYaw: aim.yaw, aimPitch: aim.pitch }], arena, tuning);
  if (groundSpeed(world.cars[ME]) > tuning.handling.unstickMaxSpeed) stuck = 0;
  else if (drive.throttle !== 0) stuck++;
  view.tick(world.cars, world.tick, events, tuning);
  events.forEach(showImpact);
}

function showImpact(e: SimEvent): void {
  if (e.type !== 'bump' || (e.a !== ME && e.b !== ME) || e.speed < IMPACT_SPEED || reducedMotion) return;
  impact.hit(clock.now(), Math.min(1, (e.speed - IMPACT_SPEED) / IMPACT_SPEED));
}

/** Move the camera, then see what is under the crosshair. */
function follow(alpha: number, dt: number, look: { yaw: number; pitch: number }): void {
  const target = followed(alpha);
  const car = world.cars[ME];
  if (car.teleports !== teleports) {
    teleports = car.teleports;
    snapRig(rig, target, cam);
  }
  updateRig(rig, target, look, arena, cam, dt, reducedMotion);
  aimedAt = aimPoint(rig, ME, world.cars, arena, tuning);
  const muzzle = target.y + tuning.cars[car.model].size.height - 0.25;
  aim = {
    yaw: Math.atan2(aimedAt.x - target.x, aimedAt.z - target.z),
    pitch: Math.atan2(aimedAt.y - muzzle, Math.hypot(aimedAt.x - target.x, aimedAt.z - target.z)),
  };
}

function draw(alpha: number, dt: number): void {
  view.draw({ before, now: world.cars, alpha, dt, me: ME, rig, aim, roll: impact.roll(dt), tuning });
  hud.update(world.cars[ME], tuning, dt, PLAYER_COLORS[ME], stuck >= STUCK_TICKS);
}

const NO_LOOK = { yaw: 0, pitch: 0 };
let last = clock.now();
let owed = 0;
const frames = { count: 0, busy: 0, since: last };

function frame(): void {
  const now = clock.now();
  const dt = Math.min(0.25, now - last);
  last = now;

  controls.watchPad();
  const look = controls.look(dt, cam.mouseSensitivity * settings.sensitivity, settings.invertY);
  owed += dt;
  for (let i = 0; i < MAX_TICKS_PER_FRAME && owed >= DT; i++) {
    tick();
    owed -= DT;
  }
  if (owed >= DT) owed %= DT;
  follow(owed / DT, dt, look);
  draw(owed / DT, dt);

  if (!debug) return;
  frames.count++;
  frames.busy += clock.now() - now;
  if (now - frames.since < 0.5) return;
  const { drawCalls, triangles } = view.stats;
  hud.setFrames(
    `${Math.round(frames.count / (now - frames.since))} khung/giây, mỗi khung CPU ${((frames.busy / frames.count) * 1000).toFixed(1)} ms, ` +
    `${drawCalls} draw call, ${Math.round(triangles / 1000)}k tam giác`,
  );
  Object.assign(frames, { count: 0, busy: 0, since: now });
}

await view.warmUp();
if (manual) {
  controls.start();
  follow(1, 0, NO_LOOK);
  draw(1, 0);
} else {
  menu.show(true);
  view.engine.runRenderLoop(frame);
}

/** Simulated seconds since the picture was last drawn by hand. */
let undrawn = 0;

// Last, so a check that waits for window.game.step finds everything ready.
install({
  get scene() { return controls.active ? 'play' : 'menu'; },
  get state() { return JSON.parse(JSON.stringify(world)); },
  get view() {
    const { x, y, z, yaw, pitch, fov } = rig;
    return {
      camera: { x, y, z }, yaw, pitch, fovVertical: fov, aim: aimedAt,
      aspect: view.engine.getAspectRatio(view.camera),
      viewProjection: Array.from(view.camera.getTransformationMatrix().asArray()),
      ...view.stats,
    };
  },
  press: (code) => controls.press(code),
  hold: (code, on) => controls.hold(code, on),
  look: (yaw, pitch) => follow(1, 0, { yaw, pitch }),
  step: (n = 1, show = true) => {
    for (let i = 0; i < n; i++) {
      tick();
      follow(1, DT, NO_LOOK);
    }
    undrawn += n * DT;
    if (!show) return;
    draw(1, undrawn);
    undrawn = 0;
  },
  setCar: (id) => change({ car: id }),
  setReducedMotion: (on) => change({ reducedMotion: on }),
});
