import type { Page } from '@playwright/test';
import { expect, openMenu, test } from './helpers';

const speed = (page: Page, above: number) =>
  page.waitForFunction((v) => Math.hypot(window.game!.state.cars[0].vx, window.game!.state.cars[0].vz) > v, above);

test('click to play, drive, look with the mouse, Esc to pause', async ({ page }) => {
  await openMenu(page);
  await page.keyboard.down('KeyW'); // an impatient player holds it before the click
  await page.getByRole('button', { name: 'Bấm để chơi' }).click();
  await expect(page.locator('.menu')).toBeHidden();
  expect(await page.evaluate(() => window.game!.scene)).toBe('play');
  await speed(page, 6);
  await page.waitForFunction(() => document.pointerLockElement?.id === 'game');

  const yaw = await page.evaluate(() => window.game!.view.yaw);
  await page.mouse.move(400, 300);
  await page.mouse.move(700, 300, { steps: 5 });
  await page.waitForFunction((from) => window.game!.view.yaw > from + 0.2, yaw); // to the right

  await page.keyboard.press('Escape');
  const resume = page.getByRole('button', { name: 'Bấm để chơi tiếp' });
  await expect(resume).toBeVisible();
  expect(await page.evaluate(() => document.pointerLockElement)).toBeNull();

  // Still holding W: the car waits in the menu, and goes on right after the click.
  await page.waitForFunction(() => Math.hypot(window.game!.state.cars[0].vx, window.game!.state.cars[0].vz) < 1);
  await resume.click();
  await speed(page, 6);
  await page.waitForFunction(() => document.pointerLockElement?.id === 'game');
  await page.keyboard.up('KeyW');
});

test('choices in the menu apply at once and are still there after a reload', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof window.game?.step === 'function');
  const cars = () => page.evaluate(() => window.game!.state.cars.map((c) => c.model));
  expect(await cars()).toHaveLength(10);

  await page.getByRole('button', { name: /Tủ Lạnh/ }).click();
  await page.getByLabel('Số xe máy trên sân').fill('3');
  await page.getByLabel('Giảm chuyển động').check();
  await expect.poll(cars).toEqual([4, 5, 6, 7]);

  await page.reload();
  await page.waitForFunction(() => typeof window.game?.step === 'function');
  expect(await cars()).toEqual([4, 5, 6, 7]);
  await expect(page.getByRole('button', { name: /Tủ Lạnh/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Giảm chuyển động')).toBeChecked();
});

test('the tuning panel changes the numbers live, keeps them, and can put them back', async ({ page }) => {
  await openMenu(page, 'bots=0&debug=1');
  const kind = page.locator('.hud .left span');
  await expect(kind).toContainText('tối đa 18 m/s');

  await page.getByRole('button', { name: 'Mở bảng chỉnh số' }).click();
  await page.getByText('Tốc độ tối đa từng xe').click();
  await page.locator('.tuning').getByLabel('Bồn Cầu').fill('12');
  await expect(kind).toContainText('tối đa 12 m/s');
  await expect(page.getByText('Đang dùng 1 số khác với data/')).toBeVisible();

  await page.reload();
  await expect(kind).toContainText('tối đa 12 m/s');
  await page.getByRole('button', { name: 'Mở bảng chỉnh số' }).click();
  await page.getByRole('button', { name: 'Về số gốc' }).click();
  await expect(kind).toContainText('tối đa 18 m/s');
});

test('players do not get the tuning panel or the frame counter', async ({ page }) => {
  await openMenu(page);
  await expect(page.getByRole('button', { name: 'Mở bảng chỉnh số' })).toHaveCount(0);
  await expect(page.locator('.frames')).toHaveCount(0);
});
