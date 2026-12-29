import { describe, expect, it } from 'vitest';
import { groundSpeed, type CarState } from '../../src/game/car';
import { give } from '../../src/game/effects';
import { DEG, wrapAngle } from '../../src/game/math';
import { ALL_CARS, ONE_PER_CLASS, atTopSpeed, drive, flat, newCar, openField, spec, step, timeUntil, tuning, turnRadius } from './helpers';

// The numbers in brackets are the acceptance criteria in design/systems/car-handling.md, section 11.

/** Section 6: 0 to 90% (s), braking (m), radius at top speed / at 8 m/s (m), 180° steering / drifting (s), speed kept. */
const EXPECTED: Record<string, [number, number, number, number, number, number, number]> = {
  toilet: [1.28, 4.1, 13.3, 3.9, 2.47, 1.97, 0.99],
  lavabo: [1.15, 4.6, 12.5, 3.3, 2.08, 1.68, 0.91],
  pan: [1.32, 4.3, 13.7, 3.9, 2.47, 1.97, 0.98],
  choppingBoard: [1.57, 4.1, 15.0, 4.8, 3.02, 2.33, 0.99],
  refrigerator: [1.43, 3.4, 13.6, 4.9, 3.02, 2.33, 0.98],
  washingMachine: [1.48, 3.6, 14.1, 4.9, 3.02, 2.33, 0.98],
  microwave: [1.03, 3.7, 11.3, 3.4, 2.08, 1.68, 0.94],
  toaster: [1.32, 4.3, 13.7, 3.9, 2.47, 1.97, 0.98],
  riceCooker: [1.25, 3.9, 13.0, 3.9, 2.47, 1.97, 0.99],
  blender: [1.15, 4.6, 12.5, 3.3, 2.08, 1.68, 0.91],
};

function radiusAtTopSpeed(model: number): number {
  const c = drive(atTopSpeed(model), { throttle: 1, steer: 1 }, 3);
  return turnRadius(c, () => ({ throttle: 1, steer: 1 }));
}

function radiusAt8(model: number): number {
  const c = newCar(model);
  const hold8 = () => ({ throttle: groundSpeed(c) < 8 ? 1 : 0, steer: 1 });
  for (let i = 0; i < 180; i++) step(c, hold8());
  return turnRadius(c, hold8);
}

/** Turn the direction of travel by 180°. */
function turnAround(model: number, drift: boolean): { seconds: number; slowest: number } {
  const c = atTopSpeed(model);
  let heading = Math.atan2(c.vx, c.vz);
  let turned = 0;
  let slowest = Infinity;
  const seconds = timeUntil(
    () => turned >= Math.PI,
    () => {
      step(c, { throttle: 1, steer: 1, drift });
      const now = Math.atan2(c.vx, c.vz);
      turned += wrapAngle(now - heading);
      heading = now;
      slowest = Math.min(slowest, groundSpeed(c));
    },
  );
  return { seconds, slowest: slowest / spec(c).topSpeed };
}

describe('driving', () => {
  it('every car that stands on a slope can drive off, uphill and downhill', () => {
    for (const degrees of [5, 15, 25]) {
      const hill = openField([{ kind: 'ramp', x: 0, z: 0, width: 40, length: 400, height: 400 * Math.tan(degrees * DEG) }]);
      for (const model of ALL_CARS) {
        for (const yaw of [0, Math.PI]) {
          const c = newCar(model, 0, 0, yaw);
          c.y = 200 * Math.tan(degrees * DEG);
          drive(c, {}, 1, hill); // the slope pulls at it all the time
          const from = c.z;
          drive(c, { throttle: 1 }, 1, hill);
          expect(Math.cos(yaw) * (c.z - from), `${spec(c).name} at ${degrees}°`).toBeGreaterThan(3);
        }
      }
    }
  });

  it.each(ALL_CARS.map((i) => [tuning.cars[i].name, i] as const))('[1] %s matches the table in section 6', (_, model) => {
    const { id, topSpeed } = tuning.cars[model];
    const [t90, brake, wide, tight, steer180, drift180, kept] = EXPECTED[id];
    const near = (actual: number, expected: number) => {
      expect(actual).toBeGreaterThan(expected * 0.95);
      expect(actual).toBeLessThan(expected * 1.05);
    };
    expect(Math.abs(groundSpeed(atTopSpeed(model)) - topSpeed)).toBeLessThan(0.1);

    const starting = newCar(model);
    near(timeUntil(() => groundSpeed(starting) >= 0.9 * topSpeed, () => step(starting, { throttle: 1 })), t90);

    const braking = atTopSpeed(model);
    const from = braking.z;
    timeUntil(() => braking.vz <= 0.05, () => step(braking, { throttle: -1 })); // after this it reverses
    near(braking.z - from, brake);

    near(radiusAtTopSpeed(model), wide);
    near(radiusAt8(model), tight);
    near(turnAround(model, false).seconds, steer180);
    const drifting = turnAround(model, true);
    near(drifting.seconds, drift180);
    near(drifting.slowest, kept);
  });

  it('[2] slow cars turn at least 2.5 times tighter', () => {
    for (const model of ALL_CARS) expect(radiusAtTopSpeed(model) / radiusAt8(model)).toBeGreaterThan(2.5);
  });

  it('does not turn on the spot, and steers like a real car in reverse', () => {
    expect(drive(newCar(0), { steer: 1 }, 1).yaw).toBe(0);
    const c = drive(newCar(0), { throttle: -1, steer: 1 }, 1);
    expect(c.z).toBeLessThan(0);
    expect(c.x).toBeGreaterThan(0); // the tail goes towards the key that is held
  });
});

