import { drawGusts, fling, type ConeLook } from '../coneKit';
import { clamp } from '../../game/math';
import { pop } from '../ease';
import { facing } from '../ground';
import { DUST, RICE, SPARK, STEAM, rgb } from '../palette';
import { RICE as STICKY } from '../puddles';
import { back, bang, drawThrown, ending, rings, type Bits, type ShotLook } from '../shotKit';
import {
  TURN, around, backOf, boom, columnUnder, comes, drawRim, flickers, middleOf, over, rises, sprint, struck, wideOf, type SkillLook,
} from '../skillKit';
import { dice, type PoolLook } from '../trapKit';
import type { KitLook } from './kit';

// Xe Nồi Cơm: rice that sticks to everything, and steam under pressure.

/** Steam against the light ground: white with a blue-grey edge. */
const CLOUD = [STEAM[0], STEAM[1], '#c3cfe8'];
const GRAINS: Bits = { kind: 'drop', colors: RICE, count: 9, speed: 7, up: 4.5, size: 0.24, life: 0.6 };
const PUFFS: Bits = { kind: 'smoke', colors: CLOUD, count: 3, speed: 4, up: 2, size: 0.8, life: 0.4 };

const SIZE = 0.95;
/** Pháo Cơm: a ball of rice, steaming hot. */
const rice: ShotLook = {
  kick: [0.8, 1],
  draw(shapes, at, color) {
    drawThrown(shapes, 'rice', at, SIZE, 'tumble');
    rings(shapes, at, SIZE, color);
  },
  trail(fx, { x, y, z }, tick) {
    if (tick % 3 === 0) fx.add('smoke', { x, y, z, vy: 0.8, size: fx.random(0.3, 0.5), life: 0.28, color: fx.pick(CLOUD) });
    else if (tick % 4 === 0) fx.add('drop', { x, y, z, vx: fx.random(-1, 1), vy: 0, vz: fx.random(-1, 1), size: 0.14, life: 0.4, color: RICE[1] });
  },
  muzzle: bang('#ffffff', 1.4, [
    { kind: 'smoke', colors: CLOUD, count: 3, speed: 7, up: 1.5, size: 0.75, life: 0.32 },
    { kind: 'drop', colors: RICE, count: 3, speed: 8, up: 3, size: 0.17, life: 0.4 },
  ]),
  ...ending({ light: '#ffffff', size: 1.6, blot: RICE[1], bits: [GRAINS, PUFFS] }),
};

/** Nổ Áp Suất: the lid flies open, and everything that was in there comes out at once. */
const release: ConeLook = {
  begins(fx, at, s) {
    s.view.kick(2.4, 5);
    fx.flash(at, 4.4, '#ffffff', 0.1);
    fx.hoop(at, 3.4, '#ffffff', 0.3, at.way);
    fx.hoop(at, 2.3, CLOUD[2], 0.42, at.way);
    fx.spray('smoke', at, at.way, 14, CLOUD, { speed: 17, up: 3, size: 1.6, life: 0.6 });
    // Out of the pot, and down the sides of the car
    fx.burst('smoke', s.view.spot(s.pose, [0, s.view.roof, 0]), 7, CLOUD, { speed: 5, up: 8, size: 1.3, life: 0.6 });
    fx.hoop(over(s.pose, 0.08), 2.6 * s.spec.radius, '#ffffff', 0.35);
    fx.burst('scrap', s.view.spot(s.pose, [0, s.view.roof, 0]), 5, [SPARK, '#ffffff'], { speed: 5, up: 9, size: 0.22, life: 0.8 });
  },
  runs(fx, at, s, turn) {
    s.view.kick(0.55, 0.4);
    fling(fx, at, 'smoke', CLOUD, 1.7, 0.45, { from: 0.1 });
    fling(fx, at, 'smoke', CLOUD, 1.2, 0.36, { from: 0.25 });
    if (turn % 2 === 0) fling(fx, at, 'drop', RICE, 0.3, 0.45, { from: 0.1 });
    // Shock waves run ahead of it.
    if (turn % 7 === 0) {
      const v = 0.8 * (at.long / 0.35);
      fx.add('hoop', { x: at.x, y: at.y, z: at.z, vx: at.way.x * v, vy: at.way.y * v, vz: at.way.z * v, size: 0.62 * at.wide, life: 0.35, color: '#ffffff', ...facing(at.way) });
    }
  },
  draw(pen, at, { now }) {
    drawGusts(pen, at, now, { shape: 'gush', colors: [CLOUD[2], CLOUD[1]], count: 6, time: 0.3 });
    drawGusts(pen, at, now + 0.1, { shape: 'gush', colors: ['#ffffff'], count: 4, time: 0.24, wide: 0.6 });
  },
};

