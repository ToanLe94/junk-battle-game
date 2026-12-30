import { describe, expect, it } from 'vitest';
import { has } from '../../src/game/effects';
import { orderItem } from '../../src/game/items';
import { ATTACK, DEFENSE, FAN, GIANT, MOVE, TRAP, type GunSkill, type MineSkill, type SprintSkill, type WardSkill } from '../../src/game/tuning';
import { SEATS } from '../../src/net/lobby';
import { packAura } from '../../src/render/aura';
import { ahead, type Pose } from '../../src/render/carView';
import { facing } from '../../src/render/ground';
import { buildCameraTuning } from '../../src/render/cameraRig';
import { ORB_DISC } from '../../src/render/orb';
import { AURA_TONES, KIND_COLORS, PLAYER_COLORS, rgb } from '../../src/render/palette';
import { Particles } from '../../src/render/particles';
import type { Vec3 } from '../../src/render/rig';
import { aimAt, aimTo, flat, lay, openField, random, ticksUntil, tuning } from './helpers';
import { paper, topOf, type Drawn } from './paper';
import { Show, around, auraOf, isAura, near, puffs, stuck } from './show';

// [E1] and so on are criteria in design/systems/effects.md, section 9. What the effects look like is checked in the
// browser (tests/e2e/effects.spec.ts); here: what is drawn, where, for whom and for how long. This is Bồn Cầu and what all
// cars share; the shots, traps and skills of the other nine are in shotLooks, trapLooks and skillLooks.test.ts.

const model = (id: string) => tuning.cars.findIndex((c) => c.id === id);
const [TOILET, LAVABO, TOASTER] = ['toilet', 'lavabo', 'toaster'].map(model);
const [, mine, ward, sprint] = tuning.cars[TOILET].kit as unknown as [unknown, Required<MineSkill>, WardSkill, SprintSkill];

describe('the shots of Bồn Cầu', () => {
  it('[E1] are a cartoon heap for everybody, with rings in the colour of its player behind it', () => {
    const show = new Show([[TOILET, 0, 0], [LAVABO, 0, 44]]);
    show.run(1, { attack: true });
    show.run(4);
    const drawn = show.draw();
    const [poo, ...more] = drawn.filter((d) => d.shape === 'poo');
    expect(more).toEqual([]);
    expect(poo.color).toEqual([1, 1, 1]); // its own brown, whoever fired it
    expect(poo.z).toBeGreaterThan(5);
    expect(drawn.some((d) => d.shape === 'bolt')).toBe(false);

    // Not the one at the barrel, which is the puff of the shot itself.
    const rings = drawn.filter((d) => d.shape === 'hoop' && d.z > 1);
    expect(rings.length).toBeGreaterThan(1);
    for (const ring of rings) {
      expect(ring.color).toEqual(rgb(PLAYER_COLORS[0]));
      expect(Math.abs(ring.x)).toBeLessThan(0.6);
      expect(ring.z).toBeLessThan(poo.z); // behind it, where it does not cover the heap
      expect(topOf(ring)[2]).toBeCloseTo(1, 5); // and facing the way it flies
    }
  });

  it('[E1] stay what they are when a mirror sends them back, with the rings of their new owner', () => {
    // Lò Nướng with its golden shield. Its own shots would be slices of toast.
    const show = new Show([[TOILET, 0, 0], [TOASTER, 0, 30]]);
    aimAt(show.stage, 0, 1);
    show.give(1, DEFENSE);
    show.tap(1, 'defense');
    expect(has(show.car(1), 'mirror')).toBe(true);
    show.run(1, { attack: true });
    const events = show.run(14);
    expect(events.some((e) => e.type === 'mirrored')).toBe(true);
    show.run(3); // far enough on its way back to leave a ring
    const back = show.world.projectiles.filter((p) => p.owner === 1);
    expect(back.length).toBeGreaterThan(0);
    expect(back.every((p) => p.model === TOILET)).toBe(true);
    const drawn = show.draw();
    expect(drawn.filter((d) => d.shape === 'poo').length).toBeGreaterThan(0);
    expect(drawn.some((d) => d.shape === 'hoop' && d.y > 1 && d.color === rgb(PLAYER_COLORS[1]))).toBe(true);
  });
});

