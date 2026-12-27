import carsJson from '../../data/cars.json' with { type: 'json' };
import { DEG, aimAtCar, drawnFov, expect, openStepped, project, test, type Point } from './helpers';

/** Does the ray from `o` along `d` go through a box standing on the ground? Its own frame: z forward, middle at 0. */
function hitsBox([ox, oy, oz]: Point, [dx, dy, dz]: Point, width: number, height: number, length: number): boolean {
  let near = 0;
  let far = Infinity;
  for (const [o, d, low, high] of [[ox, dx, -width / 2, width / 2], [oy, dy, 0, height], [oz, dz, -length / 2, length / 2]]) {
    if (Math.abs(d) < 1e-9) {
      if (o < low || o > high) return false;
      continue;
    }
    near = Math.max(near, Math.min((low - o) / d, (high - o) / d));
    far = Math.min(far, Math.max((low - o) / d, (high - o) / d));
  }
  return near <= far;
}

test('[16] no car ever blocks its own crosshair, and it hides at most 15 m of road', async ({ page }) => {
  await openStepped(page);
  for (const { id, size } of carsJson.cars) {
    const views = await page.evaluate((car) => {
      const game = window.game!;
      game.setCar(car);
      return [-35, -10, 0, 15].map((pitch) => {
        game.look(0, (pitch * Math.PI) / 180 - game.view.pitch);
        game.step(1);
        return { pitch, car: game.state.cars[0], view: game.view };
      });
    }, id);

    for (const { pitch, car, view } of views) {
      expect(view.pitch / DEG).toBeCloseTo(pitch, 6);
      const { x, y, z } = view.camera;
      const flat = Math.cos(view.pitch);
      const ray: Point = [Math.sin(view.yaw) * flat, Math.sin(view.pitch), Math.cos(view.yaw) * flat];
      // The crosshair is the middle of the picture that was drawn.
      const middle = project(view.viewProjection, [x + 20 * ray[0], y + 20 * ray[1], z + 20 * ray[2]]);
      expect(Math.hypot(middle.x, middle.y)).toBeLessThan(1e-3);

      const sin = Math.sin(car.yaw);
      const cos = Math.cos(car.yaw);
      const local = (wx: number, wz: number): [number, number] => [wx * cos - wz * sin, wx * sin + wz * cos];
      const [ox, oz] = local(x - car.x, z - car.z);
      const [dx, dz] = local(ray[0], ray[2]);
      const { length, width, height } = size;
      expect(hitsBox([ox, y - car.y, oz], [dx, ray[1], dz], width, height, length), `${id} at ${pitch}°`).toBe(false);

      if (pitch !== -10) continue;
      expect(view.aspect).toBeCloseTo(16 / 9, 2);
      let hidden = 0;
      for (const side of [-1, 1]) for (const end of [-1, 1]) for (const h of [0, height]) {
        const lx = (side * width) / 2;
        const lz = (end * length) / 2;
        const on = project(view.viewProjection, [car.x + lx * cos + lz * sin, car.y + h, car.z - lx * sin + lz * cos]);
        expect(Math.abs(on.x), `${id} is on the screen`).toBeLessThan(1);
        expect(Math.abs(on.y), `${id} is on the screen`).toBeLessThan(1);
        // Follow the line of sight over the roof down to the road.
        const above = y - car.y;
        hidden = Math.max(hidden, oz + ((lz - oz) * above) / (above - h));
      }
      expect(hidden, `road hidden by ${id}`).toBeLessThan(15);
    }
  }
});

test('[17] the view is 62° at rest, wider at speed, and still with reduced motion', async ({ page }) => {
  await openStepped(page);
  const fov = async (ticks: number) => {
    const m = await page.evaluate((n) => {
      window.game!.step(n);
      return window.game!.view.viewProjection;
    }, ticks);
    return drawnFov(m);
  };
  expect(await fov(30)).toBeCloseTo(62, 2);
  await page.evaluate(() => window.game!.hold('KeyW', true));
  const fast = await fov(150);
  expect(fast).toBeGreaterThan(64.5); // full speed is 100%; 70° needs 150%
  expect(fast).toBeLessThan(66);
  await page.evaluate(() => window.game!.setReducedMotion(true));
  expect(await fov(1)).toBeCloseTo(62, 2);
});

test('[18] the camera drifts back behind the car after 2 s without the mouse', async ({ page }) => {
  await openStepped(page);
  const r = await page.evaluate(() => {
    const game = window.game!;
    const off = () => ((game.view.yaw - game.state.cars[0].yaw) * 180) / Math.PI;
    game.hold('KeyW', true);
    game.step(60, false);
    game.look(Math.PI / 2, 0);
    game.step(118, false);
    const before = off();
    game.step(92);
    return { before, after: off() };
  });
  expect(r.before).toBeCloseTo(90, 3);
  expect(Math.abs(r.after)).toBeLessThan(5);
});

test('[18] touching the mouse stops that at once', async ({ page }) => {
  await openStepped(page);
  const r = await page.evaluate(() => {
    const game = window.game!;
    game.hold('KeyW', true);
    game.step(60, false);
    const start = game.view.yaw;
    game.look(Math.PI / 2, 0);
    game.step(145, false);
    game.look(0.001, 0);
    const touched = game.view.yaw;
    game.step(60);
    return { moved: start + Math.PI / 2 - touched, drift: game.view.yaw - touched };
  });
  expect(r.moved).toBeGreaterThan(0.1); // it was on its way back
  expect(r.drift).toBe(0);
});

test('the horizon stays level after the picture shakes, wherever the player looks', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still');
  await page.evaluate(() => {
    window.game!.place(0, 0, -20);
    window.game!.place(1, 0, -8);
  });
  await aimAtCar(page, 1);
  // A knockout shakes the picture. The player looks down while it does, as somebody whose car is gone might,
  // then turns and looks up again.
  const views = await page.evaluate(() => {
    const game = window.game!;
    game.hold('Mouse0', true);
    while (game.state.cars[1].hp > 10) game.step(1, false); // drawing all of it would keep the next test waiting for 15 s
    while (game.state.cars[1].alive) game.step(1);
    game.hold('Mouse0', false);
    game.look(0, -1);
    const shaking = Array.from({ length: 12 }, () => {
      game.step(1);
      return game.view;
    });
    game.step(20);
    game.look(1.3, 1.2);
    game.step(1);
    return { shaking, after: game.view };
  });
  /** How far the horizon leans: two points at the height of the camera, side by side across the view. */
  const tilt = ({ camera, yaw, viewProjection }: { camera: { x: number; y: number; z: number }; yaw: number; viewProjection: number[] }) => {
    const across = (side: number): Point => [
      camera.x + 30 * Math.sin(yaw) + side * Math.cos(yaw), camera.y, camera.z + 30 * Math.cos(yaw) - side * Math.sin(yaw),
    ];
    const [left, right] = [-10, 10].map((side) => project(viewProjection, across(side)));
    return Math.abs(left.y - right.y);
  };
  expect(Math.max(...views.shaking.map(tilt))).toBeGreaterThan(0.01); // it does shake
  expect(tilt(views.after)).toBeLessThan(0.002);
});
