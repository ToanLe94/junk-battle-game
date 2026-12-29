import { drawGusts, fling, type ConeLook } from '../coneKit';
import { facing } from '../ground';
import { FOAM, FRUIT, SPARK, STEEL, rgb } from '../palette';
import { WHIRL } from '../puddles';
import type { Shapes } from '../shapes';
import { bang, drawThrown, ending, nth, rings, swell, type Bits, type ShotLook } from '../shotKit';
import {
  PLAIN, TURN, around, boom, comes, drawExhausts, drawRim, flickers, leaves, middleOf, over, powerOf, rises, shieldIn, sprint, struck, wideOf,
  type Exhaust, type SkillLook, type Wake,
} from '../skillKit';
import { dice, type PoolLook } from '../trapKit';
import type { KitLook } from './kit';

// Xe Máy Xay Sinh Tố: fruit, blades, and a whirl that pulls everything in.

/** What it fires, in turns, and the juice that is in each. */
const FRUITS = ['banana', 'strawberry', 'apple'] as const;
const JUICE = { banana: ['#ffe27a', FRUIT[1], '#fff3c4'], strawberry: [FRUIT[0], '#ff9dbd', FRUIT[2]], apple: ['#ff7a5c', '#ffe9c4', FRUIT[2]] };
const fruitOf = (n: number): (typeof FRUITS)[number] => FRUITS[n % FRUITS.length];
const fruitIn = (id: number) => fruitOf(nth(id));

const SIZE = 1;
/** Pháo Trái Cây: now a banana, now a strawberry, now an apple. */
const fruit: ShotLook = {
  kick: [0.4, 0.4],
  stain: FRUIT[0],
  draw(shapes, at, color) {
    drawThrown(shapes, fruitIn(at.id), at, SIZE, 'tumble');
    rings(shapes, at, 0.9 * SIZE, color);
  },
  trail(fx, { x, y, z, id }, tick) {
    if (tick % 4 === 0) fx.add('drop', { x, y, z, vx: fx.random(-1, 1), vy: fx.random(-1, 1), vz: fx.random(-1, 1), size: fx.random(0.14, 0.26), life: 0.32, color: fx.pick(JUICE[fruitIn(id)]) });
  },
  muzzle: bang('#ffd9e6', 1.05, [{ kind: 'drop', colors: FRUIT, count: 2, speed: 9, up: 2.5, size: 0.24, life: 0.3 }]),
  ...ending((id) => {
    const juice = JUICE[fruitIn(id)];
    return {
      light: juice[0], size: 1.4, blot: juice[0],
      bits: [
        { kind: 'drop', colors: juice, count: 6, speed: 7.5, up: 4, size: 0.38, life: 0.55, stain: 0.34 },
        { kind: 'scrap', colors: juice, count: 2, speed: 7, up: 5, size: 0.18, life: 0.6 },
      ],
    };
  }),
};

/** Bão Trái Cây: a storm of fruit and juice. */
const hurricane: ConeLook = {
  begins(fx, at, s) {
    s.view.kick(1.2, 3);
    fx.flash(at, 2.6, '#ffd9e6', 0.09);
    fx.hoop(at, 2.3, FRUIT[0], 0.3, at.way);
    fx.spray('drop', at, at.way, 12, FRUIT, { speed: 14, up: 4, size: 0.5, life: 0.6 });
    for (const kind of FRUITS) fx.spray(kind, at, at.way, 2, ['#ffffff'], { speed: 16, up: 4, size: 0.8, life: 0.7 });
  },
  runs(fx, at, s, turn) {
    s.view.kick(0.25, 0.2);
    if (turn % 2 === 0) fling(fx, at, fx.pick(FRUITS), ['#ffffff'], 0.95, 0.55, { from: 0.06 });
    fling(fx, at, 'drop', FRUIT, 0.5, 0.5, { from: 0.12 });
    if (turn % 4 === 0) fling(fx, at, 'smoke', ['#ffd9e6', '#fff0c4'], 1.1, 0.5, { from: 0.4, far: 0.7 });
  },
  draw(pen, at, { now }) {
    drawGusts(pen, at, now, { shape: 'gale', colors: [FRUIT[0], FRUIT[1], FRUIT[3]], count: 6, time: 0.55, spin: 1.2 });
    drawGusts(pen, at, now + 0.2, { shape: 'gale', colors: ['#ffffff', '#ffd9e6'], count: 3, time: 0.42, wide: 0.5, spin: 1.8 });
  },
};