describe('what a hit leaves behind', () => {
  it('[E2] a blot on the car for each shot, which goes where the car goes and is gone after 1.5 s', () => {
    const show = new Show([[TOILET, 0, 0], [LAVABO, 0, 12]]);
    aimAt(show.stage, 0, 1);
    show.run(1, { attack: true });
    show.run(12);
    expect(show.car(1).hp).toBe(tuning.cars[LAVABO].hp - 10);
    const blots = stuck(show, 1);
    expect(blots).toHaveLength(2);
    for (const blot of blots) {
      expect(blot.z).toBeLessThan(12); // on the side the shots came from
      expect(topOf(blot)[2]).toBeLessThan(-0.8); // and facing that way
    }

    // The car is put somewhere else and turned around: they come along, still on the same part of it.
    const car = show.car(1);
    Object.assign(car, { x: 30, z: -7, yaw: Math.PI });
    const moved = stuck(show, 1);
    expect(moved).toHaveLength(2);
    for (const blot of moved) {
      expect(blot.z).toBeGreaterThan(-7);
      expect(topOf(blot)[2]).toBeGreaterThan(0.8);
    }
    show.run(60);
    expect(stuck(show, 1)).toHaveLength(2);
    show.run(30);
    expect(stuck(show, 1)).toEqual([]);
  });

  it('[E2] a car that turns over in the air takes its blots along, and what waits on its roof', () => {
    const show = new Show([[TOILET, 0, 0], [TOILET, 0, 12]]);
    aimAt(show.stage, 0, 1);
    show.run(1, { attack: true });
    show.run(12);
    show.give(1, GIANT);
    show.run(1);
    const [before, [giant]] = [stuck(show, 1), show.all('thing')];
    expect(before).toHaveLength(2);
    // Upside down, turned around its middle, which is 1.5 m up.
    Object.assign(show.views[1], { over: Math.PI, spot: (pose: Pose, [right, up, on]: Vec3) => ahead(pose, [right, 3 - up, -on]) });
    const after = show.all('splat').filter((d) => near(d, show.car(1), 1.7) && d.y < 2.7);
    expect(after).toHaveLength(2);
    after.forEach((blot, i) => {
      expect(blot.y).toBeCloseTo(3 - before[i].y, 6);
      expect(blot.z - 12).toBeCloseTo(12 - before[i].z, 6);
      expect(topOf(blot)[2]).toBeGreaterThan(0.8); // it looked the other way, towards the shots
    });
    const [thing] = show.all('thing');
    expect(thing.y).toBeCloseTo(3 - giant.y, 1);
    expect(topOf(thing)[1]).toBeCloseTo(-1, 6);
    // And a hand of shots, which hangs 0.62 m over the roof
    show.give(1, FAN);
    show.run(1);
    const hung = show.draw().filter((d) => near(d, show.car(1), 1.3) && Math.abs(d.y - (3 - 2.2 - 0.62)) < 0.08);
    expect(hung.length).toBeGreaterThanOrEqual(5);
  });

  it('[E2] a car carries five blots at most, and comes back clean after it was knocked out', () => {
    const show = new Show([[TOILET, 0, 0], [LAVABO, 0, 9]]);
    aimAt(show.stage, 0, 1);
    for (let i = 0; i < 8; i++) {
      show.car(0).slots[0].wait = 0; // no waiting between salvos
      show.run(1, { attack: true });
      show.run(7);
    }
    expect(stuck(show, 1)).toHaveLength(5);
    show.car(1).hp = 1;
    show.car(0).slots[0].wait = 0;
    show.run(1, { attack: true });
    show.run(8);
    expect(show.car(1).alive).toBe(false);
    expect(show.all('splat').filter((d) => d.y > 0.3)).toEqual([]); // nothing of a wreck is drawn
    // It is back at once, long before the blots would have gone by themselves.
    show.car(1).respawnTime = 1;
    expect(show.run(1).some((e) => e.type === 'respawn')).toBe(true);
    expect(show.car(1).alive).toBe(true);
    expect(show.all('splat').filter((d) => d.y > 0.3)).toEqual([]);
  });

  it('[E3] a blot lying flat where a shot met the ground, and one on a wall that faces back along the shot', () => {
    const fence = openField([{ kind: 'box', x: 0, z: 12, width: 200, length: 0.6, height: 6, thin: true }]);
    const show = new Show([[TOILET, 0, 0]], fence);
    show.car(0).aimPitch = -0.45;
    show.tap(0, 'attack');
    show.run(12);
    const onGround = show.all('splat').filter((d) => d.width > 0.5);
    expect(onGround).toHaveLength(2);
    for (const blot of onGround) {
      expect(blot.y).toBeLessThan(0.2);
      expect(blot.z).toBeCloseTo(3.25 / Math.tan(0.45), 0);
      expect(topOf(blot)[1]).toBeGreaterThan(0.95);
    }

    const wall = new Show([[TOILET, 0, 0]], fence);
    wall.tap(0, 'attack');
    wall.run(12);
    const onWall = wall.all('splat').filter((d) => d.y > 1);
    expect(onWall).toHaveLength(2);
    for (const blot of onWall) {
      expect(blot.z).toBeGreaterThan(11);
      expect(blot.z).toBeLessThan(12);
      expect(topOf(blot)[2]).toBeLessThan(-0.95);
    }
    // They stay for three seconds, and then they are gone.
    wall.run(170);
    expect(wall.all('splat').filter((d) => d.y > 1)).toHaveLength(2);
    wall.run(30);
    expect(wall.all('splat').filter((d) => d.y > 1)).toEqual([]);
  });

  it('[E3] nothing hanging in the air where a shot ran out of range: it rains down and leaves small blots on the ground', () => {
    const show = new Show([[TOILET, 0, 0]]);
    show.tap(0, 'attack');
    const events = show.run(30);
    expect(events.filter((e) => e.type === 'spent')).toHaveLength(2);
    expect(show.all('splat')).toEqual([]);
    show.run(50);
    const blots = show.all('splat');
    expect(blots.length).toBeGreaterThan(2);
    for (const blot of blots) {
      expect(blot.y).toBeLessThan(0.1);
      expect(blot.z).toBeGreaterThan(45);
      expect(blot.width).toBeLessThan(0.5);
    }
  });
});

describe('bits and blots', () => {
  it('[E4] are never more than 700 at once, of which 56 blots, however much is thrown about', () => {
    const particles = new Particles(flat);
    const { drawn, shapes } = paper();
    for (let i = 0; i < 300; i++) particles.add('splat', { x: i, y: 0, z: 0, size: 1, life: 5, color: '#ffffff' });
    particles.draw(shapes, 0);
    expect(drawn.map((d) => d.x)).toEqual(Array.from({ length: 56 }, (_, i) => 244 + i)); // the newest stay

    const r = random(4);
    for (let tick = 0; tick < 240; tick++) {
      for (let i = 0; i < 40; i++) {
        particles.add('drop', { x: r() * 50, y: r() * 2, z: r() * 50, vx: r() * 8 - 4, vy: r() * 6, vz: r() * 8 - 4, size: 0.4, life: 1.5, color: '#ffffff', stain: 0.4 });
      }
      particles.tick();
      expect(particles.active).toBeLessThanOrEqual(700);
      if (tick % 20) continue;
      drawn.length = 0;
      particles.draw(shapes, 0);
      expect(drawn.filter((d) => d.shape === 'splat').length).toBeLessThanOrEqual(56);
    }
  });

  it('[E4] a drop that leaves a blot does so where it lands, on whatever is there, and then lies still', () => {
    const particles = new Particles(openField([{ kind: 'box', x: 4, z: 0, width: 7, length: 4, height: 0.5 }]));
    const { drawn, shapes } = paper();
    particles.add('drop', { x: 0, y: 2, z: 0, vx: 3, size: 0.4, life: 3, color: '#b9632c', stain: 0.4 });
    const picture = () => {
      drawn.length = 0;
      particles.draw(shapes, 0);
      return drawn[0];
    };
    for (let i = 0; i < 12; i++) particles.tick();
    expect(picture()).toMatchObject({ shape: 'drop' });
    for (let i = 0; i < 30; i++) particles.tick();
    const blot = picture();
    expect(blot).toMatchObject({ shape: 'splat', color: rgb('#b9632c') });
    expect(blot.y).toBeCloseTo(0.54, 2);
    expect(blot.x).toBeGreaterThan(0.8);
    expect(topOf(blot)[1]).toBe(1);
    for (let i = 0; i < 30; i++) particles.tick();
    expect(picture().x).toBe(blot.x);
  });

  it('a flat shape can be turned to face any way', () => {
    const r = random(9);
    for (let i = 0; i < 200; i++) {
      const way = [r() - 0.5, r() - 0.5, r() - 0.5];
      const long = Math.hypot(...way);
      const top = topOf(facing({ x: way[0] / long, y: way[1] / long, z: way[2] / long }));
      top.forEach((v, k) => expect(v).toBeCloseTo(way[k] / long, 6));
    }
    expect(topOf(facing({ x: 0, y: 1, z: 0 }))).toEqual([-0, 1, -0]);
    expect(topOf(facing({ x: 0, y: -1, z: 0 }))[1]).toBeCloseTo(-1, 9);
  });
});

