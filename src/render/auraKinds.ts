import { KINDS } from '../game/tuning';
import { AURA_TONES, rgb } from './palette';

// How the two kinds of aura look (aura.ts): for each its parts, where they are and how they move, which is worked out for every
// corner, and how they are painted, for every pixel. Everything goes by the clock and by dice that always fall the same way.
//
// `lap` is how far around the car something is, from 0 to 1, and `turn` or `a` the same in radians. Out from the middle 1 is the
// ring, and up 1 is the top. `number` is another one for every aura there is, so that no two of them move in step.

export type AuraKind = 'spark' | 'wind';

/** How many there are of what: squares around the ground and the wall, squares up the wall, bands, squares along a band, drops. */
export interface Cut {
  around: number;
  up: number;
  bands: number;
  along: number;
  drops: number;
}

export interface KindOfAura {
  cut: Cut;
  /** The items that it burns for, places in KINDS. Each has its colour. */
  kinds: readonly number[];
  /** For the corners: `flare` (how far out the wall stands at a height), `band` and `drop` (where a corner of them is). */
  place: string;
  /** For the pixels: `ground`, `wall`, `band` and `drop`, each a colour that has been multiplied by how solid it is. */
  paint: string;
}

/** Places in KINDS. */
const items = (...names: (typeof KINDS)[number][]) => names.map((name) => KINDS.indexOf(name));

/** Between these the ground glows, where 1 is the ring. */
export const INNER = 0.42;
export const OUTER = 1.62;

// --- Lines of light, for the attack and the trap: a bundle of them around the foot, dashes on strings that wind their way up,
// drops that shoot up, and a few lines that circle around the car.

const STRINGS = 4;
const DASHES = 24;
/** How much of the way around the car a string reaches. */
const SHARE = 0.62;
const SHOTS = 9;
const LINES = 3;

