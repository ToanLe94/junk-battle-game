import { expect, test as base, type Page } from '@playwright/test';

/**
 * Like Playwright's own `test`, but any error on the page fails it. Browsers write every request that fails to the console:
 * a test in which some are meant to says so with `test.use({ failing: … })`. A page that a test opens for another player has
 * to be handed to `watch`, or nobody would notice what goes wrong there.
 */
export const test = base.extend<{ failing: RegExp | null; watch: (page: Page) => void; noErrors: void }>({
  failing: [null, { option: true }],
  watch: async ({ failing }, use) => {
    const errors: string[] = [];
    await use((page) => {
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => m.type() === 'error' && !failing?.test(m.text()) && errors.push(m.text()));
    });
    expect(errors).toEqual([]);
  },
  noErrors: [
    async ({ page, watch }, use) => {
      watch(page);
      await use();
    },
    { auto: true },
  ],
});
export { expect };

/** window.game is the canvas element until the game has put its hook there. */
export const ready = (page: Page) => page.waitForFunction(() => typeof window.game?.step === 'function');

declare global {
  interface Window {
    /** Turn the view until the crosshair lies on this point of the arena, or on the middle of this car. */
    aimTo(x: number, y: number, z: number): void;
    aimAt(car: number): void;
    /** Shader programs the page has asked the graphics card for: all of them, and those that came too late. */
    shaders: { all: number; late: number };
  }
}

/** These two run in the page. The camera swings around with the view, hence the few rounds. */
function aimTo(x: number, y: number, z: number): void {
  const game = window.game!;
  for (let round = 0; round < 8; round++) {
    const { camera, yaw, pitch } = game.view;
    const [dx, dy, dz] = [x - camera.x, y - camera.y, z - camera.z];
    const turn = Math.atan2(dx, dz) - yaw;
    game.look(Math.atan2(Math.sin(turn), Math.cos(turn)), Math.atan2(dy, Math.hypot(dx, dz)) - pitch);
  }
}
function aimAt(id: number): void {
  const { x, y, z } = window.game!.state.cars[id];
  window.aimTo(x, y + 1.3, z);
}

/** Where the tests drive unless they ask for another arena: it is quick to draw, and every place they use is on it. And there are no rounds unless they ask. */
const onTrack = (query: string) => `${query.includes('arena=') ? '' : 'arena=testTrack&'}${query.includes('rounds=') ? '' : 'rounds=0&'}${query}`;

/** Time stands still until the test calls `step`, and there is no menu. No bots and no falling items unless asked for. */
export async function openStepped(page: Page, query = 'bots=0', seed = 1): Promise<void> {
  await page.goto(`/?manual=1&seed=${seed}&${query.includes('items=') ? '' : 'items=0&'}${onTrack(query)}`);
  await ready(page);
  await page.evaluate(`window.aimTo = ${aimTo}; window.aimAt = ${aimAt}`);
}

/**
 * Call it before the game is opened: the file of this car's model is no model, so the car is drawn as a box. A request that
 * fails would do as well, but the browser writes that to the console, and there every error fails the test.
 */
export const withoutModel = (page: Page, car: string): Promise<unknown> =>
  page.route(`**/${car}-*.glb`, (route) => route.fulfill({ status: 200, body: 'not a model' }));

/** The game as a player gets it, starting in the menu. */
export async function openMenu(page: Page, query = 'bots=0'): Promise<void> {
  await page.goto(`/?seed=1&${onTrack(query)}`);
  await ready(page);
}

/** Go to one of the pages of the lobby. */
export const turnTo = (on: Page, name: 'Sảnh' | 'Vật phẩm' | 'Điều khiển' | 'Cài đặt'): Promise<void> => on.locator('nav').getByRole('button', { name }).click();

/**
 * Call it before the game is opened, and `noLateShaders` after the fight. A shader that is only built when it is first
 * needed leaves its effect out of the picture until it is ready, or something else is drawn in its place. So the game
 * builds all of them before the first picture. It hides the canvas while it does that, which is how they are told apart.
 */
