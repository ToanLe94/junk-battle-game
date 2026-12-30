import { drawGusts, fling, type ConeLook } from '../coneKit';
import type { Fx } from '../fx';
import type { Point } from '../ground';
import { CLOTHES, FOAM, GOLD, LATHER, SPARK, WATER, rgb } from '../palette';
import type { Pen } from '../pen';
import { SOAP } from '../puddles';
import { bang, drawThrown, ending, nth, rings, swell, type Bits, type ShotLook } from '../shotKit';
import {
  PLAIN, TURN, around, comes, drawCyclone, drawRim, flickers, middleOf, over, rises, shieldIn, sprint, struck, tailOf, wideOf, type SkillLook, type Stand,
} from '../skillKit';
import { dice, type PoolLook } from '../trapKit';
import type { KitLook } from './kit';

// Xe Máy Giặt: laundry, soap, and water that goes round and round.

const SUDS: Bits[] = [
  { kind: 'smoke', colors: FOAM, count: 5, speed: 6, up: 2, size: 0.95, life: 0.45 },
  { kind: 'suds', colors: LATHER, count: 4, speed: 4, up: 2, size: 0.45, life: 0.9 },
  { kind: 'drop', colors: WATER, count: 4, speed: 8, up: 4, size: 0.34, life: 0.5, stain: 0.3 },
];
const BALL = 1;
/** Every third one is a bar of soap, the others are clothes. */
const isSoap = (id: number): boolean => nth(id) % 3 === 2;
const colorOf = (id: number): string => CLOTHES[nth(id) % CLOTHES.length];

/** Pháo Quần Áo: clothes rolled up into balls, and bars of soap. */
const laundry: ShotLook = {
  kick: [0.8, 1],
  stain: FOAM[1],
  draw(shapes, at, color) {
    if (isSoap(at.id)) drawThrown(shapes, 'soap', at, 0.95 * BALL, 'tumble');
    else drawThrown(shapes, 'bundle', at, BALL, 'tumble', rgb(colorOf(at.id)));
    rings(shapes, at, BALL, color);
  },
  trail(fx, { x, y, z }, tick) {
    if (tick % 4 === 0) fx.add('suds', { x, y, z, vx: fx.random(-0.8, 0.8), vy: 0.5, vz: fx.random(-0.8, 0.8), size: fx.random(0.2, 0.4), life: 0.6, color: fx.pick(LATHER) });
    if (tick % 4 === 2) fx.add('drop', { x, y, z, vx: fx.random(-1, 1), vy: fx.random(-1, 1), vz: fx.random(-1, 1), size: fx.random(0.14, 0.26), life: 0.4, color: fx.pick(WATER) });
  },
  muzzle: bang('#ffffff', 1.5, [
    { kind: 'smoke', colors: FOAM, count: 3, speed: 8, up: 1.5, size: 0.7, life: 0.3 },
    { kind: 'drop', colors: WATER, count: 3, speed: 10, up: 2, size: 0.26, life: 0.35 },
  ]),
  ...ending((id) => ({
    light: '#ffffff', size: 1.8, blot: FOAM[1],
    bits: [...SUDS, isSoap(id) ? { kind: 'scrap', colors: LATHER, count: 2, speed: 7, up: 5, size: 0.26, life: 0.7 } : { kind: 'shirt', colors: [colorOf(id)], count: 1, speed: 5, up: 5, size: 0.75, life: 0.8 }],
  })),
};

