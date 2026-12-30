import { clamp } from '../../game/math';
import { ahead } from '../carView';
import { drawGusts, fling, type ConeLook } from '../coneKit';
import { pop } from '../ease';
import { facing } from '../ground';
import { COLD_FIRE, ICE, rgb } from '../palette';
import type { Pen } from '../pen';
import { FROST } from '../puddles';
import { bang, drawOrb, drawThrown, ending, nth, rings, type ShotLook } from '../shotKit';
import {
  PLAIN, TURN, WARNING, around, boom, comes, drawExhausts, drawRim, leaves, middleOf, noseOf, over, powerOf, rises, shieldIn, sprint, struck, tailOf,
  turned, type Exhaust, type SkillLook, type Wake,
} from '../skillKit';
import { dice, type PoolLook } from '../trapKit';
import type { KitLook } from './kit';

// Xe Tủ Lạnh: frozen fish and chicken, snow and ice.

const SIZE = 1.25;
/** Pháo Thực Phẩm Đông Lạnh: now a fish, now a chicken, both as hard as stone. */
const frozen: ShotLook = {
  kick: [1.4, 2.4],
  stain: ICE[1],
  draw(shapes, at, color) {
    if (nth(at.id) % 2) drawThrown(shapes, 'fish', at, SIZE, 'ahead');
    else drawThrown(shapes, 'chicken', at, SIZE, 'tumble');
    rings(shapes, at, SIZE, color);
  },
  trail(fx, { x, y, z }, tick) {
    if (tick % 2 === 0) fx.add('smoke', { x, y, z, vx: fx.random(-0.6, 0.6), vy: -0.6, vz: fx.random(-0.6, 0.6), size: fx.random(0.35, 0.6), life: 0.3, color: fx.pick(ICE) });
    if (tick % 5 === 0) fx.add('flake', { x, y, z, vx: fx.random(-1, 1), vy: 0.4, vz: fx.random(-1, 1), size: fx.random(0.3, 0.5), life: 0.6, color: '#ffffff' });
  },
  muzzle: bang(ICE[1], 1.9, [
    { kind: 'smoke', colors: ICE, count: 6, speed: 10, up: 2, size: 0.9, life: 0.4 },
    { kind: 'glint', colors: ['#ffffff', ICE[2]], count: 3, speed: 8, up: 2, size: 0.55, life: 0.24 },
  ]),
  ...ending({
    light: '#ffffff', size: 2.1, blot: ICE[1],
    bits: [
      { kind: 'chip', colors: ['#ffffff'], count: 9, speed: 8, up: 5, size: 0.32, life: 0.8 },
      { kind: 'smoke', colors: ICE, count: 5, speed: 5, up: 1, size: 1, life: 0.45 },
      { kind: 'glint', colors: ['#ffffff', ICE[2]], count: 3, speed: 7, up: 2, size: 0.75, life: 0.32 },
    ],
  }),
};

/** The doors in front of the gun: metres from its middle to a hinge, how wide and high each is, and how far it opens, radians. */
const DOOR = { hinge: 0.72, wide: 0.82, high: 1.5, thick: 0.16, open: 1.85 };
function drawDoors({ shapes }: Pen, { x, y, z, way }: { x: number; y: number; z: number; way: { x: number; z: number } }, open: number, size: number): void {
  const yaw = Math.atan2(way.x, way.z);
  const swing = DOOR.open * open;
  for (const side of [-1, 1]) {
    // From its hinge to its other edge, to the right and ahead
    const [r, on] = [-side * Math.cos(swing), Math.sin(swing)];
    const panel = (far: number, out: number) => ahead({ x, y, z, yaw }, [size * (side * DOOR.hinge + r * far - out * side * on), 0, size * (on * far + 0.1 + out * side * r)]);
    const turn = yaw - Math.atan2(on, r);
    const at = panel(DOOR.wide / 2, 0);
    shapes.scrap.add(at.x, at.y, at.z, DOOR.wide * size, DOOR.high * size, DOOR.thick * size, rgb('#e6f3ff'), 1, turn);
    const grip = panel(DOOR.wide * 0.82, -DOOR.thick * 0.8);
    shapes.scrap.add(grip.x, grip.y, grip.z, 0.09 * size, 0.6 * size, 0.09 * size, rgb('#8fa3c4'), 1, turn);
  }
}

