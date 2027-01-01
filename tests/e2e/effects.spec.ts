import type { Page } from '@playwright/test';
import sfx from '../../tools/sfx.json' with { type: 'json' };
import { ICONS } from '../../src/ui/skillIcons';
import { DEG, aimAtCar, colours, drawnFov, expect, noLateShaders, openMenu, openStepped, pixels, step, test, watchShaders, type Point, turnTo } from './helpers';

// What is drawn where and for whom is checked in tests/unit/effects.test.ts, and which sound is asked for when in
// tests/unit/sounds.test.ts. Here: does the browser really draw it, in flat steps of light, and does it get the sounds?
// [E9] and so on are criteria in design/systems/effects.md, section 9.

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
  const clean = (await back()).filter(brown).length; // a Lavabo has some rust

  await page.mouse.move(640, 360);
  await page.mouse.down();
  await step(page, 1);
  await page.mouse.up();
  // Far enough out to fly where the rules have it, and not yet where the barrel was.
  await step(page, 8);
  const [shot] = await page.evaluate(() => window.game!.state.projectiles);
  expect(shot).toMatchObject({ model: 0, thing: -1 });
  const body = await colours(page, [shot.x - 0.28, shot.y + 0.1, shot.z], [shot.x + 0.28, shot.y - 0.3, shot.z]);
  expect(body.length).toBeGreaterThan(80);
  expect(body.filter(brown).length / body.length, 'share of brown').toBeGreaterThan(0.6); // the rest is shine, line and ring
  // Nothing brown beside it: it is a heap, not a streak across the picture.
  for (const spot of await pixels(page, [[shot.x + 1.4, shot.y, shot.z], [shot.x - 1.4, shot.y, shot.z], [shot.x, shot.y + 1.5, shot.z]])) expect(brown(spot)).toBe(false);

  // It lands, and so does the second one. A second later the drops have fallen, and what is brown on the back of the car sticks to it.
  await step(page, 24);
  expect((await page.evaluate(() => window.game!.state.cars[1])).hp).toBe(bot.hp - 10);
  await step(page, 50);
  expect((await back()).filter(brown).length).toBeGreaterThan(clean + 60);
  // Another second and the car is clean again.
  await step(page, 70);
  expect((await back()).filter(brown).length).toBeLessThan(clean + 15);
});

