# junk-battle-game
A fast-paced multiplayer car battle game that fight in a 3D arena using unique car skills, deadly weapons, and special power-ups. Featuring colorful cartoon visuals and anime-inspired shaders.

## Run it

Needs Node 22.12+ (or 24) and a desktop browser with WebGL 2.

```bash
npm install
npm run dev        # http://localhost:5173, with the tuning panel and a frame counter
npm run host       # build the game and its server, and play with others: open the address it prints
npm run build      # type-check and build into dist/
npm run preview    # serve dist/ on http://localhost:4173, without a server
```

You drive and fight on the Moon, among household machines bigger than houses: ten cars with four skills each, health, ramming,
and bots that stand still, drive around or hit back, or up to ten people in one room.

A match goes over up to five rounds. Whoever is out stays out until the next one and watches the others, a dome closes in and burns
whoever is outside, and the last car wins the round. Three rounds won are the match; otherwise the points decide (hold `Tab` to see
them). "Luyện tập" in the menu is practice without rounds. Rules and numbers: `design/systems/rounds.md`, `data/match.json`.

| Car | Attack | Trap | Defense | Move |
| --- | --- | --- | --- | --- |
| Bồn Cầu (toilet) | Two heaps at once | Plunger that flies to where you aim, and holds a car | Closed lid: nothing hurts you | Runs on water, a lot faster |
| Lavabo (washbasin) | Balls of water that push a little | Dirty dishes that tie the wheels down | Shell of water all around that stops shots | Water jets |
| Chảo (pan) | Three fried eggs that spread | Cooking oil that slows down | Pan in front of the car that stops shots | Springs under the car |
| Thớt (chopping board) | Knife: hits hardest, reaches least | Knives that jump out of a board | Board in front of the car that stops shots | Jets, with a knife out on each side |
| Tủ Lạnh (refrigerator) | Frozen chicken and fish, few but heavy | Ice to slide on | Ice that takes 35 damage for the car | Cold air |
| Máy Giặt (washing machine) | Three balls of laundry and soap | Foam that slows down and is slippery | Whirl of water that takes 60% off all damage | Turning drum |
| Lò Vi Sóng (microwave) | Small balls of energy, fast and far | Hot ground that burns | Its door in front of the car, which stops shots | Overheated engine |
| Lò Nướng Bánh (toaster) | Two slices of toast, reaches furthest, pushes back | Butter: the car turns around once, then slides | Crust that takes 35 damage for the car | Hot air out of its slots |
| Nồi Cơm Điện (rice cooker) | Balls of rice | Sticky rice that slows down a lot | Steam that turns shots aside | Steam |
| Máy Xay (blender) | Fruit, faster than any other gun | Whirl that pulls cars in | Turning blades that stop shots | Its motor |

Items fall where a column of light stands, and there are always a few of them around. Each one is rage for one skill, for ten seconds. For
the attack there are two: rage 1 throws a household thing far too big, rage 2 is the ultimate of the car.

