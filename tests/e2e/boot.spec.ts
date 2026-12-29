import { expect, frames, openMenu, openStepped, test } from './helpers';

test('starts and draws the arena @boot', async ({ page }) => {
  await openStepped(page, 'bots=9');
  const { colours, drawCalls, cars } = await page.evaluate(() => {
    const game = window.game!;
    game.step(30);
    const small = Object.assign(document.createElement('canvas'), { width: 64, height: 36 }).getContext('2d')!;
    small.drawImage(document.querySelector('canvas')!, 0, 0, 64, 36);
    const { data } = small.getImageData(0, 0, 64, 36);
    const seen = new Set<number>();
    for (let i = 0; i < data.length; i += 4) seen.add(((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4));
    return { colours: seen.size, drawCalls: game.view.drawCalls, cars: game.state.cars.length };
  });
  expect(cars).toBe(10);
  expect(colours).toBeGreaterThan(30); // a blank or one-colour canvas has a handful
  expect(drawCalls).toBeLessThan(60);
});

test('starts in the menu, and the bots wait until the player has read it @boot', async ({ page }) => {
  await openMenu(page, 'bots=9');
  const play = page.getByRole('button', { name: 'Bấm để chơi' });
  await expect(play).toBeVisible();
  expect(await page.evaluate(() => window.game!.scene)).toBe('menu');
  await frames(page, 5);
  expect(await page.evaluate(() => window.game!.state.tick)).toBe(0);
  await play.click();
  await page.waitForFunction(() => window.game!.state.tick > 10);
});

test.describe('when a frame goes wrong', () => {
  test.use({ failing: /out of paint/ });

  test('that is said once, and the match goes on', async ({ page }) => {
    const said: string[] = [];
    page.on('console', (m) => m.type() === 'error' && said.push(m.text()));
    await openMenu(page);
    await page.getByRole('button', { name: 'Bấm để chơi' }).click();
    await page.evaluate(() => {
      const { prototype } = WebGL2RenderingContext;
      const { drawElementsInstanced } = prototype;
      let tubes = 3;
      prototype.drawElementsInstanced = function (...how) {
        if (tubes-- > 0) throw new Error('out of paint');
        prototype.drawElementsInstanced = drawElementsInstanced;
        drawElementsInstanced.apply(this, how);
      };
    });
    const tick = () => page.evaluate(() => window.game!.state.tick);
    await expect.poll(() => said.length).toBe(1);
    const then = await tick();
    await expect.poll(tick).toBeGreaterThan(then + 30);
    expect(said).toHaveLength(1);
  });
});

test('the same seed and the same keys give the same match', async ({ page }) => {
  const play = async (seed: number) => {
    await openStepped(page, 'bots=9', seed);
    return page.evaluate(() => {
      const game = window.game!;
      const script: [key: string, on: boolean, ticks: number][] = [
        ['KeyW', true, 90], ['KeyA', true, 20], ['Space', true, 60], ['Space', false, 40], ['KeyA', false, 150], ['KeyD', true, 240],
      ];
      for (const [key, on, ticks] of script) {
        game.hold(key, on);
        game.step(ticks, false);
      }
      game.look(0.4, -0.1);
      game.press('KeyR');
      game.step(60);
      return JSON.stringify(game.state);
    });
  };
  const first = await play(3);
  expect(await play(3)).toBe(first);
  expect(await play(4)).not.toBe(first);
});

test('the picture follows the size of the window', async ({ page }) => {
  await openStepped(page);
  for (const [width, height] of [[1000, 500], [800, 900]]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction((w) => document.querySelector('canvas')!.width === w, width);
    const { aspect, drawn } = await page.evaluate(() => {
      window.game!.step(1);
      const { width: w, height: h } = document.querySelector('canvas')!;
      return { aspect: window.game!.view.aspect, drawn: w / h };
    });
    expect(aspect).toBeCloseTo(width / height, 2);
    expect(drawn).toBeCloseTo(width / height, 2);
  }
});
