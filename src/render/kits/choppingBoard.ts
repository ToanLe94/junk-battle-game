import { clamp } from '../../game/math';
import { ahead } from '../carView';
import { out, pop } from '../ease';
import { facing, type Point } from '../ground';
import { DUST, FIRE, GREENS, SHIELD, SOOT, SPARK, STEEL, WOOD, rgb } from '../palette';
import { WOOD as PLANK } from '../puddles';
import type { Shapes } from '../shapes';
import { bang, drawResting, drawThrown, ending, rings, strew, swell, type Bits, type ShotLook } from '../shotKit';
import {
  PLAIN, TURN, around, comes, drawExhausts, drawRim, flickers, frontOf, middleOf, over, powerOf, rises, shieldAt, sprint, struck, wideOf, type SkillLook,
} from '../skillKit';
import { dice, type PoolLook } from '../trapKit';
import type { KitLook } from './kit';

// Xe Thớt: knives, chopping boards, and whatever was just being cut on them.

const SPARKS: Bits = { kind: 'glint', colors: [SPARK, '#ffffff', FIRE[1]], count: 6, speed: 11, up: 4, size: 0.65, life: 0.3 };
const SPLINTERS: Bits = { kind: 'scrap', colors: STEEL, count: 3, speed: 8, up: 5, size: 0.16, life: 0.6 };
const CHIPS: Bits = { kind: 'scrap', colors: WOOD, count: 5, speed: 7, up: 5, size: 0.26, life: 0.8 };
const SLICES: Bits = { kind: 'scrap', colors: GREENS, count: 5, speed: 7, up: 6, size: 0.24, life: 0.8 };

const SIZE = 1.3;
/** Phóng Dao: a kitchen knife, its point ahead. */
const knife: ShotLook = {
  kick: [1.1, 1.4],
  swings: true,
  draw(shapes, at, color) {
    drawThrown(shapes, 'knife', at, SIZE, 'ahead');
    rings(shapes, at, 0.7 * SIZE, color);
  },
  rest: (shapes, at, size, yaw) => drawResting(shapes, 'knife', at, 1.5 * size, yaw, PLAIN, 0.1),
  trail(fx, { x, y, z }, tick) {
    if (tick % 4 === 0) fx.add('glint', { x, y, z, size: fx.random(0.25, 0.45), life: 0.16, color: '#ffffff' });
  },
  muzzle: bang('#ffffff', 1.4, [
    { kind: 'glint', colors: ['#ffffff', SPARK], count: 3, speed: 12, up: 2, size: 0.5, life: 0.22 },
    { kind: 'smoke', colors: [DUST], count: 1, speed: 5, size: 0.5, life: 0.25 },
  ]),
  ...ending({ light: '#ffffff', size: 1.7, bits: [SPARKS, SPLINTERS] }),
};

/** A board with two knives in it, spinning flat like a disc. */
const disc: ShotLook = {
  kick: [0, 0],
  draw(shapes, at) {
    const s = 1.25 * swell(at, 2);
    const turn = at.now * 15 + at.id;
    // On its back, its handle ahead
    shapes.board.add(at.x, at.y, at.z, s, s, 1.2 * s, PLAIN, 0, turn, -Math.PI / 2 + 0.12);
    for (const side of [-1, 1]) {
      const a = turn + side * (Math.PI / 2);
      shapes.knife.add(at.x + 0.44 * s * Math.sin(a), at.y + 0.1 * s, at.z + 0.44 * s * Math.cos(a), 0.8 * s, 0.8 * s, 0.8 * s, PLAIN, 0, a + 0.5, 0.05);
    }
    shapes.crescent.add(at.x, at.y + 0.04, at.z, 0.85 * s, 1, 0.85 * s, rgb('#ffffff'), 0.7, turn);
  },
  trail(fx, { x, y, z }, tick) {
    if (tick % 3 === 0) fx.add('scrap', { x, y, z, vx: fx.random(-2, 2), vy: fx.random(0, 2), vz: fx.random(-2, 2), size: fx.random(0.1, 0.18), life: 0.4, color: fx.pick(tick % 2 ? WOOD : GREENS) });
  },
  muzzle: bang(WOOD[0], 1.7, [
    { kind: 'scrap', colors: WOOD, count: 5, speed: 9, up: 3, size: 0.2, life: 0.5 },
    { kind: 'glint', colors: ['#ffffff'], count: 4, speed: 11, up: 3, size: 0.6, life: 0.25 },
  ]),
  ...ending({ light: WOOD[0], size: 1.8, bits: [{ kind: 'board', colors: ['#ffffff'], count: 1, speed: 6, up: 6, size: 0.8, life: 0.8 }, CHIPS, SPARKS, SLICES] }),
};