| Car | Rage 1 | Rage 2 | Trap | Defense | Move |
| --- | --- | --- | --- | --- | --- |
| Bồn Cầu | Giant toilet: breaks into a whirl that sucks cars in, lifts them and throws them out | Six heaps in a cone | Three times the size | Ball of water: twice as long, sends shots back, draws cars in and throws them off | Faster still, and nobody sees the car |
| Lavabo | Giant washbasin | Cone of water that shoves everybody away | Wider, holds longer | Also takes 60% off everything else. Pots and plates fly out of it at the end and shove cars away | Flies on a column of water |
| Chảo | Giant burning pan | Storm of eggs | Wider, slower, slippery | Sends shots back the way they came | A spring under its tail: one press, one leap, high enough to get onto roofs |
| Thớt | Giant chef's knife | Storm of knives | Its knives jump again and again | Boards with knives that cut whoever is near | Turns into a knife and rams |
| Tủ Lạnh | Giant ice cream | Blizzard that freezes | Wider, more slippery | Block of ice that stops everything, freezes the wheels of whoever touches it, then bursts | Leaves a trail of ice |
| Máy Giặt | Giant ball of laundry | Tornado that pulls cars together | Bubbles that lock a car in | Whirl of water and laundry that turns shots aside, sucks cars in and throws them out | Rolls up into a ball and rams |
| Lò Vi Sóng | Exploding popcorn | Charged blast that blows up on the first thing it meets | Blows up and throws cars into the air | Dome that swallows shots, and gives half of them back | Leaves a trail of fire |
| Lò Nướng Bánh | Giant buttered toast | Machine gun of toast | Wider, turns cars around longer | Giant slices go round it and send shots back. The one that is shot or touched jumps out and goes off: cars around it are pushed away and slowed down | Leaps, one after the other |
| Nồi Cơm Điện | Giant sticky ball of rice | Pressure let go at once: throws everybody back | Strings of rice hold a car | Cloud that lets off steam when it is hit, and bursts at the end | Flies on a column of steam |
| Máy Xay | Giant fruit bomb | Fruit hurricane | Pulls harder, then blows up | Storm that grinds shots up, draws cars in and throws them far away | Turns into a whirl and rams |

The alarm clock (Hồi Chiêu Liên Tục) is for all four: for ten seconds every skill is ready again half a second after it was used.

Now and then the column of light is wide, and shows from all over the arena. Whoever gets there first is spared. On everybody else it comes
down 0.8 seconds later:

| Item | Everybody else |
| --- | --- |
| Sét Đánh (lightning) | 20 damage, and a car that drives almost stops. A shield that is up by then takes it |
| Trói Chân Tất Cả (irons) | A ball and chain at every wheel for 4 seconds. Whoever flies or cannot be hurt is safe |

Not everything that falls is good. Where red dashes close in, a trap comes down on open ground: nobody can pick it up, it belongs to nobody,
and whoever touches it sets it off.

| Trap | Touch it | Leave it alone |
| --- | --- | --- |
| Bom Hẹn Giờ (time bomb) | It goes off at once: 30 damage for every car within 8 m, and away they fly | It goes off after 30 seconds |
| Kẹo Cao Su (chewing gum) | Your wheels stick to the ground for 3 seconds | Gone after 30 seconds |
| Dây Thừng (rope) | It ties you up for 4 seconds | Gone after 30 seconds |
| Xích Sắt (iron chain) | It locks you up for 5 seconds | Gone after 30 seconds |

A car that is tied up can still shoot, throw its trap and raise its shield.

Supplies fall near the cars: health (+35), armour that takes 30 damage first, and five weapons that take the place of the left mouse button
until they are empty: rockets made of gas bottles, plates that bounce off walls, a laser, a fire sprayer and a beacon that calls a satellite
down. About once a minute something golden comes down near the middle of the dome, and everybody is told:

| Golden | |
| --- | --- |
| Quá Tải (overload) | For 12 seconds everything hurts half as much again, and nothing takes hold of the car |
| Bùa Hồi Sinh (charm) | Out of health? Up again at once with half of it, one time |
| Hoán Đổi (swap) | Hold `F` with the crosshair on a car for a second: you trade cars, with all that is in them |

Rules and numbers: `design/systems/items.md` section 13, `data/gear.json`. When the dome begins to close in, and how much health cars have, are the
first sliders of the tuning panel. They are for matches on this computer: a room on a server goes by `data/`.

There are four arenas to choose from in the menu:

- **Mặt Trăng** (the Moon): a bowl full of household scrap, with a fence around it. Nobody can fall off.
- **Sao Mộc** (Jupiter): seven decks in the clouds with bridges between them. Whoever falls off is out, and whoever pushed them last
  gets the credit.
