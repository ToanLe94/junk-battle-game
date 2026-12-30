import { clamp, lerp } from '../../game/math';
import { ahead } from '../carView';
import { facing, lie, type Point, type Way } from '../ground';
import { DUST, EGG, EGG_BITS, FIRE, GOLD, OIL, SHIELD, SMOKE, SOOT, SPARK, STEEL, rgb } from '../palette';
import type { Pen } from '../pen';
import { GREASE } from '../puddles';
import { back, bang, drawResting, drawThrown, ending, rings, swell, type ShotLook } from '../shotKit';
import {
  PLAIN, around, backOf, columnUnder, comes, drawRim, flickers, frontOf, middleOf, over, rises, shieldAt, sprint, struck, wideOf, type SkillLook, type Stand,
} from '../skillKit';
import { dice, type PoolLook } from '../trapKit';
import type { KitLook } from './kit';

// Xe Chảo: fried eggs, hot oil, a frying pan and a spring.

const SIZE = 1.05;
const YOLK = EGG.yolk;
/** Phóng Trứng Ốp La: a fried egg that spins flat like a frisbee, with a yellow streak behind it. It splatters. */
const egg: ShotLook = {
  kick: [1.2, 2],
  stain: YOLK,
  draw(shapes, at, color) {
    drawThrown(shapes, 'egg', at, SIZE, 'flat');
    const s = SIZE * swell(at);
    shapes.flame.add(...back(at, 0.25 * s), 0.5 * s, Math.min(1.25 * s, at.flown), 0.36 * s, rgb('#ffd23f'), 1, at.yaw, Math.PI / 2 + at.pitch, at.flown);
    rings(shapes, at, SIZE, color);
  },
  rest: (shapes, at, size, yaw) => drawResting(shapes, 'egg', at, 1.15 * size, yaw, PLAIN, 0.5),
  trail(fx, { x, y, z }, tick) {
    if (tick % 5 === 0) fx.add('drop', { x, y, z, vx: fx.random(-1, 1), vy: fx.random(-1, 1), vz: fx.random(-1, 1), size: fx.random(0.16, 0.3), life: 0.28, color: YOLK });
  },
  muzzle: bang('#fff1c2', 1.6, [
    { kind: 'drop', colors: EGG_BITS, count: 4, speed: 10, up: 3, size: 0.28, life: 0.32 },
    { kind: 'smoke', colors: [SMOKE], count: 2, speed: 6, up: 1.5, size: 0.7, life: 0.3 },
  ]),
  ...ending({
    light: '#fff1c2', size: 1.7, blot: YOLK,
    bits: [
      { kind: 'drop', colors: EGG_BITS, count: 7, speed: 7.5, up: 3.5, size: 0.42, life: 0.65, stain: 0.38 },
      { kind: 'glint', colors: ['#ffd23f', '#ffffff'], count: 2, speed: 7, up: 2, size: 0.6, life: 0.28 },
    ],
  }),
};

/** A drop of oil so hot that it shines, and two smaller ones that cannot keep up. */
const drop: ShotLook = {
  kick: [0, 0],
  draw(shapes, at) {
    const golden = rgb(OIL[1]);
    [[0, 0.72], [0.62, 0.44], [1.05, 0.28]].forEach(([far, size], i) => {
      if (far > at.flown) return;
      const [x, y, z] = back(at, far);
      const s = size * swell(at, 2) * (1 + 0.1 * Math.sin(at.now * 23 + i * 2));
      shapes.drop.add(x, y + 0.08 * Math.sin(at.now * 19 + i * 2), z, s, s, 1.35 * s, golden, 1, at.yaw, at.pitch);
    });
  },
  trail(fx, { x, y, z }, tick) {
    if (tick % 2 === 0) fx.add('drop', { x, y, z, vx: fx.random(-1, 1), vy: fx.random(-1, 1), vz: fx.random(-1, 1), size: fx.random(0.16, 0.3), life: 0.4, color: fx.pick(OIL), stain: tick % 6 === 0 ? 0.3 : 0 });
  },
  muzzle: bang(OIL[0], 1.5, [{ kind: 'drop', colors: OIL, count: 6, speed: 9, up: 3, size: 0.36, life: 0.45 }]),
  ...ending({ light: OIL[0], size: 1.4, blot: OIL[1], bits: [{ kind: 'drop', colors: OIL, count: 8, speed: 7, up: 4, size: 0.4, life: 0.6, stain: 0.36 }] }),
};

