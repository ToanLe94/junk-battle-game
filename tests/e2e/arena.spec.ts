import type { Page } from '@playwright/test';
import { DEG, colours, expect, openStepped, pixels, test, type Point } from './helpers';

// The Moon as the game draws it. [R6] to [R9]: design/systems/arenas.md, section 7. Whether the model agrees with the
// rules is checked in tests/unit/arenaModel.test.ts.

declare global {
  interface Window {
    /** Shader programs the page has asked the graphics card for. */
    linked: number;
  }
}

/** With its model the Moon has far more triangles than this, and with the simple shapes far less. */
const MODEL = 80_000;

const place = (page: Page, x: number, z: number, yaw: number, ticks: number) =>
  page.evaluate(([x, z, yaw, ticks]) => {
    const game = window.game!;
    game.place(0, x, z, yaw);
    game.step(ticks);
    return { car: game.state.cars[0], view: game.view };
  }, [x, z, yaw, ticks]);

/** The whole picture, much smaller: red, green and blue of every spot, 0..255. */
const small = (page: Page): Promise<number[][]> =>
  page.evaluate(() => {
    const [width, height] = [160, 90];
    const g = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!;
    g.drawImage(document.querySelector('canvas')!, 0, 0, width, height);
    const { data } = g.getImageData(0, 0, width, height);
    return Array.from({ length: width * height }, (_, i) => [...data.slice(4 * i, 4 * i + 3)]);
  });

test('[R6] a player who changes nothing starts on the Moon', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof window.game?.step === 'function');
  await expect(page.locator('.menu')).toContainText('Mặt Trăng');
  await page.getByRole('button', { name: 'Bấm để chơi' }).click();
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => Math.hypot(window.game!.state.cars[0].vx, window.game!.state.cars[0].vz) > 6);
  expect((await page.evaluate(() => window.game!.view)).triangles).toBeGreaterThan(MODEL);
});

test('[R6] without its model the Moon is drawn in simple shapes, and the cars keep theirs', async ({ page }) => {
  const said: string[] = [];
  page.on('console', (m) => m.text().includes('moon') && said.push(m.text()));
  await page.route('**/moon-*.glb', (route) => route.fulfill({ status: 200, body: 'not a model' }));
  await openStepped(page, 'arena=moon&bots=0');
  expect(said).toHaveLength(1);
  const { car, view } = await place(page, 0, -30, 0, 1);
  expect(view.triangles).toBeLessThan(MODEL);
  expect(view.models).toContain('toilet');
  const [tank] = await pixels(page, [[car.x, car.y + 1.75, car.z - 1.25]]);
  expect(Math.min(...tank)).toBeGreaterThan(170); // white china, not a box in the colour of the player
});

test('[R7] ten cars in a fight on the Moon stay in the budget of the picture, and no shader is built on the way', async ({ page }) => {
  await page.addInitScript(() => {
    const { linkProgram } = WebGL2RenderingContext.prototype;
    window.linked = 0;
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      window.linked++;
      linkProgram.call(this, program);
    };
  });
  await openStepped(page, 'arena=moon&bots=9&mode=fight&items=1');
  const { atStart, ...most } = await page.evaluate(() => {
    const game = window.game!;
    const most = { atStart: window.linked, linked: 0, drawCalls: 0, triangles: 0 };
    const look = () => {
      most.drawCalls = Math.max(most.drawCalls, game.view.drawCalls);
      most.triangles = Math.max(most.triangles, game.view.triangles);
    };
    for (let i = 0; i < 12; i++) {
      game.step(20);
      look();
    }
    game.place(0, -15.9, 25.4, 2.58); // under a bridge, which fades
    for (let i = 0; i < 4; i++) {
      game.step(4);
      look();
    }
    most.linked = window.linked;
    return most;
  });
  expect(most.drawCalls).toBeLessThanOrEqual(150);
  expect(most.triangles).toBeGreaterThan(MODEL);
  expect(most.triangles).toBeLessThanOrEqual(300_000);
  expect(most.linked).toBe(atStart);
});

