import type { Page } from '@playwright/test';
import { DEG, colours, expect, noLateShaders, openStepped, pixels, step, test, watchShaders, withoutModel, type Point } from './helpers';

// The arenas as the game draws them. [R6] to [R9], [R12] and [R13]: design/systems/arenas.md, section 7. Whether the models
// agree with the rules is checked in tests/unit/arenaModel.test.ts.

/** With its model the Moon has far more triangles than this, and with the simple shapes far less. */
const MODEL = 80_000;

const place = (page: Page, x: number, z: number, yaw: number, ticks: number) =>
  page.evaluate(([x, z, yaw, ticks]) => {
    const game = window.game!;
    game.place(0, x, z, yaw);
    game.step(ticks);
    return { car: game.state.cars[0], view: game.view };
  }, [x, z, yaw, ticks]);

/** The whole picture, much smaller: red, green and blue of every spot, 0..255. */
const small = (page: Page): Promise<number[][]> =>
  page.evaluate(() => {
    const [width, height] = [160, 90];
    const g = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!;
    g.drawImage(document.querySelector('canvas')!, 0, 0, width, height);
    const { data } = g.getImageData(0, 0, width, height);
    return Array.from({ length: width * height }, (_, i) => [...data.slice(4 * i, 4 * i + 3)]);
  });

test('[R6] a player who changes nothing starts on the Moon', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof window.game?.step === 'function');
  await expect(page.locator('.menu')).toContainText('Mặt Trăng');
  await page.getByRole('button', { name: 'Vào trận' }).click();
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => Math.hypot(window.game!.state.cars[0].vx, window.game!.state.cars[0].vz) > 6);
  expect((await page.evaluate(() => window.game!.view)).triangles).toBeGreaterThan(MODEL);
});

test('[R6] without its model the Moon is drawn in simple shapes, and the cars keep theirs', async ({ page }) => {
  const said: string[] = [];
  page.on('console', (m) => m.text().includes('moon') && said.push(m.text()));
  await page.route('**/moon-*.glb', (route) => route.fulfill({ status: 200, body: 'not a model' }));
  await openStepped(page, 'arena=moon&bots=0');
  expect(said).toHaveLength(1);
  const { car, view } = await place(page, 0, -30, 0, 1);
  expect(view.triangles).toBeLessThan(MODEL);
  expect(view.models).toContain('toilet');
  const [tank] = await pixels(page, [[car.x, car.y + 1.75, car.z - 1.25]]);
  expect(Math.min(...tank)).toBeGreaterThan(170); // white china, not a box in the colour of the player
});

test('[R6] without its model Sao Mộc is drawn in simple shapes: floors, bridges and all that stands on them, but nothing below', async ({ page }) => {
  const said: string[] = [];
  page.on('console', (m) => m.text().includes('jupiter') && said.push(m.text()));
  await page.route('**/jupiter-*.glb', (route) => route.fulfill({ status: 200, body: 'not a model' }));
  await openStepped(page, 'arena=jupiter&bots=0');
  expect(said).toHaveLength(1);
  const { car, view } = await place(page, -4.2, -36.5, 3.5, 20); // on the southern floor
  expect(view.triangles).toBeLessThan(60_000);
  expect(car.y).toBeCloseTo(0, 5);
  const [floor, below] = await pixels(page, [[car.x - 1, 0, car.z - 6], [car.x + 40, -30, car.z - 40]]);
  expect(floor).not.toEqual(below);
});

test('[R6] without its model Đảo Dung Nham is drawn in simple shapes: the land, lava that looks like lava, and nothing beyond the edge', async ({ page }) => {
  const said: string[] = [];
  page.on('console', (m) => m.text().includes('mix') && said.push(m.text()));
  await page.route('**/mix-*.glb', (route) => route.fulfill({ status: 200, body: 'not a model' }));
  await openStepped(page, 'arena=mix&bots=0');
  expect(said).toHaveLength(1);
  const { view } = await place(page, 1.5, 44, 180 * DEG, 20); // in the northern river
  expect(view.triangles).toBeLessThan(100_000); // one square of ground for each metre, and that is a lot of ground
  const [[red, green, blue]] = await pixels(page, [[1.5, -2, 36]]);
  expect(red).toBeGreaterThan(150);
  expect(red - blue).toBeGreaterThan(80);
  expect(red - green).toBeGreaterThan(40);
});

