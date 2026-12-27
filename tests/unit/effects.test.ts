import { describe, expect, it } from 'vitest';
import type { Arena } from '../../src/game/arena';
import { neutralInput } from '../../src/game/car';
import { has } from '../../src/game/effects';
import type { SimEvent } from '../../src/game/events';
import { DEFENSE, buildTuning, type MineSkill, type WardSkill } from '../../src/game/tuning';
import { createWorld, stepWorld } from '../../src/game/world';
import { BattleView } from '../../src/render/battleView';
import type { CarView } from '../../src/render/carView';
import { facing } from '../../src/render/ground';
import { PLAYER_COLORS, rgb } from '../../src/render/palette';
import { Particles } from '../../src/render/particles';
import { Stage, aimAt, flat, openField, random, tuning, type Buttons } from './helpers';
import { paper, topOf, type Drawn } from './paper';

// [E1] and so on are criteria in design/systems/effects.md, section 9. What the effects look like is checked in the
// browser (tests/e2e/effects.spec.ts); here: what is drawn, where, for whom and for how long.

const model = (id: string) => tuning.cars.findIndex((c) => c.id === id);
const [TOILET, LAVABO] = ['toilet', 'lavabo'].map(model);
const [, mine, ward] = tuning.cars[TOILET].kit as unknown as [unknown, MineSkill, WardSkill];

/** Cars on a stage, and everything that would be drawn of their fight for the player in car `me`. */
class Show {
  readonly stage: Stage;
  readonly particles: Particles;
  private readonly battle: BattleView;
  private readonly sheet = paper();
  readonly views: CarView[];

  constructor(cars: [model: number, x: number, z: number, yaw?: number][], arena: Arena = flat, private readonly me = 0) {
    this.stage = new Stage(cars, arena);
    this.particles = new Particles(arena);
    this.battle = new BattleView(arena, this.sheet.shapes, this.particles);
    this.views = this.stage.world.cars.map((c, i) => ({
      color: PLAYER_COLORS[i], roof: 2.2, kick: () => undefined, hit: () => undefined, land: () => undefined, muzzle: () => ({ x: c.x, y: c.y + 2.7, z: c.z }),
    })) as unknown as CarView[];
  }

  get world() {
    return this.stage.world;
  }

  car(i: number) {
    return this.stage.car(i);
  }

  /** Let the fight and its picture run on. */
  run(count: number, ...buttons: Buttons[]): SimEvent[] {
    const all: SimEvent[] = [];
    for (let i = 0; i < count; i++) {
      const events = this.stage.run(1, ...buttons);
      this.particles.tick();
      this.battle.tick(this.world, events, this.views, tuning, this.me);
      all.push(...events);
    }
    return all;
  }

  tap(i: number, button: 'attack' | 'trap' | 'defense' | 'move'): SimEvent[] {
    const buttons: Buttons[] = [];
    buttons[i] = { [button]: true };
    return [...this.run(1, ...buttons), ...this.run(1)];
  }

  /** Everything on the screen right now. */
  draw(): Drawn[] {
    this.sheet.drawn.length = 0;
    this.battle.draw(this.world, this.world.cars, this.views, tuning, this.me, 0);
    this.particles.draw(this.sheet.shapes, 0);
    return [...this.sheet.drawn];
  }

  /** Copies of one shape. */
  all(shape: string): Drawn[] {
    return this.draw().filter((d) => d.shape === shape);
  }
}