/** Bão Tuyết: both doors open, and a snowstorm comes out. */
const blizzard: ConeLook = {
  begins(fx, at, s) {
    s.view.kick(1.4, 3);
    fx.flash(at, 2.8, '#ffffff', 0.09);
    fx.hoop(at, 2.4, ICE[2], 0.32, at.way);
    fx.spray('smoke', at, at.way, 9, ICE, { speed: 14, up: 1.5, size: 1.3, life: 0.5 });
    fx.spray('chip', at, at.way, 6, ['#ffffff'], { speed: 14, up: 4, size: 0.32, life: 0.8 });
  },
  runs(fx, at, s, turn) {
    s.view.kick(0.25, 0.15);
    fling(fx, at, 'flake', ['#ffffff', ICE[1]], 0.75, 0.6, { from: 0.12 });
    if (turn % 2 === 0) fling(fx, at, 'flake', ['#ffffff', ICE[2]], 0.55, 0.5, { from: 0.25 });
    if (turn % 4 === 0) fling(fx, at, 'chip', ['#ffffff'], 0.34, 0.6, { from: 0.1 });
    if (turn % 3 === 0) fling(fx, at, 'smoke', ICE, 1.5, 0.55, { from: 0.4, far: 0.8 });
    // Crystals grow out of the ground where it has passed.
    if (turn % 14 === 0) {
      const far = at.long * fx.random(0.45, 0.95);
      const spot = { x: at.x + at.way.x * far, y: at.y + at.way.y * far, z: at.z + at.way.z * far };
      fx.spikes({ ...spot, y: fx.floor(spot) }, 0.6 * at.wide, 4, 1, 0.8);
    }
  },
  draw(pen, at, { now }) {
    drawGusts(pen, at, now, { shape: 'gale', colors: [ICE[1], ICE[2], '#ffffff'], count: 5, time: 0.55, spin: 0.35 });
    drawGusts(pen, at, now + 0.2, { shape: 'gale', colors: ['#ffffff', ICE[1]], count: 3, time: 0.42, wide: 0.55, spin: -0.5 });
    const open = at.gone > 0 ? Math.max(0, 1 - at.gone / 0.3) : pop(at.since / 0.18);
    if (open > 0.02) drawDoors(pen, at, open, Math.min(1, 0.4 + open));
  },
};

/** Cold energy, with crystals turning around it. */
const orb: ShotLook = {
  kick: [0, 0],
  draw(shapes, at) {
    drawOrb(shapes, at, 0.85, ICE[2], COLD_FIRE);
    for (let i = 0; i < 3; i++) {
      const a = at.now * 9 + (i / 3) * TURN;
      const { yaw, pitch } = facing({ x: Math.sin(a), y: 0.7 * Math.sin(a * 1.4 + i), z: Math.cos(a) });
      shapes.spike.add(at.x, at.y, at.z, 0.5, 0.8, 0.5, PLAIN, 0, yaw, pitch);
    }
  },
  trail(fx, { x, y, z }, tick) {
    if (tick % 2 === 0) fx.add('smoke', { x, y, z, vy: -0.8, size: fx.random(0.4, 0.7), life: 0.34, color: fx.pick(ICE) });
    if (tick % 3 === 0) fx.add('flake', { x, y, z, vx: fx.random(-2, 2), vy: 0.5, vz: fx.random(-2, 2), size: fx.random(0.3, 0.5), life: 0.6, color: '#ffffff' });
  },
  muzzle: bang(ICE[2], 1.8, [{ kind: 'smoke', colors: ICE, count: 6, speed: 8, up: 1, size: 0.9, life: 0.4 }]),
  ...ending({
    light: ICE[2], size: 1.8, blot: ICE[1],
    bits: [{ kind: 'chip', colors: ['#ffffff'], count: 6, speed: 7, up: 5, size: 0.28, life: 0.7 }, { kind: 'smoke', colors: ICE, count: 5, speed: 5, up: 1, size: 0.9, life: 0.4 }],
  }),
};