test('[R6] without its model Vệ tinh Băng is drawn in simple shapes: the snow, and pits in it that hold no lava', async ({ page }) => {
  const said: string[] = [];
  page.on('console', (m) => m.text().includes('ice') && said.push(m.text()));
  await page.route('**/ice-*.glb', (route) => route.fulfill({ status: 200, body: 'not a model' }));
  await openStepped(page, 'arena=ice&bots=0');
  expect(said).toHaveLength(1);
  const { car, view } = await place(page, -18, 2, 0, 20); // in the western pit
  expect(car.y).toBeCloseTo(-2.4, 5);
  expect(view.triangles).toBeLessThan(MODEL);
  const [[red, , blue]] = await pixels(page, [[-20, -2.4, 6]]); // to the left of the car, on the floor
  expect(red - blue).toBeLessThan(10); // grey: lava would be red
});

test('[R19] whoever is down in a pit of Vệ tinh Băng loses nothing there, sees the way out, and drives up it', async ({ page }) => {
  await openStepped(page, 'arena=ice&bots=0');
  const { car } = await place(page, -18, 0, 0, 20);
  expect(car.y).toBeCloseTo(-2.4, 5);
  // Not one colour all over the picture: that would be the inside of a wall.
  const count = new Map<string, number>();
  for (const colour of await small(page)) count.set(`${colour.map((c) => c >> 3)}`, (count.get(`${colour.map((c) => c >> 3)}`) ?? 0) + 1);
  expect(Math.max(...count.values()) / (160 * 90)).toBeLessThan(0.35);
  const out = await page.evaluate(() => {
    const game = window.game!;
    game.hold('KeyW', true);
    game.step(150);
    game.hold('KeyW', false);
    return game.state.cars[0];
  });
  expect(out).toMatchObject({ alive: true, hp: car.hp });
  expect(out.z).toBeGreaterThan(16);
  expect(out.y).toBeGreaterThan(-0.1);
  await expect(page.locator('.hud')).not.toContainText('Tìm bờ thoải'); // that is for lava
});

test('[R22] a crystal of Vệ tinh Băng cracks under fire and breaks: one looks and shoots through where it was', async ({ page }) => {
  await openStepped(page, 'arena=ice&bots=0');
  const { car } = await place(page, 5, -38.5, -82 * DEG, 30); // 3 m in front of the edge of the one in the south
  const away = await page.evaluate(() => window.game!.state.crystals.map((c) => c.hp));
  const look = () => page.evaluate(() => { window.aimTo(2.2, 1.6, -37); window.game!.step(1); });
  await look();
  const spots: Point[] = [[2.6, 2.6, -37], [1.6, 4.2, -37.2], [2.4, 5.2, -37]];
  const whole = await pixels(page, spots);
  const fire = (until: number) => page.evaluate((until) => {
    const game = window.game!;
    game.hold('Mouse0', true);
    for (let i = 0; i < 1200 && game.state.crystals[2].hp > until; i++) game.step(1, false);
    game.hold('Mouse0', false);
    game.step(1);
    return game.state.crystals.map((c) => c.hp);
  }, until);
  const worn = await fire(0.3 * away[2]);
  expect(worn[2]).toBeGreaterThan(0);
  expect(worn[2]).toBeLessThan(0.3 * away[2]);
  const left = await fire(0);
  expect(left.map((hp, i) => hp === away[i])).toEqual(away.map((_, i) => i !== 2)); // that one, and no other
  await page.evaluate(() => window.game!.step(150)); // until the splinters are gone
  await look();
  const gone = await pixels(page, spots);
  for (const [i, colour] of gone.entries()) expect(Math.max(...colour.map((v, k) => Math.abs(v - whole[i][k]))), `${spots[i]}: ${whole[i]} → ${colour}`).toBeGreaterThan(25);
  // And there is a way through.
  const through = await page.evaluate(() => {
    const game = window.game!;
    game.hold('KeyW', true);
    game.step(90);
    game.hold('KeyW', false);
    return game.state.cars[0];
  });
  expect(through.x).toBeLessThan(car.x - 7);
});

