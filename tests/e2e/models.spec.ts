import { colours, expect, noLateShaders, openStepped, pixels, test, watchShaders, withoutModel, type Point } from './helpers';

// What is in the model files is checked in tests/unit/models.test.ts, and what the game does with their parts in
// tests/unit/carModel.test.ts. Here: does the game draw them?

for (const [whose, query, id, more, less] of [
  ['of the player', 'bots=0&car=toilet', 0, 0, 2], // orange
  ['of an enemy', 'bots=1&mode=still&car=blender', 1, 2, 0], // the bot gets the next car in the list, and blue
] as const) {
  test(`[M8] the Bồn Cầu ${whose} is drawn from its model: white china, dark tyres, and the light of its player on the ground`, async ({ page }) => {
    await openStepped(page, query);
    expect((await page.evaluate(() => window.game!.view)).models).toContain('toilet');
    const car = await page.evaluate((id) => {
      const game = window.game!;
      if (id > 0) game.place(0, 28, -22); // not in the way
      game.place(id, 24, id > 0 ? -14 : -22);
      game.step(1);
      return game.state.cars[id];
    }, id);
    expect(car.model).toBe(0);
    // From behind: the back of the tank, the tread of both rear tyres, and the ground right and left of the car.
    const [tank, right, left, ...ground] = await pixels(page, [
      [car.x + 0.25, car.y + 1.92, car.z - 1.25], [car.x + 0.79, car.y + 0.45, car.z - 1.1], [car.x - 0.79, car.y + 0.45, car.z - 1.1],
      [car.x + 1.5, car.y + 0.02, car.z], [car.x - 1.5, car.y + 0.02, car.z],
    ]);
    expect(Math.min(...tank), 'tank').toBeGreaterThan(170);
    for (const tyre of [right, left]) {
      expect(Math.max(...tyre), 'tyre').toBeLessThan(130);
      // Rubber is grey with some blue. Without wheels the ground would show there, red in the light of the player's car.
      if (id === 0) expect(tyre[2], 'rubber').toBeGreaterThan(tyre[0] + 8);
    }
    for (const spot of ground) expect(spot[more], 'light').toBeGreaterThan(spot[less] + 40);
  });
}

test('[M8] Lò Nướng Bánh is drawn from its model: glowing thrusters, a grey back, and a crane over the roof', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still&car=microwave'); // the bot gets the next car in the list
  expect((await page.evaluate(() => window.game!.view)).models).toContain('toaster');
  const { x, y, z, model } = await page.evaluate(() => {
    const game = window.game!;
    game.place(0, 28, -22); // not in the way
    game.place(1, 24, -14);
    game.step(1);
    return game.state.cars[1];
  });
  expect(model).toBe(7);
  // From behind. A box would be blue all over, because that is the colour of this player.
  const [left, right, back, column, ...ground] = await pixels(page, [
    [x - 0.3, y + 1.1, z - 1.27], [x + 0.3, y + 1.1, z - 1.27], [x, y + 1.45, z - 1.1], [x, y + 2.1, z - 0.75], [x + 1.6, y + 0.02, z], [x - 1.6, y + 0.02, z],
  ]);
  for (const thruster of [left, right]) {
    expect(thruster[0], 'thruster').toBeGreaterThan(220);
    expect(thruster[0], 'thruster').toBeGreaterThan(thruster[2] + 100);
  }
  expect(Math.min(...back), 'back').toBeGreaterThan(150);
  expect(Math.max(...back) - Math.min(...back), 'back').toBeLessThan(40);
  expect(column[0], 'column of the crane').toBeGreaterThan(column[2] + 10); // warm metal; everything behind it is blue or purple
  for (const spot of ground) expect(spot[2], 'light').toBeGreaterThan(spot[0] + 40);
});

