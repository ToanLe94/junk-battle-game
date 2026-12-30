import type { ShieldSkill } from '../../game/tuning';
import { pop } from '../ease';
import type { Fx } from '../fx';
import { facing } from '../ground';
import { packLife, packStill } from '../liquid';
import { OWN_ORB } from '../orb';
import { FOAM, POO, SHIELD, SPARK, WATER, rgb, type Rgb } from '../palette';
import { rings, swell, type ShotLook } from '../shotKit';
import { PLAIN, TURN, backOf, comes, drawPull, drawRim, flickers, middleOf, over, shieldIn, sprint, tailOf, wideOf, type SkillLook, type Stand } from '../skillKit';
import type { MineLook, WhirlLook } from '../trapKit';
import type { KitLook } from './kit';

// Bồn Cầu: poo, a plunger, a lid and a lot of water.

/** The light of a hit, before the mess. */
const CREAM = '#fff3d6';
/** Metres from side to side, once it is out of the barrel and has swollen up. */
export const POO_SIZE = 0.95;

/** A cartoon heap with a face, spinning like a top. Brown for everybody: whose it is shows in the rings it leaves behind. */
const poo: ShotLook = {
  kick: [1, 0],
  stain: POO.body,
  draw(shapes, at, color) {
    const size = POO_SIZE * swell(at);
    // Every one starts at another angle, or two fired together would spin as one.
    shapes.poo.add(at.x, at.y, at.z, size, size, size, PLAIN, 1, at.yaw + at.flown * 0.3 + at.id * 2.4, 0.2 * Math.sin(at.flown * 0.9 + at.id));
    rings(shapes, at, POO_SIZE, color);
  },
  rest(shapes, { x, y, z }, size, yaw) {
    shapes.poo.add(x, y, z, size, size, size, PLAIN, 1, yaw);
  },
  trail(fx, at, tick) {
    if (tick % 2 === 0) {
      fx.add('drop', {
        x: at.x + fx.random(-0.2, 0.2), y: at.y + fx.random(-0.2, 0.2), z: at.z + fx.random(-0.2, 0.2), vy: fx.random(-1, 1.5),
        size: fx.random(0.16, 0.3), life: 0.3, color: fx.pick(POO.bits),
      });
    }
    if (tick % 5 === 0) fx.add('glint', { x: at.x, y: at.y, z: at.z, size: 0.5, life: 0.2, color: POO.twinkle });
  },
  muzzle(fx, tip, way, { vx, vz }, color) {
    fx.add('hoop', { ...tip, vx, vz, size: 0.8, life: 0.16, color: CREAM, ...facing(way) });
    fx.add('star', { ...tip, vx, vz, size: 1.3, life: 0.06, color });
    for (let i = 0; i < 3; i++) {
      fx.add('drop', {
        ...tip, vx: vx + way.x * 7 + fx.random(-3, 3), vy: way.y * 7 + fx.random(0, 3), vz: vz + way.z * 7 + fx.random(-3, 3),
        size: fx.random(0.14, 0.26), life: 0.3, color: fx.pick(POO.bits),
      });
    }
    fx.glints(tip, 2, [POO.twinkle, '#ffffff'], { reach: 0.6, size: 0.5, life: 0.18 });
  },
  hitCar(fx, at, out) {
    fx.flash(at, 1.8, CREAM, 0.06);
    fx.hoop(at, 1.2, CREAM, 0.2, out);
    fx.spray('drop', at, out, 9, POO.bits, { speed: 8, up: 3, size: 0.42, life: 0.7, stain: 0.42 });
    fx.glints(at, 3, [POO.twinkle, '#ffffff'], { reach: 1.1, size: 0.7, life: 0.3 });
    fx.wisps({ x: at.x, y: at.y + 0.3, z: at.z }, 2, POO.stink, { size: 0.9, life: 1.1, spread: 0.4 });
  },
  blocked(fx, at, out) {
    fx.flash(at, 1.4, SHIELD, 0.08);
    fx.hoop(at, 1.4, SHIELD, 0.24, out);
    fx.spray('drop', at, out, 6, POO.bits, { speed: 9, up: 2, size: 0.34, life: 0.5, stain: 0.3 });
    fx.glints(at, 3, ['#ffffff', SHIELD], { reach: 1, size: 0.6, life: 0.25 });
  },
  hitWall(fx, at, out) {
    fx.splat({ x: at.x + out.x * 0.05, y: at.y + out.y * 0.05, z: at.z + out.z * 0.05 }, fx.random(0.7, 0.95), POO.body, 3.2, out);
    fx.flash(at, 1, CREAM, 0.05);
    if (out.y > 0.7) fx.splash(at, 0.42, 0.75, POO.bits[1], 0.35); // on the ground it squirts up
    fx.spray('drop', at, out, 6, POO.bits, { speed: 6, up: out.y > 0.7 ? 4 : 2, size: 0.36, life: 0.6, stain: 0.34 });
    fx.wisps(at, 1, POO.stink, { size: 0.8, life: 1.2, spread: 0.3 });
  },
  spent(fx, { x, y, z }, way) {
    // It falls apart in the air and rains down a little further on.
    fx.add('smoke', { x, y, z, size: 0.7, life: 0.22, color: POO.bits[0] });
    for (let i = 0; i < 3; i++) {
      fx.add('drop', {
        x, y, z, vx: way.x * 9 + fx.random(-2, 2), vy: fx.random(0, 3), vz: way.z * 9 + fx.random(-2, 2),
        size: fx.random(0.25, 0.4), life: 1.2, color: POO.bits[i], stain: 0.4,
      });
    }
  },
};

