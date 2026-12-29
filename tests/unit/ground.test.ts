import { describe, expect, it } from 'vitest';
import { groundAt, solidsNear, terrainAt, type Arena } from '../../src/game/arena';
import { DEG } from '../../src/game/math';
import { CORNERS, NUMBERS, layPatch, type Patch } from '../../src/render/carShadows';
import { Fx } from '../../src/render/fx';
import { lie } from '../../src/render/ground';
import { Particles, type ParticleKind } from '../../src/render/particles';
import { flat, jupiter, moon, openField, rafts, random, track, tuning } from './helpers';
import { paper, topOf, type Drawn } from './paper';

// What lies on the ground lies on it wherever that is: in a crater, on a slope, on a bridge. [E14] to [E16] are criteria
// in design/systems/effects.md, section 9.

const { stepUpHeight } = tuning.handling;
const bridge = openField([{ kind: 'bridge', x: 0, z: 0, width: 7, length: 12, height: 4.5, thick: 0.4 }]);
/** How long its ramps are, seen from above. */
const RUN = 4.5 / Math.tan(20 * DEG);
/** A place on the side of the deepest crater of the Moon. */
const SLOPE = { x: 20.3, z: -37.2 };

/** Places anywhere in an arena, the same ones every run. */
function* places(count: number): Generator<{ x: number; z: number }> {
  const r = random(count);
  while (count-- > 0) {
    const [a, d] = [r() * 2 * Math.PI, Math.sqrt(r()) * 56];
    yield { x: d * Math.sin(a), z: d * Math.cos(a) };
  }
}

/** The way the ground faces. */
function up(arena: Arena, { x, z }: { x: number; z: number }): [x: number, y: number, z: number] {
  const { gx, gz } = terrainAt(arena, x, z);
  const long = Math.hypot(gx, 1, gz);
  return [-gx / long, 1 / long, -gz / long];
}