/** Bẫy Mặt Băng: a sheet of ice with crystals around its rim, and snow in the air over it. */
const floor: PoolLook = {
  puddle: FROST,
  opens(fx, at, reach) {
    fx.flash(over(at, 0.6), 2.8, '#ffffff', 0.08);
    fx.hoop(over(at, 0.1), 1.15 * reach, '#ffffff', 0.28);
    fx.hoop(over(at, 0.13), reach, ICE[2], 0.5);
    fx.spikes(at, 0.95 * reach, 14, 1.35, 0.7);
    fx.burst('smoke', at, 14, ICE, { speed: 2.8 * reach, up: 1, size: 1.4, life: 0.7, height: 0.3 });
    fx.burst('flake', over(at, 0.6), 10, ['#ffffff', ICE[2]], { speed: 1.6 * reach, up: 4, size: 0.7, life: 1.2 });
  },
  tops(shapes, { id, reach, left, since, strong }, spot) {
    const groups = strong ? 9 : 6;
    for (let i = 0; i < groups; i++) {
      const turn = (i + 0.5 * dice(id + i)) / groups;
      const at = spot(turn, reach * (0.8 + 0.12 * dice(id + i + 3)));
      const a = turn * TURN;
      const s = (0.75 + 0.5 * dice(id + i + 6)) * pop((since - 0.1 - 0.02 * i) / 0.25) * Math.min(1, 1.5 * left);
      if (s <= 0) continue;
      for (const [lean, size] of [[0.35, 1], [-0.5, 0.6]]) {
        const { yaw, pitch } = facing({ x: 0.5 * Math.sin(a + lean), y: 0.9, z: 0.5 * Math.cos(a + lean) });
        shapes.spike.add(at.x + 0.22 * Math.cos(a) * lean, at.y, at.z - 0.22 * Math.sin(a) * lean, 0.8 * s * size, s * size, 0.8 * s * size, PLAIN, 0, yaw, pitch, i);
      }
    }
  },
  simmers(fx, spot, reach, tick, strong) {
    if (tick % (strong ? 5 : 8) === 0) {
      fx.add('flake', { ...over(spot(fx.random(0, 1), Math.sqrt(fx.random(0, 1)) * reach), fx.random(1.2, 2.2)), vx: fx.random(-0.6, 0.6), vy: -0.4, vz: fx.random(-0.6, 0.6), size: fx.random(0.35, 0.6), life: 1.3, color: fx.pick(['#ffffff', ICE[2]]) });
    }
    if (tick % 15 === 0) fx.add('smoke', { ...over(spot(fx.random(0, 1), fx.random(0.2, 0.9) * reach), 0.15), vx: fx.random(-1, 1), vy: 0.15, vz: fx.random(-1, 1), size: fx.random(0.8, 1.3), life: 0.8, color: ICE[1] });
    if (tick % 21 === 0) fx.add('glint', { ...over(spot(fx.random(0, 1), fx.random(0.1, 0.8) * reach), 0.12), size: 0.8, life: 0.3, color: '#ffffff' });
  },
};

/** The plates of ice, for a car 1 m wide and long: [to its right, metres up, ahead, width, height in metres, length]. What is 0 wide or long is a plate `THICK` metres thick. */
const PLATES: [x: number, up: number, z: number, width: number, height: number, length: number][] = [
  [0, 0.62, 0.55, 0.62, 0.62, 0], [-0.57, 0.95, 0.24, 0, 0.95, 0.36], [0.57, 0.95, 0.24, 0, 0.95, 0.36],
  [-0.57, 0.85, -0.2, 0, 0.8, 0.34], [0.57, 0.85, -0.2, 0, 0.8, 0.34],
];
const THICK = 0.26;
/** The crystals on its corners. [side, ahead, metres up, size] */
const HORNS: [side: number, z: number, up: number, size: number][] = [
  [-1, 0.46, 0.85, 1.05], [1, 0.46, 0.85, 1.05], [-1, 0.02, 1.25, 0.85], [1, 0.02, 1.25, 0.85], [-1, -0.42, 1.05, 1.1], [1, -0.42, 1.05, 1.1],
];

