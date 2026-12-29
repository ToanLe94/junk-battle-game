import { wrapAngle } from '../game/math';

/** Steps in half a turn. */
const HALF_TURN = 32767;

type Kind = 'Uint8' | 'Int8' | 'Uint16' | 'Int16' | 'Uint32' | 'Float32';
/** Bytes, and the smallest and the largest number that fits. */
const KINDS: Record<Kind, [size: number, min: number, max: number]> = {
  Uint8: [1, 0, 0xff], Int8: [1, -0x7f, 0x7f],
  Uint16: [2, 0, 0xffff], Int16: [2, -0x7fff, 0x7fff],
  Uint32: [4, 0, 0xffffffff], Float32: [4, -Infinity, Infinity],
};

/**
 * Bytes on their way in or out. A message is described once, as a function that takes its numbers through a pipe. With
 * nothing in it the pipe is for writing: it stores every number it is given. Made from bytes it is for reading: it
 * ignores what it is given and hands out what comes next. Both ways it returns the number as the other side gets it,
 * so whoever sends something knows exactly what arrives.
 */
export class Pipe {
  readonly writing: boolean;
  private view: DataView<ArrayBufferLike>;
  private at = 0;

  constructor(bytes?: Uint8Array) {
    this.writing = !bytes;
    this.view = bytes ? new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength) : new DataView(new ArrayBuffer(1024));
  }

  /** What was written so far. */
  bytes(): Uint8Array {
    return new Uint8Array(this.view.buffer.slice(0, this.at));
  }

  /** Has everything been read? */
  get done(): boolean {
    return this.at === this.view.byteLength;
  }

  private take(kind: Kind, v: number): number {
    const { at } = this;
    const [size, min, max] = KINDS[kind];
    this.at += size;
    if (this.writing) {
      if (this.at > this.view.byteLength) this.grow();
      this.view[`set${kind}`](at, Math.min(max, Math.max(min, kind === 'Float32' ? v : Math.round(v))), true);
    }
    return this.view[`get${kind}`](at, true); // reading on past the end throws a RangeError
  }

  private grow(): void {
    const more = new Uint8Array(2 * this.view.byteLength);
    more.set(new Uint8Array(this.view.buffer));
    this.view = new DataView(more.buffer);
  }

  u8(v: number): number { return this.take('Uint8', v); }
  i8(v: number): number { return this.take('Int8', v); }
  u16(v: number): number { return this.take('Uint16', v); }
  u32(v: number): number { return this.take('Uint32', v); }
  f32(v: number): number { return this.take('Float32', v); }

  /** A whole number from 0 up. Small ones take one byte, larger ones up to five. */
  uint(v: number): number {
    let rest = v;
    let result = 0;
    for (let place = 1; ; place *= 128) {
      const part = this.u8((rest % 128) + (rest >= 128 ? 128 : 0));
      result += (part % 128) * place;
      if (part < 128 || place > 2 ** 28) return result;
      rest = Math.floor(rest / 128);
    }
  }

  /** A whole number that may be below 0. */
  int(v: number): number {
    const n = this.uint(v < 0 ? -2 * v - 1 : 2 * v);
    return n % 2 ? -(n + 1) / 2 : n / 2;
  }

  /** `per` steps to 1, in two bytes: with 256 it reaches up to 127 and is right to 2 thousandths. */
  fix(v: number, per: number): number { return this.take('Int16', v * per) / per; }

  /** From -1 to 1, in one byte. */
  unit(v: number): number { return this.i8(v * 127) / 127; }

  angle(v: number): number { return (this.take('Int16', (wrapAngle(v) / Math.PI) * HALF_TURN) / HALF_TURN) * Math.PI; }

  /** Up to eight yeses and noes. */
  flags(...on: boolean[]): boolean[] {
    const byte = this.u8(on.reduce((sum, b, i) => sum + (b ? 1 << i : 0), 0));
    return on.map((_, i) => (byte & (1 << i)) !== 0);
  }

  list<T>(items: readonly T[], one: (item: T) => T): T[] {
    const count = this.uint(this.writing ? items.length : 0);
    const result: T[] = [];
    for (let i = 0; i < count; i++) result.push(one(this.writing ? items[i] : ({} as T)));
    return result;
  }
}

/** Read a whole message. `format` gets an empty one: a pipe that reads does not look at it. */
export function read<T>(bytes: Uint8Array, format: (p: Pipe, message: T) => T): T {
  const p = new Pipe(bytes);
  const message = format(p, {} as T);
  if (!p.done) throw new RangeError('There is more in this message than there should be');
  return message;
}