/** Bẫy Dầu Ăn: a big puddle of oil. Bubbles come up in it, and light runs over it. */
const oil: PoolLook = {
  puddle: GREASE,
  opens(fx, at, reach) {
    fx.splash(at, 0.5 * reach, 1.5, OIL[1], 0.55);
    fx.hoop(over(at, 0.1), 1.15 * reach, '#ffffff', 0.3);
    fx.burst('drop', at, 18, OIL, { speed: 2.4 * reach, up: 6, size: 0.45, life: 0.7, height: 0.3, stain: 0.3 });
    fx.glints(over(at, 0.6), 6, ['#ffffff', OIL[0]], { reach: 0.6 * reach, size: 0.9, life: 0.4 });
  },
  tops(shapes, { id, now, reach, left, strong }, spot) {
    for (let i = 0; i < (strong ? 11 : 7); i++) {
      const clock = now * 0.6 + dice(id + i * 7);
      const [turn, t] = [Math.floor(clock), clock % 1];
      const n = id + i * 13 + turn * 31;
      const at = spot(dice(n), reach * (0.12 + 0.72 * Math.sqrt(dice(n + 5))));
      // It swells, and bursts.
      const s = (0.34 + 0.4 * dice(n + 9)) * Math.min(1, t / 0.6) * (t > 0.94 ? 1.25 : 1) * left;
      shapes.drop.add(at.x, at.y + 0.02, at.z, s, 0.62 * s, s, rgb(t > 0.94 ? OIL[0] : OIL[1]), 1);
    }
  },
  simmers(fx, spot, reach, tick) {
    if (tick % 11 === 0) {
      const at = spot(fx.random(0, 1), fx.random(0, 0.85) * reach);
      fx.hoop(over(at, 0.09), 0.42, OIL[0], 0.25);
      fx.add('drop', { ...over(at, 0.1), vx: fx.random(-1, 1), vy: fx.random(3, 5), vz: fx.random(-1, 1), size: fx.random(0.16, 0.28), life: 0.5, color: fx.pick(OIL) });
    }
    if (tick % 17 === 0) fx.add('glint', { ...over(spot(fx.random(0, 1), fx.random(0.2, 0.9) * reach), 0.2), size: 0.7, life: 0.3, color: '#ffffff' });
  },
};

/** Iron rings when something hits it. */
const CLANG = struck(SPARK, [
  { kind: 'glint', colors: [SPARK, '#ffffff', FIRE[1]], count: 6, speed: 11, up: 4, size: 0.62, life: 0.3 },
  { kind: 'scrap', colors: STEEL, count: 2, speed: 7, up: 4, size: 0.14, life: 0.5 },
], 1.6);
/** Metres from side to side of the pan in front of the car, and how high its middle is. */
const PAN = { wide: 2.3, up: 1.12 };

/** Khiên Chảo: a pan stands in front of the car, with its bottom to the enemy. It jumps back whenever something hits it. */
const shield: SkillLook = {
  begins(fx, s) {
    const at = ahead(s.pose, [0, PAN.up, shieldAt(s.spec)]);
    fx.flash(at, 2, '#ffffff', 0.07);
    fx.hoop(at, 1.9, SPARK, 0.28, frontOf(s.pose));
    fx.hoop(over(s.pose, 0.08), s.spec.radius * 2.2, '#ffffff', 0.25);
    fx.glints(at, 7, [SPARK, '#ffffff'], { reach: 1.7, size: 0.8, life: 0.35 });
  },
  ends(fx, s) {
    const at = ahead(s.pose, [0, PAN.up, shieldAt(s.spec)]);
    fx.hoop(at, 1.5, SPARK, 0.24, frontOf(s.pose));
    fx.burst('smoke', at, 4, [SMOKE], { speed: 3, up: 1.5, size: 0.7, life: 0.35 });
  },
  draw({ shapes }, { pose, spec, now }, course) {
    const wide = PAN.wide * comes(course);
    if (wide <= 0) return;
    const hit = course.lit?.glow ?? 0;
    const at = ahead(pose, [0.07 * hit * Math.sin(now * 71), PAN.up, shieldAt(spec) - 0.3 * hit]);
    const { yaw, pitch } = facing(backOf(pose));
    shapes.skillet.add(at.x, at.y, at.z, wide, 1.3 * wide, wide, PLAIN, hit > 0.5 ? 1 : 0, yaw, pitch, 0.45 + 0.05 * Math.sin(now * 6) + 0.3 * hit * Math.sin(now * 43));
    // Light around its rim: what is behind it is safe.
    shapes.hoop.add(at.x, at.y, at.z, 0.56 * wide, 1, 0.56 * wide, rgb(hit > 0.3 ? '#ffffff' : SHIELD), flickers(course.left) ? 0.25 : 0.75, yaw, pitch);
  },
  hit: CLANG,
};

/** The big pan: how much wider than the car, turns a second, and metres high from its bottom to its middle. */
const BIG = { wide: 1.2, spin: 1.1, deep: 0.6 };