/** A big lump of it, with strings that stretch out behind. */
const lump: ShotLook = {
  kick: [0, 0],
  draw(shapes, at) {
    drawThrown(shapes, 'rice', at, 1.15, 'tumble');
    for (let i = 0; i < 3; i++) {
      const long = Math.min(1.7 - 0.3 * i, at.flown);
      const [x, y, z] = back(at, 0.4 + 0.5 * long);
      const wave = 0.16 * Math.sin(at.now * 21 + i * 2.1);
      shapes.drop.add(x + wave * Math.cos(at.yaw), y + 0.18 * (i - 1) + 0.5 * wave, z - wave * Math.sin(at.yaw), 0.13, 0.13, long, rgb(RICE[i % 2]), 1, at.yaw + 0.12 * (i - 1), at.pitch);
    }
  },
  trail(fx, { x, y, z }, tick) {
    if (tick % 2 === 0) fx.add('smoke', { x, y, z, vy: 1, size: fx.random(0.35, 0.6), life: 0.35, color: fx.pick(CLOUD) });
    if (tick % 3 === 0) fx.add('drop', { x, y, z, vx: fx.random(-1, 1), vy: 0, vz: fx.random(-1, 1), size: 0.18, life: 0.5, color: RICE[1] });
  },
  muzzle: bang('#ffffff', 1.8, [
    { kind: 'smoke', colors: CLOUD, count: 6, speed: 8, up: 2, size: 0.95, life: 0.42 },
    { kind: 'drop', colors: RICE, count: 5, speed: 8, up: 3, size: 0.22, life: 0.5 },
  ]),
  ...ending({ light: '#ffffff', size: 1.8, blot: RICE[1], bits: [{ ...GRAINS, count: 14, size: 0.32 }, PUFFS] }),
};

