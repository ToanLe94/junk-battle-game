// Every sound of the game: which files it is made of and how loud it is among the others. What a skill does with them: skillSounds.ts.
// How they were made, and what each is for: design/systems/effects.md, section 3.7.

/** The files in assets/audio/sfx, by their name without the ending. Vite turns each into its address. */
const FILES = import.meta.glob<string>('../../assets/audio/sfx/*.mp3', { query: '?url', import: 'default', eager: true });
export const SOUND_FILES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(FILES).map(([path, url]) => [/([^/]+)\.mp3$/.exec(path)![1], url]),
);

export interface Sound {
  /** Names of files. More than one: they take turns, so the same thing never sounds the same twice in a row. */
  files: readonly string[];
  /** How loud, from 0 to 1, before distance takes its share. */
  volume: number;
  /** Pitch: 1 is as recorded. */
  rate?: number;
  /** The share the pitch may be off by, up or down, so no two sound alike. */
  jitter?: number;
  /** Metres from which nothing of it is heard. */
  range?: number;
  /** Goes round and round for as long as it is asked for. */
  loop?: boolean;
  /** Only this bit of the file, in seconds from its start. Otherwise all of it. */
  part?: readonly [from: number, to: number];
}

/** From how far a sound is heard when it says nothing else. */
export const RANGE = 80;