/** Lốc Xoáy Máy Giặt: the drum spins, and a whirl of water and laundry comes out of it. */
const tornado: ConeLook = {
  // Out of the drum in the front, or over the roof when the driver aims to the back.
  from: ({ view, c }, pose) => (Math.cos(c.aimYaw - pose.yaw) > 0.2 ? view.mouth(pose) : null),
  begins(fx, at, s) {
    s.view.kick(0, 4);
    fx.flash(at, 2.4, '#ffffff', 0.08);
    fx.hoop(at, 2.3, WATER[1], 0.3, at.way);
    fx.spray('drop', at, at.way, 12, WATER, { speed: 14, up: 4, size: 0.5, life: 0.6 });
    fx.spray('shirt', at, at.way, 3, CLOTHES, { speed: 16, up: 5, size: 0.9, life: 0.8 });
  },
  runs(fx, at, s, turn) {
    s.view.kick(0, 0.2);
    fling(fx, at, 'drop', WATER, 0.5, 0.55, { from: 0.1 });
    if (turn % 4 === 0) fling(fx, at, 'shirt', CLOTHES, 1, 0.6, { from: 0.08 });
    if (turn % 7 === 0) fling(fx, at, 'bundle', CLOTHES, 0.8, 0.55, { from: 0.08 });
    if (turn % 3 === 0) fling(fx, at, 'suds', LATHER, 0.6, 0.8, { from: 0.3, far: 0.7 });
    if (turn % 4 === 2) fling(fx, at, 'smoke', FOAM, 1.2, 0.5, { from: 0.4, far: 0.7 });
  },
  draw(pen, at, { now }) {
    drawGusts(pen, at, now, { shape: 'gale', colors: [WATER[2], WATER[1], LATHER[2]], count: 5, time: 0.6, spin: 1.1 });
    drawGusts(pen, at, now + 0.2, { shape: 'gale', colors: ['#ffffff', WATER[1]], count: 3, time: 0.45, wide: 0.55, spin: 1.7 });
  },
};

/** One big bubble with a smaller one in it, which wobbles. */
const bubble: ShotLook = {
  kick: [0, 0],
  draw(shapes, at) {
    const s = 1.15 * swell(at, 2);
    const w = 0.1 * Math.sin(at.now * 21 + at.id);
    shapes.suds.add(at.x, at.y, at.z, s * (1 + w), s * (1 - w), s * (1 + w), rgb(LATHER[1]), 0.35);
    shapes.suds.add(at.x, at.y, at.z, 0.72 * s, 0.72 * s, 0.72 * s, rgb(WATER[1]), 0.3);
    shapes.ball.add(at.x, at.y, at.z, 0.34 * s, 0.34 * s, 0.34 * s, rgb('#ffffff'));
    for (let i = 0; i < 3; i++) {
      const a = at.now * 8 + (i * TURN) / 3;
      const k = (0.22 + 0.07 * i) * s;
      shapes.suds.add(at.x + 0.72 * s * Math.sin(a), at.y + 0.4 * s * Math.sin(a * 1.4 + i), at.z + 0.72 * s * Math.cos(a), k, k, k, PLAIN, 0.2);
    }
  },
  trail(fx, { x, y, z }, tick) {
    if (tick % 2 === 0) fx.add('suds', { x, y, z, vx: fx.random(-1.2, 1.2), vy: fx.random(0, 1), vz: fx.random(-1.2, 1.2), size: fx.random(0.22, 0.45), life: 0.8, color: fx.pick(LATHER) });
  },
  muzzle: bang(LATHER[1], 1.6, [{ kind: 'suds', colors: LATHER, count: 6, speed: 7, up: 1.5, size: 0.45, life: 0.8 }]),
  ...ending({ light: LATHER[1], size: 1.7, blot: FOAM[1], bits: SUDS }),
};

