import { clamp, lerp, wrapAngle } from '../../game/math';
import type { ShieldSkill } from '../../game/tuning';
import { ahead } from '../carView';
import { out, pop } from '../ease';
import { BREAD, BUTTER, DUST, FIRE, GOLD, SMOKE, SPARK, STEAM, rgb, type Rgb } from '../palette';
import { BUTTER as SPREAD } from '../puddles';
import { back, bang, drawResting, drawThrown, ending, rings, strew, type Bits, type ShotLook } from '../shotKit';
import {
  PLAIN, TURN, WARNING, around, backOf, columnUnder, comes, drawRim, middleOf, over, rises, shieldIn, sprint, struck, tailOf, wideOf, type Pop, type SkillLook,
} from '../skillKit';
import { dice, type PoolLook } from '../trapKit';
import type { Blast, KitLook } from './kit';

// Xe Toaster: toast, butter, and the spring that throws the slices out.

const CRUMBS: Bits = { kind: 'scrap', colors: BREAD, count: 6, speed: 8, up: 5, size: 0.24, life: 0.7 };

const SIZE = 1.05;
/** Pháo Bánh Mì Nướng: a slice that tumbles through the air. */
const toast: ShotLook = {
  kick: [1.1, 1.8],
  draw(shapes, at, color) {
    drawThrown(shapes, 'toast', at, SIZE, 'tumble');
    rings(shapes, at, SIZE, color);
  },
  rest: (shapes, at, size, yaw) => drawResting(shapes, 'toast', at, 1.3 * size, yaw, PLAIN, 0.15),
  trail(fx, { x, y, z }, tick) {
    if (tick % 4 === 0) fx.add('scrap', { x, y, z, vx: fx.random(-1.5, 1.5), vy: fx.random(-0.5, 1.5), vz: fx.random(-1.5, 1.5), size: fx.random(0.08, 0.15), life: 0.35, color: fx.pick(BREAD) });
  },
  muzzle: bang(FIRE[0], 1.5, [
    { kind: 'scrap', colors: BREAD, count: 3, speed: 9, up: 3, size: 0.16, life: 0.4 },
    { kind: 'smoke', colors: STEAM, count: 2, speed: 6, up: 1.5, size: 0.7, life: 0.3 },
  ]),
  ...ending({ light: '#ffeec2', size: 1.7, bits: [CRUMBS, { kind: 'smoke', colors: [BREAD[0], SMOKE], count: 3, speed: 4, up: 1.5, size: 0.7, life: 0.35 }] }),
};

const DRIPS: Bits = { kind: 'drop', colors: BUTTER, count: 8, speed: 7, up: 4, size: 0.42, life: 0.65, stain: 0.36 };
/** A pat of butter so hot that it drips. */
const pat: ShotLook = {
  kick: [0, 0],
  draw(shapes, at) {
    drawThrown(shapes, 'butter', at, 1.25, 'tumble');
    [[0.7, 0.36], [1.15, 0.24]].forEach(([far, s], i) => {
      if (far > at.flown) return;
      const [x, y, z] = back(at, far);
      shapes.drop.add(x, y + 0.08 * Math.sin(at.now * 19 + i * 2), z, s, s, 1.4 * s, rgb(BUTTER[1]), 1, at.yaw, at.pitch);
    });
  },
  trail(fx, { x, y, z }, tick) {
    if (tick % 2 === 0) fx.add('drop', { x, y, z, vx: fx.random(-1, 1), vy: fx.random(-1, 1), vz: fx.random(-1, 1), size: fx.random(0.18, 0.32), life: 0.45, color: fx.pick(BUTTER), stain: tick % 6 === 0 ? 0.3 : 0 });
  },
  muzzle: bang(BUTTER[0], 1.6, [{ kind: 'drop', colors: BUTTER, count: 6, speed: 9, up: 3, size: 0.36, life: 0.45 }]),
  ...ending({ light: BUTTER[0], size: 1.6, blot: BUTTER[1], bits: [DRIPS] }),
};