/** A small whirl that bores through the air, with a strawberry in it. */
const twist: ShotLook = {
  kick: [0, 0],
  draw(shapes, at) {
    const s = 0.62 * swell(at, 2);
    const { yaw, pitch } = facing({ x: -Math.sin(at.yaw) * Math.cos(at.pitch), y: -Math.sin(at.pitch), z: -Math.cos(at.yaw) * Math.cos(at.pitch) });
    const long = Math.min(1.7, 0.5 + at.flown);
    shapes.whirl.add(at.x, at.y, at.z, s, long, s, rgb(FRUIT[0]), 1, yaw, pitch, at.now * 16);
    shapes.whirl.add(at.x, at.y, at.z, 1.35 * s, 0.7 * long, 1.35 * s, rgb('#ffffff'), 0.8, yaw, pitch, at.now * 12 + 1);
    shapes.strawberry.add(at.x, at.y, at.z, 0.7, 0.7, 0.7, PLAIN, 0, at.now * 9, at.now * 7);
  },
  trail(fx, { x, y, z }, tick) {
    if (tick % 2 === 0) fx.add('drop', { x, y, z, vx: fx.random(-2, 2), vy: fx.random(-1, 2), vz: fx.random(-2, 2), size: fx.random(0.18, 0.32), life: 0.4, color: fx.pick(FRUIT) });
  },
  muzzle: bang(FRUIT[0], 1.7, [{ kind: 'drop', colors: FRUIT, count: 7, speed: 9, up: 3, size: 0.36, life: 0.45 }]),
  ...ending({ light: FRUIT[0], size: 1.7, blot: FRUIT[0], bits: [{ kind: 'drop', colors: FRUIT, count: 9, speed: 7, up: 4, size: 0.42, life: 0.6, stain: 0.36 }] }),
};

/** Fruit on its way around a middle: `turn` times around, `far` metres out. */
function circling(shapes: Shapes, kind: number, x: number, y: number, z: number, size: number, turn: number): void {
  shapes[fruitOf(kind)].add(x, y, z, size, size, size, PLAIN, 0, turn * 3, turn * 2);
}