/** Seconds that the knives of the trap are up. */
const UP = 0.45;
/** Upright: its point to the sky. */
const STANDING = Math.PI / 2;

/** Bẫy Dao Nhà Bếp: a board with knives hidden in it. Their tips show, and they jump out at whoever drives over them. */
const cutter: PoolLook = {
  puddle: PLANK,
  opens(fx, at, reach, strong) {
    fx.flash(over(at, 0.5), 2.4, WOOD[0], 0.09);
    fx.hoop(over(at, 0.1), 1.15 * reach, '#ffffff', 0.3);
    fx.burst('scrap', at, 16, WOOD, { speed: 2.4 * reach, up: 8, size: 0.4, life: 0.9, height: 0.3 });
    fx.burst('scrap', at, 10, GREENS, { speed: 2 * reach, up: 8, size: 0.28, life: 0.9, height: 0.4 });
    fx.burst('knife', at, strong ? 4 : 2, ['#ffffff'], { speed: 1.8 * reach, up: 8, size: 0.9, life: 0.8, height: 0.5 });
    if (strong) fx.burst('cutlery', at, 3, ['#ffffff'], { speed: 2 * reach, up: 8, size: 0.8, life: 0.8, height: 0.5 });
  },
  tops(shapes, { id, now, reach, left, since, strong, out: after }, spot) {
    const count = strong ? 14 : 7;
    const share = Math.min(1, 2 * left);
    // All of them at once, quick as a trap, and slowly back down
    const jump = after < UP ? pop(after / 0.07) * (1 - out(clamp((after - 0.22) / (UP - 0.22), 0, 1))) : 0;
    for (let i = 0; i < count; i++) {
      const inner = i % 7 < 2;
      const at = spot((i + 0.4 * dice(id + i)) / count, reach * (inner ? 0.28 : 0.62 + 0.2 * dice(id + i + 9)));
      const s = (1.25 + 0.3 * dice(id + i + 5)) * pop((since - 0.02 * i) / 0.25) * share;
      if (s <= 0) continue;
      const turn = dice(id + i + 13) * TURN;
      // Now and then one twitches.
      const twitch = 0.05 * Math.max(0, Math.sin(now * 9 + i * 5)) * (dice(Math.floor(now * 1.3) + i) < 0.3 ? 1 : 0);
      const tip = 0.24 + twitch + 1.05 * jump;
      const lean = 0.18 * (dice(id + i + 17) - 0.5) + 0.12 * jump * Math.sin(i * 3);
      if (strong && i % 4 === 3) shapes.cutlery.add(at.x, at.y + tip - 0.42 * s, at.z, s, s, s, PLAIN, 0, turn, STANDING + lean);
      else shapes.knife.add(at.x, at.y + tip - 0.5 * s, at.z, s, s, s, PLAIN, 0, turn, STANDING + lean);
      if (jump > 0.2 && i % 2 === 0) shapes.crescent.add(at.x, at.y + 0.3, at.z, 0.9, 1, 0.9, rgb('#ffffff'), 0.9 * jump, turn, STANDING, 0, after * 14);
    }
    // What was being cut on it
    for (let i = 0; i < (strong ? 16 : 10); i++) {
      const at = spot(dice(id + i * 5), reach * Math.sqrt(dice(id + i * 5 + 2)) * 0.9);
      const s = (0.17 + 0.13 * dice(id + i)) * share;
      const hop = 0.5 * jump * dice(id + i * 3);
      shapes.scrap.add(at.x, at.y + 0.1 + hop, at.z, 1.3 * s, 0.5 * s, 1.3 * s, rgb(GREENS[i % 3]), 0, i * 2.1 + 5 * hop, 0.1 + 2 * hop);
    }
  },
  simmers(fx, spot, reach, tick) {
    if (tick % 17 === 0) fx.add('glint', { ...over(spot(fx.random(0, 1), fx.random(0.2, 0.85) * reach), 0.35), size: fx.random(0.5, 0.8), life: 0.22, color: '#ffffff' });
  },
  stabs(fx, spot, reach) {
    fx.hoop(over(spot(0, 0), 0.15), 1.1 * reach, '#ffffff', 0.22);
    for (let i = 0; i < 6; i++) {
      const at = over(spot((i + fx.random(0, 0.6)) / 6, fx.random(0.2, 0.8) * reach), 0.7);
      fx.flash(at, 0.9, SPARK, 0.07);
      fx.burst('glint', at, 2, [SPARK, '#ffffff'], { speed: 6, up: 7, size: 0.6, life: 0.28 });
    }
    fx.burst('scrap', over(spot(0, 0), 0.3), 12, GREENS, { speed: 1.8 * reach, up: 9, size: 0.3, life: 0.9 });
    fx.burst('scrap', over(spot(0, 0), 0.3), 5, WOOD, { speed: 1.8 * reach, up: 7, size: 0.22, life: 0.7 });
  },
};