describe('drifting', () => {
  it('[3] turns 180° at least 15% faster and keeps 85% of the speed', () => {
    for (const model of ALL_CARS) {
      const drifting = turnAround(model, true);
      expect(drifting.seconds).toBeLessThan(turnAround(model, false).seconds * 0.85);
      expect(drifting.slowest).toBeGreaterThan(0.85);
    }
  });

  /** Hold a drift, let go, and report the best speed afterwards. */
  function driftThenRelease(model: number, seconds: number): { boosted: boolean; peak: number } {
    const c = drive(atTopSpeed(model), { throttle: 1, steer: 1, drift: true }, seconds);
    const boosted = step(c, { throttle: 1 }).some((e) => e.type === 'boost');
    let peak = 0;
    for (let i = 0; i < 90; i++) {
      step(c, { throttle: 1 });
      peak = Math.max(peak, groundSpeed(c));
    }
    return { boosted, peak: peak / spec(c).topSpeed };
  }

  it('[4] pays out after 1 s but not after 0.5 s', () => {
    for (const model of ALL_CARS) {
      expect(driftThenRelease(model, 0.5).boosted).toBe(false);
      const long = driftThenRelease(model, 1);
      expect(long.boosted).toBe(true);
      expect(Math.abs(long.peak - 1.2)).toBeLessThan(0.01);
    }
  });

  it('[4] two boosts are at least 2.7 s apart, even for a driver who only chases boosts', () => {
    for (const model of ONE_PER_CLASS) {
      const c = atTopSpeed(model);
      const boosts: number[] = [];
      for (let i = 0; i < 60 * 15; i++) {
        const drift = c.charge < tuning.ticks.driftCharge;
        if (step(c, { throttle: 1, steer: 1, drift }).some((e) => e.type === 'boost')) boosts.push(i);
      }
      expect(boosts.length).toBeGreaterThan(3);
      const gaps = boosts.slice(1).map((t, i) => (t - boosts[i]) / 60);
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(2.7 - 1e-9);
    }
  });

  it('[5] weaving with drifts is never faster than driving straight', () => {
    let best = 0;
    for (const model of ALL_CARS) {
      for (let hold = 30; hold <= 84; hold += 6) {
        for (let gap = 0; gap <= 96; gap += 12) {
          for (const counterSteer of [0, 0.5]) best = Math.max(best, weave(model, hold, gap, counterSteer));
        }
      }
    }
    expect(best).toBeGreaterThan(0.9); // the search does find decent patterns
    expect(best).toBeLessThanOrEqual(1);
  });

  /** Drift left, straighten, drift right, and so on. Returns progress compared with driving straight. */
  function weave(model: number, hold: number, gap: number, counterSteer: number): number {
    const c = atTopSpeed(model);
    const { x, z } = c;
    let side = 1;
    let drift = true;
    let left = hold / 2;
    for (let i = 0; i < 720; i++) {
      step(c, drift ? { throttle: 1, steer: side, drift } : { throttle: 1, steer: -side * counterSteer });
      if (--left > 0) continue;
      if (drift && gap > 0) {
        drift = false;
        left = gap;
      } else {
        drift = true;
        side = -side;
        left = hold;
      }
    }
    return Math.hypot(c.x - x, c.z - z) / 12 / spec(c).topSpeed;
  }
});