/** Bẫy Bơ Trơn Trượt: molten butter with pats that have not melted yet, and crumbs. */
const slip: PoolLook = {
  puddle: SPREAD,
  opens(fx, at, reach) {
    fx.splash(at, 0.5 * reach, 1.4, BUTTER[1], 0.55);
    fx.hoop(over(at, 0.1), 1.15 * reach, '#ffffff', 0.3);
    fx.burst('drop', at, 16, BUTTER, { speed: 2.4 * reach, up: 6, size: 0.5, life: 0.7, height: 0.3, stain: 0.34 });
    fx.burst('butter', at, 3, ['#ffffff'], { speed: 1.8 * reach, up: 7, size: 0.8, life: 0.7, height: 0.4 });
    fx.burst('scrap', at, 10, BREAD, { speed: 2.4 * reach, up: 7, size: 0.22, life: 0.8, height: 0.3 });
  },
  tops(shapes, { id, now, reach, left, since, strong }, spot) {
    const pats = strong ? 5 : 3;
    for (let i = 0; i < pats; i++) {
      const at = spot((i + 0.5 * dice(id + i)) / pats, reach * (0.35 + 0.35 * dice(id + i + 3)));
      const s = (0.95 + 0.4 * dice(id + i + 6)) * pop((since - 0.04 * i) / 0.25) * left;
      // It melts: lower and lower, and wider.
      const melted = Math.min(1, since / 7);
      if (s > 0) shapes.butter.add(at.x, at.y + 0.16 * s * (1 - 0.5 * melted), at.z, s * (1 + 0.2 * melted), s * (1 - 0.45 * melted), s * (1 + 0.2 * melted), PLAIN, 1, id + i * 2);
    }
    for (let i = 0; i < (strong ? 12 : 8); i++) {
      const at = spot(dice(id + i * 5), reach * Math.sqrt(dice(id + i * 5 + 2)) * 0.92);
      const s = (0.12 + 0.12 * dice(id + i)) * left;
      shapes.scrap.add(at.x, at.y + 0.07, at.z, s, 0.7 * s, s, rgb(BREAD[1 + (i % 2)]), 0, i * 2.1, 0.3);
    }
    // Light runs over it: it is that slippery.
    const t = (now * 0.35 + dice(id)) % 1;
    const shine = spot(dice(id + 1) + 0.12 * Math.sin(now), reach * (1.6 * t - 0.8));
    const k = 0.9 * Math.sin(Math.PI * t) * left;
    shapes.glint.add(shine.x, shine.y + 0.25, shine.z, k, k, k, rgb('#ffffff'), 1, now);
  },
  simmers(fx, spot, reach, tick) {
    if (tick % 19 === 0) fx.add('smoke', { ...over(spot(fx.random(0, 1), fx.random(0, 0.7) * reach), 0.2), vy: fx.random(1, 1.8), size: fx.random(0.35, 0.6), life: 0.7, color: STEAM[0] });
    if (tick % 23 === 0) fx.add('glint', { ...over(spot(fx.random(0, 1), fx.random(0.2, 0.9) * reach), 0.15), size: 0.8, life: 0.3, color: '#ffffff' });
  },
};

/** The slices of the armor: to the right and ahead, in shares of the width and length of the car, and which way they face, in quarters of a turn. The last ones fall first. */
const SLICES: [x: number, z: number, quarter: number][] = [
  [-0.27, 0.56, 0], [0.62, 0.02, 1], [-0.62, 0.02, 3], [0.27, 0.56, 0], [0.24, -0.58, 2], [-0.62, -0.36, 3], [0.62, -0.36, 1], [-0.24, -0.58, 2], [0.62, 0.38, 1], [-0.62, 0.38, 3],
];
/** Metres high, and from the ground to their middle. */
const SLICE = { size: 1.3, up: 0.92 };
const CRUNCH = struck('#ffeec2', [CRUMBS, { kind: 'smoke', colors: [BREAD[0]], count: 2, speed: 4, up: 1, size: 0.5, life: 0.3 }], 1.5);