test('[E9] light falls on effects in flat steps: a plunger has a few plain colours, not a gradient', async ({ page }) => {
  await openStepped(page);
  await page.evaluate(() => {
    window.game!.place(0, 0, -36);
    window.aimTo(0, 0, -22);
  });
  await page.keyboard.press('KeyQ');
  await step(page, 100);
  // From a little to the left, so the car is not in the way.
  const mine = await page.evaluate(() => {
    const game = window.game!;
    const [m] = game.state.mines;
    game.place(0, m.x - 3, m.z - 5);
    game.step(1);
    return m;
  });
  // A band across the rubber cup between its two ribs, where it is round and of one colour: in soft light every pixel of it would be
  // another shade.
  const cup = await colours(page, [mine.x - 0.3, mine.y + 0.31, mine.z - 0.4], [mine.x + 0.3, mine.y + 0.2, mine.z - 0.4]);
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

/** What has been laid over a part of the picture: how much of it, and the hues of that on the colour wheel, where 0 is red and 120 green. */
function laidOver(before: number[][], now: number[][]): { share: number; hues: number[] } {
  expect(now.length, 'the camera stands still').toBe(before.length);
  const laid = now.map((c, i) => c.map((v, k) => v - before[i][k])).filter((c) => Math.max(...c) - Math.min(...c) > 40);
  return { share: laid.length / now.length, hues: laid.map(([r, g, b]) => (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) / DEG + 360) % 360) };
}

test('[E17] the aura around a car is red, purple, yellow, orange or green: the colour of the item that made a skill stronger', async ({ page }) => {
  await openStepped(page);
  await page.evaluate(() => window.game!.place(0, 0, -36));
  await step(page, 100); // the camera has come to rest
  const { x, y, z } = await page.evaluate(() => window.game!.state.cars[0]);
  /** Both sides of the car, from its wheels out to the ring and from the ground to its roof. */
  const sides = async () => (await Promise.all([-1, 1].map((side) => colours(page, [x + 1.2 * side, y + 1.8, z], [x + 2.4 * side, y, z])))).flat();
  /** The back of the car, under what an item may put on its roof. The aura passes in front of it. */
  const back = () => colours(page, [x - 0.7, y + 2, z - 1.3], [x + 0.7, y + 0.9, z - 1.3]);
  const clean = { sides: await sides(), back: await back() };
  for (const [item, from, to] of [['KeyT', -20, 20], ['KeyY', 245, 300], ['KeyU', 36, 75], ['KeyI', 95, 165], ['KeyO', 5, 45]] as const) {
    await page.keyboard.press(item);
    await step(page, 130); // it has fallen, and what flew up when the car picked it up is gone
    const { share, hues } = laidOver(clean.sides, await sides());
    expect(share, `${item} burns`).toBeGreaterThan(0.12);
    const right = hues.filter((hue) => (hue > from && hue < to) || (hue - 360 > from && hue - 360 < to)).length;
    expect(right / hues.length, `${item} burns in its colour`).toBeGreaterThan(0.95);
    expect(laidOver(clean.back, await back()).share, `the car shows through ${item}`).toBeLessThan(0.45);
    await step(page, 560);
    expect(laidOver(clean.sides, await sides()).share, `${item} is over`).toBeLessThan(0.01);
  }
});

/** The middle of the picture, where the crosshair is, `reach` to each side: 1 would be up to its upper edge. */
async function middle(page: Page, reach: number): Promise<number[][]> {
  const { camera, yaw, pitch, viewProjection } = await page.evaluate(() => window.game!.view);
  const h = reach * 10 * Math.tan((drawnFov(viewProjection) / 2) * DEG); // 10 m ahead
  const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
  const corner = (side: number): Point => [
    camera.x + 10 * cp * sy + side * h * (cy + sp * sy), camera.y + 10 * sp - side * h * cp, camera.z + 10 * cp * cy + side * h * (sp * cy - sy),
  ];
  return colours(page, corner(-1), corner(1));
}

test('[E18] whoever drives the car sees what the crosshair lies on, even when they look down through all four auras', async ({ page }) => {
  await openStepped(page);
  await page.evaluate(() => {
    window.game!.place(0, 0, -36);
    window.game!.look(0, -1); // as far down as it goes
  });
  await step(page, 100);
  const [near, far] = [await middle(page, 0.035), await middle(page, 0.35)];
  expect(near.length).toBeGreaterThan(400);
  for (const key of ['KeyT', 'KeyY', 'KeyU', 'KeyI']) await page.keyboard.press(key);
  await step(page, 130);
  for (let i = 0; i < 8; i++) {
    expect(laidOver(far, await middle(page, 0.35)).share, 'they burn all around it').toBeGreaterThan(0.05);
    expect(laidOver(near, await middle(page, 0.035)).share, 'and leave it free').toBe(0);
    await step(page, 18);
  }
});

/** A place on the test track with nothing around it for 25 m. The player looks along z from there, and a bot stands that far to the left. */
const OPEN = { x: -16, z: -42 };
/** The player stands in the open with the item of that key, and the other car is out of the way. Returns where, and what is seen there. */
async function inTheOpen(page: Page, car: string, item: string) {
  await openStepped(page, `bots=1&mode=still&car=${car}`);
  await page.evaluate(({ x, z }) => {
    window.game!.place(0, x, z);
    window.game!.place(1, 30, 30);
  }, OPEN);
  await step(page, 100); // the camera has come to rest
  const { x, y, z } = await page.evaluate(() => window.game!.state.cars[0]);
  /** Both sides of the car, from beside its wheels to 3.4 m out, and from the ground to its roof. */
  const sides = async () => (await Promise.all([-1, 1].map((side) => colours(page, [x + 1.4 * side, y + 1.8, z], [x + 3.4 * side, y + 0.3, z])))).flat();
  const clean = { sides: await sides(), middle: await middle(page, 0.035) };
  await page.keyboard.press(item);
  await step(page, 130); // it has fallen, and what flew up when the car picked it up is gone
  const bot = () => page.evaluate(() => {
    const [me, other] = window.game!.state.cars;
    return { far: Math.hypot(other.x - me.x, other.z - me.z), hp: other.hp, grounded: other.grounded };
  });
  /** The other car is put down this far to the left, and the key of the skill is pressed. */
  const begin = (far: number, key: string) => page.evaluate(([far, key, x, z]) => {
    window.game!.place(1, x - far, z, 0);
    window.game!.press(key);
  }, [far, key, OPEN.x, OPEN.z] as const);
  return { sides, clean, bot, begin };
}
/** How much of a part of the picture has been laid over in the colours of water: bright, and more blue than red. */
const watery = (before: number[][], now: number[][]): number =>
  now.filter(([r, g, b], i) => b > 150 && b > r + 12 && Math.max(...[r, g, b].map((v, k) => Math.abs(v - before[i][k]))) > 40).length / now.length;
/** How much of a part of the picture is not what it was. */
const changed = (before: number[][], now: number[][]): number =>
  now.filter((c, i) => Math.max(...c.map((v, k) => Math.abs(v - before[i][k]))) > 30).length / now.length;

test('[E36] with an item the lid of Bồn Cầu is a ball of water: it throws out whoever is near without hurting them, and leaves the crosshair free', async ({ page }) => {
  const { sides, clean, bot, begin } = await inTheOpen(page, 'toilet', 'KeyU');
  expect(watery(clean.sides, await sides()), 'the wind of the item is no water').toBeLessThan(0.02);
  const { hp } = await bot();
  await begin(3.2, 'KeyE');
  await step(page, 30);
  await expect(page.locator('.tip')).toContainText('Khiên Cầu Nước');
  await expect(page.locator('.effects')).toHaveText(/Phản đạn 2\.[45]s\s*Bất tử 2\.[45]s/);
  for (let i = 0; i < 5; i++) {
    expect(watery(clean.sides, await sides()), 'water on both sides of the car').toBeGreaterThan(0.2);
    expect(changed(clean.middle, await middle(page, 0.035)), 'and none of it over the crosshair').toBe(0);
    await step(page, 24);
  }
  // The other car was thrown far out at once, and has not lost anything.
  expect(await page.evaluate(() => window.game!.sounds.heard)).toContain('fling');
  const thrown = await bot();
  expect(thrown.far).toBeGreaterThan(15);
  expect(thrown).toMatchObject({ hp, grounded: true });
  await step(page, 110); // three seconds, and the water that falls
  expect(watery(clean.sides, await sides()), 'it is over').toBeLessThan(0.06);
});

test('[E36] with an item the flush hides Bồn Cầu: its driver reads so, sees the car faded, and goes on shooting and using skills', async ({ page }) => {
  await openStepped(page, 'bots=1&mode=still');
  await page.evaluate(({ x, z }) => {
    window.game!.place(0, x, z);
    window.game!.place(1, x, z + 12, 0);
  }, OPEN);
  await step(page, 100);
  await aimAtCar(page, 1);
  await page.keyboard.press('KeyI');
  await step(page, 130);
  const { x, y, z } = await page.evaluate(() => window.game!.state.cars[0]);
  /** The white tank of the car from behind, and a piece of the floor beside the car. How light they are, 0..255. */
  const tank = () => colours(page, [x - 0.55, y + 2.1, z - 0.9], [x + 0.55, y + 1.3, z - 0.9]);
  const light = (list: number[][]) => list.reduce((sum, [r, g, b]) => sum + (r + g + b) / 3, 0) / list.length;
  const solid = await tank();
  const white = solid.map((c, i) => (Math.min(...c) > 185 ? i : -1)).filter((i) => i >= 0);
  expect(white.length / solid.length).toBeGreaterThan(0.5);
  const floor = light(await colours(page, [x - 4.5, y + 0.02, z - 1], [x - 3, y + 0.02, z + 1]));
  const { hp } = await page.evaluate(() => window.game!.state.cars[1]);
  await page.keyboard.press('ShiftLeft');
  await step(page, 30); // the water that flew up when it went is gone
  await expect(page.locator('.tip')).toContainText('Xả Nước Tàng Hình');
  await expect(page.locator('.effects')).toHaveText(/Tăng tốc 2\.[45]s\s*Tàng hình 2\.[45]s/);
  for (let i = 0; i < 3; i++) {
    const now = await tank();
    const [before, faded] = [light(white.map((k) => solid[k])), light(white.map((k) => now[k]))];
    expect(faded, 'much of the floor shows through it').toBeLessThan(before - 50);
    expect(faded, 'and it is still there').toBeGreaterThan(floor + 4);
    await step(page, 30);
  }
  // Hidden, it shoots, and shuts its lid.
  await page.evaluate(() => {
    const game = window.game!;
    game.hold('Mouse0', true);
    game.press('KeyE');
    game.step(30);
    game.hold('Mouse0', false);
  });
  const [me, other] = await page.evaluate(() => window.game!.state.cars);
  expect(other.hp).toBeLessThan(hp);
  expect(me.effects.map((e) => e.kind).sort()).toEqual(['cloak', 'invulnerable', 'speed']);
  await step(page, 62); // three seconds
  await expect(page.locator('.effects')).not.toContainText('Tàng hình');
  const back = await tank();
  expect(Math.abs(light(white.map((k) => back[k])) - light(white.map((k) => solid[k]))), 'it is as it was').toBeLessThan(6);
});

for (const [name, car, from, to, much] of [['Máy Xay', 'blender', 315, 360, 0.5], ['Máy Giặt', 'washingMachine', 180, 225, 0.3]] as const) test(`[E37] with an item a tornado stands around ${name}: it draws in whoever is near, throws them far out without hurting them, and leaves the crosshair free`, async ({ page }) => {
  const { sides, clean, bot, begin } = await inTheOpen(page, car, 'KeyU');
  /** How much of both sides is laid over in the pink of the smoothie, or the blue of the water. */
  const tinted = async () => {
    const now = await sides();
    return laidOver(clean.sides, now).hues.filter((hue) => hue > from && hue < to).length / now.length;
  };
  expect(await tinted(), 'the wind of the item has another colour').toBeLessThan(0.02);
  const { hp } = await bot();
  await begin(7, 'KeyE');
  await step(page, 8);
  // Still on the ground, and on its way in.
  const drawn = await bot();
  expect(drawn.far).toBeLessThan(6.6);
  expect(drawn.far).toBeGreaterThan(5.3);
  expect(drawn.grounded).toBe(true);
  await step(page, 52);
  await expect(page.locator('.tip')).toContainText('Lốc');
  for (let i = 0; i < 5; i++) {
    expect(await tinted(), 'the tornado on both sides of the car').toBeGreaterThan(much);
    expect(changed(clean.middle, await middle(page, 0.035)), 'and none of it over the crosshair').toBe(0);
    await step(page, 30);
  }
  expect(await page.evaluate(() => window.game!.sounds.heard)).toContain('fling');
  const thrown = await bot();
  expect(thrown.far).toBeGreaterThan(15);
  expect(thrown).toMatchObject({ hp, grounded: true });
  await step(page, 90); // four seconds, and what is left of it in the air
  expect(await tinted(), 'it is over').toBeLessThan(0.02);
});

test('[E35] the giant toilet breaks into a tornado of water with a splash around its foot: narrow in the middle, wide at the top, and soon gone', async ({ page }) => {
  await openStepped(page);
  await page.evaluate(() => window.game!.place(0, 0, -36));
  await step(page, 20);
  await page.keyboard.press('KeyT');
  await step(page, 100); // the item has fallen, and the car has it
  await page.evaluate(() => window.aimTo(0, 0, -18));
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await step(page, 1);
  await page.mouse.up();
  const foot = await page.evaluate(() => {
    const game = window.game!;
    let last = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 90; i++) {
      const [giant] = game.state.projectiles.filter(({ thing }) => thing >= 0);
      if (!giant) break;
      last = { x: giant.x, y: giant.y, z: giant.z };
      game.step(1);
    }
    return last;
  });
  expect(foot.z).toBeGreaterThan(-26);
  /** Parts of the picture around the place where it broke: from its left to its right, and from low to high. */
  const PARTS = {
    splash: [-8, 8, 0.6, 1], waist: [-8, 8, 5, 5.4], top: [-8, 8, 8.7, 9.1],
    // Out here there is only the ring that flies around the top.
    left: [-6.3, -4.9, 9.3, 10.1], right: [4.9, 6.3, 9.3, 10.1],
  };
  const names = Object.keys(PARTS) as (keyof typeof PARTS)[];
  const look = async () => {
    const seen = {} as Record<keyof typeof PARTS, number[][]>;
    for (const name of names) {
      const [left, right, low, high] = PARTS[name];
      seen[name] = await colours(page, [foot.x + left, high, foot.z], [foot.x + right, low, foot.z]);
    }
    return seen;
  };
  await step(page, 14);
  const early = await look();
  await step(page, 26);
  const full = await look();
  await step(page, 160);
  const clean = await look();
  /** How many metres of a part are water that was not there before: bright, and more blue than red even where it foams. */
  const wet = (seen: typeof clean, name: keyof typeof PARTS) => {
    const water = seen[name].filter(([r, g, b], k) => b > 170 && b > r + 12 && Math.max(...[r, g, b].map((v, n) => Math.abs(v - clean[name][k][n]))) > 40);
    return ((PARTS[name][1] - PARTS[name][0]) * water.length) / seen[name].length;
  };
  const [splash, waist, top, left, right] = [wet(early, 'splash'), ...names.slice(1).map((name) => wet(full, name))];
  const said = [splash, waist, top, left, right].map((v) => `${v.toFixed(1)} m`).join(', ');
  expect(splash, said).toBeGreaterThan(4.5);
  expect(waist, said).toBeGreaterThan(1);
  expect(waist, said).toBeLessThan(3);
  expect(top, said).toBeGreaterThan(5);
  expect(Math.min(left, right), said).toBeGreaterThan(0.15);
  await step(page, 30);
  const later = await look();
  for (const name of names) expect(laidOver(clean[name], later[name]).share, `nothing is left of it: ${name}`).toBeLessThan(0.01);
});

