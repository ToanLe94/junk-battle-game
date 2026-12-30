import type { Locator, Page } from '@playwright/test';
import { KIND_COLORS } from '../../src/render/palette';
import { DEG, aimAtCar, expect, openStepped, pixels, project, step, test, type Point } from './helpers';

// The rules themselves are checked in tests/unit/items.test.ts. Here: can a player see items, pick them up and use them?

const tile = (page: Page, i: number) => page.locator('.skill').nth(i);

/** The skill each kind of item is for, in the order of data/items.json, and the key or the button of the mouse that works it. */
const SLOT_OF = [0, 1, 2, 3, 0];
const KEYS = ['Chuột trái', 'Chuột phải', 'E', 'Shift'];

/** The tile of the guns glows in the colour of the item that has changed them: there are two of those. */
const RED = 'rgb(255, 59, 78)';
const ORANGE = 'rgb(255, 138, 31)';

/** A sign shows what to press: the name of a key, or a picture of the mouse with a name for who cannot see it. */
async function showsKeyOf(sign: Locator, kind: number): Promise<void> {
  const key = KEYS[SLOT_OF[kind]];
  const picture = key.startsWith('Chuột');
  await expect(sign).toHaveText(picture ? '' : key);
  if (picture) await expect(sign.locator('kbd')).toHaveAttribute('aria-label', key);
}

test('[I11] an item falls onto a pad, says which key it is for, and is picked up by driving into it', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still&items=1');
  const item = await page.evaluate(() => {
    const game = window.game!;
    while (game.state.items.length === 0) game.step(1, false);
    const i = game.state.items.find(({ kind }) => kind < 5)!;
    // 12 m in front of it, coming from the middle of the arena
    const r = Math.hypot(i.x, i.z);
    game.place(0, i.x * (1 - 12 / r), i.z * (1 - 12 / r), Math.atan2(i.x, i.z));
    game.step(120);
    return i;
  });
  await expect(page.locator('.tags > .tag')).toHaveCount(0); // announced, but still far up
  // Others came with it, but no two of a kind.
  const tag = page.locator(`.tags > .tag[style*="${KIND_COLORS[item.kind]}"]`);
  const aside = page.locator('.aside');
  await step(page, 65);
  await expect(tag).toBeVisible();
  await showsKeyOf(tag, item.kind);

  // Looking somewhere else, a sign at the side of the picture says which way to turn.
  await expect(aside).toBeHidden();
  for (const [turn, right] of [[-1.5, true], [3, false], [-1.5, null]] as const) {
    await page.evaluate((yaw) => { window.game!.look(yaw, 0); window.game!.step(1); }, turn);
    if (right === null) await expect(aside).toBeHidden();
    else {
      await expect(aside).toBeVisible();
      await showsKeyOf(aside, item.kind);
      expect(await aside.evaluate((e) => e.getBoundingClientRect().left > window.innerWidth / 2)).toBe(right);
    }
  }

  await expect(page.locator('.boosted')).toHaveCount(0);
  await page.keyboard.down('KeyW');
  await step(page, 90); // it may have to climb out of the bowl first
  await page.keyboard.up('KeyW');
  await expect(tile(page, SLOT_OF[item.kind])).toHaveClass(/boosted/);
  await expect(page.locator('.boosted')).toHaveCount(1);
  await expect(tag).toHaveCount(0);
  const slots = await page.evaluate(() => window.game!.state.cars[0].slots);
  expect(slots.map((s) => (s.boost > 0 ? s.kind : -1))).toEqual([0, 1, 2, 3].map((i) => (i === SLOT_OF[item.kind] ? item.kind : -1)));
});

