import { even, type Liquid } from './liquid';

// What a liquid does where something hits it, or where it hits the ground: a sheet of it jumps up all around, opens outwards like a flower,
// tears and falls, and a wave with a torn edge runs over the ground. It takes the colour of whatever it is: water, juice, butter, rice.

const WAVE = 2;
/** How many tongues each of the two sheets has. */
const TONGUES = [9, 7];

export const SPLASH: Liquid = {
  sheets: [
    { rows: even(5), around: 40 },
    { rows: even(4), around: 26 },
    { rows: even(1), around: 48 },
  ],
  flat: WAVE,
  place: `
vec3 spot(float sheet, float lap, float up) {
  float a = TURN * lap;
  if (sheet > ${WAVE}.0 - 0.5) {
    float front = 0.6 + 0.85 * swell(life * 1.3);
    float r = front * up;
    return vec3(sin(a) * r, 0.01, cos(a) * r);
  }
  // Uneven all around: it jumps higher here than there.
  float n = 0.5 + 0.28 * sin(3.0 * a + 2.1 * which + 2.0 * sheet) + 0.22 * sin(5.0 * a - 1.3 * which + 1.0);
  float at = clamp((life - 0.1 * sheet) / (1.0 - 0.1 * sheet), 0.0, 1.0);
  float high = at < 0.3 ? swell(at / 0.3) : 1.0 - pow((at - 0.3) / 0.7, 2.0);
  high *= mix(0.75, 1.1, n) * mix(1.0, 0.85, sheet);
  if (which > 63.5) high *= 0.9 + 0.14 * sin(4.0 * a + 9.0 * uTime + sheet); // one that stays bubbles up and down
  float foot = mix(0.55, 0.25, sheet) + mix(0.42, 0.35, sheet) * swell(1.4 * at);
  float lean = (0.2 + 0.5 * at) * mix(0.8, 1.15, 1.0 - n);
  float curl = 0.08 + 0.5 * at * at;
  float r = foot + lean * pow(up, 1.6);
  float y = high * (up - curl * up * up * up) / (1.0 - 0.6 * curl);
  return vec3(sin(a) * r, y, cos(a) * r);
}`,
  paint: `
float roll(float n) { return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }
/** How high the tongues of a sheet reach there, from 0 to 1. Each has a height and a lean of its own. */
float tongues(float lap, float many, float seed) {
  float at = many * lap;
  float n = floor(at);
  float off = fract(at) - 0.5 - 0.22 * (roll(n + 31.0 * seed) - 0.5);
  float slim = 1.0 - ease(0.0, 0.62, abs(off));
  return mix(0.3, mix(0.62, 1.0, roll(n + 17.0 * seed)), slim);
}
vec4 paint(float sheet, float lap, float up, float life, float which, float t, vec3 water) {
  vec3 light = pale(water);
  vec3 foam = mix(light, vec3(1.0), 0.75);
  float seed = 0.37 * which;
  bool stays = which > 63.5;
  float flow = stays ? 0.8 * t : life; // what moves over the sheets
  if (sheet > ${WAVE}.0 - 0.5) {
    // The wave: a crisp front, and behind it foam that gets torn more and more. Inside it the ground is wet for a moment.
    float n = 0.6 * smoke(vec2(4.0 * lap + seed, 0.8 * up - 0.7 * flow)) + 0.4 * smoke(vec2(9.0 * lap - seed, 1.6 * up - 1.1 * flow));
    float back = stays ? 0.9 : mix(0.35, 0.86, ease(0.0, 0.75, life));
    float whole = (up - back) * 1.6 + 1.5 * (n - 0.5) - 0.6 * ease(0.45, 1.0, life);
    whole = min(whole, 6.0 * (1.0 - up));
    vec3 c = mix(water, light, over(up - 0.8 + 0.7 * (n - 0.5)));
    c = mix(c, foam, over(up - 0.91 + 0.35 * (n - 0.5)));
    return vec4(mix(ink(water), c, over(whole - 0.06)), over(whole));
  }
  // Strokes that run up with the liquid.
  float stroke = streak(vec2(2.0 * lap + seed, 0.45 * up - 0.5 * flow));
  float n = 0.6 * smoke(vec2(3.0 * lap + seed + 0.3 * sheet, 0.5 * up - 0.45 * flow)) + 0.4 * smoke(vec2(8.0 * lap - seed, 1.1 * up - 0.9 * flow));
  // Whole at its foot, tongues at its lip, and at last torn everywhere.
  float lip = tongues(lap, sheet < 0.5 ? ${TONGUES[0]}.0 : ${TONGUES[1]}.0, which + 3.0 * sheet);
  float whole = lip - up + 0.7 * (n - 0.5) - 0.95 * clamp((life - 0.4) / 0.58, 0.0, 1.0);
  vec3 c = water;
  if (gl_FrontFacing) {
    c = mix(c, light, over(up / max(lip, 0.2) - 0.45 + 0.5 * (stroke - 0.5)));
    c = mix(c, mix(water, deep(water), 0.5), over(0.3 - stroke - 0.2 * up));
  } else c = mix(mix(deep(water), water, 0.25), mix(deep(water), water, 0.75), over(stroke - 0.52));
  c = mix(foam, c, over(whole - 0.1));
  c = mix(ink(water), c, over(whole - 0.035));
  return vec4(c, over(whole));
}`,
};
