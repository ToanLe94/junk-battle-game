import { blender } from './blender';
import { choppingBoard } from './choppingBoard';
import type { KitLook } from './kit';
import { lavabo } from './lavabo';
import { microwave } from './microwave';
import { pan } from './pan';
import { refrigerator } from './refrigerator';
import { riceCooker } from './riceCooker';
import { toaster } from './toaster';
import { toilet } from './toilet';
import { washingMachine } from './washingMachine';

export type { KitLook } from './kit';

/** What the skills of each car look like, by car id. Every car has a look of its own (tests/unit/shotLooks.test.ts). */
export const KITS: Record<string, KitLook> = {
  toilet, pan, lavabo, refrigerator, washingMachine, microwave, toaster, blender, riceCooker, choppingBoard,
};
export const kitOf = (id: string): KitLook => KITS[id];
/** Bồn Cầu is the only one that throws its trap. When a shield sends it back it belongs to somebody else, but it stays what it is. */
export const MINE = toilet.mine!;
