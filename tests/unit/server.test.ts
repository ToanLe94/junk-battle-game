import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { start as Start } from '../../server/start';
import { neutralInput } from '../../src/game/car';
import { MOVE } from '../../src/game/tuning';
import { OnlineMatch, refusal, type Way } from '../../src/onlineMatch';
import { Host } from '../../src/net/host';
import { CODE_LENGTH, tidyCode, tidyName, type Joining } from '../../src/net/lobby';
import { jupiter, moon, tuning } from './helpers';

// The real server and the real client package, on this computer only.

const PORT = 25_671;
let server: Awaited<ReturnType<typeof Start>>;
const open: OnlineMatch[] = [];

beforeAll(async () => {
  const { start } = await import('../../server/start');
  server = await start(PORT, '127.0.0.1');
});
afterAll(async () => {
  for (const match of open) match.leave();
  await server.gracefullyShutdown(false);
});

async function join(way: Way, name = 'An', car = 'toilet', more: Partial<Joining> = {}, arena = moon): Promise<OnlineMatch> {
  const match = await OnlineMatch.join(`http://127.0.0.1:${PORT}`, way, { name, car, ...more }, arena, tuning);
  open.push(match);
  return match;
}

/** What its connection hangs on, to break it. */
const connectionOf = (m: OnlineMatch) =>
  (m as unknown as { room: { connection: { close(): void; events: { onmessage: () => void } } } }).room.connection;

/** Why it did not work out. */
const why = (joining: Promise<OnlineMatch>) => joining.then(() => 'it did', (e) => refusal(e).why);

/** Play for a while, all of them at the same time, like pages do. */
async function play(matches: OnlineMatch[], time: number, drive = (_m: OnlineMatch, _tick: number) => neutralInput()): Promise<void> {
  const owed = matches.map(() => 0);
  let last = performance.now();
  for (const end = last + time * 1000; last < end;) {
    await new Promise((resolve) => setTimeout(resolve, 8));
    const now = performance.now();
    matches.forEach((m, i) => {
      owed[i] += ((now - last) / 1000) * 60 * m.pace(Math.min(1, owed[i]));
      for (; owed[i] >= 1; owed[i]--) m.tick(drive(m, m.world.tick));
      m.settle((now - last) / 1000);
    });
    last = now;
  }
}

describe('names and codes', () => {
  it('[N9] a name is short, on one line, and never looks like a bot', () => {
    expect(tidyName('  Minh \n Anh ')).toBe('Minh Anh');
    expect(tidyName('BOT 3')).toBe('3');
    expect(tidyName('bot bot BOT: An')).toBe('An');
    expect(tidyName('Bottle')).toBe('Bottle');
    expect(tidyName('🚽'.repeat(40))).toBe('🚽'.repeat(14));
    expect(tidyName('a\u202Eb\u0000c')).toBe('a b c');
    expect([undefined, null, {}, 5].map((n) => typeof tidyName(n))).toEqual(['string', 'string', 'string', 'string']);
    expect(tidyCode(' ab-cd e9')).toBe('ABCDE');
  });
});