const SPLINTER = struck('#ffffff', [
  { kind: 'chip', colors: ['#ffffff'], count: 6, speed: 8, up: 5, size: 0.32, life: 0.7 },
  { kind: 'glint', colors: ['#ffffff', ICE[2]], count: 3, speed: 8, up: 2, size: 0.7, life: 0.3 },
], 1.6);

/** Khiên Tủ Lạnh: plates of ice on all sides with crystals between them. What it has taken shows in how many are left. */
const armor: SkillLook = {
  begins(fx, s) {
    rises(fx, s, 1.9 * s.spec.radius, ICE[2], [
      { kind: 'chip', colors: ['#ffffff'], count: 6, speed: 6, up: 5, size: 0.26, life: 0.7 },
      { kind: 'smoke', colors: ICE, count: 9, speed: 6, up: 1.5, size: 1.1, life: 0.5 },
      { kind: 'glint', colors: ['#ffffff', ICE[2]], count: 7, speed: 9, up: 3, size: 0.9, life: 0.35 },
    ]);
  },
  // It flies to pieces.
  ends(fx, s) {
    fx.flash(middleOf(s), 2.4, '#ffffff', 0.06);
    fx.burst('chip', over(s.pose, 0.9), 18, ['#ffffff'], { speed: 9, up: 6, size: 0.5, life: 1 });
    fx.burst('smoke', s.pose, 8, ICE, { speed: 7, up: 1, size: 1.1, life: 0.5, height: 0.3 });
  },
  runs(fx, s, turn) {
    if (turn % 9) return;
    fx.add('smoke', { ...around(s.pose, fx.random(0, 1), s.spec.radius, fx.random(0.3, 1.2)), vx: s.c.vx * 0.7, vy: -0.7, vz: s.c.vz * 0.7, size: fx.random(0.5, 0.8), life: 0.45, color: fx.pick(ICE) });
  },
  draw(pen, s, { since, left, lit, amount }) {
    const { c, pose, spec: { size, radius }, now } = s;
    const { shapes } = pen;
    // It rattles before it breaks, and whenever something hits it.
    const shake = (left < WARNING ? 0.05 : 0) + (lit ? 0.07 * lit.glow : 0);
    const rattle = (i: number) => shake * Math.sin(now * 70 + i * 2.1);
    const share = clamp(amount / (shieldIn(s).absorb ?? 1), 0, 1);
    PLATES.slice(0, Math.max(1, Math.ceil(PLATES.length * share))).forEach(([x, up, z, width, height, length], i) => {
      const k = pop((since - 0.03 * i) / 0.16);
      if (k <= 0) return;
      const at = ahead(pose, [x * size.width + rattle(i), up, z * size.length + rattle(i + 3)]);
      shapes.cube.add(at.x, at.y, at.z, (width * size.width || THICK) * k, height * k, (length * size.length || THICK) * k, PLAIN, 0, pose.yaw);
    });
    HORNS.slice(0, Math.max(2, Math.ceil(HORNS.length * share))).forEach(([side, z, up, long], i) => {
      const k = long * pop((since - 0.05 - 0.03 * i) / 0.16);
      if (k <= 0) return;
      const at = ahead(pose, [side * 0.5 * size.width + rattle(i), up, z * size.length]);
      const { yaw, pitch } = facing(turned({ x: side * 0.75, y: 0.75, z: z * 0.9 }, pose.yaw));
      shapes.spike.add(at.x, at.y, at.z, 0.7 * k, k, 0.7 * k, PLAIN, 0, yaw, pitch);
    });
    drawRim(pen, s, radius + 0.55, rgb(ICE[2]), c.grounded ? 0.4 : 0.2, left);
  },
  hit: SPLINTER,
};