/** Bẫy Lốc Xoáy: a whirlpool on the ground with a whirlwind over it. Fruit runs inwards, faster and faster. */
const vortex: PoolLook = {
  puddle: WHIRL,
  opens(fx, at, reach) {
    // It starts to turn
    [FRUIT[1], '#ffffff', FRUIT[0]].forEach((color, i) => fx.slash(over(at, 0.2 + 0.12 * i), reach * (1.05 - 0.25 * i), color, 0.5, { x: 0, y: 1, z: 0 }));
    fx.hoop(over(at, 0.1), 1.15 * reach, '#ffffff', 0.3);
    fx.hoop(over(at, 0.13), reach, FRUIT[0], 0.5);
    fx.burst('drop', at, 16, FRUIT, { speed: 2 * reach, up: 6, size: 0.48, life: 0.7, height: 0.3, stain: 0.34 });
    for (const kind of FRUITS) fx.burst(kind, at, 1, ['#ffffff'], { speed: 1.2 * reach, up: 7, size: 0.8, life: 0.8, height: 0.4 });
  },
  tops(shapes, { id, x, y, z, now, reach, left, since, strong }, spot) {
    const share = Math.min(1, 3 * left) * Math.min(1, since / 0.3);
    // The funnel, narrow at the ground: it is see-through, and no higher than a car.
    const high = strong ? 2.6 : 2;
    shapes.whirl.add(x, y + 0.05, z, 0.3 * reach * share, high * share, 0.3 * reach * share, rgb(FRUIT[0]), 0.85, now * 13);
    shapes.whirl.add(x, y + 0.05, z, 0.52 * reach * share, 0.7 * high * share, 0.52 * reach * share, rgb('#ffffff'), 0.65, now * 9 + 2);
    if (strong) shapes.whirl.add(x, y + 0.05, z, 0.78 * reach * share, 0.5 * high * share, 0.78 * reach * share, rgb(FRUIT[1]), 0.6, now * 6 + 4);
    const count = strong ? 9 : 6;
    for (let i = 0; i < count; i++) {
      const t = (now * (strong ? 0.55 : 0.45) + i / count) % 1; // from the rim to the middle
      const far = reach * (0.95 - 0.8 * t);
      const turn = dice(id + i) + now * 0.35 + 1.4 * t ** 2;
      const at = spot(turn, far);
      const s = 0.85 * Math.min(1, 6 * t, 5 * (1 - t)) * share;
      if (s > 0.03) circling(shapes, i, at.x, at.y + 0.35 + 1.1 * t ** 2, at.z, s, now + i);
    }
  },
  simmers(fx, spot, reach, tick) {
    if (tick % 2) return;
    // The wind that pulls: streaks that run to the middle
    const turn = fx.random(0, 1);
    const [from, to] = [spot(turn, reach * fx.random(0.8, 1.25)), spot(turn + 0.12, 0.2 * reach)];
    fx.add('glint', { ...over(from, fx.random(0.2, 0.9)), vx: 4 * (to.x - from.x), vy: 0.4, vz: 4 * (to.z - from.z), size: fx.random(0.4, 0.75), life: 0.36, color: fx.pick(['#ffffff', FRUIT[0], FRUIT[1]]) });
  },
};

const CHOP = struck(SPARK, [
  { kind: 'glint', colors: [SPARK, '#ffffff'], count: 5, speed: 11, up: 4, size: 0.62, life: 0.28 },
  { kind: 'scrap', colors: STEEL, count: 2, speed: 8, up: 4, size: 0.14, life: 0.5 },
]);

/** Blades that go around the car: so many in each ring, and how high and how fast each ring is. */
const RINGS: [up: number, share: number, speed: number][] = [[0.55, 1, 8], [1.25, 0.94, -9.5]];
/** Khiên Lưỡi Dao Xoay: two rings of blades. */
const blades: SkillLook = {
  begins(fx, s) {
    rises(fx, s, 1.9 * s.spec.radius, STEEL[0], [
      { kind: 'glint', colors: ['#ffffff', SPARK], count: 10, speed: 13, up: 4, size: 0.8, life: 0.35 },
      { kind: 'drop', colors: FRUIT, count: 6, speed: 7, up: 4, size: 0.34, life: 0.5 },
    ]);
  },
  ends(fx, s) {
    fx.glints(middleOf(s), 8, ['#ffffff', STEEL[0]], { reach: 0.7 * wideOf(s.spec), size: 0.9, life: 0.35 });
    fx.hoop(over(s.pose, 0.1), 0.8 * wideOf(s.spec), STEEL[0], 0.3);
  },
  draw(pen, s, course) {
    const { pose, spec, now } = s;
    const { shapes } = pen;
    const grown = comes(course, 0.18);
    if (grown <= 0) return;
    const r = 0.58 * wideOf(spec) * grown * (1 + 0.06 * (course.lit?.glow ?? 0));
    const dim = flickers(course.left) ? 0.35 : 0.8;
    RINGS.forEach(([up, share, speed], k) => {
      for (let i = 0; i < 4; i++) {
        const turn = i / 4 + (now * speed) / TURN + k * 0.13;
        const at = around(pose, turn, r * share, up);
        const yaw = pose.yaw + turn * TURN;
        const side = Math.sign(speed);
        // Set at an angle like those of a fan, or there is only an edge to see from the side. Those that go the other way lie upside down.
        shapes.blade.add(at.x, at.y, at.z, 1.5, 1.5, 1.5, PLAIN, 1, yaw + (side * Math.PI) / 2, -0.5, side > 0 ? 0 : Math.PI);
        shapes.crescent.add(pose.x, pose.y + up, pose.z, 1.12 * r * share, 1, 1.12 * r * share, rgb(i % 2 ? STEEL[0] : '#ffffff'), 0.6 * dim, yaw - side * 0.75);
      }
    });
    drawRim(pen, s, 1.08 * r, rgb(STEEL[0]), 0.4, course.left);
  },
  hit: CHOP,
};