describe('rooms', () => {
  it('[N9] whoever just wants to play ends up with the others, and bots fill the match', async () => {
    const [a, b] = [await join({ to: 'any' }, 'An', 'toilet'), await join({ to: 'any' }, 'Bình', 'refrigerator')];
    expect(a.code).toBe(b.code);
    expect(a.code).toHaveLength(CODE_LENGTH);
    expect(a.me).not.toBe(b.me);
    await play([a, b], 0.6);
    for (const m of [a, b]) {
      expect(m.names[a.me]).toBe('An');
      expect(m.names[b.me]).toBe('Bình');
      expect(m.names.filter((n) => n.startsWith('BOT'))).toHaveLength(4);
      expect(m.names.filter((n) => n === '')).toHaveLength(4);
      expect(m.world.cars[a.me]).toMatchObject({ alive: true, model: tuning.cars.findIndex((c) => c.id === 'toilet') });
      expect(m.world.cars[b.me]).toMatchObject({ alive: true, model: tuning.cars.findIndex((c) => c.id === 'refrigerator') });
    }
    b.leave();
    await play([a], 0.4);
    expect(b.state).toBe('over');
    expect(a.names[b.me]).toMatch(/^BOT/);
    a.leave();
  });

  it('[N9] a room for friends is only for those who know the code', async () => {
    const host = await join({ to: 'new', bots: 0 }, 'Chi');
    const stranger = await join({ to: 'any' });
    const friend = await join({ to: 'code', code: host.code }, 'Dũng');
    expect(stranger.code).not.toBe(host.code);
    expect(friend.code).toBe(host.code);
    await play([host, friend], 0.3);
    expect(host.names.filter(Boolean)).toEqual(['Chi', 'Dũng']);
    expect(await why(join({ to: 'code', code: 'QQQQQ' }))).toBe('no room');
    for (const m of [host, stranger, friend]) m.leave();
  });

  it('[N9] whoever just wants to play meets the others in the same arena, and that is where the server lets them drive', async () => {
    const there = (name: string) => join({ to: 'any' }, name, 'toilet', {}, jupiter);
    const [a, b, c] = [await join({ to: 'any' }), await there('Bình'), await there('Chi')];
    expect(b.code).not.toBe(a.code);
    expect(c.code).toBe(b.code);
    for (const [m, arena] of [[a, moon], [b, jupiter]] as const) {
      const { x, z } = m.world.cars[m.me];
      expect(Math.min(...arena.spawns.map((s) => Math.hypot(s.x - x, s.z - z)))).toBeLessThan(0.1);
    }
    for (const m of [a, b, c]) m.leave();
  });

  it('[N9] a code leads into one arena, and a page that shows another one is told which', async () => {
    const host = await join({ to: 'new', bots: 0 }, 'An', 'toilet', {}, jupiter);
    const lost = join({ to: 'code', code: host.code }, 'Bình');
    expect(await lost.then(() => null, refusal)).toEqual({ why: 'elsewhere', arena: 'jupiter' });
    const found = await join({ to: 'code', code: host.code }, 'Bình', 'toilet', {}, jupiter);
    await play([host, found], 0.3);
    expect(host.names.filter(Boolean)).toEqual(['An', 'Bình']); // nobody sat down in between
    for (const m of [host, found]) m.leave();
  });

  it('[N9] a page of another version is sent away', async () => {
    expect(await why(join({ to: 'any' }, 'An', 'toilet', { version: 'old' }))).toBe('outdated');
  });

  it('[N9] ten people fill a room, and the next one is told so', async () => {
    const first = await join({ to: 'new', bots: 9 });
    const all = [first, ...(await Promise.all(Array.from({ length: 9 }, () => join({ to: 'code', code: first.code }))))];
    expect(new Set(all.map((m) => m.me)).size).toBe(10);
    expect(await why(join({ to: 'code', code: first.code }))).toBe('full');
    for (const m of all) m.leave();
  });

  it('[N6] a mistake in the rules ends the match it happens in, and no other', async () => {
    const [bad, good] = [await join({ to: 'new', bots: 0 }, 'An', 'pan'), await join({ to: 'new', bots: 0 })];
    const from = good.world.tick;
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { step } = Host.prototype;
    const mistake = vi.spyOn(Host.prototype, 'step').mockImplementation(function (this: Host) {
      if (tuning.cars[this.world.cars[0].model].id === 'pan') throw new Error('on purpose');
      step.call(this);
    });
    await play([bad, good], 0.5);
    expect([bad.state, good.state]).toEqual(['over', 'fine']);
    expect(good.world.tick - from).toBeGreaterThan(20);
    expect(log).toHaveBeenCalledOnce();
    expect(await why(join({ to: 'code', code: bad.code }))).toBe('no room');
    mistake.mockRestore();
    log.mockRestore();
    good.leave();
  });

  it('[N9] a server that is not there is reported as that', async () => {
    const nowhere = OnlineMatch.join('http://127.0.0.1:9', { to: 'any' }, { name: 'An', car: 'toilet' }, moon, tuning);
    expect(await why(nowhere)).toBe('no server');
  });
});

