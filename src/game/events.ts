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
  /** A shot left a barrel: 0, 1, 2 and so on within one salvo. `shot` is the id of the projectile. */
  | { type: 'shot'; car: number; barrel: number; shot: number }
  /** A shot ended on something solid. `dx, dy, dz` is the way it was flying. */
  | { type: 'spark'; x: number; y: number; z: number; dx: number; dy: number; dz: number }
  /** A car lost health. */
  | { type: 'hurt'; car: number; by: number; how: Harm; amount: number; x: number; y: number; z: number }
  /** A car would have lost health, but nothing can hurt it right now. */
  | { type: 'blocked'; car: number; by: number; x: number; y: number; z: number }
  /** A skill that lasts a while began or ended. `slot` is a place in SLOTS. */
  | { type: 'skill'; car: number; slot: number; on: boolean }
  /** A mine was dropped. */
  | { type: 'mineSet'; owner: number; x: number; y: number; z: number }
  /** A mine went off and caught this many cars. 0 when it only broke. */
  | { type: 'mineBurst'; owner: number; caught: number; x: number; y: number; z: number }
  /** A car ran out of health. `by` is -1 when nobody gets the credit. */
  | { type: 'knockout'; car: number; by: number; x: number; y: number; z: number }
  | { type: 'respawn'; car: number };
