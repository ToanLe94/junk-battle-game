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

You drive and fight on the Moon, among household machines bigger than houses: ten cars, health, ramming, and up to nine bots
that stand still, drive around or hit back. Only Bồn Cầu (the toilet) has its four skills so far; the other cars drive and
ram. There are no rounds and no network play yet.

The plain test track of the first milestones is at `?arena=testTrack`. If the game is slow, switch off the glow around the
neon lights in the menu.

Bồn Cầu is drawn from its 3D model. The other nine cars are boxes of their real size until their models are made. The light
on the ground under a car is the colour of its player.

Bồn Cầu also has its effects and its sounds: its gun fires cartoon heaps that leave the car they hit dirty, and every
effect is drawn with a toon shader. The other cars are silent until theirs are made.

Items fall where a column of light stands. Each one makes one skill stronger for ten seconds, and cars without skills borrow
it. The red one lets every car throw its own household thing, far too big: ten cars, ten different impacts. The orange one
fires six shots at once, in a cone.

| Key | Gamepad | |
| --- | --- | --- |
| `W` `S` | RT, LT | Gas; brake and reverse |
| `A` `D` | Left stick | Steer |
| `Space` | A | Drift. Let go when the smoke changes colour to get a boost |
| Mouse | Right stick | Look and aim |
| Left button | RB | Attack. Hold to keep shooting |
| Right button or `Q` | X | Trap: throw a mine to where you aim |
| `E` | B | Defense: nothing can hurt you for a moment, and you can go on shooting |
| `Shift` | Y | Move: drive a lot faster for three seconds, with guns and skills as usual |
| `R` | D-pad down | Unstick a car that stands still |
| `1` to `0` | | Switch to another car |
| `T` `Y` `U` `I` `O` | | Bring an item at once: giant attack, trap, defense, move, cone of shots |
| `Esc` | Start | Pause and open the menu |

## Test it

```bash
npm run test:unit                  # the rules, in Node
npx playwright install chromium    # once
npm run test:e2e                   # the built game in a browser, drawn in software
npm run smoke                      # only: does it start?
```

## Car models

A car with a file in `assets/models/` is drawn from it. That file is baked from what Tripo Studio exports:

```bash
node tools/bake-car.mjs toilet --pieces   # list the loose pieces of assets/models/source/toilet.glb
npm run bake toilet                       # source + tools/rigs/toilet.json -> assets/models/toilet.glb
```

The rig says which pieces make which part (wheels, turret, guns, lid, driver), and the names of the parts tell the game how
to move them. `design/systems/car-models.md` has the whole pipeline, the costs and the steps for a new car. The unit tests
fail when a model is out of date with its source or its rig.

## Arenas

`data/arenas.json` says where the ground rises, what stands where and what cars bump into. The rules read it, and so do the
Blender scripts that build what there is to see. After any change to an arena, build it again (Blender 4.5, about 15 s):

```bash
blender --background --factory-startup --python tools/arena/build.py -- moon --views none
```

That writes `assets/arenas/moon.glb` for the game and `moon.blend` to look at in Blender. Without `--views none` it also draws
pictures from four sides. An arena without a file is drawn as the simple shapes that cars bump into, so a new one can be driven
before it is modelled. The unit tests fail when the model is out of date or does not match those shapes.
`design/systems/arenas.md` has the rules for a layout, the budget and the steps for a new arena.

## Sounds

The sound files in `assets/audio/sfx/` are made with ElevenLabs from the list in `tools/sfx.json`:

```bash
npm run sfx -- --list        # what is there and what is missing; nothing is sent
npm run sfx                  # make the sounds that have no file yet (costs ElevenLabs credits, by the second)
npm run sfx -- poo-shot-1    # make this one again
```

It needs `ELEVENLABS_API_KEY`. The game itself needs no key and no network: it plays the files in the repo.
`design/systems/effects.md` says what each sound is for, how loud it is and how the effects are put together. The unit
tests fail when a sound has no file, or a file no sound.

## Where things are

| Folder | |
| --- | --- |
| `design/` | The game brief, system docs and reviews (Vietnamese) |
| `data/` | Every tuning number, as `{ value, min, max, step, label }` |
| `assets/models/` | Car models the game loads (`.glb`), and in `source/` the files they are baked from |
| `assets/arenas/` | Arena models the game loads (`.glb`), and the same in Blender's own format |
| `assets/audio/sfx/` | The sounds the game plays (`.mp3`) |
| `tools/` | `bake-car.mjs` and one rig for each car model; `arena/`, which builds arenas in Blender; `gen-sfx.mjs` and the list of sounds it makes |
| `src/game/` | The simulation: plain TypeScript, no Babylon, same seed and input give the same result |
| `src/render/`, `src/ui/`, `src/audio/` | Drawing, camera, HUD, menu and sound. They read the simulation and never change it |
| `tests/` | Vitest (`unit/`) and Playwright (`e2e/`, which drives the game through `window.game`, see `src/hook.ts`) |

To tune by feel, open the tuning panel from the menu, move the sliders, then press "Chép các số đã đổi" to copy the
changes and write them into `data/`. Until then they are kept only in that browser.
