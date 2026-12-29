import netJson from '../../data/net.json';
import { toTicks } from '../game/math';
import { flatten } from '../game/tuning';

const KNOBS = netJson.rules.knobs;

/** data/net.json as plain numbers. Durations are whole ticks, except the two that are not about ticks. */
export type NetRules = { [K in keyof typeof KNOBS]: number };

export function buildNet(knobs: typeof KNOBS = KNOBS): NetRules {
  const net = flatten(knobs);
  for (const key of ['inputHold', 'newsHold', 'aheadLimit'] as const) net[key] = toTicks(net[key]);
  return net;
}