test('[R8] what stands between the camera and the car fades until the car can be seen through it', async ({ page }) => {
  await openStepped(page, 'arena=moon&bots=0&car=pan'); // a box in the colour of its player: orange
  for (const [what, x, z, yaw, before] of [
    ['bridge', -15.9, 25.4, 2.58, 0.35], // the edge of the deck and a post are in front of it
    ['toaster', -18.7, -30.6, 245 * DEG, 0.01], // the camera looks over it, and all of the car is behind it
  ] as const) {
    /** How much of the place where the car stands on the screen is orange, some time after it came there. */
    const orange = async (ticks: number) => {
      const { car } = await place(page, x, z, yaw, ticks);
      const corner = (side: number, y: number): Point => [car.x + side * Math.cos(yaw), car.y + y, car.z - side * Math.sin(yaw)];
      const seen = await colours(page, corner(-1, 0.4), corner(1, 2.6));
      return seen.filter(([red, , blue]) => red - blue > 45).length / seen.length;
    };
    expect(await orange(0), what).toBeLessThan(before);
    expect(await orange(20), what).toBeGreaterThan(0.5);
  }
});

test('[R8] with its back to something big a car sees the arena, and not the inside of that thing', async ({ page }) => {
  await openStepped(page, 'arena=moon&bots=0&glow=0');
  for (const [what, x, z, bearing] of [
    ['door of the fridge', 5, -2, 141], ['fridge', 1.3, 8.1, 345], ['fridge', -2.1, 2.4, 255], ['fridge', 7.2, 4.9, 75],
    ['toaster', -8.3, -31, 172], ['toaster', -9.6, -21.7, 352], ['toaster', -16.9, -27.5, 262],
    ['washer', -22.9, -14.5, 158], ['washer', -27.1, -4, 338], ['washer', -19.8, -7.1, 68],
    ['post of the fence', 1.2, 58.6, 181], ['post of the fence', 17, 56.1, 197],
  ] as const) {
    await place(page, x, z, bearing * DEG, 20);
    // In there everything has one colour. The sky has one as well, but that is no harm.
    const count = new Map<string, number>();
    for (const colour of await small(page)) {
      if (Math.max(...colour) < 32) continue;
      const about = `${colour.map((c) => c >> 3)}`;
      count.set(about, (count.get(about) ?? 0) + 1);
    }
    expect(Math.max(...count.values()) / (160 * 90), `${what}, looking ${bearing}°`).toBeLessThan(0.35);
  }
});

test('[R9] lamps and neon tubes light up the air around them and nothing else, unless that is switched off', async ({ page }) => {
  const bright = async (): Promise<number[]> => (await small(page)).map(([red, green, blue]) => (red + green + blue) / 3);
  /** How bright each spot is: right in front of the fence, and behind the fridge, which has a lamp inside. */
  const pictures = async (glow: number) => {
    await openStepped(page, `arena=moon&bots=0&glow=${glow}`);
    await place(page, 13, 44, 0.3, 1);
    const fence = await bright();
    await place(page, -0.9, 15.1, 165 * DEG, 20);
    return { fence, fridge: await bright() };
  };
  const off = await pictures(0);
  const on = await pictures(1);
  const more = on.fence.map((v, i) => v - off.fence[i]);
  const share = (test: (more: number) => boolean) => more.filter(test).length / more.length;
  expect(share((v) => v > 12)).toBeGreaterThan(0.03);
  expect(share((v) => Math.abs(v) < 5)).toBeGreaterThan(0.4);
  expect(share((v) => v < -5)).toBeLessThan(0.002);

  // In the middle of the back of the fridge there is nothing of its own lamp, nor of the fence on the other side.
  const back = on.fridge.map((v, i) => v - off.fridge[i]).filter((_, i) => i % 160 >= 66 && i % 160 < 80 && i >= 30 * 160 && i < 46 * 160);
  expect(back).toHaveLength(14 * 16);
  expect(Math.max(...back)).toBeLessThan(8);
});

test('[R12] what stands in the arena has a line of ink around it', async ({ page }) => {
  await openStepped(page, 'arena=moon&bots=0&glow=0');
  await place(page, -9.6, -21.7, 352 * DEG, 20); // blocks, crates, the washer and the fridge
  const ink = await page.evaluate(() => {
    const canvas = document.querySelector('canvas')!;
    const { width, height } = canvas;
    const g = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!;
    g.drawImage(canvas, 0, 0);
    const { data } = g.getImageData(0, 0, width, height);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (Math.hypot(data[i] - 23, data[i + 1] - 26, data[i + 2] - 38) < 7) count++;
    return count / (width * height);
  });
  expect(ink).toBeGreaterThan(0.004); // 0.8%, and 0.1% without: a few other things are as dark
  expect(ink).toBeLessThan(0.03);
});