/** Phao Thông Cống. The rubber has the colour of its owner. */
const plunger: MineLook = {
  lamp: 1.5,
  toss(fx, tip, way, size) {
    fx.spray('drop', tip, way, 7, WATER, { speed: 10, up: 2, size: 0.4 * size, life: 0.45 });
    fx.spray('smoke', tip, way, 3, FOAM, { speed: 5, up: 1, size: 0.7 * size, life: 0.3 });
  },
  // Cup first, like an arrow with a sucker. It wobbles, or whoever threw it would see nothing but the end of its handle.
  fly(shapes, { x, y, z, size, color, now }, yaw, pitch) {
    const sway = 0.3 * Math.min(1, 5 * Math.cos(pitch)); // not when it drops straight down a wall
    shapes.plunger.add(x, y, z, size, size, size, color, 0, yaw + sway * Math.sin(now * 17), Math.PI / 2 + pitch + sway * Math.cos(now * 17), now * 9);
  },
  drip(fx, { x, y, z, vx, vz }, size, tick) {
    if (tick % 2) return;
    fx.add('drop', {
      x, y, z, vx: vx * 0.2 + fx.random(-1.5, 1.5), vy: fx.random(-1, 1.5), vz: vz * 0.2 + fx.random(-1.5, 1.5),
      size: fx.random(0.18, 0.34) * size, life: 0.4, color: fx.pick(WATER),
    });
  },
  land(fx, at, size) {
    fx.splash(at, 0.55 * size, 0.7 * size, WATER[1], 0.35);
    fx.burst('drop', at, 6 * size, WATER, { speed: 2.5 * size, up: 3.5, size: 0.25 * size });
  },
  // Its cup is pressed flat, and it rocks until it holds.
  wakes(shapes, { id, x, y, z, size, color, now }, wait, since) {
    const dent = 0.45 * Math.exp(-since / 5) * Math.cos(since * 0.8);
    shapes.plunger.add(x, y, z, size * (1 + 0.5 * dent), size * (1 - dent), size * (1 + 0.5 * dent), color, 0, id * 2.4, 0.24 * wait * Math.sin(now * 19));
  },
  lurks(shapes, { id, x, y, z, size, color }, beat) {
    shapes.plunger.add(x, y, z, size, size * (1 + 0.05 * beat), size, color, 0, id * 2.4);
  },
  // Rubber and a little water.
  breaks(fx, at, size, color) {
    fx.flash(over(at, 0.8), 1.6, SPARK, 0.1);
    fx.hoop(over(at, 0.08), 1.6 * size, '#ffffff', 0.25);
    fx.burst('scrap', over(at, 0.8), 5, [color, '#d9b48a'], { speed: 5, up: 6, size: 0.24, life: 0.6 });
    fx.burst('drop', at, 5, WATER, { speed: 4, up: 5, size: 0.35, life: 0.5 });
  },
  catches(fx, at, size, color) {
    fx.flash(over(at, 0.8), 4 * size, '#ffffff', 0.08);
    fx.splash(at, 1.5 * size, 2.2 * size, WATER[1], 0.6);
    fx.hoop(over(at, 0.08), 3.4 * size + 1.6, '#ffffff', 0.3);
    fx.hoop(over(at, 0.1), 2.4 * size + 1.2, color, 0.45);
    fx.burst('drop', at, 16 * size, WATER, { speed: 3 + 2 * size, up: 6 + 3 * size, size: 0.42, life: 0.7, stain: 0.36 });
    fx.glints(over(at, 0.8), 5, ['#ffffff', color], { reach: 1.5 * size, size: 0.9, life: 0.35 });
  },
};