- **Đảo Dung Nham** (the lava island): moon dust, red sand and ice on one big rock in space, with rivers of lava through it. Whoever
  falls into the lava can still drive and shoot, but loses a tenth of their health every second until they find one of the nine places
  where the bank slopes down. Beyond the edge of the rock there is nothing.
- **Vệ tinh Băng** (the ice moon): crystals as high as houses on a plain of ice with a fence around it, under a planet with rings. Three
  pits are cut into the ice. Falling in does not hurt, but the walls are too steep to climb: four slopes of snow lead out. On the dark blue
  patches the tyres do not hold. The crystals break when they are shot or rammed hard enough, and grow back after 45 seconds.

The plain test track of the first milestones is at `?arena=testTrack`. If the game is slow, switch off the glow around the
neon lights in the menu.

All ten are drawn from their 3D models; a model that cannot be loaded is replaced by a box of its real size. The light on the
ground under a car is the colour of its player. Every effect is drawn with a toon shader.

| Key | Gamepad | |
| --- | --- | --- |
| `W` `S` | RT, LT | Gas; brake and reverse |
| `A` `D` | Left stick | Steer |
| `Space` | A | Drift. Let go when the smoke changes colour to get a boost |
| Mouse | Right stick | Look and aim |
| Left button | RB | Attack. Hold to keep shooting |
| Right button or `Q` | X | Trap. It is thrown: it opens where its shot comes down, right under a car it hits |
| `E` | B | Defense. You can go on shooting |
| `Shift` | Y | Move, with guns and skills as usual |
| `F` | D-pad up | Hoán Đổi: hold it with the crosshair on a car |
| `R` | D-pad down | Unstick a car that stands still |
| `1` to `0` | | Switch to another car |
| `T` `Y` `U` `I` `O` `P` | | Bring an item at once: rage 1, trap, defense, move, rage 2, all skills ready again in half a second |
| `N` `M` | | Bring an item that strikes everybody else: lightning, irons |
| `G` `H` `J` `K` | | Bring a trap at once: bomb, gum, rope, chain |
| `Z` `X` `C` `V` `B` `L` `;` | | Bring supplies at once: health, armour, rocket, plates, laser, fire, beacon |
| `,` `.` `/` | | Bring something golden at once: overload, charm, swap |
| `Esc` | Start | Open the menu. It pauses the match, unless you are playing online |

## Play with others

`npm run host` builds everything, serves the game and runs the matches, all on one port. It prints the addresses that lead
there: friends on the same network open the one that starts with `http://192.168.` or the like. Windows asks once whether
Node may be reached from outside.

In the lobby choose "Chơi mạng": then "Chơi nhanh" leads into any open match in the arena you have chosen, and "Tạo phòng" makes a private one with a code and a
link for friends. Both take them to the right arena.
The match runs on the server; every page works out the next moments by itself and is corrected twenty times a second.
`design/systems/network.md` explains how, with the numbers measured at a ping of 150 ms and 2% packet loss.

While working on the code, run `npm run server` next to `npm run dev`. Start it again after a change in `src/game/`,
`src/net/` or `data/`: a page and a server that were built from different rules refuse each other. `PORT` and `HOST` say
where the server listens (2567 on every network of this computer, unless told otherwise).

## Test it

```bash
npm run test:unit                  # the rules and the network, in Node
npx playwright install chromium    # once
npm run test:e2e                   # the built game and its server, with real browsers, drawn in software
npm run smoke                      # only: does it start?
```

## Car models

A car with a file in `assets/models/` is drawn from it. That file is baked from what Tripo Studio exports:

```bash
node tools/bake-car.mjs toilet --pieces   # list the loose pieces of assets/models/source/toilet.glb
npm run bake toilet                       # source + tools/rigs/toilet.json -> assets/models/toilet.glb
node tools/guest.mjs refrigerator toilet driver   # Tủ Lạnh borrows the driver of Bồn Cầu; bake it again afterwards
```