test('[R21] on the slick ice of Vệ tinh Băng the brakes hardly help, and everybody can see where it is', async ({ page }) => {
  await openStepped(page, 'arena=ice&bots=0');
  const stop = (x: number, z: number, yaw: number) => page.evaluate(([x, z, yaw]) => {
    const game = window.game!;
    game.place(0, x, z, yaw);
    game.step(20);
    game.hold('KeyW', true);
    while (Math.hypot(game.state.cars[0].vx, game.state.cars[0].vz) < 8) game.step(1, false);
    game.hold('KeyW', false);
    const from = game.state.cars[0];
    game.hold('KeyS', true);
    while (Math.hypot(game.state.cars[0].vx, game.state.cars[0].vz) > 1) game.step(1, false);
    game.hold('KeyS', false);
    game.step(1);
    const to = game.state.cars[0];
    return Math.hypot(to.x - from.x, to.z - from.z);
  }, [x, z, yaw] as const);
  const [road, ice] = [await stop(-30, -18, 86 * DEG), await stop(-21, -17.8, 86 * DEG)];
  expect(ice).toBeGreaterThan(1.8 * road);
  // A patch is darker and bluer than the snow beside it.
  await place(page, -24, -19, 80 * DEG, 20);
  const [patch, snow] = await pixels(page, [[-14.5, 0, -18.5], [-15, 0, -12.2]]);
  expect(snow[0] - patch[0], `${patch} against ${snow}`).toBeGreaterThan(35);
});

test('[R17] a car in the lava burns: it loses health, everybody sees the fire, and the lava flows', async ({ page }) => {
  await openStepped(page, 'arena=mix&bots=0');
  const { car } = await place(page, 1.5, 44, 180 * DEG, 60);
  expect(car.y).toBeCloseTo(-2, 5);
  const { hp } = car;
  const [before] = [await small(page)];
  const later = await page.evaluate(() => {
    window.game!.step(180);
    return window.game!.state.cars[0];
  });
  expect(later.alive).toBe(true);
  expect(hp - later.hp).toBeGreaterThan(0.25 * hp);
  await expect(page.locator('.hud')).toContainText('Tìm bờ thoải');
  const now = await small(page);
  const moved = now.filter((spot, i) => spot.some((v, k) => Math.abs(v - before[i][k]) > 25)).length / now.length;
  expect(moved).toBeGreaterThan(0.03);
});

for (const [arena, name, x, z, yaw] of [
  ['moon', 'the Moon', -15.9, 25.4, 2.58], // under a bridge, which fades
  ['jupiter', 'Sao Mộc', 15.5, 39.5, 162 * DEG], // behind crates that do
  ['mix', 'Đảo Dung Nham', 12.8, 33.5, 150 * DEG], // a bridge, a river and half of the map in front of it
  ['ice', 'Vệ tinh Băng', -22, -40, 30 * DEG], // behind crystals, which fade, and all of the map in front of it
] as const) {
  test(`[R7] ten cars in a fight on ${name} stay in the budget of the picture, and no shader is built on the way`, async ({ page }) => {
    await watchShaders(page);
    await openStepped(page, `arena=${arena}&bots=9&mode=fight&items=1`);
    const most = await page.evaluate(([x, z, yaw]) => {
      const game = window.game!;
      const most = { drawCalls: 0, triangles: 0 };
      const look = () => {
        most.drawCalls = Math.max(most.drawCalls, game.view.drawCalls);
        most.triangles = Math.max(most.triangles, game.view.triangles);
      };
      for (let i = 0; i < 12; i++) {
        game.step(20);
        look();
      }
      game.place(0, x, z, yaw);
      for (let i = 0; i < 4; i++) {
        game.step(4);
        look();
      }
      return most;
    }, [x, z, yaw]);
    expect(most.drawCalls).toBeLessThanOrEqual(150);
    expect(most.triangles).toBeGreaterThan(MODEL);
    expect(most.triangles).toBeLessThanOrEqual(300_000);
    await noLateShaders(page);
  });
}

