import { drawGusts, fling, type ConeLook } from '../coneKit';
import { pop } from '../ease';
import { facing, type Point } from '../ground';
import { packStill } from '../liquid';
import { FOAM, GRIME, LATHER, SPELL, WATER, rgb, type Rgb } from '../palette';
import { GRIME as DIRT } from '../puddles';
import type { Shapes } from '../shapes';
import { back, bang, ending, nth, rings, swell, type Mess, type ShotLook } from '../shotKit';
import {
  PLAIN, TURN, around, boom, columnUnder, comes, drawRim, flickers, middleOf, over, rises, sprint, struck, wideOf, type SkillLook,
} from '../skillKit';
import { dice, type PoolLook } from '../trapKit';
import type { KitLook } from './kit';

// Xe Lavabo: water under pressure, and everything that nobody has washed up.

const SPLASH: Mess = {
  light: '#ffffff', size: 1.5, blot: WATER[1],
  bits: [
    { kind: 'drop', colors: WATER, count: 8, speed: 8, up: 4, size: 0.42, life: 0.6, stain: 0.36 },
    { kind: 'smoke', colors: FOAM, count: 3, speed: 4, up: 1.5, size: 0.7, life: 0.3 },
  ],
};

/** Pháo Nước: three lumps of water, one behind the other. */
const water: ShotLook = {
  kick: [0.7, 0.8],
  stain: WATER[1],
  draw(shapes, at, color) {
    const s = swell(at);
    const sway = 0.12 * Math.sin(at.flown * 1.3 + at.id);
    for (const [far, size, long] of [[0, 0.78, 1.5], [1.15, 0.52, 1.2], [2, 0.32, 0.9]]) {
      if (far > at.flown) break;
      const [x, y, z] = back(at, far);
      shapes.drop.add(x, y + sway * far * 0.4, z, size * s, size * s, size * long, rgb(WATER[far ? 1 : 2]), 1, at.yaw, at.pitch);
    }
    rings(shapes, at, 0.85, color);
  },
  trail(fx, { x, y, z }, tick) {
    if (tick % 2 === 0) fx.add('drop', { x, y: y - 0.1, z, vx: fx.random(-1.5, 1.5), vy: fx.random(-0.5, 1.5), vz: fx.random(-1.5, 1.5), size: fx.random(0.16, 0.3), life: 0.4, color: fx.pick(WATER) });
  },
  muzzle: bang(WATER[1], 1.3, [
    { kind: 'drop', colors: WATER, count: 5, speed: 10, up: 3, size: 0.3, life: 0.35 },
    { kind: 'smoke', colors: FOAM, count: 1, speed: 5, size: 0.6, life: 0.25 },
  ]),
  ...ending(SPLASH),
};

/** Pháo Nước Hình Nón: a flood under high pressure out of the nose, white inside. */
const flood: ConeLook = {
  from: ({ view, c }, pose) => view.thrower(c, pose),
  begins(fx, at, s) {
    s.view.kick(1.3, 3);
    fx.flash(at, 2.6, '#ffffff', 0.08);
    fx.hoop(at, 2.2, WATER[1], 0.3, at.way);
    fx.spray('drop', at, at.way, 14, WATER, { speed: 16, up: 4, size: 0.5, life: 0.6 });
  },
  runs(fx, at, s, turn) {
    s.view.kick(0.35, 0.25);
    fling(fx, at, 'drop', WATER, 0.55, 0.5, { from: 0.15 });
    if (turn % 2 === 0) fling(fx, at, 'drop', WATER, 0.45, 0.42, { from: 0.3 });
    if (turn % 3 === 0) fling(fx, at, 'smoke', FOAM, 1.1, 0.5, { from: 0.45, far: 0.8 });
    // Where it ends it breaks into spray on the ground.
    if (turn % 9 === 0) {
      const end = { x: at.x + at.way.x * at.long * fx.random(0.7, 1) + fx.random(-0.5, 0.5) * at.wide, y: at.y + at.way.y * at.long, z: at.z + at.way.z * at.long * fx.random(0.7, 1) + fx.random(-0.5, 0.5) * at.wide };
      fx.splash({ ...end, y: fx.floor(end) }, 1.5, 1.4, WATER[1], 0.5);
    }
  },
  draw(pen, at, { now }) {
    drawGusts(pen, at, now, { shape: 'gush', colors: [WATER[2], WATER[1]], count: 5, time: 0.4 });
    drawGusts(pen, at, now + 0.13, { shape: 'gush', colors: ['#ffffff'], count: 3, time: 0.32, wide: 0.5 });
  },
};