/** With an item the car sits in a giant pan that spins, and everything flies back the way it came. */
const bigShield: SkillLook = {
  begins(fx, s) {
    rises(fx, s, 0.75 * wideOf(s.spec), GOLD, [
      { kind: 'glint', colors: [SPARK, '#ffffff', GOLD], count: 12, speed: 14, up: 5, size: 0.9, life: 0.4 },
      { kind: 'smoke', colors: [DUST], count: 8, speed: 7, up: 1.5, size: 1, life: 0.45 },
    ]);
  },
  ends(fx, s) {
    fx.hoop(over(s.pose, 0.4), 0.8 * wideOf(s.spec), GOLD, 0.3);
    fx.burst('smoke', s.pose, 8, [DUST, SMOKE], { speed: 6, up: 1.5, size: 1, life: 0.4, height: 0.3 });
    fx.glints(middleOf(s), 6, [GOLD, '#ffffff'], { reach: 2, size: 0.9, life: 0.35 });
  },
  runs(fx, { c, pose, spec, now }, turn) {
    if (turn % 4) return;
    // Sparks where it scrapes over the ground
    const at = around(pose, now * BIG.spin + fx.random(0, 0.2), 0.42 * BIG.wide * wideOf(spec), 0.12);
    fx.add('glint', { ...at, vx: c.vx * 0.5 + fx.random(-4, 4), vy: fx.random(1, 5), vz: c.vz * 0.5 + fx.random(-4, 4), size: fx.random(0.35, 0.6), life: 0.28, color: fx.pick([SPARK, FIRE[1]]) });
  },
  draw(pen, s, course) {
    const { pose, spec, now } = s;
    const wide = BIG.wide * wideOf(spec) * comes(course, 0.25);
    if (wide <= 0) return;
    const hit = course.lit?.glow ?? 0;
    const { y, yaw, pitch } = lie(pen.arena, pose, 0.35 * wide);
    pen.shapes.skillet.add(
      pose.x, y + BIG.deep + 0.08 * hit * Math.sin(now * 67), pose.z, wide * (1 + 0.05 * hit), 5.4, wide * (1 + 0.05 * hit), PLAIN, hit > 0.5 ? 1 : 0, yaw, pitch, now * BIG.spin * 2 * Math.PI,
    );
    drawRim(pen, s, 0.56 * wide, rgb(hit > 0.4 ? '#ffffff' : GOLD), 0.7, course.left);
  },
  hit(fx, s, at, way) {
    CLANG(fx, s, at, way);
    fx.flash(at, 2.6, GOLD, 0.1);
    fx.hoop(at, 2.2, GOLD, 0.3, way);
  },
};

/**
 * The coil under the tail of the car: how wide it is, how far up its upper end and how far ahead of the end of the car, metres. Then
 * how long it is: pressed together until its driver lets go of it, hanging down in the air, and reaching for the ground on its way
 * down. When it is let go, its foot stays where it pushes the car off for so many seconds.
 */
const COIL = { wide: 1.15, up: 0.52, ahead: 0.3, pressed: 0.4, hangs: 1.35, reaches: 2.6, push: 0.15 };
/** Where it is fixed to the car, and where its foot stands. */
const mountOf = ({ pose, spec, view }: Stand): Point => view.spot(pose, [0, COIL.up, COIL.ahead - spec.size.length / 2]);
const footOf = ({ pose, spec }: Stand): Point => ahead(pose, [0, 0.06, COIL.ahead - spec.size.length / 2]);

/** The coil from the car to its foot, so long and that way. */
function drawCoil({ shapes }: Pen, { pose }: Stand, top: Point, down: Way, long: number): void {
  const { yaw, pitch } = facing({ x: -down.x, y: -down.y, z: -down.z });
  const wide = COIL.wide * clamp(1.12 - 0.09 * long, 0.75, 1); // the longer, the thinner
  shapes.spring.add(top.x + down.x * long, top.y + down.y * long, top.z + down.z * long, wide, long, wide, PLAIN, 0, yaw, pitch, 0, pose.yaw - yaw);
}