test('[R13] whoever drives off an edge of Sao Mộc sees themselves fall, is out, and comes back on a floor', async ({ page }) => {
  await watchShaders(page);
  await openStepped(page, 'arena=jupiter&bots=1&mode=still');
  // Another car first, right in front of this one. It leaves a light in its own colour over the edge.
  await page.evaluate(() => {
    const game = window.game!;
    game.place(0, -24.6, 39, 2.9);
    game.place(1, -18.9, 51.8);
    game.step(120);
  });
  await expect(page.locator('.hud')).toContainText('BOT 1 rơi khỏi sân');
  await step(page, 60);

  const { car } = await place(page, -18.9, 51.8, 0, 1);
  const seen = async () => page.evaluate(() => ({ car: window.game!.state.cars[0], pitch: window.game!.view.pitch }));
  await step(page, 60);
  const down = await seen();
  expect(down.car.y).toBeLessThan(car.y - 5);
  expect(down.car.alive).toBe(true);
  expect(down.pitch).toBeLessThan(-60 * DEG); // it looks down after the car
  await step(page, 40);
  expect((await seen()).car).toMatchObject({ alive: false, hp: 0 });
  await expect(page.locator('.hud')).toContainText('Bạn rơi khỏi sân');

  await step(page, 260);
  const back = await seen();
  expect(back.car).toMatchObject({ alive: true, grounded: true });
  expect(back.car.y).toBeGreaterThanOrEqual(0);
  expect(back.pitch).toBeGreaterThan(-36 * DEG);
  await noLateShaders(page);
});

test('[R8] what stands between the camera and the car fades until the car can be seen through it', async ({ page }) => {
  await withoutModel(page, 'riceCooker');
  await openStepped(page, 'arena=moon&bots=0&car=riceCooker'); // a box in the colour of its player: orange
  for (const [what, x, z, yaw, before] of [
    ['bridge', -15.9, 25.4, 2.58, 0.35], // the edge of the deck and a post are in front of it
    ['toaster', -18.7, -30.6, 245 * DEG, 0.01], // the camera looks over it, and all of the car is behind it
  ] as const) {
    /** How much of the place where the car stands on the screen is orange, some time after it came there. */
    const orange = async (ticks: number) => {
      const { car } = await place(page, x, z, yaw, ticks);
      const corner = (side: number, y: number): Point => [car.x + side * Math.cos(yaw), car.y + y, car.z - side * Math.sin(yaw)];
      const seen = await colours(page, corner(-1, 0.4), corner(1, 2.6));
      return seen.filter(([red, , blue]) => red - blue > 45).length / seen.length;
    };
    expect(await orange(0), what).toBeLessThan(before);
    expect(await orange(20), what).toBeGreaterThan(0.5);
  }
});

test('[R8] a pillar of the test track fades too, and the shaders for that are ready', async ({ page }) => {
  await watchShaders(page);
  await openStepped(page);
  const { x, y, z } = await page.evaluate(() => {
    const game = window.game!;
    game.place(0, 0, -20); // when it looks to the right from here, the camera is behind a pillar
    game.look(Math.PI / 2, 0);
    return game.state.cars[0];
  });
  /** How much of the place where the car stands on the screen is white china. */
  const china = async () => {
    const seen = await colours(page, [x, y + 0.6, z + 1.2], [x, y + 2, z - 1.2]);
    return seen.filter((colour) => Math.min(...colour) > 150).length / seen.length;
  };
  expect(await china()).toBeLessThan(0.02);
  await step(page, 20);
  expect(await china()).toBeGreaterThan(0.2);
  await noLateShaders(page);
});