const near = (d: Drawn, at: { x: number; z: number }, reach: number) => Math.hypot(d.x - at.x, d.z - at.z) < reach;
/** What sticks to a car, as opposed to what lies on the ground around it. */
const stuck = (show: Show, i: number) => show.all('splat').filter((d) => near(d, show.car(i), 1.7) && d.y > 0.3);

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

  it('[E1] of a car that has no look of its own are streaks of light in the colour of its player', () => {
    // Lavabo with the guns of Bồn Cầu.
    const lent = buildTuning();
    lent.cars[LAVABO].kit = lent.cars[TOILET].kit;
    const world = createWorld(flat, lent, 1, [LAVABO, TOILET], 2);
    Object.assign(world.cars[1], { x: 0, z: 44 });
    const { drawn, shapes } = paper();
    const battle = new BattleView(flat, shapes, new Particles(flat));
    const views = world.cars.map((c, i) => ({ color: PLAYER_COLORS[i], roof: 2, kick: () => undefined, hit: () => undefined, muzzle: () => ({ x: c.x, y: 2.7, z: c.z }) })) as unknown as CarView[];
    for (let i = 0; i < 5; i++) {
      battle.tick(world, stepWorld(world, [{ ...neutralInput(), attack: i === 0 }, neutralInput()], flat, lent), views, lent, 0);
    }
    battle.draw(world, world.cars, views, lent, 0, 0);
    expect(drawn.filter((d) => d.shape === 'bolt')).toHaveLength(1);
    expect(drawn.find((d) => d.shape === 'bolt')!.color).toEqual(rgb(PLAYER_COLORS[0]));
    expect(drawn.some((d) => d.shape === 'poo')).toBe(false);
  });

  it('[E1] stay what they are when a mirror sends them back, with the rings of their new owner', () => {
    // A Lavabo with a borrowed golden shield: its own shots would be streaks of light.
    const show = new Show([[TOILET, 0, 0], [LAVABO, 0, 30]]);
    aimAt(show.stage, 0, 1);
    show.car(1).slots[DEFENSE].boost = 600;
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
    expect(drawn.some((d) => d.shape === 'bolt')).toBe(false);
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

  it('[E2] nothing of it shows on an enemy that hides, while the player still sees it on their own car', () => {
    for (const me of [0, 1]) {
      const show = new Show([[TOILET, 0, 0], [TOILET, 0, 12]], flat, me);
      aimAt(show.stage, 0, 1);
      show.run(1, { attack: true });
      show.run(12);
      expect(stuck(show, 1)).toHaveLength(2);
      show.tap(1, 'move');
      expect(has(show.car(1), 'stealth')).toBe(true);
      expect(stuck(show, 1)).toHaveLength(me === 1 ? 2 : 0);
    }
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
    expect(picture()).toMatchObject({ shape: 'ball' });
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
  it('[E5] dashes close in on it until it is armed, then lie exactly where it goes off', () => {
    const show = new Show([[TOILET, 0, 0]]);
    show.tap(0, 'trap');
    const [m] = show.world.mines;
    const ring = () => show.all('dashes').filter((d) => near(d, m, 0.1));
    const first = ring()[0].width;
    expect(first).toBeGreaterThan(mine.reach + 0.5);
    show.run(20);
    expect(ring()[0].width).toBeLessThan(first);
    expect(ring()[0].color).toEqual(rgb(PLAYER_COLORS[0]));
    expect(show.all('glint')).toEqual([]);

    show.run(tuning.rules.mineArmTime - 21);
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

  it('[E5] far away, the mine of somebody else is neither drawn nor announced', () => {
    const show = new Show([[TOILET, 0, 0], [TOILET, 0, 40]], flat, 1);
    show.tap(0, 'trap');
    show.run(tuning.rules.mineArmTime + 2);
    const drawn = show.draw();
    for (const shape of ['plunger', 'dashes', 'hoop', 'glint', 'crown']) expect(drawn.filter((d) => d.shape === shape && d.z < 20), shape).toEqual([]);
  });

  it('[E5] the plunger that held a car flies off when it lets go, in the colour of its owner', () => {
    const show = new Show([[TOILET, 0, 0], [LAVABO, 30, 0]]);
    show.tap(0, 'trap');
    show.run(tuning.rules.mineArmTime);
    const [m] = show.world.mines;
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

  it('[E6] with an item it is golden, and four mirrors go round it', () => {
    const show = new Show([[TOILET, 0, 0]]);
    show.car(0).slots[DEFENSE].boost = 600;
    show.run(1, { defense: true });
    show.run(20);
    const gold = rgb('#ffc933');
    expect(show.all('shell')[0].color).toEqual(gold);
    const mirrors = show.all('scrap').filter((d) => d.color === gold);
    expect(mirrors).toHaveLength(4);
    const far = mirrors.map((d) => Math.hypot(d.x, d.z));
    expect(Math.max(...far) - Math.min(...far)).toBeLessThan(1e-9);
  });
});

describe('Xả Nước', () => {
  it('[E7] is a whirlpool where a car goes down and a column of water where it comes up, for everybody to see', () => {
    const show = new Show([[TOILET, 0, 0], [TOILET, 0, 30]]);
    show.tap(1, 'move');
    expect(has(show.car(1), 'stealth')).toBe(true);
    const swirl = show.all('swirl');
    expect(swirl).toHaveLength(1);
    expect(near(swirl[0], { x: 0, z: 30 }, 0.5)).toBe(true);
    expect(show.all('crown')).toHaveLength(1);
    show.run(50, undefined, { throttle: 1 });
    // Nothing is left of where it went down, and nothing shows where it is now.
    expect(show.draw().filter((d) => near(d, show.car(1), 6))).toEqual([]);

    show.tap(1, 'move');
    const up = show.car(1);
    const jet = show.all('jet');
    expect(jet).toHaveLength(1);
    expect(near(jet[0], up, 2)).toBe(true);
    expect(jet[0].height).toBeGreaterThan(1);
    expect(show.all('wall').some((d) => near(d, up, 2) && d.height === 8)).toBe(true); // and a column of light on top of it
  });

  it('[E7] the player\'s own car comes up without the column, which would stand between it and the camera', () => {
    const show = new Show([[TOILET, 0, 0]]);
    show.tap(0, 'move');
    show.run(40, { throttle: 1 });
    show.tap(0, 'move');
    expect(has(show.car(0), 'stealth')).toBe(false);
    expect(show.all('jet')).toEqual([]);
    expect(show.all('wall').filter((d) => d.height === 8)).toEqual([]);
    expect(show.all('crown')).toHaveLength(1);
    expect(show.all('swirl')).toHaveLength(1);
  });
});
