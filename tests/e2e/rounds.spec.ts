import { expect, openMenu, openStepped, step, test, watchShaders, noLateShaders } from './helpers';

// Rounds as the player sees them. Whoever is told to stand still is easy to outlive.

test.use({ viewport: { width: 960, height: 540 } });

const out = (page: Parameters<typeof step>[0], car: number) => page.evaluate((i) => window.game!.place(i, 0, 57), car);

test('[R1][R10] the cars wait for the countdown, then the time until the dome closes in runs down', async ({ page }) => {
  await openStepped(page, 'bots=3&mode=still&rounds=1');
  await step(page, 10);
  await expect(page.locator('.countdown')).toHaveText('3');
  await expect(page.locator('.matchLine')).toContainText('Round 1/5');
  await page.evaluate(() => window.game!.hold('KeyW', true));
  const place = () => page.evaluate(() => { const { x, z } = window.game!.state.cars[0]; return [x, z]; });
  const from = await place();
  await step(page, 165);
  expect(await place()).toEqual(from);
  await step(page, 25);
  await expect(page.locator('.countdown')).toHaveText('CHẠY!');
  expect(await place()).not.toEqual(from);
  await step(page, 60);
  await expect(page.locator('.countdown')).toBeHidden();
  await expect(page.locator('.matchLine')).toContainText('Còn 4/4');
  await expect(page.locator('.domeTime')).toHaveText(/Vòm co sau 0:2\d/);
});

test('[R11][R22] outside of the dome there is a warning, and whoever goes out there watches the others and sees the points', async ({ page }) => {
  await watchShaders(page);
  await openStepped(page, 'bots=3&mode=still&rounds=1');
  await page.evaluate(() => {
    for (const i of [1, 2, 3]) window.game!.place(i, 4 * i, -4);
    window.game!.place(0, 0, 0);
    window.game!.step(180 + 60 * 62, false);
    window.game!.place(0, 0, 57);
  });
  await step(page, 5);
  await expect(page.locator('.outside')).toContainText('Mất 4% máu mỗi giây');
  await expect(page.locator('.domeTime')).toContainText('Vòm co sau');
  const { hp } = await page.evaluate(() => window.game!.state.cars[0]);
  await step(page, 60);
  expect(await page.evaluate(() => window.game!.state.cars[0].hp)).toBeLessThan(hp - 3);
  await page.evaluate(() => { while (window.game!.state.cars[0].alive) window.game!.step(30, false); });
  await step(page, 1);
  await expect(page.locator('.message')).toContainText('Bạn bị hạ');
  await expect(page.locator('.message')).toContainText('Về thứ 4');
  await step(page, 130);
  expect(await page.evaluate(() => window.game!.eye)).not.toBe(0);
  await expect(page.locator('.watched')).toContainText('Đang xem BOT');
  await expect(page.locator('.corner.left')).toBeHidden();
  const before = await page.evaluate(() => window.game!.eye);
  await page.evaluate(() => window.game!.press('Mouse0'));
  await step(page, 2);
  expect(await page.evaluate(() => window.game!.eye)).not.toBe(before);
  await page.evaluate(() => window.game!.hold('Tab', true));
  await step(page, 1);
  await expect(page.locator('.standings tbody tr')).toHaveCount(4);
  await expect(page.locator('.standings .own')).toContainText('Thứ 4, +0');
  await noLateShaders(page);
});

test('[R2][R3] the last car wins the round, the table says so, and then the next round begins', async ({ page }) => {
  await openStepped(page, 'bots=2&mode=still&rounds=1');
  await page.evaluate(() => {
    window.game!.place(0, 0, 0);
    window.game!.step(180 + 60 * 62, false);
  });
  await out(page, 1);
  await page.evaluate(() => { while (window.game!.state.cars[1].alive) window.game!.step(30, false); });
  await step(page, 2);
  await expect(page.locator('.toast')).toHaveText('ĐẤU TAY ĐÔI');
  await out(page, 2);
  await page.evaluate(() => { while (window.game!.state.match!.end === 0) window.game!.step(10, false); });
  await step(page, 5);
  await expect(page.locator('.standings h2')).toHaveText('Bạn thắng round 1');
  await expect(page.locator('.standings .own')).toContainText('Nhất, +6');
  await expect(page.locator('.standings .won')).toHaveCount(1);
  // Another car is for the next round.
  await page.evaluate(() => window.game!.setCar('pan'));
  const model = () => page.evaluate(() => window.game!.state.cars[0].model);
  const old = await model();
  await step(page, 60);
  expect(await model()).toBe(old);
  await step(page, 7 * 60);
  await expect(page.locator('.standings')).toBeHidden();
  await expect(page.locator('.matchLine')).toContainText('Round 2/5');
  await expect(page.locator('.matchLine')).toContainText('Còn 3/3');
  expect(await model()).not.toBe(old);
});

test('[R9] the menu offers rounds or practice, and without bots one drives around alone', async ({ page }) => {
  await openMenu(page, 'bots=0&rounds=1');
  await expect(page.getByRole('radio', { name: 'Vòng đấu' })).toBeChecked();
  await page.getByRole('button', { name: 'Vào trận' }).click();
  await expect(page.locator('.matchLine')).toContainText('Chạy thử');
  await page.keyboard.press('Escape');
  await page.getByText('Luyện tập').click();
  await page.getByRole('button', { name: /Vào trận|Chơi tiếp/ }).click();
  await expect(page.locator('.hud')).toBeVisible();
  await expect(page.locator('.matchLine')).toBeHidden();
});