/** Bẫy Bong Bóng Xà Phòng: a field of foam. Bubbles swell in it, float up and burst: with an item some are as big as a wheel. */
const foam: PoolLook = {
  puddle: SOAP,
  opens(fx, at, reach) {
    fx.splash(at, 0.5 * reach, 1.4, LATHER[1], 0.55);
    fx.hoop(over(at, 0.1), 1.15 * reach, '#ffffff', 0.3);
    fx.hoop(over(at, 0.13), reach, LATHER[2], 0.5);
    fx.burst('smoke', at, 16, FOAM, { speed: 3 * reach, up: 1.6, size: 1.4, life: 0.6, height: 0.25 });
    fx.burst('suds', over(at, 0.4), 14, LATHER, { speed: 1.6 * reach, up: 3, size: 0.8, life: 1.4 });
  },
  tops(shapes, { id, now, reach, left, strong }, spot) {
    for (let i = 0; i < (strong ? 10 : 6); i++) {
      const big = i % 3 === 0 ? (strong ? 2.1 : 1.35) : 1;
      const clock = (now * 0.55) / big ** 0.6 + dice(id + i * 7);
      const [turn, t] = [Math.floor(clock), clock % 1];
      const n = id + i * 13 + turn * 31;
      const at = spot(dice(n), reach * (0.12 + 0.72 * dice(n + 5)));
      const s = (0.42 + 0.42 * dice(n + 9)) * big * Math.min(1, t / 0.45) * (t > 0.95 ? 1.2 : 1) * left;
      shapes.suds.add(at.x, at.y + 0.42 * s + 2.4 * Math.max(0, t - 0.4) ** 2, at.z, s, s, s, rgb(LATHER[i % 2]), t > 0.95 ? 0.6 : 0.15);
    }
    // Lumps of foam along the rim, so that everybody sees where it ends
    const lumps = strong ? 9 : 7;
    for (let i = 0; i < lumps; i++) {
      const at = spot((i + 0.6 * dice(id + i)) / lumps, reach * 0.88);
      const s = (0.7 + 0.45 * dice(id + i + 4)) * left;
      shapes.ball.add(at.x, at.y + 0.1, at.z, s, 0.6 * s, s, rgb(FOAM[i % 3]), 0);
    }
  },
  simmers(fx, spot, reach, tick) {
    if (tick % 30 === 0) fx.add('glint', { ...over(spot(fx.random(0, 1), fx.random(0.2, 0.8) * reach), 0.35), size: 0.7, life: 0.3, color: '#ffffff' });
    if (tick % 24 === 12) {
      // One of them bursts.
      const at = over(spot(fx.random(0, 1), fx.random(0.2, 0.8) * reach), 0.7);
      fx.glints(at, 4, ['#ffffff', LATHER[2]], { reach: 0.6, size: 0.5, life: 0.22 });
    }
  },
};

const SPLASH = struck(WATER[1], [
  { kind: 'drop', colors: WATER, count: 8, speed: 9, up: 3, size: 0.42, life: 0.5 },
  { kind: 'suds', colors: LATHER, count: 2, speed: 4, up: 2, size: 0.4, life: 0.7 },
], 1.5);

/** Water that winds up around the car, `r` metres from its middle, in so many skins. */
function drawWhirl({ shapes }: Pen, { pose, now }: Stand, r: number, high: number, skins: number, solid: number): void {
  for (let k = 0; k < skins; k++) {
    const out = r * (1 - 0.14 * k);
    shapes.whirl.add(pose.x, pose.y + 0.05 + 0.3 * k * high, pose.z, out, high * (1 - 0.22 * k), out, rgb(k % 2 ? '#ffffff' : WATER[1]), solid * (1 - 0.15 * k), now * (9 - 2 * k) + 2 * k);
  }
}

/** What flies off anything that spins: to one side of it, and outwards. */
function sheds(fx: Fx, { c, pose }: Stand, turn: number, r: number, high: number): void {
  const a = turn * 0.9;
  const v = fx.random(5, 9);
  fx.add('drop', {
    x: pose.x + r * Math.sin(a), y: pose.y + fx.random(0.2, high), z: pose.z + r * Math.cos(a), vx: c.vx * 0.7 + Math.sin(a) * 2 + Math.cos(a) * v, vy: fx.random(0.5, 3), vz: c.vz * 0.7 + Math.cos(a) * 2 - Math.sin(a) * v,
    size: fx.random(0.26, 0.5), life: 0.5, color: fx.pick(WATER), stain: turn % 12 === 0 ? 0.34 : 0,
  });
}