/** One thing out of the sink: which one, `s` metres big. */
function dirty(shapes: Shapes, kind: number, { x, y, z }: Point, s: number, turn: number): void {
  const lean = 0.16 * Math.sin(turn * 5);
  switch (kind % 6) {
    case 0: // plates on top of each other
      for (let k = 0; k < 3; k++) shapes.dish.add(x + 0.05 * s * Math.sin(turn + 2 * k), y + (0.06 + 0.12 * k) * s, z + 0.05 * s * Math.cos(turn + 2 * k), s * (1 - 0.1 * k), 1.15 * s, s * (1 - 0.1 * k), PLAIN, 0, turn + k, 0.3 * lean);
      break;
    case 1:
      shapes.cutlery.add(x, y + 0.08, z, 1.2 * s, 1.2 * s, 1.2 * s, PLAIN, 0, turn, 0.1);
      break;
    case 2: // a bowl
      shapes.dish.add(x, y + 0.2 * s, z, 0.85 * s, 3 * s, 0.85 * s, PLAIN, 0, turn, lean);
      break;
    case 3:
      shapes.pot.add(x, y + 0.27 * s, z, 1.05 * s, 1.05 * s, 1.05 * s, PLAIN, 0, turn, 0.6 * lean);
      break;
    case 4: // one that leans on its edge
      shapes.dish.add(x, y + 0.36 * s, z, s, 1.1 * s, s, PLAIN, 0, turn, 1.05);
      break;
    default:
      shapes.pot.add(x, y + 0.36 * s, z, 0.9 * s, 0.9 * s, 0.9 * s, PLAIN, 0, turn, 1.35); // tipped over
  }
}

