import { expect, openStepped, pixels, test } from './helpers';

// What is in the model files is checked in tests/unit/models.test.ts, and what the game does with their parts in
// tests/unit/carModel.test.ts. Here: does the game draw them?

declare global {
  interface Window {
    /** Shader programs the page has asked the graphics card for. */
    linked: number;
  }
}

test('[M8] Bồn Cầu is drawn from its model: white china, dark tyres, and the light of its player on the ground', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=fight'); // the bot gets the same car
  expect((await page.evaluate(() => window.game!.view)).models).toContain('toilet');
  const cars = await page.evaluate(() => {
    const game = window.game!;
    game.place(0, 24, -22);
    game.place(1, 24, -14);
    game.step(1);
    return game.state.cars;
  });
  expect(cars.map((c) => c.model)).toEqual([0, 0]);
  for (const [car, more, less] of [[cars[0], 0, 2], [cars[1], 2, 0]] as const) {
    // From behind: the back of the tank, the tread of both rear tyres, and the ground right and left of the car.
    const [tank, right, left, ...ground] = await pixels(page, [
      [car.x, car.y + 1.75, car.z - 1.25], [car.x + 0.79, car.y + 0.45, car.z - 1.1], [car.x - 0.79, car.y + 0.45, car.z - 1.1],
      [car.x + 1.5, car.y + 0.02, car.z], [car.x - 1.5, car.y + 0.02, car.z],
    ]);
    expect(Math.min(...tank), `tank of car ${car.id}`).toBeGreaterThan(170);
    for (const tyre of [right, left]) {
      expect(Math.max(...tyre), `tyre of car ${car.id}`).toBeLessThan(130);
      // Rubber is grey with some blue. Without wheels the ground would show there, red in the light of the player's car.
      if (car.id === 0) expect(tyre[2], 'rubber').toBeGreaterThan(tyre[0] + 8);
    }
    // The player is orange, the bot blue.
    for (const spot of ground) expect(spot[more], `light of car ${car.id}`).toBeGreaterThan(spot[less] + 40);
  }
});

test('[M8] a car without a model is still a box in the colour of its player, with the same light under it', async ({ page }) => {
  await openStepped(page, 'bots=0&car=pan');
  expect((await page.evaluate(() => window.game!.view)).models).not.toContain('pan');
  const car = await page.evaluate(() => {
    window.game!.place(0, 24, -22);
    window.game!.step(1);
    return window.game!.state.cars[0];
  });
  const [paint, ...ground] = await pixels(page, [[car.x, car.y + 1, car.z - 1.31], [car.x + 1.7, car.y + 0.02, car.z], [car.x - 1.7, car.y + 0.02, car.z]]);
  expect(paint[0]).toBeGreaterThan(paint[1] + 80); // orange
  expect(paint[0]).toBeGreaterThan(paint[2] + 80);
  for (const spot of ground) expect(spot[0]).toBeGreaterThan(spot[2] + 30);
});

test('[M8] a model car turns white when hit, see-through when it hides and shuts its lid without a shader being built in the fight', async ({ page }) => {
  // A shader that is only built when it is first needed leaves the car out of the picture until it is ready.
  await page.addInitScript(() => {
    const { linkProgram } = WebGL2RenderingContext.prototype;
    window.linked = 0;
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      window.linked++;
      linkProgram.call(this, program);
    };
  });
  await openStepped(page, 'bots=1&mode=fight'); // the bot gets the same car, and shoots back
  const atStart = await page.evaluate(() => window.linked);
  expect(atStart).toBeGreaterThan(10);
  const seen = await page.evaluate(() => {
    const game = window.game!;
    game.place(0, 24, -22);
    game.place(1, 24, -12);
    const has = (kind: string) => game.state.cars[0].effects.some((e) => e.kind === kind);
    /** Draw every tick: a flash is over after five of them. */
    const until = (done: () => boolean, most: number) => {
      for (let i = 0; i < most; i++) {
        game.step(1);
        if (done()) return true;
      }
      return false;
    };
    const { hp } = game.state.cars[1];
    game.hold('Mouse0', true);
    const hit = until(() => (window.aimAt(1), game.state.cars[1].hp < hp), 60);
    game.hold('Mouse0', false);
    until(() => false, 6);
    game.press('ShiftLeft');
    const hidden = until(() => has('stealth'), 6);
    until(() => false, 3);
    game.press('ShiftLeft');
    const back = until(() => !has('stealth'), 30);
    game.step(40, false); // a car that has just come back up cannot do anything for a moment
    game.press('KeyE');
    const shut = until(() => has('invulnerable'), 6);
    until(() => false, 12);
    return { hit, hidden, back, shut };
  });
  expect(seen).toEqual({ hit: true, hidden: true, back: true, shut: true });
  expect(await page.evaluate(() => window.linked)).toBe(atStart);
});

test('[M2] [E11] ten cars in a fight stay in the budget of the picture, and one more model car costs five draw calls', async ({ page }) => {
  await openStepped(page, 'bots=9&mode=fight&items=1'); // six of the ten are Bồn Cầu
  const most = await page.evaluate(() => {
    const game = window.game!;
    const most = { drawCalls: 0, triangles: 0, particles: 0 };
    for (let i = 0; i < 20; i++) {
      game.step(10);
      most.drawCalls = Math.max(most.drawCalls, game.view.drawCalls);
      most.triangles = Math.max(most.triangles, game.view.triangles);
      most.particles = Math.max(most.particles, game.view.particles);
    }
    return most;
  });
  expect(most.drawCalls).toBeLessThanOrEqual(150);
  expect(most.triangles).toBeLessThanOrEqual(300_000);
  // With every effect of the fight on screen: heaps, blots, water. [E11] in design/systems/effects.md.
  expect(most.particles).toBeGreaterThan(20);
  expect(most.particles).toBeLessThanOrEqual(700);

  const drawCalls = async (bots: number) => {
    await openStepped(page, `bots=${bots}&mode=fight`);
    return page.evaluate(() => {
      const game = window.game!;
      game.place(0, 24, -22);
      if (game.state.cars.length > 1) game.place(1, 24, -14);
      game.step(0);
      return game.view.drawCalls;
    });
  };
  // Body, turret, guns, lid and driver. All wheels of all cars of a kind are drawn in one go.
  expect((await drawCalls(1)) - (await drawCalls(0))).toBe(5);
});
