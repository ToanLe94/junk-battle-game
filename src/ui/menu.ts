import type { BotMode } from '../game/bots';
import { GOLD_KINDS, HAZARDS, KINDS, POWERS, RAPID, WEAPONS, gearOf, isGold, powerOf, strikesAll, type Tuning } from '../game/tuning';
import { SEATS } from '../net/lobby';
import { KIND_COLORS } from '../render/palette';
import { MOST_BOTS, prefersReducedMotion, type Settings } from '../settings';
import { CarSheet } from './carSheet';
import { el, setText } from './dom';
import { powerText } from './effectText';
import { ITEM_ICONS, heading, svg } from './icons';

/** The pictures of the arenas, by their id. */
const PICTURES = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../../assets/arenas/*.jpg', { query: '?url', import: 'default', eager: true }))
    .map(([path, url]) => [/([^/]+)\.jpg$/.exec(path)![1], url]),
);

const BOT_MODES: [mode: BotMode, label: string][] = [['still', 'Đứng yên'], ['roam', 'Chạy vòng'], ['fight', 'Đánh trả']];

const PLAYS: ['match' | 'practice', string][] = [['match', 'Vòng đấu'], ['practice', 'Luyện tập']];

const CONTROLS: [keys: string[], what: string][] = [
  [['W', 'S'], 'Ga; phanh và lùi'],
  [['A', 'D'], 'Bẻ lái'],
  [['Space'], 'Drift: giữ khi đang cua, nhả khi khói đổi màu để tăng tốc'],
  [['Chuột'], 'Nhìn và ngắm'],
  [['Chuột trái'], 'Bắn, giữ để bắn liên tục'],
  [['Chuột phải', 'Q'], 'Đặt bẫy'],
  [['E'], 'Khiên'],
  [['Shift'], 'Lao nhanh'],
  [['F'], 'Hoán Đổi: giữ và ngắm một xe (khi đã nhặt món vàng này)'],
  [['R'], 'Gỡ kẹt: dừng xe rồi bấm'],
  [['Tab'], 'Xem điểm của trận'],
  [['1', '…', '0'], 'Đổi xe (chỉ có ở bản thử)'],
  [['Esc'], 'Tạm dừng và về sảnh'],
];

/** Brings each item and each trap at once while the game is being made: those for skills in the order of KINDS, then RAPID, those that strike everybody, those of HAZARDS, and those of GEAR: first what is not golden. */
const ITEM_KEYS = ['T', 'Y', 'U', 'I', 'O', 'P'];
const POWER_KEYS = ['N', 'M'];
const HAZARD_KEYS = ['G', 'H', 'J', 'K'];
const GEAR_KEYS = ['Z', 'X', 'C', 'V', 'B', 'L', ';'];
const GOLD_KEYS = [',', '.', '/'];

/** Where GEAR begins among all that falls. */
const FIRST_GEAR = KINDS.length + HAZARDS.length + POWERS.length;

/** Radians that the car in the middle turns by for each pixel of dragging. */
const DRAG = 0.009;

/** Something that falls from the sky: its picture, its name and what it does. */
const drop = (kind: number, name: string, text: string): HTMLElement => el(
  'div', { className: 'drop', style: `--slot: ${KIND_COLORS[kind]}` },
  el('dt', { className: 'badge' }, svg('0 0 48 48', ITEM_ICONS[kind])), el('dd', {}, el('b', {}, name), `: ${text}`),
);
/** What a car keeps. */
const gearDrop = (kind: number, tuning: Tuning): HTMLElement => {
  const { name, text, amount, time } = gearOf(kind, tuning)!;
  return drop(kind, name, `${WEAPONS.includes(kind) || isGold(kind) ? '' : `+${amount}. `}${text}${isGold(kind) && amount > 1 ? ` (${time / 60} giây)` : ''}.`);
};
/** An item that is not for one skill. */
const powerDrop = (kind: number, tuning: Tuning): HTMLElement => {
  const power = powerOf(kind, tuning)!;
  return drop(kind, power.name, `${powerText(power)}. ${power.text}`);
};
const practice = (keys: string[]): HTMLElement =>
  el('p', { className: 'practice' }, el('span', {}, ...keys.map((k) => el('kbd', {}, k))), 'Gọi ngay từng loại, theo thứ tự trên (chỉ có ở bản thử)');