/** What a spot on a car looks like. */
const LOOKS = {
  white: ([r, g, b]: number[]) => Math.min(r, g, b) > 170,
  dark: ([r, g, b]: number[]) => Math.max(r, g, b) < 70,
  icy: ([r, , b]: number[]) => b > r + 60,
  mint: ([r, g, b]: number[]) => g > r + 30 && b > r + 30 && g > 140,
  slate: ([r, g, b]: number[]) => Math.max(r, g, b) < 100 && b > r,
  red: ([r, g, b]: number[]) => r > g + 80 && Math.abs(g - b) < 30,
  purple: ([r, g, b]: number[]) => b > g + 40 && r > g + 20,
  steel: ([r, g, b]: number[]) => Math.min(r, g, b) > 130 && Math.max(r, g, b) - Math.min(r, g, b) < 30,
};

for (const [car, side, spots] of [
  // From behind: how far beside the car its light is on the ground, and then how far to the right and how high, and what is seen
  // there. A box would be orange all over.
  ['lavabo', 1.6, [[-0.6, 1.4, 'white'], [0.6, 1.4, 'white']]], // the bowl
  ['pan', 1.6, [[-0.2, 1.8, 'dark'], [0.2, 1.8, 'dark']]], // the bottom of the pan
  ['choppingBoard', 1.6, [[-0.5, 2.2, 'white'], [0.5, 2.2, 'white']]], // the steel under its bottles
  ['refrigerator', 1.6, [[-0.3, 1.6, 'mint'], [0.3, 1.6, 'mint'], [-0.6, 1.2, 'slate'], [0.6, 1.2, 'slate']]], // the coil on its back, and the ice tanks beside it
  ['washingMachine', 1.6, [[-0.5, 2.2, 'white'], [0.5, 2.2, 'white']]], // its back
  ['microwave', 1.4, [[-0.58, 1.5, 'steel'], [0.58, 1.5, 'steel'], [-0.6, 1.9, 'steel'], [0.6, 1.9, 'steel']]], // the frame around its back window
  ['riceCooker', 1.6, [[-0.6, 2.8, 'white'], [0, 2.8, 'red'], [0.6, 2.8, 'white']]], // the lid
  ['blender', 1.4, [[-0.25, 2, 'icy'], [0.25, 2, 'icy'], [0, 3.2, 'purple']]], // the jar and its lid
] as const) {
  test(`[M8] ${car} is drawn from its model, with the light of its player on the ground`, async ({ page }) => {
    await openStepped(page, `bots=0&car=${car}`);
    expect((await page.evaluate(() => window.game!.view)).models).toContain(car);
    const { x, y, z } = await page.evaluate(() => {
      window.game!.place(0, 24, -22);
      window.game!.step(1);
      return window.game!.state.cars[0];
    });
    const seen = await pixels(page, [...spots.map(([dx, dy]): Point => [x + dx, y + dy, z - 1.35]), [x - side, y + 0.02, z], [x + side, y + 0.02, z]]);
    spots.forEach(([dx, dy, look], i) => expect(LOOKS[look](seen[i]), `${look} at ${dx}, ${dy}: ${seen[i]}`).toBe(true));
    for (const light of seen.slice(-2)) expect(light[0], 'light').toBeGreaterThan(light[2] + 40);
  });
}

test('[M8] the back window of Lò Vi Sóng is glass: the car ahead of it shows through, on both sides of the helmet of its driver', async ({ page }) => {
  await withoutModel(page, 'toaster'); // the bot gets the next car in the list: now a box in the colour of its player, blue
  await openStepped(page, 'bots=1&mode=still&car=microwave');
  const { x, y, z } = await page.evaluate(() => {
    const game = window.game!;
    game.place(0, 24, -22);
    game.place(1, 24, -15);
    game.step(1);
    game.look(0, 0.44); // as far up as the view goes: now it looks along the car and not down into it
    game.step(3);
    return game.state.cars[0];
  });
  // From behind. The pane is a metre behind the middle of the car, and his helmet fills the middle of it.
  const [stripe, above, right, below, left, ...through] = await pixels(page, [
    [x, y + 1.95, z - 0.975], [x - 0.16, y + 1.9, z - 0.975], [x + 0.16, y + 1.9, z - 0.975], [x - 0.2, y + 1.7, z - 0.975], [x + 0.2, y + 1.7, z - 0.975],
    [x - 0.33, y + 1.75, z - 0.975], [x + 0.33, y + 1.75, z - 0.975], [x - 0.36, y + 1.6, z - 0.975], [x + 0.36, y + 1.6, z - 0.975],
  ]);
  // The helmet comes from Bồn Cầu, where it is white and blue: here it has the colours of the design, gold with a grey stripe over the middle.
  for (const gold of [above, right, below, left]) expect(gold[0], `his helmet: ${gold}`).toBeGreaterThan(gold[2] + 30);
  expect(Math.max(...stripe) - Math.min(...stripe), `the stripe on it: ${stripe}`).toBeLessThan(40);
  // A plate with a helmet painted on it was dark there, and so was the inner wall of the cab behind it.
  for (const spot of through) expect(spot[2], `the blue car ahead: ${spot}`).toBeGreaterThan(spot[0] + 60);
});