/** Lumps on the trap, and strings of rice from one to the next. */
const lumps = (strong: boolean): number => (strong ? 13 : 8);
/** Bẫy Cơm Dẻo: rice trodden flat, with strings that stretch, and bubbles of steam. */
const glue: PoolLook = {
  puddle: STICKY,
  opens(fx, at, reach) {
    fx.splash(at, 0.5 * reach, 1.5, RICE[2], 0.55);
    fx.hoop(over(at, 0.1), 1.15 * reach, '#ffffff', 0.3);
    fx.burst('drop', at, 20, RICE, { speed: 2.4 * reach, up: 7, size: 0.34, life: 0.8, height: 0.3 });
    fx.burst('rice', at, 3, ['#ffffff'], { speed: 1.6 * reach, up: 7, size: 0.75, life: 0.7, height: 0.4 });
    fx.burst('smoke', at, 9, CLOUD, { speed: 2 * reach, up: 2.6, size: 1.2, life: 0.55, height: 0.2 });
  },
  tops(shapes, { id, now, reach, left, since, strong }, spot) {
    const count = lumps(strong);
    const share = Math.min(1, 2 * left);
    const places = Array.from({ length: count }, (_, i) => {
      const ring = i % 3 ? 0.78 : 0.34; // two out of three near the edge
      return spot((i + 0.5 * dice(id + i)) / count + (i % 3 ? 0 : 0.2), reach * ring * (0.85 + 0.25 * dice(id + i + 20)));
    });
    places.forEach((p, i) => {
      const s = (0.8 + 0.45 * dice(id + i + 40)) * pop((since - 0.02 * i) / 0.3) * share;
      if (s <= 0) return;
      // It breathes: thick and slow.
      const swell = 1 + 0.06 * Math.sin(now * 2.6 + i * 1.9);
      shapes.ball.add(p.x, p.y + 0.06, p.z, s * swell, 0.52 * s * swell, s * swell, rgb(RICE[i % 2]), 0);
      for (let k = 0; k < 3; k++) {
        const a = i + k * 2.2;
        shapes.drop.add(p.x + 0.3 * s * Math.sin(a), p.y + 0.27 * s, p.z + 0.3 * s * Math.cos(a), 0.2 * s, 0.17 * s, 0.32 * s, rgb(RICE[2]), 0, a * 1.7);
      }
      // A string to the next one, which sags and pulls tight again
      const to = places[(i + 3) % count];
      const [dx, dy, dz] = [to.x - p.x, to.y - p.y, to.z - p.z];
      const long = Math.hypot(dx, dy, dz);
      if (long < 0.6 || since < 0.3) return;
      const sag = 0.32 + 0.1 * Math.sin(now * 3.1 + i * 2.7);
      shapes.drop.add(p.x + dx / 2, p.y + dy / 2 + sag, p.z + dz / 2, 0.12, 0.12, 0.98 * long * share, rgb(RICE[1]), 1, Math.atan2(dx, dz), Math.asin(dy / long));
    });
    // Strings that reach up for somebody's wheels, and fall back
    for (let i = 0; i < (strong ? 7 : 4); i++) {
      const clock = now * 0.55 + dice(id + i * 11);
      const [turn, t] = [Math.floor(clock), clock % 1];
      const n = id + i * 17 + turn * 29;
      const at = spot(dice(n), reach * (0.15 + 0.75 * dice(n + 3)));
      const high = (0.7 + 0.5 * dice(n + 6)) * Math.sin(Math.PI * t) * share;
      if (high > 0.05) shapes.drop.add(at.x + 0.08 * Math.sin(now * 5 + i), at.y + 0.4 * high, at.z, 0.2 - 0.09 * high, 1.1 * high, 0.2 - 0.09 * high, rgb(RICE[1]), 1, i);
    }
    // Bubbles of steam swell up and burst.
    for (let i = 0; i < (strong ? 6 : 4); i++) {
      const clock = now * 0.7 + dice(id + i * 7);
      const [turn, t] = [Math.floor(clock), clock % 1];
      const n = id + i * 13 + turn * 31;
      const at = spot(dice(n), reach * (0.1 + 0.8 * dice(n + 5)));
      const s = (0.4 + 0.4 * dice(n + 9)) * Math.min(1, t / 0.6) * (t > 0.92 ? 1.3 : 1) * share;
      shapes.suds.add(at.x, at.y + 0.12 + 0.25 * t, at.z, s, 0.85 * s, s, rgb('#ffffff'), t > 0.92 ? 0.7 : 0.25);
    }
  },
  simmers(fx, spot, reach, tick, strong) {
    if (tick % (strong ? 7 : 11) === 0) fx.add('smoke', { ...over(spot(fx.random(0, 1), fx.random(0, 0.8) * reach), 0.25), vy: fx.random(1.2, 2.2), size: fx.random(0.4, 0.8), life: 0.7, color: fx.pick(CLOUD) });
    if (tick % 31 === 0) fx.wisps(over(spot(fx.random(0, 1), fx.random(0.2, 0.7) * reach), 0.3), 1, '#ffffff', { size: 1, life: 1 });
  },
};

