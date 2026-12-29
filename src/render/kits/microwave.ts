import { clamp } from '../../game/math';
import { ahead } from '../carView';
import { drawGusts, fling, type ConeLook } from '../coneKit';
import { pop } from '../ease';
import { facing } from '../ground';
import { FIRE, SHIELD, SMOKE, SOOT, SPARK, STEEL, WAVES, rgb } from '../palette';
import { HEAT } from '../puddles';
import { back, bang, drawOrb, ending, rings, type Bits, type ShotLook } from '../shotKit';
import {
  PLAIN, around, boom, comes, drawExhausts, drawRim, flickers, frontOf, leaves, middleOf, over, powerOf, rises, shieldAt, shieldIn, sprint, struck,
  type Exhaust, type SkillLook, type Wake,
} from '../skillKit';
import { dice, type PoolLook } from '../trapKit';
import type { KitLook } from './kit';

// Xe Microwave: waves, heat, and things that blow up.

const HOT_BITS: Bits[] = [
  { kind: 'glint', colors: WAVES, count: 4, speed: 9, up: 3, size: 0.6, life: 0.28 },
  { kind: 'smoke', colors: [WAVES[0], SMOKE], count: 2, speed: 3, up: 1, size: 0.5, life: 0.25 },
];

/** Pháo Vi Sóng: a small bolt of energy that sends out waves. */
const wave: ShotLook = {
  kick: [0.45, 0.4],
  draw(shapes, at, color) {
    const long = Math.min(1.7, 0.4 + at.flown);
    shapes.bolt.add(at.x, at.y, at.z, 0.34, 0.34, long, rgb(WAVES[1]), 1, at.yaw, at.pitch);
    const beat = 1 + 0.25 * Math.sin(at.now * 40 + at.id);
    shapes.star.add(at.x, at.y, at.z, 0.42 * beat, 0.42 * beat, 0.42 * beat, rgb(WAVES[0]), 1, at.now * 9);
    // Waves stay behind it, wider and wider.
    const { yaw, pitch } = facing({ x: Math.sin(at.yaw) * Math.cos(at.pitch), y: Math.sin(at.pitch), z: Math.cos(at.yaw) * Math.cos(at.pitch) });
    for (const [far, r] of [[0.7, 0.26], [1.5, 0.4]]) if (far < at.flown) shapes.hoop.add(...back(at, far), r, 1, r, rgb(WAVES[r > 0.3 ? 2 : 0]), 0.9 - 0.3 * far, yaw, pitch);
    rings(shapes, at, 0.6, color);
  },
  trail: () => undefined,
  muzzle: bang(WAVES[0], 1.15),
  ...ending({ light: WAVES[0], size: 1.3, bits: HOT_BITS }),
};

/** Siêu Pháo Vi Sóng: the door flies open, and all of the heat comes out at once. */
const blaze: ConeLook = {
  begins(fx, at, s) {
    s.view.kick(2, 5);
    fx.flash(at, 4, WAVES[0], 0.12);
    fx.flash(at, 2.2, '#ffffff', 0.08);
    fx.hoop(at, 3, '#ffffff', 0.26, at.way);
    fx.hoop(at, 2.2, WAVES[2], 0.4, at.way);
    fx.spray('flame', at, at.way, 9, WAVES, { speed: 18, up: 2, size: 1.3, life: 0.4 });
  },
  runs(fx, at, s, turn) {
    s.view.kick(0.5, 0.4);
    fling(fx, at, 'flame', WAVES, 1.3, 0.34, { from: 0.1 });
    fling(fx, at, 'glint', [WAVES[0], '#ffffff'], 0.9, 0.36, { from: 0.15 });
    if (turn % 3 === 0) fling(fx, at, 'smoke', [SOOT, WAVES[2]], 1.3, 0.45, { from: 0.4, far: 0.8 });
  },
  draw(pen, at, { now }) {
    drawGusts(pen, at, now, { shape: 'gush', colors: [WAVES[2], WAVES[1]], count: 5, time: 0.28, solid: 1 });
    drawGusts(pen, at, now + 0.1, { shape: 'gush', colors: [WAVES[0], '#ffffff'], count: 4, time: 0.22, wide: 0.55, solid: 1 });
    // The door hangs open next to the gun.
    const open = at.gone > 0 ? Math.max(0, 1 - at.gone / 0.35) : pop(at.since / 0.14);
    if (open <= 0.02) return;
    const yaw = Math.atan2(at.way.x, at.way.z);
    const swing = 1.9 * open;
    const p = ahead({ x: at.x, y: at.y, z: at.z, yaw }, [0.62 + 0.55 * Math.cos(swing), 0, 0.1 + 0.55 * Math.sin(swing)]);
    pen.shapes.door.add(p.x, p.y, p.z, 1.15, 1.15, 1.15, PLAIN, 0, yaw - swing);
  },
};