export const SOUNDS = {
  // Bồn Cầu itself
  engine: { files: ['toilet-engine'], volume: 0.32, loop: true, range: 55 },
  /** What drives it while it runs on water. Faster than recorded: a jet, not a drain. */
  water: { files: ['toilet-drain'], volume: 0.34, rate: 1.35, loop: true, range: 60 },
  wreck: { files: ['toilet-wreck'], volume: 1, range: 140 },
  // Súng Ray
  shot: { files: ['poo-shot-1', 'poo-shot-2'], volume: 0.5, jitter: 0.08, range: 90 },
  splat: { files: ['poo-splat-1', 'poo-splat-2'], volume: 0.7, jitter: 0.1 },
  splatWall: { files: ['poo-splat-2', 'poo-splat-1'], volume: 0.36, rate: 1.25, jitter: 0.12, range: 60 },
  // Phao Thông Cống. One pop does for three moments, at three pitches. It leaves with the thump of a giant thing, a lot lighter.
  toss: { files: ['hurl-launch'], volume: 0.5, rate: 1.6, jitter: 0.05 },
  mineSet: { files: ['plunger-set'], volume: 0.6, range: 60 },
  mineArmed: { files: ['plunger-pop'], volume: 0.22, rate: 1.7, range: 40 },
  mineCatch: { files: ['plunger-catch'], volume: 0.85, range: 90 },
  mineBreak: { files: ['plunger-pop'], volume: 0.45, rate: 0.8, range: 60 },
  mineRelease: { files: ['plunger-pop'], volume: 0.65, jitter: 0.05, range: 70 },
  // Đậy Nắp
  lidShut: { files: ['lid-shut'], volume: 0.75 },
  lidOpen: { files: ['lid-open'], volume: 0.6, range: 70 },
  deflect: { files: ['shield-deflect'], volume: 0.6, jitter: 0.08 },
  mirror: { files: ['mirror-ping'], volume: 0.7, jitter: 0.05 },
  // Xả Nước, and the same with an item
  flush: { files: ['flush-down'], volume: 0.85, range: 100 },
  geyser: { files: ['geyser-up'], volume: 0.9, range: 110 },
  // Nộ
  hurl: { files: ['hurl-launch'], volume: 0.8, range: 100 },
  smash: { files: ['toilet-smash'], volume: 1, range: 130 },
  /** The whirl it leaves lets go of everybody it had: the dash of water of Lavabo, a lot deeper. */
  whirlBurst: { files: ['water-dash'], volume: 0.9, rate: 0.72, range: 120 },

  // Lavabo itself
  lavaboEngine: { files: ['lavabo-engine'], volume: 0.15, loop: true, range: 50 },
  lavaboSmash: { files: ['lavabo-smash'], volume: 1, range: 130 },
  /** Porcelain and water, as with Bồn Cầu, but a smaller car. */
  lavaboWreck: { files: ['toilet-wreck'], volume: 1, rate: 1.14, range: 140 },
  // Pháo Nước, and the same as a cone
  waterShot: { files: ['water-shot'], volume: 0.55, jitter: 0.08, range: 90 },
  waterHit: { files: ['water-splash'], volume: 0.5, jitter: 0.14, range: 70 },
  waterSpray: { files: ['water-splash'], volume: 0.2, rate: 1.25, jitter: 0.14, range: 40 },
  cannon: { files: ['water-jet'], volume: 0.95, rate: 0.8, loop: true, range: 90 },
  // Bẫy Chén Đĩa Bẩn
  dishes: { files: ['dishes-burst'], volume: 0.8, jitter: 0.05 },
  rootLock: { files: ['root-lock'], volume: 0.95, range: 100 },
  dishesOff: { files: ['dishes-burst'], volume: 0.4, rate: 1.4, range: 70 },
  // Khiên Nước, Động Cơ Phản Lực Nước. Water that stops a shot is also what the drum of Máy Giặt throws up around it.
  wash: { files: ['wash-up'], volume: 0.55 },
  waterWall: { files: ['toilet-drain'], volume: 0.34, rate: 1.15, loop: true, range: 50 },
  waterStops: { files: ['water-splash'], volume: 0.45, rate: 0.9, jitter: 0.1, range: 70 },
  waterFalls: { files: ['water-splash'], volume: 0.4, rate: 0.7, range: 60 },
  dash: { files: ['water-dash'], volume: 0.85, jitter: 0.05, range: 90 },
  waterColumn: { files: ['water-jet'], volume: 0.6, rate: 0.9, loop: true, range: 80 },

  // Chảo itself. The giant one brings its fire along.
  panEngine: { files: ['pan-engine'], volume: 0.36, loop: true, range: 60 },
  panSmash: { files: ['pan-smash'], volume: 0.9, range: 130 },
  panWreck: { files: ['pan-wreck'], volume: 1, range: 140 },
  fireBlast: { files: ['fire-blast'], volume: 0.9, range: 130 },
  // Phóng Trứng Ốp La: one sound for all the eggs of a volley
  eggs: { files: ['egg-shot'], volume: 0.65, jitter: 0.07, range: 90 },
  eggHit: { files: ['egg-splat'], volume: 0.55, jitter: 0.12 },
  eggWall: { files: ['egg-splat'], volume: 0.22, rate: 1.25, jitter: 0.15, range: 50 },
  // Bẫy Dầu Ăn, and the tyres of whoever slides on this trap or another
  oilSet: { files: ['oil-splash'], volume: 0.65, jitter: 0.06 },
  slip: { files: ['soap-slip'], volume: 0.34, jitter: 0.1, range: 60 },
  // Khiên Chảo
  panUp: { files: ['pan-clang'], volume: 0.65, rate: 0.85 },
  panHit: { files: ['pan-clang'], volume: 0.5, rate: 1.15, jitter: 0.08 },
  panBack: { files: ['pan-clang'], volume: 0.75, rate: 1.4, jitter: 0.06, range: 90 },
  panDown: { files: ['pan-clang'], volume: 0.25, rate: 0.65, range: 60 },
  // Tăng Tốc Lò Xo. The fire is that of a burning car, of what burns on the ground, and of the exhausts of several cars.
  burner: { files: ['burner-start'], volume: 1, range: 100 },
  fire: { files: ['fire-burn'], volume: 0.36, loop: true, range: 45 },
  roar: { files: ['fire-burn'], volume: 0.54, rate: 1.3, loop: true, range: 45 },
  spring: { files: ['spring-jump'], volume: 0.9, jitter: 0.05, range: 90 },
  stomp: { files: ['stomp'], volume: 0.7, jitter: 0.05, range: 100 },

  // Tủ Lạnh itself
  fridgeEngine: { files: ['fridge-engine'], volume: 0.34, loop: true, range: 65 },
  fridgeSmash: { files: ['icecream-smash'], volume: 1, range: 130 },
  fridgeWreck: { files: ['fridge-wreck'], volume: 0.85, range: 140 },
  // Pháo Thực Phẩm Đông Lạnh, Bão Tuyết
  iceShot: { files: ['ice-shot'], volume: 0.45, jitter: 0.06, range: 100 },
  iceHit: { files: ['ice-hit'], volume: 0.9, jitter: 0.08, range: 90 },
  iceWall: { files: ['ice-hit'], volume: 0.4, rate: 1.15, jitter: 0.1, range: 60 },
  chill: { files: ['frost-burst'], volume: 0.62 },
  blizzard: { files: ['blizzard'], volume: 0.95, loop: true, range: 90 },
  freeze: { files: ['ice-freeze'], volume: 0.95, range: 100 },
  thaw: { files: ['ice-hit'], volume: 0.6, rate: 0.85, jitter: 0.05, range: 70 },
  // Bẫy Mặt Băng, Khiên Tủ Lạnh, Tăng Tốc Băng Giá
  iceSet: { files: ['ice-mine-set'], volume: 0.7, rate: 0.75 },
  armorUp: { files: ['ice-armor'], volume: 0.95 },
  iceTick: { files: ['ice-hit'], volume: 0.4, rate: 1.4, jitter: 0.12, range: 60 },
  // A crystal of the arena breaks: a block of ice, much bigger, and the dust of it.
  crystalBreak: { files: ['ice-hit'], volume: 1, rate: 0.6, jitter: 0.06, range: 130 },
  crystalDust: { files: ['frost-burst'], volume: 0.6, rate: 1.2, jitter: 0.06, range: 90 },
  iceBurst: { files: ['icecream-smash'], volume: 0.8, rate: 1.2, range: 100 },
  charge: { files: ['ice-charge'], volume: 0.8, range: 100 },
  frostJet: { files: ['blizzard'], volume: 0.5, rate: 1.3, loop: true, range: 60 },

  // Thớt itself
  boardEngine: { files: ['board-engine'], volume: 0.28, loop: true, range: 55 },
  boardSmash: { files: ['knife-smash'], volume: 1, range: 130 },
  boardWreck: { files: ['board-wreck'], volume: 1, range: 140 },
  // Phóng Dao
  knife: { files: ['knife-slash'], volume: 0.75, jitter: 0.08, range: 80 },
  knifeHit: { files: ['knife-hit'], volume: 0.85, jitter: 0.1 },
  knifeWall: { files: ['knife-hit'], volume: 0.3, rate: 1.3, jitter: 0.12, range: 50 },
  // Bẫy Dao Nhà Bếp, Khiên Thớt Xoay, Lao Tới Bằng Dao
  knivesUp: { files: ['knife-trap'], volume: 0.85, jitter: 0.06, range: 80 },
  boardsUp: { files: ['board-armor'], volume: 0.9 },
  boardsDown: { files: ['board-armor'], volume: 0.5, rate: 0.75, range: 70 },
  knock: { files: ['wood-knock'], volume: 0.9, jitter: 0.1 },
  blades: { files: ['blade-whirl'], volume: 0.5, loop: true, range: 60 },
  knivesOut: { files: ['knife-trap'], volume: 0.8, rate: 1.15, range: 90 },
  bladeDash: { files: ['blade-whirl'], volume: 0.75, rate: 1.25, loop: true, range: 80 },

  // Máy Giặt itself
  washerEngine: { files: ['washer-engine'], volume: 0.32, loop: true, range: 60 },
  washerSmash: { files: ['laundry-smash'], volume: 1, range: 130 },
  washerWreck: { files: ['washer-wreck'], volume: 1, range: 140 },
  // Pháo Quần Áo, and the same as a tornado out of its drum
  laundry: { files: ['laundry-shot'], volume: 0.6, jitter: 0.08, range: 90 },
  laundryHit: { files: ['water-splash'], volume: 0.7, rate: 0.7, jitter: 0.1, range: 80 },
  laundryWall: { files: ['water-splash'], volume: 0.3, rate: 0.85, jitter: 0.12, range: 50 },
  tornado: { files: ['spin-cycle'], volume: 0.95, rate: 1.15, loop: true, range: 90 },
  // Bẫy Bong Bóng Xà Phòng. The bubbles it closes around a car burst like the one around Bồn Cầu.
  soapSet: { files: ['soap-splat'], volume: 0.8, jitter: 0.06 },
  bubbled: { files: ['shield-deflect'], volume: 0.7, rate: 0.75, range: 80 },
  bubblePop: { files: ['lid-open'], volume: 0.55, rate: 1.25, range: 70 },
  // Khiên Xoáy Nước, Tăng Tốc Xoay
  spinUp: { files: ['washer-spin'], volume: 1, rate: 0.85, range: 90 },
  spinning: { files: ['spin-cycle'], volume: 0.6, loop: true, range: 75 },
  whirlpool: { files: ['drum-suck'], volume: 0.75, loop: true, range: 75 },
  rolling: { files: ['spin-cycle'], volume: 0.8, rate: 0.75, loop: true, range: 85 },
  /** A car that rushes sends another one flying. */
  fling: { files: ['hurl-launch'], volume: 0.75, rate: 1.1, jitter: 0.05, range: 100 },
  /** A car that has fallen off an arena gets into the clouds. */
  plunge: { files: ['steam-hit'], volume: 1, rate: 0.55, range: 140 },

  // Lò Vi Sóng itself
  microwaveEngine: { files: ['microwave-engine'], volume: 0.3, loop: true, range: 50 },
  microwaveSmash: { files: ['popcorn-burst'], volume: 1, range: 130 },
  microwaveWreck: { files: ['microwave-wreck'], volume: 0.85, range: 140 },
  // Pháo Vi Sóng
  zap: { files: ['zap-shot'], volume: 0.42, jitter: 0.08, range: 80 },
  zapHit: { files: ['guard-down'], volume: 0.38, rate: 1.5, jitter: 0.12, range: 70 },
  zapWall: { files: ['guard-down'], volume: 0.16, rate: 1.8, jitter: 0.15, range: 40 },
  // Siêu Pháo Vi Sóng: it charges, and fires
  charging: { files: ['microwave-beam'], volume: 0.5, rate: 1.1, loop: true, range: 75 },
  heatBeam: { files: ['microwave-beam'], volume: 1, rate: 0.65, loop: true, range: 100 },
  // Bẫy Mặt Nhiệt
  heatUp: { files: ['burner-start'], volume: 0.7, rate: 1.1 },
  heat: { files: ['fire-burn'], volume: 0.45, rate: 0.8, loop: true, range: 55 },
  // Khiên Cửa Lò Vi Sóng: a door, or a dome that keeps what flies into it and lets go of it at once
  doorUp: { files: ['dome-up'], volume: 0.65, rate: 0.85 },
  doorDown: { files: ['dome-up'], volume: 0.3, rate: 1.2, range: 60 },
  guardUp: { files: ['guard-up'], volume: 0.5 },
  field: { files: ['microwave-engine'], volume: 0.5, rate: 1.35, loop: true, range: 60 },
  absorb: { files: ['microwave-blink'], volume: 0.4, rate: 1.4, jitter: 0.1, range: 70 },
  pulse: { files: ['sound-wave'], volume: 1, rate: 0.7, range: 110 },

  // Lò Nướng Bánh itself
  toasterEngine: { files: ['toaster-engine'], volume: 0.26, loop: true, range: 50 },
  toasterSmash: { files: ['butter-smash'], volume: 1, range: 130 },
  toasterWreck: { files: ['toaster-wreck'], volume: 1, range: 140 },
  // Pháo Bánh Mì Nướng
  toast: { files: ['toaster-shot'], volume: 0.6, rate: 1.1, jitter: 0.07, range: 100 },
  toastHit: { files: ['toast-hit'], volume: 0.4, rate: 1.2, jitter: 0.1, range: 80 },
  toastWall: { files: ['toast-hit'], volume: 0.18, rate: 1.4, jitter: 0.12, range: 50 },
  // Bẫy Bơ Trơn Trượt
  butterSet: { files: ['poo-splat-1', 'poo-splat-2'], volume: 0.7, rate: 0.75, jitter: 0.06 },
  skid: { files: ['soap-slip'], volume: 0.6, rate: 0.85, jitter: 0.06, range: 80 },
  // Giáp Vỏ Bánh Mì
  crustUp: { files: ['bread-wall'], volume: 0.8, rate: 1.1 },
  crustDown: { files: ['toast-hit'], volume: 0.35, rate: 0.85, range: 60 },
  crustHit: { files: ['toast-hit'], volume: 0.35, rate: 1.35, jitter: 0.12, range: 70 },
  springBack: { files: ['spring-jump'], volume: 0.5, rate: 1.7, jitter: 0.08, range: 80 },
  /** A giant slice goes off: the sound of its giant butter, from a lot less of it. */
  breadBurst: { files: ['butter-smash'], volume: 0.65, rate: 1.35, jitter: 0.06, range: 100 },

  // Nồi Cơm Điện itself
  cookerEngine: { files: ['cooker-engine'], volume: 0.32, loop: true, range: 55 },
  cookerSmash: { files: ['rice-smash'], volume: 1, range: 120 },
  cookerWreck: { files: ['cooker-wreck'], volume: 1, range: 140 },
  // Pháo Cơm: steam drives it, rice is what arrives
  riceShot: { files: ['steam-shot'], volume: 0.55, rate: 1.3, jitter: 0.06, range: 90 },
  riceHit: { files: ['poo-splat-2', 'poo-splat-1'], volume: 0.5, rate: 1.3, jitter: 0.1, range: 80 },
  riceWall: { files: ['poo-splat-1', 'poo-splat-2'], volume: 0.22, rate: 1.5, jitter: 0.12, range: 50 },
  /** Nổ Áp Suất: steam that has nowhere to go. */
  pressure: { files: ['pressure-build'], volume: 0.45, loop: true, range: 65 },
  valveBurst: { files: ['valve-burst'], volume: 0.9, rate: 0.9, range: 110 },
  steamJet: { files: ['water-jet'], volume: 0.7, rate: 0.7, loop: true, range: 90 },
  steamHit: { files: ['steam-hit'], volume: 0.5, jitter: 0.08 },
  // Bẫy Cơm Dẻo
  /** Also under the giant one: the thud of it is short, and this is what sticks. */
  riceSet: { files: ['poo-splat-2'], volume: 0.75, rate: 0.6, jitter: 0.05 },
  stick: { files: ['poo-splat-1'], volume: 0.35, rate: 0.9, jitter: 0.1, range: 60 },
  stuck: { files: ['plunger-catch'], volume: 0.8, rate: 0.85, range: 90 },
  // Khiên Hơi Nước, Tên Lửa Hơi Nước
  steamUp: { files: ['steam-dash'], volume: 0.6, rate: 1.2 },
  domeUp: { files: ['dome-up'], volume: 0.65 },
  steam: { files: ['pressure-build'], volume: 0.4, rate: 0.9, loop: true, range: 60 },
  steamStops: { files: ['steam-hit'], volume: 0.45, rate: 1.15, jitter: 0.1, range: 70 },
  vent: { files: ['steam-dash'], volume: 0.9, jitter: 0.04, range: 100 },
  steamColumn: { files: ['hover-jets'], volume: 0.65, rate: 0.85, loop: true, range: 80 },

  // Máy Xay itself
  blenderEngine: { files: ['blender-engine'], volume: 0.3, loop: true, range: 55 },
  blenderSmash: { files: ['fruit-smash'], volume: 1, range: 130 },
  blenderWreck: { files: ['blender-wreck'], volume: 0.85, range: 140 },
  // Pháo Trái Cây, Bão Trái Cây
  fruit: { files: ['fruit-shot'], volume: 0.45, jitter: 0.1, range: 80 },
  fruitHit: { files: ['fruit-splat'], volume: 0.45, jitter: 0.12, range: 70 },
  fruitWall: { files: ['fruit-splat'], volume: 0.18, rate: 1.3, jitter: 0.15, range: 40 },
  whirlUp: { files: ['washer-spin'], volume: 0.8, rate: 1.2, range: 90 },
  hurricane: { files: ['vortex-grind'], volume: 0.85, rate: 1.2, loop: true, range: 85 },
  // Bẫy Lốc Xoáy
  vortex: { files: ['vortex-grind'], volume: 0.55, loop: true, range: 60 },
  fruitBurst: { files: ['fruit-smash'], volume: 0.8, rate: 1.15, range: 110 },
  // Khiên Lưỡi Dao Xoay, Tăng Tốc Máy Xay
  bladesOut: { files: ['knife-slash'], volume: 0.7, rate: 0.85 },
  bladeHit: { files: ['knife-hit'], volume: 0.45, rate: 1.25, jitter: 0.1, range: 70 },
  revUp: { files: ['monster-start'], volume: 0.65, rate: 1.35, range: 90 },
  hover: { files: ['hover-jets'], volume: 0.5, rate: 1.1, loop: true, range: 60 },

  // The traps from the sky. A bomb ticks in time with the way it rocks, so that is one tick out of a whole alarm clock, a lot deeper.
  trapLands: { files: ['stomp'], volume: 0.5, rate: 1.15, jitter: 0.06, range: 60 },
  tick: { files: ['bomb-tick'], part: [0, 0.1], volume: 0.6, rate: 0.7, range: 45 },
  bombBlast: { files: ['bomb-blast'], volume: 1, range: 150 },
  // Kẹo Cao Su, Dây Thừng and Xích Sắt take hold of a car, and let go of it
  gumCatch: { files: ['plunger-catch'], volume: 0.9, rate: 1.2, range: 90 },
  gumPop: { files: ['plunger-pop'], volume: 0.7, rate: 1.25, jitter: 0.05, range: 70 },
  ropeCatch: { files: ['laundry-shot'], volume: 0.75, rate: 1.5, range: 90 },
  ropeSnap: { files: ['wood-knock'], volume: 0.7, rate: 1.5, range: 70 },
  chainLock: { files: ['root-lock'], volume: 1, rate: 0.8, range: 100 },
  chainBreak: { files: ['dishes-burst'], volume: 0.5, rate: 1.25, range: 80 },

  // The items that are not for one skill. This goes out over the whole arena when one for everybody appears, and deeper when it is taken.
  signal: { files: ['sound-wave'], volume: 0.75, rate: 0.85 },
  // Sét Đánh: it charges over the car, and then a bang, a roll and a crackle at once
  storm: { files: ['microwave-beam'], volume: 0.4, rate: 0.9, loop: true, range: 45 },
  thunderClap: { files: ['shotgun-blast'], volume: 0.9, rate: 0.7, range: 160 },
  thunderRoll: { files: ['fire-blast'], volume: 1, rate: 0.62, range: 200 },
  thunderFizz: { files: ['jam-burst'], volume: 0.4, rate: 1.2, range: 70 },
  // Trói Chân Tất Cả: iron on the ground, and four cuffs that shut
  ironFalls: { files: ['stomp'], volume: 0.95, rate: 0.75, range: 110 },
  ironLock: { files: ['root-lock'], volume: 1, rate: 0.65, range: 100 },
  // Hồi Chiêu Liên Tục: a zap and the bell of the alarm clock. It ticks again shortly before it runs out.
  rapidUp: { files: ['guard-up'], volume: 0.6, rate: 1.25, range: 80 },
  bell: { files: ['mirror-ping'], volume: 0.55, rate: 1.3, range: 80 },
  hurry: { files: ['bomb-tick'], part: [0, 0.1], volume: 0.5, rate: 1.15, range: 30 },

  // What a car picks up and keeps. Something golden is heard by everybody when it appears, and higher when somebody has it.
  heal: { files: ['smoothie-up'], volume: 0.7, rate: 1.15, range: 60 },
  armorOn: { files: ['armor-on'], volume: 0.75, range: 70 },
  armorTing: { files: ['shard-hit'], volume: 0.45, rate: 0.75, jitter: 0.1, range: 60 },
  armorOff: { files: ['armor-on'], volume: 0.8, rate: 0.75, range: 80 },
  weaponUp: { files: ['weapon-up'], volume: 0.7, range: 60 },
  goldComes: { files: ['gold-drop'], volume: 0.7 },
  goldUp: { files: ['gold-drop'], volume: 0.75, rate: 1.3, range: 160 },
  overload: { files: ['overload'], volume: 0.85, range: 130 },
  revive: { files: ['revive'], volume: 0.9, range: 130 },
  swap: { files: ['swap-cars'], volume: 0.9, range: 120 },
  // Tên Lửa Bình Gas
  rocket: { files: ['rocket-launch'], volume: 0.75, jitter: 0.05, range: 100 },
  rocketBlast: { files: ['rocket-hit'], volume: 1, rate: 0.85, jitter: 0.05, range: 130 },
  // Súng Bắn Đĩa: it rings on every wall, and breaks at the end
  disc: { files: ['disc-shot'], volume: 0.6, jitter: 0.06, range: 90 },
  discPing: { files: ['mirror-ping'], volume: 0.4, rate: 1.7, jitter: 0.1, range: 60 },
  discHit: { files: ['dishes-burst'], volume: 0.6, rate: 1.7, jitter: 0.08 },
  discWall: { files: ['dishes-burst'], volume: 0.28, rate: 1.95, jitter: 0.1, range: 50 },
  // Laze Remote
  laser: { files: ['laser-shot'], volume: 0.8, jitter: 0.03, range: 130 },
  laserHit: { files: ['shard-hit'], volume: 0.8, rate: 1.1, jitter: 0.06, range: 90 },
  // Bình Xịt Lửa: it roars like the fire of Chảo
  torch: { files: ['burner-start'], volume: 0.45, rate: 1.4, jitter: 0.05, range: 70 },
  // Đèn Hiệu Vệ Tinh: a call, a whistle from high up where it comes down, and a crash
  beacon: { files: ['mirror-ping'], volume: 0.6, rate: 0.8, range: 80 },
  orbitFall: { files: ['orbit-fall'], volume: 0.75, rate: 0.8, range: 120 },
  orbitBlast: { files: ['bomb-blast'], volume: 1, rate: 0.72, range: 200 },

  // A match in rounds (matchSounds.ts)
  count: { files: ['round-count'], volume: 0.6 },
  go: { files: ['round-go'], volume: 0.75 },
  duel: { files: ['round-duel'], volume: 0.7 },
  domeAlarm: { files: ['dome-alarm'], volume: 0.65 },
  domeBurn: { files: ['dome-burn'], volume: 0.6, loop: true },
  roundWin: { files: ['round-win'], volume: 0.8 },
  roundOver: { files: ['round-over'], volume: 0.65 },
  victory: { files: ['match-win'], volume: 0.85 },
} satisfies Record<string, Sound>;