const BOUND: Rgb = rgb(SPELL[1]);
/** Metres from side to side of the bundle that flies. */
const LOAD = 0.95;
/** A pot, plates, a bowl and a fork, bound by ribbons of blue light, with water shooting out behind (the picture in the user's document). */
const bundle: ShotLook = {
  kick: [0, 0],
  draw(shapes, at) {
    const s = LOAD * swell(at, 2);
    const turn = at.yaw + 2.4 * at.id + at.now * 5;
    const near = (a: number, r: number, up: number): [number, number, number] => [at.x + r * s * Math.sin(turn + a), at.y + up * s, at.z + r * s * Math.cos(turn + a)];
    shapes.pot.add(at.x, at.y, at.z, 0.7 * s, 0.7 * s, 0.7 * s, PLAIN, 0, turn, 0.35);
    shapes.dish.add(...near(0.6, 0.42, 0.2), 0.7 * s, 0.8 * s, 0.7 * s, PLAIN, 0, turn + 0.6, 0.9);
    shapes.dish.add(...near(3.5, 0.4, 0.05), 0.62 * s, 1.9 * s, 0.62 * s, PLAIN, 0, turn + 3.5, 1.1);
    shapes.cutlery.add(...near(2, 0.3, 0.42), 0.8 * s, 0.8 * s, 0.8 * s, PLAIN, 0, turn + 2, 0.9);
    for (const tilt of [0.5, -0.6]) shapes.hoop.add(at.x, at.y, at.z, 0.72 * s, 1, 0.72 * s, BOUND, 0.95, turn * 1.4, tilt);
    for (let i = 0; i < 2; i++) shapes.suds.add(...near(i * 3 + 1, 0.75, 0.3 - 0.5 * i), 0.3 * s, 0.3 * s, 0.3 * s, PLAIN, 0.25);
    const burn = Math.min(1.3 * s, at.flown) * (0.9 + 0.2 * Math.sin(at.now * 41));
    shapes.flame.add(...back(at, 0.3 * s), 0.62 * s, burn, 0.62 * s, rgb(SPELL[2]), 1, at.yaw, Math.PI / 2 + at.pitch, at.now * 8);
  },
  trail(fx, { x, y, z }, tick) {
    if (tick % 2 === 0) fx.add('suds', { x, y, z, vx: fx.random(-1, 1), vy: 0.6, vz: fx.random(-1, 1), size: fx.random(0.2, 0.4), life: 0.7, color: fx.pick(LATHER) });
    else fx.add('drop', { x, y, z, vx: fx.random(-1, 1), vy: fx.random(-1, 1), vz: fx.random(-1, 1), size: fx.random(0.16, 0.28), life: 0.4, color: fx.pick(WATER) });
  },
  muzzle: bang(SPELL[1], 1.8, [
    { kind: 'smoke', colors: FOAM, count: 5, speed: 8, up: 1, size: 0.8, life: 0.4 },
    { kind: 'suds', colors: LATHER, count: 4, speed: 5, up: 1.5, size: 0.42, life: 0.8 },
  ]),
  ...ending({
    light: SPELL[1], size: 1.8, blot: GRIME[1],
    bits: [
      { kind: 'dish', colors: ['#ffffff'], count: 2, speed: 7, up: 5, size: 0.6, life: 0.9 },
      { kind: 'cutlery', colors: ['#ffffff'], count: 1, speed: 7, up: 6, size: 0.7, life: 0.9 },
      { kind: 'smoke', colors: FOAM, count: 4, speed: 5, up: 1.5, size: 0.8, life: 0.4 },
      { kind: 'drop', colors: GRIME, count: 4, speed: 7, up: 3, size: 0.32, life: 0.5, stain: 0.3 },
    ],
  }),
};

/** How many things lie around the edge of the trap, and how big each is. The middle stays empty. */
const pieces = (strong: boolean): { count: number; size: number } => (strong ? { count: 12, size: 1.2 } : { count: 8, size: 1.05 });