/** With an item a tornado of smoothie. It grinds up whatever flies in, and whoever comes too close. */
const smoothie: SkillLook = {
  begins(fx, s) {
    const r = shieldIn(s).radius ?? 4;
    rises(fx, s, r, FRUIT[0], [
      { kind: 'drop', colors: FRUIT, count: 22, speed: 12, up: 7, size: 0.55, life: 0.7, stain: 0.4 },
      { kind: 'smoke', colors: ['#ffd9e6', '#fff0c4'], count: 7, speed: 10, up: 1.5, size: 1.2, life: 0.5 },
    ]);
    fx.splash(s.pose, 0.8 * r, 1.8, FRUIT[0], 0.6);
  },
  ends(fx, s) {
    const r = shieldIn(s).radius ?? 4;
    fx.hoop(over(s.pose, 0.08), r, FRUIT[0], 0.4);
    fx.burst('drop', s.pose, 18, FRUIT, { speed: 9, up: 4, size: 0.5, life: 0.6, height: 0.6, stain: 0.4 });
  },
  runs(fx, s, turn) {
    const r = shieldIn(s).radius ?? 4;
    const a = turn * 0.8;
    const v = fx.random(5, 9);
    fx.add('drop', {
      x: s.pose.x + 0.9 * r * Math.sin(a), y: s.pose.y + fx.random(0.2, 1.4), z: s.pose.z + 0.9 * r * Math.cos(a), vx: s.c.vx * 0.7 + Math.cos(a) * v, vy: fx.random(0.5, 3), vz: s.c.vz * 0.7 - Math.sin(a) * v,
      size: fx.random(0.28, 0.5), life: 0.5, color: fx.pick(FRUIT), stain: turn % 12 === 0 ? 0.36 : 0,
    });
  },
  draw(pen, s, course) {
    const { pose, now } = s;
    const { shapes } = pen;
    const r = (shieldIn(s).radius ?? 4) * comes(course, 0.3) * (1 + 0.03 * (course.lit?.glow ?? 0));
    if (r <= 0) return;
    const solid = flickers(course.left) ? 0.35 : 0.9;
    // Low at its edge, where it must not hide the road, and higher close to the car
    shapes.whirl.add(pose.x, pose.y + 0.05, pose.z, 0.96 * r, 1.2, 0.96 * r, rgb(FRUIT[0]), solid, now * 8);
    shapes.whirl.add(pose.x, pose.y + 0.1, pose.z, 0.8 * r, 1.6, 0.8 * r, rgb(FRUIT[1]), 0.85 * solid, now * 10 + 1);
    shapes.whirl.add(pose.x, pose.y + 0.1, pose.z, 0.6 * r, 1.9, 0.6 * r, rgb('#ffffff'), 0.7 * solid, now * 12 + 2);
    for (let i = 0; i < 6; i++) {
      const turn = now * 1.3 + i / 6;
      const at = around(pose, turn, r * (0.72 + 0.14 * (i % 2)), 0.6 + 0.35 * Math.sin(now * 4 + i * 2));
      circling(shapes, i, at.x, at.y, at.z, 0.8 * comes(course, 0.3), now + i);
    }
    drawRim(pen, s, r, rgb(course.lit && course.lit.glow > 0.4 ? '#ffffff' : FRUIT[0]), 0.6, course.left);
  },
  // Ground up: nothing but juice is left of it.
  hit(fx, s, at, way) {
    CHOP(fx, s, at, way);
    fx.spray('drop', at, way, 9, FRUIT, { speed: 9, up: 5, size: 0.45, life: 0.6, stain: 0.34 });
    fx.spray('smoke', at, way, 3, ['#ffd9e6', FOAM[1]], { speed: 5, up: 1.5, size: 0.8, life: 0.35 });
  },
};

