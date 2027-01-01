import { aimAtCar, expect, openMenu, openStepped, step, test, turnTo, watchShaders, noLateShaders } from './helpers';

// What cars pick up and keep, the map, and the quick knobs, as the player gets them. The rules are checked in tests/unit/gear.test.ts.

test.use({ viewport: { width: 960, height: 540 } });

test('[G4] a weapon takes the place of the gun on the tile of the left button, with its shots, and the gun comes back', async ({ page }) => {
  await watchShaders(page);
  await openStepped(page, 'bots=1&mode=still');
  await page.evaluate(() => { window.game!.place(0, 0, 0); window.game!.place(1, 0, 14); });
  await page.keyboard.press('KeyC'); // a rocket
  await step(page, 120);
  const tile = page.locator('.skill').first();
  await expect(tile).toHaveClass(/armed/);
  await expect(tile).toContainText('3');
  await expect(page.locator('.toast')).toHaveText('Tên Lửa Bình Gas!');
  await aimAtCar(page, 1);
  const hp = () => page.evaluate(() => window.game!.state.cars[1].hp);
  const before = await hp();
  await page.evaluate(() => window.game!.hold('Mouse0', true));
  await step(page, 1);
  await expect(tile).toContainText('2');
  await step(page, 150);
  await page.evaluate(() => window.game!.hold('Mouse0', false));
  expect(await hp()).toBeLessThan(before - 20);
  await expect(tile).not.toHaveClass(/armed/);
  const heard = await page.evaluate(() => window.game!.sounds.heard);
  expect(heard).toEqual(expect.arrayContaining(['weaponUp', 'rocket', 'rocketBlast']));
  await noLateShaders(page);
});

test('[G1][G2] health and armour show on the bar of the player', async ({ page }) => {
  await openStepped(page);
  await page.keyboard.press('KeyX');
  await step(page, 120);
  await expect(page.locator('.hud')).toContainText('+30 giáp');
});

test('[G14] F held on a car swaps the two', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still&car=toilet');
  await page.evaluate(() => { window.game!.place(0, 0, 0); window.game!.place(1, 0, 14); });
  await page.keyboard.press('Slash');
  await step(page, 120);
  await expect(page.locator('.hud')).toContainText('Hoán Đổi: giữ F');
  const models = () => page.evaluate(() => window.game!.state.cars.map((c) => c.model));
  const [mine, theirs] = await models();
  await aimAtCar(page, 1);
  await page.keyboard.down('KeyF');
  await step(page, 70);
  await page.keyboard.up('KeyF');
  expect(await models()).toEqual([theirs, mine]);
  await expect(page.locator('.toast')).toContainText('Đã lấy xe của');
});

test('[E39] the map is drawn, with the ground under the car and nothing outside its circle', async ({ page }) => {
  await openStepped(page, 'bots=3&mode=still&rounds=1&arena=moon');
  await step(page, 30);
  const map = page.locator('.minimap');
  await expect(map).toBeVisible();
  const [inside, corner] = await map.evaluate((c: HTMLCanvasElement) => {
    const pen = c.getContext('2d')!;
    const at = (x: number, y: number) => pen.getImageData(x * c.width, y * c.height, 1, 1).data[3];
    return [at(0.5, 0.3), at(0.02, 0.02)];
  });
  expect(inside).toBeGreaterThan(150);
  expect(corner).toBe(0);
});

test('[G18][G19] the tuning panel opens with the time of the dome and the health of the cars, and the match follows at once', async ({ page }) => {
  await openMenu(page, 'bots=3&mode=still&rounds=1&car=toilet&debug=1');
  await turnTo(page, 'Cài đặt');
  await page.getByRole('button', { name: 'Mở bảng chỉnh số' }).click();
  const knob = (label: string) => page.locator('.tuning label.row', { hasText: label }).first().locator('input');
  await expect(knob('Vòm bắt đầu co sau (s)')).toBeVisible();
  await knob('Vòm bắt đầu co sau (s)').fill('90');
  await knob('Nhân máu của mọi xe').fill('2');
  const hp = () => page.evaluate(() => window.game!.state.cars[0].hp);
  await expect.poll(hp).toBe(200);
  await knob('Bồn Cầu').fill('150');
  await expect.poll(hp).toBe(300);
  await page.getByRole('button', { name: 'Vào trận' }).click();
  await expect(page.locator('.domeTime')).toContainText(/Vòm co sau 1:[23]\d/, { timeout: 20_000 });
});

test('[G20] the guide has the supplies and the golden ones', async ({ page }) => {
  await openMenu(page);
  await turnTo(page, 'Vật phẩm');
  await expect(page.locator('.gear .drop')).toHaveCount(7);
  await expect(page.locator('.gold .drop')).toHaveCount(3);
});