const THUD = struck('#ffffff', [CHIPS, { ...SPARKS, count: 4 }], 1.6);
/** The board in front of the car: metres high, how much wider than it is by itself, and how high its middle is. */
const BOARD = { high: 2.15, wide: 1.32, up: 1.14 };

/** Khiên Thớt Xoay: a big board stands up in front of the car. */
const shield: SkillLook = {
  begins(fx, s) {
    const at = ahead(s.pose, [0, BOARD.up, shieldAt(s.spec)]);
    fx.flash(at, 2, '#ffffff', 0.07);
    fx.hoop(at, 1.9, WOOD[0], 0.28, frontOf(s.pose));
    fx.hoop(over(s.pose, 0.08), s.spec.radius * 2.2, '#ffffff', 0.25);
    fx.burst('scrap', { ...at, y: s.pose.y + 0.2 }, 8, [...WOOD, DUST], { speed: 6, up: 6, size: 0.26, life: 0.7 });
  },
  ends(fx, s) {
    const at = ahead(s.pose, [0, BOARD.up, shieldAt(s.spec)]);
    fx.hoop(at, 1.5, WOOD[0], 0.24, frontOf(s.pose));
    fx.burst('scrap', at, 6, WOOD, { speed: 5, up: 5, size: 0.3, life: 0.7 });
  },
  draw({ shapes }, { pose, spec, now }, course) {
    const grown = comes(course);
    if (grown <= 0) return;
    const hit = course.lit?.glow ?? 0;
    const at = ahead(pose, [0.06 * hit * Math.sin(now * 71), BOARD.up * grown, shieldAt(spec) - 0.3 * hit]);
    const high = BOARD.high * grown;
    // It comes up out of the ground and turns to the front; every hit makes it shake.
    const yaw = pose.yaw + 2.4 * (1 - Math.min(1, course.since / 0.22)) + 0.12 * hit * Math.sin(now * 47);
    shapes.board.add(at.x, at.y, at.z, BOARD.wide * high, high, 1.9 * high, PLAIN, hit > 0.5 ? 1 : 0, yaw, 0.1 + 0.14 * hit);
    const { yaw: a, pitch } = facing(frontOf(pose));
    shapes.hoop.add(at.x, at.y, at.z, 0.62 * high, 1, 0.62 * high, rgb(hit > 0.3 ? '#ffffff' : SHIELD), flickers(course.left) ? 0.25 : 0.75, a, pitch);
  },
  hit: THUD,
};

