import { describe, expect, it } from 'vitest';
import { aimOf } from '../../src/game/aim';
import { STRONG_SEED } from '../../src/game/projectiles';
import { ATTACK, DEFENSE, FAN, GIANT, MOVE, SLOTS, TRAP, type ConeSkill, type GunSkill, type HurlSkill, type PoolSkill, type ShieldSkill } from '../../src/game/tuning';
import { LOW } from '../../src/render/coneKit';
import { KITS, kitOf } from '../../src/render/kits';
import { KIND_COLORS, PLAYER_COLORS, SHIELD, rgb } from '../../src/render/palette';
import { LOOKS } from '../../src/render/smashes';
import { aimAt, flat, openField, ticksUntil, tuning } from './helpers';
import { BLENDER, BOARD, COOKER, FRIDGE, LAGS, LAVABO, MICROWAVE, NINE, PAN, SHOTS, TOASTER, TOILET, WASHER, apart, longer, model, skillOf } from './nine';
import { topOf, type Drawn, type ShapeName } from './paper';
import { Show, near, stuck } from './show';

// What comes out of the guns of the nine cars: shots, volleys, cones, and the shot that opens a trap. [E19] and so on are criteria
// in design/systems/effects.md, section 9. The rules of the same skills are in kits.test.ts and strongKits.test.ts.

const MINE = rgb(PLAYER_COLORS[0]);
const THEIRS = rgb(PLAYER_COLORS[1]);
const idOf = (car: number) => tuning.cars[car].id;
const isOneOf = (shapes: readonly ShapeName[]) => (d: Drawn) => shapes.includes(d.shape);

describe('every car', () => {
  it('[E19] has a look for whatever its skills do, without and with an item', () => {
    expect(Object.keys(KITS).sort()).toEqual(tuning.cars.map((c) => c.id).sort());
    for (const { id, kit, boosted } of tuning.cars) {
      const look = kitOf(id);
      expect(look.shot, id).toBeTruthy();
      expect(!!look.cone, id).toBe(boosted[FAN].template === 'cone');
      const throws = kit![TRAP].template === 'mine';
      expect([!!look.mine, !!look.seed, !!look.pool], id).toEqual([throws, !throws, !throws]);
      expect([look.defense, look.move].flat().every(Boolean), id).toBe(true);
      expect(!!look.slams, id).toBe(boosted[MOVE].template === 'rush');
      // Whatever goes off has a picture of that. Giant things have theirs in smashes.ts, but for the whirl that one of them leaves: that
      // stands there for a while, and goes off when it lets go.
      const whirls = !!(boosted[GIANT] as HurlSkill).whirl;
      const goes = [[ATTACK, FAN], [TRAP, TRAP], [DEFENSE, DEFENSE]].flatMap(([slot, kind]) => ('blast' in boosted[kind] && boosted[kind].blast ? [SLOTS[slot]] : []));
      expect(Object.keys(look.blasts ?? {}).sort(), id).toEqual([...goes, ...(whirls ? ['attack'] : [])].sort());
      expect(!!look.whirl, id).toBe(whirls);
      // And so has whatever a shield does to a car that comes close: it throws it out, or holds it.
      const { fling, root } = boosted[DEFENSE] as ShieldSkill;
      expect([!!look.tosses, !!look.holds], id).toEqual([!!fling, !!root]);
      expect(LOOKS[id], id).toBeTruthy();
    }
  });
});