const HISS = struck('#ffffff', [{ ...PUFFS, count: 5, speed: 6, size: 1 }], 1.6);

/** Steam around a car: rings of puffs that turn, rise and dissolve. */
interface Steam {
  /** Puffs in a ring, and rings one above the other. */
  puffs: number;
  rings: number;
  /** Metres: a puff at its biggest, how high they rise, and how much wider than the car the ring is. */
  size: number;
  high: number;
  wide: number;
  /** Turns a second. */
  spin: number;
  /** With an item: so many bubbles of steam swell around it when its time is nearly over. */
  bubbles?: number;
}
/** They begin to swell so many seconds before the end. */
const SWELL = 1.1;

/**
 * Khiên Hơi Nước: rows of puffs, one inside the other. With an item there is so much of it that the car sits in a cloud, which closes over
 * it for everybody but its driver: they look out over the rows.
 */
const steam = ({ puffs, rings: rows, size, high, wide, spin, bubbles = 0 }: Steam): SkillLook => ({
  begins(fx, s) {
    const r = 0.5 * wide * wideOf(s.spec);
    rises(fx, s, r, CLOUD[2], [{ kind: 'smoke', colors: CLOUD, count: 7 * rows, speed: 4 * r, up: 2, size: 1.2, life: 0.5 }]);
    if (rows > 1) fx.ring(s.pose, 1.2 * r, '#ffffff', 1.2, 0.4);
  },
  ends(fx, s) {
    fx.burst('smoke', middleOf(s), 7 * rows, CLOUD, { speed: 7, up: 2, size: 1.2, life: 0.5 });
  },
  runs(fx, { c, pose, spec }, turn) {
    if (turn % (rows > 1 ? 2 : 4)) return;
    // It whistles out of the pot on all sides.
    const a = fx.random(0, 1);
    const at = around(pose, a, 0.5 * wide * wideOf(spec), fx.random(0.2, high));
    const way = pose.yaw + a * TURN + (Math.PI / 2) * Math.sign(spin);
    fx.add('smoke', { ...at, vx: c.vx * 0.7 + 5 * Math.sin(way), vy: fx.random(0.5, 2), vz: c.vz * 0.7 + 5 * Math.cos(way), size: fx.random(0.4, 0.8), life: 0.4, color: fx.pick(CLOUD) });
  },
  draw(pen, s, course) {
    const { pose, spec, now, own } = s;
    const grown = comes(course, 0.22);
    if (grown <= 0) return;
    const hit = course.lit?.glow ?? 0;
    const r = 0.5 * wide * wideOf(spec) * grown * (1 + 0.05 * hit);
    const thin = flickers(course.left) ? 0.55 : 1;
    /** Puffs that rise between two heights while they go round, each in its own time. */
    const row = (k: number, count: number, far: number, from: number, to: number, shape: 'ball' | 'drop'): void => {
      const way = k % 2 ? -1 : 1;
      for (let i = 0; i < count; i++) {
        const t = (now * 0.8 + i * 0.381966 + k / rows) % 1;
        const p = size * (0.35 + 0.65 * Math.sin(Math.PI * t) ** 0.6) * thin * (1 + 0.25 * hit);
        const at = around(pose, i / count + way * spin * now + 0.08 * k, r * far, from + (to - from) * t);
        pen.shapes[shape].add(at.x, at.y, at.z, p, 0.86 * p, p, rgb(CLOUD[(i + k) % 3]), 0);
      }
    };
    // The rows behind the outermost are half hidden: for them the ball with fewer triangles will do.
    for (let k = 0; k < rows; k++) row(k, puffs, 1 - 0.14 * k, 0.25, high, k ? 'drop' : 'ball');
    if (bubbles && !own) row(rows, Math.round(0.7 * puffs), 0.66, high, 1.5 * high, 'ball');
    if (bubbles) pen.ring(pen.shapes.wall, pose, 1.06 * r, 1.5 * high, rgb('#ffffff'), 0.45 + 0.4 * hit);
    // The steam gathers in bubbles, which swell and tremble until they burst (`blasts`).
    const ripe = bubbles ? Math.min(1, Math.max(0, 1 - course.left / SWELL)) : 0;
    for (let i = 0; i < (ripe > 0 ? bubbles : 0); i++) {
      const at = around(pose, i / bubbles + 0.04 * Math.sin(now * 3 + i), 1.1 * r, 0.6 + 0.5 * (i % 3));
      const big = (0.4 + 1.2 * ripe) * (0.8 + 0.3 * dice(i + 5)) * (1 + 0.06 * ripe * Math.sin(now * 37 + i * 2));
      pen.shapes.suds.add(at.x, at.y, at.z, big, big, big, rgb('#ffffff'), 0.2 + 0.5 * ripe);
    }
    drawRim(pen, s, 1.06 * r, rgb('#ffffff'), 0.5, course.left);
  },
  hit(fx, s, at, way) {
    HISS(fx, s, at, way);
    fx.spray('smoke', at, way, 3 * rows, CLOUD, { speed: 10, up: 1.5, size: 1.1, life: 0.4 });
  },
});

