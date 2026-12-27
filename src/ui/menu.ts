import type { BotMode } from '../game/bots';
import { SLOTS, type CarSpec, type ClassId, type SlotName, type Tuning } from '../game/tuning';
import { KIND_COLORS } from '../render/palette';
import { prefersReducedMotion, type Settings } from '../settings';
import { el, setText } from './dom';
import { ITEM_ICONS, keyCap, svg } from './icons';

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

export interface MenuActions {
  play(): void;
  restart(): void;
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

  /** `seconds` is how long an item lasts. */
  constructor(
    arena: string, private readonly cars: CarSpec[], private readonly items: Tuning['items'], seconds: number, settings: Settings,
    actions: MenuActions, private readonly tuningPanel: HTMLElement | null,
  ) {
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

    const intro = el(
      'section', { className: 'panel intro' },
      el('h1', {}, 'Junk Battle'),
      el('p', { className: 'lead' }, `Bản thử bắn, skill và vật phẩm. Sân đấu: ${arena}`),
      this.playButton,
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
      el('h2', {}, 'Cài đặt'),
      slider('Độ nhạy chuột', { min: 0.2, max: 3, step: 0.1, value: settings.sensitivity }, sensitivityValue, (v) => {
        setText(sensitivityValue, v.toFixed(1));
        actions.change({ sensitivity: v });
      }),
      slider('Số bot trên sân', { min: 0, max: 9, step: 1, value: settings.bots }, botsValue, (v) => {
        setText(botsValue, String(v));
        actions.change({ bots: v });
      }),
      choice('Bot làm gì', BOT_MODES, settings.botMode, (botMode) => actions.change({ botMode })),
      slider('Âm lượng', { min: 0, max: 1, step: 0.05, value: settings.volume }, volumeValue, (v) => {
        setText(volumeValue, percent(v));
        actions.change({ volume: v });
      }),
      toggle('Đảo trục dọc của chuột', settings.invertY, (invertY) => actions.change({ invertY })),
      toggle('Đèn neon tỏa sáng (tắt đi nếu máy chạy chậm)', settings.glow, (glow) => actions.change({ glow })),
      toggle('Giảm chuyển động (góc nhìn đứng yên, không rung)', prefersReducedMotion(settings), (reducedMotion) => actions.change({ reducedMotion })),
      el('button', { className: 'plain', onclick: actions.restart }, 'Về vạch xuất phát'),
    );
    const drops = el(
      'section', { className: 'panel drops' },
      el('h2', {}, 'Vật phẩm rơi'),
      el('p', {}, `Rơi xuống chỗ có cột sáng. Lái xe chạm vào là nhặt, một skill mạnh lên trong ${seconds} giây.`),
      this.boosts,
      toggle('Cho vật phẩm rơi', settings.items, (on) => actions.change({ items: on })),
      el('p', {}, ...ITEM_KEYS.map((k) => el('kbd', {}, k)), 'Gọi ngay từng loại, theo thứ tự trên (chỉ có ở bản thử)'),
    );
    if (tuningPanel) {
      tuningPanel.hidden = true;
      this.tuningButton = el('button', { className: 'plain', onclick: () => this.toggleTuning() }, 'Mở bảng chỉnh số');
      options.append(this.tuningButton);
    }

    this.element = el('div', { className: 'menu' }, intro, options, drops, ...(tuningPanel ? [tuningPanel] : []));
    // A click anywhere outside the panels also starts the game.
    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) actions.play();
    });
    this.markCar(settings.car);
  }

  show(open: boolean): void {
    this.element.hidden = !open;
    if (open) this.playButton.focus({ preventScroll: true });
    else setText(this.playButton, 'Bấm để chơi tiếp');
  }

  /** Show which car is chosen, what its four skills are, and what the items make of them. */
  markCar(id: string): void {
    for (const [car, button] of this.carButtons) button.setAttribute('aria-pressed', String(car === id));
    const car = this.cars.find((c) => c.id === id)!;
    const rows = car.kit?.flatMap((skill, i) => [el('dt', {}, ...keysOf(SLOTS[i])), el('dd', {}, el('b', {}, skill.name), `. ${skill.text}`)]);
    this.skills.replaceChildren(
      el('h2', {}, `Skill của ${car.name}`),
      rows ? el('dl', {}, ...rows) : el('p', {}, 'Chưa có, xe này chỉ lái và đâm xe. Nhặt vật phẩm thì mượn được skill. Hiện chỉ Bồn Cầu có đủ 4 skill.'),
    );
    this.boosts.replaceChildren(...car.boosted.flatMap((skill, i) => [
      el('dt', { className: 'badge', style: `--slot: ${KIND_COLORS[i]}` }, svg('0 0 48 48', ITEM_ICONS[i])),
      el('dd', {}, el('b', {}, this.items[i].name), skill.template === 'hurl' ? `. Bắn ra ${skill.name.toLowerCase()}` : '', `. ${skill.text}`),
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
