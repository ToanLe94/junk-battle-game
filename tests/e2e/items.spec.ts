import type { Page } from '@playwright/test';
import { aimAtCar, expect, openStepped, pixels, step, test, type Point } from './helpers';

// The rules themselves are checked in tests/unit/items.test.ts. Here: can a player see items, pick them up and use them?

const tile = (page: Page, i: number) => page.locator('.skill').nth(i);

test('[I11] an item falls onto a pad, says which key it is for, and is picked up by driving into it', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still&items=1');
  const item = await page.evaluate(() => {
    const game = window.game!;
    while (game.state.items.length === 0) game.step(1, false);
    const [i] = game.state.items;
    // 12 m in front of it, coming from the middle of the arena
    const r = Math.hypot(i.x, i.z);
    game.place(0, i.x * (1 - 12 / r), i.z * (1 - 12 / r), Math.atan2(i.x, i.z));
    game.step(120);
    return i;
  });
  const tag = page.locator('.tags > .tag');
  const aside = page.locator('.aside');
  await expect(tag).toHaveCount(0); // announced, but still far up
  await step(page, 65);
  const key = ['', 'Q', 'E', 'Shift'][item.slot];
  await expect(tag).toBeVisible();
  await expect(tag).toHaveText(key);

  // Looking somewhere else, a sign at the side of the picture says which way to turn.
  await expect(aside).toBeHidden();
  for (const [turn, right] of [[-1.5, true], [3, false], [-1.5, null]] as const) {
    await page.evaluate((yaw) => { window.game!.look(yaw, 0); window.game!.step(1); }, turn);
    if (right === null) await expect(aside).toBeHidden();
    else {
      await expect(aside).toBeVisible();
      await expect(aside).toHaveText(key);
      expect(await aside.evaluate((e) => e.getBoundingClientRect().left > window.innerWidth / 2)).toBe(right);
    }
  }

  await expect(page.locator('.boosted')).toHaveCount(0);
  await page.keyboard.down('KeyW');
  await step(page, 90); // it may have to climb out of the bowl first
  await page.keyboard.up('KeyW');
  await expect(tile(page, item.slot)).toHaveClass(/boosted/);
  await expect(page.locator('.boosted')).toHaveCount(1);
  await expect(tag).toHaveCount(0);
  await expect(aside).toBeHidden();
  expect((await page.evaluate(() => window.game!.state.cars[0].slots[0])).boost > 0).toBe(item.slot === 0);
});

test('[I12] with the chili, the left button throws a giant toilet that throws the other one back', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still');
  await page.evaluate(() => {
    window.game!.place(0, 0, -20);
    window.game!.place(1, 0, -4);
  });
  const bot = () => page.evaluate(() => window.game!.state.cars[1]);
  const { hp, z } = await bot();
  await page.keyboard.press('KeyT');
  await step(page, 31);
  await expect(page.locator('.toast')).toHaveText('Nộ!');
  await expect(page.locator('.tip')).toContainText('Bồn Cầu Khổng Lồ. Vỡ ra thì nước xối văng mọi xe gần đó');
  await expect(tile(page, 0)).toHaveClass(/boosted/);

  await aimAtCar(page, 1);
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await step(page, 1);
  await page.mouse.up();
  expect(await page.evaluate(() => window.game!.state.projectiles.map((p) => p.thing))).toEqual([0]);
  await step(page, 25);
  expect((await bot()).hp).toBe(hp - 22);
  await expect(page.locator('.words b')).toHaveText('ÀO!');
  await step(page, 20);
  expect((await bot()).z).toBeGreaterThan(z + 2);

  // The one that takes the last bit is named in the feed.
  await page.evaluate(() => {
    const game = window.game!;
    game.hold('Mouse0', true);
    for (let i = 0; i < 900 && game.state.cars[1].alive; i++) {
      if (i % 200 === 0) game.press('KeyT');
      if (i % 60 === 0) game.place(1, 0, -4); // the water keeps throwing it out of reach
      window.aimAt(1);
      game.step(1, false);
    }
    game.step(1);
  });
  await expect(page.locator('.feed li')).toHaveText('Bạn hạ BOT 1bồn cầu');
});

test('[I12] a giant thing and an item are really that big and that colour on the screen', async ({ page }) => {
  await openStepped(page, 'bots=0&car=microwave');
  await page.evaluate(() => window.game!.place(0, 0, -20));
  await page.keyboard.press('KeyT');
  await step(page, 100);
  await page.evaluate(() => window.game!.press('Mouse0'));
  await step(page, 12);
  const [{ x, y, z }] = await page.evaluate(() => window.game!.state.projectiles);
  // The back of the microwave is plain yellow, and 3 m wide.
  for (const [r, , b] of await pixels(page, [[x, y, z], [x - 1.1, y, z], [x + 1.1, y, z]])) expect(r).toBeGreaterThan(b + 50);

  // Another chili, dropped here and looked at from further away
  await page.keyboard.press('KeyT');
  await page.evaluate(() => {
    window.game!.place(0, 0, -32);
    window.game!.step(75);
  });
  const [item] = await page.evaluate(() => window.game!.state.items);
  const seen = await pixels(page, [-0.3, 0, 0.3].flatMap((dx) => [0.9, 1.2, 1.5].map((dy): Point => [item.x + dx, item.y + dy, item.z])));
  expect(seen.filter(([r, g, b]) => r > g + 80 && r > b + 80).length).toBeGreaterThan(2);
});

test('[I13] a car without skills borrows one for ten seconds', async ({ page }) => {
  await openStepped(page, 'bots=0&car=pan');
  await step(page, 1);
  const none = page.locator('.skills .none');
  await expect(none).toBeVisible();
  await page.keyboard.press('KeyY');
  await step(page, 31);
  await expect(none).toBeHidden();
  await expect(tile(page, 1)).toBeVisible();
  await expect(page.locator('.skill:visible')).toHaveCount(1);
  await page.keyboard.press('KeyQ');
  await step(page, 2);
  expect(await page.evaluate(() => window.game!.state.mines)).toMatchObject([{ size: 2 }]);
  await step(page, 600);
  await expect(none).toBeVisible();
  await expect(page.locator('.skill:visible')).toHaveCount(0);
});

test('[I13] what an enemy has picked up can be read above it', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still');
  await page.evaluate(() => {
    const game = window.game!;
    game.place(1, 0, -4, 2);
    game.place(0, 0, -4);
    game.press('KeyU'); // lands where the player is now
    game.place(0, 0, -20);
    game.step(21);
  });
  expect(await page.evaluate(() => window.game!.state.cars.map((c) => c.slots[2].boost > 0))).toEqual([false, true]);
  await expect(page.locator('.plate').nth(1)).toHaveText('BOT 1Khiên Vàng');
  await expect(tile(page, 2)).not.toHaveClass(/boosted/);
});