/** A ball of heat, with a flame behind it. */
const ember: ShotLook = {
  kick: [0, 0],
  draw(shapes, at) {
    drawOrb(shapes, at, 0.85, WAVES[1], WAVES[2]);
    shapes.flame.add(...back(at, 0.2), 0.7, Math.min(1.5, at.flown) * (1 + 0.15 * Math.sin(at.now * 37)), 0.7, rgb(WAVES[2]), 1, at.yaw, Math.PI / 2 + at.pitch, at.now * 7);
  },
  trail(fx, { x, y, z }, tick) {
    if (tick % 2 === 0) fx.add('flame', { x, y, z, vx: fx.random(-1, 1), vy: 0.5, vz: fx.random(-1, 1), size: fx.random(0.35, 0.65), life: 0.28, color: fx.pick(FIRE) });
    if (tick % 4 === 0) fx.add('smoke', { x, y, z, vy: 1, size: fx.random(0.3, 0.5), life: 0.35, color: SOOT });
  },
  muzzle: bang(WAVES[1], 1.9, [{ kind: 'flame', colors: WAVES, count: 5, speed: 9, up: 1, size: 0.8, life: 0.3 }]),
  ...ending({
    light: WAVES[1], size: 2, blot: SOOT,
    bits: [{ kind: 'flame', colors: WAVES, count: 5, speed: 6, up: 2, size: 0.9, life: 0.35 }, ...HOT_BITS],
  }),
};

/** Bẫy Mặt Nhiệt: the ground glows red, small flames stand around its edge, and the air over it shakes. */
const plate: PoolLook = {
  puddle: HEAT,
  opens(fx, at, reach) {
    fx.flash(over(at, 0.6), 3.2, WAVES[1], 0.1);
    fx.hoop(over(at, 0.1), 1.15 * reach, '#ffffff', 0.28);
    fx.hoop(over(at, 0.13), reach, WAVES[2], 0.5);
    fx.burst('flame', at, 14, WAVES, { speed: 2.6 * reach, up: 2.5, size: 1.1, life: 0.45, height: 0.2 });
    fx.burst('smoke', at, 6, [SOOT, SMOKE], { speed: 2 * reach, up: 2, size: 1.1, life: 0.6, height: 0.3 });
    fx.glints(over(at, 0.6), 8, WAVES, { reach: 0.7 * reach, size: 0.9, life: 0.4 });
  },
  tops(shapes, { id, now, reach, left, since, strong }, spot) {
    const flames = strong ? 14 : 9;
    const share = Math.min(1, 2 * left);
    for (let i = 0; i < flames; i++) {
      const at = spot((i + 0.4 * dice(id + i)) / flames, reach * (0.86 + 0.06 * Math.sin(i * 2.4)));
      const s = (0.62 + 0.34 * dice(id + i + 5)) * pop((since - 0.02 * i) / 0.25) * share * (1 + 0.16 * Math.sin(now * 23 + i * 1.9));
      shapes.flame.add(at.x, at.y + 0.03, at.z, 0.8 * s, 1.25 * s, 0.8 * s, rgb(WAVES[i % 3 ? 1 : 2]), 1, i * 2.4 + now * 3);
    }
    // Hot air rises in waves.
    for (let i = 0; i < (strong ? 7 : 5); i++) {
      const clock = now * 0.8 + dice(id + i * 7);
      const [turn, t] = [Math.floor(clock), clock % 1];
      const n = id + i * 13 + turn * 31;
      const at = spot(dice(n), reach * (0.1 + 0.7 * dice(n + 5)));
      const s = (0.8 + 0.4 * dice(n + 9)) * Math.min(1, 4 * t, 3 * (1 - t)) * share;
      shapes.wisp.add(at.x, at.y + 0.2 + 1.1 * t, at.z, 0.7 * s, 1.1 * s, 0.7 * s, rgb(WAVES[i % 2]), 0.75, n * 2.4);
    }
  },
  simmers(fx, spot, reach, tick) {
    if (tick % 5 === 0) fx.add('glint', { ...over(spot(fx.random(0, 1), Math.sqrt(fx.random(0, 1)) * reach), 0.1), vx: fx.random(-0.5, 0.5), vy: fx.random(3, 6), vz: fx.random(-0.5, 0.5), size: fx.random(0.3, 0.55), life: 0.7, color: fx.pick(WAVES) });
  },
};