/** Bẫy Chén Đĩa Bẩn: dirty dishes in a ring, bound to each other by lightning, with grime and foam under them. */
const snare: PoolLook = {
  puddle: DIRT,
  // They burst out from under the car.
  opens(fx, at, reach, strong) {
    fx.flash(over(at, 0.6), 3, SPELL[1], 0.1);
    fx.hoop(over(at, 0.1), 1.15 * reach, '#ffffff', 0.3);
    fx.hoop(over(at, 0.13), reach, SPELL[2], 0.5);
    fx.burst('dish', at, strong ? 6 : 4, ['#ffffff'], { speed: 2.2 * reach, up: 7, size: 0.8, life: 0.8, height: 0.5 });
    fx.burst('cutlery', at, 3, ['#ffffff'], { speed: 2.4 * reach, up: 8, size: 0.8, life: 0.8, height: 0.5 });
    fx.burst('pot', at, 2, ['#ffffff'], { speed: 2 * reach, up: 7, size: 0.8, life: 0.8, height: 0.5 });
    fx.burst('smoke', at, 10, FOAM, { speed: 2.6 * reach, up: 1.6, size: 1, life: 0.5, height: 0.2 });
    fx.burst('drop', at, 10, GRIME, { speed: 2.4 * reach, up: 4, size: 0.4, life: 0.6, height: 0.3, stain: 0.34 });
    fx.burst('suds', over(at, 0.4), 8, LATHER, { speed: 3.5, up: 2.6, size: 0.6, life: 1.2 });
  },
  tops(shapes, { id, now, reach, left, since, strong }, spot) {
    const { count, size } = pieces(strong);
    const share = Math.min(1, 2 * left);
    const places = Array.from({ length: count }, (_, i) => spot((i + 0.45 * dice(id + i)) / count, reach * (0.68 + 0.2 * dice(id + i + 40))));
    places.forEach((p, i) => {
      const s = size * (0.85 + 0.25 * dice(id + i + 80)) * pop((since - 0.015 * i) / 0.3) * share;
      if (s <= 0) return;
      dirty(shapes, i + nth(id), p, s, id + i * 2.4);
      const f = spot((i + 0.55) / count, reach * (0.6 + 0.3 * dice(id + i + 7)));
      const puff = (0.5 + 0.35 * dice(id + i + 9)) * share;
      shapes.drop.add(f.x, f.y + 0.08, f.z, puff, 0.6 * puff, puff, rgb(FOAM[i % 3]), 0);
      // Lightning runs from one to the next, now here and now there.
      const step = Math.floor(now * 11);
      if (since < 0.25 || dice(step + i * 17 + id) < 0.35) return;
      const to = places[(i + 1) % count];
      const [dx, dy, dz] = [to.x - p.x, to.y - p.y, to.z - p.z];
      const long = Math.hypot(dx, dy, dz);
      shapes.arc.add(p.x, p.y + 0.42, p.z, 1.3, 1.3, long, rgb(SPELL[2]), 0.95 * share, Math.atan2(dx, dz), Math.asin(dy / (long || 1)), step + i);
    });
    for (let i = 0; i < 4; i++) {
      const clock = now * 0.45 + dice(id + i * 7);
      const [turn, t] = [Math.floor(clock), clock % 1];
      const n = id + i * 13 + turn * 31;
      const at = spot(dice(n), reach * (0.2 + 0.7 * dice(n + 5)));
      const s = (0.28 + 0.34 * dice(n + 9)) * Math.min(1, t / 0.3) * (t > 0.95 ? 1.25 : 1) * share;
      shapes.suds.add(at.x, at.y + 0.2 + 1.5 * t, at.z, s, s, s, PLAIN, t > 0.95 ? 0.6 : 0.15);
    }
  },
  simmers(fx, spot, reach, tick) {
    if (tick % 13 === 0) fx.add('star', { ...over(spot(fx.random(0, 1), fx.random(0.6, 0.9) * reach), 0.5), size: fx.random(0.5, 0.9), life: 0.08, color: SPELL[1] });
  },
};

const SPRAY = struck(WATER[1], [
  { kind: 'drop', colors: WATER, count: 8, speed: 8, up: 4, size: 0.42, life: 0.55, stain: 0.3 },
  { kind: 'smoke', colors: FOAM, count: 2, speed: 5, up: 1, size: 0.7, life: 0.3 },
], 1.5);

/** What goes round in the water of the shield with an item, each at a height and with a spin of its own: pots, plates, pans and cutlery. */
const WARE: ((shapes: Shapes, at: Point, size: number, yaw: number, spin: number) => void)[] = [
  ({ pot }, { x, y, z }, s, yaw, spin) => pot.add(x, y, z, 0.8 * s, 0.8 * s, 0.8 * s, PLAIN, 0, yaw + spin, 0.5),
  ({ dish }, { x, y, z }, s, yaw, spin) => dish.add(x, y, z, 0.85 * s, 0.9 * s, 0.85 * s, PLAIN, 0, yaw, 1.1 + 0.4 * Math.sin(spin)),
  ({ cutlery }, { x, y, z }, s, yaw, spin) => cutlery.add(x, y, z, 0.95 * s, 0.95 * s, 0.95 * s, PLAIN, 0, yaw + spin, 0.9),
  ({ skillet }, { x, y, z }, s, yaw, spin) => skillet.add(x, y, z, 0.7 * s, 0.9 * s, 0.7 * s, PLAIN, 0, yaw + Math.PI / 2, 0.5 * Math.sin(spin), 0.5),
  ({ dish }, { x, y, z }, s, yaw, spin) => dish.add(x, y, z, 0.7 * s, 1.9 * s, 0.7 * s, PLAIN, 0, yaw + spin, 0.6),
  ({ cutlery }, { x, y, z }, s, yaw, spin) => cutlery.add(x, y, z, 0.85 * s, 0.85 * s, 0.85 * s, PLAIN, 0, yaw - spin, 0.4),
  ({ dish }, { x, y, z }, s, yaw, spin) => dish.add(x, y, z, 0.75 * s, 0.8 * s, 0.75 * s, PLAIN, 0, yaw + 1, 0.9 + 0.4 * Math.sin(spin)),
];
/**
 * They ride on the outside of the water in two rows, one this way around and one the other. The lower one stays below the eyes of the
 * driver. The upper one is for everybody else. `low` and `high`: shares of the height of the car.
 */