describe('Phao Thông Cống', () => {
  it('[E5] flies cup first and grows up on the way, with a ring where it will land, for everybody to see', () => {
    // Thrown from 60 m away by somebody else: what lies there could not be seen from here, what flies there can.
    const show = new Show([[TOILET, 0, 0], [TOILET, 0, 60]], flat, 1);
    aimTo(show.stage, 0, 0, 0, 24);
    const thrown = show.tap(0, 'trap');
    expect(thrown.filter((e) => e.type === 'mineThrown')).toHaveLength(1);
    const [small] = show.all('plunger');
    expect(small.color).toEqual(rgb(PLAYER_COLORS[0]));
    expect(small.width).toBeLessThan(0.7);
    const rings = show.all('dashes');
    expect(rings).toHaveLength(1);
    expect(rings[0].width).toBeCloseTo(mine.reach, 9);

    show.run(12);
    let turned = 0;
    ticksUntil(() => !show.world.mines[0].flying, () => {
      const [m] = show.world.mines;
      const [cup] = show.all('plunger');
      expect(cup).toMatchObject({ width: 1, height: 1, length: 1, x: m.x, y: m.y, z: m.z });
      // The handle, which is its top, trails behind it. It sways a little around that.
      const speed = Math.hypot(m.vx, m.vy, m.vz);
      const along = topOf(cup).map((v, k) => (v * [m.vx, m.vy, m.vz][k]) / speed).reduce((a, b) => a + b);
      expect(along).toBeLessThan(-0.88);
      turned += Math.abs(along + 1);
      expect(show.all('dashes')).toHaveLength(1);
      show.run(1);
    });
    expect(turned).toBeGreaterThan(0.1); // or its thrower would only see the end of the handle
    // It came down in the middle of the ring that everybody could see from the start.
    expect(near(rings[0], show.world.mines[0], 0.05)).toBe(true);
  });

  it('[E5] rings in the colour of its owner stay behind it, never on the car it came from', () => {
    for (const kind of [-1, TRAP]) {
      const show = new Show([[TOILET, 0, 0]]);
      if (kind >= 0) show.give(0, kind);
      show.car(0).aimPitch = 0.1;
      show.tap(0, 'trap');
      const seen: Drawn[] = [];
      for (let i = 0; i < 24; i++) {
        show.run(1);
        const [m] = show.world.mines;
        for (const ring of show.all('hoop').filter((d) => d.y > 1 && d.color === rgb(PLAYER_COLORS[0]))) {
          seen.push(ring);
          expect(ring.z).toBeLessThan(m.z);
          expect(ring.z).toBeGreaterThan(2); // clear of the car
          expect(topOf(ring)[2]).toBeGreaterThan(0.85);
        }
      }
      expect(seen.length).toBeGreaterThan(5);
    }
  });

  it('[E5] a mirror sends it somewhere else, and the ring goes there too. It stays a plunger, whoever it belongs to now', () => {
    const show = new Show([[TOILET, 0, 0], [TOASTER, 0, 16]]);
    show.give(1, DEFENSE);
    show.tap(1, 'defense');
    aimAt(show.stage, 0, 1);
    show.tap(0, 'trap');
    const before = show.all('dashes')[0];
    let turned = false;
    for (let i = 0; i < 60 && !turned; i++) turned = show.run(1).some((e) => e.type === 'mirrored');
    expect(turned).toBe(true);
    const after = show.all('dashes')[0];
    expect(after.z).toBeLessThan(before.z - 3);
    expect(after.color).toEqual(rgb(PLAYER_COLORS[1])); // it belongs to whoever sent it back
    expect(show.all('plunger')).toHaveLength(1);
    show.car(0).x = 30; // or it would run into it
    ticksUntil(() => !show.world.mines[0].flying, () => show.run(1));
    expect(near(after, show.world.mines[0], 0.05)).toBe(true);
    // Lò Nướng has a trap of another kind, but this one lies there, arms itself and goes off like any other.
    show.car(0).x = 8; // near enough to see it
    show.run(tuning.rules.mineArmTime + 30);
    expect(show.all('plunger')).toHaveLength(1);
    const [{ x, z }] = show.world.mines;
    Object.assign(show.car(0), { x, z: z + 1 });
    expect(show.run(2).some((e) => e.type === 'mineBurst')).toBe(true);
    expect(show.all('plunger').filter((d) => d.y > 1.5)).toHaveLength(1); // on the car it has caught
  });

  it('[E5] lands with its cup pressed flat; dashes close in on it until it is armed, then lie exactly where it goes off', () => {
    const show = new Show([[TOILET, 0, 0]]);
    show.throwMine(0, 0, 15);
    const [m] = show.world.mines;
    expect(m.arm).toBe(tuning.rules.mineArmTime);
    const [flat] = show.all('plunger');
    expect(flat.height).toBeLessThan(0.65);
    expect(flat.width).toBeGreaterThan(1.1);
    const ring = () => show.all('dashes').filter((d) => near(d, m, 0.1));
    const first = ring()[0].width;
    expect(first).toBeGreaterThan(mine.reach + 0.5);
    show.run(20);
    expect(ring()[0].width).toBeLessThan(first);
    expect(ring()[0].color).toEqual(rgb(PLAYER_COLORS[0]));
    expect(show.all('glint')).toEqual([]);

    show.run(tuning.rules.mineArmTime - 20);
    expect(show.world.mines[0].arm).toBe(0);
    expect(ring()).toHaveLength(1);
    expect(ring()[0].width).toBeCloseTo(mine.reach, 9);
    // It says that it is armed, once: a ring running out to its reach, and twinkles.
    expect(show.all('hoop').filter((d) => near(d, m, 0.1))).toHaveLength(1);
    expect(show.all('glint').length).toBeGreaterThan(1);
    show.run(40);
    expect(show.all('hoop')).toEqual([]);
    expect(show.all('glint')).toHaveLength(1); // the one that keeps blinking on its handle
  });

  it('[E5] far away, the mine of somebody else is gone half a second after it lands, and does not say that it is armed', () => {
    const show = new Show([[TOILET, 0, 0], [TOILET, 0, 50]], flat, 1);
    show.throwMine(0, 0, 20);
    const at = () => show.draw().filter((d) => ['plunger', 'dashes'].includes(d.shape));
    expect(at()).toHaveLength(2); // everybody saw it come down
    show.run(15);
    expect(at().find((d) => d.shape === 'plunger')!.width).toBeLessThan(0.6);
    show.run(15);
    expect(at()).toEqual([]);
    for (let i = 0; i < tuning.rules.mineArmTime; i++) {
      show.run(1);
      const drawn = show.draw();
      for (const shape of ['plunger', 'dashes', 'hoop', 'glint', 'wall']) expect(drawn.filter((d) => d.shape === shape && d.z < 30), shape).toEqual([]);
    }
    expect(show.world.mines[0].arm).toBe(0);
    // It is still there for whoever comes near.
    show.car(1).z = 40;
    expect(show.all('plunger')).toHaveLength(1);
    // Whoever threw it always knows where it is.
    const own = new Show([[TOILET, 0, 0]]);
    own.throwMine(0, 0, 20);
    own.car(0).z = -40;
    own.run(60);
    expect(own.all('plunger')).toMatchObject([{ width: 1, z: own.world.mines[0].z }]);
  });

  it('[E5] a giant plunger is giant on the roof of the car it holds as well, and when it flies off; only the driver under it sees past an ordinary one', () => {
    const widest = (show: Show) => Math.max(...show.all('plunger').map((d) => d.width));
    const { root, size } = tuning.cars[TOILET].boosted[TRAP] as unknown as MineSkill;
    const held = (me: number, giant: boolean) => {
      const show = new Show([[TOILET, 0, 0], [LAVABO, 30, 0]], flat, me);
      const m = lay(show.stage, { x: 0, z: -8, ...(giant ? { size, root } : {}) });
      Object.assign(show.car(1), { x: m.x + 1, z: m.z });
      show.run(20);
      const holding = widest(show);
      show.run((giant ? root : mine.root) - 19); // it was caught on the first of those
      expect(has(show.car(1), 'root')).toBe(false);
      return [holding, widest(show)];
    };
    const [ordinary, flown] = held(0, false);
    expect(ordinary).toBeLessThan(1.5);
    const [big, off] = held(0, true);
    expect(big / ordinary).toBeGreaterThan(1.6);
    expect(big).toBeLessThan(size! + 0.1); // no bigger than it was on the ground
    expect(off / flown).toBeCloseTo(1 + 0.4 * (size! - 1), 6);
    for (const wide of held(1, true)) expect(wide).toBeLessThan(1.5);
  });

  it('[E5] the plunger that held a car flies off when it lets go, in the colour of its owner', () => {
    const show = new Show([[TOILET, 0, 0], [LAVABO, 30, 0]]);
    const m = lay(show.stage, { x: 0, z: -8 });
    Object.assign(show.car(1), { x: m.x + 1, z: m.z });
    const burst = show.run(1);
    expect(burst.find((e) => e.type === 'mineBurst')).toMatchObject({ caught: 1 });
    expect(has(show.car(1), 'root')).toBe(true);
    // While it holds: one plunger on the roof, in the orange of the first player.
    const holding = show.all('plunger');
    expect(holding).toHaveLength(1);
    expect(holding[0].color).toEqual(rgb(PLAYER_COLORS[0]));
    expect(holding[0].y).toBeGreaterThan(2);

    show.run(mine.root - 1);
    expect(has(show.car(1), 'root')).toBe(true);
    show.run(1);
    expect(has(show.car(1), 'root')).toBe(false);
    const flying = show.all('plunger');
    expect(flying).toHaveLength(1);
    expect(flying[0].color).toEqual(rgb(PLAYER_COLORS[0]));
    show.run(10);
    expect(show.all('plunger')[0].y).toBeGreaterThan(flying[0].y + 0.5);
    show.run(80);
    expect(show.all('plunger')).toEqual([]);
  });
});