describe('walls', () => {
  const longWall = openField([{ kind: 'box', x: 50, z: 0, width: 2, length: 4000, height: 5 }]);

  /** Speed left half a second after touching a long wall at an angle, gas held. */
  function speedKept(model: number, degrees: number): number {
    const { radius, topSpeed } = tuning.cars[model];
    const c = newCar(model, 49 - radius - 6 * Math.sin(degrees * DEG) - 0.01, 0, degrees * DEG);
    c.vx = topSpeed * Math.sin(degrees * DEG);
    c.vz = topSpeed * Math.cos(degrees * DEG);
    timeUntil(() => c.x >= 49 - radius - 0.02, () => step(c, { throttle: 1 }, longWall));
    return groundSpeed(drive(c, { throttle: 1 }, 0.5, longWall)) / topSpeed;
  }

  it.each([
    [20, 0.95, 0.99],
    [30, 0.79, 0.83],
    [45, 0.44, 0.52],
    [60, 0.14, 0.21],
    [90, 0, 0],
  ])('[6] hitting a wall at %i° leaves %f to %f of the speed', (degrees, low, high) => {
    for (const model of ALL_CARS) {
      const kept = speedKept(model, degrees);
      expect(kept).toBeGreaterThanOrEqual(low - 0.05);
      expect(kept).toBeLessThanOrEqual(high + 0.05);
    }
  });

  it('[6] a car with its nose in a wall is away at 10 m/s in under 2.2 s', () => {
    const wall = openField([{ kind: 'box', x: 0, z: 10, width: 400, length: 2, height: 5 }]);
    for (const model of ALL_CARS) {
      let best = Infinity;
      for (let reverse = 12; reverse <= 96; reverse += 3) {
        const c = newCar(model, 0, 9 - tuning.cars[model].radius - 0.001);
        let i = 0;
        const drivingAway = () => step(c, i++ < reverse ? { throttle: -1, steer: 1 } : { throttle: 1, steer: -1 }, wall);
        best = Math.min(best, timeUntil(() => c.vz < -10, drivingAway, 5));
      }
      expect(best).toBeLessThan(2.2);
    }
  });

  it('[7] nothing goes through a 0.5 m wall at 45 m/s', () => {
    const wall = openField([{ kind: 'box', x: 0, z: 20, width: 4000, length: 0.5, height: 5 }]);
    let tries = 0;
    for (const model of ALL_CARS) {
      for (let degrees = 0; degrees < 80; degrees += 4) {
        for (let offset = 0; offset < 8; offset++) {
          const c = newCar(model, 0, offset * 0.13, degrees * DEG);
          give(c, 'speed', 1e9, 3);
          c.vx = 45 * Math.sin(degrees * DEG);
          c.vz = 45 * Math.cos(degrees * DEG);
          drive(c, { throttle: 1 }, 4, wall);
          expect(c.z).toBeLessThan(20);
          tries++;
        }
      }
    }
    expect(tries).toBe(1600);
  });
});

describe('ramps', () => {
  it('[8] a 20° ramp 3 m high gives 0.8 to 1.1 s of air, and the car lands on its wheels', () => {
    const length = 3 / Math.tan(20 * DEG);
    const jump = openField([{ kind: 'ramp', x: 0, z: 100, width: 6, length, height: 3 }]);
    for (const model of ALL_CARS) {
      const c = newCar(model);
      timeUntil(() => !c.grounded && c.y > 1, () => step(c, { throttle: 1 }, jump), 20);
      const air = timeUntil(() => c.grounded, () => step(c, { throttle: 1 }, jump));
      expect(air).toBeGreaterThan(0.8);
      expect(air).toBeLessThan(1.1);
      expect(c.y).toBe(0);
    }
  });

  it('[8] every car climbs a 30° ramp from a standstill', () => {
    const length = 3 / Math.tan(30 * DEG);
    const steep = openField([{ kind: 'ramp', x: 0, z: length / 2, width: 6, length, height: 3 }]);
    for (const model of ALL_CARS) {
      const c = newCar(model, 0, 0.2);
      expect(timeUntil(() => c.z >= length, () => step(c, { throttle: 1 }, steep), 8)).toBeLessThan(8);
    }
  });

  it('a car that rolls off an edge can still steer for 0.1 s, then only in the air', () => {
    const ledge = openField([{ kind: 'box', x: 0, z: 0, width: 20, length: 20, height: 4 }]);
    const c: CarState = newCar(0, 0, 9.5);
    c.y = 4;
    c.vz = 10;
    timeUntil(() => !c.grounded, () => step(c, { throttle: 1 }, ledge));
    const before = c.vz;
    step(c, { throttle: 1 }, ledge);
    expect(c.vz).toBeGreaterThan(before); // still has traction
    drive(c, { throttle: 1 }, 0.2, ledge);
    const later = c.vz;
    step(c, { throttle: 1 }, ledge);
    expect(c.vz).toBe(later); // no engine in the air
  });

  it('cars drive on top of crates they land on, and under decks', () => {
    const crate = openField([{ kind: 'box', x: 0, z: 0, width: 8, length: 8, height: 3 }]);
    const c = newCar(0);
    c.y = 6;
    c.grounded = false;
    drive(c, {}, 1, crate);
    expect(c).toMatchObject({ y: 3, grounded: true });

    const deck = openField([{ kind: 'deck', x: 0, z: 20, width: 7, length: 10, height: 4.5, thick: 0.4 }]);
    const under = drive(newCar(0), { throttle: 1 }, 3, deck);
    expect(under.y).toBe(0);
    expect(under.z).toBeGreaterThan(25);
  });

  it('flat ground stays flat', () => {
    expect(drive(newCar(0), { throttle: 1, steer: 0.3 }, 5, flat).y).toBe(0);
  });
});