/** An arena to play in. */
export interface Place {
  id: string;
  name: string;
  text?: string;
}

export interface MenuActions {
  play(): void;
  restart(): void;
  /** Go on in another arena. */
  travel(arena: string): void;
  change(settings: Partial<Settings>): void;
  /** Turn the car in the middle, radians. */
  turn(by: number): void;
  /** Let it do a skill, as an item makes it if `kind` is not -1. */
  demo(slot: number, kind: number): void;
}

const PAGES = [['home', 'Sảnh'], ['guide', 'Vật phẩm'], ['keys', 'Điều khiển'], ['options', 'Cài đặt']] as const;
type Page = (typeof PAGES)[number][0];

/** The lobby, which is also the pause screen. The car in the middle is not a picture: it is drawn on the canvas behind this. */
export class Menu {
  readonly element: HTMLElement;
  private readonly playButton: HTMLButtonElement;
  private readonly again: HTMLButtonElement;
  private readonly carButtons = new Map<string, HTMLButtonElement>();
  private readonly pictures = new Map<string, HTMLImageElement>();
  private readonly tabs = new Map<Page, HTMLButtonElement>();
  private readonly pages = new Map<Page, HTMLElement>();
  private readonly sheet: CarSheet;
  /** What only makes sense in a match against bots on this computer, what only does in one with others, and the ways to choose between them. */
  private readonly alone: HTMLElement[] = [];
  private readonly together: HTMLElement[] = [];
  private readonly modes: HTMLButtonElement[] = [];
  private readonly bots: HTMLInputElement;
  /** What a room on the server decides by itself. */
  private readonly rules: HTMLElement;
  private readonly botsValue = el('output', {});
  private live = false;
  /** Has the match behind this begun? */
  private begun = false;
  private offered = '';