const spark: KindOfAura = {
  kinds: items('giant', 'trap', 'fan'),
  cut: { around: 40, up: 2, bands: LINES, along: 14, drops: STRINGS * DASHES + SHOTS + LINES },
  place: `
float flare(float y) { return 1.0 + 0.05 * y; }

struct Orbit { float turn; float span; float far; float up; float sway; float phase; float shown; };
/** Where one of the lines that circle is right now. Each time it comes back it takes another way. */
Orbit orbit(float k, float number) {
  float clock = uTime * (0.95 + 0.17 * k) + 0.37 * k + 0.61 * number;
  float life = floor(clock);
  float age = clock - life;
  vec4 a = dice(k + 5.0 * life + 97.0 * number);
  vec4 b = dice(k + 5.0 * life + 97.0 * number + 500.0);
  float way = a.x < 0.5 ? -1.0 : 1.0;
  Orbit o;
  o.span = way * mix(1.5, 2.7, a.y);
  o.turn = TURN * a.z + way * 2.4 * age;
  o.far = mix(1.0, 1.22, b.x);
  o.up = mix(0.12, 0.6, b.y) + 0.14 * (age - 0.5);
  o.sway = mix(0.03, 0.13, b.z);
  o.phase = TURN * b.w;
  o.shown = ease(0.0, 0.18, age) * ease(1.0, 0.6, age);
  return o;
}
/** A place on it, from its tail at 0 to its head at 1. */
vec3 on(Orbit o, float s) {
  float turn = o.turn + o.span * (s - 1.0);
  return spot(turn, o.far, o.up + o.sway * sin(turn + o.phase));
}
vec3 band(vec3 at, float number) {
  Orbit o = orbit(at.z, number);
  vAt = vec4(BAND, at.xy, o.shown);
  return ribbon(on(o, at.x), on(o, at.x - 0.04), on(o, at.x + 0.04), at.y, 0.09);
}

/** Dashes on strings that hang around the car in waves, and rise. */
vec3 dash(vec2 corner, float n, float number) {
  float string = floor(n / ${DASHES}.0 + 0.001);
  float place = (n - ${DASHES}.0 * string + 0.5) / ${DASHES}.0 - 0.5; // on its string, from -0.5 to 0.5
  float clock = 0.2 * uTime + string / ${STRINGS}.0 + 0.37 * number;
  float life = floor(clock);
  float age = clock - life;
  vec4 a = dice(string + 5.0 * life + 41.0 * number);
  vec4 b = dice(string + 5.0 * life + 41.0 * number + 300.0);
  vec4 c = dice(n + 61.0 * life + 41.0 * number); // no two are alike, and some are missing
  float turn = TURN * (${SHARE} * place + a.x) + (b.x < 0.5 ? 0.35 : -0.35) * uTime;
  float waves = a.y < 0.5 ? 2.0 : 3.0;
  float sway = mix(0.07, 0.15, a.z);
  float climb = 0.45 * (b.y - 0.5);
  float up = 0.05 + 0.9 * age + climb * place + sway * sin(waves * turn + TURN * a.w) + 0.02 * (c.y - 0.5);
  float slope = (climb / (TURN * ${SHARE}) + sway * waves * cos(waves * turn + TURN * a.w)) * high / metres(turn);
  float shown = step(0.22, c.x) * mix(0.55, 1.1, c.z) * ease(0.5, 0.36, abs(place))
    * ease(0.0, 0.08, age) * ease(1.0, 0.55, age) * ease(0.0, 0.05, up);
  vAt = vec4(DROP, corner, min(shown, 1.0));
  vMore.x = 0.62;
  return face(spot(turn, 1.0, up), normalize(beside(turn) + slope * car[1].xyz / high), vec2(0.17, 0.095) * (0.35 + 0.65 * shown), corner);
}
vec3 drop(vec3 at, float number) {
  float n = at.z;
  if (n < ${STRINGS * DASHES}.0 - 0.5) return dash(at.xy, n, number);
  n -= ${STRINGS * DASHES}.0;
  if (n > ${SHOTS}.0 - 0.5) {
    // The head of a line that circles.
    Orbit o = orbit(n - ${SHOTS}.0, number);
    vAt = vec4(DROP, at.xy, o.shown);
    vMore.x = 0.4;
    return face(on(o, 1.0), normalize(on(o, 1.0) - on(o, 0.97)), vec2(0.24, 0.2), at.xy);
  }
  // Drops of light that shoot up.
  vec4 a = dice(n + 31.0 * number + 700.0);
  float clock = uTime * mix(0.55, 0.85, a.x) + a.y;
  float life = floor(clock);
  float age = clock - life;
  vec4 b = dice(n + 17.0 * life + 31.0 * number);
  vAt = vec4(DROP, at.xy, ease(0.0, 0.12, age) * ease(1.0, 0.6, age));
  vMore.x = 0.36;
  vec3 here = spot(TURN * b.x + 1.2 * (b.y - 0.5) * age, mix(0.96, 1.12, b.y), 0.05 + mix(0.7, 1.15, b.z) * age);
  return face(here, car[1].xyz / high, vec2(1.25, 1.0) * mix(0.17, 0.28, b.w), at.xy);
}`,
  paint: `
vec4 ground(float lap, float a, float r, float metres, float t, float burn) {
  float off = (r - 1.0) * metres;
  float pixel = fwidth(off) + 1e-4;
  float heat = 0.0;
  float light = 0.0;
  // Six rings, none of them quite round or quite in the middle, that turn past each other. Each is thick on one side only.
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    float spin = (mod(k, 2.0) < 0.5 ? 1.0 : -1.0) * (0.55 + 0.23 * k) * t;
    float along = 0.5 + 0.5 * cos(a - 1.3 * spin - 5.04 * k);
    float d = off - metres * (0.075 * sin(a + 2.4 * k + 0.6 * spin) + 0.03 * sin(2.0 * a + 4.08 * k - spin));
    heat += line(d, 0.012 + 0.036 * along * along, pixel) * (0.26 + 0.5 * along);
    light += along * exp(-60.0 * d * d);
  }
  float far = exp(-3.2 * abs(off)) * ease(${INNER}, 0.75, r) * ease(${OUTER}, 1.25, r);
  vec4 under = over(glow(EDGE, 0.55 * exp(-26.0 * off * off)), glow(mix(DEEP, EDGE, 0.55), (0.5 + 0.18 * light) * far));
  return over(ramp(min(heat, 0.95) * burn), under);
}
/** Light that streams up. */
vec4 wall(float lap, float y, float high, float t, float burn) {
  float streak = ease(0.5, 0.85, texture2D(uNoise, vec2(3.0 * lap + 0.03 * t, 0.12 * y * high - 0.16 * t)).b) * ease(1.0, 0.3, y);
  float open = ease(0.0, 0.5, abs(vMore.x));
  return over(glow(mix(EDGE, MAIN, 0.4), 0.36 * streak * mix(0.4, 1.0, open)), glow(EDGE, (0.32 * exp(-7.0 * y) + 0.04 * ease(1.0, 0.0, y)) * open));
}
vec4 band(float s, float across) {
  float off = abs(across);
  float wide = mix(0.06, 0.3, s) * ease(0.0, 0.2, s);
  float heart = ease(wide + 0.12, wide - 0.08, off) * ease(0.0, 0.2, s);
  return over(glow(mix(MAIN, PALE, 0.7 * s), heart), glow(EDGE, 0.6 * (1.0 - off) * (1.0 - off) * s));
}
/** A heart, as big as the corners say, in its own light. */
vec4 drop(vec2 at) {
  float r = length(at);
  float light = max(1.0 - r, 0.0);
  float wide = vMore.x;
  vec4 heart = glow(mix(MAIN, PALE, ease(0.9 * wide, 0.3 * wide, r)), ease(wide + 0.08, wide - 0.08, r));
  return over(heart, glow(mix(EDGE, MAIN, light), 1.1 * light * light));
}`,
};