describe('Đậy Nắp', () => {
  it('[E6] the bubble jumps up in a fifth of a second, flickers before it bursts, and leaves a ring where it was', () => {
    const show = new Show([[TOILET, 0, 0]]);
    show.run(1, { defense: true });
    const { size } = tuning.cars[TOILET];
    const full = Math.hypot(size.width, size.length) * 1.18;
    const shell = () => show.all('shell')[0];
    expect(shell().width).toBeLessThan(full * 0.5);
    show.run(13);
    expect(shell().width).toBeGreaterThan(full * 0.95);
    expect(shell().width).toBeLessThan(full * 1.12);
    show.run(20);
    expect(Math.abs(shell().width - full)).toBeLessThan(0.12);
    expect(shell().alpha).toBe(0);
    // A ring on the ground shows how far it reaches.
    expect(show.all('hoop').some((d) => d.y < 0.2 && Math.abs(d.width - shell().width / 2) < 1e-9)).toBe(true);

    show.run(ward.duration - 34 - 24);
    const steady = new Set<number>();
    const flicker = new Set<number>();
    steady.add(shell().alpha);
    for (let i = 0; i < 23; i++) {
      show.run(1);
      flicker.add(shell().alpha);
    }
    expect([...steady]).toEqual([0]);
    expect([...flicker].sort()).toEqual([0, 0.55]);

    const end = show.run(2);
    expect(end).toContainEqual({ type: 'skill', car: 0, slot: DEFENSE, on: false });
    expect(show.all('shell')).toEqual([]);
    expect(show.all('hoop').filter((d) => d.y > 1)).toHaveLength(1);
  });

  it('[E6] with an item it is a ball of water that spins, with a ring on the ground exactly as far out as it throws cars, and dashes as far as it draws them in', () => {
    const { near = 0, reach = 0, duration } = tuning.cars[TOILET].boosted[DEFENSE] as WardSkill;
    for (const me of [0, 1]) {
      const show = new Show([[TOILET, 0, 0], [LAVABO, 30, 30]], flat, me);
      show.give(0, DEFENSE);
      show.run(1, { defense: true });
      show.run(20);
      expect(show.all('shell')).toEqual([]);
      const [orb, ...more] = show.all('orb');
      expect(more).toEqual([]);
      // Around the car, wide enough for all of it, and higher than its roof.
      const { size, radius } = tuning.cars[TOILET];
      expect(orb).toMatchObject({ x: 0, y: 0, z: 0 });
      expect(orb.width).toBeGreaterThan(Math.hypot(size.width, size.length) / 2 + 0.3);
      expect(orb.height).toBeGreaterThan(size.height);
      // It stays, and flows by itself (64 and more). For its own driver it is another one: open in the middle (32 and more of those).
      expect(orb.alpha).toBeGreaterThanOrEqual(64);
      expect((Math.floor(orb.alpha) % 64) >= 32).toBe(me === 0);
      expect(orb.alpha % 1).toBeLessThan(0.2); // whole
      const rings = show.lasting().filter((d) => d.shape === 'hoop' && Math.abs(d.y - 0.07) < 0.01 && Math.hypot(d.x, d.z) < 0.01).map((d) => d.width);
      expect(Math.max(...rings)).toBeCloseTo(radius + near, 6);
      expect(show.all('dashes').map((d) => d.width)).toEqual([expect.closeTo(radius + reach, 6)]);
      // In its last moments holes are torn into it, and then it is gone.
      show.run(duration - 30);
      const torn = show.all('orb').map((d) => d.alpha % 1);
      expect(torn).toHaveLength(1);
      expect(torn[0]).toBeGreaterThan(0.6);
      show.run(12);
      expect(show.all('orb')).toEqual([]);
    }
  });

  it('[E6] the disc of water under the ball lies as far out as it throws cars', () => {
    const { near = 0 } = tuning.cars[TOILET].boosted[DEFENSE] as WardSkill;
    const show = new Show([[TOILET, 0, 0]]);
    show.give(0, DEFENSE);
    show.run(30, { defense: true });
    const [orb] = show.all('orb');
    expect(Math.abs(orb.width * ORB_DISC - (tuning.cars[TOILET].radius + near))).toBeLessThan(0.3);
  });

  it('[E6] does not get in the way of the guns: shots leave through it, and the bubble does not light up for them', () => {
    const show = new Show([[TOILET, 0, 0], [LAVABO, 0, 40]]);
    show.run(1, { defense: true });
    show.run(30);
    show.run(1, { attack: true });
    show.run(6);
    expect(show.all('shell')).toHaveLength(1);
    expect(show.all('shell')[0].alpha).toBe(0);
    expect(show.all('poo')).toHaveLength(2);
    expect(show.kicks).toContainEqual([1, 0]);
  });
});