const SPARKS = struck(WAVES[0], [
  { kind: 'glint', colors: [WAVES[0], '#ffffff', WAVES[1]], count: 6, speed: 10, up: 4, size: 0.6, life: 0.3 },
  { kind: 'scrap', colors: STEEL, count: 2, speed: 7, up: 4, size: 0.14, life: 0.5 },
]);

/** Metres from side to side of the door in front of the car, and how high its middle is. */
const DOOR = { wide: 2.5, up: 1.08 };
/** Khiên Cửa Lò Vi Sóng: the door has jumped off, and stands in front of the car. */
const door: SkillLook = {
  begins(fx, s) {
    const at = ahead(s.pose, [0, DOOR.up, shieldAt(s.spec)]);
    s.view.kick(0, 2);
    fx.flash(at, 2, WAVES[0], 0.08);
    fx.hoop(at, 2, WAVES[1], 0.28, frontOf(s.pose));
    fx.hoop(over(s.pose, 0.08), s.spec.radius * 2.2, '#ffffff', 0.25);
    fx.glints(at, 6, [WAVES[0], '#ffffff'], { reach: 1.7, size: 0.8, life: 0.35 });
  },
  ends(fx, s) {
    const at = ahead(s.pose, [0, DOOR.up, shieldAt(s.spec)]);
    fx.hoop(at, 1.5, WAVES[1], 0.24, frontOf(s.pose));
    fx.burst('smoke', at, 4, [SMOKE], { speed: 3, up: 1.5, size: 0.7, life: 0.35 });
  },
  draw({ shapes }, { pose, spec, now }, course) {
    const grown = comes(course, 0.2);
    if (grown <= 0) return;
    const hit = course.lit?.glow ?? 0;
    // It swings out from the car, and is pushed back by whatever hits it.
    const out = Math.min(1, course.since / 0.16);
    const wide = DOOR.wide * grown;
    const at = ahead(pose, [0.06 * hit * Math.sin(now * 71), DOOR.up, shieldAt(spec) * (0.6 + 0.4 * out) - 0.28 * hit]);
    shapes.door.add(at.x, at.y, at.z, wide, 1.05 * wide, 1.6 * wide, PLAIN, hit > 0.5 ? 1 : 0, pose.yaw, 0.04 * Math.sin(now * 5) - 0.12 * hit, 0.02 * Math.sin(now * 7));
    // The light around it is that of every shield in front of a car. Waves run outwards from there.
    const { yaw, pitch } = facing(frontOf(pose));
    shapes.hoop.add(at.x, at.y, at.z, 0.6 * wide, 1, 0.5 * wide, rgb(hit > 0.3 ? '#ffffff' : SHIELD), flickers(course.left) ? 0.25 : 0.75, yaw, pitch);
    const t = (now * 1.4) % 1;
    shapes.hoop.add(at.x, at.y, at.z, 0.56 * wide * (0.7 + 0.5 * t), 1, 0.44 * wide * (0.7 + 0.5 * t), rgb(WAVES[1]), 0.6 * (1 - t), yaw, pitch);
  },
  hit: SPARKS,
};