test('[R8] with its back to something big a car sees the arena, and not the inside of that thing', async ({ page }) => {
  await openStepped(page, 'arena=moon&bots=0&glow=0');
  for (const [what, x, z, bearing] of [
    ['door of the fridge', 5, -2, 141], ['fridge', 1.3, 8.1, 345], ['fridge', -2.1, 2.4, 255], ['fridge', 7.2, 4.9, 75],
    ['toaster', -8.3, -31, 172], ['toaster', -9.6, -21.7, 352], ['toaster', -16.9, -27.5, 262],
    ['washer', -22.9, -14.5, 158], ['washer', -27.1, -4, 338], ['washer', -19.8, -7.1, 68],
    ['post of the fence', 1.2, 58.6, 181], ['post of the fence', 17, 56.1, 197],
  ] as const) {
    await place(page, x, z, bearing * DEG, 20);
    // In there everything has one colour. The sky has one as well, but that is no harm.
    const count = new Map<string, number>();
    for (const colour of await small(page)) {
      if (Math.max(...colour) < 32) continue;
      const about = `${colour.map((c) => c >> 3)}`;
      count.set(about, (count.get(about) ?? 0) + 1);
    }
    expect(Math.max(...count.values()) / (160 * 90), `${what}, looking ${bearing}°`).toBeLessThan(0.35);
  }
});

test('[R9] lamps and neon tubes light up the air around them and nothing else, unless that is switched off', async ({ page }) => {
  const bright = async (): Promise<number[]> => (await small(page)).map(([red, green, blue]) => (red + green + blue) / 3);
  /** How bright each spot is: right in front of the fence, and behind the fridge, which has a lamp inside. */
  const pictures = async (glow: number) => {
    await openStepped(page, `arena=moon&bots=0&glow=${glow}`);
    await place(page, 13, 44, 0.3, 1);
    const fence = await bright();
    await place(page, -0.9, 15.1, 165 * DEG, 20);
    return { fence, fridge: await bright() };
  };
  const off = await pictures(0);
  const on = await pictures(1);
  const more = on.fence.map((v, i) => v - off.fence[i]);
  const share = (test: (more: number) => boolean) => more.filter(test).length / more.length;
  expect(share((v) => v > 12)).toBeGreaterThan(0.03);
  expect(share((v) => Math.abs(v) < 5)).toBeGreaterThan(0.4);
  expect(share((v) => v < -5)).toBeLessThan(0.002);

  // In the middle of the back of the fridge there is nothing of its own lamp, nor of the fence on the other side.
  const back = on.fridge.map((v, i) => v - off.fridge[i]).filter((_, i) => i % 160 >= 66 && i % 160 < 80 && i >= 30 * 160 && i < 46 * 160);
  expect(back).toHaveLength(14 * 16);
  expect(Math.max(...back)).toBeLessThan(8);
});

for (const [arena, colour, x, z, yaw, least] of [
  ['moon', [23, 26, 38], -9.6, -21.7, 352 * DEG, 0.004], // blocks, crates, the washer and the fridge: 0.8%, and 0.1% without ink, for a few other things are as dark
  ['jupiter', [26, 17, 11], 14, 28, 0, 0.0015], // crates on the northern floor: 0.28%, and 0.01% without
  ['mix', [20, 22, 32], 20, -40, 20 * DEG, 0.004], // 0.78%, and 0.13% without: with much sky in the picture more is as dark
  ['ice', [16, 28, 43], 30, -6, 20 * DEG, 0.006], // the washer and crates: 1.25%, and 0.31% without
] as const) test(`[R12] what stands in the arena has a line of ink around it: ${arena}`, async ({ page }) => {
  await openStepped(page, `arena=${arena}&bots=0&glow=0`);
  await place(page, x, z, yaw, 20);
  const ink = await page.evaluate(([red, green, blue]) => {
    const canvas = document.querySelector('canvas')!;
    const { width, height } = canvas;
    const g = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!;
    g.drawImage(canvas, 0, 0);
    const { data } = g.getImageData(0, 0, width, height);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (Math.hypot(data[i] - red, data[i + 1] - green, data[i + 2] - blue) < 7) count++;
    return count / (width * height);
  }, colour);
  expect(ink).toBeGreaterThan(least);
  expect(ink).toBeLessThan(0.03);
});