/** The boards that go around the car: so many, metres high, how high their middle is, how far out as a share of the width of the car, and turns a second. */
const MILL = { boards: 5, high: 1.45, up: 0.95, far: 0.62, spin: 0.9 };
/** With an item: boards on all sides, and the knives on them never stop. */
const mill: SkillLook = {
  begins(fx, s) {
    rises(fx, s, 0.8 * wideOf(s.spec), WOOD[0], [
      { ...CHIPS, count: 12 },
      { ...SPARKS, count: 10, speed: 13 },
    ]);
  },
  ends(fx, s) {
    fx.burst('board', middleOf(s), 3, ['#ffffff'], { speed: 7, up: 7, size: 1, life: 0.9 });
    fx.burst('scrap', middleOf(s), 10, WOOD, { speed: 8, up: 6, size: 0.3, life: 0.8 });
  },
  runs(fx, { c, pose, spec, now }, turn) {
    if (turn % 3) return;
    const k = (turn / 3) % MILL.boards;
    const at = around(pose, k / MILL.boards + now * MILL.spin, 1.12 * MILL.far * wideOf(spec), fx.random(0.5, 1.4));
    fx.add('glint', { ...at, vx: c.vx * 0.7 + fx.random(-4, 4), vy: fx.random(0, 4), vz: c.vz * 0.7 + fx.random(-4, 4), size: fx.random(0.35, 0.65), life: 0.24, color: fx.pick([SPARK, '#ffffff']) });
  },
  draw(pen, s, course) {
    const { pose, spec, now } = s;
    const { shapes } = pen;
    const grown = comes(course, 0.22);
    if (grown <= 0) return;
    const hit = course.lit?.glow ?? 0;
    const r = MILL.far * wideOf(spec) * grown;
    const dim = flickers(course.left) ? 0.3 : 0.75;
    const high = MILL.high * grown;
    for (let i = 0; i < MILL.boards; i++) {
      const turn = i / MILL.boards + now * MILL.spin;
      const near = 0.5 + 0.5 * Math.cos(turn * TURN - (course.lit?.turn ?? 0));
      const at = around(pose, turn, r - 0.2 * hit * near, MILL.up);
      const yaw = pose.yaw + turn * TURN;
      shapes.board.add(at.x, at.y, at.z, 1.15 * high, high, 1.3 * high, PLAIN, hit * near > 0.5 ? 1 : 0, yaw, 0.08);
      // Two knives on each, their points outwards, whirling like a propeller
      const face = around(pose, turn, r + 0.18, MILL.up);
      const { yaw: a, pitch } = facing({ x: Math.sin(yaw), y: 0, z: Math.cos(yaw) });
      for (const side of [0, 1]) {
        const spin = now * 13 + side * Math.PI;
        const [aside, up] = [0.36 * Math.sin(spin), 0.36 * Math.cos(spin)];
        shapes.knife.add(face.x + aside * Math.cos(yaw), face.y - up, face.z - aside * Math.sin(yaw), 1.05 * grown, 1.05 * grown, 1.05 * grown, PLAIN, 0, a, pitch, spin);
      }
      shapes.crescent.add(face.x, face.y, face.z, 0.92 * grown, 1, 0.92 * grown, rgb('#ffffff'), dim, a, pitch, 0, now * -13);
    }
    // The way they cut through the air around the car
    for (let i = 0; i < 3; i++) shapes.crescent.add(pose.x, pose.y + 0.55 + 0.4 * i, pose.z, 1.2 * r, 1, 1.2 * r, rgb(i % 2 ? WOOD[0] : '#ffffff'), 0.5 * dim, pose.yaw + now * (6 + i) + i * 2.1);
    drawRim(pen, s, 1.22 * r, rgb(hit > 0.4 ? '#ffffff' : WOOD[0]), 0.45, course.left);
  },
  hit(fx, s, at, way) {
    THUD(fx, s, at, way);
    fx.slash(at, 1.5, '#ffffff', 0.2, way);
  },
};