  /** `here` is the arena that is on the screen, `places` are those to choose from, and `lobby` is the way to play with others, if there is one. */
  constructor(
    here: Place, places: Place[], private tuning: Tuning, private readonly settings: Settings,
    actions: MenuActions, private readonly tuningPanel: HTMLElement | null, private readonly lobby: HTMLElement | null,
  ) {
    const alone = <T extends HTMLElement>(part: T): T => (this.alone.push(part), part);
    const together = <T extends HTMLElement>(part: T): T => (this.together.push(part), part);
    this.playButton = el('button', { className: 'play', onclick: actions.play }, 'Vào trận');
    this.again = el('button', { className: 'plain', onclick: actions.restart }, 'Chơi lại từ đầu');

    // --- on the left: against whom, and where ---
    const mode = (online: boolean, text: string): HTMLButtonElement => {
      const button = el('button', { onclick: () => { actions.change({ online }); this.refresh(); } }, text);
      this.modes.push(button);
      return button;
    };
    const arenas = places.map(({ id, name, text = '' }) => {
      const picture = el('img', { src: PICTURES[id], alt: '' });
      const button = el('button', { onclick: () => id !== here.id && actions.travel(id) }, picture, el('b', {}, name), el('small', {}, text));
      button.setAttribute('aria-pressed', String(id === here.id));
      return button;
    });
    const botsRow = slider('Số bot trên sân', { min: 0, max: MOST_BOTS, step: 1, value: settings.bots }, this.botsValue, (bots) => {
      actions.change({ bots });
      this.refresh();
    });
    this.bots = botsRow.querySelector('input')!;
    this.rules = el(
      'div', { className: 'rules' },
      choice('Kiểu chơi', PLAYS, settings.rounds ? 'match' : 'practice', (play) => actions.change({ rounds: play === 'match' })),
      choice('Bot làm gì', BOT_MODES, settings.botMode, (botMode) => actions.change({ botMode })),
      toggle('Cho vật phẩm và bẫy rơi', settings.items, (items) => actions.change({ items })),
    );
    const setup = el(
      'section', { className: 'frame setup' },
      ...(lobby ? [alone(el('div', { className: 'switch' }, mode(false, 'Đấu với bot'), mode(true, 'Chơi mạng')))] : []),
      alone(el('div', { className: 'arenas' }, el('h3', {}, 'Sân đấu'), ...arenas)),
      ...(places.some(({ id }) => id === here.id) ? [] : [el('p', { className: 'note' }, `Sân đấu: ${here.name}`)]),
      ...(lobby ? [lobby] : []),
      alone(botsRow),
      this.rules,
      this.again,
    );

    // --- below: the cars. On the right: what the chosen one is like ---
    const cars = el('section', { className: 'cars' });
    cars.setAttribute('aria-label', 'Chọn xe');
    tuning.cars.forEach((car) => {
      const picture = el('img', { alt: '', hidden: true });
      const button = el(
        'button', { onclick: () => actions.change({ car: car.id }) },
        picture, el('b', {}, car.name), el('small', {}, car.role),
      );
      this.pictures.set(car.id, picture);
      this.carButtons.set(car.id, button);
      cars.append(button);
    });
    this.sheet = new CarSheet(tuning, actions.demo);
    const stage = el(
      'div', { className: 'stage' },
      el('p', {}, 'Kéo để xoay xe. Bấm một skill để xem thử'),
      together(el('p', { className: 'note' }, 'Đang chơi mạng: xe mới dùng từ round sau.')),
    );
    stage.onpointerdown = (e) => stage.setPointerCapture(e.pointerId);
    stage.onpointermove = (e) => stage.hasPointerCapture(e.pointerId) && actions.turn(-e.movementX * DRAG);

    // --- the other pages ---
    const guide = el(
      'section', { className: 'board drops' },
      el(
        'div', {},
        heading('cube', 'Vật phẩm rơi'),
        el('p', {}, `Rơi xuống chỗ có cột sáng. Lái xe chạm vào là nhặt, một skill mạnh lên trong ${tuning.boostTime / 60} giây.`),
        el('dl', { className: 'items' }, ...tuning.items.map(({ name }, i) => drop(i, name, ITEM_TEXT[KINDS[i]])), powerDrop(RAPID, tuning)),
        alone(practice(ITEM_KEYS)),
      ),
      el(
        'div', {},
        heading('radar', 'Vật phẩm cả sân'),
        el('p', {}, `Cột sáng to, khoảng ${tuning.powerRules.every / 60} giây một món. Ai nhặt được thì mọi xe khác lãnh đủ, nên phải giành.`),
        el('dl', { className: 'powers' }, ...tuning.powers.flatMap((_, i) => (strikesAll(RAPID + i) ? [powerDrop(RAPID + i, tuning)] : []))),
        alone(practice(POWER_KEYS)),
        heading('radar', 'Đồ vàng'),
        el('p', {}, `Khoảng ${tuning.goldRules.every / 60} giây một món, rơi gần giữa vòm. Cả sân đều được báo.`),
        el('dl', { className: 'gold' }, ...GOLD_KINDS.map((kind) => gearDrop(kind, tuning))),
        alone(practice(GOLD_KEYS)),
      ),
      el(
        'div', {},
        heading('spikes', 'Bẫy rơi'),
        el('p', {}, 'Rơi xuống chỗ có vòng đỏ. Không nhặt được: lái tránh ra, hoặc dồn xe khác vào.'),
        el('dl', { className: 'harms' }, ...tuning.hazards.map(({ name, text, life, root, blast }, i) =>
          drop(KINDS.length + i, name, `${blast ? `nổ sau ${life / 60} giây` : `trói ${root / 60} giây`}. ${text}`))),
        alone(practice(HAZARD_KEYS.slice(0, HAZARDS.length))),
      ),
      el(
        'div', {},
        heading('cube', 'Đồ tiếp tế'),
        el('p', {}, 'Rơi gần các xe. Vũ khí thay chuột trái cho tới khi hết đạn.'),
        el('dl', { className: 'gear' }, ...tuning.gear.flatMap((_, i) => (isGold(FIRST_GEAR + i) ? [] : [gearDrop(FIRST_GEAR + i, tuning)]))),
        alone(practice(GEAR_KEYS)),
      ),
    );
    const keys = el(
      'section', { className: 'board controls' },
      heading('keys', 'Điều khiển'),
      el('dl', {}, ...CONTROLS.flatMap(([names, what]) => [
        el('dt', {}, ...names.map((k) => (k === '…' ? k : el('kbd', {}, k)))),
        el('dd', {}, what),
      ])),
      el('p', { className: 'note' }, 'Tay cầm cũng chơi được: cắm vào rồi bấm Start.'),
    );
    const sensitivityValue = el('output', {}, settings.sensitivity.toFixed(1));
    const percent = (v: number) => `${Math.round(v * 100)}%`;
    const volumeValue = el('output', {}, percent(settings.volume));
    const options = el(
      'section', { className: 'board options' },
      heading('gear', 'Cài đặt'),
      slider('Âm lượng', { min: 0, max: 1, step: 0.05, value: settings.volume }, volumeValue, (v) => {
        setText(volumeValue, percent(v));
        actions.change({ volume: v });
      }),
      slider('Độ nhạy chuột', { min: 0.2, max: 3, step: 0.1, value: settings.sensitivity }, sensitivityValue, (v) => {
        setText(sensitivityValue, v.toFixed(1));
        actions.change({ sensitivity: v });
      }),
      toggle('Đảo trục dọc của chuột', settings.invertY, (invertY) => actions.change({ invertY })),
      toggle('Đèn neon tỏa sáng (tắt đi nếu máy chạy chậm)', settings.glow, (glow) => actions.change({ glow })),
      toggle('Giảm chuyển động (góc nhìn đứng yên, không rung)', prefersReducedMotion(settings), (reducedMotion) => actions.change({ reducedMotion })),
    );
    if (tuningPanel) {
      tuningPanel.hidden = true;
      options.append(alone(el('button', { className: 'plain', onclick: (e) => this.toggleTuning(e.currentTarget as HTMLElement) }, 'Mở bảng chỉnh số')));
    }

    const home = el('main', { className: 'page home' }, setup, stage, this.sheet.element, cars);
    const page = (...parts: HTMLElement[]) => el('main', { className: 'page' }, ...parts);
    const all: Record<Page, HTMLElement> = { home, guide: page(guide), keys: page(keys), options: page(options, ...(tuningPanel ? [tuningPanel] : [])) };
    const nav = el('nav', {});
    for (const [id, text] of PAGES) {
      const button = el('button', { onclick: () => this.open(id) }, text);
      this.tabs.set(id, button);
      this.pages.set(id, all[id]);
      nav.append(button);
    }
    this.element = el('div', { className: 'menu' }, el('header', { className: 'top' }, el('h1', {}, 'Junk ', el('b', {}, 'Battle')), nav, this.playButton), ...this.pages.values());
    this.open('home');
    this.markCar(settings.car);
    this.refresh();
  }