export type SoundId = keyof typeof SOUNDS;

/** What a car sounds like: itself, its gun and its giant thing. Its other skills are in skillSounds.ts. */
export interface Voice {
  engine?: SoundId;
  /** Its ordinary shots: leaving the barrel, landing on a car, landing on something solid. */
  shot?: SoundId;
  hit?: SoundId;
  hitWall?: SoundId;
  /** Its giant thing breaking, all of these at once, and the car itself going to pieces. */
  smash?: readonly SoundId[];
  wreck?: SoundId;
}

/** By car id. A new car that is not in here yet is silent until its sounds are made. */
const VOICES: Partial<Record<string, Voice>> = {
  toilet: { engine: 'engine', shot: 'shot', hit: 'splat', hitWall: 'splatWall', smash: ['smash'], wreck: 'wreck' },
  lavabo: { engine: 'lavaboEngine', shot: 'waterShot', hit: 'waterHit', hitWall: 'waterSpray', smash: ['lavaboSmash'], wreck: 'lavaboWreck' },
  pan: { engine: 'panEngine', shot: 'eggs', hit: 'eggHit', hitWall: 'eggWall', smash: ['panSmash', 'fireBlast'], wreck: 'panWreck' },
  refrigerator: { engine: 'fridgeEngine', shot: 'iceShot', hit: 'iceHit', hitWall: 'iceWall', smash: ['fridgeSmash'], wreck: 'fridgeWreck' },
  choppingBoard: { engine: 'boardEngine', shot: 'knife', hit: 'knifeHit', hitWall: 'knifeWall', smash: ['boardSmash'], wreck: 'boardWreck' },
  washingMachine: { engine: 'washerEngine', shot: 'laundry', hit: 'laundryHit', hitWall: 'laundryWall', smash: ['washerSmash'], wreck: 'washerWreck' },
  microwave: { engine: 'microwaveEngine', shot: 'zap', hit: 'zapHit', hitWall: 'zapWall', smash: ['microwaveSmash'], wreck: 'microwaveWreck' },
  toaster: { engine: 'toasterEngine', shot: 'toast', hit: 'toastHit', hitWall: 'toastWall', smash: ['toasterSmash'], wreck: 'toasterWreck' },
  riceCooker: { engine: 'cookerEngine', shot: 'riceShot', hit: 'riceHit', hitWall: 'riceWall', smash: ['cookerSmash', 'riceSet'], wreck: 'cookerWreck' },
  blender: { engine: 'blenderEngine', shot: 'fruit', hit: 'fruitHit', hitWall: 'fruitWall', smash: ['blenderSmash'], wreck: 'blenderWreck' },
};

const SILENT: Voice = {};
export const voiceOf = (car: string): Voice => VOICES[car] ?? SILENT;