const BLAZE = { shape: 'flame', thick: 0.95, long: 2.7, out: 0.06, color: rgb(FIRE[2]) } as const;
const EMBERS = [
  { kind: 'glint', colors: FIRE, every: 2, speed: 12, up: 3, size: 0.55, life: 0.3 },
  { kind: 'smoke', colors: [SOOT, DUST], every: 5, speed: 6, up: 1.4, size: 0.85, life: 0.36 },
] as const;
const engine = sprint(BLAZE, FIRE[1], [
  { kind: 'flame', colors: FIRE, count: 9, speed: 11, up: 1.5, size: 1.1, life: 0.4 },
  { kind: 'smoke', colors: [SOOT, DUST], count: 5, speed: 7, up: 2, size: 1.1, life: 0.5 },
  { ...SPARKS, count: 6 },
], EMBERS);

/** The knives that stick out of both sides of the car while it is off: how many on each, metres long, and how high. */
const WINGS = { count: 3, long: 1.9, up: 0.85 };
/** One side of them. `open` goes from 0, folded back along the car, to 1. */
function drawWing(shapes: Shapes, at: (aside: number, up: number, along: number) => Point, yaw: number, side: number, wide: number, open: number, now: number): void {
  for (let i = 0; i < WINGS.count; i++) {
    const a = side * (0.5 + 0.75 * open + 0.16 * i + 0.03 * Math.sin(now * 31 + i));
    const root = at(side * (wide / 2 - 0.1), WINGS.up + 0.05 * i, 0.55 - 0.5 * i);
    const long = WINGS.long * open;
    const way = yaw + a;
    shapes.knife.add(root.x + 0.4 * long * Math.sin(way), root.y, root.z + 0.4 * long * Math.cos(way), 1.1 * long, long, long, PLAIN, 0, way, 0.03, side * 0.2);
  }
}

/** Lao Tới Bằng Dao: knives open on both sides, and cut through the air. */
const dash: SkillLook = {
  ...engine,
  draw(pen, s, course) {
    engine.draw(pen, s, course);
    const { pose, spec, now, view } = s;
    const open = powerOf(course, 0.22, 0.2);
    if (open <= 0) return;
    for (const side of [-1, 1]) {
      drawWing(pen.shapes, (x, y, z) => view.spot(pose, [x, y, z]), pose.yaw, side, spec.size.width, open, now);
      // Air that the edge has cut, on its way back
      for (let i = 0; i < 2; i++) {
        const t = (now * 3.2 + i / 2 + (side > 0 ? 0.25 : 0)) % 1;
        const at = view.spot(pose, [side * (0.5 * spec.size.width + 1), 0.95, 0.4 - 3.2 * t]);
        pen.shapes.crescent.add(at.x, at.y, at.z, 1.1, 1, 1.5, rgb(i ? FIRE[0] : '#ffffff'), 0.85 * (1 - t) * Math.min(1, open), pose.yaw + side * 0.75, 0.04, side * 0.3);
      }
    }
  },
};