/** With an item a dome of waves: it drinks shots, and glows brighter with each of them. */
const dome: SkillLook = {
  begins(fx, s) {
    const r = shieldIn(s).radius ?? 5;
    rises(fx, s, r, WAVES[1], [
      { kind: 'flame', colors: WAVES, count: 10, speed: 14, up: 2, size: 0.9, life: 0.4 },
      { kind: 'glint', colors: WAVES, count: 8, speed: 14, up: 5, size: 1, life: 0.4 },
    ]);
  },
  ends: () => undefined, // it lets go of all it has: see `blasts`
  runs(fx, s, turn) {
    if (turn % 4) return;
    const r = shieldIn(s).radius ?? 5;
    fx.add(turn % 8 ? 'glint' : 'wisp', { ...around(s.pose, fx.random(0, 1), r, fx.random(0.3, 1.2)), vx: s.c.vx * 0.9, vy: fx.random(3, 6), vz: s.c.vz * 0.9, size: fx.random(0.5, 0.9), life: 0.55, color: fx.pick(WAVES) });
  },
  draw(pen, s, course) {
    const { pose, now, view } = s;
    const { shapes } = pen;
    const { radius = 5, most = 25 } = shieldIn(s);
    const r = radius * pop(course.since / 0.25) * (1 + 0.008 * Math.sin(now * 17));
    if (r <= 0) return;
    const load = clamp(course.amount / most, 0, 1);
    const hit = course.lit?.glow ?? 0;
    const color = rgb(load > 0.66 ? WAVES[2] : load > 0.25 ? WAVES[1] : WAVES[0]);
    shapes.shell.add(pose.x, pose.y + 1, pose.z, 2 * r, 2 * r, 2 * r, color, (flickers(course.left) ? 0.35 : 0.25 * hit + 0.12 * load) - 1, now * 0.4); // hot air: no light on it (toon.ts)
    drawRim(pen, s, r, color, 0.6 + 0.8 * load, course.left);
    // Waves run around the bottom of it, faster and faster.
    pen.ring(shapes.dashes, over(pose, 0.08), 0.93 * r, 1, rgb(WAVES[0]), 0.8, now * (0.8 + 3 * load));
    for (let i = 0; i < 2; i++) {
      const t = (now * 0.8 + i / 2) % 1;
      pen.ring(shapes.hoop, over(pose, 0.09), r * (1 - t), 1, rgb(WAVES[1]), 0.6 * t);
    }
    // What it has drunk is a ball of energy over the roof.
    if (load <= 0) return;
    const ball = view.spot(pose, [0, view.roof + 0.5, 0]);
    const b = (0.4 + 0.9 * load) * (1 + 0.08 * Math.sin(now * 31));
    shapes.suds.add(ball.x, ball.y, ball.z, b, b, b, rgb(WAVES[1]), 0.7);
    shapes.star.add(ball.x, ball.y, ball.z, 0.7 * b, 0.7 * b, 0.7 * b, rgb(WAVES[2]), 1, now * 9, now * 7);
  },
  hit(fx, s, at, way) {
    SPARKS(fx, s, at, way);
    // Its energy runs to the car.
    const { x, y, z } = middleOf(s);
    for (let i = 0; i < 6; i++) {
      const [dx, dy, dz] = [x - at.x + fx.random(-0.6, 0.6), y - at.y + fx.random(-0.4, 0.8), z - at.z + fx.random(-0.6, 0.6)];
      fx.add('glint', { x: at.x, y: at.y, z: at.z, vx: s.c.vx + 4.6 * dx, vy: 4.6 * dy, vz: s.c.vz + 4.6 * dz, size: fx.random(0.6, 1), life: 0.38, color: fx.pick(WAVES) });
    }
  },
};

const GAS: Exhaust = { shape: 'flame', thick: 0.85, long: 2.3, out: 0.06, color: rgb(WAVES[2]) };
const HOT_WAKE: Wake[] = [
  { kind: 'glint', colors: WAVES, every: 2, speed: 11, up: 3, size: 0.55, life: 0.3 },
  { kind: 'smoke', colors: [SOOT, SMOKE], every: 4, speed: 5, up: 1.6, size: 0.9, life: 0.4 },
];
const heat = sprint(GAS, WAVES[1], [
  { kind: 'flame', colors: WAVES, count: 8, speed: 10, up: 1.5, size: 1, life: 0.4 },
  { kind: 'smoke', colors: [SOOT, SMOKE], count: 6, speed: 7, up: 2, size: 1.1, life: 0.55 },
], HOT_WAKE);

