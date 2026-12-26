import { aimAtCar, expect, openStepped, project, step, test, type Point } from './helpers';

// The rules themselves are checked in tests/unit/combat.test.ts. Here: do real keys and the real mouse reach them, and does the page tell the truth?

test('[S10] a bot goes down to all four skills, with the real mouse and keyboard', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still');
  const cars = () => page.evaluate(() => window.game!.state.cars);
  const bot = async () => (await cars())[1];
  const full = (await bot()).hp;
  const effects = async (id: number) => (await cars())[id].effects.map((e) => e.kind);
  const feed = page.locator('.feed li');

  // Left button: two shots, then again after a second.
  await page.evaluate(() => {
    window.game!.place(0, 0, -20);
    window.game!.place(1, 0, 0, 2);
  });
  await aimAtCar(page, 1);
  expect(await page.evaluate(() => window.game!.view.aim.car)).toBe(1);
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await step(page, 20);
  expect((await bot()).hp).toBe(full - 10);
  await step(page, 60);
  expect((await bot()).hp).toBe(full - 20);

  // E: the lid is shut, so the button that is still down does nothing.
  await page.keyboard.press('KeyE');
  await step(page, 88);
  expect(await effects(0)).toEqual(['invulnerable']);
  expect((await bot()).hp).toBe(full - 20);
  await page.mouse.up();
  await step(page, 10);

  // Shift: out of sight, past the bot, and back.
  await page.keyboard.press('ShiftLeft');
  await page.keyboard.down('KeyW');
  await step(page, 50);
  expect(await effects(0)).toEqual(['stealth', 'speed']);
  await step(page, 25);
  await page.keyboard.up('KeyW');
  await page.keyboard.press('ShiftLeft');
  await step(page, 30);
  expect(await effects(0)).toEqual([]);
  expect((await cars())[0].z).toBeGreaterThan(5); // it drove through the bot
  expect((await bot()).hp).toBe(full - 20);

  // Q: a mine at the feet of the bot.
  await page.evaluate(() => {
    const { x, z } = window.game!.state.cars[1];
    window.game!.place(0, x + 2.2, z + 3);
  });
  await page.keyboard.press('KeyQ');
  await step(page, 46);
  expect(await effects(1)).toEqual(['root']);
  expect((await bot()).hp).toBe(full - 28);

  // And the rest with the guns.
  await page.evaluate(() => {
    const { x, z } = window.game!.state.cars[1];
    window.game!.place(0, x, z - 12);
  });
  await aimAtCar(page, 1);
  await expect(feed).toHaveCount(0);
  await page.mouse.down();
  for (let i = 0; i < 10 && (await bot()).alive; i++) await step(page, 60);
  await page.mouse.up();
  expect((await bot()).alive).toBe(false);
  expect((await cars())[0].knockouts).toBe(1);
  await expect(feed).toHaveText('Bạn hạ BOT 1súng');
  await expect(page.locator('.toast')).toHaveText('Hạ BOT 1!');
});

test('[S11] the HUD shows cooldowns, effects, health and who did it', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still');
  const tile = (i: number) => page.locator('.skill').nth(i);

  await page.keyboard.press('KeyQ');
  await step(page, 30);
  await expect(tile(1)).toHaveClass(/waiting/);
  await expect(tile(1).locator('b')).toHaveText('12');
  await step(page, 60);
  await expect(tile(1).locator('b')).toHaveText('11');

  await page.keyboard.press('KeyE');
  await step(page, 10);
  await expect(tile(2)).toHaveClass(/running/);
  await expect(tile(0)).toHaveClass(/blocked/);
  await expect(page.locator('.effects')).toHaveText(/^Bất tử 1\.[34]s$/);
  await step(page, 90);
  await expect(tile(2).locator('b')).toHaveText('16');
  await expect(tile(0)).not.toHaveClass(/blocked/);
  await expect(page.locator('.effects')).toHaveText('');

  await page.keyboard.press('ShiftLeft');
  await step(page, 60);
  await expect(page.locator('.message')).toContainText('Đang tàng hình 9.0s');
  await expect(page.locator('.message')).toContainText('Bấm Shift để hiện hình');
  await expect(page.locator('.hud')).toHaveClass(/hiding/);
  await page.keyboard.press('ShiftLeft');
  await step(page, 30);
  await expect(page.locator('.message')).toBeHidden();
  await expect(tile(3)).toHaveClass(/waiting/);
});