test('[M8] the windscreen of Tủ Lạnh is glass: a streak of light on it on one side of the driver, the dark of the cab through it on the other, and the driver behind it', async ({ page }) => {
  await openStepped(page, 'bots=0&car=refrigerator');
  const { x, y, z } = await page.evaluate(() => {
    const game = window.game!;
    game.place(0, 24, -22);
    game.step(1);
    game.look(Math.PI, 0); // from the front
    game.step(3);
    return game.state.cars[0];
  });
  // The pane leans back: the higher a spot of it, the further back it is.
  const onPane = (dx: number, dy: number): Point => [x + dx, y + dy, z + 0.72 - (dy - 1.53) * 0.35];
  const [streak, lower, plain, beside] = await pixels(page, [onPane(-0.49, 1.75), onPane(-0.39, 1.68), onPane(0.4, 1.7), onPane(0.45, 1.6)]);
  // Light lies across the glass on one side of the driver, and the dark of the cab shows through it on the other. Without
  // a pane both sides were as dark.
  for (const spot of [streak, lower]) expect(Math.min(...spot), `the streak: ${spot}`).toBeGreaterThan(150);
  for (const spot of [plain, beside]) expect(Math.max(...spot), `clear glass: ${spot}`).toBeLessThan(145);
  // And there he sits, with a face of his own under the blue of his goggles.
  const face = await colours(page, onPane(-0.15, 1.5), onPane(0.15, 1.64));
  expect(face.filter(([r, , b]) => r > 150 && r > b + 25).length, 'skin').toBeGreaterThan(30);
  const goggles = await colours(page, onPane(-0.15, 1.72), onPane(0.15, 1.8));
  expect(goggles.filter(([r, g, b]) => b > 200 && b > r + 60 && g > r + 40).length, 'goggles').toBeGreaterThan(20);
});

test('[M8] a car whose model does not load is a box in the colour of its player, with the same light under it', async ({ page }) => {
  await withoutModel(page, 'riceCooker');
  await openStepped(page, 'bots=0&car=riceCooker');
  expect((await page.evaluate(() => window.game!.view)).models).not.toContain('riceCooker');
  const car = await page.evaluate(() => {
    window.game!.place(0, 24, -22);
    window.game!.step(1);
    return window.game!.state.cars[0];
  });
  const [paint, ...ground] = await pixels(page, [[car.x, car.y + 1, car.z - 1.13], [car.x + 1.5, car.y + 0.02, car.z], [car.x - 1.5, car.y + 0.02, car.z]]);
  expect(paint[0]).toBeGreaterThan(paint[1] + 80); // orange
  expect(paint[0]).toBeGreaterThan(paint[2] + 80);
  for (const spot of ground) expect(spot[0]).toBeGreaterThan(spot[2] + 30);
});

test('[M8] a model car turns white when hit, runs on water and shuts its lid without a shader being built in the fight', async ({ page }) => {
  await watchShaders(page);
  await withoutModel(page, 'pan');
  await openStepped(page, 'bots=2&mode=fight'); // a Lavabo that shoots back, and a Chảo that is made of boxes
  const seen = await page.evaluate(() => {
    const game = window.game!;
    game.place(0, 24, -22);
    game.place(1, 24, -12);
    game.place(2, 28, -12);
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
    const fast = until(() => has('speed'), 6);
    until(() => false, 12);
    game.press('KeyE');
    const shut = until(() => has('invulnerable'), 6);
    until(() => false, 12);
    return { hit, fast, shut };
  });
  expect(seen).toEqual({ hit: true, fast: true, shut: true });
  await noLateShaders(page);
});