  private open(page: Page): void {
    for (const [id, part] of this.pages) part.hidden = id !== page;
    for (const [id, tab] of this.tabs) {
      if (id === page) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
  }

  /** What there is to choose, and what the big button does. */
  private refresh(): void {
    const { live, begun } = this;
    const online = live || (!!this.lobby && this.settings.online);
    for (const part of this.alone) part.hidden = live;
    for (const part of this.together) part.hidden = !live;
    this.modes.forEach((button, i) => button.setAttribute('aria-pressed', String((i === 1) === online)));
    if (this.lobby) this.lobby.hidden = !online;
    this.element.classList.toggle('online', online);
    this.rules.hidden = online;
    this.again.hidden = online || !begun;
    // A room has fewer places than there is room for on this computer.
    this.bots.max = String(online ? SEATS - 1 : MOST_BOTS);
    this.bots.value = String(this.settings.bots);
    setText(this.botsValue, this.bots.value);
    setText(this.playButton, this.offered || (online && !live ? 'Chơi nhanh' : begun ? 'Chơi tiếp' : 'Vào trận'));
  }

  /** Is the match one with others? Then its rules are not for this player to change. */
  setLive(live: boolean): void {
    this.live = live;
    this.begun = false;
    if (this.tuningPanel && live) this.tuningPanel.hidden = true;
    this.refresh();
  }

  /** The big button does something else for once, or '' for what it usually does. */
  offer(text: string): void {
    this.offered = text;
    this.refresh();
  }

  show(open: boolean): void {
    // Once the game has loaded it is shown again: whoever has turned to another page by then stays there.
    const shown = !this.element.hidden;
    this.element.hidden = !open;
    if (!open) {
      this.begun = true;
      return;
    }
    this.refresh();
    if (!shown) this.open('home');
    if (!this.element.contains(document.activeElement)) this.playButton.focus({ preventScroll: true });
  }

  /** Show which car is chosen, and describe it. */
  markCar(id: string): void {
    for (const [car, button] of this.carButtons) button.setAttribute('aria-pressed', String(car === id));
    this.sheet.describe(id);
  }

  /** The numbers have changed. */
  retune(tuning: Tuning): void {
    this.tuning = this.sheet.tuning = tuning;
    this.sheet.describe(this.settings.car);
  }

  /** What the cars look like, in the order of `tuning.cars`. */
  setPictures(pictures: string[]): void {
    this.tuning.cars.forEach(({ id }, i) => Object.assign(this.pictures.get(id)!, { src: pictures[i], hidden: false }));
  }

  private toggleTuning(button: HTMLElement): void {
    const panel = this.tuningPanel!;
    panel.hidden = !panel.hidden;
    setText(button, panel.hidden ? 'Mở bảng chỉnh số' : 'Đóng bảng chỉnh số');
  }
}

/** What each item does for any car. What it makes of the skills of one car is in the description of that car. */
const ITEM_TEXT: Record<(typeof KINDS)[number], string> = {
  giant: 'súng ném ra một món đồ khổng lồ, mỗi xe một món riêng.',
  trap: 'bẫy to hơn, giữ lâu hơn hoặc mạnh hơn.',
  defense: 'khiên mạnh hơn hẳn, nhiều xe còn bật đạn lại hoặc đẩy văng kẻ ở gần.',
  move: 'cú lao mạnh nhất của xe, có xe còn bay lên hoặc húc văng đối thủ.',
  fan: 'súng bắn cả chùm hoặc phun cả luồng về phía trước.',
};

function slider(
  label: string, range: { min: number; max: number; step: number; value: number }, output: HTMLElement, change: (v: number) => void,
): HTMLElement {
  const input = el('input', { type: 'range', min: String(range.min), max: String(range.max), step: String(range.step) });
  input.value = String(range.value);
  input.oninput = () => change(input.valueAsNumber);
  return el('label', { className: 'row' }, el('span', {}, label), input, output);
}

/** One of a few, side by side. */
function choice<T extends string>(label: string, options: [value: T, text: string][], chosen: T, change: (value: T) => void): HTMLElement {
  return el(
    'fieldset', { className: 'choice' },
    el('legend', {}, label),
    ...options.map(([value, text]) => el(
      'label', {},
      el('input', { type: 'radio', name: label, value, checked: value === chosen, onchange: () => change(value) }),
      el('span', {}, text),
    )),
  );
}

function toggle(label: string, checked: boolean, change: (on: boolean) => void): HTMLElement {
  const input = el('input', { type: 'checkbox', checked });
  input.onchange = () => change(input.checked);
  return el('label', { className: 'row check' }, input, el('span', {}, label));
}
