import cameraJson from '../data/camera.json';
import carsJson from '../data/cars.json';
import gearJson from '../data/gear.json';
import handlingJson from '../data/handling.json';
import itemsJson from '../data/items.json';
import matchJson from '../data/match.json';
import skillsJson from '../data/skills.json';
import { BattleSounds } from './audio/battleSounds';
import { MatchSounds } from './audio/matchSounds';
import { MenuAudio } from './audio/menuAudio';
import { SoundPlayer, type Ear } from './audio/soundPlayer';
import { Controls } from './controls';
import { muzzleHeight } from './game/aim';
import { standing } from './game/crystals';
import { BOTTOM, arenaData, buildArena, castRay, crystalRules, wades } from './game/arena';
import { groundSpeed, type CarInput } from './game/car';
import type { Harm } from './game/damage';
import type { SimEvent } from './game/events';
import { orderItem } from './game/items';
import { DT } from './game/math';
import { KINDS, SLOTS, buildTuning, type Knob } from './game/tuning';
import { placeCar } from './game/unstick';
import { standAt } from './game/world';
import { clock, debug, install, manual, params, seedFrom } from './hook';
import { LocalMatch, type Match } from './match';
import { ARENAS, CODE_LENGTH, SEATS, isArena, lineUp, tidyCode } from './net/lobby';
import type { OnlineMatch, Refusal, Way } from './onlineMatch';
import { aimPoint, buildCameraTuning, createRig, snapRig, updateRig, type AimPoint, type RigTarget } from './render/cameraRig';
import { interpolate, type Pose } from './render/carView';
import { GameView } from './render/gameView';
import { PLAYER_COLORS } from './render/palette';
import { Showroom } from './showroom';
import { Spectator } from './spectator';
import { DEFAULTS, MOST_BOTS, isBotMode, loadSettings, prefersReducedMotion, saveSettings, type Settings } from './settings';
import { el } from './ui/dom';
import { Hud } from './ui/hud';
import { Impact } from './ui/impact';
import { Lobby, linkTo } from './ui/lobby';
import { Menu } from './ui/menu';
import { NetSign } from './ui/netSign';
import { rehearse } from './ui/rehearse';
import './ui/style.css';
import { TuningPanel, type KnobGroup } from './ui/tuningPanel';