describe('a ring on the ground', () => {
  /** How high the lowest part of its rim is above the ground. */
  function lowest(arena: Arena, { x, z }: { x: number; z: number }, r: number, ring: { y: number; yaw: number; pitch: number }): number {
    const [nx, ny, nz] = topOf(ring);
    return Math.min(...Array.from({ length: 16 }, (_, i) => {
      const [dx, dz] = [r * Math.sin((i * Math.PI) / 8), r * Math.cos((i * Math.PI) / 8)];
      return ring.y - (nx * dx + nz * dz) / ny - terrainAt(arena, x + dx, z + dz).y;
    }));
  }

  it('[E14] tilts and rises with it, so that a crater or a slope does not swallow its rim', () => {
    for (const arena of [track, moon]) {
      const open = [...places(3000)].filter(({ x, z }) => solidsNear(arena, x, z).length === 0);
      expect(open.length).toBeGreaterThan(500);
      for (const [r, limit] of [[1, 0.1], [2, 0.1], [3.5, 0.2]]) {
        let worst = 0;
        let level = 0;
        for (const at of open) {
          const { y } = terrainAt(arena, at.x, at.z);
          worst = Math.min(worst, lowest(arena, at, r, lie(arena, { ...at, y }, r)));
          level = Math.min(level, lowest(arena, at, r, { y, yaw: 0, pitch: 0 }));
        }
        expect(worst, `${r} m on ${arena.name}`).toBeGreaterThan(-limit);
        expect(level).toBeLessThan(-0.3 * r); // what would happen without all this
      }
    }
  });

  it('[E14] lies flat where the ground is flat, also on a bridge and under it, and stays level up in the air', () => {
    const level = (y: number) => ({ y: expect.closeTo(y, 9), pitch: expect.closeTo(0, 9) });
    expect(lie(flat, { x: 3, y: 0.05, z: 4 }, 2)).toMatchObject(level(0.05));
    expect(lie(bridge, { x: 0, y: 4.5, z: 0 }, 2)).toMatchObject(level(4.5));
    expect(lie(bridge, { x: 2.5, y: 4.5, z: 0 }, 2)).toMatchObject(level(4.5)); // its rim is over the edge
    expect(lie(bridge, { x: 0, y: 0, z: 0 }, 2)).toMatchObject(level(0));
    expect(lie(moon, { ...SLOPE, y: 3 }, 2)).toMatchObject(level(3));
  });

  it('[E14] tilts less and less on its way up, and leans against the foot of a ramp', () => {
    const ramp = { x: 0, z: -6 - RUN / 2 };
    const tilt = (above: number) => Math.abs(lie(bridge, { ...ramp, y: 2.25 + above }, 2).pitch) / DEG;
    expect(tilt(0)).toBeCloseTo(20, 5);
    expect(tilt(0.7)).toBeGreaterThan(5);
    expect(tilt(0.7)).toBeLessThan(15);
    expect(tilt(1.3)).toBe(0);

    const foot = lie(bridge, { x: 0, y: 0, z: -6 - RUN }, 2);
    expect(Math.abs(foot.pitch) / DEG).toBeGreaterThan(5);
    expect(Math.abs(foot.pitch) / DEG).toBeLessThan(15);
    expect(foot.y).toBeGreaterThan(0.2);
  });

  it('[E14] is what every wave, ring, splash and whirlpool of an effect does', () => {
    const particles = new Particles(moon);
    const { drawn, shapes } = paper();
    const fx = new Fx(moon, particles);
    const at = { ...SLOPE, y: terrainAt(moon, SLOPE.x, SLOPE.z).y };
    fx.ring(at, 1, '#ffffff');
    fx.hoop(at, 1, '#ffffff');
    fx.splash(at, 1, 1, '#ffffff');
    fx.swirl(at, 1, 1, true);
    particles.tick();
    particles.draw(shapes, 0);
    expect(drawn.map((d) => d.shape).sort()).toEqual(['hoop', 'splash', 'swirl', 'wall']);
    for (const d of drawn) {
      expect(topOf(d), d.shape).toEqual(up(moon, SLOPE).map((v) => expect.closeTo(v, 1)));
      expect(d.y, d.shape).toBeGreaterThanOrEqual(at.y);
    }
  });

  it('[E14] a tornado stands upright on a slope all the same, and its foot leaves no gap on the lower side', () => {
    const particles = new Particles(moon);
    const { drawn, shapes } = paper();
    const at = { ...SLOPE, y: terrainAt(moon, SLOPE.x, SLOPE.z).y };
    const { gx, gz } = terrainAt(moon, SLOPE.x, SLOPE.z);
    new Fx(moon, particles).tornado(at, 6, 10, '#ffffff');
    particles.tick();
    particles.draw(shapes, 0);
    expect(drawn).toHaveLength(1);
    const [{ shape, y, height, yaw, pitch }] = drawn;
    expect([shape, topOf({ yaw, pitch })]).toEqual(['tornado', [expect.closeTo(0, 9), 1, expect.closeTo(0, 9)]]);
    // Where the funnel meets the ground it is a third as wide as the ring around its top.
    expect(at.y - y).toBeGreaterThan(0.33 * 6 * Math.hypot(gx, gz));
    expect(y + height).toBeCloseTo(at.y + 10, 9);
  });
});

describe('bits that fall', () => {
  /** Where something ends up that is let go at this place: the last picture of it. */
  function dropped(arena: Arena, kind: ParticleKind, at: { x: number; y: number; z: number }): Drawn {
    const particles = new Particles(arena);
    const { drawn, shapes } = paper();
    particles.add(kind, { ...at, size: 0.5, life: 3, color: '#ffffff', stain: 0.4, spin: 0 });
    for (let i = 0; i < 110; i++) particles.tick();
    particles.draw(shapes, 0);
    expect(drawn).toHaveLength(1);
    return drawn[0];
  }

  it('[E15] leave their blots flat on the slope they land on', () => {
    const { y } = terrainAt(moon, SLOPE.x, SLOPE.z);
    expect(y).toBeLessThan(-1);
    const blot = dropped(moon, 'drop', { ...SLOPE, y: 3 });
    expect(blot.shape).toBe('splat');
    expect(blot.y).toBeCloseTo(y + 0.04, 9);
    expect(topOf(blot)).toEqual(up(moon, SLOPE).map((v) => expect.closeTo(v, 9)));
  });

  it('[E15] come to rest on a bridge when they fall from above it, and on the ground when they fall from below it', () => {
    expect(dropped(bridge, 'drop', { x: 0, y: 7, z: 0 }).y).toBeCloseTo(4.54, 9);
    expect(dropped(bridge, 'drop', { x: 0, y: 3, z: 0 }).y).toBeCloseTo(0.04, 9);
    expect(dropped(bridge, 'scrap', { x: 0, y: 7, z: 0 }).y).toBeCloseTo(4.7, 1);
    expect(dropped(bridge, 'scrap', { x: 0, y: 3, z: 0 }).y).toBeCloseTo(0.2, 1);
  });
});