test('[E10] every skill, every item and a knockout are on screen without anything being built for them in the fight', async ({ page }) => {
  await watchShaders(page);
  await openStepped(page, 'bots=1&mode=still&car=toilet');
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
    // A mine that flies, lands and arms itself. Then the other car stands on it, and it lets go again.
    window.aimTo(3, 0, -12);
    game.press('Mouse2');
    run(100);
    const [m] = game.state.mines;
    game.place(1, m.x + 1, m.z, 2);
    run(110);
    // The lid, and off on two jets of water.
    game.press('KeyE');
    game.press('ShiftLeft');
    game.hold('KeyW', true);
    run(60);
    game.hold('KeyW', false);
    run(140);
    // Nộ Cấp 1: a giant toilet into the other car. Nộ Cấp 2: six shots at once.
    for (const key of ['KeyT', 'KeyO']) {
      face();
      game.press(key);
      run(32);
      window.aimAt(1);
      game.press('Mouse0');
      run(70);
    }
    // A ball of water that throws the other car off, a flush that nobody else sees, and a giant mine right into the other car.
    for (const [item, key] of [['KeyU', 'KeyE'], ['KeyI', 'ShiftLeft'], ['KeyY', 'KeyQ']]) {
      face();
      game.press(item);
      run(32);
      if (key === 'KeyE') game.place(1, 0, -17, 2);
      window.aimAt(1);
      game.press(key);
      run(40);
    }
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
  // Every sound of the fight was asked for on the way. The car that went to pieces was a Lavabo.
  expect(seen.heard).toEqual([
    'fling', 'flush', 'geyser', 'hurl', 'lavaboWreck', 'lidOpen', 'lidShut', 'mineArmed', 'mineCatch', 'mineRelease', 'mineSet', 'shot', 'smash', 'splat', 'splatWall',
    'toss', 'wash', 'waterFalls', 'whirlBurst',
  ]);
  await noLateShaders(page);
});