/** Khiên Xoáy Nước: ribbons of water wind up around the car. */
const whirl: SkillLook = {
  begins(fx, s) {
    rises(fx, s, 1.7 * s.spec.radius, WATER[1], [
      { kind: 'drop', colors: WATER, count: 14, speed: 8, up: 7, size: 0.45, life: 0.7, stain: 0.34 },
      { kind: 'suds', colors: LATHER, count: 7, speed: 4, up: 3, size: 0.6, life: 1.1 },
    ]);
    fx.splash(s.pose, s.spec.radius * 1.5, 1.5, WATER[1], 0.55);
  },
  ends(fx, s) {
    fx.burst('drop', middleOf(s), 10, WATER, { speed: 6, up: 3, size: 0.36, life: 0.5 });
    fx.glints(middleOf(s), 6, ['#ffffff', WATER[1]], { reach: 0.6 * wideOf(s.spec), size: 0.9, life: 0.4 });
  },
  runs(fx, s, turn) {
    if (turn % 3 === 0) sheds(fx, s, turn, 0.55 * wideOf(s.spec), 1.6);
    if (turn % 9 === 0) fx.add('suds', { ...around(s.pose, fx.random(0, 1), s.spec.radius, fx.random(0.4, 1.4)), vx: s.c.vx * 0.9, vy: fx.random(1, 2), vz: s.c.vz * 0.9, size: fx.random(0.25, 0.5), life: 0.9, color: fx.pick(LATHER) });
  },
  draw(pen, s, course) {
    const r = (0.5 * wideOf(s.spec) + 0.25) * comes(course, 0.25) * (1 + 0.06 * (course.lit?.glow ?? 0));
    if (r <= 0) return;
    drawWhirl(pen, s, r, 0.72 * s.spec.size.height, 2, flickers(course.left) ? 0.3 : 0.9);
    drawRim(pen, s, r + 0.1, rgb(WATER[1]), 0.45, course.left);
  },
  hit: SPLASH,
};

/** Laundry in a whirl, which tumbles as it does behind the door of a washing machine. Now and then it is a whole ball of it. */
function tumbles({ shapes }: Pen, i: number, { x, y, z }: Point, size: number, now: number): void {
  const [shape, big] = i % 4 === 3 ? [shapes.bundle, 0.8] : [shapes.shirt, 1];
  shape.add(x, y, z, big * size, big * size, big * size, rgb(CLOTHES[i % CLOTHES.length]), 0, now * 4 + 2 * i, now * 5 + i);
}