describe('the shadow of a car', () => {
  /** The corners of its patch: where they are, and whether there is any shadow to see. */
  function patch(arena: Arena, x: number, z: number, y = terrainAt(arena, x, z).y, yaw = 0.7) {
    const numbers = new Float32Array(CORNERS * NUMBERS);
    const shadow: Patch = { car: { x, z, yaw }, ground: groundAt(arena, x, z, y, stepUpHeight), width: 3, length: 4, color: [1, 1, 1], light: 1 };
    layPatch(shadow, arena, numbers, 0);
    return Array.from({ length: CORNERS }, (_, i) => {
      const [cx, cy, cz, , , there] = numbers.subarray(i * NUMBERS);
      return { x: cx, y: cy, z: cz, there: there > 0 };
    });
  }

  it('[E16] lies just above the ground all over both arenas: never below it, and never in the air', () => {
    for (const arena of [track, moon]) {
      for (const { x, z } of places(1500)) {
        const wrong = patch(arena, x, z).filter((c) => {
          const surface = groundAt(arena, c.x, c.z, c.y, 0).y;
          return Math.abs(c.y - surface - 0.06) > 0.001 || !c.there;
        });
        expect(wrong).toEqual([]);
      }
    }
  });

  it('[E16] ends at the edge of a floor', () => {
    const [inside, across] = [6, 9.5].map((x) => patch(rafts, x, 0, 0));
    expect(inside.filter((c) => !c.there)).toEqual([]);
    for (const c of across) expect(c.there, `${c.x}`).toBe(c.x < 10);
    expect(new Set(across.map((c) => c.there)).size).toBe(2);
    // All over a real one: where there is a shadow it lies on something.
    for (const { x, z } of places(800)) {
      const y = groundAt(jupiter, x, z, 0, 1.6).y;
      if (y < -1) continue;
      expect(patch(jupiter, x, z, y).filter((c) => c.there && Math.abs(c.y - groundAt(jupiter, c.x, c.z, c.y, 0).y - 0.06) > 0.001)).toEqual([]);
    }
  });

  it('[E16] turns with the car', () => {
    const size = (yaw: number) => {
      const corners = patch(flat, 0, 0, 0, yaw * DEG);
      return (['x', 'z'] as const).map((axis) => Math.max(...corners.map((c) => c[axis])) - Math.min(...corners.map((c) => c[axis])));
    };
    expect(size(0)).toEqual([4.5, 6].map((v) => expect.closeTo(v, 3)));
    expect(size(90)).toEqual([6, 4.5].map((v) => expect.closeTo(v, 3)));
  });

  it('[E16] goes up a ramp with the car, and ends where a bridge ends', () => {
    const heights = patch(bridge, 0, -6 - RUN, 0, 0).map((c) => c.y);
    expect(Math.min(...heights)).toBeCloseTo(0.06, 5);
    expect(Math.max(...heights)).toBeCloseTo(0.06 + 3 * Math.tan(20 * DEG), 5);

    const edge = patch(bridge, 3, 0, 4.5, 0);
    for (const c of edge) {
      expect(c.y).toBeCloseTo(4.56, 5); // it does not fall down to the ground
      expect(c.there).toBe(c.x <= 3.5);
    }
    expect(edge.filter((c) => !c.there).length).toBeGreaterThan(5);
  });

  it('[E16] does not climb up a box beside the car, nor the side of a ramp', () => {
    const arena = openField([{ kind: 'box', x: 3, z: 0, width: 3, length: 3, height: 1 }]);
    for (const c of patch(arena, 0, 0, 0, 0)) expect(c.y).toBeCloseTo(0.06, 5);
    for (const c of patch(bridge, 5, -6 - RUN / 3, 0, 0)) expect(c.y).toBeCloseTo(0.06, 5);
  });
});