describe('ordinary shots', () => {
  it.each(NINE)('[E19] %s fires things of its own, one after the other out of its barrels', (_, car) => {
    const gun = skillOf<GunSkill>(car, ATTACK);
    const own = isOneOf(SHOTS[idOf(car)]);
    const show = longer(new Show([[car, 0, 0]]), 2);
    const step = gun.speed / 60;
    const known = new Set<number>();
    const kinds = new Set<ShapeName>();
    let straight = 0;
    for (let i = 0; i < 250; i++) {
      show.run(1, { attack: true });
      const tips = show.views[0].muzzles(show.car(0));
      for (const lag of LAGS) {
        const drawn = show.lasting(lag);
        for (const p of show.world.projectiles) {
          const flown = p.flown - p.speed * Math.min(lag, p.flown / p.speed);
          const at = { x: p.x - p.dx * (p.flown - flown), y: p.y - p.dy * (p.flown - flown), z: p.z - p.dz * (p.flown - flown) };
          const [body] = drawn.filter(own).sort((a, b) => apart(a, at) - apart(b, at));
          if (flown <= 2) continue; // still in the barrel
          kinds.add(body.shape);
          if (!known.has(p.id)) {
            // It comes into sight right in front of a barrel, and not inside the car.
            known.add(p.id);
            const [tip] = tips.sort((a, b) => Math.hypot(a.x - body.x, a.y - body.y) - Math.hypot(b.x - body.x, b.y - body.y));
            expect(body.z - tip.z, `tick ${i}`).toBeGreaterThan(0);
            expect(body.z - tip.z, `tick ${i}`).toBeLessThan(step + 0.01);
            expect(Math.hypot(body.x - tip.x, body.y - tip.y), `tick ${i}`).toBeLessThan(0.35);
          }
          if (flown < 16.01) continue;
          expect(apart(body, at), `tick ${i}`).toBeLessThan(1e-9); // where the rules have it
          straight++;
        }
        // Nothing is left inside the car, and no more of them than there are.
        expect(drawn.filter((d) => own(d) && d.width > 0.4 && near(d, { x: 0, z: 0 }, 1.9))).toEqual([]);
      }
    }
    expect(known.size).toBeGreaterThanOrEqual(Math.floor(199 / gun.cooldown) * gun.shots);
    expect(straight).toBeGreaterThan(20);
    expect([...kinds].sort()).toEqual([...SHOTS[idOf(car)]].sort()); // all that is in its magazine
    // Every shot is a jolt of its own, or all that leave together are one.
    const jolts = show.kicks.length;
    expect(jolts).toBe(known.size / (gun.spread ? gun.shots : 1));
  });

  it('[E19] nobody fires what another car fires', () => {
    const all = Object.values(SHOTS).flat();
    expect(new Set(all).size).toBe(all.length);
    expect(Object.keys(SHOTS).sort()).toEqual(tuning.cars.map((c) => c.id).filter((id) => id !== 'toilet').sort());
  });

  it.each(NINE)('[E19] behind every shot of %s are rings in the colour of its player, never close to it', (_, car) => {
    const show = new Show([[TOILET, 0, -40], [car, 0, 0]], flat, 0);
    show.run(1, {}, { attack: true });
    const own = isOneOf(SHOTS[idOf(car)]);
    let most = 0;
    ticksUntil(() => show.world.projectiles.length === 0, () => {
      const drawn = show.lasting();
      const rings = drawn.filter((d) => d.shape === 'hoop' && d.color === THEIRS);
      most = Math.max(most, rings.length);
      for (const ring of rings) {
        const heads = show.world.projectiles.map((p) => apart(ring, p));
        expect(Math.min(...heads)).toBeGreaterThan(1.3);
        expect(Math.min(...heads)).toBeLessThan(0.08 * show.world.projectiles[0].speed + 1);
      }
      expect(drawn.filter((d) => d.color === MINE && d.shape === 'hoop')).toEqual([]);
      show.run(1);
    });
    expect(most).toBeGreaterThanOrEqual(1);
    show.run(60);
    expect(show.draw().filter((d) => own(d) && d.width > 0.05 && d.z > 3)).toEqual([]); // at the end of its range it goes to pieces
  });

  it.each(NINE)('[E19] what %s has hit flashes and bits fly off it; on a car that cannot be hurt it breaks in blue light', (_, car) => {
    const { damage } = skillOf<GunSkill>(car, ATTACK);
    for (const safe of [false, true]) {
      const show = new Show([[car, 0, 0], [TOILET, 0, 16]]);
      if (safe) show.tap(1, 'defense');
      aimAt(show.stage, 0, 1);
      show.run(1, { attack: true });
      let before = show.draw().length;
      const hits = () => show.stage.events.filter((e) => e.type === 'hit').length;
      ticksUntil(() => hits() > 0, () => { before = show.draw().length; show.run(1); });
      const spot = show.stage.events.find((e) => e.type === 'hit')! as { x: number; y: number; z: number };
      expect(show.draw().length).toBeGreaterThan(before);
      const light = show.all('star').filter((d) => apart(d, spot) < 0.01 && d.width > 0.2);
      expect(light.length, `${safe}`).toBeGreaterThan(0);
      expect(light.some((d) => d.color === rgb(SHIELD))).toBe(safe);
      show.run(6);
      if (safe) {
        expect(show.car(1).hp).toBe(tuning.cars[TOILET].hp);
        expect(stuck(show, 1)).toEqual([]);
      } else {
        expect(show.car(1).hp).toBeLessThanOrEqual(tuning.cars[TOILET].hp - damage);
        expect(show.flashes[1]).toBeGreaterThan(0);
      }
      show.run(200);
      // Nothing of it stays for good.
      expect(show.draw().filter((d) => near(d, show.car(1), 6))).toEqual([]);
    }
  });

  it('[E19] what is wet, soft or cold leaves a blot on a car, in its own colour; knives, waves, toast and rice leave none', () => {
    const colors = NINE.map(([, car]) => {
      const show = new Show([[car, 0, 0], [TOILET, 0, 16]]);
      aimAt(show.stage, 0, 1);
      show.run(1, { attack: true });
      ticksUntil(() => show.stage.events.some((e) => e.type === 'hit'), () => show.run(1));
      show.run(3);
      return [idOf(car), stuck(show, 1)[0]?.color.join() ?? ''];
    });
    const marked = colors.filter(([, color]) => color);
    expect(marked.map(([id]) => id)).toEqual(['lavabo', 'pan', 'refrigerator', 'washingMachine', 'blender']);
    expect(new Set(marked.map(([, color]) => color)).size).toBe(marked.length);
  });
});