describe('Xả Nước', () => {
  it('[E7] starts with a whirlpool, a splash of water and a jet out of each side of the tail, for everybody to see', () => {
    for (const me of [0, 1]) {
      const show = new Show([[TOILET, 0, 0], [TOILET, 0, 30]], flat, me);
      show.tap(0, 'move');
      expect(show.all('swirl')).toHaveLength(1);
      expect(near(show.all('swirl')[0], { x: 0, z: 0 }, 0.5)).toBe(true);
      expect(show.all('splash')).toHaveLength(1);
      expect(show.all('splash')[0].z).toBeLessThan(-1); // at the tail: the player looks over the roof at the road
      show.run(20, { throttle: 1 });
      const jets = around(show, 0).filter((d) => d.shape === 'jet');
      expect(jets).toHaveLength(2);
      const { size } = tuning.cars[TOILET];
      for (const jet of jets) {
        expect(jet.z).toBeLessThan(0.4 - size.length / 2);
        expect(jet.y).toBeLessThan(1);
        expect(topOf({ yaw: jet.yaw - show.car(0).yaw, pitch: jet.pitch })[2]).toBeLessThan(-0.95); // straight back
        expect(jet.height).toBeGreaterThan(1.8);
      }
      expect(jets[0].x).toBeCloseTo(-jets[1].x, 9);
    }
  });

  it('[E7] hides nothing: name, blots, shield and mines of that car are there as ever, and its guns go on', () => {
    const show = new Show([[TOILET, 0, 0], [TOILET, 0, 12]]);
    aimAt(show.stage, 0, 1);
    show.run(1, { attack: true });
    show.run(12);
    expect(stuck(show, 1)).toHaveLength(2);
    show.tap(1, 'move');
    show.tap(1, 'defense');
    aimTo(show.stage, 1, -20, 0, 30);
    show.tap(1, 'trap');
    show.run(2, undefined, { attack: true });
    show.run(4);
    expect(has(show.car(1), 'speed')).toBe(true);
    expect(stuck(show, 1)).toHaveLength(2);
    expect(show.all('shell')).toHaveLength(1);
    expect(show.all('plunger')).toHaveLength(1);
    expect(show.all('poo')).toHaveLength(2);
    expect(show.all('jet')).toHaveLength(2);
  });

  it('[E7] while it runs, the water stays low and behind the car, out of the way of the crosshair', () => {
    const show = new Show([[TOILET, 0, 0]]);
    show.run(1, { throttle: 1, move: true });
    show.run(50, { throttle: 1 });
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      show.run(1, { throttle: 1 });
      for (const d of around(show, 0)) {
        seen.add(d.shape);
        expect(d.z, d.shape).toBeLessThan(0.5);
        expect(d.y, d.shape).toBeLessThan(2.2);
      }
    }
    expect([...seen].sort()).toEqual(['ball', 'drop', 'hoop', 'jet', 'splat']);
  });

  it('[E7] ends with a puff of foam after exactly as long as it runs, and leaves nothing behind for good', () => {
    const show = new Show([[TOILET, 0, 0]]);
    show.run(1, { move: true });
    show.run(sprint.duration / 2);
    const [full] = show.all('jet');
    show.run(sprint.duration / 2 - 2);
    const last = show.all('jet');
    expect(last).toHaveLength(2);
    expect(last[0].height).toBeLessThan(0.35 * full.height); // it is running dry
    const end = show.run(3);
    expect(end).toContainEqual({ type: 'skill', car: 0, slot: MOVE, on: false });
    expect(show.all('jet')).toEqual([]);
    expect(show.all('swirl')).toEqual([]);
    expect(puffs(show).length).toBeGreaterThan(8);
    show.run(240);
    expect(show.draw()).toEqual([]);
  });

  it('[E7] with an item the jets are thicker and a green ring runs out from under the car', () => {
    const [plain, strong] = [false, true].map((item) => {
      const show = new Show([[TOILET, 0, 0]]);
      if (item) show.give(0, MOVE);
      show.tap(0, 'move');
      const rings = show.all('hoop').filter((d) => d.color === rgb(KIND_COLORS[MOVE])).length;
      show.run(24);
      return { rings, thick: show.all('jet').reduce((sum, d) => sum + d.width, 0) };
    });
    expect([plain.rings, strong.rings]).toEqual([0, 1]);
    expect(strong.thick / plain.thick).toBeCloseTo(1.35, 2);
  });
});

