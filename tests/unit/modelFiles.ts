// The car models as the tests need them: their bytes. Vite hands a binary file over as text, which is unpacked here.

/** The files of a folder by their name without the ending. */
const byName = <T>(found: Record<string, T>): Map<string, T> => new Map(Object.entries(found).map(([path, value]) => [/([^/]+)\.\w+$/.exec(path)![1], value]));
const unpack = (packed: Map<string, string>): Map<string, Uint8Array> =>
  new Map([...packed].map(([name, text]) => [name, Uint8Array.from(atob(text.slice(text.indexOf(',') + 1)), (c) => c.charCodeAt(0))]));

/** What the game loads: assets/models, by car id. */
export const files = unpack(byName(import.meta.glob<string>('../../assets/models/*.glb', { query: '?inline', import: 'default', eager: true })));
/** What Tripo made: assets/models/source. */
export const sources = unpack(byName(import.meta.glob<string>('../../assets/models/source/*.glb', { query: '?inline', import: 'default', eager: true })));
/** How each source is cut into parts: tools/rigs. */
export const rigs = byName(import.meta.glob<unknown>('../../tools/rigs/*.json', { import: 'default', eager: true }));