export async function watchShaders(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const { linkProgram } = WebGL2RenderingContext.prototype;
    window.shaders = { all: 0, late: 0 };
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      const { all, late } = window.shaders;
      const inTime = document.getElementById('game')!.style.visibility === 'hidden';
      window.shaders = { all: all + 1, late: inTime ? 0 : late + 1 };
      linkProgram.call(this, program);
    };
  });
}
export async function noLateShaders(page: Page): Promise<void> {
  const { all, late } = await page.evaluate(() => window.shaders);
  expect(all, 'shaders in all').toBeGreaterThan(10);
  expect(late, 'shaders that were not ready in time').toBe(0);
}

export const aimAtCar = (page: Page, id: number): Promise<void> => page.evaluate((i) => window.aimAt(i), id);
/** Let the page draw this many pictures. */
export const frames = (page: Page, count: number): Promise<void> =>
  page.evaluate((n) => new Promise<void>((done) => {
    const next = () => (n-- > 0 ? requestAnimationFrame(next) : done());
    next();
  }), count);
export const step = (page: Page, ticks: number): Promise<void> => page.evaluate((n) => window.game!.step(n), ticks);

export const DEG = Math.PI / 180;

export type Point = [x: number, y: number, z: number];

/** Where a point lands on the screen: -1..1 both ways, x to the right and y up. */
export function project(m: number[], [x, y, z]: Point): { x: number; y: number } {
  const at = (column: number) => x * m[column] + y * m[4 + column] + z * m[8 + column] + m[12 + column];
  return { x: at(0) / at(3), y: at(1) / at(3) };
}

/**
 * Draws the picture and hands it to `read`, which runs in the page: `at` says where a point of the arena is on it, in
 * pixels, and `g` holds a copy of it.
 */
function readPicture<T>(page: Page, points: Point[], read: (g: CanvasRenderingContext2D, spots: [x: number, y: number][]) => T): Promise<T> {
  return page.evaluate(([points, read]) => {
    window.game!.step(0); // only now is the camera where the game has it
    const m = window.game!.view.viewProjection;
    const canvas = document.querySelector('canvas')!;
    const g = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height }).getContext('2d')!;
    g.drawImage(canvas, 0, 0);
    const spots = points.map(([x, y, z]): [number, number] => {
      const at = (column: number) => x * m[column] + y * m[4 + column] + z * m[8 + column] + m[12 + column];
      return [((1 + at(0) / at(3)) / 2) * canvas.width, ((1 - at(1) / at(3)) / 2) * canvas.height];
    });
    return (new Function(`return ${read}`)() as (g: CanvasRenderingContext2D, spots: [number, number][]) => T)(g, spots);
  }, [points, read.toString()] as const);
}

/** The colours of the picture at some points of the arena: red, green and blue, 0..255. */
export const pixels = (page: Page, points: Point[]): Promise<number[][]> =>
  readPicture(page, points, (g, spots) => spots.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3)));

/**
 * How much there is to see in a part of the picture: the spread of its brightness, which is 0 for one flat colour.
 * `from` and `to` are two opposite corners of that part, as points of the arena.
 */
export const detail = (page: Page, from: Point, to: Point): Promise<number> =>
  readPicture(page, [from, to], (g, [[x1, y1], [x2, y2]]) => {
    const { data } = g.getImageData(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
    let sum = 0;
    let squares = 0;
    for (let i = 0; i < data.length; i += 4) {
      const light = (data[i] + data[i + 1] + data[i + 2]) / 3;
      sum += light;
      squares += light * light;
    }
    const count = data.length / 4;
    return Math.sqrt(squares / count - (sum / count) ** 2);
  });

/**
 * The colours of every pixel in a part of the picture: red, green and blue, 0..255. `from` and `to` are two opposite
 * corners of that part, as points of the arena.
 */
export const colours = (page: Page, from: Point, to: Point): Promise<number[][]> =>
  readPicture(page, [from, to], (g, [[x1, y1], [x2, y2]]) => {
    const [left, top] = [Math.round(Math.min(x1, x2)), Math.round(Math.min(y1, y2))];
    const [wide, high] = [Math.max(1, Math.round(Math.abs(x2 - x1))), Math.max(1, Math.round(Math.abs(y2 - y1)))];
    const { data } = g.getImageData(left, top, wide, high);
    return Array.from({ length: wide * high }, (_, i) => [...data.slice(4 * i, 4 * i + 3)]);
  });

/** The vertical field of view the picture was really drawn with, in degrees. */
export const drawnFov = (m: number[]): number => (2 * Math.atan(1 / Math.hypot(m[1], m[5], m[9]))) / DEG;