/**
 * What each of the others is heard doing with its skills, without an item and with each of them: src/audio/skillSounds.ts says what is
 * what. Three of them run into the other car while they are at it: `fling`.
 */
const HEARD = {
  lavabo: ['waterShot', 'waterHit', 'waterSpray', 'dishes', 'rootLock', 'dishesOff', 'wash', 'waterFalls', 'dash', 'geyser', 'lavaboSmash'],
  pan: ['eggs', 'eggHit', 'eggWall', 'oilSet', 'slip', 'panUp', 'panDown', 'burner', 'spring', 'stomp', 'panSmash', 'fireBlast'],
  choppingBoard: ['knife', 'knifeHit', 'knifeWall', 'boardsDown', 'knivesUp', 'boardsUp', 'knock', 'knivesOut', 'fling', 'boardSmash'],
  refrigerator: ['iceShot', 'iceHit', 'iceWall', 'iceSet', 'slip', 'chill', 'iceTick', 'freeze', 'thaw', 'armorUp', 'iceBurst', 'charge', 'fridgeSmash'],
  washingMachine: ['laundry', 'laundryHit', 'laundryWall', 'soapSet', 'slip', 'bubbled', 'bubblePop', 'spinUp', 'fling', 'washerSmash'],
  microwave: ['zap', 'zapHit', 'zapWall', 'heatUp', 'fireBlast', 'doorUp', 'doorDown', 'guardUp', 'pulse', 'burner', 'microwaveSmash'],
  toaster: ['toast', 'toastHit', 'toastWall', 'butterSet', 'skid', 'crustUp', 'breadBurst', 'crustDown', 'burner', 'spring', 'stomp', 'toasterSmash'],
  riceCooker: ['riceShot', 'riceHit', 'riceWall', 'riceSet', 'stick', 'stuck', 'mineBreak', 'valveBurst', 'steamHit', 'steamUp', 'domeUp', 'vent', 'cookerSmash'],
  blender: ['fruit', 'fruitHit', 'fruitWall', 'whirlUp', 'fruitBurst', 'bladesOut', 'revUp', 'fling', 'blenderSmash'],
};
/** And this comes with all of them: the shot that opens a trap, and a giant thing leaving the gun. */
const ALL = ['toss', 'hurl'];

