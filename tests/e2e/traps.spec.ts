import type { Page } from '@playwright/test';
import { aimAtCar, colours, expect, noLateShaders, openStepped, step, test, watchShaders, type Point } from './helpers';

// The rules of the traps from the sky are checked in tests/unit/fallingTraps.test.ts, their looks and sounds in trapItems.test.ts. Here:
// does a player see them, read what they are, and find out what has just happened to their car?

/** The keys that bring them, in the order of data/items.json, and their places behind the five items. */
const TRAPS = [['KeyG', 5], ['KeyH', 6], ['KeyJ', 7], ['KeyK', 8]] as const;
const items = (page: Page) => page.evaluate(() => window.game!.state.items);
const me = (page: Page) => page.evaluate(() => window.game!.state.cars[0]);

test('[I29] the keys G H J K bring each trap at once, in front of the car, and every one of them is on the picture without a shader that comes too late', async ({ page }) => {
  await watchShaders(page);
  await openStepped(page, 'bots=1&mode=still');
  await page.evaluate(() => window.game!.place(1, 60, 60));
  for (const [key, kind] of TRAPS) {
    await page.evaluate(() => window.game!.place(0, 0, -30));
    await step(page, 1);
    await page.keyboard.press(key);
    await step(page, 40);
    const [trap, ...more] = await items(page);
    expect([more, trap.kind, trap.fall]).toEqual([[], kind, 0]);
    expect(Math.hypot(trap.x, trap.z + 30)).toBeCloseTo(14, 0);
    expect(trap.z).toBeGreaterThan(-20); // the car looks to the north
    const tag = page.locator('.tags > .tag');
    await expect(tag).toHaveClass('tag trap');
    await expect(tag).toHaveText(kind === 5 ? '30' : '!');
    // Drive into it: it goes off, or holds the car. Whatever that looks like is drawn as well.
    await page.keyboard.down('KeyW');
    await page.evaluate(() => { for (let i = 0; i < 300 && window.game!.state.items.length > 0; i++) window.game!.step(1, false); });
    await page.keyboard.up('KeyW');
    expect(await items(page)).toEqual([]);
    expect((await me(page)).effects.some((e) => e.kind === 'root' && e.amount === kind)).toBe(kind !== 5);
    for (let i = 0; i < 6; i++) await step(page, 8);
    await expect(tag).toHaveCount(0);
    await page.evaluate(() => {
      const { cars: [car] } = window.game!.state;
      for (let i = 0; i < 500 && car.effects.length > 0; i++) window.game!.step(1, i % 60 === 0);
    });
  }
  await noLateShaders(page);
});

test('[I28] over a bomb runs its time, and a trap is no reason to turn around: only items are pointed at', async ({ page }) => {
  await openStepped(page, 'bots=0');
  await page.evaluate(() => window.game!.place(0, 0, -30));
  await step(page, 1);
  await page.keyboard.press('KeyG');
  await step(page, 1);
  const tag = page.locator('.tags > .tag.trap');
  await expect(tag).toHaveText('!'); // it is still on its way
  await step(page, 20);
  await expect(tag).toHaveText('30');
  await step(page, 60 * 12);
  await expect(tag).toHaveText('18');
  await expect(tag).not.toHaveClass(/panic/);
  // In its last three seconds the sign blinks with every tick.
  await step(page, 60 * 15);
  const blinks = await page.evaluate(() => {
    const seen: boolean[] = [];
    for (let i = 0; i < 60; i++) {
      window.game!.step(1);
      seen.push(document.querySelector('.tags > .tag.trap')!.classList.contains('panic'));
    }
    return seen.filter((on, i) => i > 0 && on !== seen[i - 1]).length;
  });
  expect(blinks).toBeGreaterThanOrEqual(4);
  expect(blinks).toBeLessThanOrEqual(6);

  await page.evaluate(() => { window.game!.look(2.5, 0); window.game!.step(1); });
  await expect(page.locator('.aside')).toBeHidden();
  await page.evaluate(() => { window.game!.look(-2.5, 0); window.game!.step(1); });
  await expect(tag).toBeVisible();
});

