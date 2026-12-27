// How things come and go. All take a share of a time from 0 to 1 and give a share of a size.

/** Overshoots a little before it settles on 1, the way something soft pops into place. */
export const pop = (t: number): number => (t >= 1 ? 1 : t <= 0 ? 0 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2);

/** Fast at first, then settling on 1. */
export const out = (t: number): number => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

/** 1, and down to 0 over the last `share` of the time. */
export const leave = (t: number, share: number): number => (t < 1 - share ? 1 : Math.max(0, 1 - ((t - (1 - share)) / share) ** 2));