test.describe('the other nine cars', () => {
  // Some hundred pictures each, drawn without a graphics card. Nobody looks at them: small ones will do.
  test.use({ viewport: { width: 480, height: 270 } });
  test.slow();

  for (const [car, heard] of Object.entries(HEARD)) {
    test(`[E10] and so are the skills of ${car}, with and without an item`, async ({ page }) => {
      await watchShaders(page);
      await openStepped(page, `bots=1&mode=still&car=${car}`);
      const seen = await page.evaluate(() => {
        const game = window.game!;
        const heard = new Set<string>();
        /** Every fourth tick is drawn, or none while nothing new happens. */
        const run = (ticks: number, draw = true) => {
          for (let i = 0; i < ticks; i += 4) {
            game.step(4, draw);
            for (const sound of game.sounds.heard) heard.add(sound);
          }
        };
        const face = (far = 9) => {
          game.place(0, 0, -20);
          game.place(1, 0, -20 + far, 2);
          window.aimAt(1);
        };
        for (const item of [null, 'KeyT', 'KeyO', 'KeyY', 'KeyU', 'KeyI']) {
          if (item) {
            face();
            game.press(item);
            run(32, false);
          }
          // The gun, into the other car and into the ground.
          if (!item || item === 'KeyT' || item === 'KeyO') {
            face();
            game.hold('Mouse0', true);
            run(item === 'KeyO' ? 100 : 28); // the pressure has to rise, or the last volley to leave
            game.hold('Mouse0', false);
            run(84, false); // the slowest gun is ready again after 90 ticks
            if (!item) {
              game.look(-1.2, -0.5);
              game.hold('Mouse0', true);
              run(28);
              game.hold('Mouse0', false);
            }
          }
          // The trap is thrown at the other car and opens under it. That car stands in it, until it lets go or goes off.
          if (!item || item === 'KeyY') {
            face();
            game.press('KeyQ');
            run(28);
            const { x, z } = game.state.pools.find((p) => p.slot === 1)!;
            game.place(0, x - 14, z);
            game.place(1, x + 1, z, 2);
            run(48);
            run(84, false);
            run(60);
          }
          // For the defense, until it is over. The other car stands so close that it touches what goes around the first one.
          if (!item || item === 'KeyU') {
            face(3.6);
            game.press('KeyE');
            for (let i = 0; i < 6; i++) {
              game.place(1, 0, -16.4, 2); // some of them push it away
              run(8);
            }
            run(120, false);
            run(88);
          }
          // And off, into the other car. A trail lies there long enough to be crossed.
          if (!item || item === 'KeyI') {
            face(16);
            game.press('ShiftLeft');
            game.hold('KeyW', true);
            run(90);
            game.hold('KeyW', false);
            run(120, false);
            run(32);
          }
        }
        return [...heard].sort();
      });
      // The other car may go to pieces on the way. It comes back after three seconds.
      expect(seen.filter((sound) => !/wreck$/i.test(sound))).toEqual([...ALL, ...heard].sort());
      await noLateShaders(page);
    });
  }
});