/** The corners of the big block, to its right and ahead: 1 is its edge. */
const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1.04], [0, 1.04]];
/** With an item the car is in a great block of ice. A shot that hits it freezes and drops. */
const block: SkillLook = {
  begins(fx, s) {
    const r = shieldIn(s).radius ?? 3.5;
    rises(fx, s, r, ICE[2], [
      { kind: 'smoke', colors: ICE, count: 14, speed: 11, up: 1.5, size: 1.4, life: 0.6 },
      { kind: 'flake', colors: ['#ffffff'], count: 8, speed: 8, up: 5, size: 0.7, life: 1 },
    ]);
    fx.spikes(s.pose, r, 12, 1.5, 0.6);
  },
  ends: () => undefined, // it bursts: see `blasts`
  runs(fx, { c, pose }, turn) {
    if (turn % 5) return;
    fx.add(turn % 10 ? 'flake' : 'smoke', { ...around(pose, fx.random(0, 1), 2.4, fx.random(0.3, 2.4)), vx: c.vx * 0.8, vy: -0.5, vz: c.vz * 0.8, size: fx.random(0.5, 0.8), life: 0.7, color: fx.pick(ICE) });
  },
  draw(pen, s, course) {
    const { pose, spec: { size }, now } = s;
    const { shapes } = pen;
    const r = shieldIn(s).radius ?? 3.5;
    const grown = pop(course.since / 0.22);
    const hit = course.lit?.glow ?? 0;
    const shake = (course.left < WARNING ? 0.07 : 0) + 0.06 * hit;
    const [wide, high, long] = [1.42 * r * grown, (size.height + 0.35) * grown, 1.55 * r * grown];
    const at = ahead(pose, [shake * Math.sin(now * 73), 0.5 * high + 0.02, shake * Math.cos(now * 61)]);
    shapes.ice.add(at.x, at.y, at.z, wide, high, long, rgb(ICE[2]), 0.3 + 0.25 * hit, pose.yaw);
    CORNERS.forEach(([side, on], i) => {
      const p = ahead(pose, [0.46 * wide * side, 0, 0.46 * long * on]);
      const k = (1.15 + 0.35 * (i % 3)) * grown;
      const { yaw, pitch } = facing(turned({ x: 0.45 * side, y: 0.9, z: 0.45 * on }, pose.yaw));
      shapes.spike.add(p.x, p.y, p.z, 0.8 * k, k, 0.8 * k, PLAIN, 0, yaw, pitch, i);
    });
    drawRim(pen, s, r * grown, rgb(ICE[2]), 0.6, course.left);
  },
  hit(fx, s, at, way) {
    SPLINTER(fx, s, at, way);
    // What it was is a lump of ice now, and falls to the ground.
    fx.add('chip', { ...at, vx: way.x * 1.5, vy: 1, vz: way.z * 1.5, size: 0.85, life: 1.1, color: '#ffffff' });
    fx.burst('smoke', at, 4, ICE, { speed: 2, up: 0.5, size: 0.9, life: 0.5 });
  },
};

const COLD: Exhaust = { shape: 'flame', thick: 0.9, long: 2.3, out: 0.17, color: rgb(COLD_FIRE) };
const CHILL: Wake[] = [
  { kind: 'smoke', colors: ICE, every: 2, speed: 6, size: 1, life: 0.42 },
  { kind: 'flake', colors: ['#ffffff'], every: 6, speed: 6, up: 2, size: 0.5, life: 0.7 },
];
const cold = sprint(COLD, COLD_FIRE, [
  { kind: 'smoke', colors: ICE, count: 9, speed: 9, up: 1.5, size: 1.2, life: 0.55 },
  { kind: 'chip', colors: ['#ffffff'], count: 6, speed: 9, up: 5, size: 0.28, life: 0.7 },
], CHILL);

