import type { Harm } from './damage';
import type { SlotName } from './tuning';

/** Things that happened during one tick. Only the view uses them; they are not part of the state. */
export type SimEvent =
  /** Two cars met. `speed` is how fast they were closing, in m/s. */
  | { type: 'bump'; a: number; b: number; speed: number; x: number; y: number; z: number }
  /** A car ran into something solid. `speed` is the part of its speed going into the wall. */
  | { type: 'wall'; car: number; speed: number; nx: number; nz: number }
  /** A crystal broke: a place in `Arena.crystals`. `by` is the car that has done it, or -1. The spot is its foot. */
  | { type: 'shattered'; crystal: number; by: number; x: number; y: number; z: number }
  /** A car touched down. `speed` is how fast it was falling. */
  | { type: 'land'; car: number; speed: number }
  /** A drift was held long enough and released. */
  | { type: 'boost'; car: number }
  /** `R` moved a car to a free spot. */
  | { type: 'unstick'; car: number }
  /**
   * A shot left a barrel. They are counted from the left, and take turns when there are more shots than barrels.
   * `shot` is the id of the projectile, `together` how many left on this very tick.
   */
  | { type: 'shot'; car: number; barrel: number; shot: number; together: number }
  /** A shot ended on something solid. `dx, dy, dz` is the way it was flying, `model` the car model that fired it, `shot` its id. `thing` is there only for a disc, see `Projectile`. */
  | { type: 'spark'; shot: number; model: number; thing?: number; x: number; y: number; z: number; dx: number; dy: number; dz: number }
  /** A shot ran into a car. Whether that hurt follows right behind, as `hurt` or `blocked`. */
  | { type: 'hit'; shot: number; car: number; by: number; model: number; thing?: number; x: number; y: number; z: number; dx: number; dy: number; dz: number }
  /** A shot came to the end of its range without meeting anything. */
  | { type: 'spent'; shot: number; model: number; thing?: number; x: number; y: number; z: number; dx: number; dy: number; dz: number }
  /** A car lost health. */
  | { type: 'hurt'; car: number; by: number; how: Harm; amount: number; x: number; y: number; z: number }
  /**
   * A car would have lost health, but nothing can hurt it right now, or its shield was in the way. This comes right behind
   * the event that names what was stopped.
   */
  | { type: 'blocked'; car: number; by: number; x: number; y: number; z: number }
  /** The shield of `car` met a shot or a flying mine of `by`, whose id is `shot`. A mirror sends it back. */
  | { type: 'mirrored'; car: number; by: number; shot: number; x: number; y: number; z: number }
  /** It turns it away, and it flies on somewhere else. */
  | { type: 'glanced'; car: number; by: number; shot: number; x: number; y: number; z: number }
  /** It ends there. `model` is the car model that fired it, and `dx, dy, dz` the way it was flying. */
  | { type: 'stopped'; car: number; by: number; shot: number; model: number; thing?: number; x: number; y: number; z: number; dx: number; dy: number; dz: number }
  /** A giant thing broke. `thing` is the car model it came from, `car` the one it hit, or -1. */
  | { type: 'smash'; shot: number; thing: number; by: number; car: number; x: number; y: number; z: number }
  /** Something from the sky reached the ground, or somebody picked it up. `kind` is what it is, see `Item`. */
  | { type: 'landed'; kind: number; x: number; y: number; z: number }
  | { type: 'taken'; car: number; kind: number; x: number; y: number; z: number }
  /** A disc bounced off something solid, and can do that `left` times more. */
  | { type: 'bounced'; shot: number; left: number; x: number; y: number; z: number }
  /** A line of light from the gun of `car` to this spot. `shot` is its id, `hit` the car it ended on, or -1. Whether that hurt follows right behind. */
  | { type: 'beam'; car: number; shot: number; hit: number; x: number; y: number; z: number }
  /** A car has called something down on this spot. `item` is the id of what comes. */
  | { type: 'called'; car: number; item: number; x: number; y: number; z: number }
  /** A car out of health got up again. `by` has the credit for it, or -1. */
  | { type: 'revived'; car: number; by: number; x: number; y: number; z: number }
  /** `by` swapped cars with `car`. */
  | { type: 'swapped'; car: number; by: number; x: number; y: number; z: number }
  /**
   * A bomb from the sky went off, a rocket, or what somebody has called down: `kind` says which. `item` is its id, `car` the one that
   * drove into it or that it flew into, or -1.
   */
  | { type: 'boom'; item: number; kind: number; car: number; x: number; y: number; z: number }
  /** A trap from the sky closed around the car that drove into it. `held` is false when that car was safe from it. */
  | { type: 'snared'; item: number; kind: number; car: number; held: boolean; x: number; y: number; z: number }
  /**
   * What `by` had picked up came down on this car: lightning, or what holds its wheels. `safe`: that could do nothing to it. What the
   * lightning does to it follows right behind, as `hurt`, `absorbed` or `blocked`.
   */
  | { type: 'struck'; kind: number; car: number; by: number; safe: boolean; x: number; y: number; z: number }
  /** A skill that lasts a while began or ended. `slot` is a place in SLOTS. */
  | { type: 'skill'; car: number; slot: number; on: boolean }
  /** A mine was thrown, and it came down on the ground. `mine` is its id. */
  | { type: 'mineThrown'; car: number; mine: number }
  | { type: 'mineSet'; owner: number; mine: number; x: number; y: number; z: number }
  /** A mine went off and caught this many cars. 0 when it only broke. `size` is times the ordinary one. */
  | { type: 'mineBurst'; mine: number; owner: number; caught: number; size: number; x: number; y: number; z: number }
  /** A car fired the small shot that carries its trap. `shot` is the id of that shot. */
  | { type: 'sown'; car: number; shot: number }
  /**
   * A trap opened where its shot came down: `pool` is its id, `shot` that of the shot. `car` is whose trap it is and `model` the car
   * model whose trap it is: after a mirror those are not the same.
   */
  | { type: 'laid'; car: number; pool: number; shot: number; model: number; strong: boolean; x: number; y: number; z: number }
  /** A trap took hold of the wheels of a car. */
  | { type: 'caught'; car: number; by: number; pool: number; x: number; y: number; z: number }
  /** The knives of a trap jumped out. */
  | { type: 'stab'; pool: number; owner: number; x: number; y: number; z: number }
  /**
   * What a car had made went off, all around that spot, `reach` metres far: a trap whose time is over, a shield, or the heat in
   * front of it. `slot` is the skill it came from, `model` its car model.
   */
  /** `pool`: what lay on the ground and has gone off, by its id, or 0 where it is the skill of the car itself that does. */
  | { type: 'blast'; car: number; model: number; slot: SlotName; reach: number; pool: number; x: number; y: number; z: number }
  /** A car was sent flying by another one that rushes. */
  | { type: 'slam'; car: number; by: number; x: number; y: number; z: number }
  /** What is around a car has thrown out another one that came too close, or has taken hold of its wheels. */
  | { type: 'tossed'; car: number; by: number; x: number; y: number; z: number }
  | { type: 'held'; car: number; by: number; x: number; y: number; z: number }
  /** What is around a car took damage for it. It can still take `left`: 0 is when it breaks. This takes the place of `hurt`, or comes right before it. */
  | { type: 'absorbed'; car: number; by: number; left: number; x: number; y: number; z: number }
  /** A car ran out of health. `by` is -1 when nobody gets the credit. */
  | { type: 'knockout'; car: number; by: number; x: number; y: number; z: number }
  | { type: 'respawn'; car: number };