/** Tên Lửa Hơi Nước with an item: a column of steam under high pressure lifts the car. */
const rocket: SkillLook = {
  begins(fx, s) {
    const { radius } = s.spec;
    s.view.kick(0, -7);
    fx.flash(over(s.pose, 0.4), 3.6, '#ffffff', 0.1);
    fx.hoop(over(s.pose, 0.08), radius * 3.4, '#ffffff', 0.34);
    fx.hoop(over(s.pose, 0.1), radius * 2.4, CLOUD[2], 0.46);
    fx.ring(s.pose, radius * 3, '#ffffff', 1.4, 0.45);
    fx.burst('smoke', s.pose, 20, CLOUD, { speed: 12, up: 2, size: 1.7, life: 0.65, height: 0.2 });
  },
  ends(fx, s) {
    fx.burst('smoke', s.pose, 9, CLOUD, { speed: 5, up: 0.5, size: 1.2, life: 0.5 });
  },
  runs(fx, { pose, spec }, turn) {
    const foot = { x: pose.x, y: fx.floor(over(pose, 0.3)), z: pose.z };
    const a = fx.random(0, TURN);
    // It rolls away over the ground.
    fx.add('smoke', { ...over(foot, 0.3), vx: 10 * Math.sin(a), vy: 0.6, vz: 10 * Math.cos(a), size: fx.random(0.9, 1.6), life: 0.5, color: fx.pick(CLOUD) });
    if (turn % 3 === 0) fx.add('drop', { ...around(pose, fx.random(0, 1), 0.5 * spec.radius, -0.2), vy: -4, size: 0.18, life: 0.5, color: RICE[1] });
    if (turn % 9 === 0) fx.hoop(over(foot, 0.08), 3, '#ffffff', 0.45);
  },
  draw(pen, s, course) {
    const { view, pose, now, spec } = s;
    const { shapes } = pen;
    const power = pop(course.since / 0.18) * clamp(course.left / 0.2, 0, 1);
    if (power <= 0) return;
    const { ground, high } = columnUnder(pen, s);
    // The blast itself, upside down, and puffs that run down along it and get bigger
    shapes.flame.add(pose.x, pose.y + 0.35, pose.z, 1.5 * power, (high + 0.35) * power, 1.5 * power, rgb(CLOUD[1]), 1, now * 9, Math.PI);
    const count = 10;
    for (let i = 0; i < count; i++) {
      const t = (now * 2.4 + i / count) % 1;
      const size = (0.6 + 1.25 * t) * power * Math.min(1, 6 * t);
      const sway = 0.22 * t;
      shapes.ball.add(pose.x + sway * Math.sin(i * 2.4 + now * 4), pose.y + 0.2 - (high + 0.1) * t, pose.z + sway * Math.cos(i * 2.4 + now * 4), size, size, size, rgb(CLOUD[i % 3]), 0);
    }
    pen.ring(shapes.dashes, over(ground, 0.08), 1.35 * spec.radius, 1, rgb('#ffffff'), 0.85, now * 2);
    pen.ring(shapes.wall, ground, 1.9 * power, 0.8, rgb('#ffffff'), 0.6);
    // Out of the exhausts too, down and to the back
    const { yaw, pitch } = facing({ x: -0.75 * Math.sin(pose.yaw), y: -1, z: -0.75 * Math.cos(pose.yaw) });
    for (const { x, y, z } of view.vents(pose)) shapes.flame.add(x, y, z, 0.55 * power, 2 * power * (1 + 0.1 * Math.sin(now * 33)), 0.55 * power, rgb(CLOUD[1]), 1, yaw, pitch, now * 9);
  },
};