const PULP: Exhaust = { shape: 'flame', thick: 0.8, long: 2.1, out: 0.08, color: rgb(FRUIT[0]) };
const DRIPS: Wake[] = [
  { kind: 'drop', colors: FRUIT, every: 2, speed: 10, up: 3.5, size: 0.42, life: 0.55 },
  { kind: 'drop', colors: FRUIT, every: 8, speed: 7, up: 3, size: 0.45, life: 0.55, stain: 0.36 },
];
const motor = sprint(PULP, FRUIT[1], [
  { kind: 'drop', colors: FRUIT, count: 16, speed: 12, up: 5, size: 0.48, life: 0.7, stain: 0.36 },
  { kind: 'smoke', colors: ['#ffd9e6'], count: 5, speed: 7, up: 1.5, size: 1, life: 0.45 },
], DRIPS);

/** A whirl at the tail, lying on its side: the motor of the blender runs as fast as it can. */
const turbo: SkillLook = {
  ...motor,
  draw(pen, s, course) {
    motor.draw(pen, s, course);
    const power = powerOf(course);
    const { yaw, pitch } = facing({ x: -Math.sin(s.pose.yaw), y: 0.04, z: -Math.cos(s.pose.yaw) });
    const tail = around(s.pose, 0.5, 0.46 * s.spec.size.length, 0.95);
    pen.shapes.whirl.add(tail.x, tail.y, tail.z, 0.75 * power, 2.6 * power, 0.75 * power, rgb('#ffffff'), 0.85, yaw, pitch, s.now * 16);
    pen.shapes.whirl.add(tail.x, tail.y, tail.z, 1.05 * power, 1.7 * power, 1.05 * power, rgb(FRUIT[1]), 0.75, yaw, pitch, s.now * 12 + 1);
  },
};

