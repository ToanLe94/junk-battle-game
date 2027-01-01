import type { Tuning } from '../game/tuning';

// What the server and the page have to agree on before a match starts.

export const ROOM = 'battle';
/** The arenas that matches take place in. Somebody new starts in the first one. The test track is for one computer only. */
export const ARENAS: readonly string[] = ['moon', 'jupiter', 'mix', 'ice'];
export const isArena = (id: unknown): id is string => typeof id === 'string' && ARENAS.includes(id);
/** Places in a match, people and bots together. */
export const SEATS = 10;
/** Letters of a room code. None of them looks like a digit or like another one. */
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const CODE_LENGTH = 5;
const NAME_LENGTH = 14;

/** The kinds of messages. Short, because the first two are sent many times a second. */
export const [INPUT, SNAPSHOT, NAMES, CAR] = ['i', 's', 'n', 'c'];

/** Why the server says no. The page finds words for it. `ELSEWHERE` comes with the id of the arena that the room is in. */
export const [OUTDATED, ELSEWHERE, NONSENSE] = [426, 409, 4400];

/** What a person brings along. */
export interface Joining {
  /** Of the rules, messages and numbers this page was built with: 'virtual:version'. */
  version: string;
  name: string;
  /** The id of a car. */
  car: string;
  /** The arena that the page has loaded. */
  arena: string;
  /** Of the room they ask for, if they do. */
  code?: string;
}

/** What the person who opens a room may ask for. */
export interface Opening extends Joining {
  /** Only for people who know the code. */
  hidden?: boolean;
  /** Bots that play along until people take their places. */
  bots?: number;
}

/** A name as others get to see it. Nobody can pass for a bot. */
export function tidyName(name: unknown): string {
  const text = String(name ?? '').normalize('NFC').replace(/[\p{C}\p{Z}\s]+/gu, ' ').trim().replace(/^(bot\b[\s.:-]*)+/iu, '');
  return [...text].slice(0, NAME_LENGTH).join('').trim();
}

/** A room code as somebody types it. */
export const tidyCode = (code: string): string => [...code.toUpperCase()].filter((c) => CODE_LETTERS.includes(c)).slice(0, CODE_LENGTH).join('');

/** One car model for each of `count` places. The cars that have skills take turns: the others have little to do in a fight. */
export function lineUp(first: number, count: number, tuning: Tuning): number[] {
  const armed = tuning.cars.flatMap((c, i) => (c.kit ? [i] : []));
  return Array.from({ length: count }, (_, i) => armed[(first + i) % armed.length]);
}