/** How much laundry goes round and round in the whirl, and how much of it is on its way in. */
const LOAD = { inside: 6, coming: 7 };
/** With an item a tornado of water stands around the car (cyclone.ts), and all its laundry is in it. Shots skid off it. It drags in whoever is near, and throws them far out again. */
const maelstrom: SkillLook = {
  begins(fx, s) {
    const r = shieldIn(s).radius ?? 4;
    rises(fx, s, r, WATER[2], [
      { kind: 'drop', colors: WATER, count: 22, speed: 13, up: 7, size: 0.55, life: 0.7, stain: 0.4 },
      { kind: 'smoke', colors: FOAM, count: 8, speed: 12, up: 1.5, size: 1.2, life: 0.5 },
    ]);
    fx.splash(s.pose, 0.9 * r, 2, WATER[1], 0.6);
  },
  ends(fx, s) {
    const r = shieldIn(s).radius ?? 4;
    fx.hoop(over(s.pose, 0.08), r, WATER[1], 0.4);
    fx.burst('drop', s.pose, 18, WATER, { speed: 9, up: 4, size: 0.5, life: 0.6, height: 0.6, stain: 0.36 });
    fx.burst('suds', middleOf(s), 6, LATHER, { speed: 6, up: 2, size: 0.6, life: 1 });
    fx.burst('shirt', middleOf(s), 5, CLOTHES, { speed: 8, up: 5, size: 0.9, life: 0.9 });
  },
  runs(fx, s, turn) {
    const { radius = 4, reach = 0 } = shieldIn(s);
    sheds(fx, s, turn, 0.92 * radius, 1.4);
    // Foam that runs in over the ground, to the foot of the whirl.
    if (turn % 3) return;
    const life = 0.55;
    const from = s.spec.radius + reach * fx.random(0.7, 1);
    const [a, b] = [around(s.pose, 0.07 * turn, from, 0.3), around(s.pose, 0.07 * turn + 0.13, 0.8 * radius, 0.5)];
    fx.add(turn % 2 ? 'suds' : 'smoke', { ...a, vx: (b.x - a.x) / life, vy: 0.4, vz: (b.z - a.z) / life, size: fx.random(0.4, 0.75), life, color: fx.pick(turn % 2 ? LATHER : FOAM) });
  },
  draw(pen, s, course) {
    const { pose, spec, now } = s;
    const grown = drawCyclone(pen, s, course, rgb(WATER[2]), rgb(WATER[1]));
    if (!grown) return;
    const { radius = 4, reach = 0 } = shieldIn(s);
    for (let i = 0; i < LOAD.inside; i++) tumbles(pen, i, around(pose, now * 1.2 + i / LOAD.inside, radius * grown * (0.74 + 0.12 * (i % 2)), 0.9 + 0.5 * Math.sin(now * 5 + i * 2)), 0.95 * grown, now);
    // What it sucks in from as far as it drags cars: faster and faster, and round it on the way.
    for (let i = 0; i < LOAD.coming; i++) {
      const t = (now * 0.75 + (i * 0.618) % 1) % 1;
      const far = spec.radius + reach - (spec.radius + reach - 0.85 * radius) * t ** 1.8;
      const at = around(pose, i / LOAD.coming + now * 0.12 + 0.4 * t ** 2, far, 0);
      // Over the ground there, but not down the edge of a floor.
      const y = Math.max(pose.y - 1, pen.floor({ ...at, y: pose.y + 1.5 })) + 0.45 + 0.7 * t ** 2;
      tumbles(pen, i, { ...at, y }, 0.95 * grown * Math.min(1, 5 * t, 8 * (1 - t)), now + i);
    }
  },
  hit(fx, s, at, way) {
    SPLASH(fx, s, at, way);
    fx.splash({ ...at, y: s.pose.y }, 1, 1.4, WATER[1], 0.4);
  },
};

/** Metres from side to side of the ball that the car rolls up into, and turns a second. */
const ROLL = { size: 3.1, turns: 2.6 };
/** Tăng Tốc Xoay with an item: the car is a ball that rolls (carView.ts hides the rest of it). */
const roll: SkillLook = {
  begins(fx, s) {
    s.view.kick(0, 5);
    fx.flash(middleOf(s), 3.4, '#ffffff', 0.09);
    fx.hoop(over(s.pose, 0.08), s.spec.radius * 3, '#ffffff', 0.32);
    fx.splash(s.pose, s.spec.radius * 1.6, 1.8, WATER[1], 0.55);
    fx.burst('smoke', middleOf(s), 12, FOAM, { speed: 7, up: 2.5, size: 1.4, life: 0.5 });
    fx.burst('suds', middleOf(s), 8, LATHER, { speed: 5, up: 3, size: 0.6, life: 1 });
  },
  ends(fx, s) {
    fx.flash(middleOf(s), 2.8, '#ffffff', 0.08);
    fx.burst('smoke', middleOf(s), 12, FOAM, { speed: 7, up: 2, size: 1.4, life: 0.5 });
    fx.burst('suds', middleOf(s), 6, LATHER, { speed: 5, up: 2, size: 0.55, life: 0.9 });
  },
  runs(fx, s, turn) {
    const { c } = s;
    const tail = { ...tailOf(s, 0.25), y: s.c.y + 0.25 };
    fx.add('drop', { ...tail, vx: c.vx * 0.3 + fx.random(-4, 4), vy: fx.random(2, 6), vz: c.vz * 0.3 + fx.random(-4, 4), size: fx.random(0.3, 0.52), life: 0.6, color: fx.pick(WATER), stain: turn % 8 === 0 ? 0.4 : 0 });
    if (turn % 3 === 0) fx.add('suds', { ...tail, vx: c.vx * 0.2 + fx.random(-1.5, 1.5), vy: 1.4, vz: c.vz * 0.2 + fx.random(-1.5, 1.5), size: fx.random(0.3, 0.6), life: 1, color: fx.pick(LATHER) });
    if (turn % 4 === 0) fx.add('smoke', { ...tail, vx: c.vx * 0.2, vy: 0.8, vz: c.vz * 0.2, size: fx.random(0.7, 1.1), life: 0.4, color: fx.pick(FOAM) });
  },
  draw(pen, s, course) {
    const { pose, now, view } = s;
    const { shapes } = pen;
    const size = ROLL.size * comes(course, 0.18, 0.08);
    if (size <= 0) return;
    shapes.roller.add(pose.x, pose.y + 0.5 * size, pose.z, size, size, size, PLAIN, 1, pose.yaw, -course.since * ROLL.turns * TURN);
    // The wind of it, on both sides
    for (const side of [-1, 1]) {
      const at = around(pose, side * 0.25, 0.5 * size, 0.5 * size);
      shapes.hoop.add(at.x, at.y, at.z, 0.42 * size, 1, 0.42 * size, rgb(WATER[1]), 0.8, pose.yaw + (side * Math.PI) / 2, -Math.PI / 2, now * 9);
    }
    pen.ring(shapes.dashes, over(pose, 0.08), 0.66 * size, 1, rgb(view.color), 0.95, now * 6);
    pen.ring(shapes.wall, pose, 0.66 * size, 0.6, rgb(GOLD), 0.45);
  },
};

