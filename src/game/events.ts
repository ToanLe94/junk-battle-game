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
  | { type: 'unstick'; car: number };
