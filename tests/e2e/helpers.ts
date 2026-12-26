import { expect, test as base, type Page } from '@playwright/test';

/** Like Playwright's own `test`, but any error on the page fails it. */
export const test = base.extend<{ noErrors: void }>({
  noErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      await use();
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** window.game is the canvas element until the game has put its hook there. */
const ready = (page: Page) => page.waitForFunction(() => typeof window.game?.step === 'function');

/** Time stands still until the test calls `step`, and there is no menu. No bots unless asked for. */
export async function openStepped(page: Page, query = 'bots=0', seed = 1): Promise<void> {
  await page.goto(`/?manual=1&seed=${seed}&${query}`);
  await ready(page);
}

/** The game as a player gets it, starting in the menu. */
export async function openMenu(page: Page, query = 'bots=0'): Promise<void> {
  await page.goto(`/?seed=1&${query}`);
  await ready(page);
}

export const DEG = Math.PI / 180;

export type Point = [x: number, y: number, z: number];

/** Where a point lands on the screen: -1..1 both ways, x to the right and y up. */
export function project(m: number[], [x, y, z]: Point): { x: number; y: number } {
  const at = (column: number) => x * m[column] + y * m[4 + column] + z * m[8 + column] + m[12 + column];
  return { x: at(0) / at(3), y: at(1) / at(3) };
}

/** The vertical field of view the picture was really drawn with, in degrees. */
export const drawnFov = (m: number[]): number => (2 * Math.atan(1 / Math.hypot(m[1], m[5], m[9]))) / DEG;
