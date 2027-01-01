import type { Arena } from '../game/arena';
import { domeOf, fromMiddle } from '../game/dome';
import { DT } from '../game/math';
import { phaseOf, ranking, type Phase } from '../game/rounds';
import type { Tuning } from '../game/tuning';
import type { World } from '../game/world';
import type { Cue, Hum } from './battleSounds';
import type { SoundId } from './sounds';

// What the rounds of a match sound like: the countdown, the dome, and who has won. All of it is for the player and comes from nowhere,
// at the same moments as the words of roundBoard.ts. Somebody who comes into a match hears what happens from then on.

/** Whoever can end the match in this round hears the bell of the duel this much lower. */
const MATCH_POINT = 0.75;
/** The end of a match somebody else has won is the end of a round, only slower. */
const LOST = 0.8;
/** So many times a second it gets louder outside the dome. */
const PULSE = 2.5;

export class MatchSounds {
  private phase: Phase | null = null;
  private count = 0;
  private closing = false;
  private two = false;
  private begun = false;

  /** What is to be heard of one tick. `me` is the car of the player, `eye` the one in the picture. */
  tick(world: World, arena: Arena, tuning: Tuning, me: number, eye: number): Cue[] {
    const { match, cars, tick } = world;
    const cues: Cue[] = [];
    const { x, y, z } = cars[eye];
    const say = (sound: SoundId, rate = 1) => void (this.begun && cues.push({ sound, x, y, z, volume: 1, rate, own: true }));
    const phase = phaseOf(world, tuning);
    const was = this.phase;
    const count = match && phase === 'ready' ? Math.ceil((match.start - tick) * DT - 1e-6) : 0;
    const dome = domeOf(world, arena, tuning);
    const closing = !!dome && dome.wait === 0 && dome.radius > 0;
    const living = cars.filter((c) => c.alive).length;
    const two = phase === 'fight' && living === 2;

    if (count > 0 && count !== this.count) say('count');
    if (phase === 'ready' && was !== 'ready' && tuning.match.wins > 1 && match!.scores.some((s) => s.wins === tuning.match.wins - 1)) say('duel', MATCH_POINT);
    if (phase === 'fight' && was === 'ready') say('go');
    if (closing && !this.closing) say('domeAlarm');
    if (two && !this.two && was === 'fight' && match!.scores.filter((s) => s.place >= 0).length > 2) say('duel');
    if (was === 'fight' && phase === 'rest') say(match!.scores[me].place === 1 ? 'roundWin' : 'roundOver');
    if (was === 'fight' && phase === 'finale') {
      if (ranking(match!, cars, tuning)[0] === me) say('victory');
      else say('roundOver', LOST);
    }
    Object.assign(this, { phase, count, closing, two, begun: true });
    return cues;
  }

  /** Out there the air burns. It comes and goes like a siren: that is a warning. */
  hums(world: World, arena: Arena, tuning: Tuning, eye: number): Hum[] {
    const dome = domeOf(world, arena, tuning);
    const { x, y, z, alive } = world.cars[eye];
    if (!alive || !dome || dome.burn === 0 || fromMiddle(arena, x, z) <= dome.radius) return [];
    return [{ key: 'dome', sound: 'domeBurn', x, y, z, volume: 0.8 + 0.35 * Math.sin(2 * Math.PI * PULSE * world.tick * DT), rate: 1, own: true }];
  }
}
