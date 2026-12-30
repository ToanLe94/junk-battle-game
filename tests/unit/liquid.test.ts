import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { Scene } from '@babylonjs/core/scene';
import { describe, expect, it } from 'vitest';
import { CYCLONE, CYCLONE_FOOT, OWN_CYCLONE } from '../../src/render/cyclone';
import { even, liquidData, packLife, packStill, type Liquid } from '../../src/render/liquid';
import { createMaterials } from '../../src/render/materials';
import { Fx } from '../../src/render/fx';
import { ORB, ORB_DISC, OWN_ORB } from '../../src/render/orb';
import { Particles } from '../../src/render/particles';
import { SPLASH } from '../../src/render/splash';
import { TORNADO } from '../../src/render/tornado';
import { flat } from './helpers';
import { paper, type Drawn } from './paper';

// [E35] in design/systems/effects.md, section 9: the tornado of the giant toilet, and the splash that many skills begin with. Their
// corners are put in their places on the graphics card, so this file works out those places the way the card does: it reads the shader
// as if it were JavaScript. What the shreds, strokes and tones look like can only be judged from a picture.

createMaterials(new Scene(new NullEngine())); // writes the shaders
/** Thrown up for a moment, and then gone. */
const THROWN: [name: string, liquid: Liquid][] = [['tornado', TORNADO], ['splash', SPLASH]];
/** Around a car for as long as its shield lasts ([E37]). These do not go through a life: the number that says how far the others are says how torn these are. */
const AROUND: [name: string, liquid: Liquid][] = [['orb', ORB], ['cyclone', CYCLONE]];
const LIQUIDS = [...THROWN, ...AROUND];

type Place = [x: number, y: number, z: number];
type Moment = { life: number; which?: number; time?: number };

/** What the vertex shader makes of a corner. */
function placesOf({ place }: Liquid): (sheet: number, lap: number, up: number, moment: Moment) => Place {
  const code = place
    .replace(/\b(?:float|vec3) (\w+)\(([^)]*)\) \{/g, (_all, name: string, told: string) => `function ${name}(${told.replace(/float /g, '')}) {`)
    .replace(/\bfloat (\w+)/g, 'let $1');
  const make = new Function('life', 'which', 'uTime', `
    const TURN = 6.2831853;
    const { sin, cos, min, max, pow, abs, floor } = Math;
    const vec3 = (...v) => v;
    const clamp = (x, from, to) => min(to, max(from, x));
    const mix = (a, b, share) => a + (b - a) * share;
    const ease = (from, to, x) => { x = clamp((x - from) / (to - from), 0, 1); return x * x * (3 - 2 * x); };
    const swell = (x) => 1 - (1 - clamp(x, 0, 1)) ** 3;
    ${code}
    return spot;`);
  return (sheet, lap, up, { life, which = 3, time = 5 }) => make(life, which, time)(sheet, lap, up);
}

/** All corners of one sheet at that moment. */
function sheetAt(liquid: Liquid, sheet: number, moment: Moment): Place[] {
  const spot = placesOf(liquid);
  const { rows, around } = liquid.sheets[sheet];
  return rows.flatMap((up) => Array.from({ length: around }, (_, c) => spot(sheet, c / around, up, moment)));
}
const wide = (places: Place[]) => Math.max(...places.map(([x, , z]) => Math.hypot(x, z)));
const high = (places: Place[]) => Math.max(...places.map(([, y]) => y));
const low = (places: Place[]) => Math.min(...places.map(([, y]) => y));
const everything = (liquid: Liquid, moment: Moment) => liquid.sheets.flatMap((_, sheet) => sheetAt(liquid, sheet, moment));
const LIVES = Array.from({ length: 41 }, (_, i) => Math.min(0.999, i / 40));

