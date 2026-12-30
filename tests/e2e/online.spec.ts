import type { Browser, Page } from '@playwright/test';
import { expect, ready, test } from './helpers';

// Matches on the real server, the one that hands out the page to these tests.

test.use({ viewport: { width: 720, height: 480 } });

/** The people in the room, as the lobby lists them. */
const people = (page: Page) => page.locator('.seats li:not(.free) b').filter({ hasNotText: 'BOT' });
const room = (page: Page) => page.evaluate(() => window.game!.room);

/**
 * What these tests look at is said in words and numbers. Without a graphics card, painting two matches at a time takes so much
 * of a computer that nothing is on time any more. So the game does everything here except for the painting itself.
 */
const paintNothing = (page: Page) => page.addInitScript(() => {
  for (const paint of ['drawArrays', 'drawArraysInstanced', 'drawElements', 'drawElementsInstanced'] as const) {
    WebGL2RenderingContext.prototype[paint] = () => undefined;
  }
});

async function open(page: Page, name: string, address = '/'): Promise<void> {
  await paintNothing(page);
  await page.goto(address);
  await ready(page);
  await page.getByRole('button', { name: 'Chơi mạng' }).click();
  await page.getByLabel('Tên của bạn').fill(name);
}

/** Another player, with a browser of their own. */
async function somebody(browser: Browser, watch: (page: Page) => void): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  watch(page);
  return page;
}

test('[N9] a friend comes in by the link, both see each other drive, and both names are there', async ({ page, browser, watch }) => {
  await open(page, 'An');
  await page.getByLabel('Số bot trên sân').fill('0');
  await page.getByRole('button', { name: 'Tạo phòng' }).click();
  await expect(people(page)).toHaveText(['An']);
  const { code } = (await room(page))!;
  expect(page.url()).toContain(`room=${code}`);
  await expect(page.getByLabel('Link mời')).toHaveValue(page.url());
  await expect(page.getByLabel('Số bot trên sân')).toBeHidden(); // the rules of this match are the server's

  const friend = await somebody(browser, watch);
  await open(friend, 'Bình', page.url());
  await friend.getByRole('button', { name: `Vào phòng ${code}` }).click();
  await expect(friend.locator('.menu')).toBeHidden();
  await expect(friend.locator('.net')).toContainText(`Phòng ${code}`);
  await expect(people(page)).toHaveText(['An', 'Bình']);

  const them = await friend.evaluate(() => window.game!.me);
  const seen = (id: number) => page.evaluate((i) => window.game!.state.cars[i], id);
  const from = await seen(them);
  await friend.keyboard.down('KeyW');
  await expect.poll(async () => { const c = await seen(them); return Math.hypot(c.x - from.x, c.z - from.z); }).toBeGreaterThan(5);
  await friend.keyboard.up('KeyW');

  await friend.goto('about:blank'); // as when they close the page: their car is gone at once, not after ten seconds
  await expect.poll(async () => (await room(page))!.names.filter(Boolean)).toEqual(['An']);
  await friend.context().close();
  await page.getByRole('button', { name: 'Rời phòng' }).click();
  await expect(page.getByRole('button', { name: 'Chơi nhanh' })).toBeVisible();
  expect(await room(page)).toBeNull();
  expect(page.url()).not.toContain('room=');
});

test('[N9] quick play leads into a match that is going on, and it goes on behind the menu', async ({ page, browser, watch }) => {
  await open(page, 'An');
  await page.getByRole('button', { name: 'Chơi nhanh' }).click();
  await expect(page.locator('.menu')).toBeHidden();
  const other = await somebody(browser, watch);
  await open(other, 'Bình');
  await other.getByRole('button', { name: 'Chơi nhanh' }).click();
  await expect.poll(async () => (await room(other))?.names).toEqual(expect.arrayContaining(['An', 'Bình']));
  expect((await room(other))!.code).toBe((await room(page))!.code);

  await page.keyboard.press('Escape');
  await expect(page.locator('.menu')).toBeVisible();
  const tick = () => page.evaluate(() => window.game!.state.tick);
  const paused = await tick();
  await expect.poll(tick).toBeGreaterThan(paused + 30);

  // It is heard behind the menu too, but not from a tab in the background.
  const sound = () => page.evaluate(() => window.game!.sounds.state);
  const look = (away: boolean) => page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, away);
  await expect.poll(sound).toBe('running');
  await look(true);
  await expect.poll(sound).toBe('suspended');
  await look(false);
  await expect.poll(sound).toBe('running');
  await other.context().close();
});

test.describe('when something is wrong', () => {
  test.use({ failing: /Failed to load resource|ERR_INTERNET_DISCONNECTED|WebSocket/ });

  test('[R14] the code of a room in another arena opens that arena, and from there one goes in', async ({ page, browser, watch }) => {
    await open(page, 'An', '/?arena=jupiter');
    await page.getByRole('button', { name: 'Tạo phòng' }).click();
    await expect(people(page)).toHaveText(['An']);
    const { code } = (await room(page))!;
    expect(new URL(page.url()).searchParams.get('arena')).toBe('jupiter');
    await expect(page.getByLabel('Link mời')).toHaveValue(page.url());

    // This friend was only told the code, and their page has loaded the Moon.
    const friend = await somebody(browser, watch);
    await open(friend, 'Bình');
    await friend.getByLabel('Mã phòng').fill(code);
    await friend.getByRole('button', { name: 'Vào phòng', exact: true }).click();
    await friend.waitForURL((url) => url.searchParams.get('arena') === 'jupiter' && url.searchParams.get('room') === code);
    await ready(friend);
    await friend.getByRole('button', { name: `Vào phòng ${code}` }).click();
    await expect(friend.locator('.menu')).toBeHidden();
    await expect(people(page)).toHaveText(['An', 'Bình']);
    await friend.context().close();
  });

  test('[N9] a code nobody has is answered in words, and the game against bots is still there', async ({ page }) => {
    await open(page, 'An', '/?room=QQQQQ');
    await page.getByRole('button', { name: 'Vào phòng QQQQQ' }).click();
    await expect(page.getByText('Không có phòng nào mang mã này')).toBeVisible();
    await page.getByRole('button', { name: 'Đấu với bot' }).click();
    await page.getByRole('button', { name: 'Vào trận' }).click();
    await expect(page.locator('.menu')).toBeHidden();
    expect(await room(page)).toBeNull();
  });

  test('[N9] without a network the player is told, and it goes on in the same car when it is back', async ({ page }) => {
    await open(page, 'An');
    await page.getByRole('button', { name: 'Chơi nhanh' }).click();
    await expect(page.locator('.menu')).toBeHidden();
    const [me, was] = [await page.evaluate(() => window.game!.me), await room(page)];
    await page.context().setOffline(true);
    await expect(page.getByText('Mất kết nối với server, đang nối lại')).toBeVisible();
    await page.context().setOffline(false);
    await expect(page.getByText('Mất kết nối với server, đang nối lại')).toBeHidden();
    expect(await page.evaluate(() => window.game!.me)).toBe(me);
    expect((await room(page))!.code).toBe(was!.code);
  });
});
