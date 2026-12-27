import { expect, test as base, type Page } from '@playwright/test';

/** Like Playwright's own `test`, but any error on the page fails it. */
export const test = base.extend<{ noErrors: void }>({
  noErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      await use();
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** window.game is the canvas element until the game has put its hook there. */
const ready = (page: Page) => page.waitForFunction(() => typeof window.game?.step === 'function');

declare global {
  interface Window {
    aimAt(car: number): void;
  }
}

/** Runs in the page. Turns the view until the crosshair lies on the middle of a car; the camera swings around with it, hence the few rounds. */
function aimAt(id: number): void {
  const game = window.game!;
  const car = game.state.cars[id];
  for (let round = 0; round < 8; round++) {
    const { camera, yaw, pitch } = game.view;
    const [dx, dy, dz] = [car.x - camera.x, car.y + 1.3 - camera.y, car.z - camera.z];
    const turn = Math.atan2(dx, dz) - yaw;
    game.look(Math.atan2(Math.sin(turn), Math.cos(turn)), Math.atan2(dy, Math.hypot(dx, dz)) - pitch);
  }
}

/** Where the tests drive unless they ask for another arena: it is quick to draw, and every place they use is on it. */
const onTrack = (query: string) => (query.includes('arena=') ? query : `arena=testTrack&${query}`);

/** Time stands still until the test calls `step`, and there is no menu. No bots and no falling items unless asked for. */
export async function openStepped(page: Page, query = 'bots=0', seed = 1): Promise<void> {
  await page.goto(`/?manual=1&seed=${seed}&${query.includes('items=') ? '' : 'items=0&'}${onTrack(query)}`);
  await ready(page);
  await page.evaluate(`window.aimAt = ${aimAt}`);
}

/** The game as a player gets it, starting in the menu. */
export async function openMenu(page: Page, query = 'bots=0'): Promise<void> {
  await page.goto(`/?seed=1&${onTrack(query)}`);
  await ready(page);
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