/** After a hiccup, catch up by at most this many ticks and forget the rest. A server does not wait. */
const MAX_TICKS_PER_FRAME = 5;
const MAX_TICKS_LIVE = 15;
/** Closing speed, in m/s, that earns an impact frame. */
const IMPACT_SPEED = 20;
/** Ticks of stepping on it without moving before the HUD mentions the R key. */
const STUCK_TICKS = 60;
/** While the game is being made: these keys bring an item at once, one for each place in KINDS, then a trap for each in HAZARDS, one for each in POWERS, and one for each in GEAR. */
const ITEM_KEYS = ['KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyP', 'KeyN', 'KeyM', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyL', 'Semicolon', 'Comma', 'Period', 'Slash'];
/** How strong the impact frame is when one of these catches the player, of 1. */
const SHOCKS: Partial<Record<Harm, number>> = { bomb: 0.6, thunder: 0.6, rocket: 0.4, orbit: 0.9 };
/** Where matches with others take place: on the server this page came from. `npm run dev` serves the page only, the server is a program of its own then. */
const SERVER: string = import.meta.env.VITE_SERVER ?? (import.meta.env.DEV ? `${location.protocol}//${location.hostname}:2567` : location.origin);
const REFUSED: Record<Exclude<Refusal['why'], 'elsewhere'>, string> = {
  outdated: 'Server chạy bản game khác với trang này. Tải lại trang rồi thử lại.',
  'no room': 'Không có phòng nào mang mã này. Hỏi lại người mời xem mã còn đúng không.',
  full: 'Phòng này đã đủ người.',
  'no server': 'Không kết nối được với server.',
};

// --- settings: saved ones, unless a test or the address bar says otherwise ---
const settings: Settings = manual ? { ...DEFAULTS } : loadSettings();
/** Where the match is. The links of the menu say so in the address bar. The test track is only found there. */
const arenaId = Object.keys(arenaData).find((id) => id === params.get('arena')) ?? settings.arena;

// --- numbers: a private copy of data/*.json that the tuning panel may change ---
const data = structuredClone({
  handling: handlingJson, cars: carsJson, skills: skillsJson, items: itemsJson, match: matchJson, gear: gearJson, camera: cameraJson, arena: arenaData[arenaId],
});
/** One number of every car, named after the car. */
const perCar = (key: 'topSpeed' | 'hp') => Object.fromEntries(data.cars.cars.map((c) => [c.id, Object.assign(c[key], { label: c.name })]));
type Knobs = Record<string, Knob>;
/** The numbers of one skill of a car, of its giant thing or of one trap from the sky, and of what goes off or stands there in the end, if something does. */
const ofSkill = (whose: string, { name, knobs, blast, last, whirl }: { name: string; knobs: Knobs; blast?: Knobs; last?: Knobs; whirl?: Knobs }, path: string): KnobGroup[] => [
  { label: `${whose}: ${name}`, path, knobs },
  ...(blast ? [{ label: `${whose}: ${name}, vụ nổ`, path: `${path}.blast`, knobs: blast }] : []),
  ...(last ? [{ label: `${whose}: ${name}, vụ nổ lúc hết giờ`, path: `${path}.last`, knobs: last }] : []),
  ...(whirl ? [{ label: `${whose}: ${name}, vòng xoáy`, path: `${path}.whirl`, knobs: whirl }] : []),
];
const crystalData = data.arena.crystals;
const knobGroups: KnobGroup[] = [
  { label: data.match.quick.label, path: 'match.quick', knobs: data.match.quick.knobs, open: true },
  { label: 'Máu từng xe', path: 'cars.hp', knobs: perCar('hp'), open: true },
  ...Object.entries(data.skills.kits).flatMap(([id, kit]) => {
    const car = data.cars.cars.find((c) => c.id === id)!.name;
    return [
      ...SLOTS.flatMap((slot) => ofSkill(car, kit[slot], `skills.${id}.${slot}`)),
      ...KINDS.flatMap((kind) => (kind === 'giant' ? [] : ofSkill(car, kit.strong[kind], `skills.${id}.strong.${kind}`))),
    ];
  }),
  { label: data.skills.rules.label, path: 'skills.rules', knobs: data.skills.rules.knobs },
  { label: data.match.rules.label, path: 'match.rules', knobs: data.match.rules.knobs },
  ...data.match.dome.stages.map(({ knobs }, i): KnobGroup => ({ label: `${data.match.dome.label}, lần ${i + 1}`, path: `match.dome.${i}`, knobs: knobs as Knobs })),
  { label: data.items.drops.label, path: 'items.drops', knobs: data.items.drops.knobs },
  { label: data.items.boost.label, path: 'items.boost', knobs: data.items.boost.knobs },
  { label: `Vật phẩm ${data.items.kinds.giant.name}`, path: 'items.kinds.giant', knobs: data.items.kinds.giant.knobs },
  ...Object.entries(data.items.things).flatMap(([id, thing]) => ofSkill(data.items.kinds.giant.name, thing, `items.things.${id}`)),
  { label: data.items.powers.label, path: 'items.powers', knobs: data.items.powers.knobs },
  ...Object.entries(data.items.powers.kinds).map(([id, { name, knobs }]): KnobGroup => ({ label: `Vật phẩm ${name}`, path: `items.powers.kinds.${id}`, knobs })),
  { label: data.items.hazards.label, path: 'items.hazards', knobs: data.items.hazards.knobs },
  ...Object.entries(data.items.hazards.kinds).flatMap(([id, trap]) => ofSkill(data.items.hazards.label, trap, `items.hazards.kinds.${id}`)),
  { label: data.gear.supplies.label, path: 'gear.supplies', knobs: data.gear.supplies.knobs },
  { label: data.gear.gold.label, path: 'gear.gold', knobs: data.gear.gold.knobs },
  ...Object.entries(data.gear.kinds).flatMap(([id, item]) => ofSkill('Đồ nhặt', item, `gear.kinds.${id}`)),
  ...Object.entries(data.handling).map(([id, g]) => ({ label: g.label, path: `handling.${id}`, knobs: g.knobs })),
  ...Object.entries(data.cars.classes).map(([id, c]) => ({ label: `Xe hạng ${c.label.toLowerCase()}`, path: `cars.classes.${id}`, knobs: c.knobs })),
  { label: 'Tốc độ tối đa từng xe (m/s)', path: 'cars.topSpeed', knobs: perCar('topSpeed') },
  { label: data.camera.camera.label, path: 'camera', knobs: data.camera.camera.knobs },
  { label: `Sân đấu: ${data.arena.name}`, path: `arenas.${arenaId}`, knobs: { gravity: data.arena.gravity } },
  ...(crystalData ? [{ label: 'Tinh thể', path: `arenas.${arenaId}.crystals`, knobs: { back: crystalData.back, ram: crystalData.ram, keep: crystalData.keep } }] : []),
];
const tuningPanel = debug && !manual ? new TuningPanel(knobGroups, applyTuning) : null;
let tuning = buildTuning(data.handling, data.cars, data.skills, data.items, data.match, data.gear);
let cam = buildCameraTuning(data.camera);
const arena = buildArena(arenaId, data.arena);

function applyTuning(): void {
  tuning = buildTuning(data.handling, data.cars, data.skills, data.items, data.match, data.gear);
  cam = buildCameraTuning(data.camera);
  arena.gravity = data.arena.gravity.value;
  if (crystalData) Object.assign(arena.crystals, crystalRules(crystalData));
  if (match instanceof LocalMatch) match.retune(tuning);
  showroom.choose(modelOf(settings.car), tuning, true);
  menu.retune(tuning);
}

settings.car = params.get('car') ?? settings.car;
if (params.has('bots')) settings.bots = Math.min(MOST_BOTS, Math.max(0, Math.round(Number(params.get('bots'))) || 0));
const mode = params.get('mode');
if (isBotMode(mode)) settings.botMode = mode;
if (params.has('items')) settings.items = params.get('items') !== '0';
settings.rounds = params.has('rounds') ? params.get('rounds') !== '0' : settings.rounds && !manual;
if (params.has('glow')) settings.glow = params.get('glow') !== '0';
if (!tuning.cars.some((c) => c.id === settings.car)) settings.car = DEFAULTS.car;
let reducedMotion = prefersReducedMotion(settings);

const modelOf = (id: string): number => tuning.cars.findIndex((c) => c.id === id);

/** The player's car first, then bots in the other cars. When they fight, the cars that have skills take turns. */
function newMatch(): Match {
  const mine = modelOf(settings.car);
  const others = Array.from({ length: settings.bots }, (_, i) => (mine + 1 + i) % tuning.cars.length);
  const models = [mine, ...(settings.botMode === 'fight' ? lineUp(1, settings.bots, tuning) : others)];
  return new LocalMatch(arena, tuning, seedFrom(1), models, settings.botMode, settings.items, settings.rounds);
}

// --- state ---
let match = newMatch();
/** The car in the middle of the lobby, and is that what the canvas shows? */
const showroom = new Showroom(arena, tuning, modelOf(settings.car));
let inShowroom = false;
/** The same match, while it takes place on a server. */
let online: OnlineMatch | null = null;
/** Whose car is in the picture. */
let spectator = new Spectator(match.me);
/** Were the buttons down that go on to the next one, or back? */
let [forth, backwards] = [false, false];
let rig = createRig(followed(1), cam);
let teleports = 0;
let stuck = 0;
/** Seconds that have passed and are still to be played, in the match and in the lobby. */
let owed = 0;
let staged = 0;
let aim = { yaw: rig.yaw, pitch: 0 };
let aimedAt: AimPoint = { x: 0, y: 0, z: 0, car: -1 };

/** Where a car is drawn, this far into the current tick. */
function poseOf(i: number, alpha: number): Pose {
  const pose = interpolate(match.before[i], match.world.cars[i], alpha);
  const off = match.offsets[i];
  return off ? { x: pose.x + off.x, y: pose.y + off.y, z: pose.z + off.z, yaw: pose.yaw + off.yaw } : pose;
}

function followed(alpha: number): RigTarget {
  const { eye } = spectator;
  const car = match.world.cars[eye];
  const { vx, vz } = car.alive ? car : { vx: 0, vz: 0 }; // a wreck keeps its last speed, but it is not going anywhere
  return { ...poseOf(eye, alpha), vx, vz, topSpeed: match.tuning.cars[car.model].topSpeed };
}

// --- page ---
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui')!;
const hud = new Hud(debug);
const netSign = new NetSign();
const impact = new Impact();
const sounds = new SoundPlayer();
sounds.setVolume(settings.volume);
// Not waited for: the game can start without its sounds, and a file that never arrives must not keep it from starting.
void sounds.load();
/** The click of buttons and the music of the menu, which play while the sound of the match stands still. */
const menuAudio = new MenuAudio();
menuAudio.setVolume(settings.volume);
void menuAudio.load();
let battleSounds = new BattleSounds();
let matchSounds = new MatchSounds();
const lobby = isArena(arenaId) ? new Lobby(arenaId, settings.name, {
  rename: (name) => change({ name }),
  create: () => void goOnline({ to: 'new', bots: Math.min(settings.bots, SEATS - 1) }),
  enter: (code) => void goOnline({ to: 'code', code }),
  leave: () => goOffline(''),
}) : null;
const place = (id: string) => ({ id, name: arenaData[id].name, text: arenaData[id].text });
const menu = new Menu(
  place(arenaId), ARENAS.map(place), tuning, settings,
  { play, restart, travel, change, turn: (by) => showroom.turn(by), demo: (slot, kind) => showroom.use(slot, kind) }, tuningPanel?.element ?? null, lobby?.element ?? null,
);
const controls = new Controls(canvas, {
  change: (active) => {
    menu.show(!active);
    showLobby(!active);
    hush(); // at once: the player may be back before the next picture is drawn
    if (active) wake();
  },
  key: (code) => {
    const digit = /^Digit(\d)$/.exec(code)?.[1];
    if (digit) change({ car: tuning.cars[(Number(digit) + 9) % 10].id });
    const kind = ITEM_KEYS.indexOf(code);
    if (kind >= 0 && !match.live) orderItem(match.world, kind, match.world.cars[match.me], arena, tuning);
  },
});
ui.append(impact.element, hud.element, netSign.element, menu.element);

/**
 * While the menu is open the canvas shows the lobby: the chosen car by itself. Nothing of the match is drawn then, and the HUD is
 * put away. Checks that step by hand always look at the match.
 */
function showLobby(on: boolean): void {
  const show = on && !manual;
  hud.element.hidden = show;
  menuAudio.setMusic(show);
  if (show === inShowroom || !view) return;
  inShowroom = show;
  owed = 0;
  setStage();
}

/** Whatever is on the canvas now starts over with the cars it has. */
function setStage(): void {
  const { world, tuning } = inShowroom ? { world: showroom.world, tuning: match.tuning } : match;
  view.setCars(world, tuning);
}

/** The room a friend has asked this player into, until they have tried to go there. */
let invited = lobby ? tidyCode(params.get('room') ?? '') : '';
if (invited.length !== CODE_LENGTH) invited = '';
if (invited) {
  lobby!.invite(invited);
  menu.offer(`Vào phòng ${invited}`);
}

/** The big button of the menu. */
function play(): void {
  if (invited) void goOnline({ to: 'code', code: invited });
  else if (lobby && settings.online && !match.live) void goOnline({ to: 'any' });
  else void controls.capture();
}

/** Browsers let a page make sound only once the player has clicked or pressed something. Checks step in silence. */
function wake(): void {
  if (!manual) sounds.unlock();
}
/** Sound waits while the match stands still, and in a tab nobody looks at: no picture is drawn there, so a hum would never change. */
function hush(): void {
  sounds.setPaused(!running() || document.hidden);
  menuAudio.setHidden(document.hidden);
}
document.addEventListener('visibilitychange', hush);
// A game started with a gamepad has not had that click yet: the first key or button after it does it.
for (const type of ['pointerdown', 'keydown'] as const) {
  window.addEventListener(type, () => {
    if (running()) wake();
    if (!manual) menuAudio.unlock(); // the music of the menu starts with the first click or key on the page
  });
}
/** What makes a click when it is pressed. A label is left out: it passes its click on to its own box, which clicks once. */
const PRESSABLE = 'button, select, summary, a[href], [role="button"], [role="tab"], input[type="checkbox"], input[type="radio"]';
ui.addEventListener('click', (e) => {
  if (manual || !(e.target instanceof Element) || !e.target.closest(PRESSABLE)) return;
  menuAudio.unlock();
  menuAudio.tap();
}, true);

let view!: GameView;
try {
  view = new GameView(canvas, arena, manual);
} catch (e) {
  ui.replaceChildren(el('div', { className: 'menu' }, el('section', { className: 'frame' },
    el('h1', {}, 'Junk Battle'),
    el('p', {}, 'Trình duyệt này không bật được WebGL 2. Hãy bật tăng tốc phần cứng trong cài đặt, hoặc thử Chrome hay Edge bản mới.'))));
  throw e;
}
await view.load();
view.setGlow(settings.glow);
view.setCalm(reducedMotion);
showCars();
window.addEventListener('resize', () => view.resize());

/** Who drives each car, as this player reads it. */
function names(): string[] {
  return match.world.cars.map((_, i) => (i === match.me ? 'Bạn' : match.names[i] ?? ''));
}

/** Tell everything that draws about a new set of cars. */
function showCars(): void {
  const { world, me } = match;
  setStage();
  hud.reset(names(), world.cars.map((_, i) => PLAYER_COLORS[i % PLAYER_COLORS.length]), me);
}

function change(next: Partial<Settings>): void {
  const { bots, botMode, items, rounds } = settings;
  Object.assign(settings, next);
  reducedMotion = prefersReducedMotion(settings);
  sounds.setVolume(settings.volume);
  menuAudio.setVolume(settings.volume);
  view.setGlow(settings.glow);
  view.setCalm(reducedMotion);
  if (next.car) {
    match.choose(modelOf(next.car));
    menu.markCar(next.car);
    showroom.choose(modelOf(next.car), tuning, reducedMotion);
  }
  if (!match.live && (settings.bots !== bots || settings.botMode !== botMode || settings.items !== items || settings.rounds !== rounds)) restart();
  if (!manual) saveSettings(settings);
}

function restart(): void {
  enter(newMatch());
}

/** Everything on this page is made for one arena: for another one it loads again. */
function travel(arena: string): void {
  change({ arena });
  location.assign(linkTo(arena));
}

/** From here on, this match is played. */
function enter(next: Match): void {
  match = next;
  spectator = new Spectator(match.me);
  rig = createRig(followed(1), cam);
  teleports = match.world.cars[match.me].teleports;
  stuck = owed = 0;
  battleSounds = new BattleSounds();
  matchSounds = new MatchSounds();
  showCars();
}

// --- matches on a server ---

async function goOnline(way: Way): Promise<void> {
  if (!lobby) return;
  menu.offer('');
  invited = '';
  wake(); // the browser remembers this click
  lobby.busy(true);
  lobby.say('Đang vào phòng');
  try {
    const { OnlineMatch } = await import('./onlineMatch');
    // By the numbers in data/, not by those of the tuning panel: they have to be the same for everybody.
    online = await OnlineMatch.join(SERVER, way, { name: settings.name, car: settings.car }, buildArena(arenaId), buildTuning());
  } catch (e) {
    const no = await import('./onlineMatch').then(({ refusal }) => refusal(e), (): Refusal => ({ why: 'no server' }));
    if (no.why === 'elsewhere') {
      lobby.say(`Phòng này ở sân ${arenaData[no.arena].name}. Đang mở sân đó`);
      return location.assign(linkTo(no.arena, way.to === 'code' ? way.code : undefined));
    }
    return lobby.say(REFUSED[no.why] + (no.why === 'no server' && import.meta.env.DEV ? ' Bật nó bằng lệnh npm run server.' : ''), true);
  } finally {
    lobby.busy(false);
  }
  lobby.say('');
  online.onNames = () => {
    hud.rename(names());
    showRoom();
  };
  enter(online);
  showRoom();
  hush();
  if (way.to !== 'new') void controls.capture(); // who opens a room for friends needs its code first
}

/** Back to the bots on this computer. `why` is for the player to read. */
function goOffline(why: string): void {
  if (!online) return;
  online.leave();
  online = null;
  enter(newMatch());
  showRoom();
  lobby?.say(why, true);
  controls.stop();
  hush();
}

/** The address bar leads into the room as well, so loading the page again leads back to it. */
function showRoom(): void {
  history.replaceState(null, '', linkTo(arenaId, online?.code));
  menu.setLive(match.live);
  showSeats();
}

/** Who sits where in the room, for as long as somebody can see it. */
function showSeats(): void {
  lobby?.show(online && {
    code: online.code,
    seats: online.names.map((name, i) => {
      const car = match.tuning.cars[match.world.cars[i].model];
      return { name, car: car.name, color: PLAYER_COLORS[i % PLAYER_COLORS.length], own: i === match.me };
    }),
  });
}

window.addEventListener('pagehide', () => match.leave());

// --- one tick, one frame ---

/** Without other players everything waits while the menu is open, so nobody gets shot while reading it. Checks step by hand anyway. */
function running(): boolean {
  return manual || controls.active || match.live;
}

function tick(): void {
  const drive = controls.drive();
  const events = match.tick({ ...drive, aimYaw: aim.yaw, aimPitch: aim.pitch });
  const { world, tuning, me } = match;
  spectate(events, drive);
  const { eye } = spectator;
  if (groundSpeed(world.cars[me]) > tuning.handling.unstickMaxSpeed) stuck = 0;
  else if (drive.throttle !== 0) stuck++;
  if (drive.attack || drive.trap) rig.idle = 0; // aiming with a still hand: the view must not turn away
  if (!inShowroom) view.tick(world, events, tuning, eye);
  sounds.play([...battleSounds.tick(world, events, tuning, eye), ...matchSounds.tick(world, arena, tuning, me, eye)], ear());
  hud.show(events, world.cars, tuning, spot);
  events.forEach(showImpact);
  if (events.some((e) => e.type === 'respawn' && e.car === me)) rig = createRig(followed(1), cam);
}

/** Whoever is out until the next round looks at the others, and goes from one to the next with the button that would fire. */
function spectate(events: SimEvent[], { attack, trap }: CarInput): void {
  const { eye } = spectator;
  spectator.tick(match.world, events, Number(attack && !forth) - Number(trap && !backwards));
  [forth, backwards] = [attack, trap];
  if (spectator.eye === eye) return;
  teleports = match.world.cars[spectator.eye].teleports;
  rig = createRig(followed(1), cam);
}

/** Impact frames are for the big moments of this player only. */
function showImpact(e: SimEvent): void {
  if (reducedMotion) return;
  const { me } = match;
  if (e.type === 'knockout' && (e.by === me || e.car === me)) impact.hit(clock.now(), 1);
  if (e.type === 'hurt' && e.car === me && SHOCKS[e.how]) impact.hit(clock.now(), SHOCKS[e.how]!);
  if (e.type !== 'bump' || (e.a !== me && e.b !== me) || e.speed < IMPACT_SPEED) return;
  impact.hit(clock.now(), Math.min(1, (e.speed - IMPACT_SPEED) / IMPACT_SPEED));
}

const spot = (x: number, y: number, z: number) => view.toScreen(x, y, z);

/** The player hears from their car, turned the way the camera looks. */
function ear(): Ear {
  const { x, y, z } = match.world.cars[spectator.eye];
  return { x, y, z, yaw: rig.yaw };
}

/** Is nothing solid between the camera and this point? */
function sees(x: number, y: number, z: number): boolean {
  const dx = x - rig.x;
  const dy = y - rig.y;
  const dz = z - rig.z;
  const d = Math.hypot(dx, dy, dz);
  return castRay(standing(arena, match.world.crystals), rig.x, rig.y, rig.z, dx / d, dy / d, dz / d, d) === Infinity;
}

/** Move the camera, then see what is under the crosshair. */
function follow(alpha: number, dt: number, look: { yaw: number; pitch: number }): void {
  const target = followed(alpha);
  const { world, tuning } = match;
  const { eye } = spectator;
  const car = world.cars[eye];
  if (car.teleports !== teleports) {
    teleports = car.teleports;
    snapRig(rig, target, cam);
  }
  const now = standing(arena, world.crystals);
  updateRig(rig, target, look, now, cam, dt, reducedMotion);
  aimedAt = aimPoint(rig, eye, world.cars, now, tuning);
  const muzzle = target.y + muzzleHeight(tuning.cars[car.model]);
  aim = {
    yaw: Math.atan2(aimedAt.x - target.x, aimedAt.z - target.z),
    pitch: Math.atan2(aimedAt.y - muzzle, Math.hypot(aimedAt.x - target.x, aimedAt.z - target.z)),
  };
}

/** One frame of the lobby. */
function drawLobby(dt: number): void {
  const { tuning } = match;
  for (staged += Math.min(dt, 0.1); staged >= DT; staged -= DT) view.tick(showroom.world, showroom.tick(), tuning, 0);
  const alpha = staged / DT;
  const { before, world, car } = showroom;
  view.draw({
    before, world, poses: [interpolate(before[0], car, alpha)], lag: (1 - alpha) * DT, dt, me: 0, rig: showroom.rig,
    aim: { yaw: car.aimYaw, pitch: car.aimPitch }, roll: 0, tuning,
  });
}

function draw(alpha: number, dt: number): void {
  const { before, world, tuning, me } = match;
  const { eye } = spectator;
  const { aimYaw, aimPitch } = world.cars[eye];
  const poses = world.cars.map((_, i) => poseOf(i, alpha));
  view.draw({ before, world, poses, lag: (1 - alpha) * DT, dt: running() ? dt : 0, me: eye, rig, aim: eye === me ? aim : { yaw: aimYaw, pitch: aimPitch }, roll: impact.roll(dt), tuning });
  hud.update({ world, arena, eye, table: controls.isHeld('Tab'), poses, tuning, dt, stuck: stuck >= STUCK_TICKS, inLava: wades(arena, world.cars[me]), viewYaw: rig.yaw, aimedAt, sees, spot });
  netSign.show(online);
  sounds.hum([...battleSounds.hums(world, tuning, eye), ...matchSounds.hums(world, arena, tuning, eye)], ear());
}

const NO_LOOK = { yaw: 0, pitch: 0 };
let last = clock.now();
const frames = { count: 0, busy: 0, since: last };
/** When the list of who is in the room was last looked at. */
let seated = 0;

function frame(): void {
  const now = clock.now();
  const dt = Math.min(0.25, now - last);
  last = now;

  if (online?.state === 'over') goOffline('Mất kết nối với server. Phòng còn mở thì bạn vào lại được bằng mã.');
  controls.watchPad();
  const look = controls.look(dt, cam.mouseSensitivity * settings.sensitivity, settings.invertY);
  if (running()) owed += dt * match.pace(owed / DT);
  else rig.idle = 0;
  match.settle(dt);
  for (let i = 0; i < (match.live ? MAX_TICKS_LIVE : MAX_TICKS_PER_FRAME) && owed >= DT; i++) {
    tick();
    owed -= DT;
  }
  if (owed >= DT) owed %= DT;
  follow(owed / DT, dt, look);
  if (inShowroom) drawLobby(dt);
  else draw(owed / DT, dt);

  if (inShowroom && online && now - seated > 0.5) {
    seated = now;
    showSeats();
  }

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

/** What has gone wrong in a frame, each thing once. */
const troubles = new Set<string>();

/** An error in a frame would be the end of all frames. One picture that is not quite right is better than a match that stands still for good. */
function carryOn(): void {
  try {
    frame();
  } catch (e) {
    const trouble = String(e);
    if (!troubles.has(trouble)) console.error(e);
    troubles.add(trouble);
  }
}

await view.warmUp();
if (manual) {
  controls.start();
  follow(1, 0, NO_LOOK);
  draw(1, 0);
} else {
  const pictures = await view.portraits(tuning, 320, 240);
  menu.setPictures(pictures);
  hud.setPictures(pictures);
  await rehearse(hud, arena, tuning, modelOf(settings.car));
  showCars();
  if (!controls.active) { // a quick player may have clicked already
    menu.show(true);
    showLobby(true);
  }
  view.engine.runRenderLoop(carryOn);
}

/** Simulated seconds since the picture was last drawn by hand. */
let undrawn = 0;

// Last, so a check that waits for window.game.step finds everything ready.
install({
  get scene() { return controls.active ? 'play' : 'menu'; },
  get state() { return JSON.parse(JSON.stringify(match.world)); },
  get me() { return match.me; },
  get eye() { return spectator.eye; },
  get room() { return online && { code: online.code, state: online.state, ping: online.ping, names: online.names }; },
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
  place: (id, x, z, yaw = 0) => {
    const car = match.world.cars[id];
    const y = standAt(arena, x, z, tuning);
    placeCar(car, { x, y: y <= BOTTOM ? 0 : y, z, yaw });
    Object.assign(car, { aimYaw: yaw, aimPitch: 0 });
    match.before[id] = { ...car };
    if (id === match.me) rig = createRig(followed(1), cam);
    follow(1, 0, NO_LOOK);
  },
  setCar: (id) => change({ car: id }),
  setReducedMotion: (on) => change({ reducedMotion: on }),
  get sounds() { return { ready: sounds.ready, missing: [...sounds.missing], heard: [...sounds.heard], state: sounds.state, volume: sounds.loudness }; },
  get menuSounds() { return { clicks: menuAudio.clicks, music: menuAudio.musicOn, state: menuAudio.state, ...menuAudio.musicAt }; },
});
