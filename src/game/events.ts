import type { Harm } from './damage';

/** Things that happened during one tick. Only the view uses them; they are not part of the state. */
export type SimEvent =
  /** Two cars met. `speed` is how fast they were closing, in m/s. */
  | { type: 'bump'; a: number; b: number; speed: number; x: number; y: number; z: number }
  /** A car ran into something solid. `speed` is the part of its speed going into the wall. */
  | { type: 'wall'; car: number; speed: number; nx: number; nz: number }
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
  /** A shot ended on something solid. `dx, dy, dz` is the way it was flying, `model` the car model that fired it. */
  | { type: 'spark'; model: number; x: number; y: number; z: number; dx: number; dy: number; dz: number }
  /** A shot ran into a car. Whether that hurt follows right behind, as `hurt` or `blocked`. */
  | { type: 'hit'; car: number; by: number; model: number; x: number; y: number; z: number; dx: number; dy: number; dz: number }
  /** A shot came to the end of its range without meeting anything. */
  | { type: 'spent'; model: number; x: number; y: number; z: number; dx: number; dy: number; dz: number }
  /** A car lost health. */
  | { type: 'hurt'; car: number; by: number; how: Harm; amount: number; x: number; y: number; z: number }
  /** A car would have lost health, but nothing can hurt it right now. */
  | { type: 'blocked'; car: number; by: number; x: number; y: number; z: number }
  /** A shot or a flying mine met a mirror and goes back to `by`, who sent it. `shot` is its id. */
  | { type: 'mirrored'; car: number; by: number; shot: number; x: number; y: number; z: number }
  /** A giant thing broke. `thing` is the car model it came from, `car` the one it hit, or -1. */
  | { type: 'smash'; thing: number; by: number; car: number; x: number; y: number; z: number }
  | { type: 'healed'; car: number; amount: number }
  /** An item reached the ground, or somebody picked it up. `kind` is a place in KINDS. */
  | { type: 'landed'; kind: number; x: number; y: number; z: number }
  | { type: 'taken'; car: number; kind: number; x: number; y: number; z: number }
  /** A skill that lasts a while began or ended. `slot` is a place in SLOTS. */
  | { type: 'skill'; car: number; slot: number; on: boolean }
  /** A mine was thrown, and it came down on the ground. `mine` is its id. */
  | { type: 'mineThrown'; car: number; mine: number }
  | { type: 'mineSet'; owner: number; mine: number; x: number; y: number; z: number }
  /** A mine went off and caught this many cars. 0 when it only broke. `size` is times the ordinary one. */
  | { type: 'mineBurst'; owner: number; caught: number; size: number; x: number; y: number; z: number }
  /** A car ran out of health. `by` is -1 when nobody gets the credit. */
  | { type: 'knockout'; car: number; by: number; x: number; y: number; z: number }
  | { type: 'respawn'; car: number };
