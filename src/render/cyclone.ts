import { even, type Liquid } from './liquid';

// A tornado that stands around a car instead of on a spot: the funnel of tornado.ts made wide enough at the ground for a car to drive
// inside it. A torn ring flies around its top, and ripples run around it on the ground. For the shields of Máy Xay and Máy Giặt with an item.

const RING = 1;
const RIPPLES = 2;
/** How wide the funnel is where it stands, as a share of the ring around its top. */
export const CYCLONE_FOOT = 0.6;
/** A copy with a number from here on is around the car of whoever looks at the screen: open where it faces them, so that they see the road. */
export const OWN_CYCLONE = 32;

const n = (v: number) => v.toFixed(4);

export const CYCLONE: Liquid = {
  sheets: [
    { rows: even(10), around: 40 },
    { rows: even(1), around: 48 },
    { rows: even(2), around: 40 },
  ],
  flat: RIPPLES,
  place: `
vec3 spot(float sheet, float lap, float up) {
  float a = TURN * lap;
  if (sheet < ${RING}.0 - 0.5) {
    // A little narrower above the ground than on it, and wide open at the top. It sways, the more the higher.
    float r = mix(${n(CYCLONE_FOOT)}, 0.97, pow(up, 1.8)) - 0.09 * sin(3.1416 * up) * (1.0 - up);
    float sway = 0.035 * up * up;
    float clock = 3.0 * uTime + 1.7 * which;
    return vec3(sin(a) * r + sway * sin(clock - 2.5 * up), 0.96 * up, cos(a) * r + sway * cos(1.3 * clock - 2.1 * up));
  }
  if (sheet < ${RIPPLES}.0 - 0.5) {
    float r = mix(0.72, 1.0, up);
    return vec3(sin(a) * r, mix(0.94, 1.0, up), cos(a) * r);
  }
  float r = mix(${n(0.8 * CYCLONE_FOOT)}, 1.15, up);
  return vec3(sin(a) * r, 0.012, cos(a) * r);
}`,
  paint: `
vec4 paint(float sheet, float lap, float up, float life, float which, float t, vec3 water) {
  vec3 light = pale(water);
  bool own = mod(which, 64.0) > ${OWN_CYCLONE}.0 - 0.5; // one that stays counts on from 64
  float gone = ease(0.5, 1.0, life); // at the end it is torn apart
  float spin = 1.1 * t;
  if (sheet < ${RING}.0 - 0.5) {
    bool inside = !gl_FrontFacing;
    // Strokes that run up along the funnel, the way it turns.
    float stroke = streak(vec2(2.2 * up + 2.0 * lap, lap + 0.8 * spin));
    float grain = smoke(vec2(2.0 * lap + 1.6 * spin, 2.0 * up - 0.5 * t));
    float tone = ease(0.2, 0.8, up + 0.2 * (grain - 0.5));
    vec3 c = mix(water, light, tone);
    c = mix(c, mix(water, deep(water), 0.4), over(0.34 - stroke) * (1.0 - 0.7 * tone));
    c = mix(c, mix(c, vec3(1.0), 0.35), over(stroke - 0.62));
    // Two white bands wind up around it. Their edges are torn.
    float wind = fract(2.6 * up + 2.0 * lap - 0.8 * t);
    float torn = 0.7 * (smoke(vec2(6.0 * lap + 2.0 * spin, 3.0 * up)) - 0.5) + 0.4 * (stroke - 0.5);
    float band = 0.16 - abs(wind - 0.5) + 0.3 * torn;
    c = mix(c, mix(light, vec3(1.0), 0.3 + 0.5 * up), over(band));
    if (inside) c = mix(mix(deep(water), water, 0.75), mix(water, light, 0.7), over(stroke - 0.45));
    // Its outline is all spikes that wind up with the bands, its rim is torn, and so is its foot.
    float side = sqrt(max(1.0 - vFacing * vFacing, 0.0));
    float thread = fract(14.0 * up + 2.0 * lap - 4.0 * t + 2.4 * smoke(vec2(2.0 * lap + spin, 2.0 * up)));
    float notch = 0.2 * min(thread / 0.65, (1.0 - thread) / 0.35) * ease(0.15, 0.55, smoke(vec2(3.0 * lap + 2.0 * spin, 3.0 * up - t)));
    float rim = 7.0 * (1.0 - up - 0.3 * smoke(vec2(2.0 * lap + 1.3 * spin, 0.3 * t)) * streak(vec2(0.3 * t, 3.0 * lap + 2.0 * spin)));
    float foot = 9.0 * (up - 0.05 * smoke(vec2(3.0 * lap + spin, 0.2 * t)));
    // Its inside has no outline: seen from above, all of its far wall turns away from the eye where it opens.
    float whole = min(min(rim, foot), inside ? 6.0 : (1.0 - notch - side) * 6.0);
    // Holes are torn into it, and at the end it is all holes. Around the car of whoever looks at the screen it is open where it
    // faces them: there only the white bands are left.
    float holes = smoke(vec2(3.0 * lap + spin, 2.0 * up - 0.6 * t)) - 0.14 - 0.95 * gone;
    if (own) holes = max(holes - 0.9 * ease(0.2, 0.7, abs(vFacing)), band - 0.05 - 0.95 * gone);
    whole = min(whole, 4.0 * holes);
    c = mix(ink(water), c, over(whole - 0.3));
    return vec4(c, over(whole));
  }
  if (sheet < ${RIPPLES}.0 - 0.5) {
    float shred = 0.8 * streak(vec2(0.16 * up - 0.07 * t, 2.0 * lap + 1.1 * spin)) + 0.2 * smoke(vec2(6.0 * lap + 3.0 * spin, 0.6 * up));
    float whole = shred - 0.44 - 0.5 * gone - 0.35 * ease(0.7, 1.0, abs(2.0 * up - 1.0));
    vec3 c = mix(mix(light, vec3(1.0), 0.5), mix(water, vec3(1.0), 0.28), over(up - 0.5 + 0.5 * (shred - 0.5)));
    c = mix(ink(water), c, over(whole - 0.03));
    return vec4(c, over(whole));
  }
  float ripple = streak(vec2(0.14 * up - 0.05 * t, lap + 0.5 * spin));
  float whole = ripple - 0.42 - 0.6 * gone - 0.3 * ease(0.8, 1.0, abs(2.0 * up - 1.0));
  vec3 c = mix(light, water, over(0.62 - ripple));
  return vec4(mix(ink(water), c, over(whole - 0.03)), over(whole));
}`,
};
