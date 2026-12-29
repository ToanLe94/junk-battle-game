import type { BotMode } from '../game/bots';
import { ATTACK, SLOTS, type CarSpec, type ClassId, type SlotName, type Tuning } from '../game/tuning';
import { KIND_COLORS } from '../render/palette';
import { prefersReducedMotion, type Settings } from '../settings';
import { el, setText } from './dom';
import { ITEM_ICONS, keyCap, svg } from './icons';

/** The pictures of the arenas, by their id. */
const PICTURES = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../../assets/arenas/*.jpg', { query: '?url', import: 'default', eager: true }))
    .map(([path, url]) => [/([^/]+)\.jpg$/.exec(path)![1], url]),
);

const CLASS_NAMES: Record<ClassId, string> = { light: 'Nhẹ', medium: 'Trung', heavy: 'Nặng' };

const BOT_MODES: [mode: BotMode, label: string][] = [['still', 'Đứng yên'], ['roam', 'Chạy vòng'], ['fight', 'Đánh trả']];

const CONTROLS: [keys: string[], what: string][] = [
  [['W', 'S'], 'Ga; phanh và lùi'],
  [['A', 'D'], 'Bẻ lái'],
  [['Space'], 'Drift: giữ khi đang cua, nhả khi khói đổi màu để tăng tốc'],
  [['Chuột'], 'Nhìn và ngắm'],
  [['R'], 'Gỡ kẹt: dừng xe rồi bấm'],
  [['1', '…', '0'], 'Đổi xe ngay lúc chạy (chỉ có ở bản thử)'],
  [['Esc'], 'Tạm dừng và mở bảng này'],
];

/** Brings each item at once while the game is being made, in the order of KINDS. */
const ITEM_KEYS = ['T', 'Y', 'U', 'I', 'O'];

/** Everything that works a skill. The trap has a key as well, for a mouse or a hand that is short of a button. */
const keysOf = (slot: SlotName): HTMLElement[] => [keyCap(slot), ...(slot === 'trap' ? [el('kbd', {}, 'Q')] : [])];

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
}

/** The start and pause screen. */
export class Menu {
  readonly element: HTMLElement;
  private readonly playButton: HTMLButtonElement;
  private readonly carButtons = new Map<string, HTMLButtonElement>();
  private readonly tuningButton: HTMLButtonElement | null = null;
  private readonly skills = el('div', { className: 'kit' });
  private readonly boosts = el('dl', { className: 'boosts' });
  /** What only makes sense in a match against bots on this computer, and what only does in one with others. */
  private readonly alone: HTMLElement[] = [];
  private readonly together: HTMLElement[] = [];