const ROWS = [
  { count: 8, low: 0.16, high: 0.46, spin: 0.3, others: false },
  { count: 7, low: 0.62, high: 0.88, spin: -0.22, others: true },
];
/** And this flies off when the water is gone. */
const FLUNG = ['dish', 'cutlery', 'pot', 'dish', 'cutlery', 'skillet', 'dish', 'cutlery', 'dish', 'pot', 'cutlery', 'dish'] as const;

/** Khiên Nước: water all around the car, one skin of it or two thick ones, with drops that go round in it, and with an item everything from the sink as well. */
const waterShield = ({ wide: big, skins, drops, high, ware = false }: { wide: number; skins: number; drops: number; high: number; ware?: boolean }): SkillLook => ({
  begins(fx, s) {
    const wide = 0.5 * big * wideOf(s.spec);
    rises(fx, s, wide, WATER[2], [
      { kind: 'drop', colors: WATER, count: 14, speed: 8, up: 6, size: 0.45, life: 0.6, stain: 0.34 },
      { kind: 'smoke', colors: FOAM, count: 5, speed: 6, up: 1.5, size: 0.9, life: 0.4 },
    ]);
    fx.splash(s.pose, 1.1 * wide, high, WATER[1], 0.55);
  },
  ends(fx, s) {
    fx.burst('drop', middleOf(s), 14, WATER, { speed: 7, up: 3, size: 0.42, life: 0.6, stain: 0.34 });
    fx.hoop(over(s.pose, 0.08), 0.8 * wideOf(s.spec), WATER[1], 0.35);
  },
  runs(fx, { c, pose, spec }, turn) {
    if (turn % 5) return;
    const at = around(pose, fx.random(0, 1), 0.5 * big * wideOf(spec), fx.random(0.3, 1.6));
    fx.add('drop', { ...at, vx: c.vx * 0.8, vy: 0.5, vz: c.vz * 0.8, size: fx.random(0.2, 0.36), life: 0.45, color: fx.pick(WATER), stain: turn % 15 === 0 ? 0.3 : 0 });
  },
  draw(pen, s, course) {
    const { pose, spec, now, own } = s;
    const { shapes } = pen;
    const grown = comes(course, 0.2);
    if (grown <= 0) return;
    const hit = course.lit?.glow ?? 0;
    const blue = rgb(WATER[2]);
    const wide = big * wideOf(spec) * grown * (1 + 0.04 * hit);
    for (let k = 0; k < skins; k++) {
      // It wobbles, each skin in its own time.
      const [a, b] = [Math.sin(now * 7 + 2 * k), Math.sin(now * 8.3 + k)];
      const w = wide * (1 - 0.13 * k);
      shapes.shell.add(pose.x, pose.y + 0.44 * spec.size.height, pose.z, w * (1 + 0.022 * a), 1.04 * spec.size.height * grown * (1 + 0.03 * b) * (1 - 0.08 * k), w * (1 - 0.022 * a), blue, flickers(course.left) ? 0.5 : 0.1 + 0.5 * hit, pose.yaw);
    }
    // It is thickest at the bottom.
    pen.ring(shapes.splash, pose, 0.5 * wide, high * grown, rgb(WATER[1]), packStill(0.28), now * 1.7);
    for (let i = 0; i < drops; i++) {
      const t = i / drops + now * 0.35;
      const at = around(pose, t, 0.5 * wide, 0.35 + (0.35 + 0.3 * Math.sin(now * 2.2 + i * 2)) * 0.6 * spec.size.height);
      const s2 = (0.26 + 0.12 * (i % 3)) * grown;
      shapes.drop.add(at.x, at.y, at.z, s2, s2, 1.7 * s2, rgb(WATER[1 + (i % 2)]), 1, pose.yaw + t * TURN + Math.PI / 2);
    }
    for (const [k, { count, low, high: top, spin, others }] of ware ? ROWS.entries() : []) {
      for (let i = 0; i < (others && own ? 0 : count); i++) {
        const n = i + 10 * k;
        const t = i / count + now * spin;
        const up = (low + (top - low) * dice(n + 3) + 0.03 * Math.sin(now * 2.6 + n * 1.9)) * spec.size.height * grown;
        WARE[(n + k) % WARE.length](shapes, around(pose, t, 0.57 * wide, up), (1.15 + 0.35 * dice(n)) * grown, pose.yaw + t * TURN, now * (2 + 3 * dice(n + 9)) + n);
      }
    }
    drawRim(pen, s, 0.52 * wide, blue, 0.35, course.left);
  },
  hit(fx, s, at, way) {
    SPRAY(fx, s, at, way);
    if (skins > 1) fx.splash({ ...at, y: s.pose.y }, 0.9, 1.5, WATER[1], 0.4);
  },
});