describe('the volleys of Nộ Cấp 2', () => {
  it.each([['Xe Chảo', PAN, false], ['Lò Nướng Bánh', TOASTER, true], ['Thớt', BOARD, true]])(
    '[E20] of %s: one bang at every barrel, and shots that open as wide as the rules', (_, car, flatFan) => {
      const gun = tuning.cars[car].boosted[FAN] as GunSkill;
      const own = isOneOf(SHOTS[idOf(car)]);
      const show = new Show([[car, 0, 0], [TOILET, 0, 200]]);
      show.give(0, FAN);
      show.run(1, { attack: true });
      expect(show.kicks).toEqual([[1.7, 3]]);
      const bangs = show.all('star').filter((d) => d.color === rgb(KIND_COLORS[FAN]) );
      expect(bangs.map((d) => Math.sign(d.x)).sort()).toEqual([-1, 1]); // one at each barrel
      const first = show.world.projectiles.map((p) => p.id);
      expect(first).toHaveLength(gun.shots);

      show.run(1);
      // Each leaves through the barrel on its own side.
      for (const p of show.world.projectiles.filter((q) => first.includes(q.id) && Math.abs(q.dx) > 0.02)) {
        const body = show.lasting().filter((d) => own(d) && d.z > 0.5).sort((a, b) => apart(a, p) - apart(b, p))[0];
        expect(Math.sign(body.x)).toBe(Math.sign(p.dx));
      }
      // All of them, seen 15 m away: how far to the side and how high each is by then
      const there = new Map<number, Drawn>();
      ticksUntil(() => show.world.projectiles.length === 0, () => {
        const drawn = show.lasting().filter(own);
        for (const p of show.world.projectiles) {
          const body = drawn.find((d) => apart(d, p) < 1e-6);
          if (p.flown > 15 && !there.has(p.id)) there.set(p.id, body!);
        }
        show.run(1);
      });
      expect(there.size).toBe(gun.volleys! * gun.shots);
      const turns = [...there.values()].map((d) => Math.atan2(d.x, d.z));
      expect(Math.max(...turns)).toBeGreaterThan(0.75 * gun.spread!);
      expect(Math.max(...turns)).toBeLessThan(gun.spread! + 0.05);
      expect(Math.min(...turns)).toBeLessThan(-0.75 * gun.spread!);
      const heights = [...there.values()].map((d) => d.y);
      if (flatFan) expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.6);
      else expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(3);
      // As many bangs as there are volleys, and no jolt for every single shot.
      expect(show.kicks).toHaveLength(gun.volleys!);
    });

  it.each([['Xe Chảo', PAN], ['Lò Nướng Bánh', TOASTER], ['Thớt', BOARD]])('[E20] %s shows on its roof what it will fire, and it comes back piece by piece', (_, car) => {
    const gun = tuning.cars[car].boosted[FAN] as GunSkill;
    const show = new Show([[car, 0, 0]]);
    show.give(0, FAN);
    show.run(20);
    // Over the roof, which the barrels are not
    const hand = () => show.lasting().filter((d) => isOneOf(SHOTS[idOf(car)])(d) && near(d, { x: 0, z: 0 }, 1.15) && d.y > 2.74);
    const all = hand();
    expect(all).toHaveLength(Math.min(9, gun.shots));
    show.run(1, { attack: true });
    const seen = [hand().length];
    ticksUntil(() => show.car(0).slots[ATTACK].wait === 0, () => {
      show.run(1);
      seen.push(hand().length);
    });
    show.run(12);
    expect(seen[0]).toBe(0);
    seen.slice(1).forEach((n, i) => expect(n - seen[i]).toBeGreaterThanOrEqual(0));
    expect(hand()).toHaveLength(all.length);
  });
});