const jets = sprint(
  { shape: 'flame', thick: 0.95, long: 2.7, out: 0.08, color: rgb(CLOUD[1]) }, '#ffffff',
  [
    { kind: 'smoke', colors: CLOUD, count: 12, speed: 11, up: 2, size: 1.4, life: 0.55 },
    { kind: 'drop', colors: RICE, count: 6, speed: 9, up: 4, size: 0.2, life: 0.6 },
  ],
  [
    { kind: 'smoke', colors: CLOUD, every: 2, speed: 9, up: 1.6, size: 1.1, life: 0.42 },
    { kind: 'drop', colors: RICE, every: 7, speed: 8, up: 3, size: 0.18, life: 0.5 },
  ],
);

export const riceCooker: KitLook = {
  shot: rice,
  cone: release,
  seed: lump,
  pool: glue,
  defense: [
    steam({ puffs: 13, rings: 3, size: 1.25, high: 1.6, wide: 1.2, spin: 0.35 }),
    steam({ puffs: 15, rings: 4, size: 1.6, high: 1.85, wide: 1.6, spin: 0.55, bubbles: 8 }),
  ],
  move: [
    {
      ...jets,
      // The lid pops open first.
      begins(fx, s) {
        jets.begins(fx, s);
        const lid = s.view.spot(s.pose, [0, s.view.roof, 0]);
        fx.flash(lid, 1.6, '#ffffff', 0.08);
        fx.spray('smoke', lid, { ...backOf(s.pose), y: 0.8 }, 6, CLOUD, { speed: 8, up: 4, size: 1, life: 0.5 });
      },
    },
    rocket,
  ],
  blasts: {
    // What it held back comes out on all sides. When its time is over the bubbles burst, and that is more.
    defense(fx, at, reach, over) {
      boom(fx, at, reach, '#ffffff', CLOUD[2], [
        { kind: 'smoke', colors: CLOUD, count: over ? 28 : 24, speed: 3.6 * reach, up: 2.5, size: over ? 2.4 : 1.8, life: over ? 0.75 : 0.6 },
        { kind: 'glint', colors: ['#ffffff'], count: 6, speed: 14, up: 4, size: 0.9, life: 0.35 },
      ]);
      fx.burst('smoke', { ...at, y: fx.floor(at) }, 8, [DUST, STEAM[1]], { speed: 2.4 * reach, up: 1, size: 1.4, life: 0.5, height: 0.2 });
      if (!over) return;
      fx.ring({ ...at, y: fx.floor(at) }, 1.1 * reach, '#ffffff', 2.6, 0.45);
      fx.burst('suds', at, 10, ['#ffffff'], { speed: 2.2 * reach, up: 6, size: 0.9, life: 0.7 });
      fx.burst('drop', at, 10, RICE, { speed: 2 * reach, up: 6, size: 0.3, life: 0.7 });
    },
  },
};