/** Động Cơ Phản Lực Nước with an item: a column of water under high pressure carries the car. */
const geyser: SkillLook = {
  begins(fx, s) {
    const { radius } = s.spec;
    s.view.kick(0, -6);
    fx.swirl(s.pose, radius * 2.4, 0.6, true);
    fx.splash(s.pose, radius * 1.8, 2.2, WATER[1], 0.6);
    fx.hoop(over(s.pose, 0.08), radius * 3, '#ffffff', 0.32);
    fx.burst('drop', s.pose, 22, WATER, { speed: 9, up: 7, size: 0.5, life: 0.8, height: 0.3, stain: 0.4 });
    fx.burst('smoke', s.pose, 8, FOAM, { speed: 8, up: 1.5, size: 1.1, life: 0.5, height: 0.2 });
  },
  ends(fx, s) {
    fx.burst('drop', s.pose, 14, WATER, { speed: 5, up: 1, size: 0.5, life: 0.9, stain: 0.4 });
    fx.burst('smoke', s.pose, 5, FOAM, { speed: 4, up: 0.5, size: 0.9, life: 0.4 });
  },
  runs(fx, { c, pose, spec }, turn) {
    const foot = { x: pose.x, y: fx.floor(over(pose, 0.3)), z: pose.z };
    const a = fx.random(0, TURN);
    // It rains around the car, and splashes away where the column meets the ground.
    fx.add('drop', { ...around(pose, fx.random(0, 1), 0.6 * spec.radius, -0.2), vx: c.vx * 0.5 + fx.random(-2, 2), vy: -2, vz: c.vz * 0.5 + fx.random(-2, 2), size: fx.random(0.28, 0.5), life: 0.8, color: fx.pick(WATER), stain: turn % 4 === 0 ? 0.42 : 0 });
    if (turn % 2 === 0) fx.add('drop', { ...over(foot, 0.2), vx: 8 * Math.sin(a), vy: fx.random(2, 5), vz: 8 * Math.cos(a), size: fx.random(0.3, 0.5), life: 0.5, color: fx.pick(WATER) });
    if (turn % 3 === 0) fx.add('smoke', { ...over(foot, 0.2), vx: 6 * Math.sin(a), vy: 0.5, vz: 6 * Math.cos(a), size: fx.random(0.7, 1.1), life: 0.4, color: fx.pick(FOAM) });
    if (turn % 10 === 0) fx.hoop(over(foot, 0.08), 2.6, WATER[1], 0.45);
  },
  draw(pen, s, course) {
    const { view, pose, now, spec } = s;
    const { shapes } = pen;
    const power = pop(course.since / 0.18) * Math.min(1, Math.max(0, course.left / 0.2));
    const { ground, high } = columnUnder(pen, s);
    const long = (high + 0.5) * power;
    if (long <= 0.05) return;
    // The column, a thinner one inside that turns the other way, and what is thrown up around its foot
    shapes.jet.add(ground.x, ground.y - 0.05, ground.z, 0.85 * power, long, 0.85 * power, PLAIN, 1, now * 5);
    shapes.jet.add(ground.x, ground.y - 0.05, ground.z, 0.55 * power, 1.04 * long, 0.55 * power, PLAIN, 1, now * -8);
    pen.ring(shapes.splash, ground, (1.5 + 0.12 * Math.sin(now * 21)) * power, (1.1 + 0.2 * Math.sin(now * 17)) * power, rgb(WATER[1]), packStill(0.3), now * 3);
    pen.ring(shapes.dashes, over(ground, 0.08), 1.35 * spec.radius, 1, rgb(WATER[1]), 0.8, now * 2);
    // Out of the exhausts too, down and to the back
    const { yaw, pitch } = facing({ x: -0.75 * Math.sin(pose.yaw), y: -1, z: -0.75 * Math.cos(pose.yaw) });
    for (const { x, y, z } of view.vents(pose)) shapes.jet.add(x, y, z, 0.26 * power, 1.8 * power * (1 + 0.1 * Math.sin(now * 33)), 0.26 * power, PLAIN, 1, yaw, pitch, now * 9);
  },
};