describe.concurrent('playing', () => {
  it('[N1] the match goes as fast as real time', async () => {
    const m = await join({ to: 'new', bots: 0 });
    const from = m.world.tick;
    await play([m], 2); // without the server the page would stop after one second
    expect(m.world.tick - from).toBeGreaterThan(110);
    expect(m.world.tick - from).toBeLessThan(130);
    m.leave();
  });

  it('[N2] what a player does happens on the server, and the others see it', async () => {
    const a = await join({ to: 'new', bots: 0 });
    const c = await join({ to: 'code', code: a.code });
    while (!a.world.match!.round || a.world.tick < a.world.match!.start + 5) await play([a, c], 0.2); // the cars wait for the start of the round
    const from = { ...a.world.cars[a.me] };
    await play([a, c], 1.2, (m) => ({ ...neutralInput(m.world.cars[m.me].yaw, 0), ...(m === a ? { throttle: 1, move: true } : {}) }));
    const mine = a.world.cars[a.me];
    const seen = c.world.cars[a.me];
    expect(Math.hypot(mine.x - from.x, mine.z - from.z)).toBeGreaterThan(4);
    expect(seen.slots[MOVE].active).toBeGreaterThan(0);
    expect(Math.hypot(mine.x - seen.x, mine.z - seen.z)).toBeLessThan(2.5); // their clocks are a tick or two apart
    expect(a.ping).toBeLessThan(60);
    a.leave();
    c.leave();
  });

  it('[N9] a broken connection is made again, in the same car', async () => {
    const m = await join({ to: 'new', bots: 2 });
    await play([m], 0.5);
    const { me, code } = m;
    const made = m.world.cars[me].teleports;
    const broken = connectionOf(m);
    broken.close();
    await play([m], 1);
    expect(connectionOf(m)).not.toBe(broken);
    expect([m.state, m.stuck, m.me, m.code]).toEqual(['fine', false, me, code]);
    expect(m.names[me]).toBe('An');
    expect(m.world.cars[me]).toMatchObject({ alive: true, teleports: made });
    m.leave();
  });

  it('[N9] while their car waits for them, everybody still sees whose it is', async () => {
    const a = await join({ to: 'new', bots: 0 });
    const b = await join({ to: 'code', code: a.code }, 'Bình');
    Object.assign((b as unknown as { client: object }).client, { reconnect: () => Promise.reject(new Error('no network')) });
    connectionOf(b).close();
    await play([a, b], 0.3);
    const c = await join({ to: 'code', code: a.code }, 'Chi');
    await play([a, c], 0.3);
    expect(b.state).toBe('waiting');
    for (const m of [a, c]) expect(m.names.filter(Boolean)).toEqual(['An', 'Bình', 'Chi']);
    for (const m of [a, b, c]) m.leave();
  });

  it('[N9] a connection that is dead, but does not say so, is replaced as well', async () => {
    const m = await join({ to: 'new', bots: 0 });
    await play([m], 0.3);
    const { me, code } = m;
    const dead = connectionOf(m);
    dead.events.onmessage = () => undefined; // it still says it is open, and so does the server
    await play([m], 2);
    expect(m.stuck).toBe(true); // everything stands still, and the player is told why
    await play([m], 2);
    expect(connectionOf(m)).not.toBe(dead);
    expect([m.state, m.stuck, m.me, m.code]).toEqual(['fine', false, me, code]);
    expect(m.names.filter(Boolean)).toEqual(['An']);
    m.leave();
  }, 10_000);

  it('[N9] whoever leaves on purpose is gone at once, and another car can be chosen on the way', async () => {
    const a = await join({ to: 'new', bots: 0 });
    const b = await join({ to: 'code', code: a.code }, 'Bình');
    b.choose(tuning.cars.findIndex((c) => c.id === 'pan'));
    await play([a, b], 0.3);
    expect(tuning.cars[a.world.cars[b.me].model].id).toBe('pan'); // at once, as long as the cars wait for the start
    b.leave();
    await play([a], 0.3);
    expect(a.names.filter(Boolean)).toEqual(['An']);
    expect(a.world.cars[b.me].alive).toBe(false);
    a.leave();
  });
});
