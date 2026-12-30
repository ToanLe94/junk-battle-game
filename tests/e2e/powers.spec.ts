import type { Page } from '@playwright/test';
import { aimAtCar, colours, expect, noLateShaders, openStepped, step, test, watchShaders } from './helpers';

// The rules of the items that are not for one skill are checked in tests/unit/powerItems.test.ts, their looks and sounds in
// powerLooks.test.ts. Here: does a player see them, read what they do, and find out who has just done that to their car?

/** The keys that bring them, their places behind the items and the traps, and what the sign over them says. */
const POWERS = [['KeyP', 9, '0.5s'], ['KeyN', 10, 'Cả sân'], ['KeyM', 11, 'Cả sân']] as const;
const cars = (page: Page) => page.evaluate(() => window.game!.state.cars);
/** An item that is ordered is on the ground after so many ticks, and what it calls comes down so many ticks after that. */
const LANDS = 20;
const COMES = 48;

/** BOT 1 stands where the item comes down, 16 m in front of the player. */
const forTheBot = (page: Page, key: string): Promise<void> => page.evaluate((code) => {
  const game = window.game!;
  game.place(1, 0, -4, 2);
  game.place(0, 0, -4);
  game.press(code); // comes down where the player is now
  game.place(0, 0, -20);
  game.step(20);
}, key);

test('[I40] the keys P N M bring each of the three at once, and all of it is on the picture without a shader that comes too late', async ({ page }) => {
  await watchShaders(page);
  await openStepped(page, 'bots=1&mode=still');
  for (const [key, kind, word] of POWERS) {
    await page.evaluate(() => {
      window.game!.place(1, 5, -4, 2);
      window.game!.place(0, 0, -20);
    });
    await step(page, 1);
    await page.keyboard.press(key);
    await page.evaluate(() => window.game!.place(0, 0, -32)); // it would come down on the car
    await step(page, 40);
    const [item, ...more] = await page.evaluate(() => window.game!.state.items);
    expect([more, item.kind, item.fall]).toEqual([[], kind, 0]);
    const tag = page.locator('.tags > .tag');
    await expect(tag).toHaveClass(kind === 9 ? 'tag' : 'tag all');
    await expect(tag).toHaveText(word);
    await page.keyboard.down('KeyW');
    await page.evaluate(() => { for (let i = 0; i < 200 && window.game!.state.items.length > 0; i++) window.game!.step(1, false); });
    await page.keyboard.up('KeyW');
    const [me, bot] = await cars(page);
    expect(me.effects.map((e) => e.kind).filter((k) => k === 'rapid' || k === 'doom')).toEqual(kind === 9 ? ['rapid'] : []);
    expect(bot.effects.filter((e) => e.kind === 'doom').map((e) => e.amount)).toEqual(kind === 9 ? [] : [kind]);
    for (let i = 0; i < 12; i++) await step(page, 8);
    await expect(tag).toHaveCount(0);
    await step(page, 600);
  }
  await noLateShaders(page);
});

test('[I39] with Hồi Chiêu Liên Tục every skill is back in half a second, and a clock next to the keys says for how much longer', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still');
  await page.evaluate(() => {
    window.game!.place(0, 0, -20);
    window.game!.place(1, 40, 40);
  });
  const clock = page.locator('.clock');
  const waiting = page.locator('.skill.waiting');
  await page.keyboard.press('KeyQ');
  await page.keyboard.press('KeyE');
  await step(page, 150); // the lid is open again by then
  await expect(waiting).toHaveCount(2);
  await expect(clock).toBeHidden();

  await page.keyboard.press('KeyP');
  await step(page, LANDS);
  await expect(page.locator('.toast')).toHaveText('Hồi Chiêu Liên Tục!');
  await expect(page.locator('.tip')).toContainText('Hồi chiêu 0.5 giây, trong 10 giây. ');
  await expect(waiting).toHaveCount(0); // whatever was used before is ready at once
  await expect(clock).toBeVisible();
  await expect(clock).toHaveText('10hồi 0.5s');
  await expect(page.locator('.skills')).toHaveClass(/rapid/);
  await expect(page.locator('.effects')).toContainText('Hồi chiêu liên tục');

  // Three traps in a little more than a second. Without it, that takes a quarter of a minute.
  const { mines } = await page.evaluate(() => {
    const game = window.game!;
    for (let i = 0; i < 3; i++) {
      game.press('KeyQ');
      game.step(31);
    }
    game.step(30);
    return game.state;
  });
  expect(mines.filter((m) => m.owner === 0).length).toBe(4); // and the one from before
  await step(page, 600 - 123 - 100);
  await expect(clock).toHaveText('2hồi 0.5s');
  await step(page, 70);
  await expect(clock).toHaveText('0.5hồi 0.5s');
  await step(page, 30);
  await expect(clock).toBeHidden();
  await expect(page.locator('.skills')).not.toHaveClass(/rapid/);
});