/** With an item the car spins in a tornado of fruit (carView.ts turns it). */
const tornado: SkillLook = {
  begins(fx, s) {
    s.view.kick(0, 5);
    fx.splash(s.pose, s.spec.radius * 1.7, 1.9, FRUIT[0], 0.55);
    fx.hoop(over(s.pose, 0.08), s.spec.radius * 3, '#ffffff', 0.32);
    fx.burst('drop', s.pose, 18, FRUIT, { speed: 9, up: 6, size: 0.5, life: 0.7, height: 0.5, stain: 0.36 });
    for (const kind of FRUITS) fx.burst(kind, middleOf(s), 2, ['#ffffff'], { speed: 8, up: 6, size: 0.8, life: 0.8 });
  },
  ends(fx, s) {
    fx.hoop(over(s.pose, 0.08), s.spec.radius * 2.4, FRUIT[0], 0.35);
    fx.burst('drop', middleOf(s), 14, FRUIT, { speed: 8, up: 3, size: 0.45, life: 0.6, stain: 0.36 });
  },
  runs(fx, s, turn) {
    leaves(fx, s, turn, DRIPS);
    const a = turn * 0.9;
    const v = fx.random(6, 10);
    const r = 1.1 * s.spec.radius;
    if (turn % 2 === 0) {
      fx.add('drop', {
        x: s.pose.x + r * Math.sin(a), y: s.pose.y + fx.random(0.3, 1.8), z: s.pose.z + r * Math.cos(a), vx: s.c.vx * 0.6 + Math.cos(a) * v, vy: fx.random(0.5, 3), vz: s.c.vz * 0.6 - Math.sin(a) * v,
        size: fx.random(0.3, 0.5), life: 0.5, color: fx.pick(FRUIT),
      });
    }
  },
  draw(pen, s, course) {
    const { pose, spec, now, view } = s;
    const { shapes } = pen;
    drawExhausts(pen, s, PULP, powerOf(course));
    const up = comes(course, 0.2, 0.15);
    if (up <= 0) return;
    const r = 0.5 * wideOf(spec) + 0.3;
    shapes.whirl.add(pose.x, pose.y + 0.05, pose.z, 1.25 * r * up, 1.5 * up, 1.25 * r * up, rgb(FRUIT[0]), 0.95, now * 15);
    shapes.whirl.add(pose.x, pose.y + 0.6, pose.z, 1.1 * r * up, 1.7 * up, 1.1 * r * up, rgb(FRUIT[1]), 0.8, now * 12 + 1);
    shapes.whirl.add(pose.x, pose.y + 0.3, pose.z, 1.5 * r * up, 0.9 * up, 1.5 * r * up, rgb('#ffffff'), 0.6, now * 17 + 2);
    for (let i = 0; i < 6; i++) {
      const at = around(pose, now * 2.2 + i / 6, 1.35 * r * up, 0.5 + 0.28 * i);
      circling(shapes, i, at.x, at.y, at.z, 0.85 * up, now + i);
    }
    const ground = pen.floor({ x: pose.x, y: pose.y + 0.5, z: pose.z }) + 0.07;
    for (let i = 0; i < 3; i++) shapes.crescent.add(pose.x, ground, pose.z, 1.4 * r * up, 1, 1.4 * r * up, rgb(FRUIT[i % 2]), 0.85, now * 12 + (i / 3) * TURN);
    pen.ring(shapes.dashes, over(pose, 0.1), 1.45 * r * up, 1, rgb(view.color), 0.9, now * 9);
  },
};

const SMOOTHIE: Bits[] = [
  { kind: 'drop', colors: FRUIT, count: 34, speed: 12, up: 11, size: 0.7, life: 0.95, stain: 0.55 },
  { kind: 'smoke', colors: ['#ffd9e6', '#fff0c4'], count: 9, speed: 9, up: 4, size: 1.6, life: 0.6 },
  ...FRUITS.map((kind): Bits => ({ kind, colors: ['#ffffff'], count: 3, speed: 9, up: 10, size: 0.9, life: 1.2 })),
];

export const blender: KitLook = {
  shot: fruit,
  cone: hurricane,
  seed: twist,
  pool: vortex,
  defense: [blades, smoothie],
  move: [turbo, tornado],
  blasts: {
    // The whirlwind flies apart, and everything in it.
    trap(fx, at, reach) {
      boom(fx, at, reach, FRUIT[0], FRUIT[1], SMOOTHIE);
      fx.splash({ ...at, y: fx.floor(at) }, 0.6 * reach, 3, FRUIT[0], 0.65);
    },
  },
  slams(fx, at, way) {
    fx.flash(at, 4.2, '#ffd9e6', 0.09);
    fx.hoop(at, 3, '#ffffff', 0.25, way);
    fx.hoop(at, 2.1, FRUIT[0], 0.4, way);
    fx.spray('drop', at, way, 18, FRUIT, { speed: 13, up: 6, size: 0.52, life: 0.8, stain: 0.42 });
    fx.burst('star', at, 5, [SPARK, '#ffffff'], { speed: 9, up: 6, size: 0.75, life: 0.28 });
  },
};