/** Where flames lick along the glowing car. [to the right, metres up, ahead, size], in shares of its width and length */
const LICKS = [[-0.5, 0.5, 0.3, 1], [0.5, 0.5, 0.3, 1], [-0.52, 0.65, -0.1, 1.2], [0.52, 0.65, -0.1, 1.2], [-0.4, 0.9, -0.45, 1.3], [0.4, 0.9, -0.45, 1.3], [0, 0.4, 0.55, 0.9]] as const;
/** Tăng Tốc Quá Nhiệt with an item: the whole car glows, and sets the road on fire (that is drawn in traps.ts). */
const overheat: SkillLook = {
  ...heat,
  begins(fx, s) {
    heat.begins(fx, s);
    fx.flash(middleOf(s), 3.6, WAVES[1], 0.1);
    fx.burst('flame', middleOf(s), 10, WAVES, { speed: 7, up: 3, size: 1.1, life: 0.45 });
  },
  runs(fx, s, turn) {
    leaves(fx, s, turn, HOT_WAKE);
    if (turn % 3 === 0) fx.add('flame', { ...around(s.pose, fx.random(0, 1), 0.8 * s.spec.radius, fx.random(0.4, 1.6)), vx: s.c.vx * 0.6, vy: 2, vz: s.c.vz * 0.6, size: fx.random(0.5, 0.9), life: 0.35, color: fx.pick(WAVES) });
  },
  draw(pen, s, course) {
    const { pose, spec: { size }, now } = s;
    const { shapes } = pen;
    const power = powerOf(course);
    drawExhausts(pen, s, GAS, 1.4 * power);
    const glow = 1.12 + 0.04 * Math.sin(now * 21);
    shapes.shell.add(pose.x, pose.y + 0.42 * size.height, pose.z, size.width * 1.2 * glow * power, size.height * 1.02 * power, size.length * 1.2 * glow * power, rgb(WAVES[2]), 0.35 + 0.15 * Math.sin(now * 17), pose.yaw);
    // The wind bends the flames back.
    const { yaw, pitch } = facing({ x: -0.9 * Math.sin(pose.yaw), y: 0.75, z: -0.9 * Math.cos(pose.yaw) });
    LICKS.forEach(([x, y, z, big], i) => {
      const at = ahead(pose, [x * size.width, y, z * size.length]);
      const k = big * power * (0.95 + 0.18 * Math.sin(now * 27 + i * 2.3));
      shapes.flame.add(at.x, at.y, at.z, 0.7 * k, 1.35 * k, 0.7 * k, rgb(WAVES[1 + (i % 2)]), 1, yaw, pitch, i + now * 6);
    });
    drawRim(pen, s, 1.15 * 0.5 * Math.hypot(size.width, size.length) * power, rgb(WAVES[2]), 0.5, course.left);
  },
};

const FIREBALL: Bits[] = [
  { kind: 'flame', colors: WAVES, count: 14, speed: 9, up: 6, size: 1.7, life: 0.6 },
  { kind: 'smoke', colors: [SOOT, SMOKE, SOOT], count: 10, speed: 7, up: 5, size: 2, life: 0.9 },
  { kind: 'glint', colors: [...WAVES, '#ffffff'], count: 12, speed: 18, up: 8, size: 1, life: 0.45 },
];

export const microwave: KitLook = {
  shot: wave,
  cone: blaze,
  seed: ember,
  pool: plate,
  defense: [door, dome],
  move: [heat, overheat],
  blasts: {
    attack: (fx, at, reach) => boom(fx, at, reach, WAVES[0], WAVES[2], FIREBALL),
    // The ground itself blows up.
    trap(fx, at, reach) {
      boom(fx, at, reach, WAVES[1], WAVES[2], [
        ...FIREBALL,
        { kind: 'scrap', colors: ['#5a4a4a', '#8b8fa3', WAVES[2]], count: 14, speed: 9, up: 13, size: 0.5, life: 1.3 },
      ]);
      fx.column({ ...at, y: fx.floor(at) }, 0.55 * reach, 9, WAVES[1], 0.5);
    },
    // A pulse: no fire, but a wave that takes everybody with it
    defense(fx, at, reach) {
      boom(fx, at, reach, WAVES[0], WAVES[1], [
        { kind: 'glint', colors: [...WAVES, '#ffffff'], count: 18, speed: 3.4 * reach, up: 5, size: 1.1, life: 0.5 },
        { kind: 'star', colors: [SPARK, WAVES[0]], count: 6, speed: 2 * reach, up: 5, size: 0.8, life: 0.3 },
      ]);
      for (let i = 1; i <= 3; i++) fx.hoop(over(at, 0.7 * i), reach * (1 - 0.2 * i), WAVES[i % 3], 0.3 + 0.08 * i, { x: 0, y: 1, z: 0 });
    },
  },
};
