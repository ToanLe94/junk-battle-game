import { clamp, wrapAngle } from '../../game/math';
import { ahead } from '../carView';
import { out, pop } from '../ease';
import { BREAD, BUTTER, DUST, FIRE, GOLD, SMOKE, SPARK, STEAM, rgb } from '../palette';
import { BUTTER as SPREAD } from '../puddles';
import { back, bang, drawResting, drawThrown, ending, rings, type Bits, type ShotLook } from '../shotKit';
import {
  PLAIN, TURN, WARNING, around, backOf, columnUnder, comes, drawRim, middleOf, over, rises, shieldIn, sprint, struck, tailOf, wideOf, type SkillLook,
} from '../skillKit';
import { dice, type PoolLook } from '../trapKit';
import type { KitLook } from './kit';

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

/** The four giant crusts: how far from the middle of the car, in shares of it, metres high, and how far one jumps out when it is hit. */
const CRUSTS = { far: 0.68, size: 2.5, up: 1.2, jump: 1 };
/** With an item: giant crusts with nothing in them, so that the driver sees the road. Whichever is hit springs out, and the shot flies back. */
const bigArmor: SkillLook = {
  begins(fx, s) {
    rises(fx, s, 0.8 * wideOf(s.spec), GOLD, [
      { ...CRUMBS, count: 14, size: 0.3 },
      { kind: 'glint', colors: [GOLD, '#ffffff'], count: 8, speed: 12, up: 4, size: 0.9, life: 0.4 },
    ]);
  },
  ends(fx, s) {
    fx.burst('scrap', over(s.pose, 1), 20, BREAD, { speed: 9, up: 7, size: 0.4, life: 1 });
    fx.hoop(over(s.pose, 0.1), 0.9 * wideOf(s.spec), GOLD, 0.35);
  },
  draw(pen, s, course) {
    const { pose, spec, now } = s;
    const { lit } = course;
    for (let i = 0; i < 4; i++) {
      const grown = pop((course.since - 0.04 * i) / 0.22) * Math.min(1, Math.max(0, course.left / 0.12));
      if (grown <= 0) continue;
      const turn = i / 4;
      // Out it goes like a spring, and swings back.
      const near = lit ? Math.max(0, 1 - Math.abs(wrapAngle(turn * TURN - lit.turn)) / 1.1) : 0;
      const jump = lit ? CRUSTS.jump * near * lit.glow * Math.cos(9 * (1 - lit.glow)) : 0;
      const far = CRUSTS.far * (i % 2 ? spec.size.width : spec.size.length) + 0.15 + jump;
      const size = CRUSTS.size * grown * (1 + 0.12 * near * (lit?.glow ?? 0));
      const at = around(pose, turn, far, CRUSTS.up + 0.04 * Math.sin(now * 5 + i * 2));
      pen.shapes.crust.add(at.x, at.y, at.z, size, size, 1.5 * size, near > 0.4 && lit!.glow > 0.4 ? [1.4, 1.25, 0.9] : PLAIN, 0, pose.yaw + turn * TURN, -0.08 - 0.25 * jump);
    }
    drawRim(pen, s, 0.72 * wideOf(spec) * comes(course), rgb(GOLD), 0.7, course.left);
  },
  hit(fx, s, at, way) {
    CRUNCH(fx, s, at, way);
    fx.flash(at, 2.4, GOLD, 0.1);
    fx.hoop(at, 2.1, GOLD, 0.28, way);
  },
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