/** Giáp Vỏ Bánh Mì: slices of toast on all sides. One after the other falls as they take damage. */
const armor: SkillLook = {
  begins(fx, s) {
    rises(fx, s, 1.9 * s.spec.radius, BREAD[1], [
      { ...CRUMBS, count: 10 },
      { kind: 'smoke', colors: STEAM, count: 6, speed: 6, up: 1.5, size: 1, life: 0.45 },
    ]);
  },
  ends(fx, s) {
    fx.burst('toast', over(s.pose, 0.8), 4, ['#ffffff'], { speed: 6, up: 7, size: 1.1, life: 1 });
    fx.burst('scrap', over(s.pose, 0.9), 14, BREAD, { speed: 8, up: 6, size: 0.3, life: 0.9 });
  },
  runs(fx, s, turn) {
    if (turn % 14 === 0) fx.add('smoke', { ...around(s.pose, fx.random(0, 1), s.spec.radius, fx.random(0.6, 1.4)), vx: s.c.vx * 0.7, vy: 1, vz: s.c.vz * 0.7, size: fx.random(0.35, 0.6), life: 0.5, color: STEAM[0] });
  },
  draw(pen, s, { since, left, amount, lit }) {
    const { pose, spec: { size, radius }, now } = s;
    const there = Math.max(2, Math.ceil(SLICES.length * clamp(amount / (shieldIn(s).absorb ?? 1), 0, 1)));
    // They clatter when something hits them, and before they fall.
    const shake = (left < WARNING ? 0.07 : 0.012) + 0.12 * (lit?.glow ?? 0);
    SLICES.slice(0, there).forEach(([x, z, quarter], i) => {
      const k = pop((since - 0.02 * i) / 0.18) * SLICE.size;
      if (k <= 0) return;
      const at = ahead(pose, [x * size.width, SLICE.up + shake * Math.sin(now * 57 + i * 2), z * size.length]);
      pen.shapes.toast.add(at.x, at.y, at.z, k, k, k, PLAIN, 0, pose.yaw + (quarter * Math.PI) / 2, -0.1 + shake * Math.sin(now * 63 + i * 3.1));
    });
    drawRim(pen, s, radius + 0.7, rgb(BREAD[1]), 0.4, left);
  },
  hit: CRUNCH,
};

/**
 * The giant slices that go around the car: metres high, and from the ground to their middle. The driver has to see past them, so for
 * them they are smaller. Then turns a second, and how far one jumps out when something hits it, and in the so many seconds after it went off.
 */
const SLABS = { size: 2.5, up: 1.4, ownSize: 2, ownUp: 1.15, spin: 0.4, nudge: 0.45, leap: 1.4, going: 0.11 };
/** As many as can go off before the armor is over. */
const slabsOf = ({ duration, vent }: ShieldSkill): number => Math.ceil(duration / vent!);
/** Where one is, radians from the nose of the car, `since` seconds after the armor came up. */
const slabAt = (i: number, all: number, since: number): number => (i / all + SLABS.spin * since) * TURN;

/** For each slice how many seconds ago it went off: every time it was the one next to whatever hit the armor. */
function gone(all: number, since: number, pops: readonly Pop[]): (number | undefined)[] {
  const slabs: (number | undefined)[] = Array(all).fill(undefined);
  for (const { turn, ago } of pops) {
    const far = (i: number) => (slabs[i] === undefined ? Math.abs(wrapAngle(slabAt(i, all, since - ago) - turn)) : Infinity);
    const next = slabs.reduce<number>((best, _, i) => (far(i) < far(best) ? i : best), 0);
    slabs[next] ??= ago;
  }
  return slabs;
}