// --- cones ---

const CONES = [LAVABO, FRIDGE, WASHER, MICROWAVE, COOKER, BLENDER].map((car) => [tuning.cars[car].name, car] as const);
const gusts = (drawn: Drawn[]) => drawn.filter((d) => d.shape === 'gale' || d.shape === 'gush');
/** Car 0 with the item for its cone, which has let go of it a moment ago. */
function blowing(car: number, arena = flat): { show: Show; cone: ConeSkill } {
  const cone = tuning.cars[car].boosted[FAN] as ConeSkill;
  const show = new Show([[car, 0, 0]], arena);
  show.give(0, FAN);
  show.run((cone.windup ?? 0) + 18, { attack: true });
  return { show, cone };
}

describe('cones', () => {
  it.each(CONES)('[E21] of %s: they begin at the gun and are as long and as wide as they work', (_, car) => {
    const { show, cone } = blowing(car);
    const [left, right] = show.views[0].muzzles(show.car(0));
    const gun = car === WASHER ? show.views[0].mouth(show.car(0)) : { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2, z: (left.z + right.z) / 2 };
    let [longest, widest] = [0, 0];
    for (let i = 0; i < 16; i++) {
      show.run(1, { attack: true });
      for (const lag of LAGS) {
        const all = gusts(show.lasting(lag));
        expect(all.length).toBeGreaterThan(5);
        for (const d of all) {
          expect(apart(d, gun)).toBeLessThan(1e-9);
          expect(topOf(d)[2]).toBeGreaterThan(0.98); // straight ahead, a little down to where the rules aim
          expect(d.length / d.width).toBeLessThanOrEqual(0.76); // flatter than it is wide, so the driver sees over it
          if (d.height > 0.25 * cone.range) expect(d.length / d.width).toBeCloseTo(LOW, 6);
          longest = Math.max(longest, d.height);
          widest = Math.max(widest, d.width);
        }
        // From the gun on: something is there without a gap.
        expect(Math.min(...all.map((d) => d.height))).toBeLessThan(0.12 * cone.range);
      }
    }
    expect(longest / cone.range).toBeGreaterThan(0.85);
    expect(longest / cone.range).toBeLessThan(1.1);
    expect(widest / (cone.range * Math.tan(cone.angle))).toBeGreaterThan(0.85);
    expect(widest / (cone.range * Math.tan(cone.angle))).toBeLessThan(1.1);
  });

  it('[E21] no two of them look alike', () => {
    const looks = CONES.map(([, car]) => {
      const { show } = blowing(car);
      return [...new Set(gusts(show.lasting()).map((d) => `${d.shape} ${d.color.map((v) => v.toFixed(2))}`))].sort().join(' | ');
    });
    expect(new Set(looks).size).toBe(CONES.length);
  });

  it.each(CONES)('[E21] of %s: they follow the aim of this very frame for whoever fires, and stop at a wall', (_, car) => {
    const { show, cone } = blowing(car);
    const aim = { yaw: 0.6, pitch: 0.1 };
    const way = aimOf(aim.yaw, aim.pitch);
    for (const d of gusts(show.lasting(0, aim))) {
      const [x, y, z] = topOf(d);
      expect(x * way.x + y * way.y + z * way.z).toBeGreaterThan(0.98);
    }
    // A wall 8 m ahead, 1 m thick
    const wall = blowing(car, openField([{ kind: 'box', x: 0, z: 8.5, yaw: 0, width: 40, length: 1, height: 12 }] as never));
    const reach = 8 - (car === WASHER ? show.views[0].mouth(show.car(0)).z : 0);
    let longest = 0;
    for (let i = 0; i < 16; i++) {
      wall.show.run(1, { attack: true });
      for (const d of gusts(wall.show.lasting())) longest = Math.max(longest, d.height);
    }
    expect(longest).toBeGreaterThan(0.8 * reach);
    expect(longest).toBeLessThan(1.12 * reach + 0.3);
    expect(longest).toBeLessThan(0.7 * cone.range);
  });

  it.each(CONES)('[E21] of %s: nothing of them is left half a second after they are over', (_, car) => {
    const { show } = blowing(car);
    ticksUntil(() => show.car(0).slots[ATTACK].active === 0, () => show.run(1));
    show.run(2);
    expect(gusts(show.lasting()).length).toBeGreaterThan(0); // what has left the gun runs on
    show.run(28);
    expect(gusts(show.lasting())).toEqual([]);
  });

  it.each([['Lò Vi Sóng', MICROWAVE], ['Nồi Cơm Điện', COOKER]])('[E21] %s builds up pressure at the end of its gun first, and all of it comes out at once', (_, car) => {
    const cone = tuning.cars[car].boosted[FAN] as ConeSkill;
    const show = new Show([[car, 0, 0]]);
    show.give(0, FAN);
    const ball = () => Math.max(0, ...show.lasting().filter((d) => d.shape === 'ball' && Math.abs(d.y - 2.7) < 1e-9).map((d) => d.width));
    show.run(2);
    const ready = ball();
    expect(ready).toBeGreaterThan(0.2); // it can be seen that this is what will come
    const sizes: number[] = [];
    for (let i = 0; i < cone.windup!; i++) {
      show.run(1, { attack: i < 3 }); // once begun, it goes on by itself
      expect(gusts(show.lasting()), `tick ${i}`).toEqual([]);
      sizes.push(ball());
    }
    expect(sizes.at(-1)!).toBeGreaterThan(2 * sizes[3]);
    expect(sizes.at(-1)!).toBeGreaterThan(0.75);
    const kicks = show.kicks.length;
    show.run(3);
    expect(ball()).toBe(0);
    expect(gusts(show.lasting()).length).toBeGreaterThan(2);
    expect(show.kicks[kicks][0]).toBeGreaterThanOrEqual(2);
  });
});