/** The crystals at the nose of the sliding block. [side as a share of the width, metres up, metres long, how far it leans out] */
const PLOW: [side: number, up: number, long: number, out: number][] = [
  [0, 0.8, 1.5, 0], [-0.22, 0.58, 1.25, -0.28], [0.22, 0.58, 1.25, 0.28], [-0.42, 0.72, 1.05, -0.62], [0.42, 0.72, 1.05, 0.62], [-0.13, 1.12, 0.85, -0.2], [0.13, 1.12, 0.85, 0.2],
];
/** Tăng Tốc Băng Giá with an item: the car is a block of ice that slides. What it leaves on the ground is drawn in traps.ts. */
const slide: SkillLook = {
  begins(fx, s) {
    cold.begins(fx, s);
    fx.spikes({ ...tailOf(s), y: s.pose.y }, 1.7, 7, 1.2, 0.6);
    fx.burst('chip', middleOf(s), 8, ['#ffffff'], { speed: 7, up: 5, size: 0.3, life: 0.8 });
  },
  ends(fx, s) {
    fx.burst('chip', middleOf(s), 16, ['#ffffff'], { speed: 8, up: 5, size: 0.45, life: 0.9 });
    fx.burst('smoke', noseOf(s), 5, ICE, { speed: 5, up: 1, size: 1, life: 0.4 });
  },
  runs(fx, s, turn) {
    leaves(fx, s, turn, CHILL);
    if (turn % 2) return;
    const { c, spec: { size } } = s;
    const side = turn % 4 ? 1 : -1; // what the plow throws up
    fx.add('chip', {
      ...ahead(c, [side * 0.5 * size.width, 0.4, size.length * 0.5]), vx: c.vx * 0.5 + side * Math.cos(c.yaw) * fx.random(3, 6), vy: fx.random(2, 4), vz: c.vz * 0.5 - side * Math.sin(c.yaw) * fx.random(3, 6),
      size: fx.random(0.16, 0.3), life: 0.5, color: '#ffffff',
    });
  },
  draw(pen, s, course) {
    const { pose, spec: { size }, now } = s;
    const { shapes } = pen;
    drawExhausts(pen, s, COLD, 1.3 * powerOf(course));
    const grown = comes(course, 0.16, 0.1);
    if (grown <= 0) return;
    // The block leaves the roof free, or nobody would see which car it is.
    shapes.ice.add(pose.x, pose.y + 0.36 * size.height * grown, pose.z, 1.16 * size.width * grown, 0.7 * size.height * grown, 1.14 * size.length * grown, rgb(ICE[2]), 0.42, pose.yaw);
    PLOW.forEach(([side, high, long, out], i) => {
      const at = ahead(pose, [side * size.width, high, size.length * (0.53 - 0.1 * Math.abs(side))]);
      const { yaw, pitch } = facing(turned({ x: out, y: 0.16, z: 1 }, pose.yaw));
      const k = long * grown;
      shapes.spike.add(at.x, at.y, at.z, 0.85 * k, k * (1 + 0.04 * Math.sin(now * 60 + i * 2)), 0.85 * k, PLAIN, 0, yaw, pitch, i);
    });
  },
};

export const refrigerator: KitLook = {
  shot: frozen,
  cone: blizzard,
  seed: orb,
  pool: floor,
  defense: [armor, block],
  move: [cold, slide],
  // Whoever touches the big block has ice shoot up around their wheels.
  holds(fx, at) {
    fx.flash(over(at, 0.8), 2.8, '#ffffff', 0.08);
    fx.hoop(over(at, 0.1), 2.8, ICE[2], 0.4);
    fx.spikes(at, 1.9, 8, 1.3, 0.9);
    fx.burst('chip', over(at, 0.5), 8, ['#ffffff'], { speed: 5, up: 5, size: 0.4, life: 0.8 });
    fx.burst('smoke', at, 6, ICE, { speed: 4, up: 1, size: 1, life: 0.5, height: 0.3 });
  },
  blasts: {
    // The big block flies to pieces, and the cold in it rolls over the ground.
    defense(fx, at, reach) {
      boom(fx, at, reach, '#ffffff', ICE[2], [
        { kind: 'chip', colors: ['#ffffff'], count: 26, speed: 2.4 * reach, up: 8, size: 0.7, life: 1.2 },
        { kind: 'smoke', colors: ICE, count: 18, speed: 3 * reach, up: 1, size: 1.6, life: 0.8 },
        { kind: 'flake', colors: ['#ffffff', ICE[2]], count: 10, speed: 2 * reach, up: 5, size: 0.8, life: 1.2 },
      ]);
      fx.spikes({ ...at, y: fx.floor(at) }, 0.7 * reach, 14, 1.4, 0.7);
    },
  },
};