test('[I12] with the chili, the left button throws a giant toilet: it breaks into a whirl that lifts the other car and throws it out', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still');
  await page.evaluate(() => {
    window.game!.place(0, 0, -20);
    window.game!.place(1, 0, -4);
  });
  const bot = () => page.evaluate(() => window.game!.state.cars[1]);
  const { hp, z } = await bot();
  await page.keyboard.press('KeyT');
  await step(page, 31);
  await expect(page.locator('.toast')).toHaveText('Nộ Cấp 1!');
  await expect(page.locator('.tip')).toContainText('Bồn Cầu Khổng Lồ. Vỡ ra thành vòng xoáy: hút mọi xe gần đó vào, cuốn lên rồi hất văng ra');
  await expect(tile(page, 0)).toHaveClass(/boosted/);
  await expect(tile(page, 0).locator('.face')).toHaveCSS('background-color', RED);

  await aimAtCar(page, 1);
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await step(page, 1);
  await page.mouse.up();
  expect(await page.evaluate(() => window.game!.state.projectiles.map((p) => p.thing))).toEqual([0]);
  await step(page, 25);
  expect((await bot()).hp).toBe(hp - 22);
  await expect(page.locator('.words b')).toHaveText('ÀO!');
  // It has broken into a whirl right there, which has the other car: off the ground, and in its middle.
  const [whirl, ...more] = await page.evaluate(() => window.game!.state.pools.map(({ x, z, slot }) => ({ x, z, slot })));
  expect(more).toEqual([]);
  expect(whirl.slot).toBe(0);
  expect(Math.hypot(whirl.x, whirl.z - z)).toBeLessThan(1);
  await step(page, 20);
  const held = await bot();
  expect(held.grounded).toBe(false);
  expect(held.effects.map((e) => e.kind)).toEqual(['launch']);
  expect(Math.hypot(held.x - whirl.x, held.z - whirl.z)).toBeLessThan(2);
  // Then it lets go, and throws the car out. That costs no health.
  await step(page, 70);
  const thrown = await bot();
  expect(await page.evaluate(() => window.game!.state.pools)).toEqual([]);
  expect(Math.hypot(thrown.x - whirl.x, thrown.z - whirl.z)).toBeGreaterThan(8);
  expect(thrown.hp).toBe(hp - 22);

  // The one that takes the last bit is named in the feed.
  await page.evaluate(() => {
    const game = window.game!;
    game.hold('Mouse0', true);
    for (let i = 0; i < 900 && game.state.cars[1].alive; i++) {
      if (i % 200 === 0) game.press('KeyT');
      if (i % 60 === 0) game.place(1, 0, -4); // the water keeps throwing it out of reach
      window.aimAt(1);
      game.step(1, false);
    }
    game.step(1);
  });
  await expect(page.locator('.feed li')).toHaveText('Bạn hạ BOT 1bồn cầu khổng lồ');
});

test('[I17] with the three chilies one click is six heaps in a cone, and the crosshair shows how wide it opens', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still');
  await page.evaluate(() => {
    window.game!.place(0, 0, -20);
    window.game!.place(1, 0, -14, 2);
  });
  const crosshair = page.locator('.crosshair');
  await step(page, 1);
  await expect(crosshair).not.toHaveClass(/spreading/);
  await page.keyboard.press('KeyO');
  await step(page, 31);
  await expect(page.locator('.toast')).toHaveText('Nộ Cấp 2!');
  await expect(page.locator('.tip')).toContainText('Nộ Chùm. Mỗi phát ra cả chùm');
  await expect(tile(page, 0)).toHaveClass(/boosted/);
  await expect(tile(page, 0).locator('.face')).toHaveCSS('background-color', ORANGE);
  await expect(crosshair).toHaveClass(/spreading/);

  // The arcs end where the outermost shots will be when they get as far as what the player aims at. Near by and far off.
  for (const far of [false, true]) {
    if (far) await page.evaluate(() => window.game!.look(0.6, 0.02));
    else await aimAtCar(page, 1);
    await step(page, 60);
    const { aim, viewProjection, car, wide } = await page.evaluate(() => ({
      aim: window.game!.view.aim, viewProjection: window.game!.view.viewProjection, car: window.game!.state.cars[0],
      wide: document.querySelector('.crosshair .cone')!.getBoundingClientRect().width,
    }));
    const from: Point = [car.x, car.y + 3.25, car.z];
    const [dx, dy, dz] = [aim.x - from[0], aim.y - from[1], aim.z - from[2]];
    const share = Math.min(1, 45 / Math.hypot(dx, dy, dz));
    const [flat, yaw] = [Math.hypot(dx, dz) * share, Math.atan2(dx, dz)];
    const [middle, edge] = [0, 12 * DEG].map((turn) =>
      project(viewProjection, [from[0] + flat * Math.sin(yaw + turn), from[1] + dy * share, from[2] + flat * Math.cos(yaw + turn)]));
    const { width } = page.viewportSize()!;
    expect(wide / 2, far ? 'far off' : 'near by').toBeGreaterThan(((edge.x - middle.x) / 2) * width * 0.9);
    expect(wide / 2, far ? 'far off' : 'near by').toBeLessThan(((edge.x - middle.x) / 2) * width * 1.15);
  }

  await aimAtCar(page, 1);
  const { hp } = await page.evaluate(() => window.game!.state.cars[1]);
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await step(page, 1);
  await page.mouse.up();
  expect(await page.evaluate(() => window.game!.state.projectiles.length)).toBe(6);
  await step(page, 12);
  expect((await page.evaluate(() => window.game!.state.cars[1])).hp).toBe(hp - 42); // so close that all six hit, 7 each
  await step(page, 600);
  await expect(crosshair).not.toHaveClass(/spreading/);
  await expect(tile(page, 0)).not.toHaveClass(/boosted/);
});