test('[E9] the tile of the guns shows the heap they fire, and something else for the giant toilet and for a cone of shots', async ({ page }) => {
  await openStepped(page);
  const tile = page.locator('.skill').first();
  const drawn = () => tile.locator('svg').first().innerHTML().then((html) => /d="([^"]+)"/.exec(html)![1]);
  const pictures = ['poo', 'giant', 'fan'].map((icon) => /d="([^"]+)"/.exec(ICONS[icon])![1]);
  expect(new Set(pictures).size).toBe(3);
  await step(page, 1);
  expect(await drawn()).toBe(pictures[0]);
  await page.keyboard.press('KeyT');
  await step(page, 31);
  await expect(tile).toHaveClass(/boosted/);
  expect(await drawn()).toBe(pictures[1]);
  await page.keyboard.press('KeyO');
  await step(page, 31);
  expect(await drawn()).toBe(pictures[2]);
});

test('[A6] every sound file is read by the browser, and none is missing', async ({ page }) => {
  await openStepped(page);
  // The game does not wait for them, so they may arrive a moment after it.
  await expect.poll(() => page.evaluate(() => window.game!.sounds.ready)).toBe(sfx.sounds.length);
  const sounds = await page.evaluate(() => window.game!.sounds);
  expect(sounds.missing).toEqual([]);
  expect(sounds.state).toBe('off'); // nobody has clicked yet
});