/** With an item: giant slices with molten butter fly out of its slots and go round the car. Whichever is hit jumps out and goes off (`burst`). */
const bigArmor: SkillLook = {
  begins(fx, s) {
    s.view.kick(0, -6);
    rises(fx, s, 0.8 * wideOf(s.spec), BUTTER[1], [
      { ...CRUMBS, count: 14, size: 0.3 },
      { kind: 'smoke', colors: STEAM, count: 6, speed: 7, up: 2, size: 1.1, life: 0.45 },
    ]);
    fx.flash(s.view.spot(s.pose, [0, s.view.roof, 0]), 3, FIRE[0], 0.1);
  },
  ends(fx, s) {
    fx.burst('toast', over(s.pose, 0.9), 4, ['#ffffff'], { speed: 7, up: 7, size: 1.3, life: 0.9 });
    fx.burst('scrap', over(s.pose, 1), 14, BREAD, { speed: 9, up: 7, size: 0.35, life: 0.9 });
    fx.hoop(over(s.pose, 0.1), 0.9 * wideOf(s.spec), BUTTER[1], 0.35);
  },
  runs(fx, { c, pose, spec }, turn) {
    if (turn % 9 === 0) fx.add('smoke', { ...around(pose, fx.random(0, 1), spec.radius + 1.2, fx.random(1.2, 2)), vx: c.vx * 0.7, vy: 1.2, vz: c.vz * 0.7, size: fx.random(0.35, 0.6), life: 0.5, color: STEAM[0] });
    if (turn % 7 === 0) fx.add('drop', { ...around(pose, fx.random(0, 1), spec.radius + 1.3, 1), vx: c.vx * 0.7, vz: c.vz * 0.7, size: fx.random(0.16, 0.28), life: 0.5, color: fx.pick(BUTTER), stain: 0.24 });
  },
  draw(pen, s, course) {
    const { pose, spec, view, now, own } = s;
    const { since, left, lit, pops } = course;
    const skill = course.skill as ShieldSkill;
    const rim = spec.radius + skill.trip!;
    const all = slabsOf(skill);
    const shake = left < WARNING ? 0.06 : 0;
    gone(all, since, pops).forEach((ago, i) => {
      const off = ago === undefined ? 0 : clamp(ago / SLABS.going, 0, 1);
      const t = clamp((since - 0.02 * i) / 0.26, 0, 1);
      if (off === 1 || t === 0) return;
      const turn = slabAt(i, all, since - (ago ?? 0));
      const near = lit ? lit.glow * Math.max(0, 1 - Math.abs(wrapAngle(turn - lit.turn)) / 0.9) : 0;
      const at = around(
        pose, turn / TURN, rim * out(t) + SLABS.nudge * near + SLABS.leap * off,
        lerp(view.roof, own ? SLABS.ownUp : SLABS.up, out(t)) + 0.07 * Math.sin(now * 4 + 2 * i) + shake * Math.sin(now * 61 + 2 * i) + 0.5 * off,
      );
      const size = (own ? SLABS.ownSize : SLABS.size) * pop(t) * Math.min(1, left / 0.12) * (1 + 0.15 * off);
      pen.shapes.slab.add(
        at.x, at.y, at.z, size, size, 1.1 * size, ago !== undefined ? SCORCHED : near > 0.5 ? WARM : PLAIN, 0,
        pose.yaw + turn, 0.1 - 0.3 * near + 0.7 * off, 0.07 * Math.sin(now * 2.6 + 1.7 * i),
      );
    });
    drawRim(pen, s, rim * comes(course), rgb(BUTTER[1]), 0.6, left);
  },
  hit(fx, s, at, way) {
    CRUNCH(fx, s, at, way);
    fx.flash(at, 2.4, GOLD, 0.1);
    fx.hoop(at, 2.1, GOLD, 0.28, way);
  },
};
/** The light on a slice that has just been hit, and on one that goes off. */
const WARM: Rgb = [1.35, 1.2, 0.9];
const SCORCHED: Rgb = [2.2, 1.7, 0.9];

/** One of them goes off: hot crumbs, molten butter and what is left of the slice fly away from the car, and a wave of butter runs as far as it throws others. */
const burst: Blast = (fx, at, reach, _, way) => {
  const ground = { x: at.x, y: fx.floor(at), z: at.z };
  fx.flash(at, 0.75 * reach, FIRE[0], 0.12);
  fx.flash(over(at, 0.3), 0.42 * reach, '#ffffff', 0.08);
  fx.hoop(over(ground, 0.08), 1.12 * reach, '#ffffff', 0.28);
  fx.hoop(over(ground, 0.11), reach, BUTTER[1], 0.44);
  fx.splash(ground, 0.45 * reach, 1.5, BUTTER[1], 0.55);
  strew(fx, at, way, [
    { kind: 'toast', colors: ['#ffffff'], count: 3, speed: 15, up: 8, size: 1.15, life: 0.8 },
    { kind: 'scrap', colors: BREAD, count: 14, speed: 19, up: 8, size: 0.44, life: 0.8 },
    { kind: 'drop', colors: BUTTER, count: 14, speed: 16, up: 7, size: 0.62, life: 0.75, stain: 0.5 },
    { kind: 'glint', colors: FIRE, count: 8, speed: 20, up: 6, size: 0.8, life: 0.35 },
    { kind: 'smoke', colors: [STEAM[0], BREAD[0]], count: 5, speed: 9, up: 3, size: 1.5, life: 0.5 },
  ]);
};

