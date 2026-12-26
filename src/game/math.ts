/** Seconds per simulation tick. The simulation never runs at any other step. */
export const DT = 1 / 60;
export const DEG = Math.PI / 180;

export const clamp = (v: number, min: number, max: number): number => (v < min ? min : v > max ? max : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Move `from` towards `to` by at most `step`. */
export const approach = (from: number, to: number, step: number): number =>
  from < to ? Math.min(to, from + step) : Math.max(to, from - step);

/** Bring an angle into -PI..PI. */
export const wrapAngle = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** Durations are stored as whole ticks, so client and server never disagree by one tick. */
export const toTicks = (seconds: number): number => Math.round(seconds / DT);