export const lavabo: KitLook = {
  shot: water,
  cone: flood,
  seed: bundle,
  pool: snare,
  defense: [waterShield({ wide: 1.14, skins: 1, drops: 6, high: 0.75 }), waterShield({ wide: 1.36, skins: 2, drops: 12, high: 1.35, ware: true })],
  move: [
    sprint(
      { shape: 'jet', thick: 0.36, long: 2.8, out: 0.08, color: PLAIN }, WATER[1],
      [
        { kind: 'drop', colors: WATER, count: 18, speed: 13, up: 5, size: 0.5, life: 0.8, stain: 0.4 },
        { kind: 'smoke', colors: FOAM, count: 7, speed: 7, up: 1.5, size: 1, life: 0.45 },
      ],
      [
        { kind: 'drop', colors: WATER, every: 2, speed: 11, up: 3.5, size: 0.5, life: 0.6 },
        { kind: 'drop', colors: WATER, every: 7, speed: 7, up: 3, size: 0.5, life: 0.6, stain: 0.42 },
        { kind: 'smoke', colors: FOAM, every: 4, speed: 5, size: 0.85, life: 0.32 },
      ],
    ),
    geyser,
  ],
  blasts: {
    // The water is gone, and everything that went round in it flies off: each from where it was, straight out, and as far as it throws cars.
    defense(fx, at, reach) {
      boom(fx, at, reach, '#ffffff', WATER[2], [{ kind: 'drop', colors: WATER, count: 12, speed: 2.2 * reach, up: 6, size: 0.5, life: 0.7, stain: 0.36 }]);
      fx.splash({ ...at, y: fx.floor(at) }, 0.4 * reach, 2.2, WATER[1], 0.6);
      FLUNG.forEach((kind, i) => {
        const a = ((i + fx.random(-0.3, 0.3)) / FLUNG.length) * TURN;
        const v = reach * fx.random(1.5, 2);
        const [sin, cos] = [Math.sin(a), Math.cos(a)];
        fx.add(kind, {
          x: at.x + 2 * sin, y: at.y + fx.random(-0.3, 0.9), z: at.z + 2 * cos,
          vx: v * sin, vy: fx.random(4, 6.5), vz: v * cos, size: fx.random(1.05, 1.35), life: fx.random(0.9, 1.1), color: '#ffffff',
        });
      });
    },
  },
};
