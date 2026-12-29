import { even, type Liquid } from './liquid';

// A tornado of water, after the user's video `Mockup-References/Vfx/VfxTornado.mp4`: a funnel with a jagged outline and a white band that
// winds up around it, a torn ring that flies around its top, and torn skirts and ripples where it stands.

/** The funnel from the ground up: how high, and how wide. Measured in the video, where 1 is the ring around the top. */
const PROFILE: readonly (readonly [high: number, wide: number])[] = [
  [0, 0.33], [0.1, 0.285], [0.2, 0.245], [0.3, 0.21], [0.4, 0.178], [0.49, 0.16], [0.57, 0.178], [0.65, 0.22], [0.72, 0.28], [0.79, 0.365], [0.86, 0.48], [0.915, 0.605], [0.95, 0.7],
];
/** How far along its side each of these lies, from 0 at the ground to 1 at the rim. It is one and a half times as high as wide. */
const KNOTS = PROFILE.reduce<number[]>((all, [high, wide], i) => {
  const [lower, before] = PROFILE[Math.max(0, i - 1)];
  return [...all, (all[i - 1] ?? 0) + Math.hypot(high - lower, 0.66 * (wide - before))];
}, []).map((far, _, all) => far / all[all.length - 1]);

const RING = 1;
const SKIRT = 2;
const BOWL = 3;
const RIPPLES = 4;

/** How high or how wide the funnel is at a share of the way along its side. */
const along = (axis: 0 | 1): string => {
  const n = (v: number) => v.toFixed(4);
  const pieces = KNOTS.slice(1).map((knot, i) => `if (up < ${n(knot)}) return mix(${n(PROFILE[i][axis])}, ${n(PROFILE[i + 1][axis])}, (up - ${n(KNOTS[i])}) / ${n(knot - KNOTS[i])});`);
  return `${pieces.join('\n  ')}\n  return ${n(PROFILE[PROFILE.length - 1][axis])};`;
};