export const washingMachine: KitLook = {
  shot: laundry,
  cone: tornado,
  seed: bubble,
  pool: foam,
  defense: [whirl, maelstrom],
  move: [
    sprint(
      { shape: 'jet', thick: 0.32, long: 2.5, out: 0.1, color: PLAIN }, WATER[1],
      [
        { kind: 'drop', colors: WATER, count: 14, speed: 12, up: 5, size: 0.48, life: 0.7, stain: 0.36 },
        { kind: 'smoke', colors: FOAM, count: 6, speed: 7, up: 1.5, size: 1, life: 0.45 },
        { kind: 'suds', colors: LATHER, count: 6, speed: 6, up: 2, size: 0.5, life: 0.9 },
      ],
      [
        { kind: 'drop', colors: WATER, every: 3, speed: 10, up: 3, size: 0.45, life: 0.55 },
        { kind: 'suds', colors: LATHER, every: 4, speed: 5, up: 1.5, size: 0.5, life: 0.9 },
        { kind: 'smoke', colors: FOAM, every: 5, speed: 5, size: 0.85, life: 0.32 },
      ],
    ),
    roll,
  ],
  // The whirl throws somebody out, in a gush of water, with some of its laundry.
  tosses(fx, at, way) {
    fx.flash(at, 3.4, '#ffffff', 0.08);
    fx.hoop(at, 2.7, '#ffffff', 0.25, way);
    fx.hoop(at, 1.9, WATER[2], 0.4, way);
    fx.splash({ ...at, y: fx.floor(at) }, 1.3, 2.2, WATER[1], 0.45);
    fx.spray('drop', at, way, 10, WATER, { speed: 13, up: 6, size: 0.5, life: 0.7, stain: 0.4 });
    fx.spray('shirt', at, way, 3, CLOTHES, { speed: 14, up: 6, size: 0.9, life: 0.8 });
    fx.spray('suds', at, way, 4, LATHER, { speed: 7, up: 3, size: 0.55, life: 0.9 });
  },
  slams(fx, at, way) {
    fx.flash(at, 4.4, '#ffffff', 0.09);
    fx.hoop(at, 3, '#ffffff', 0.25, way);
    fx.hoop(at, 2.1, WATER[1], 0.4, way);
    fx.spray('drop', at, way, 16, WATER, { speed: 13, up: 6, size: 0.5, life: 0.8, stain: 0.4 });
    fx.spray('suds', at, way, 6, LATHER, { speed: 6, up: 3, size: 0.6, life: 1 });
    fx.burst('star', at, 5, [SPARK, '#ffffff'], { speed: 9, up: 6, size: 0.75, life: 0.28 });
  },
};