/** Đậy Nắp: a bubble jumps up around the car when the lid shuts, and bursts when it opens. */
const ward = (color: string, big: number): SkillLook => ({
  begins(fx, s) {
    const wide = 0.6 * wideOf(s.spec);
    fx.hoop(over(s.pose, 0.08), wide * 1.5, '#ffffff', 0.25);
    fx.flash(over(s.pose, s.spec.size.height * 0.6), 1.6, '#ffffff', 0.06);
    fx.glints(middleOf(s), 6, ['#ffffff', color], { reach: wide * 1.2, size: 0.8, life: 0.35 });
  },
  ends(fx, s) {
    const [wide, middle] = [0.6 * wideOf(s.spec), middleOf(s)];
    fx.hoop(middle, wide * 1.4, color, 0.25);
    fx.burst('drop', middle, 12, [color, '#ffffff', WATER[1]], { speed: 6, up: 4, size: 0.4, life: 0.45 });
    fx.glints(middle, 4, ['#ffffff'], { reach: wide, size: 0.6, life: 0.25 });
  },
  // Blown up like a bubble, and flickering before it bursts.
  draw(pen, s, { since, left, lit }) {
    const { pose, spec, now } = s;
    const tint: Rgb = rgb(color);
    const hit = lit !== null && lit.glow > 0.6;
    const breath = (big + 0.025 * Math.sin(now * 9) + (hit ? 0.06 : 0)) * pop(since / 0.2);
    const wide = wideOf(spec) * breath;
    pen.shapes.shell.add(pose.x, pose.y + spec.size.height * 0.48, pose.z, wide, spec.size.height * breath * 1.06, wide, tint, flickers(left) ? 0.55 : hit ? 0.45 : 0, pose.yaw);
    drawRim(pen, s, wide / 2, tint, 0.5);
  },
  hit(fx, _, at, way) {
    fx.flash(at, 2.4, color, 0.1);
    fx.hoop(at, 2, color, 0.25, way);
    fx.glints(at, 5, [color, '#ffffff'], { reach: 1.6, size: 0.9, life: 0.35 });
  },
});

/** How far the ball of water reaches from the middle of the car, and how far out it throws cars: metres. */
const orbOf = ({ spec }: Stand): number => 0.66 * wideOf(spec);
const thrownAt = (s: Stand): number => s.spec.radius + ((shieldIn(s) as ShieldSkill).near ?? 0);

/**
 * Khiên Cầu Nước, the lid with an item: a ball of water spins around the car, streaks fly around it, and under it a disc of torn rings
 * turns on the ground, as far out as it throws whoever comes close, with wind around that as far as it draws them in. Its driver sees through
 * the middle of it.
 */