test('[I39] whoever picks up Sét Đánh sees lightning come down on everybody else, all at once', async ({ page }) => {
  await openStepped(page, 'bots=2&mode=still');
  await page.evaluate(() => {
    window.game!.place(0, 0, -20);
    window.game!.place(1, -1.5, -6, 2);
    window.game!.place(2, 5, -2, 2);
  });
  await step(page, 1);
  const before = await cars(page);
  /** How much of the picture above these cars is as light as lightning, from 4 to 8 m over the ground. */
  const light = () => Promise.all([1, 2].map(async (id) => {
    const { x, y, z } = before[id];
    const seen = await colours(page, [x - 1.5, y + 4, z], [x + 1.5, y + 8, z]);
    return seen.filter(([r, g, b]) => r > 235 && g > 225 && b > 120).length / seen.length;
  }));
  expect(await light()).toEqual([0, 0]);
  await page.keyboard.press('KeyN');
  await step(page, LANDS);
  await expect(page.locator('.toast')).toHaveText('Sét Đánh!');
  await expect(page.locator('.tip')).toContainText('20 sát thương mỗi xe. ');
  await expect(page.locator('.feed li')).toHaveText('Bạn nhặt Sét Đánh');
  await step(page, COMES - 1);
  expect((await cars(page)).map((c) => c.hp)).toEqual(before.map((c) => c.hp));
  await expect(page.locator('.words b')).toHaveCount(0);
  await step(page, 3);
  expect((await cars(page)).map((c, i) => before[i].hp - c.hp)).toEqual([0, 20, 20]);
  await expect(page.locator('.words b')).toHaveText('ĐOÀNG!'); // two are struck, but that is one bang
  for (const flash of await light()) expect(flash).toBeGreaterThan(0.005);
  await step(page, 120);
  expect(await light()).toEqual([0, 0]);
});

test('[I39] when a bot picks up Sét Đánh the player reads who it was and what is coming, and a shield in time helps', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still');
  const strike = async (shield: boolean) => {
    await forTheBot(page, 'KeyN');
    if (shield) await page.keyboard.press('KeyE');
    await step(page, 1);
    await expect(page.locator('.effects')).toContainText('Sét sắp đánh 0.8s');
    await step(page, COMES - 1);
  };
  await strike(false);
  await expect(page.locator('.toast')).toHaveText('BOT 1 gọi sét!');
  await expect(page.locator('.feed li')).toHaveText('BOT 1 nhặt Sét Đánh');
  await expect(page.locator('.hp')).toHaveText('80 / 100');
  await expect(page.locator('.effects')).not.toContainText('Sét sắp đánh');
  await strike(true);
  await expect(page.locator('.hp')).toHaveText('80 / 100');
  await step(page, 60);
  for (let i = 0; i < 4; i++) await strike(false);
  expect((await cars(page))[0].alive).toBe(false);
  await expect(page.locator('.hud')).toContainText('BOT 1 gọi sét đánh hạ bạn. ');
  await expect(page.locator('.feed li').first()).toHaveText('BOT 1 hạ Bạnsét đánh');
});

test('[I39] tied up by Trói Chân Tất Cả, the player reads for how long and what still works, and drives on afterwards', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still');
  await forTheBot(page, 'KeyM');
  await expect(page.locator('.toast')).toHaveText('BOT 1 trói cả sân!');
  await expect(page.locator('.feed li')).toHaveText('BOT 1 nhặt Trói Chân Tất Cả');
  await expect(page.locator('.effects')).toContainText('Sắp bị trói');
  await step(page, COMES);
  await expect(page.locator('.toast')).toHaveText('Trói Chân Tất Cả!');
  await expect(page.locator('.tip')).toHaveText('Bị trói 4 giây. Vẫn bắn, đặt bẫy và bật khiên được');
  await expect(page.locator('.effects')).toContainText('Bị trói bánh');
  await expect(page.locator('.hp')).toHaveText('100 / 100');

  await page.keyboard.down('KeyS'); // away from the bot
  await step(page, 120);
  const [held, bot] = await cars(page);
  expect(Math.hypot(held.x, held.z + 20)).toBeLessThan(0.3);
  expect(bot.effects).toEqual([]);
  await aimAtCar(page, 1);
  await page.evaluate(() => window.game!.press('Mouse0'));
  await step(page, 30);
  expect((await cars(page))[1].hp).toBeLessThan(bot.hp);
  await step(page, 150);
  await page.keyboard.up('KeyS');
  const [free] = await cars(page);
  expect(free.effects.map((e) => e.kind)).not.toContain('root');
  expect(free.z).toBeLessThan(held.z - 3);
});

test('[I39] what strikes everybody is named from far away, and the player is told where to turn for it before anything that is nearer', async ({ page }) => {
  await openStepped(page, 'bots=0');
  // Two of them on the ground, both to the south of the player: one for the whole arena far off, one for a skill close by.
  await page.evaluate(() => {
    const game = window.game!;
    for (const [key, x, z] of [['KeyN', 35, -35], ['KeyT', 39, 22]] as const) {
      game.place(0, x, z);
      game.press(key);
      game.step(1, false);
    }
    game.place(0, 35, 35, Math.PI);
    game.step(60);
  });
  expect(await page.evaluate(() => window.game!.state.items.map((i) => i.kind))).toEqual([10, 0]);
  const tags = page.locator('.tags > .tag');
  await expect(tags).toHaveCount(2);
  const all = page.locator('.tags > .tag.all');
  await expect(all).toBeVisible(); // 70 m away
  await expect(all).toHaveText('Cả sân');
  const aside = page.locator('.aside');
  await expect(aside).toBeHidden();
  await page.evaluate(() => { window.game!.look(Math.PI, 0); window.game!.step(1); });
  await expect(aside).toBeVisible();
  await expect(aside).toHaveText('Cả sân');
});