describe('Xả Nước Tàng Hình', () => {
  /** Car 0 has been shot, smokes, has an item for its flush, and uses it. Car 1 stands beside its way. `me` looks at the screen. */
  function hidden(me: number): Show {
    const show = new Show([[TOILET, 0, 0], [TOILET, 9, 12]], flat, me);
    aimAt(show.stage, 1, 0);
    show.run(1, undefined, { attack: true });
    show.run(12);
    expect(stuck(show, 0)).toHaveLength(2);
    show.car(0).hp = 20;
    show.give(0, MOVE);
    show.tap(0, 'move');
    return show;
  }
  const ownAura = (show: Show) => show.auras().filter((a) => a.car === 0);

  it('[E36] the car goes up in water for everybody to see, and comes back out of water when it is over', () => {
    for (const me of [0, 1]) {
      const show = hidden(me);
      // A splash around the car itself, where for an ordinary flush there is only the one at its tail.
      const splashes = show.all('splash').filter((d) => near(d, show.car(0), 0.1));
      expect(splashes).toHaveLength(1);
      expect(splashes[0].height).toBeGreaterThan(2);
      expect(show.all('swirl').filter((d) => near(d, show.car(0), 0.5)).length).toBeGreaterThan(0);
      ticksUntil(() => !has(show.car(0), 'cloak'), () => show.run(1, { throttle: 1 }));
      const back = show.all('splash').filter((d) => near(d, show.car(0), 0.6));
      expect(back).toHaveLength(1);
      expect(back[0].height).toBeGreaterThan(1.5);
    }
  });

  it('[E36] for everybody else nothing of the car is left: no jets, no fire around it, no blots on it and no smoke, only rings on the ground where it drives', () => {
    const show = hidden(1);
    const rings: { x: number; z: number }[] = [];
    for (let i = 0; i < 120; i++) {
      show.run(1, { throttle: 1 });
      if (i < 30) continue; // the water it went up in has come down by then
      const { x, z } = show.car(0);
      expect(has(show.car(0), 'cloak')).toBe(true);
      expect(show.all('jet')).toEqual([]);
      expect(ownAura(show)).toEqual([]);
      expect(stuck(show, 0)).toEqual([]);
      expect(puffs(show).filter((d) => near(d, { x, z }, 4))).toEqual([]);
      for (const d of show.all('hoop')) if (near(d, { x, z }, 0.01)) rings.push({ x, z });
    }
    // One every 9 ticks, flat on the ground under it: 1.5 m wide where the car is 2.2.
    expect(rings.length).toBeGreaterThan(8);
    expect(rings.length).toBeLessThan(12);
    expect(new Set(rings.map(({ z }) => z.toFixed(1))).size).toBe(rings.length);
    // The same car, seen by its own driver, has all of it.
    const mine = hidden(0);
    mine.run(60, { throttle: 1 });
    expect(mine.all('jet')).toHaveLength(2);
    expect(ownAura(mine)).toHaveLength(1);
    expect(stuck(mine, 0).length).toBeGreaterThan(0);
  });

  it('[E36] which way it has left is for its driver to know: nobody else sees water shoot out of its tail, nor rings under it while it is in the air', () => {
    for (const me of [0, 1]) {
      const show = new Show([[TOILET, 0, 0], [LAVABO, 40, 40]], flat, me);
      show.give(0, MOVE);
      show.run(1, { move: true });
      const splashes = show.all('splash').map((d) => d.z);
      expect(splashes).toEqual(me === 0 ? [expect.closeTo(0, 6), expect.closeTo(-1.3, 6)] : [expect.closeTo(0, 6)]);
      expect(show.all('jet')).toHaveLength(me === 0 ? 2 : 0);
      show.run(40);
      Object.assign(show.car(0), { y: 3, vy: 6, grounded: false });
      let air = 0;
      for (; !show.car(0).grounded; air++) {
        show.run(1);
        if (!show.car(0).grounded) expect(show.all('hoop').filter((d) => d.y > 0.5)).toEqual([]);
      }
      expect(air).toBeGreaterThan(30);
      expect(has(show.car(0), 'cloak')).toBe(true);
    }
  });

  it('[E36] what it does can be seen all the same: its shots, its mine, and the ball of water of its shield', () => {
    const show = hidden(1);
    show.give(0, DEFENSE);
    aimAt(show.stage, 0, 1);
    show.run(1, { attack: true, defense: true });
    show.run(3);
    expect(has(show.car(0), 'cloak')).toBe(true);
    expect(show.all('poo').length).toBeGreaterThan(0);
    expect(show.all('orb')).toHaveLength(1);
    aimTo(show.stage, 0, -20, 0, 30);
    show.tap(0, 'trap');
    expect(show.all('plunger')).toHaveLength(1);
  });

  it('[E36] the item it has just picked up is no longer told by fire around it, and what holds its wheels still shows', () => {
    const show = hidden(1);
    show.give(0, GIANT);
    lay(show.stage, { owner: 1, x: 0, z: 0.5, reach: 3, root: 120 });
    show.run(2);
    expect(has(show.car(0), 'root')).toBe(true);
    expect(has(show.car(0), 'cloak')).toBe(true);
    expect(ownAura(show)).toEqual([]);
    expect(show.all('thing')).toEqual([]); // nor the giant toilet that waits on its roof
    expect(show.all('plunger').length).toBeGreaterThan(0); // the plunger that has it
  });
});