The rig says which pieces make which part (wheels, turret, guns, lid, driver), and the names of the parts tell the game how
to move them. `design/systems/car-models.md` has the whole pipeline, the costs and the steps for a new car. The unit tests
fail when a model is out of date with its source or its rig.

## Arenas

`data/arenas.json` says where the ground rises, what stands where and what cars bump into. The rules read it, and so do the
Blender scripts that build what there is to see. After any change to an arena, build it again (about 15 s; the first time Sao Mộc takes a
few minutes, for its pictures of the sky and the clouds):

```bash
blender --background --factory-startup --python tools/arena/build.py -- moon --views none    # the Moon, Blender 4.5
blender --background --factory-startup --python tools/arena/jupiter/build.py                 # Sao Mộc, Blender 5.3
blender --background --factory-startup --python tools/arena/mix/build.py                     # Đảo Dung Nham, Blender 5.3, about a minute
blender --background --factory-startup --python tools/arena/ice/build.py                     # Vệ tinh Băng, Blender 5.3
```

That writes `assets/arenas/<id>.glb` for the game. For the Moon there is also `moon.blend` to look at in Blender, and without
`--views none` pictures from four sides; for the other three `render.py` in the folder of their scripts makes both. An arena without a file is
drawn as the simple shapes that cars bump into, so a new one can be driven before it is modelled. The unit tests fail when the
model is out of date or does not match those shapes. `design/systems/arenas.md` has the rules for a layout, the budget and the
steps for a new arena.

## Sounds

The sound files in `assets/audio/sfx/` are made with ElevenLabs from the list in `tools/sfx.json`:

```bash
npm run sfx -- --list        # what is there and what is missing; nothing is sent
npm run sfx                  # make the sounds that have no file yet (costs ElevenLabs credits, by the second)
npm run sfx -- poo-shot-1    # make this one again
```

It needs `ELEVENLABS_API_KEY`. The game itself needs no key and no network: it plays the files in the repo.
`design/systems/effects.md` says what each sound is for, how loud it is and how the effects are put together. To listen to
them one by one, open `tools/soundboard.html` in a browser. The unit tests fail when a sound has no file, or a file no sound.

## Where things are

| Folder | |
| --- | --- |
| `design/` | The game brief, system docs and reviews (Vietnamese) |
| `data/` | Every tuning number, as `{ value, min, max, step, label }` |
| `assets/models/` | Car models the game loads (`.glb`), and in `source/` the files they are baked from |
| `assets/arenas/` | Arena models the game loads (`.glb`), their pictures in the menu (`.jpg`), and the same in Blender's own format |
| `assets/fonts/` | The letters of the interface: Chakra Petch, with its licence |
| `assets/audio/sfx/` | The sounds the game plays (`.mp3`). `assets/audio/unused/` has those it does not play any more |
| `tools/` | `bake-car.mjs` and one rig for each car model; `guest.mjs`, which gives a car a part of another one; `arena/`, which builds arenas in Blender; `gen-sfx.mjs` and the list of sounds it makes |
| `src/game/` | The simulation: plain TypeScript, no Babylon, same seed and input give the same result |
| `src/net/` | The same match on a server and on every page: messages, prediction, correction. No Colyseus, no browser |
| `server/` | The Colyseus room around it, and the program that `npm run host` starts |
| `src/render/`, `src/ui/`, `src/audio/` | Drawing, camera, HUD, menu and sound. They read the simulation and never change it |
| `src/match.ts`, `src/onlineMatch.ts` | A match as the page sees it, on this computer or on a server |
| `src/showroom.ts` | The car in the middle of the lobby, which shows its skills by the real rules (`design/systems/ui.md`) |
| `tests/` | Vitest (`unit/`) and Playwright (`e2e/`, which drives the game through `window.game`, see `src/hook.ts`) |

To tune by feel, open the tuning panel from the menu, move the sliders, then press "Chép các số đã đổi" to copy the
changes and write them into `data/`. Until then they are kept only in that browser.