describe('liquid that is thrown up', () => {
  it('[E35] a sheet has whole rows of squares, and every corner knows how far around it is, how far up, and which sheet it belongs to', () => {
    expect(even(4)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    for (const [name, liquid] of LIQUIDS) {
      const { positions, indices, normals } = liquidData(liquid);
      const corners = Array.from({ length: positions!.length / 3 }, (_, i) => [0, 1, 2].map((k) => positions![3 * i + k]));
      expect(normals, name).toHaveLength(positions!.length);
      liquid.sheets.forEach(({ rows, around }, sheet) => {
        const own = corners.filter((c) => c[2] === sheet);
        expect(own, name).toHaveLength(rows.length * (around + 1));
        expect([...new Set(own.map((c) => c[1]))], name).toEqual(rows);
        expect([rows[0], rows[rows.length - 1]], name).toEqual([0, 1]);
        expect([...rows].sort((a, b) => a - b), name).toEqual(rows);
        for (const [lap] of own) expect(Math.abs(lap * around - Math.round(lap * around))).toBeLessThan(1e-9);
      });
      expect(indices!.length / 6, name).toBe(liquid.sheets.reduce((sum, { rows, around }) => sum + (rows.length - 1) * around, 0));
      expect(Math.max(...indices!), name).toBe(corners.length - 1);
    }
  });

  it('[E35] what stands up is painted as its outside on the side away from its middle, where light falls on it', () => {
    for (const [name, liquid] of LIQUIDS) {
      const spot = placesOf(liquid);
      const { positions, indices } = liquidData(liquid);
      let seen = 0;
      for (let i = 0; i < indices!.length; i += 3) {
        const corners = [0, 1, 2].map((k) => indices![i + k]);
        const [lap, up, sheet] = [0, 1, 2].map((k) => positions![3 * corners[0] + k]);
        if (sheet >= liquid.flat || (['tornado', 'cyclone'].includes(name) && sheet === 1)) continue; // what lies flat, or nearly, is the same from both sides
        const [a, b, c] = corners.map((n) => spot(sheet, positions![3 * n], positions![3 * n + 1], { life: 0.4 }));
        const [u, v] = [b.map((n, k) => n - a[k]), c.map((n, k) => n - a[k])];
        const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        if (Math.hypot(...cross) < 1e-6) continue; // two corners of it are the same place
        seen++;
        // Babylon shows the side from which the corners run clockwise: seen from there, this points away. Asked at the middle of the
        // triangle: one corner of it may be right on the axis, where a ball closes.
        const middle = a.map((v, k) => (v + b[k] + c[k]) / 3);
        expect(cross[0] * middle[0] + cross[2] * middle[2], `${name}, sheet ${sheet}, ${lap}, ${up}`).toBeLessThan(0);
      }
      expect(seen, name).toBeGreaterThan(500);
    }
  });

  it('[E35] it is as big as it says: 1 m from the middle to the ring around the top of a tornado and 1 m high, and it stands on half of that', () => {
    const at = { life: 0.4 };
    const [body, ring, ...foot] = TORNADO.sheets.map((_, sheet) => sheetAt(TORNADO, sheet, at));
    expect(high(body)).toBeCloseTo(0.95, 2);
    expect(high(ring)).toBeCloseTo(1, 1);
    expect(wide(ring)).toBeCloseTo(1, 1);
    expect(low(ring)).toBeGreaterThan(0.9);
    for (const sheet of foot) expect(wide(sheet)).toBeLessThanOrEqual(0.57);
    // A funnel as in the video: narrow in the middle, twice as wide where it stands and four times as wide at its rim.
    const at50 = body.filter(([, y]) => Math.abs(y - 0.49) < 0.03);
    const [waist, rim, base] = [wide(at50), wide(body.filter(([, y]) => y > 0.94)), wide(body.filter(([, y]) => y < 0.01))];
    expect(waist).toBeLessThan(0.18);
    expect(base / waist).toBeGreaterThan(1.7);
    expect(rim / waist).toBeGreaterThan(3.7);
    expect(rim).toBeLessThan(0.75); // the ring flies free of it
  });

  it('[E35] a splash opens like a flower: from a little more than half its size at the foot to one and a half times at its lip, and about 1 m high', () => {
    const [outer, heart, wave] = SPLASH.sheets.map((_, sheet) => LIVES.map((life) => sheetAt(SPLASH, sheet, { life })));
    expect(wide(outer[0].slice(0, 40))).toBeCloseTo(0.55, 1);
    for (const which of [0, 7, 21, 40]) {
      const all = LIVES.map((life) => everything(SPLASH, { life, which }));
      expect(Math.max(...all.map(high))).toBeGreaterThan(0.95);
      expect(Math.max(...all.map(high))).toBeLessThan(1.35);
      expect(Math.max(...all.map(wide))).toBeLessThan(1.85);
    }
    expect(Math.max(...heart.map(wide))).toBeLessThan(Math.max(...outer.map(wide)));
    // All around, its lip leans out over its foot, and further and further.
    const leans = LIVES.map((_, i) => Math.min(...Array.from({ length: 40 }, (_c, c) => wide([outer[i][200 + c]]) - wide([outer[i][c]]))));
    expect(leans[4]).toBeGreaterThan(0.15);
    expect(leans[24]).toBeGreaterThan(2 * leans[4] - 0.05);
    // The wave only ever runs outwards.
    const fronts = wave.map(wide);
    for (let i = 1; i < fronts.length; i++) expect(fronts[i]).toBeGreaterThanOrEqual(fronts[i - 1]);
    expect([fronts[0], fronts[fronts.length - 1]]).toEqual([expect.closeTo(0.6, 2), expect.closeTo(1.45, 2)]);
  });

  it('[E35] both come out of the ground and never go below it, and there is a place for every corner at every moment', () => {
    for (const [name, liquid] of LIQUIDS) {
      if (liquid !== ORB && liquid !== CYCLONE) expect(high(everything(liquid, { life: 0 })), name).toBeLessThan(0.02);
      for (const life of LIVES) {
        const all = everything(liquid, { life, which: 11, time: 123.4 });
        for (const place of all) for (const v of place) if (!Number.isFinite(v)) expect.fail(`${name} at ${life}`);
        expect(low(all), `${name} at ${life}`).toBeGreaterThanOrEqual(-1e-9);
      }
    }
    // The splash has fallen back at the end; the tornado breaks in the middle, and its upper part flies up.
    expect(high(everything(SPLASH, { life: 0.999 }))).toBeLessThan(0.03);
    const [full, gone] = [0.55, 0.999].map((life) => sheetAt(TORNADO, 0, { life }));
    expect(high(gone)).toBeGreaterThan(1.05 * high(full));
    expect(wide(gone.filter(([, y]) => y < 0.3))).toBeLessThan(0.75 * wide(full.filter(([, y]) => y < 0.3)));
  });

  it('[E37] the ball of water is 1 m from its middle to its widest and 1 m high, and stands on three quarters of that', () => {
    for (const time of [0, 3.3, 71.9]) {
      const [ball, ...rest] = ORB.sheets.map((_, sheet) => sheetAt(ORB, sheet, { life: 0.1, which: 64 + 5, time }));
      const [streaks, disc] = [rest.slice(0, 2), rest[2]];
      expect(high(ball)).toBeCloseTo(1, 3);
      expect(low(ball)).toBeCloseTo(0, 3);
      expect(wide(ball)).toBeGreaterThan(0.98); // it breathes
      expect(wide(ball)).toBeLessThan(1.03);
      const foot = wide(ball.filter(([, y]) => y < 1e-3));
      expect(foot / wide(ball)).toBeCloseTo(Math.cos(0.72), 2);
      // Where it is widest is below half its height: a ball that sits on the ground, not one that hovers.
      const widest = ball.reduce((a, b) => (Math.hypot(b[0], b[2]) > Math.hypot(a[0], a[2]) ? b : a));
      expect(widest[1]).toBeGreaterThan(0.3);
      expect(widest[1]).toBeLessThan(0.5);
      // Streaks fly around it, clear of it, each ring leaning another way. And a disc lies under it, out to where it throws cars.
      for (const ring of streaks) {
        expect(Math.min(...ring.map(([x, , z]) => Math.hypot(x, z)))).toBeGreaterThan(1.1);
        expect(wide(ring)).toBeLessThan(1.3);
        expect(low(ring)).toBeGreaterThan(0.1);
        expect(high(ring)).toBeLessThan(0.75);
        expect(high(ring) - low(ring)).toBeGreaterThan(0.2);
      }
      expect([low(disc), high(disc)]).toEqual([0.012, 0.012]);
      expect(wide(disc)).toBeCloseTo(ORB_DISC, 6);
      expect(Math.min(...disc.map(([x, , z]) => Math.hypot(x, z)))).toBeLessThan(foot); // no gap between the two
    }
  });

  it('[E37] the tornado around a car is wide enough at the ground to drive in: six tenths of the ring around its top, and never much less above', () => {
    for (const time of [0, 3.3, 71.9]) {
      const [funnel, ring, ripples] = CYCLONE.sheets.map((_, sheet) => sheetAt(CYCLONE, sheet, { life: 0.1, which: 64 + 5, time }));
      const at = (from: number, to: number) => funnel.filter(([, y]) => y >= from && y <= to).map(([x, , z]) => Math.hypot(x, z));
      expect(Math.min(...at(0, 1e-6))).toBeCloseTo(CYCLONE_FOOT, 6);
      expect(Math.max(...at(0, 1e-6))).toBeCloseTo(CYCLONE_FOOT, 6);
      expect(Math.min(...at(0, 1))).toBeGreaterThan(CYCLONE_FOOT - 0.08); // its waist
      expect(Math.min(...at(0.2, 0.4))).toBeLessThan(CYCLONE_FOOT);
      expect(high(funnel)).toBeCloseTo(0.96, 6);
      expect(Math.min(...at(0.95, 1))).toBeGreaterThan(0.9); // it sways, the more the higher
      expect(Math.max(...at(0.95, 1))).toBeLessThan(1.04);
      expect([low(ring) > 0.93, high(ring)]).toEqual([true, 1]);
      expect(wide(ring)).toBeCloseTo(1, 6);
      expect([low(ripples), high(ripples)]).toEqual([0.012, 0.012]);
      expect(wide(ripples)).toBeLessThan(1.2);
    }
  });

  it('[E37] around the car of whoever looks at the screen both are open where they face them: the shader knows that copy by its number, also among those that stay', () => {
    for (const [liquid, own] of [[ORB, OWN_ORB], [CYCLONE, OWN_CYCLONE]] as const) {
      expect(own).toBe(32);
      expect(liquid.paint).toContain(`bool own = mod(which, 64.0) > ${own}.0 - 0.5;`);
      expect(liquid.paint).toMatch(/if \(own\) holes = max\(holes - [\d.]+ \* ease\([\d.]+, [\d.]+, abs\(vFacing\)\), band/);
      // At the end of its time it is torn apart, whoever looks.
      expect(liquid.paint).toMatch(/float gone = ease\(0\.5, 1\.0, life\);/);
      expect(liquid.paint.match(/gone/g)!.length).toBeGreaterThan(4);
    }
  });

  it('[E37] the inside of the tornado has no outline: from above, all of its far wall would be one dark lid over the car', () => {
    expect(CYCLONE.paint).toMatch(/bool inside = !gl_FrontFacing;/);
    expect(CYCLONE.paint).toMatch(/float whole = min\(min\(rim, foot\), inside \? [\d.]+ : \(1\.0 - notch - side\) \* [\d.]+\);/);
  });

  it('[E35] one number tells a copy how far it is and which one it is, and one that stays is known by it', () => {
    /** As the shader takes it apart, with the few digits a graphics card has. */
    const told = (packed: number) => { const n = Math.fround(packed); return { which: Math.floor(n), life: n - Math.floor(n) }; };
    for (const which of [0, 1, 17.8, 63, 64, 200]) {
      for (const life of [0, 0.25, 0.5, 0.98, 1, 1.4, -0.1]) {
        const going = told(packLife(life, which));
        expect(going.which).toBe(Math.floor(which) % 64);
        expect(going.life).toBeCloseTo(Math.min(0.999, Math.max(0, life)), 4);
        const staying = told(packStill(life, which));
        expect(staying.which).toBe(64 + (Math.floor(which) % 64));
        expect(staying.life).toBeCloseTo(going.life, 4);
      }
    }
    // The shader asks for just that: 63.5 lies between those that go and those that stay.
    expect(SPLASH.place).toContain('which > 63.5');
    expect(SPLASH.paint).toContain('which > 63.5');
    // It bubbles as long as it is there, and never lies down.
    const tops = Array.from({ length: 60 }, (_, i) => high(sheetAt(SPLASH, 0, { life: 0.28, which: 64, time: i / 20 })));
    expect(Math.min(...tops)).toBeGreaterThan(0.8);
    expect(Math.max(...tops) - Math.min(...tops)).toBeGreaterThan(0.02);
  });

  it('[E35] each one goes through its life once and stays the one it is, and they do not all look alike', () => {
    const particles = new Particles(flat);
    const { drawn, shapes } = paper();
    const fx = new Fx(flat, particles);
    for (let i = 0; i < 6; i++) {
      fx.splash({ x: i, y: 0, z: 0 }, 1, 1, '#ffffff', 0.5);
      fx.tornado({ x: i, y: 0, z: 9 }, 6, 10, '#ffffff', 0.5);
    }
    const pictures: Drawn[][] = [];
    for (let tick = 0; tick < 40; tick++) {
      particles.tick();
      drawn.length = 0;
      particles.draw(shapes, 0);
      if (drawn.length) pictures.push([...drawn]);
    }
    expect(Math.abs(pictures.length - 30)).toBeLessThan(2); // half a second
    for (let i = 0; i < 12; i++) {
      const own = pictures.map((all) => all[i].alpha);
      expect(new Set(own.map(Math.floor)).size).toBe(1);
      expect(own[0]).toBeLessThan(64);
      const lives = own.map((v) => v % 1);
      expect(lives[0]).toBeLessThan(0.05);
      expect(lives[lives.length - 1]).toBeGreaterThan(0.94);
      for (let k = 1; k < lives.length - 1; k++) expect(lives[k] - lives[k - 1]).toBeCloseTo(1 / 30, 4);
    }
    expect(new Set(pictures[0].map(({ alpha }) => Math.floor(alpha))).size).toBeGreaterThan(4);
  });

  it('[E35] whatever goes around it meets its own start without a seam, and every gap in its shaders is filled', () => {
    for (const [name, liquid] of LIQUIDS) {
      for (const stage of ['Vertex', 'Fragment'] as const) {
        const shader = ShaderStore.ShadersStore[`junkLiquid_${name}${stage}Shader`];
        expect(shader, name).not.toMatch(/\$|undefined|NaN/);
        expect(shader, name).not.toMatch(/smoothstep\(/); // promises nothing for a falling edge, and these have many: `ease` does
      }
      // Once around is once through the noise, or twice, or … And waves around it fit into it as well.
      const looks = [...liquid.paint.matchAll(/(?:smoke|streak)\(vec2\(([^;]*?)\)\)/g)].map(([, told]) => told);
      expect(looks.length, name).toBeGreaterThan(4);
      for (const told of looks) expect(told, name).toMatch(/\blap\b/);
      for (const [, times] of liquid.paint.matchAll(/([\d.]+) \* lap\b/g)) expect(Number(times) % 1, `${name}: ${times}`).toBe(0);
      for (const [, times] of liquid.place.matchAll(/([\d.]+) \* a\b/g)) expect(Number(times) % 1, `${name}: ${times}`).toBe(0);
      // The first and the last corner of a row are the same place.
      const spot = placesOf(liquid);
      liquid.sheets.forEach(({ rows }, sheet) => {
        for (const up of rows) {
          const [first, last] = [0, 1].map((lap) => spot(sheet, lap, up, { life: 0.5 }));
          first.forEach((v, k) => expect(last[k], `${name}, sheet ${sheet}`).toBeCloseTo(v, 5));
        }
      });
    }
  });
});
