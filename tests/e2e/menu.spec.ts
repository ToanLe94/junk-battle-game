import type { Page } from '@playwright/test';
import { expect, frames, openMenu, ready, test } from './helpers';

const speed = (page: Page, above: number) =>
  page.waitForFunction((v) => Math.hypot(window.game!.state.cars[0].vx, window.game!.state.cars[0].vz) > v, above);

test('click to play, drive, look with the mouse, Esc to pause', async ({ page }) => {
  await openMenu(page);
  await page.keyboard.down('KeyW'); // an impatient player holds it before the click
  await page.getByRole('button', { name: 'Bấm để chơi' }).click();
  await expect(page.locator('.menu')).toBeHidden();
  expect(await page.evaluate(() => window.game!.scene)).toBe('play');
  await speed(page, 6);
  expect(await page.evaluate(() => window.game!.state.cars[0].made)).toBe(0); // the click on the button was not a shot
  await page.waitForFunction(() => document.pointerLockElement?.id === 'game');

  const yaw = await page.evaluate(() => window.game!.view.yaw);
  await page.mouse.move(400, 300);
  await page.mouse.move(700, 300, { steps: 5 });
  await page.waitForFunction((from) => window.game!.view.yaw > from + 0.2, yaw); // to the right

  await page.keyboard.press('Escape');
  const resume = page.getByRole('button', { name: 'Bấm để chơi tiếp' });
  await expect(resume).toBeVisible();
  expect(await page.evaluate(() => document.pointerLockElement)).toBeNull();

  // The match stands still. W is still down, so the car goes on right after the click as if nothing had happened.
  const state = () => page.evaluate(() => window.game!.state);
  const paused = await state();
  await frames(page, 5);
  expect(await state()).toEqual(paused);
  await resume.click();
  await page.waitForFunction((tick) => window.game!.state.tick > tick + 20, paused.tick);
  const [before, after] = [paused, await state()].map(({ cars: [c] }) => Math.hypot(c.vx, c.vz));
  expect(after).toBeGreaterThan(before - 1);
  await page.waitForFunction(() => document.pointerLockElement?.id === 'game');
  await page.keyboard.up('KeyW');
});

