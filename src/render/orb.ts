import { even, type Liquid } from './liquid';

// A ball of water that spins around a car, after the picture the user gave for the shield of Bồn Cầu with an item: bands of water wind
// around it, white streaks fly around it, and a disc of torn rings turns on the ground under it.

/** The ball meets the ground this many radians below its middle, so it is this high at its middle and this much of its height in radius. */
const FOOT = 0.72;
const RADIUS = 1 / (1 + Math.sin(FOOT));
const MIDDLE = RADIUS * Math.sin(FOOT);
/** After the ball come two rings on which streaks fly around it, and then what lies on the ground. */
const STREAKS = 1;
const DISC = 3;
/** From its middle to the rim of that, in radii of the ball. */
export const ORB_DISC = 1.6;
/** A copy with a number from here on is around the car of whoever looks at the screen: open where it faces them, so that they see the road. */
export const OWN_ORB = 32;

const n = (v: number) => v.toFixed(4);

export const ORB: Liquid = {
  sheets: [
    { rows: even(11), around: 36 },
    { rows: even(1), around: 48 },
    { rows: even(1), around: 48 },
    { rows: even(3), around: 48 },
  ],
  flat: DISC,
  place: `
vec3 spot(float sheet, float lap, float up) {
  float a = TURN * lap;
  if (sheet < ${STREAKS}.0 - 0.5) {
    // A ball, cut off where it stands on the ground. It breathes.
    float th = mix(-${n(FOOT)}, 1.5708, up);
    float r = cos(th) * (1.0 + 0.02 * sin(5.0 * uTime + which));
    return vec3(sin(a) * r, ${n(MIDDLE)} + ${n(RADIUS)} * sin(th), cos(a) * r);
  }
  if (sheet < ${DISC}.0 - 0.5) {
    // A ring around the ball that leans, each of the two another way, and wobbles.
    float k = sheet - ${STREAKS}.0;
    float r = 1.14 + 0.12 * k;
    float y = mix(0.52, 0.33, k) + mix(0.15, -0.11, k) * sin(a + 2.0 * k + 0.7 * uTime) + 0.075 * (up - 0.5);
    return vec3(sin(a) * r, y, cos(a) * r);
  }
  float r = mix(0.6, ${n(ORB_DISC)}, up);
  return vec3(sin(a) * r, 0.012, cos(a) * r);
}`,
  paint: `
vec4 paint(float sheet, float lap, float up, float life, float which, float t, vec3 water) {
  vec3 light = pale(water);
  bool own = mod(which, 64.0) > ${OWN_ORB}.0 - 0.5; // one that stays counts on from 64
  float gone = ease(0.5, 1.0, life); // at the end it is torn apart
  float spin = 0.45 * t;
  if (sheet < ${STREAKS}.0 - 0.5) {
    // Strokes that lie the way it turns, and climb a little.
    float stroke = streak(vec2(1.1 * up + lap + 0.9 * spin, 2.0 * lap + 1.5 * spin + 0.3 * up));
    float grain = smoke(vec2(2.0 * lap + 2.0 * spin, 1.6 * up - 0.2 * t));
    vec3 c = mix(water, light, ease(0.2, 0.95, up + 0.3 * (grain - 0.5)));
    c = mix(c, deep(water), over(0.4 - stroke) * (1.0 - 0.6 * up));
    c = mix(c, mix(light, vec3(1.0), 0.55), over(stroke - 0.63));
    // Two white bands wind around it. Their edges are torn.
    float wind = fract(2.0 * lap + 2.0 * spin + 1.3 * up);
    float torn = 0.5 * (smoke(vec2(5.0 * lap + 5.0 * spin, 3.0 * up)) - 0.5) + 0.4 * (stroke - 0.5);
    float band = 0.1 - abs(wind - 0.5) + 0.3 * torn;
    c = mix(c, vec3(1.0), over(band));
    if (!gl_FrontFacing) c = mix(mix(deep(water), water, own ? 0.8 : 0.4), light, 0.5 * over(stroke - 0.5));
    // Its outline is all tongues that lean the way it turns.
    float side = sqrt(max(1.0 - vFacing * vFacing, 0.0));
    float tongue = fract(9.0 * up + 3.0 * lap + 3.0 * spin + 1.5 * smoke(vec2(2.0 * lap + 2.0 * spin, 2.0 * up)));
    float notch = 0.2 * min(tongue / 0.65, (1.0 - tongue) / 0.35) * ease(0.2, 0.6, smoke(vec2(3.0 * lap + 4.0 * spin, 3.0 * up)));
    float whole = (1.0 - notch - side) * 6.0;
    // Holes are torn into it, and at the end it is all holes. Around the car of whoever looks at the screen it is open where it
    // faces them: there only the white bands are left.
    float holes = smoke(vec2(3.0 * lap + 3.0 * spin, 2.0 * up + 0.3 * t)) - 0.12 - 0.95 * gone;
    if (own) holes = max(holes - 0.9 * ease(0.2, 0.7, abs(vFacing)), band - 0.05 - 0.95 * gone);
    whole = min(whole, 4.0 * holes);
    // What is left of it there is too thin for a dark line.
    c = mix(own ? light : ink(water), c, over(whole - 0.3));
    return vec4(c, over(whole));
  }
  if (sheet < ${DISC}.0 - 0.5) {
    // Three streaks on each ring, pointed at both ends. Those of one ring fly against those of the other.
    float k = sheet - ${STREAKS}.0;
    float along = fract(3.0 * lap + mix(-1.1, 1.3, k) * t + 0.37 * k);
    float body = min(along / 0.05, (0.55 - along) / 0.5);
    float whole = body * (1.0 - 0.95 * gone) - abs(2.0 * up - 1.0) - 0.08;
    return vec4(mix(light, vec3(1.0), over(whole - 0.2)), over(whole));
  }
  // On the ground: water that turns under the ball, and torn rings of foam around it.
  float foam = streak(vec2(0.22 * up - 0.03 * t, 2.0 * lap + 1.2 * spin));
  float pool = 0.4 - up + 0.3 * (smoke(vec2(4.0 * lap + 2.4 * spin, 2.0 * up)) - 0.5);
  float rings = foam - 0.5 - 0.4 * ease(0.7, 1.0, up) - 0.25 * ease(0.25, 0.0, up);
  float whole = max(pool, rings) - 0.95 * gone;
  vec3 c = pool > rings ? mix(water, light, over(foam - 0.55)) : mix(light, vec3(1.0), over(foam - 0.6));
  c = mix(ink(water), c, over(whole - 0.035));
  return vec4(c, over(whole));
}`,
};