test('[M8] glass is ready before the match as well: whoever changes into a car with a window in the middle of it gets no shader built late', async ({ page }) => {
  await watchShaders(page);
  await openStepped(page, 'bots=1&mode=still&car=toilet'); // neither Bồn Cầu nor the Lavabo of the bot has glass
  const seen = await page.evaluate(() => {
    const game = window.game!;
    game.place(0, 24, -22);
    game.place(1, 24, -12);
    game.step(5);
    // Only now is there a pane to draw: the first one of this match.
    game.setCar('refrigerator');
    game.step(2);
    const { model } = game.state.cars[0];
    // All the way round its windscreen, from outside and through the cab.
    for (let i = 0; i < 8; i++) {
      game.look(Math.PI / 4, 0);
      game.step(2);
    }
    // And the same with the back window of the other car that has one, hit until it flashes white.
    game.setCar('microwave');
    game.step(2);
    const { hp } = game.state.cars[1];
    game.hold('Mouse0', true);
    let hit = false;
    for (let i = 0; i < 90 && !hit; i++) {
      window.aimAt(1);
      game.step(1);
      hit = game.state.cars[1].hp < hp;
    }
    game.hold('Mouse0', false);
    game.step(8);
    return { model, now: game.state.cars[0].model, hit, drawCalls: game.view.drawCalls };
  });
  expect(seen).toMatchObject({ model: 4, now: 6, hit: true });
  await noLateShaders(page);
});

test('[M2] [E11] ten cars in a fight among traps from the sky, struck by lightning and tied up, stay in the budget of the picture, and a model car costs one draw call for each part', async ({ page }) => {
  test.slow(); // three matches, drawn without a graphics card
  await openStepped(page, 'bots=9&mode=fight&items=1'); // all ten have a model
  const most = await page.evaluate(() => {
    const game = window.game!;
    const most = { drawCalls: 0, triangles: 0, particles: 0 };
    // The traps from the sky, or the first would only come after 12 s, and what comes down on all others: 36 balls of iron.
    for (const key of ['KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyP', 'KeyN', 'KeyM']) game.press(key);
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

  /** With the player's car and another in the picture, or with the player's car alone. */
  const drawCalls = (car: string, other = false) => page.evaluate(([car, other]) => {
    const game = window.game!;
    game.setCar(car);
    game.place(0, 24, -22);
    game.place(1, 24, other ? -14 : -50); // behind the camera
    game.step(1);
    game.step(0);
    return game.view.drawCalls;
  }, [car, other] as const);
  // A box car is one part.
  await withoutModel(page, 'riceCooker');
  await openStepped(page, 'bots=1&mode=still&car=lavabo');
  const box = (await drawCalls('riceCooker')) - 1;
  await page.unrouteAll();
  await openStepped(page, 'bots=1&mode=still&car=toilet'); // the bot is a Lavabo
  // Bồn Cầu has a lid and a driver as parts of their own, Lavabo three turrets, Máy Giặt a drum and a turret on each shoulder, and Thớt
  // nothing that turns but its knife. The others are a body, a turret and a gun, and Tủ Lạnh and Lò Vi Sóng a pane of glass on top of that.
  for (const [car, parts] of [
    ['toilet', 5], ['lavabo', 7], ['pan', 3], ['choppingBoard', 2], ['refrigerator', 4], ['washingMachine', 6], ['microwave', 4], ['toaster', 3], ['riceCooker', 3], ['blender', 3],
  ] as const) {
    expect((await drawCalls(car)) - box, car).toBe(parts);
  }
  // The wheels of all cars of a kind are drawn in one go: next to a Lavabo, another one costs its other parts and nothing more.
  expect((await drawCalls('lavabo', true)) - (await drawCalls('lavabo'))).toBe(7);
});