/** The knife that the car turns into: times the size of the one it throws with Nộ Cấp 1, and how high its middle is. */
const GIANT = { size: 1.5, up: 1.25 };
/** With an item the car is a giant knife that flies ahead (carView.ts hides the rest of it), and leaves cuts in the air. */
const blade: SkillLook = {
  begins(fx, s) {
    s.view.kick(0, 5);
    fx.flash(middleOf(s), 3.8, '#ffffff', 0.09);
    fx.hoop(over(s.pose, 0.08), s.spec.radius * 3, '#ffffff', 0.32);
    fx.slash(middleOf(s), 3, '#ffffff', 0.28, { x: 0, y: 1, z: 0 });
    strew(fx, middleOf(s), frontOf(s.pose), [{ ...SPARKS, count: 14, speed: 15 }, { ...SPLINTERS, count: 6 }]);
  },
  ends(fx, s) {
    fx.flash(middleOf(s), 2.8, '#ffffff', 0.08);
    fx.glints(middleOf(s), 9, ['#ffffff', SPARK], { reach: 2.2, size: 0.9, life: 0.35 });
  },
  runs(fx, { c, pose }, turn) {
    // Its edge scrapes over the ground.
    const at = around(pose, 0.5, 0.6, 0.15);
    fx.add('glint', { ...at, vx: c.vx * 0.35 + fx.random(-5, 5), vy: fx.random(2, 7), vz: c.vz * 0.35 + fx.random(-5, 5), size: fx.random(0.4, 0.75), life: 0.32, color: fx.pick([SPARK, '#ffffff', FIRE[1]]) });
    if (turn % 4 === 0) fx.add('smoke', { ...at, vx: c.vx * 0.2, vy: 0.8, vz: c.vz * 0.2, size: fx.random(0.6, 1), life: 0.35, color: DUST });
    // And what it leaves behind: cuts that hang in the air, now from the left and now from the right
    if (turn % 5 === 0) {
      const side = turn % 10 ? 1 : -1;
      const way = pose.yaw + Math.PI / 2;
      fx.slash(around(pose, 0.5, 0.8, 1.1), 2.1, side > 0 ? '#ffffff' : SPARK, 0.36, { x: 0.8 * side * Math.sin(way), y: 0.6, z: 0.8 * side * Math.cos(way) });
    }
  },
  draw(pen, s, course) {
    const { pose, now, view } = s;
    const size = GIANT.size * comes(course, 0.14, 0.08);
    if (size <= 0) return;
    drawExhausts(pen, s, BLAZE, powerOf(course));
    const at = view.spot(pose, [0, GIANT.up + 0.05 * Math.sin(now * 23), 0.3]);
    pen.shapes.things.choppingBoard.add(at.x, at.y, at.z, size, size, size, PLAIN, 1, pose.yaw, 0.05, 0.06 * Math.sin(now * 19));
    // The air parts at its point.
    for (const side of [-1, 1]) {
      const edge = view.spot(pose, [side * 0.75, GIANT.up, 1.5]);
      pen.shapes.crescent.add(edge.x, edge.y, edge.z, 1.7, 1, 2.6, rgb('#ffffff'), 0.7 + 0.2 * Math.sin(now * 37 + side), pose.yaw + side * 0.62, 0, side * 0.75);
    }
    pen.ring(pen.shapes.dashes, over(pose, 0.08), 2.1, 1, rgb(view.color), 0.95, now * 6);
  },
};

export const choppingBoard: KitLook = {
  shot: knife,
  seed: disc,
  pool: cutter,
  defense: [shield, mill],
  move: [dash, blade],
  slams(fx, at, way) {
    const across = { x: -way.z, y: 0.5, z: way.x };
    fx.flash(at, 4.6, '#ffffff', 0.09);
    fx.slash(at, 3.4, '#ffffff', 0.3, across);
    fx.slash(at, 2.6, SPARK, 0.36, { x: way.z, y: 0.7, z: -way.x });
    fx.hoop(at, 2.8, SPARK, 0.28, way);
    fx.spray('glint', at, way, 14, [SPARK, '#ffffff', FIRE[1]], { speed: 17, up: 6, size: 0.8, life: 0.4 });
    fx.spray('scrap', at, way, 7, STEEL, { speed: 11, up: 7, size: 0.26, life: 0.9 });
  },
};