// --- Wind, for the shield and the move: a thin ring, smoke that turns inside it and stays low, gusts further out, and bits that they carry along.

const wind: KindOfAura = {
  kinds: items('defense', 'move'),
  cut: { around: 40, up: 2, bands: 4, along: 16, drops: 6 },
  place: `
float flare(float y) { return 1.0 + 0.16 * y; }
/** A place on a gust, from its tail at 0 to its head at 1. */
vec3 gust(vec4 a, vec4 b, float head, float s) {
  float turn = head - mix(1.0, 2.3, a.y) * (1.0 - s);
  float up = mix(0.0, 0.62, b.y * b.y) + 0.16 * b.z * sin(turn + TURN * b.w);
  return spot(turn, mix(1.02, 1.42, b.x) + 0.06 * sin(2.0 * turn), max(up, 0.015));
}
vec3 band(vec3 at, float number) {
  float clock = uTime * (1.5 + 0.13 * at.z) + 0.37 * at.z + 0.61 * number;
  float life = floor(clock);
  float age = clock - life;
  vec4 a = dice(at.z + 7.0 * life + 97.0 * number);
  vec4 b = dice(at.z + 7.0 * life + 97.0 * number + 500.0);
  float head = TURN * a.z + 5.6 * age;
  vAt = vec4(BAND, at.xy, 0.8 * ease(0.0, 0.25, age) * ease(1.0, 0.55, age));
  return ribbon(gust(a, b, head, at.x), gust(a, b, head, at.x - 0.04), gust(a, b, head, at.x + 0.04), at.y, 0.036);
}
vec3 drop(vec3 at, float number) {
  vec4 a = dice(at.z + 31.0 * number + 700.0);
  float clock = uTime * mix(0.5, 0.8, a.x) + a.y;
  float life = floor(clock);
  float age = clock - life;
  vec4 b = dice(at.z + 37.0 * life + 31.0 * number);
  float turn = TURN * b.x + 3.0 * age;
  vAt = vec4(DROP, at.xy, ease(0.0, 0.15, age) * ease(1.0, 0.5, age));
  return face(spot(turn, mix(0.9, 1.2, b.y), 0.05 + 0.8 * age * b.z), beside(turn), vec2(0.13, 0.05), at.xy);
}`,
  paint: `
/** Shreds of smoke, as many of them around the car as told. Each has a sharp front that catches the light, and fades away behind it. x: the smoke, y: the light. */
vec2 shred(float arm, float many, float far) {
  float behind = fract(arm * many);
  float off = behind * TURN * far / many;
  return vec2(ease(0.0, 0.03, off) * pow(1.0 - behind, 1.8), ease(0.0, 0.02, off) * ease(0.11, 0.03, off));
}
vec4 ground(float lap, float a, float r, float metres, float t, float burn) {
  float off = (r - 1.0) * metres;
  float pixel = fwidth(off) + 1e-4;
  // Smoke that turns inside the ring.
  float thick = texture2D(uNoise, vec2(2.0 * lap - 0.1 * t, 0.7 * r - 0.06 * t)).r;
  float arm = -lap - 0.24 * log(max(r, 0.2)) + 0.14 * texture2D(uNoise, vec2(lap, 0.3 * r + 0.03 * t), 2.0).r;
  vec2 one = shred(arm + 0.21 * t, 1.0, r * metres);
  vec2 two = shred(arm + 0.13 * t + 0.4, 2.0, r * metres);
  float within = ease(${INNER}, 0.62, r) * ease(1.02, 0.97, r);
  float smoke = within * (0.06 + 0.12 * ease(0.6, 1.0, r) + (0.7 * one.x + 0.3 * two.x) * (0.35 + 0.65 * thick));
  // The ring: a thin line, and longer ones that are blown around it.
  float lit = 0.5 + 0.5 * sin(a - 2.6 * t);
  float heat = line(off - 0.02 * sin(2.0 * a + 2.0 * t), 0.016 + 0.016 * lit, pixel) * (0.5 + 0.38 * lit);
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float spin = (5.5 + 1.7 * k) * t;
    float along = fract((a - spin) / TURN + 0.37 * k);
    heat = max(heat, line(off - 0.03 - 0.06 * k - 0.09 * sin(a - 0.3 * spin + 2.0 * k), 0.016 * along, pixel) * 0.8 * along * along);
  }
  heat = max(heat, within * max(0.6 * one.y, 0.42 * two.y) * ease(0.35, 0.6, thick));
  float far = exp(-5.0 * abs(off)) * ease(${OUTER}, 1.2, r);
  return over(ramp(heat * burn), over(glow(mix(EDGE, MAIN, 0.65 * one.x), smoke), glow(EDGE, 0.55 * far)));
}
/** The same smoke rises a little at the ring, and is torn at its top. */
vec4 wall(float lap, float y, float high, float t, float burn) {
  float up = y * high;
  vec4 n = texture2D(uNoise, vec2(3.0 * lap - 0.2 * t, 0.16 * up - 0.12 * t));
  float arm = -lap + 0.035 * up + 0.12 * n.r;
  vec2 one = shred(arm + 0.21 * t, 1.0, 2.0);
  vec2 two = shred(arm + 0.13 * t + 0.4, 2.0, 2.0);
  float body = one.x + 0.6 * two.x;
  float top = (0.06 + 0.4 * min(body, 1.0) * ease(0.2, 0.75, n.r)) * burn;
  float there = ease(top, 0.25 * top, y);
  float light = there * max(one.y, 0.7 * two.y) * ease(0.4, 0.6, n.r) + ease(0.03, 0.0, abs(y - 0.7 * top)) * body * ease(0.75, 0.95, n.g);
  return over(glow(mix(MAIN, PALE, 0.3), 0.85 * light), glow(mix(EDGE, MAIN, 0.4 * one.x), there * (0.06 + 0.5 * body))) * ease(0.0, 0.01, y);
}
vec4 band(float s, float across) {
  float wide = 0.62 * ease(0.0, 0.75, s) * ease(1.0, 0.8, s);
  return ramp(0.86 * ease(wide + 0.25, wide - 0.1, abs(across)) * ease(0.0, 0.3, s) * ease(1.0, 0.93, s));
}
vec4 drop(vec2 at) { return glow(mix(MAIN, PALE, 0.3), ease(0.8, 0.4, length(at))); }`,
};

export const AURA_KINDS: Record<AuraKind, KindOfAura> = { spark, wind };

/** The four tones of an item, from the dark edge of what glows to its light heart, as the shader knows them. A kind that burns for two items picks one. */
export function tonesOf({ kinds }: KindOfAura): string {
  const tone = (kind: number, i: number) => `vec3(${rgb(AURA_TONES[kind][i]).map((v) => v.toFixed(4)).join(', ')})`;
  return ['DEEP', 'EDGE', 'MAIN', 'PALE'].map((name, i) => {
    const [last, ...others] = [...kinds].sort((a, b) => b - a);
    return `${name} = ${others.reduce((rest, kind) => `vCar.w < ${kind}.5 ? ${tone(kind, i)} : ${rest}`, tone(last, i))};`;
  }).join('\n  ');
}
