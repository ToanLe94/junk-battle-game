/** The files of a folder by their name without the ending. */
export const byName = <T>(found: Record<string, T>): Map<string, T> =>
  new Map(Object.entries(found).map(([path, value]) => [/([^/]+)\.\w+$/.exec(path)![1], value]));

/** The bytes of files that were asked for with `?inline`: Vite hands a binary file over as text. */
export const unpack = (packed: Map<string, string>): Map<string, Uint8Array> =>
  new Map([...packed].map(([name, text]) => [name, Uint8Array.from(atob(text.slice(text.indexOf(',') + 1)), (c) => c.charCodeAt(0))]));