test('[S11] a bot that fights back: health goes down, the player is out, and comes back', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=fight');
  const alive = () => page.evaluate(() => window.game!.state.cars[0].alive);
  await page.evaluate(() => {
    const game = window.game!;
    for (let i = 0; i < 80 * 60 && game.state.cars[0].alive; i++) game.step(1, false);
    game.step(1);
  });
  expect(await alive()).toBe(false);
  await expect(page.locator('.hp')).toHaveText('0 / 100');
  await expect(page.locator('.message')).toContainText('Bạn bị hạ');
  await expect(page.locator('.message')).toContainText(/BOT 1 .*bạn/);
  await expect(page.locator('.crosshair')).toBeHidden();
  await step(page, 185);
  expect(await alive()).toBe(true);
  await expect(page.locator('.hp')).toHaveText('100 / 100');
  await expect(page.locator('.score')).toHaveText('Hạ 0, bị hạ 1');
});

test('[S11] a hidden enemy gives nothing away: no name, no red crosshair', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=fight');
  const plate = page.locator('.plate').nth(1);
  await page.evaluate(() => {
    window.game!.place(0, 0, -20);
    window.game!.place(1, 0, 0, 2);
  });
  await aimAtCar(page, 1);
  await step(page, 1);
  await expect(plate).toBeVisible();
  await expect(plate).toHaveText('BOT 1');
  await expect(page.locator('.crosshair')).toHaveClass(/enemy/);

  // Shoot at it until it slips away.
  const slipped = await page.evaluate(() => {
    const game = window.game!;
    const hidden = () => game.state.cars[1].effects.some((e) => e.kind === 'stealth');
    game.hold('Mouse0', true);
    for (let i = 0; i < 600 && !hidden(); i++) {
      window.aimAt(1);
      game.step(4, false);
    }
    window.aimAt(1);
    game.step(1);
    return hidden();
  });
  expect(slipped).toBe(true);
  await expect(plate).toBeHidden();
  expect(await page.evaluate(() => window.game!.view.aim.car)).toBe(-1);
  await expect(page.locator('.crosshair')).not.toHaveClass(/enemy|far/);
});

test('[S12] a mine has the colour of its owner, and a shield does not hide the car', async ({ page }) => {
  await openStepped(page);
  const pixels = async (...points: Point[]) => {
    const { viewProjection } = await page.evaluate(() => window.game!.view);
    const spots = points.map((p) => project(viewProjection, p));
    return page.evaluate((list) => {
      window.game!.step(0);
      const canvas = document.querySelector('canvas')!;
      const g = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height }).getContext('2d')!;
      g.drawImage(canvas, 0, 0);
      return list.map(({ x, y }) => [...g.getImageData(((1 + x) / 2) * canvas.width, ((1 - y) / 2) * canvas.height, 1, 1).data].slice(0, 3));
    }, spots);
  };

  await page.keyboard.press('KeyQ');
  await step(page, 60);
  const mine = await page.evaluate(() => {
    const game = window.game!;
    const [m] = game.state.mines;
    game.place(0, m.x, m.z - 9);
    game.step(1);
    return m;
  });
  const [[red, green, blue]] = await pixels([mine.x, mine.y + 0.15, mine.z - 0.4]);
  expect(red).toBeGreaterThan(green + 60); // the first player is orange
  expect(red).toBeGreaterThan(blue + 60);

  // Through the shield the orange lid still stands out from the white tank below it.
  const car = await page.evaluate(() => window.game!.state.cars[0]);
  const contrast = async () => {
    const [tank, lid] = await pixels([car.x, car.y + 2.1, car.z - 1.2], [car.x, car.y + 2.6, car.z - 1.2]);
    return tank[2] - lid[2];
  };
  const shielded = () => page.evaluate(() => window.game!.state.cars[0].effects.some((e) => e.kind === 'invulnerable'));
  const open = await contrast();
  expect(open).toBeGreaterThan(100);
  expect(await shielded()).toBe(false);
  await page.keyboard.press('KeyE');
  await step(page, 20);
  expect(await shielded()).toBe(true);
  expect(await contrast()).toBeGreaterThan(open / 2);
});

test('a car without skills says so', async ({ page }) => {
  await openStepped(page, 'bots=0&car=blender');
  await step(page, 1);
  await expect(page.locator('.skills')).toHaveText('Chưa có skill: chỉ lái và đâm xe');
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await page.keyboard.press('KeyQ');
  await step(page, 60);
  expect(await page.evaluate(() => window.game!.state.nextId)).toBe(1); // neither a shot nor a mine
});
