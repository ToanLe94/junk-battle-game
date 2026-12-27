import { aimAtCar, colours, expect, openMenu, openStepped, pixels, step, test, type Point } from './helpers';

// What is drawn where and for whom is checked in tests/unit/effects.test.ts, and which sound is asked for when in
// tests/unit/sounds.test.ts. Here: does the browser really draw it, in flat steps of light, and does it get the sounds?
// [E9] and so on are criteria in design/systems/effects.md, section 9.

declare global {
  interface Window {
    /** Shader programs the page has asked the graphics card for. */
    linked: number;
  }
}

/**
 * Brown as the heap is, in its light and in its shade: clearly more red than green, and more green than blue. Not the
 * bright orange of the first player, which the rings behind the heap have.
 */
const brown = ([r, g, b]: number[]) => r > g + 25 && g > b + 8 && r > 70 && r < 225;

test('[E9] the guns fire a brown heap, and where it lands the car is brown too', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still');
  await page.evaluate(() => {
    window.game!.place(0, 0, -30);
    window.game!.place(1, 0, 8, 2);
  });
  await aimAtCar(page, 1);
  const bot = await page.evaluate(() => window.game!.state.cars[1]);
  const back = (): Promise<number[][]> => colours(page, [bot.x - 1.3, bot.y + 2.6, bot.z - 1.2], [bot.x + 1.3, bot.y + 0.3, bot.z - 1.2]);
  expect((await back()).filter(brown)).toEqual([]); // the blue car is clean

  await page.mouse.move(640, 360);
  await page.mouse.down();
  await step(page, 1);
  await page.mouse.up();
  // Far enough out to fly where the rules have it, and not yet where the barrel was.
  await step(page, 8);
  const [shot] = await page.evaluate(() => window.game!.state.projectiles);
  expect(shot).toMatchObject({ model: 0, thing: -1 });
  const body: Point[] = [[0, 0.05], [0, 0.25], [0.15, -0.05], [-0.15, -0.05], [0, -0.2], [0.25, -0.25], [-0.25, -0.25]].map(([dx, dy]) => [shot.x + dx, shot.y + dy, shot.z]);
  const seen = await pixels(page, body);
  expect(seen.filter(brown).length, JSON.stringify(seen)).toBeGreaterThanOrEqual(5);
  // Nothing brown beside it: it is a heap, not a streak across the picture.
  for (const spot of await pixels(page, [[shot.x + 1.4, shot.y, shot.z], [shot.x - 1.4, shot.y, shot.z], [shot.x, shot.y + 1.5, shot.z]])) expect(brown(spot)).toBe(false);

  // It lands, and so does the second one. A second later the drops have fallen, and what is brown on the back of the car sticks to it.
  await step(page, 24);
  expect((await page.evaluate(() => window.game!.state.cars[1])).hp).toBe(bot.hp - 10);
  await step(page, 50);
  expect((await back()).filter(brown).length).toBeGreaterThan(25);
  // Another second and the car is clean again.
  await step(page, 70);
  expect((await back()).filter(brown)).toEqual([]);
});

test('[E9] light falls on effects in flat steps: a plunger has a few plain colours, not a gradient', async ({ page }) => {
  await openStepped(page);
  await page.keyboard.press('KeyQ');
  await step(page, 60);
  // From a little to the left, so the car is not in the way.
  const mine = await page.evaluate(() => {
    const game = window.game!;
    const [m] = game.state.mines;
    game.place(0, m.x - 3, m.z - 5);
    game.step(1);
    return m;
  });
  // A band across the rubber cup, which is round: in soft light every pixel of it would be another shade.
  const cup = await colours(page, [mine.x - 0.36, mine.y + 0.2, mine.z - 0.42], [mine.x + 0.36, mine.y + 0.08, mine.z - 0.42]);
  expect(cup.length).toBeGreaterThan(40);
  /** Shades that many pixels share. A pixel belongs to the first shade it is near. */
  const shades: { colour: number[]; count: number }[] = [];
  for (const colour of cup) {
    const like = shades.find((s) => s.colour.every((v, k) => Math.abs(v - colour[k]) < 10));
    if (like) like.count++;
    else shades.push({ colour, count: 1 });
  }
  const plain = shades.filter((s) => s.count >= cup.length * 0.06);
  expect(plain.length, JSON.stringify(shades)).toBeGreaterThanOrEqual(2);
  expect(plain.length, JSON.stringify(shades)).toBeLessThanOrEqual(3);
  // Nearly every pixel is one of those few, and all of them are the orange of the first player.
  expect(plain.reduce((sum, s) => sum + s.count, 0)).toBeGreaterThan(cup.length * 0.85);
  for (const { colour: [r, g, b] } of plain) {
    expect(r).toBeGreaterThan(g + 40);
    expect(r).toBeGreaterThan(b + 40);
  }
});

