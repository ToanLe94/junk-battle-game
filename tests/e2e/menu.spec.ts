import type { Page } from '@playwright/test';
import { expect, frames, openMenu, ready, test, turnTo } from './helpers';

const speed = (page: Page, above: number) =>
  page.waitForFunction((v) => Math.hypot(window.game!.state.cars[0].vx, window.game!.state.cars[0].vz) > v, above);

test('click to play, drive, look with the mouse, Esc to pause', async ({ page }) => {
  await openMenu(page);
  await page.keyboard.down('KeyW'); // an impatient player holds it before the click
  await page.getByRole('button', { name: 'Vào trận' }).click();
  await expect(page.locator('.menu')).toBeHidden();
  expect(await page.evaluate(() => window.game!.scene)).toBe('play');
  await speed(page, 6);
  expect(await page.evaluate(() => window.game!.state.cars[0].made)).toBe(0); // the click on the button was not a shot
  await page.waitForFunction(() => document.pointerLockElement?.id === 'game');

  // The first move comes from the button in the corner, a long way to the left: what counts starts after it.
  const look = () => page.evaluate(() => window.game!.view.yaw);
  const start = await look();
  await page.mouse.move(400, 300);
  await expect.poll(look).toBeLessThan(start - 0.2);
  const yaw = await look();
  await page.mouse.move(700, 300, { steps: 5 });
  await page.waitForFunction((from) => window.game!.view.yaw > from + 0.2, yaw); // to the right

  await page.keyboard.press('Escape');
  const resume = page.getByRole('button', { name: 'Chơi tiếp' });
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
  const trap = page.locator('.kit .skillRow').nth(1).locator('kbd'); // the right button, or a key for who has none
  await expect(trap).toHaveText(['', 'Q']);
  await expect(trap.first()).toHaveAttribute('aria-label', 'Chuột phải');

  const card = (name: string) => page.locator('.cars').getByRole('button', { name });
  const sheet = page.locator('.sheet');
  await card('Tủ Lạnh').click();
  await expect(sheet).toContainText('Nhiều máu nhất và cũng chậm nhất');
  await expect(sheet).toContainText('Hạng nặng');
  await expect(sheet.locator('.stat').first()).toHaveText('Máu135');
  await expect(page.locator('.kit')).toContainText('Pháo Thực Phẩm Đông Lạnh');
  await card('Máy Giặt').click();
  await expect(page.locator('.kit')).toContainText('Pháo Quần Áo');
  await expect(page.locator('.kit .skillRow')).toHaveCount(4);
  await page.getByLabel('Số bot trên sân').fill('9');
  await expect.poll(cars).toEqual([5, 1, 2, 3, 4, 5, 6, 7, 8, 9]); // bots that fight take turns from the start of the list
  await page.getByLabel('Số bot trên sân').fill('3');
  await page.getByText('Chạy vòng').click();
  await page.getByRole('button', { name: 'Khi nhặt vật phẩm' }).click();
  await expect(page.locator('.boosts')).toContainText('Nộ Cấp 1: Bóng Quần Áo Khổng LồBung ra đầy quần áo');
  await expect(page.locator('.boosts')).toContainText('Nộ Cấp 2: Lốc Xoáy Máy GiặtGiữ để thổi lốc');
  await expect(page.locator('.boosts')).toContainText('Khiên VàngLốc nước gạt đạn lệch đi, hút xe ở gần vào');
  await expect(page.locator('.boosts .skillRow')).toHaveCount(6);
  await expect(page.locator('.boosts')).toContainText('Hồi Chiêu Liên Tục: hồi chiêu 0.5 giây, trong 10 giây');
  const dropTime = () => page.evaluate(() => window.game!.state.dropTime);
  expect(await dropTime()).toBeGreaterThan(0);
  const hazardTime = () => page.evaluate(() => window.game!.state.hazardTime);
  expect(await hazardTime()).toBeGreaterThan(0);
  const powerTime = () => page.evaluate(() => window.game!.state.powerTime);
  expect(await powerTime()).toBeGreaterThan(0);
  await expect(page.locator('.powers dt')).toHaveCount(2);
  await expect(page.locator('.powers')).toContainText('Sét Đánh: 20 sát thương mỗi xe. ');
  await expect(page.locator('.powers')).toContainText('Trói Chân Tất Cả: trói 4 giây. ');
  await expect(page.locator('.harms dt')).toHaveCount(4);
  await expect(page.locator('.harms')).toContainText('Bom Hẹn Giờ: nổ sau 30 giây. Đếm ngược rồi nổ');
  await expect(page.locator('.harms')).toContainText('Xích Sắt: trói 5 giây. Khóa cả xe lại');
  await page.getByLabel('Cho vật phẩm và bẫy rơi').uncheck();
  await expect.poll(dropTime).toBe(0);
  expect([await hazardTime(), await powerTime()]).toEqual([0, 0]);
  const draws = () => page.evaluate(() => window.game!.view.drawCalls);
  const glowing = await draws();
  await turnTo(page, 'Cài đặt');
  await page.getByLabel('Đèn neon tỏa sáng').uncheck();
  await expect.poll(draws).toBeLessThan(glowing);
  await page.getByLabel('Giảm chuyển động').check();
  await expect.poll(cars).toEqual([5, 6, 7, 8]);

  await page.reload();
  await page.waitForFunction(() => typeof window.game?.step === 'function');
  expect(await cars()).toEqual([5, 6, 7, 8]);
  await expect(card('Máy Giặt')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Giảm chuyển động')).toBeChecked();
  await expect(page.getByLabel('Đèn neon tỏa sáng')).not.toBeChecked();
  await expect(page.getByLabel('Chạy vòng')).toBeChecked();
  await expect(page.getByLabel('Cho vật phẩm và bẫy rơi')).not.toBeChecked();
  expect([await dropTime(), await hazardTime(), await powerTime()]).toEqual([0, 0, 0]);
  expect(await page.evaluate(() => window.game!.state.botMode)).toBe('roam');
});

test('[R14] another arena is chosen by its picture: the page opens there, and is still there after a reload', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const card = (name: string) => page.locator('.arenas').getByRole('button', { name });
  await expect(card('Mặt Trăng')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.arenas').getByRole('button')).toHaveCount(4);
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
  for (const name of ['Đảo Dung Nham', 'Vệ tinh Băng']) {
    await card(name).click();
    await expect(card(name)).toHaveAttribute('aria-pressed', 'true');
    await ready(page);
    expect(await outside()).toBeCloseTo(45, 0);
  }
  await card('Mặt Trăng').click();
  await expect(card('Mặt Trăng')).toHaveAttribute('aria-pressed', 'true');
  await ready(page);
  expect(await outside()).toBeCloseTo(46, 0);
});

test('the tuning panel changes the numbers live, keeps them, and can put them back', async ({ page }) => {
  await openMenu(page, 'bots=0&debug=1');
  const health = page.locator('.stat b').first(); // of the car that is described
  await expect(health).toHaveText('100');

  await turnTo(page, 'Cài đặt');
  await page.getByRole('button', { name: 'Mở bảng chỉnh số' }).click();
  await page.locator('details', { hasText: 'Máu từng xe' }).getByLabel('Bồn Cầu').fill('150');
  await expect(health).toHaveText('150');
  await expect(page.getByText('Đang dùng 1 số khác với data/')).toBeVisible();

  await page.reload();
  await expect(health).toHaveText('150');
  await turnTo(page, 'Cài đặt');
  await page.getByRole('button', { name: 'Mở bảng chỉnh số' }).click();
  await page.getByRole('button', { name: 'Về số gốc' }).click();
  await expect(health).toHaveText('100');
});

test('players do not get the tuning panel or the frame counter', async ({ page }) => {
  await openMenu(page);
  await expect(page.getByRole('button', { name: 'Mở bảng chỉnh số' })).toHaveCount(0);
  await expect(page.locator('.frames')).toHaveCount(0);
});

test('the lobby shows the chosen car by itself, and it does the skill that is clicked, while the match waits', async ({ page }) => {
  await openMenu(page, 'bots=3');
  await expect(page.locator('.hud')).toBeHidden();
  const look = () => page.evaluate(() => { const { camera, triangles } = window.game!.view; return { camera, triangles }; });
  const pictures = page.locator('.cars img');
  await expect(pictures).toHaveCount(10);
  const sources = await pictures.evaluateAll((all) => all.map((img) => (img as HTMLImageElement).src));
  expect(new Set(sources).size).toBe(10);
  // None of them is empty: something in the middle, nothing in the corner.
  const seen = await pictures.evaluateAll((all) => Promise.all(all.map(async (img) => {
    await (img as HTMLImageElement).decode();
    const paper = Object.assign(document.createElement('canvas'), { width: 32, height: 24 }).getContext('2d')!;
    paper.drawImage(img as HTMLImageElement, 0, 0, 32, 24);
    return [paper.getImageData(16, 14, 1, 1).data[3], paper.getImageData(0, 0, 1, 1).data[3]];
  })));
  for (const [middle, corner] of seen) expect([middle > 200, corner]).toEqual([true, 0]);

  // The shield of Tủ Lạnh stands around the car, so there is more to draw.
  await page.locator('.cars button', { hasText: 'Tủ Lạnh' }).click();
  await frames(page, 10);
  const before = await look();
  await page.locator('.kit .skillRow').nth(2).click();
  await expect.poll(async () => (await look()).triangles).toBeGreaterThan(before.triangles + 50);
  expect(await page.evaluate(() => window.game!.state.tick)).toBe(0);
  await expect.poll(async () => (await look()).triangles, { timeout: 20_000 }).toBeLessThan(before.triangles + 50);

  await page.getByRole('button', { name: 'Vào trận' }).click();
  await expect(page.locator('.hud')).toBeVisible();
  await expect(page.locator('.vitals img')).toBeVisible();
  await page.waitForFunction(() => window.game!.state.tick > 5);
});

test('the lobby fits the screens people have: nothing lies over anything else, and the button to play is always there', async ({ page }) => {
  await openMenu(page);
  for (const [width, height] of [[1920, 1080], [1366, 768], [1280, 720]]) {
    await page.setViewportSize({ width, height });
    const boxes = await page.evaluate(() => ['.top', '.setup', '.sheet', '.cars'].map((name) => {
      const { left, top, right, bottom } = document.querySelector(name)!.getBoundingClientRect();
      return { name, left, top, right, bottom };
    }));
    for (const [i, a] of boxes.entries()) {
      expect([a.left >= 0, a.top >= 0, a.right <= width, a.bottom <= height], `${a.name} at ${width}`).toEqual([true, true, true, true]);
      for (const b of boxes.slice(i + 1)) expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top, `${a.name} and ${b.name} at ${width}`).toBe(true);
    }
  }
  await page.setViewportSize({ width: 720, height: 480 });
  await expect(page.getByRole('button', { name: 'Vào trận' })).toBeInViewport({ ratio: 1 });
  await page.locator('.cars').getByRole('button', { name: 'Máy Xay' }).click();
  await expect(page.locator('.sheet h2')).toHaveText('Máy Xay');
});