/** The slices that throw the car forward: seconds they are seen, how big they get, and how far they fly out to the sides. */
const EJECT = { time: 0.75, size: 2.1, aside: 2.4, up: 2.6 };
/** Bật Bánh Mì with an item: at every leap two giant slices jump out of the slots, and spread to both sides. */
const eject: SkillLook = {
  begins(fx, s) {
    const { radius } = s.spec;
    s.view.kick(0, -8);
    fx.hoop(over(s.pose, 0.08), radius * 3, '#ffffff', 0.3);
    fx.hoop(over(s.pose, 0.1), radius * 2, SPARK, 0.42);
    fx.flash(s.view.spot(s.pose, [0, s.view.roof, 0]), 3, FIRE[0], 0.1);
    fx.burst('scrap', middleOf(s), 12, BREAD, { speed: 7, up: 9, size: 0.26, life: 0.8 });
    fx.spray('smoke', tailOf(s, 0.4), backOf(s.pose), 8, [...STEAM, DUST], { speed: 9, up: 1.5, size: 1.2, life: 0.5 });
  },
  ends(fx, s) {
    fx.burst('smoke', s.pose, 8, [DUST], { speed: 6, up: 1, size: 0.9, life: 0.4, height: 0.2 });
  },
  runs(fx, { c, pose }, turn) {
    if (turn % 3 === 0) fx.add('scrap', { ...over(pose, 0.3), vx: c.vx * 0.4 + fx.random(-2, 2), vy: c.vy * 0.3, vz: c.vz * 0.4 + fx.random(-2, 2), size: fx.random(0.1, 0.22), life: 0.5, color: fx.pick(BREAD) });
    if (turn % 4 === 0) fx.add('smoke', { ...over(pose, 0.2), vx: c.vx * 0.3, vy: c.vy * 0.2, vz: c.vz * 0.3, size: fx.random(0.45, 0.8), life: 0.4, color: STEAM[0] });
  },
  lands(fx, s, speed) {
    const { radius } = s.spec;
    fx.hoop(over(s.pose, 0.08), radius * 2.6, '#ffffff', 0.26);
    fx.hoop(over(s.pose, 0.1), radius * 1.9, BREAD[1], 0.4);
    fx.burst('smoke', s.pose, 10, [DUST, SMOKE], { speed: 4 + 0.5 * speed, up: 1.4, size: 1.1, life: 0.45, height: 0.15 });
    fx.burst('scrap', over(s.pose, 0.1), 8, BREAD, { speed: 6, up: 7, size: 0.24, life: 0.7 });
  },
  draw(pen, s, { since }) {
    const { pose, view, spec } = s;
    const { shapes } = pen;
    const t = clamp(since / EJECT.time, 0, 1);
    if (t < 1) {
      for (const side of [-1, 1]) {
        const far = out(t);
        const size = EJECT.size * pop(since / 0.12) * Math.min(1, 3 * (1 - t));
        const at = view.spot(pose, [side * (0.35 + EJECT.aside * far), 0.75 * spec.size.height + EJECT.up * far - 3 * t * t, -0.4 - 1.6 * t]);
        shapes.toast.add(at.x, at.y, at.z, size, size, 1.3 * size, PLAIN, 0, pose.yaw + side * (0.25 + 1.1 * far), 0.5 * t, side * 0.4 * far);
      }
    }
    const { ground, high } = columnUnder(pen, s);
    pen.ring(shapes.dashes, over(ground, 0.07), 1.25 * spec.radius, 1, rgb(FIRE[1]), clamp(1.4 - high / 7, 0.4, 1), since * 2);
  },
};

export const toaster: KitLook = {
  shot: toast,
  seed: pat,
  pool: slip,
  defense: [armor, bigArmor],
  blasts: { defense: burst },
  move: [
    sprint(
      { shape: 'flame', thick: 0.75, long: 2, out: 0.06, color: rgb(FIRE[1]) }, FIRE[0],
      [
        { kind: 'smoke', colors: STEAM, count: 8, speed: 9, up: 2, size: 1.1, life: 0.5 },
        { ...CRUMBS, count: 8, speed: 10 },
        { kind: 'flame', colors: FIRE, count: 4, speed: 9, up: 1.5, size: 0.8, life: 0.35 },
      ],
      [
        { kind: 'smoke', colors: STEAM, every: 3, speed: 6, up: 1.6, size: 0.9, life: 0.4 },
        { kind: 'scrap', colors: BREAD, every: 4, speed: 8, up: 4, size: 0.2, life: 0.5 },
        { kind: 'glint', colors: FIRE, every: 3, speed: 11, up: 3, size: 0.5, life: 0.28 },
      ],
    ),
    eject,
  ],
};
