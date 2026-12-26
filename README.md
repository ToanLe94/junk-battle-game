# junk-battle-game
A fast-paced multiplayer car battle game that fight in a 3D arena using unique car skills, deadly weapons, and special power-ups. Featuring colorful cartoon visuals and anime-inspired shaders.

## Run it

Needs Node 22.12+ (or 24) and a desktop browser with WebGL 2.

```bash
npm install
npm run dev        # http://localhost:5173, with the tuning panel and a frame counter
npm run build      # type-check and build into dist/
npm run preview    # serve dist/ on http://localhost:4173
```

Milestone 2 is a test track for driving and fighting: ten cars, health, ramming, and up to nine bots that stand still, drive
around or hit back. Only Bồn Cầu (the toilet) has its four skills so far; the other cars drive and ram. There are no rounds
and no network play yet.

| Key | Gamepad | |
| --- | --- | --- |
| `W` `S` | RT, LT | Gas; brake and reverse |
| `A` `D` | Left stick | Steer |
| `Space` | A | Drift. Let go when the smoke changes colour to get a boost |
| Mouse | Right stick | Look and aim |
| Left button | RB | Attack. Hold to keep shooting |
| `Q` | X | Trap: drop a mine behind the car |
| `E` | B | Defense: nothing can hurt you for a moment, but you cannot shoot |
| `Shift` | Y | Move: hide and drive fast, press again to come back |
| `R` | D-pad down | Unstick a car that stands still |
| `1` to `0` | | Switch to another car |
| `Esc` | Start | Pause and open the menu |

## Test it

```bash
npm run test:unit                  # the rules, in Node
npx playwright install chromium    # once
npm run test:e2e                   # the built game in a browser, drawn in software
npm run smoke                      # only: does it start?
```

## Where things are

| Folder | |
| --- | --- |
| `design/` | The game brief, system docs and reviews (Vietnamese) |
| `data/` | Every tuning number, as `{ value, min, max, step, label }` |
| `src/game/` | The simulation: plain TypeScript, no Babylon, same seed and input give the same result |
| `src/render/`, `src/ui/` | Drawing, camera, HUD and menu. They read the simulation and never change it |
| `tests/` | Vitest (`unit/`) and Playwright (`e2e/`, which drives the game through `window.game`, see `src/hook.ts`) |

To tune by feel, open the tuning panel from the menu, move the sliders, then press "Chép các số đã đổi" to copy the
changes and write them into `data/`. Until then they are kept only in that browser.
