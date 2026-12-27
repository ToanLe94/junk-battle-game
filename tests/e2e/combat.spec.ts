import { aimAtCar, detail, expect, openStepped, pixels, step, test } from './helpers';

// The rules themselves are checked in tests/unit/combat.test.ts. Here: do real keys and the real mouse reach them, and does the page tell the truth?

test('[S10] a bot goes down to guns, shield and trap, with the real mouse and keyboard', async ({ page }) => {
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

  // E: the lid is shut, and the button that is still down goes on firing.
  await page.keyboard.press('KeyE');
  await step(page, 60);
  expect(await effects(0)).toEqual(['invulnerable']);
  expect((await bot()).hp).toBe(full - 30);
  await page.mouse.up();

  // Right button: the trap flies to where the crosshair is, and catches what it runs into.
  await page.mouse.down({ button: 'right' });
  await step(page, 1);
  await page.mouse.up({ button: 'right' });
  expect(await page.evaluate(() => window.game!.state.mines.map((m) => m.flying))).toEqual([true]);
  await step(page, 45);
  expect(await effects(1)).toEqual(['root']);
  expect((await bot()).hp).toBe(full - 38);

  // And the rest with the guns.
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

test('[S10] Shift is speed alone: the guns go on, and the car runs into others instead of through them', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still');
  const cars = () => page.evaluate(() => window.game!.state.cars);
  await page.evaluate(() => {
    window.game!.place(0, 0, -20);
    window.game!.place(1, 0, 0, 2);
  });
  const { hp } = (await cars())[1];
  await aimAtCar(page, 1);
  await page.keyboard.down('KeyW');
  await page.keyboard.press('ShiftLeft');
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await step(page, 18);
  await page.mouse.up();
  const [me, bot] = await cars();
  expect(me.effects.map((e) => e.kind)).toEqual(['speed']);
  expect(bot.hp).toBe(hp - 10);
  const [tank] = await pixels(page, [[me.x + 0.25, me.y + 1.92, me.z - 1.25]]);
  expect(Math.min(...tank)).toBeGreaterThan(170); // white china: a car that runs is there for all to see

  const paces: number[] = [];
  for (let i = 0; i < 12; i++) {
    await step(page, 4);
    const [{ vx, vz }] = await cars();
    paces.push(Math.hypot(vx, vz));
  }
  expect(Math.max(...paces)).toBeGreaterThan(22); // it does 18 by itself
  const [after, hit] = await cars();
  expect(after.z).toBeLessThan(hit.z);
  expect(hit.hp).toBeLessThan(hp - 20); // that was a hard bump
  await page.keyboard.up('KeyW');
  await step(page, 120);
  expect((await cars())[0].effects).toEqual([]);
});

test('[S10] the right button is for the trap: no menu of the browser comes up over the game', async ({ page }) => {
  await openStepped(page);
  const prevented = await page.evaluate(() => ['.game', 'body'].map((at) => {
    const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    (at === '.game' ? document.querySelector('canvas')! : document.body).dispatchEvent(e);
    return e.defaultPrevented;
  }));
  expect(prevented).toEqual([true, true]);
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
  await expect(page.locator('.effects')).toHaveText(/^Bất tử 1\.[34]s$/);
  await expect(page.locator('.blocked')).toHaveCount(0); // everything else still works under the lid
  await step(page, 90);
  await expect(tile(2).locator('b')).toHaveText('16');
  await expect(page.locator('.effects')).toHaveText('');

  await page.keyboard.press('ShiftLeft');
  await step(page, 60);
  await expect(tile(3)).toHaveClass(/running/);
  await expect(page.locator('.effects')).toHaveText(/^Tăng tốc (2\.0|1\.9)s$/);
  await expect(page.locator('.hud')).toHaveClass(/rushing/);
  await expect(page.locator('.blocked')).toHaveCount(0);
  await step(page, 126);
  await expect(page.locator('.hud')).not.toHaveClass(/rushing/);
  await expect(tile(3)).toHaveClass(/waiting/);
  await expect(tile(3).locator('b')).toHaveText('9');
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

test('[S11] an enemy that makes a run for it on water can still be seen and aimed at', async ({ page }) => {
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

  // Shoot at it until it has had enough.
  const running = await page.evaluate(() => {
    const game = window.game!;
    const running = () => game.state.cars[1].slots[3].active > 0;
    game.hold('Mouse0', true);
    for (let i = 0; i < 600 && !running(); i++) {
      window.aimAt(1);
      game.step(4, false);
    }
    game.step(6, false);
    window.aimAt(1);
    game.step(1);
    window.aimAt(1);
    game.step(1);
    return running();
  });
  expect(running).toBe(true);
  await expect(plate).toBeVisible();
  expect(await page.evaluate(() => window.game!.view.aim.car)).toBe(1);
  await expect(page.locator('.crosshair')).toHaveClass(/enemy|far/);
});

test('[S12] a mine has the colour of its owner, and a shield does not hide the car', async ({ page }) => {
  await openStepped(page);
  await page.evaluate(() => {
    window.game!.place(0, 0, -36);
    window.aimTo(0, 0, -22);
  });
  await page.keyboard.press('KeyQ');
  await step(page, 100);
  const mine = await page.evaluate(() => {
    const game = window.game!;
    const [m] = game.state.mines;
    game.place(0, m.x, m.z - 9);
    game.step(1);
    return m;
  });
  expect(mine).toMatchObject({ flying: false, arm: 0 });
  expect(Math.hypot(mine.x, mine.z + 22)).toBeLessThan(0.7); // it came down where the crosshair was
  const [[red, green, blue]] = await pixels(page, [[mine.x, mine.y + 0.15, mine.z - 0.4]]);
  expect(red).toBeGreaterThan(green + 60); // the first player is orange
  expect(red).toBeGreaterThan(blue + 60);

  // Through the shield the back of the car still shows: white tank, black tyres and blue lamps.
  const car = await page.evaluate(() => window.game!.state.cars[0]);
  const back = () => detail(page, [car.x - 1, car.y + 2.3, car.z - 1.25], [car.x + 1, car.y + 0.2, car.z - 1.25]);
  const shielded = () => page.evaluate(() => window.game!.state.cars[0].effects.some((e) => e.kind === 'invulnerable'));
  const open = await back();
  expect(open).toBeGreaterThan(50);
  expect(await shielded()).toBe(false);
  await page.keyboard.press('KeyE');
  await step(page, 20);
  expect(await shielded()).toBe(true);
  expect(await back()).toBeGreaterThan(open * 0.4);
});

test('[S12] the mine of an enemy has the colour of the enemy', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=fight');
  const mine = await page.evaluate(() => {
    const game = window.game!;
    const lying = () => game.state.mines.find((m) => m.owner === 1 && m.arm === 0);
    for (let i = 0; i < 900 && !lying(); i++) game.step(8, false); // most of them hit the car that stands still
    const m = lying()!;
    game.place(1, 24, 40); // out of the picture
    game.place(0, m.x, m.z - 9);
    game.step(1);
    return m;
  });
  const [[red, , blue]] = await pixels(page, [[mine.x, mine.y + 0.15, mine.z - 0.4]]);
  expect(blue).toBeGreaterThan(red + 60); // the second player is blue, whoever looks
});

test('a car without skills says so', async ({ page }) => {
  await openStepped(page, 'bots=0&car=blender');
  await step(page, 1);
  await expect(page.locator('.skills .none')).toBeVisible();
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await page.mouse.down({ button: 'right' });
  await page.keyboard.press('KeyQ');
  await step(page, 60);
  expect(await page.evaluate(() => window.game!.state.nextId)).toBe(1); // neither a shot nor a mine
});