/** Tăng Tốc Lò Xo with an item: the spring under its tail throws the car up, hangs there and swings, and catches it when it comes down. */
const spring: SkillLook = {
  begins(fx, s) {
    const { radius } = s.spec;
    const foot = footOf(s);
    s.view.kick(0, -7);
    fx.hoop(over(foot, 0.02), radius * 3, '#ffffff', 0.3);
    fx.hoop(over(foot, 0.04), radius * 2, SPARK, 0.42);
    fx.flash(over(foot, 0.3), 2.8, SPARK, 0.09);
    fx.burst('smoke', foot, 12, [DUST, SMOKE], { speed: 8, up: 1.5, size: 1.1, life: 0.5, height: 0.1 });
    fx.glints(over(foot, 0.4), 6, [SPARK, '#ffffff'], { reach: 1.8, size: 0.9, life: 0.3 });
  },
  ends(fx, s) {
    fx.burst('smoke', s.pose, 8, [DUST], { speed: 5, up: 1, size: 0.9, life: 0.4, height: 0.2 });
    fx.glints(middleOf(s), 5, [SPARK, '#ffffff'], { reach: 1.6, size: 0.8, life: 0.3 });
  },
  runs(fx, { c, pose }, turn) {
    if (turn % 4 === 0) fx.add('smoke', { ...over(pose, 0.1), vx: c.vx * 0.3, vy: c.vy * 0.2, vz: c.vz * 0.3, size: fx.random(0.4, 0.7), life: 0.35, color: SMOKE });
  },
  // It comes down with a bang.
  lands(fx, s, speed) {
    const { radius } = s.spec;
    s.view.kick(0, -4);
    fx.flash(over(s.pose, 0.3), 2.6, SPARK, 0.09);
    fx.hoop(over(s.pose, 0.08), radius * 2.6, '#ffffff', 0.26);
    fx.hoop(over(s.pose, 0.1), radius * 1.9, FIRE[1], 0.4);
    fx.ring(s.pose, radius * 2.2, DUST, 0.8, 0.35);
    fx.burst('smoke', s.pose, 10, [DUST, SMOKE], { speed: 4 + 0.5 * speed, up: 1.4, size: 1.1, life: 0.45, height: 0.15 });
    fx.burst('scrap', over(s.pose, 0.1), 5, [DUST, '#8b8fa3'], { speed: 6, up: 7, size: 0.2, life: 0.6 });
  },
  draw(pen, s, { since }) {
    const { c, spec, now } = s;
    const { ground, high } = columnUnder(pen, s);
    const top = mountOf(s);
    // Its foot is still where the car took off, as long as it pushes. Then it is drawn up, and swings behind the car.
    const pushing = Math.min(since, COIL.push);
    const back = Math.hypot(c.vx, c.vz) * pushing;
    const climbed = (c.vy + 0.5 * pen.arena.gravity * since) * pushing + COIL.up;
    const free = clamp((since - COIL.push) / 0.2, 0, 1);
    const lean = lerp(Math.atan2(back, Math.max(climbed, 0.1)), 0.25, free);
    const speed = Math.hypot(c.vx, c.vz) || 1;
    const down = { x: (-c.vx / speed) * Math.sin(lean), y: -Math.cos(lean), z: (-c.vz / speed) * Math.sin(lean) };
    const calm = COIL.hangs + (COIL.reaches - COIL.hangs) * clamp(-c.vy / 9, 0, 1);
    const swing = since < COIL.push ? 0 : (Math.hypot(back, climbed) - calm) * Math.exp(-6 * (since - COIL.push)) * Math.cos(19 * (since - COIL.push));
    const long = since < COIL.push ? Math.hypot(back, climbed) : Math.max(COIL.pressed, calm + swing);
    // It stands on the ground, not in it, and is pressed together by the car that comes down on it.
    drawCoil(pen, s, top, down, Math.min(long, Math.max(0.3, (top.y - ground.y) / Math.cos(lean))));
    // Where it is going to come down
    const near = clamp(1.4 - high / 6, 0.4, 1);
    pen.ring(pen.shapes.dashes, over(ground, 0.07), 1.25 * spec.radius, 1, rgb(FIRE[1]), near, now * 2);
  },
};

/** Before its driver lets go of it: pressed together under the tail, and trembling. After a leap it winds itself up again. */
function wound(pen: Pen, s: Stand, ready: number): void {
  const long = lerp(COIL.up, COIL.pressed, ready) + (ready < 1 ? 0 : 0.014 * Math.sin(s.now * 43));
  drawCoil(pen, s, mountOf(s), { x: 0, y: -1, z: 0 }, long);
}

export const pan: KitLook = {
  shot: egg,
  seed: drop,
  pool: oil,
  defense: [shield, bigShield],
  move: [
    sprint(
      { shape: 'flame', thick: 0.85, long: 2.2, out: 0.06, color: rgb(FIRE[2]) }, FIRE[1],
      [
        { kind: 'flame', colors: FIRE.slice(1), count: 8, speed: 10, up: 1.5, size: 1, life: 0.4 },
        { kind: 'smoke', colors: [SOOT, SMOKE], count: 5, speed: 7, up: 2, size: 1, life: 0.5 },
      ],
      [
        { kind: 'glint', colors: FIRE, every: 2, speed: 11, up: 3, size: 0.55, life: 0.3 },
        { kind: 'smoke', colors: [SOOT, SMOKE], every: 5, speed: 5, up: 1.4, size: 0.8, life: 0.35 },
      ],
    ),
    spring,
  ],
  loaded: wound,
};
