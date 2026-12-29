import { expect, openMenu, openStepped, project, test } from './helpers';

test('[15] W reaches 90% of the top speed in 2 s, and D turns right', async ({ page }) => {
  await openStepped(page);
  const r = await page.evaluate(() => {
    const game = window.game!;
    game.hold('KeyW', true);
    game.step(120);
    const before = game.state.cars[0];
    const { viewProjection } = game.view;
    game.hold('KeyD', true);
    game.step(30);
    const after = game.state.cars[0];
    return { speed: Math.hypot(before.vx, before.vz), before, after, viewProjection };
  });
  expect(r.speed).toBeGreaterThan(0.9 * 18);
  // Right as the player sees it, not only in the numbers.
  const at = (c: typeof r.before) => project(r.viewProjection, [c.x, c.y, c.z]).x;
  expect(at(r.before)).toBeCloseTo(0, 1);
  expect(at(r.after)).toBeGreaterThan(at(r.before) + 0.05);
});

test('[19] R frees a car that stands with its back to the wall', async ({ page }) => {
  await openStepped(page);
  const r = await page.evaluate(() => {
    const game = window.game!;
    const me = () => game.state.cars[0];
    game.hold('KeyS', true);
    game.step(180, false);
    game.hold('KeyS', false);
    game.step(30, false);
    const stuck = me();
    game.press('KeyR');
    game.step(36, false);
    const waiting = me();
    game.step(1);
    const freed = me();
    game.hold('KeyW', true);
    game.step(60);
    const { vx, vz } = me();
    return { stuck, waiting, freed, speed: Math.hypot(vx, vz) };
  });
  const fromCentre = (c: typeof r.stuck) => Math.hypot(c.x, c.z);
  expect(fromCentre(r.stuck)).toBeGreaterThan(58); // the wall is at 60 m, the car is 1.3 m wide around its middle
  expect(r.waiting.teleports).toBe(0);
  expect(r.freed.teleports).toBe(1);
  expect(fromCentre(r.freed)).toBeLessThan(fromCentre(r.stuck) - 2.5);
  expect(r.speed).toBeGreaterThan(10);
});

test('[20] losing the window lets go of every key and opens the menu', async ({ page }) => {
  await openStepped(page);
  const r = await page.evaluate(() => {
    const game = window.game!;
    const now = () => ({ speed: Math.hypot(game.state.cars[0].vx, game.state.cars[0].vz), shots: game.state.cars[0].made });
    game.hold('KeyW', true);
    game.hold('Mouse0', true);
    game.step(90, false);
    const before = now();
    window.dispatchEvent(new Event('blur'));
    game.step(150);
    return { before, after: now() };
  });
  expect(r.before.speed).toBeGreaterThan(14);
  expect(r.after.speed).toBeLessThan(1);
  expect(r.before.shots).toBe(4);
  expect(r.after.shots).toBe(4);
  expect(await page.evaluate(() => window.game!.scene)).toBe('menu');

  // Back in the game the car waits for a new key press.
  await page.getByRole('button', { name: 'Bấm để chơi tiếp' }).click();
  const again = await page.evaluate(() => {
    window.game!.step(60);
    return Math.hypot(window.game!.state.cars[0].vx, window.game!.state.cars[0].vz);
  });
  expect(again).toBeLessThan(1);
});

test('the HUD mentions R only when the car does not move under power', async ({ page }) => {
  await openStepped(page);
  const hint = page.getByText('Bấm R để gỡ kẹt');
  await page.evaluate(() => window.game!.step(120));
  await expect(hint).toHaveCount(0); // parked is not stuck
  await page.evaluate(() => {
    window.game!.hold('KeyS', true);
    window.game!.step(300);
  });
  await expect(hint).toBeVisible();
});

test('a gamepad starts the game, drives, steers and looks around', async ({ page }) => {
  await page.addInitScript(() => {
    const pad = {
      connected: true, mapping: 'standard', id: 'test', index: 0, timestamp: 0, axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    Object.assign(window, { pad });
    navigator.getGamepads = () => [null, pad as unknown as Gamepad, null, null];
  });
  const set = (button: number, value: number) =>
    page.evaluate(([b, v]) => {
      Object.assign((window as unknown as { pad: { buttons: object[] } }).pad.buttons[b], { value: v, pressed: v > 0.5 });
    }, [button, value]);
  const axis = (i: number, value: number) =>
    page.evaluate(([a, v]) => { (window as unknown as { pad: { axes: number[] } }).pad.axes[a] = v; }, [i, value]);

  await openMenu(page);
  await set(9, 1); // Start
  await page.waitForFunction(() => window.game!.scene === 'play');
  await set(9, 0);
  await expect(page.locator('.menu')).toBeHidden();

  await set(7, 1); // right trigger
  await page.waitForFunction(() => Math.hypot(window.game!.state.cars[0].vx, window.game!.state.cars[0].vz) > 6);
  const before = await page.evaluate(() => ({ car: window.game!.state.cars[0].yaw, view: window.game!.view.yaw }));
  await axis(0, 1); // left stick to the right
  await page.waitForFunction((yaw) => window.game!.state.cars[0].yaw > yaw + 0.3, before.car);
  await axis(2, -1); // right stick to the left
  await page.waitForFunction((yaw) => window.game!.view.yaw < yaw - 0.3, before.view);

  for (const [button, slot] of [[5, 0], [2, 1], [1, 2]]) {
    await set(button, 1); // right bumper, X and B: gun, trap and defense
    await page.waitForFunction((i) => {
      const { wait, active } = window.game!.state.cars[0].slots[i];
      return wait > 0 || active > 0;
    }, slot);
    await set(button, 0);
  }

  await set(9, 1); // Start again pauses
  await page.waitForFunction(() => window.game!.scene === 'menu');
});