// --- the shot that opens a trap ---

/** What the shot is made of that opens the trap of each car. */
const SEEDS: Record<string, readonly ShapeName[]> = {
  lavabo: ['pot', 'dish', 'cutlery'], pan: ['drop'], choppingBoard: ['board', 'knife'], refrigerator: ['ball', 'spike'], washingMachine: ['suds'],
  microwave: ['ball', 'flame'], toaster: ['butter'], riceCooker: ['rice'], blender: ['whirl', 'strawberry'],
};

describe('the shot that carries a trap', () => {
  it.each(NINE)('[E22] %s: it leaves the gun for traps, flies where the driver aims, and has a look of its own', (_, car) => {
    const show = new Show([[car, 0, 0], [TOILET, 0, 90]], flat, 1);
    const gun = { x: 0.5, y: 1.9, z: 1.6 };
    show.views[0].thrower = () => gun;
    show.car(0).aimYaw = 0.4;
    const events = show.run(1, { trap: true });
    expect(events.filter((e) => e.type === 'sown' || e.type === 'laid')).toMatchObject([{ type: 'sown', car: 0 }]);
    expect(show.puddles()).toEqual([]); // nothing on the ground yet
    expect(show.throws).toEqual([[0.8, 2.5]]);
    expect(show.kicks).toEqual([]); // not a shot of its gun
    expect(show.all('star').some((d) => apart(d, gun) < 0.3)).toBe(true); // a flash at that gun

    const own = isOneOf(SEEDS[idOf(car)]);
    let first: Drawn | undefined;
    let steps = 0;
    ticksUntil(() => show.world.projectiles.length === 0, () => {
      const [p] = show.world.projectiles;
      const parts = show.lasting().filter((d) => own(d) && d.width > 0.2 && apart(d, p) < 1.7 && d.y > 1);
      if (p.flown > 1.75) {
        expect(parts.length).toBeGreaterThan(0);
        first ??= parts[0];
      }
      if (p.flown > 18) {
        // Every part of it is there: the shot is small, and nothing of it hangs back.
        for (const shape of SEEDS[idOf(car)]) expect(parts.some((d) => d.shape === shape), shape).toBe(true);
        expect(Math.atan2(p.x, p.z)).toBeCloseTo(0.4, 2);
        steps++;
      }
      show.run(1);
    });
    expect(apart(first!, gun)).toBeLessThan(2.2);
    expect(steps).toBeGreaterThan(5);
    // Where it ends its trap opens, and bursts open there: at the end of its flight, not at the car.
    const far = tuning.rules.seedRange - 0.4;
    const end = { x: Math.sin(0.4) * far, z: Math.cos(0.4) * far };
    expect(show.world.pools).toHaveLength(1);
    expect(show.puddles()).toHaveLength(1);
    expect(apart({ ...show.puddles()[0].at, y: 0 }, { ...end, y: 0 })).toBeLessThan(0.01);
    show.run(3);
    expect(show.draw().filter((d) => near(d, end, 4)).length).toBeGreaterThan(8);
    show.run(60);
    const { radius } = skillOf<PoolSkill>(car, TRAP);
    expect(show.draw().filter((d) => Math.hypot(d.x, d.z) > 5 && !near(d, end, radius + 1) && !near(d, show.car(1), 5))).toEqual([]);
  });

  it.each(NINE)('[E22] %s: the one that carries a trap with rage in it is that same shot, and not one of its gun', (_, car) => {
    const show = new Show([[car, 0, 0], [TOILET, 0, 90]], flat, 1);
    show.give(0, TRAP);
    show.run(1, { trap: true });
    show.car(0).slots[TRAP].boost = 0;
    show.run(20);
    const [p] = show.world.projectiles;
    expect(p.thing).toBe(STRONG_SEED);
    const own = isOneOf(SEEDS[idOf(car)]);
    const parts = show.lasting().filter((d) => own(d) && d.width > 0.2 && apart(d, p) < 1.7 && d.y > 1);
    for (const shape of SEEDS[idOf(car)]) expect(parts.some((d) => d.shape === shape), shape).toBe(true);
    const gun = SHOTS[idOf(car)].filter((shape) => !SEEDS[idOf(car)].includes(shape));
    expect(show.lasting().filter((d) => gun.includes(d.shape) && apart(d, p) < 3)).toEqual([]);
  });

  it('[E22] no two cars have the same one', () => {
    expect(new Set(Object.values(SEEDS).map((s) => s.join())).size).toBe(NINE.length);
    expect(NINE.map(([, car]) => idOf(car)).sort()).toEqual(Object.keys(SEEDS).sort());
  });

  it('[E22] a shield that stops shots breaks it like any shot, and then there is no trap. A closed lid stops no shot: the trap opens under it', () => {
    for (const [other, traps] of [[model('pan'), 0], [TOILET, 1]] as const) {
      const show = new Show([[model('lavabo'), 0, 0], [other, 0, 14, Math.PI]]);
      show.tap(1, 'defense');
      aimAt(show.stage, 0, 1);
      show.run(1, { trap: true });
      ticksUntil(() => show.world.projectiles.length === 0, () => show.run(1));
      expect(show.all('star').some((d) => d.color === rgb(SHIELD) && near(d, show.car(1), 3))).toBe(true);
      show.run(3);
      expect(show.puddles()).toHaveLength(traps);
      expect(show.car(1).effects.map((e) => e.kind)).toEqual([traps ? 'invulnerable' : 'shield']);
    }
  });
});

describe('what an item changes', () => {
  it('[E20] an aura burns around the car for each skill that is stronger, whichever car it is', () => {
    for (const [, car] of NINE) {
      const show = new Show([[car, 0, 0]]);
      for (const kind of [FAN, TRAP, DEFENSE]) show.give(0, kind);
      expect(show.auras().map(({ slot, burn }) => [slot, burn])).toEqual([[ATTACK, 1], [TRAP, 1], [DEFENSE, 1]]);
    }
  });
});