export const TORNADO: Liquid = {
  sheets: [
    { rows: KNOTS, around: 32 },
    { rows: even(1), around: 48 },
    { rows: even(2), around: 36 },
    { rows: even(2), around: 36 },
    { rows: even(1), around: 40 },
  ],
  flat: RIPPLES,
  place: `
float highOf(float up) { ${along(0)} }
float wideOf(float up) { ${along(1)} }

vec3 spot(float sheet, float lap, float up) {
  float a = TURN * lap;
  float rise = swell(life / 0.16);        // it shoots up,
  float open = ease(0.02, 0.2, life);     // opens at the top,
  float leave = ease(0.62, 1.0, life);    // and at the end it gets thin and breaks at its waist, while its ring flies apart
  float r;
  float y;
  if (sheet < ${RING}.0 - 0.5) {
    r = wideOf(up);
    y = highOf(up);
    r = mix(min(r, 0.2), r, open) * (1.0 - 0.5 * leave * ease(1.0, 0.7, up));
  } else if (sheet < ${RING}.5) {
    r = mix(0.6, 1.0, up) * mix(0.55, 1.0, open) * (1.0 + 0.25 * leave);
    y = mix(0.945, 1.0, up);
  } else if (sheet < ${SKIRT}.5) {
    float lobe = sin(3.0 * a + 7.0 * uTime + which) + 0.7 * sin(5.0 * a + 9.0 * uTime + 2.0 * which);
    r = 0.33 + (0.05 + 0.025 * lobe) * up;
    y = (0.28 + 0.045 * lobe) * up;
  } else if (sheet < ${BOWL}.5) {
    float lobe = sin(2.0 * a + 6.0 * uTime - which) + 0.7 * sin(5.0 * a + 8.0 * uTime + which);
    r = 0.4 + (0.09 + 0.02 * lobe) * up;
    y = (0.15 + 0.03 * lobe) * up;
  } else {
    r = mix(0.36, 0.56, up);
    y = 0.008;
  }
  if (sheet > ${RING}.5) {
    r *= mix(0.6, 1.0, open) * (1.0 + 0.15 * leave);
    y *= 1.0 - 0.7 * leave;
  } else y += leave * (y > 0.45 ? 0.3 * (y - 0.45) : -0.5 * y);
  y *= rise;
  // It sways, the more the higher.
  float sway = 0.05 * y * y;
  float clock = 4.0 * uTime + 1.7 * which;
  return vec3(sin(a) * r + sway * sin(clock - 2.5 * y), y, cos(a) * r + sway * cos(1.3 * clock - 2.1 * y));
}`,
  paint: `
vec4 paint(float sheet, float lap, float up, float life, float which, float t, vec3 water) {
  float gone = clamp((life - 0.62) / 0.36, 0.0, 1.0);
  float y = vPlace.y;
  float spin = 1.25 * t;
  vec3 light = pale(water);
  bool inside = !gl_FrontFacing;
  if (sheet < ${RING}.0 - 0.5) {
    // Strokes that run up along the funnel, the way the water goes.
    float stroke = streak(vec2(3.0 * up + 2.0 * lap, lap + 0.8 * spin));
    float grain = smoke(vec2(2.0 * lap + 1.6 * spin, 2.0 * up - 0.5 * t));
    float tone = ease(0.25, 0.7, y + 0.2 * (grain - 0.5));
    vec3 c = mix(water, light, tone);
    c = mix(c, mix(water, deep(water), 0.32), over(0.34 - stroke) * (1.0 - 0.75 * tone) * 0.8);
    c = mix(c, mix(c, vec3(1.0), 0.3), over(stroke - 0.62));
    // Two white bands wind up around it. Their edges are torn.
    float wind = fract(3.9 * up - 0.95 * up * up + 2.0 * lap - 0.8 * t);
    float torn = 0.7 * (smoke(vec2(6.0 * lap + 2.0 * spin, 3.0 * up)) - 0.5) + 0.4 * (streak(vec2(3.0 * up + 2.0 * lap, 3.0 * lap + 2.0 * spin)) - 0.5);
    float band = 0.17 - abs(wind - 0.5) + 0.3 * torn;
    c = mix(c, mix(light, vec3(1.0), 0.2 + 0.6 * y), over(band));
    if (inside) c = mix(mix(deep(water), water, 0.5), mix(water, light, 0.6), over(stroke - 0.5));
    // Its outline is all spikes, that wind up with the bands. side goes from 0 in the middle to 1 at the outline.
    float side = sqrt(max(1.0 - vFacing * vFacing, 0.0));
    float thread = fract(26.0 * up - 6.0 * up * up + 2.0 * lap - 4.6 * t + 2.4 * smoke(vec2(2.0 * lap + spin, 2.0 * up)));
    float deepest = 0.24 * ease(0.95, 0.45, up);
    float notch = deepest * (inside ? 1.0 : min(thread / 0.65, (1.0 - thread) / 0.35) * ease(0.15, 0.55, smoke(vec2(3.0 * lap + 2.0 * spin, 3.0 * up - t))));
    // Torn at its rim, and at last everywhere, at the waist first.
    float rim = 7.0 * (1.0 - up - 0.1 * smoke(vec2(2.0 * lap + 1.3 * spin, 0.3 * t)));
    float n = smoke(vec2(3.0 * lap + spin, 2.0 * up - 0.6 * t));
    float whole = min(min(rim, (1.0 - notch - side) * length(vPlace.xz) / 0.16), n - 0.1 - 0.75 * gone - 0.4 * gone * ease(0.3, 0.0, abs(y - 0.5)) + 0.25 * (1.0 - gone));
    c = mix(ink(water), c, over(whole - 0.045));
    return vec4(c, over(whole));
  }
  if (sheet < ${RING}.5) {
    float n = 0.8 * streak(vec2(0.16 * up - 0.07 * t, 2.0 * lap + 1.1 * spin)) + 0.2 * smoke(vec2(6.0 * lap + 3.0 * spin, 0.6 * up));
    float whole = n - 0.44 - 0.33 * gone - 0.35 * ease(0.7, 1.0, abs(2.0 * up - 1.0));
    vec3 c = mix(mix(light, vec3(1.0), 0.5), mix(water, vec3(1.0), 0.28), over(up - 0.5 + 0.5 * (n - 0.5)));
    c = mix(ink(water), c, over(whole - 0.03));
    return vec4(c, over(whole));
  }
  if (sheet > ${RIPPLES}.0 - 0.5) {
    float n = streak(vec2(0.14 * up - 0.05 * t, lap + 0.5 * spin));
    float whole = n - 0.42 - 0.4 * gone - 0.3 * ease(0.8, 1.0, abs(2.0 * up - 1.0));
    vec3 c = mix(light, water, over(0.62 - n));
    return vec4(mix(ink(water), c, over(whole - 0.03)), over(whole));
  }
  // The skirts: whole at the ground, torn at the top.
  float bowl = step(${SKIRT}.5, sheet);
  float n = 0.6 * smoke(vec2(3.0 * lap + 1.5 * spin + 0.4 * bowl, 0.5 * up - 0.4 * t)) + 0.4 * smoke(vec2(8.0 * lap + 2.6 * spin, 0.9 * up));
  float whole = 0.95 - up + 1.5 * (n - 0.6) - 1.2 * gone;
  float stroke = streak(vec2(0.35 * up + lap + 0.3 * bowl, 1.0 * lap + 1.2 * spin));
  vec3 c = mix(water, mix(water, light, 0.75), over(stroke - 0.58));
  c = mix(c, mix(water, deep(water), 0.3), over(0.35 - stroke));
  if (inside) c = mix(deep(water), water, 0.55);
  c = mix(mix(light, vec3(1.0), 0.5), c, over(whole - 0.13));
  c = mix(ink(water), c, over(whole - 0.045));
  return vec4(c, over(whole));
}`,
};