describe('the two kinds of Nộ', () => {
  const fan = tuning.cars[TOILET].boosted[FAN] as GunSkill;
  const TIP = 2.2; // the roof of the stand-in cars
  /** The shots that lie ready over the roof. */
  const hand = (show: Show) => show.all('poo').filter((d) => d.width < 0.6 && Math.abs(d.y - TIP - 0.62) < 0.12);

  it('[E17] Nộ Khổng Lồ puts one giant thing on the roof, Nộ Chùm one shot for each that will leave', () => {
    const show = new Show([[TOILET, 0, 0]]);
    show.give(0, GIANT);
    show.run(1);
    expect(show.all('thing')).toHaveLength(1);
    expect(hand(show)).toEqual([]);
    show.give(0, FAN);
    show.run(1);
    expect(show.all('thing')).toEqual([]);
    const ready = hand(show);
    expect(ready).toHaveLength(fan.shots);
    // Side by side in front of the turret, as they will leave: they turn with it.
    const sides = ready.map((d) => Math.atan2(d.x, d.z));
    sides.slice(1).forEach((a, i) => expect(a - sides[i]).toBeCloseTo(sides[1] - sides[0], 9));
    expect(sides[0]).toBeCloseTo(-sides[5], 9);
    show.car(0).aimYaw = 1;
    show.run(1);
    hand(show).forEach((d, i) => expect(Math.atan2(d.x, d.z)).toBeCloseTo(sides[i] + 1, 9));
  });

  it('[E17] each item lights an aura around the car for the skill it makes stronger, for everybody to see', () => {
    for (const [kind, { slot }] of tuning.items.entries()) {
      const show = new Show([[TOILET, 0, 0], [TOILET, 0, 20]], flat, 1);
      show.give(0, kind);
      show.run(1);
      const [aura, ...more] = show.auras();
      expect(more).toEqual([]);
      expect(near(aura, show.car(0), 0.1)).toBe(true);
      // Lines of light for the attack and for the trap, wind for the shield and for the move. The colour is that of the item.
      expect(aura.shape).toBe(['auraSpark', 'auraSpark', 'auraWind', 'auraWind'][slot]);
      expect(aura).toMatchObject({ kind, slot, burn: 1, car: 0, own: false });
    }
  });

  it('[E17] the auras are red for Nộ Cấp 1, orange for Nộ Cấp 2, purple for the trap, yellow for the shield, and as in the video green for the move', () => {
    const hue = (hex: string) => {
      const [r, g, b] = rgb(hex);
      return ((Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI + 360) % 360;
    };
    const light = (hex: string) => rgb(hex).reduce((sum, v, i) => sum + v * [0.3, 0.59, 0.11][i], 0);
    const [giant, trap, defense, move, fan] = AURA_TONES.map((tones) => hue(tones[2]));
    expect(Math.min(giant, 360 - giant)).toBeLessThan(12);
    expect(Math.abs(fan - 28)).toBeLessThan(6);
    expect(Math.abs(trap - 277)).toBeLessThan(12);
    expect(Math.abs(defense - 52)).toBeLessThan(6);
    expect(Math.abs(move - 144)).toBeLessThan(8);
    for (const tones of AURA_TONES) {
      // From the dark edge of what glows to its heart it only gets lighter, and never leaves its own colour.
      for (let i = 1; i < tones.length; i++) expect(light(tones[i])).toBeGreaterThan(light(tones[i - 1]) + 0.05);
      for (const tone of tones) expect(Math.abs(((hue(tone) - hue(tones[2]) + 540) % 360) - 180)).toBeLessThan(45);
    }
  });

  it('[E18] every boost of a car has an aura of its own. They lie in each other, outside of the car, and none moves when another is over', () => {
    const show = new Show([[TOILET, 0, 0], [LAVABO, 0, 20]]);
    expect(show.auras()).toEqual([]);
    for (const kind of [GIANT, TRAP, DEFENSE, MOVE]) show.give(0, kind);
    show.give(1, DEFENSE);
    show.run(1);
    const of = (car: number) => show.auras().filter((a) => a.car === car);
    const [mine, other] = [of(0), of(1)];
    expect(mine.map((a) => a.slot)).toEqual([ATTACK, TRAP, DEFENSE, MOVE]);
    expect(other.map((a) => a.slot)).toEqual([DEFENSE]);
    for (const a of mine) expect(a).toMatchObject({ burn: 1, lean: 0, own: true });
    for (const a of other) expect(a).toMatchObject({ burn: 1, lean: 0, own: false });
    for (const [auras, model] of [[mine, TOILET], [other, LAVABO]] as const) {
      const { size } = tuning.cars[model];
      for (const { width, length, height } of auras) {
        expect(width).toBeGreaterThan(size.width / 2 + 0.4);
        expect(length).toBeGreaterThan(size.length / 2 + 0.4);
        expect(height).toBeGreaterThan(0.9 * size.height);
      }
    }
    // Two of them are copies of one shape, so they have to be added in the order they are drawn in: from the car outwards.
    expect(show.draw().filter(isAura).map((d) => auraOf(d)).filter((a) => a.car === 0).map((a) => a.kind)).toEqual([MOVE, DEFENSE, TRAP, GIANT]);
    const rings = () => of(0).map(({ width, length }) => [width, length]);
    const before = rings();
    for (let i = 1; i < before.length; i++) before[i].forEach((v, k) => expect(before[i - 1][k] - v).toBeGreaterThan(0.12)); // wider than a ring is thick
    for (const slot of [ATTACK, DEFENSE]) {
      show.car(0).slots[slot].boost = 0;
      before.splice(slot === ATTACK ? 0 : 1, 1);
      expect(rings()).toEqual(before);
    }
  });

  it('[E18] whoever drives the car looks over its auras, but for the moment they flare up', () => {
    const { pivotHeight } = buildCameraTuning();
    for (const [car] of tuning.cars.entries()) {
      const show = new Show([[car, 0, 0], [car, 0, 20]]);
      for (const i of [0, 1]) for (const kind of [GIANT, TRAP, DEFENSE, MOVE]) show.give(i, kind);
      show.run(1);
      const [mine, other] = [0, 1].map((i) => show.auras().filter((a) => a.car === i));
      expect(mine).toHaveLength(4);
      mine.forEach((a, slot) => {
        expect(a.height).toBeLessThan(other[slot].height);
        expect(a.height * 1.1).toBeLessThan(pivotHeight - 0.5); // the crosshair lies on a line through that point
      });
    }
  });

  it('[E18] the aura flares up when an item is picked up, and is back to how it should be in less than a second', () => {
    const show = new Show([[TOILET, 0, 0]]);
    orderItem(show.world, DEFENSE, show.car(0), flat, tuning);
    let taken = false;
    ticksUntil(() => taken, () => (taken = show.run(1).some((e) => e.type === 'taken')), 120);
    const read = () => show.auras()[0];
    const seen = [read(), ...Array.from({ length: 60 }, () => (show.run(1), read()))];
    for (const what of ['height', 'burn'] as const) {
      const values = seen.map((a) => a[what]);
      const steady = values[60];
      expect(values[0]).toBeGreaterThan(1.3 * steady);
      for (let i = 1; i <= 60; i++) expect(values[i]).toBeLessThanOrEqual(values[i - 1]);
      expect(values[45]).toBeCloseTo(steady, 6);
    }
    expect(seen[60].burn).toBe(1);
  });

  it('[E18] an aura is blown back by driving, gutters in its last two seconds and is gone with the boost', () => {
    const show = new Show([[TOILET, 0, 0]]);
    show.give(0, GIANT);
    show.give(0, MOVE);
    show.run(1);
    const read = (slot: number) => show.auras().find((a) => a.slot === slot);
    expect(read(ATTACK)!.lean).toBe(0);
    show.car(0).vz = tuning.cars[TOILET].topSpeed / 2;
    for (const slot of [ATTACK, MOVE]) expect(read(slot)!.lean).toBeCloseTo(0.5, 6);
    show.car(0).vz = -10;
    expect(read(ATTACK)!.lean).toBe(0);
    show.car(0).vz = 0;
    const [slot, other] = [show.car(0).slots[ATTACK], show.car(0).slots[MOVE]];
    slot.boost = 121;
    expect(read(ATTACK)!.burn).toBe(1);
    slot.boost = 100;
    const early = Array.from({ length: 12 }, () => (show.run(1), read(ATTACK)!.burn));
    expect(Math.max(...early)).toBeLessThan(1);
    expect(Math.min(...early)).toBeLessThan(0.6 * Math.max(...early)); // it flickers
    expect(read(MOVE)!.burn).toBe(1); // and the other one does not
    slot.boost = 1;
    expect(read(ATTACK)!.burn).toBeLessThan(0.35);
    show.run(1);
    expect(read(ATTACK)).toBeUndefined();
    expect(read(MOVE)!.burn).toBe(1);
    other.boost = 1;
    show.run(1);
    expect(show.auras()).toEqual([]);
  });

  it('[E18] what a copy carries in its colour arrives in the shader as it was, for every car there may be', () => {
    for (let car = 0; car < SEATS; car++) {
      for (const kind of tuning.items.keys()) {
        for (const own of [true, false]) {
          const state = { burn: 1.5, lean: 0.25, kind, car, own };
          const { color, alpha } = packAura(state);
          const [r, g, b, a] = new Float32Array([...color, alpha]); // as the graphics card gets it
          expect(auraOf({ color: [r, g, b], alpha: a })).toEqual(state);
        }
      }
    }
  });

  it('[E17] a volley is one bang at both barrels, six shots in the air, and an empty roof that fills up again one by one', () => {
    const show = new Show([[TOILET, 0, 0]]);
    show.give(0, FAN);
    show.run(1, { attack: true });
    expect(show.kicks).toEqual([[1.7, 3]]); // one kick, not six
    const bangs = show.all('star').filter((d) => d.color === rgb(KIND_COLORS[FAN]) && d.width > 0.6);
    expect(bangs.map((d) => Math.sign(d.x)).sort()).toEqual([-1, 1]);
    const waves = show.all('hoop').filter((d) => d.color === rgb(KIND_COLORS[FAN]));
    expect(waves).toHaveLength(1);
    expect(topOf(waves[0])[2]).toBeCloseTo(1, 5);
    expect(hand(show)).toEqual([]);

    show.run(5);
    const flying = show.all('poo').filter((d) => d.z > 5);
    expect(flying).toHaveLength(6);
    // Every other one left through the other barrel: half of them on each side.
    expect(flying.filter((d) => d.x < 0)).toHaveLength(3);
    expect(flying.filter((d) => d.x > 0)).toHaveLength(3);

    const counts: number[] = [];
    ticksUntil(() => show.car(0).slots[ATTACK].wait === 0, () => {
      show.run(1);
      counts.push(hand(show).length);
    });
    expect(counts.every((n, i) => i === 0 || (n >= counts[i - 1] && n <= counts[i - 1] + 1))).toBe(true);
    expect(counts.at(-1)).toBe(fan.shots);
    expect(new Set(counts).size).toBeGreaterThan(5);
  });

  it('[E17] a gun with a single barrel has a single bang, and all six shots leave through it', () => {
    const show = new Show([[TOILET, 0, 0]]);
    show.views[0].muzzles = (c) => [{ x: c.x, y: c.y + 2.7, z: c.z + 0.6 }];
    show.give(0, FAN);
    show.run(1, { attack: true });
    const bangs = show.all('star').filter((d) => d.color === rgb(KIND_COLORS[FAN]) && d.width > 0.6);
    expect(bangs).toHaveLength(1);
    expect(near(bangs[0], { x: 0, z: 0.6 }, 0.01)).toBe(true);
    show.run(1);
    const drawn = show.all('poo').filter((d) => d.z > 1.5);
    expect(drawn).toHaveLength(fan.shots);
    // Follow each of them back to where the barrel ends: that is in the middle, not to the left or right as the rules have it.
    show.world.projectiles.forEach((p, i) => expect(Math.abs(drawn[i].x - (p.dx / p.dz) * (drawn[i].z - 0.6))).toBeLessThan(0.1));
  });

  it('[E17] a shot of the cone starts at the barrel on its own side and is soon on the line the simulation knows', () => {
    const show = new Show([[TOILET, 0, 0]]);
    show.give(0, FAN);
    show.run(1, { attack: true });
    show.run(1);
    /** How far to the side of its real place each shot is drawn. */
    const off = () => {
      const drawn = show.all('poo').filter((d) => d.z > 1.5); // in the order in which they were fired, as in the world
      expect(drawn).toHaveLength(fan.shots);
      return show.world.projectiles.map((p, i) => drawn[i].x - p.x);
    };
    const first = off();
    show.world.projectiles.forEach((p, i) => {
      // The two that fly straight ahead share the barrels as well.
      const side = Math.abs(p.dx) < 0.01 ? [-1, 1][i] : Math.sign(p.dx);
      expect(Math.sign(first[i])).toBe(side);
      expect(Math.abs(first[i])).toBeGreaterThan(0.2);
    });
    show.run(6);
    for (const d of off()) expect(Math.abs(d)).toBeLessThan(0.05);
  });
});