const orb: SkillLook = {
  begins(fx, s) {
    const r = orbOf(s);
    fx.flash(middleOf(s), 2.4, '#ffffff', 0.07);
    fx.splash(s.pose, 1.15 * r, 2.6, WATER[1], 0.5);
    fx.swirl(s.pose, thrownAt(s), 0.7, false);
    fx.hoop(over(s.pose, 0.08), 1.2 * thrownAt(s), '#ffffff', 0.3);
    fx.burst('drop', middleOf(s), 10, WATER, { speed: 8, up: 6, size: 0.45, life: 0.6, stain: 0.34 });
  },
  // It bursts.
  ends(fx, s) {
    const r = orbOf(s);
    fx.splash(s.pose, r, 1.9, WATER[1], 0.45);
    fx.hoop(over(s.pose, 0.08), thrownAt(s), WATER[1], 0.35);
    fx.burst('drop', middleOf(s), 14, WATER, { speed: 9, up: 4, size: 0.45, life: 0.6, stain: 0.34 });
    fx.glints(middleOf(s), 5, ['#ffffff', WATER[1]], { reach: r, size: 0.8, life: 0.3 });
  },
  // Drops fly off it the way it turns.
  runs(fx, { c, pose, spec }, turn) {
    if (turn % 3) return;
    const a = fx.random(0, TURN);
    const r = 0.62 * wideOf(spec);
    fx.add('drop', {
      x: pose.x + r * Math.sin(a), y: pose.y + fx.random(0.3, 0.8) * spec.size.height, z: pose.z + r * Math.cos(a),
      vx: c.vx * 0.8 + 6 * Math.cos(a), vy: fx.random(0.5, 2.5), vz: c.vz * 0.8 - 6 * Math.sin(a), size: fx.random(0.2, 0.38), life: 0.45, color: fx.pick(WATER),
    });
  },
  draw(pen, s, course) {
    const { pose, spec, c, now, own } = s;
    const grown = comes(course, 0.22, 0.14);
    if (grown <= 0) return;
    const hit = course.lit?.glow ?? 0;
    const r = orbOf(s) * grown * (1 + 0.04 * hit);
    // Whole for as long as it lasts. In its last moment holes are torn into it, now more and now fewer.
    const torn = flickers(course.left) ? 0.72 : course.left < 0.12 ? 0.85 : 0.08;
    pen.ring(pen.shapes.orb, pose, r, 1.14 * spec.size.height * grown, rgb(WATER[2]), packStill(torn, (own ? OWN_ORB : 0) + (c.id % OWN_ORB)));
    for (let i = 0; i < 4; i++) {
      // Light on the water, now here and now there.
      const turn = Math.floor(now * 2.5 + i * 0.37) * 0.618 + i / 4;
      const beat = (now * 2.5 + i * 0.37) % 1;
      const size = 0.9 * Math.sin(Math.PI * beat) * grown;
      const at = { x: pose.x + 1.02 * r * Math.sin(turn * TURN), y: pose.y + (0.15 + 0.38 * ((turn * 7) % 1)) * spec.size.height, z: pose.z + 1.02 * r * Math.cos(turn * TURN) };
      pen.shapes.glint.add(at.x, at.y, at.z, size, size, size, PLAIN, 1, now * 2);
    }
    drawRim(pen, s, thrownAt(s) * grown, rgb(WATER[1]), 0.35, course.left);
    drawPull(pen, s, (shieldIn(s) as ShieldSkill).reach ?? 0, rgb(WATER[1]), grown, course.left);
  },
  hit(fx, _, at, way) {
    fx.flash(at, 2.4, WATER[1], 0.1);
    fx.hoop(at, 2, '#ffffff', 0.25, way);
    fx.spray('drop', at, way, 8, WATER, { speed: 9, up: 4, size: 0.42, life: 0.5 });
    fx.glints(at, 4, [WATER[1], '#ffffff'], { reach: 1.6, size: 0.9, life: 0.35 });
  },
};

/** Xả Nước: water shoots out of the tail in two jets, as if the car were a rocket. It leaves the ground wet. */
const flush = (power: number): SkillLook => {
  const jets = sprint(
    { shape: 'jet', thick: 0.34 * power, long: 2.6 * power, out: 0.07, color: PLAIN }, WATER[1],
    [
      { kind: 'drop', colors: WATER, count: 18 * power, speed: 13, up: 5, size: 0.5, life: 0.8, stain: 0.4 },
      { kind: 'smoke', colors: FOAM, count: 7, speed: 7, up: 1.5, size: 1, life: 0.45 },
    ],
    [
      { kind: 'drop', colors: WATER, every: 2, speed: 11, up: 3.5, size: 0.5, life: 0.6 },
      { kind: 'drop', colors: WATER, every: 8, speed: 7, up: 3, size: 0.5, life: 0.6, stain: 0.42 },
      { kind: 'smoke', colors: FOAM, every: 4, speed: 5, size: 0.85, life: 0.32 },
    ],
  );
  const wave = (fx: Fx, s: Stand) => {
    const { radius } = s.spec;
    fx.swirl(s.pose, radius * 2.3, 0.6, true);
    fx.splash(tailOf(s), radius * 0.95 * power, 1.5 * power, WATER[1], 0.55);
  };
  return {
    ...jets,
    begins(fx, s) {
      jets.begins(fx, s);
      wave(fx, s);
    },
    ends(fx, s) {
      const tail = tailOf(s);
      fx.hoop({ ...tail, y: s.pose.y + 0.08 }, 1.8, WATER[1], 0.3);
      fx.spray('smoke', tail, backOf(s.pose), 6, FOAM, { speed: 3, up: 1.5, size: 0.8, life: 0.4 });
    },
    runs(fx, s, turn) {
      jets.runs!(fx, s, turn);
      if (turn % 8 === 0 && s.c.grounded) fx.hoop({ ...tailOf(s), y: s.c.y + 0.06 }, 1.9, WATER[1], 0.4);
    },
  };
};

/**
 * Xả Nước Tàng Hình, the flush with an item: the car bursts into water and is gone. Its driver still sees it, as a ghost with its jets
 * (carView.ts). Everybody else sees the water it went up in, the rings it leaves on the ground, and the water it comes back out of.
 */