test('[I12] a giant thing and an item are really that big and that colour on the screen', async ({ page }) => {
  await openStepped(page, 'bots=0&car=toaster');
  await page.evaluate(() => window.game!.place(0, 0, -20));
  await page.keyboard.press('KeyT');
  await step(page, 100);
  await page.evaluate(() => window.game!.press('Mouse0'));
  await step(page, 12);
  const [{ x, y, z }] = await page.evaluate(() => window.game!.state.projectiles);
  // Brown bread, 2.5 m wide.
  for (const [r, , b] of await pixels(page, [[x, y, z], [x - 0.9, y, z], [x + 0.9, y, z]])) expect(r).toBeGreaterThan(b + 50);

  // Another chili, dropped here and looked at from further away
  await page.keyboard.press('KeyT');
  await page.evaluate(() => {
    window.game!.place(0, 0, -32);
    window.game!.step(75);
  });
  const [item] = await page.evaluate(() => window.game!.state.items);
  const seen = await pixels(page, [-0.3, 0, 0.3].flatMap((dx) => [0.9, 1.2, 1.5].map((dy): Point => [item.x + dx, item.y + dy, item.z])));
  expect(seen.filter(([r, g, b]) => r > g + 80 && r > b + 80).length).toBeGreaterThan(2);
});

test('[I13] who changes cars keeps the item, and the tiles show what the new car can do', async ({ page }) => {
  await openStepped(page, 'bots=0&car=riceCooker');
  await page.evaluate(() => window.game!.place(0, 0, -20));
  await page.keyboard.press('KeyY');
  await step(page, 31);
  await expect(page.locator('.skill:visible')).toHaveCount(4);
  await expect(tile(page, 1)).toHaveClass(/boosted/);
  const picture = () => tile(page, 1).locator('.face svg').innerHTML();
  const rice = await picture();
  await page.evaluate(() => window.game!.setCar('blender'));
  await step(page, 1);
  expect(await picture()).not.toBe(rice);
  await expect(tile(page, 1)).toHaveClass(/boosted/);
  await expect(page.locator('.boosted')).toHaveCount(1);
  await page.keyboard.press('KeyQ');
  await step(page, 45); // until its shot has come down
  const { mines, pools } = await page.evaluate(() => window.game!.state);
  expect(mines).toEqual([]);
  expect(pools).toMatchObject([{ model: 9, strong: true }]); // the whirl of a Máy Xay, the stronger one
  await step(page, 600);
  await expect(page.locator('.boosted')).toHaveCount(0);
});

test('[I13] what an enemy has picked up can be read above it', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still');
  await page.evaluate(() => {
    const game = window.game!;
    game.place(1, 0, -4, 2);
    game.place(0, 0, -4);
    game.press('KeyU'); // lands where the player is now
    game.place(0, 0, -20);
    game.step(21);
  });
  expect(await page.evaluate(() => window.game!.state.cars.map((c) => c.slots[2].boost > 0))).toEqual([false, true]);
  await expect(page.locator('.plate').nth(1)).toHaveText('BOT 1 Khiên Vàng', { useInnerText: true });
  await expect(tile(page, 2)).not.toHaveClass(/boosted/);
});