test('[I28] whoever is tied up reads by what and for how long, stands still until then, and can still shoot', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still');
  await page.evaluate(() => {
    window.game!.place(0, 0, -30);
    window.game!.place(1, 0, 10, 2);
  });
  await step(page, 1);
  await page.keyboard.press('KeyJ');
  await page.keyboard.down('KeyW');
  await page.evaluate(() => { for (let i = 0; i < 300 && !window.game!.state.cars[0].effects.some((e) => e.kind === 'root'); i++) window.game!.step(1); });
  await expect(page.locator('.toast')).toHaveText('Dây Thừng!');
  await expect(page.locator('.tip')).toHaveText('Bị trói 4 giây. Vẫn bắn, đặt bẫy và bật khiên được');
  await step(page, 60);
  const held = await me(page);
  expect(Math.hypot(held.vx, held.vz)).toBeLessThan(0.5);
  await aimAtCar(page, 1);
  await page.evaluate(() => window.game!.press('Mouse0'));
  await step(page, 30);
  expect((await me(page)).made).toBeGreaterThan(0);
  expect((await page.evaluate(() => window.game!.state.cars[1])).hp).toBeLessThan(105);
  await step(page, 200);
  const free = await me(page);
  expect(free.effects.some((e) => e.kind === 'root')).toBe(false);
  expect(free.z).toBeGreaterThan(held.z + 0.5);
  await page.keyboard.up('KeyW');
});

test('[I28] a bomb: BÙM!, health gone, and whoever has none left reads that it was a bomb', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still');
  await page.evaluate(() => {
    window.game!.place(0, 0, -30);
    window.game!.place(1, 60, 60);
  });
  const bomb = async () => {
    await step(page, 1);
    await page.keyboard.press('KeyG');
    await page.evaluate(() => {
      const game = window.game!;
      game.step(25);
      const [{ x, z }] = game.state.items;
      game.place(0, x, z - 5);
      game.hold('KeyW', true);
      for (let i = 0; i < 120 && game.state.items.length > 0; i++) game.step(1);
      game.hold('KeyW', false);
      game.step(1);
    });
  };
  await bomb();
  await expect(page.locator('.words b')).toHaveText('BÙM!');
  expect((await me(page)).hp).toBe(70);
  await expect(page.locator('.hp')).toHaveText('70 / 100');
  await step(page, 120);
  await bomb();
  await step(page, 120);
  await bomb();
  await step(page, 120);
  expect(await me(page)).toMatchObject({ hp: 10, alive: true });
  await bomb();
  expect((await me(page)).alive).toBe(false);
  await expect(page.locator('.feed li')).toHaveText('Bạn trúng bom');
  await expect(page.locator('.hud')).toContainText('Bạn trúng bom. ');
});

test('[I26] the red circle around a bomb is where it says: 8 m from it, on the ground', async ({ page }) => {
  await openStepped(page, 'bots=0');
  await page.evaluate(() => window.game!.place(0, 0, 38)); // level ground, and nothing stands in the way
  await step(page, 1);
  await page.keyboard.press('KeyG');
  await step(page, 90);
  const [{ x, y, z }] = await items(page);
  /** The share of red in a small patch of ground around this spot. */
  const red = async (dx: number, dz: number) => {
    const at = (s: number): Point => [x + dx + s * 0.35, y, z + dz + s * 0.35];
    const seen = await colours(page, at(-1), at(1));
    return seen.filter(([r, g, b]) => r > g + 70 && r > b + 60).length / seen.length;
  };
  for (const turn of [-1.7, -1.3, 1.3, 1.7]) {
    const [inside, edge, outside] = await Promise.all([6.4, 7.86, 9.6].map((r) => red(r * Math.sin(turn), r * Math.cos(turn))));
    expect(edge, `${turn}`).toBeGreaterThan(0.1);
    expect(inside, `${turn}`).toBeLessThan(0.4 * edge);
    expect(outside, `${turn}`).toBeLessThan(0.4 * edge);
  }
});
