import { byName, unpack } from './unpack';

// The car models as the tests need them: their bytes.

/** What the game loads: assets/models, by car id. */
export const files = unpack(byName(import.meta.glob<string>('../../assets/models/*.glb', { query: '?inline', import: 'default', eager: true })));
/** What Tripo made: assets/models/source. */
export const sources = unpack(byName(import.meta.glob<string>('../../assets/models/source/*.glb', { query: '?inline', import: 'default', eager: true })));
/** A part that a car has from another one, made by tools/guest.mjs: assets/models/source/guests, by the id of the car it sits in. */
export const guests = unpack(byName(import.meta.glob<string>('../../assets/models/source/guests/*.glb', { query: '?inline', import: 'default', eager: true })));
/** How each source is cut into parts: tools/rigs. */
export const rigs = byName(import.meta.glob<unknown>('../../tools/rigs/*.json', { import: 'default', eager: true }));