  /** `here` is the arena that is on the screen, `places` are those to choose from. `seconds` is how long an item lasts, and `lobby` the way to play with others, if there is one. */
  constructor(
    here: Place, places: Place[], private readonly cars: CarSpec[], private readonly items: Tuning['items'], seconds: number, settings: Settings,
    actions: MenuActions, private readonly tuningPanel: HTMLElement | null, lobby: HTMLElement | null,
  ) {
    const alone = <T extends HTMLElement>(part: T): T => (this.alone.push(part), part);
    const together = <T extends HTMLElement>(part: T): T => (this.together.push(part), part);
    this.playButton = el('button', { className: 'play', onclick: actions.play }, 'Bấm để chơi');

    const picker = el('div', { className: 'cars' });
    cars.forEach((car, i) => {
      const button = el(
        'button', { onclick: () => actions.change({ car: car.id }) },
        el('kbd', {}, String((i + 1) % 10)),
        el('span', {}, el('b', {}, car.name), el('small', {}, `${CLASS_NAMES[car.carClass]}, ${car.hp} máu, ${car.topSpeed} m/s`)),
      );
      this.carButtons.set(car.id, button);
      picker.append(button);
    });

    const arenas = places.map(({ id, name, text = '' }) => {
      const picture = el('img', { src: PICTURES[id], alt: '' });
      const button = el('button', { onclick: () => id !== here.id && actions.travel(id) }, picture, el('b', {}, name), el('small', {}, text));
      button.setAttribute('aria-pressed', String(id === here.id));
      return button;
    });

    const intro = el(
      'section', { className: 'panel intro' },
      el('h1', {}, 'Junk Battle'),
      el('p', { className: 'lead' }, 'Bản thử bắn, skill, vật phẩm và chơi mạng', ...(places.some(({ id }) => id === here.id) ? [] : [`. Sân đấu: ${here.name}`])),
      this.playButton,
      alone(el('div', { className: 'arenas' }, el('h2', {}, 'Chọn sân'), ...arenas)),
      ...(lobby ? [lobby] : []),
      this.skills,
      el('h2', {}, 'Điều khiển'),
      el('dl', {}, ...CONTROLS.flatMap(([keys, what]) => [
        el('dt', {}, ...keys.map((k) => (k === '…' ? k : el('kbd', {}, k)))),
        el('dd', {}, what),
      ])),
    );

    const sensitivityValue = el('output', {}, settings.sensitivity.toFixed(1));
    const botsValue = el('output', {}, String(settings.bots));
    const percent = (v: number) => `${Math.round(v * 100)}%`;
    const volumeValue = el('output', {}, percent(settings.volume));
    const options = el(
      'section', { className: 'panel options' },
      el('h2', {}, 'Chọn xe'),
      picker,
      together(el('p', { className: 'note' }, 'Đang chơi mạng: xe mới dùng từ lần xuất hiện sau.')),
      el('h2', {}, 'Cài đặt'),
      slider('Độ nhạy chuột', { min: 0.2, max: 3, step: 0.1, value: settings.sensitivity }, sensitivityValue, (v) => {
        setText(sensitivityValue, v.toFixed(1));
        actions.change({ sensitivity: v });
      }),
      alone(slider('Số bot trên sân', { min: 0, max: 9, step: 1, value: settings.bots }, botsValue, (v) => {
        setText(botsValue, String(v));
        actions.change({ bots: v });
      })),
      alone(choice('Bot làm gì', BOT_MODES, settings.botMode, (botMode) => actions.change({ botMode }))),
      slider('Âm lượng', { min: 0, max: 1, step: 0.05, value: settings.volume }, volumeValue, (v) => {
        setText(volumeValue, percent(v));
        actions.change({ volume: v });
      }),
      toggle('Đảo trục dọc của chuột', settings.invertY, (invertY) => actions.change({ invertY })),
      toggle('Đèn neon tỏa sáng (tắt đi nếu máy chạy chậm)', settings.glow, (glow) => actions.change({ glow })),
      toggle('Giảm chuyển động (góc nhìn đứng yên, không rung)', prefersReducedMotion(settings), (reducedMotion) => actions.change({ reducedMotion })),
      alone(el('button', { className: 'plain', onclick: actions.restart }, 'Về vạch xuất phát')),
    );
    const drops = el(
      'section', { className: 'panel drops' },
      el('h2', {}, 'Vật phẩm rơi'),
      el('p', {}, `Rơi xuống chỗ có cột sáng. Lái xe chạm vào là nhặt, một skill mạnh lên trong ${seconds} giây.`),
      this.boosts,
      alone(toggle('Cho vật phẩm rơi', settings.items, (on) => actions.change({ items: on }))),
      alone(el('p', {}, ...ITEM_KEYS.map((k) => el('kbd', {}, k)), 'Gọi ngay từng loại, theo thứ tự trên (chỉ có ở bản thử)')),
    );
    if (tuningPanel) {
      tuningPanel.hidden = true;
      this.tuningButton = alone(el('button', { className: 'plain', onclick: () => this.toggleTuning() }, 'Mở bảng chỉnh số'));
      options.append(this.tuningButton);
    }

    this.element = el('div', { className: 'menu' }, intro, options, drops, ...(tuningPanel ? [tuningPanel] : []));
    // A click anywhere outside the panels also starts the game.
    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) actions.play();
    });
    this.markCar(settings.car);
    this.setLive(false);
  }

  /** Is the match one with others? Then its rules are not for this player to change. */
  setLive(live: boolean): void {
    for (const part of this.alone) part.hidden = live;
    for (const part of this.together) part.hidden = !live;
    if (live && this.tuningPanel && !this.tuningPanel.hidden) this.toggleTuning();
  }

  /** What the big button does, in a few words. */
  offer(text: string): void {
    setText(this.playButton, text);
  }

  show(open: boolean): void {
    this.element.hidden = !open;
    if (open) this.playButton.focus({ preventScroll: true });
    else this.offer('Bấm để chơi tiếp');
  }

  /** Show which car is chosen, what its four skills are, and what the items make of them. */
  markCar(id: string): void {
    for (const [car, button] of this.carButtons) button.setAttribute('aria-pressed', String(car === id));
    const car = this.cars.find((c) => c.id === id)!;
    const rows = car.kit?.flatMap((skill, i) => [el('dt', {}, ...keysOf(SLOTS[i])), el('dd', {}, el('b', {}, skill.name), `. ${skill.text}`)]);
    this.skills.replaceChildren(
      el('h2', {}, `Skill của ${car.name}`),
      rows ? el('dl', {}, ...rows) : el('p', {}, 'Chưa có, xe này chỉ lái và đâm xe. Nhặt vật phẩm thì mượn được skill.'),
    );
    this.boosts.replaceChildren(...car.boosted.flatMap((skill, i) => [
      el('dt', { className: 'badge', style: `--slot: ${KIND_COLORS[i]}` }, svg('0 0 48 48', ITEM_ICONS[i])),
      // The skills for the attack have a name of their own. The others are the same skill, only stronger.
      el('dd', {}, el('b', {}, this.items[i].name), this.items[i].slot === ATTACK ? `: ${skill.name}` : '', `. ${skill.text}`),
    ]));
  }

  private toggleTuning(): void {
    if (!this.tuningPanel || !this.tuningButton) return;
    this.tuningPanel.hidden = !this.tuningPanel.hidden;
    setText(this.tuningButton, this.tuningPanel.hidden ? 'Mở bảng chỉnh số' : 'Đóng bảng chỉnh số');
  }
}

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