test('[E10] every skill, an item and a knockout are on screen without anything being built for them in the fight', async ({ page }) => {
  // A shader that is only built when it is first needed leaves its effect out of the picture until it is ready.
  await page.addInitScript(() => {
    const { linkProgram } = WebGL2RenderingContext.prototype;
    window.linked = 0;
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      window.linked++;
      linkProgram.call(this, program);
    };
  });
  await openStepped(page, 'bots=1&mode=still&car=toilet');
  const atStart = await page.evaluate(() => window.linked);
  expect(atStart).toBeGreaterThan(10);
  const seen = await page.evaluate(() => {
    const game = window.game!;
    const heard = new Set<string>();
    /** Draw every other tick: some things are on screen for a few ticks only. */
    const run = (ticks: number) => {
      for (let i = 0; i < ticks; i += 2) game.step(2);
      for (const sound of game.sounds.heard) heard.add(sound);
    };
    const face = () => {
      game.place(0, 0, -20);
      game.place(1, 0, -8, 2);
      window.aimAt(1);
    };
    // The guns, into the car and into the ground.
    face();
    game.hold('Mouse0', true);
    run(24);
    game.hold('Mouse0', false);
    run(44); // until the guns are ready again
    game.look(0, -0.5);
    game.press('Mouse0');
    run(40);
    // A mine under the other car, which then lets go of it.
    game.press('KeyQ');
    run(50);
    const [m] = game.state.mines;
    game.place(1, m.x + 1, m.z, 2);
    run(110);
    // The lid, then down the drain and back up.
    game.press('KeyE');
    run(100);
    game.press('ShiftLeft');
    run(40);
    game.press('ShiftLeft');
    run(50);
    // The chili: a giant toilet into the other car. The pot lid: a golden shield with its mirrors.
    face();
    game.press('KeyT');
    run(32);
    window.aimAt(1);
    game.press('Mouse0');
    run(50);
    game.press('KeyU');
    run(32);
    game.press('KeyE');
    run(40);
    // And the end of the other car.
    face();
    game.hold('Mouse0', true);
    for (let i = 0; i < 60 && game.state.cars[1].alive; i++) {
      if (i % 4 === 0) game.place(1, 0, -8, 2);
      window.aimAt(1);
      run(20);
    }
    game.hold('Mouse0', false);
    run(40);
    return { alive: game.state.cars[1].alive, heard: [...heard].sort() };
  });
  expect(seen.alive).toBe(false);
  // Every sound of the fight was asked for on the way. The car that went to pieces was a Lavabo, which has no sound for that yet.
  expect(seen.heard).toEqual([
    'flush', 'geyser', 'hurl', 'lidOpen', 'lidShut', 'mineArmed', 'mineCatch', 'mineRelease', 'mineSet', 'shot', 'smash', 'splat', 'splatWall',
  ]);
  expect(await page.evaluate(() => window.linked)).toBe(atStart);
});

test('[E9] the tile of the guns shows the heap they fire, and the flame while an item makes it a giant toilet', async ({ page }) => {
  await openStepped(page);
  const tile = page.locator('.skill').first();
  await step(page, 1);
  await expect(tile.locator('svg ellipse')).toHaveCount(3); // its three rings
  await page.keyboard.press('KeyT');
  await step(page, 31);
  await expect(tile).toHaveClass(/boosted/);
  await expect(tile.locator('svg ellipse')).toHaveCount(0);
});

test('[A6] every sound file is read by the browser, and none is missing', async ({ page }) => {
  await openStepped(page);
  // The game does not wait for them, so they may arrive a moment after it.
  await expect.poll(() => page.evaluate(() => window.game!.sounds.ready)).toBe(18);
  const sounds = await page.evaluate(() => window.game!.sounds);
  expect(sounds.missing).toEqual([]);
  expect(sounds.state).toBe('off'); // nobody has clicked yet
});

test('[A7] sound starts with the click that starts the game, and stands still while the menu is open', async ({ page }) => {
  await openMenu(page);
  const state = () => page.evaluate(() => window.game!.sounds.state);
  expect(await state()).toBe('off');
  await page.getByRole('button', { name: 'Bấm để chơi' }).click();
  await expect.poll(state).toBe('running');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Bấm để chơi tiếp' })).toBeVisible();
  await expect.poll(state).toBe('suspended');
  await page.getByRole('button', { name: 'Bấm để chơi tiếp' }).click();
  await expect.poll(state).toBe('running');
});

test('[A7] sound stands still in the menu even if the player goes back there before a single picture was drawn', async ({ page }) => {
  await openMenu(page);
  const state = await page.evaluate(async () => {
    document.querySelector<HTMLButtonElement>('button.play')!.click();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    await new Promise((done) => setTimeout(done, 500)); // the browser takes a moment to start sound, and to stop it
    return window.game!.sounds.state;
  });
  await expect(page.getByRole('button', { name: 'Bấm để chơi tiếp' })).toBeVisible();
  expect(state).toBe('suspended');
});

test('[A8] how loud the game is can be set in the menu, and is still set after a reload', async ({ page }) => {
  await openMenu(page);
  const volume = page.getByLabel('Âm lượng');
  const set = () => page.evaluate(() => window.game!.sounds.volume);
  await expect(volume).toHaveValue('0.7');
  expect(await set()).toBe(0.7);
  await volume.fill('0.25');
  await expect(page.locator('label', { has: volume }).locator('output')).toHaveText('25%');
  expect(await set()).toBe(0.25);
  await page.reload();
  await page.waitForFunction(() => typeof window.game?.step === 'function');
  await expect(page.getByLabel('Âm lượng')).toHaveValue('0.25');
  expect(await set()).toBe(0.25);
});