const vanish: SkillLook = (() => {
  const run = flush(1.35);
  const poof = (fx: Fx, s: Stand, big: number): void => {
    const { radius, size } = s.spec;
    fx.flash(middleOf(s), 2.6 * big, '#ffffff', 0.07);
    fx.splash(s.pose, 1.5 * radius * big, 0.8 * size.height * big, WATER[1], 0.55);
    fx.hoop(over(s.pose, 0.08), 3.2 * radius * big, '#ffffff', 0.3);
    fx.burst('drop', middleOf(s), 12 * big, WATER, { speed: 8, up: 7, size: 0.5, life: 0.7, stain: 0.4 });
    fx.burst('smoke', middleOf(s), 6, FOAM, { speed: 5, up: 2, size: 1.1, life: 0.4 });
  };
  return {
    begins(fx, s) {
      poof(fx, s, 1);
      fx.swirl(s.pose, s.spec.radius * 2.6, 0.7, true);
      if (s.own) run.begins(fx, s);
    },
    ends: (fx, s) => poof(fx, s, 0.8),
    runs(fx, s, turn) {
      if (s.own) return run.runs!(fx, s, turn);
      if (turn % 9 === 0 && s.c.grounded) fx.hoop({ x: s.c.x, y: s.c.y + 0.06, z: s.c.z }, 1.5, WATER[1], 0.45);
    },
    draw(pen, s, course) {
      if (s.own) run.draw(pen, s, course);
    },
  };
})();

/** How high the tornado of a whirl stands, metres, and how far it is through its own life when the whirl lets go: thin, and about to break at its waist. */
const TWISTER = { high: 10, ends: 0.8 };

/** The whirl that stands where the giant toilet has broken: a tornado of water, a splash around its foot, and water that turns on the ground as far as it has hold of the cars. */
const whirl: WhirlLook = {
  opens(fx, at, reach) {
    fx.splash(at, 0.5 * reach, 3.2, WATER[1], 0.75);
    fx.hoop(over(at, 0.06), 1.1 * reach, '#ffffff', 0.35);
  },
  draw(pen, at, reach, done, color, now) {
    const { shapes } = pen;
    shapes.tornado.add(at.x, at.y, at.z, 1.05 * reach, TWISTER.high, 1.05 * reach, rgb(WATER[2]), packLife(TWISTER.ends * done, at.id));
    // Water winds in towards its middle, and dashes in the colour of its owner show how far out it takes hold.
    const there = Math.min(1, (1 - done) / 0.15);
    pen.ring(shapes.whirl, at, reach, 0.7, rgb(WATER[1]), 0.5 * there, now * 7);
    pen.ring(shapes.whirl, at, 0.7 * reach, 1.1, rgb('#ffffff'), 0.45 * there, now * 10 + 1);
    pen.ring(shapes.swirl, over(at, 0.05), 0.55 * reach, 1, PLAIN, there, now * 9);
    pen.ring(shapes.dashes, over(at, 0.09), reach + 0.28, 1, color, 0.9 * there, now * 3);
  },
};

export const toilet: KitLook = {
  shot: poo,
  mine: plunger,
  whirl,
  defense: [ward(SHIELD, 1.18), orb],
  move: [flush(1), vanish],
  // The ball of water throws somebody out.
  tosses(fx, at, way) {
    fx.flash(at, 3.2, '#ffffff', 0.08);
    fx.hoop(at, 2.6, '#ffffff', 0.25, way);
    fx.hoop(at, 1.9, WATER[1], 0.38, way);
    fx.splash({ ...at, y: fx.floor(at) }, 1.3, 2.2, WATER[1], 0.45);
    fx.spray('drop', at, way, 10, WATER, { speed: 13, up: 6, size: 0.5, life: 0.7, stain: 0.4 });
  },
  blasts: {
    // The whirl lets go: the water in it flies out with everybody it had.
    attack(fx, at, reach) {
      const ground = { x: at.x, y: fx.floor(at), z: at.z };
      fx.flash(over(ground, 2), 0.9 * reach, '#ffffff', 0.1);
      fx.splash(ground, 0.7 * reach, 4, WATER[1], 0.7);
      fx.hoop(over(ground, 0.08), 1.3 * reach, '#ffffff', 0.32);
      fx.hoop(over(ground, 0.1), reach, WATER[2], 0.5);
      fx.ring(ground, reach, WATER[1], 2, 0.4);
      fx.burst('drop', over(ground, 1), 16, WATER, { speed: 2.2 * reach, up: 9, size: 0.7, life: 0.9, stain: 0.5 });
    },
  },
};