test('choices in the menu apply at once and are still there after a reload', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof window.game?.step === 'function');
  const cars = () => page.evaluate(() => window.game!.state.cars.map((c) => c.model));
  expect(await cars()).toEqual([0, 1]); // Bồn Cầu against the next car in the list
  await expect(page.locator('.kit')).toContainText('Súng Ray');
  const trap = page.locator('.kit dt').nth(1).locator('kbd'); // the right button, or a key for who has none
  await expect(trap).toHaveText(['', 'Q']);
  await expect(trap.first()).toHaveAttribute('aria-label', 'Chuột phải');

  await page.getByRole('button', { name: /Tủ Lạnh/ }).click();
  await expect(page.locator('.kit')).toContainText('Pháo Thực Phẩm Đông Lạnh');
  await page.getByRole('button', { name: /Máy Giặt/ }).click();
  await expect(page.locator('.kit')).toContainText('Pháo Quần Áo');
  await expect(page.locator('.kit')).not.toContainText('xe này chỉ lái và đâm xe'); // all ten cars have their four skills
  await page.getByLabel('Số bot trên sân').fill('9');
  await expect.poll(cars).toEqual([5, 1, 2, 3, 4, 5, 6, 7, 8, 9]); // bots that fight take turns from the start of the list
  await page.getByLabel('Số bot trên sân').fill('3');
  await page.getByText('Chạy vòng').click();
  await expect(page.locator('.boosts')).toContainText('Nộ Cấp 1: Bóng Quần Áo Khổng Lồ. Bung ra đầy quần áo');
  await expect(page.locator('.boosts')).toContainText('Nộ Cấp 2: Lốc Xoáy Máy Giặt. Giữ để thổi lốc');
  await expect(page.locator('.boosts')).toContainText('Khiên Vàng. Vòng xoáy mạnh gạt đạn văng ra');
  const dropTime = () => page.evaluate(() => window.game!.state.dropTime);
  expect(await dropTime()).toBeGreaterThan(0);
  await page.getByLabel('Cho vật phẩm rơi').uncheck();
  await expect.poll(dropTime).toBe(0);
  const draws = () => page.evaluate(() => window.game!.view.drawCalls);
  const glowing = await draws();
  await page.getByLabel('Đèn neon tỏa sáng').uncheck();
  await expect.poll(draws).toBeLessThan(glowing);
  await page.getByLabel('Giảm chuyển động').check();
  await expect.poll(cars).toEqual([5, 6, 7, 8]);

  await page.reload();
  await page.waitForFunction(() => typeof window.game?.step === 'function');
  expect(await cars()).toEqual([5, 6, 7, 8]);
  await expect(page.getByRole('button', { name: /Máy Giặt/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Giảm chuyển động')).toBeChecked();
  await expect(page.getByLabel('Đèn neon tỏa sáng')).not.toBeChecked();
  await expect(page.getByLabel('Chạy vòng')).toBeChecked();
  await expect(page.getByLabel('Cho vật phẩm rơi')).not.toBeChecked();
  expect(await dropTime()).toBe(0);
  expect(await page.evaluate(() => window.game!.state.botMode)).toBe('roam');
});

test('[R14] another arena is chosen by its picture: the page opens there, and is still there after a reload', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const card = (name: string) => page.locator('.arenas').getByRole('button', { name });
  await expect(card('Mặt Trăng')).toHaveAttribute('aria-pressed', 'true');
  for (const picture of await page.locator('.arenas img').all()) {
    expect(await picture.evaluate((img: HTMLImageElement) => img.decode().then(() => img.naturalWidth))).toBeGreaterThan(200);
  }
  await card('Sao Mộc').click();
  await expect(card('Sao Mộc')).toHaveAttribute('aria-pressed', 'true');
  expect(page.url()).toContain('arena=jupiter');
  await ready(page);
  const outside = () => page.evaluate(() => {
    const { x, z } = window.game!.state.cars[0];
    return Math.hypot(x, z);
  });
  expect(await outside()).toBeCloseTo(42, 0); // everybody starts nearer to the middle there

  await page.goto('/'); // without the address that says so
  await ready(page);
  await expect(card('Sao Mộc')).toHaveAttribute('aria-pressed', 'true');
  expect(await outside()).toBeCloseTo(42, 0);
  await card('Mặt Trăng').click();
  await expect(card('Mặt Trăng')).toHaveAttribute('aria-pressed', 'true');
  await ready(page);
  expect(await outside()).toBeCloseTo(46, 0);
});

test('the tuning panel changes the numbers live, keeps them, and can put them back', async ({ page }) => {
  await openMenu(page, 'bots=0&debug=1');
  const health = page.locator('.hp');
  await expect(health).toHaveText('100 / 100');

  await page.getByRole('button', { name: 'Mở bảng chỉnh số' }).click();
  await page.getByText('Máu từng xe').click();
  await page.locator('details', { hasText: 'Máu từng xe' }).getByLabel('Bồn Cầu').fill('150');
  await expect(health).toHaveText('100 / 150');
  await expect(page.getByText('Đang dùng 1 số khác với data/')).toBeVisible();

  await page.reload();
  await expect(health).toHaveText('150 / 150');
  await page.getByRole('button', { name: 'Mở bảng chỉnh số' }).click();
  await page.getByRole('button', { name: 'Về số gốc' }).click();
  await expect(health).toHaveText('150 / 100'); // the car keeps what it has until it is repaired
});

test('players do not get the tuning panel or the frame counter', async ({ page }) => {
  await openMenu(page);
  await expect(page.getByRole('button', { name: 'Mở bảng chỉnh số' })).toHaveCount(0);
  await expect(page.locator('.frames')).toHaveCount(0);
});