test('[A7] sound starts with the click that starts the game, and stands still while the menu is open', async ({ page }) => {
  await openMenu(page);
  const state = () => page.evaluate(() => window.game!.sounds.state);
  expect(await state()).toBe('off');
  await page.getByRole('button', { name: 'Vào trận' }).click();
  await expect.poll(state).toBe('running');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Chơi tiếp' })).toBeVisible();
  await expect.poll(state).toBe('suspended');
  await page.getByRole('button', { name: 'Chơi tiếp' }).click();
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
  await expect(page.getByRole('button', { name: 'Chơi tiếp' })).toBeVisible();
  expect(state).toBe('suspended');
});

test('[A7] buttons of the menu click, and its music plays in the menu but not in the match', async ({ page }) => {
  await openMenu(page);
  const menuSounds = () => page.evaluate(() => window.game!.menuSounds);
  expect(await menuSounds()).toMatchObject({ clicks: 0, music: true, state: 'off' }); // asked for, but nobody has clicked yet
  await turnTo(page, 'Cài đặt');
  await expect.poll(menuSounds).toMatchObject({ clicks: 1, music: true, state: 'running', playing: true });
  await expect.poll(async () => (await menuSounds()).time).toBeGreaterThan(0.3); // the file streams and goes on
  await turnTo(page, 'Sảnh');
  await page.getByRole('button', { name: 'Vào trận' }).click();
  await expect.poll(async () => (await menuSounds()).music).toBe(false);
  expect((await menuSounds()).clicks).toBe(3);
  await expect.poll(async () => (await menuSounds()).playing).toBe(false); // once it has faded out
  const stopped = (await menuSounds()).time;
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Chơi tiếp' })).toBeVisible();
  await expect.poll(async () => (await menuSounds()).music).toBe(true);
  await expect.poll(async () => (await menuSounds()).time).toBeGreaterThan(stopped + 0.3); // on from where it was
});

test('[A8] how loud the game is can be set in the menu, and is still set after a reload', async ({ page }) => {
  await openMenu(page);
  await turnTo(page, 'Cài đặt');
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
