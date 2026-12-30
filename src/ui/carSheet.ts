import { ATTACK, RAPID, SLOTS, type ClassId, type SlotName, type Tuning } from '../game/tuning';
import { KIND_COLORS } from '../render/palette';
import { skillFacts, statsOf } from './carStats';
import { el } from './dom';
import { powerText } from './effectText';
import { ICONS, ITEM_ICONS, keyCap, svg } from './icons';

export const CLASS_NAMES: Record<ClassId, string> = { light: 'Nhẹ', medium: 'Trung', heavy: 'Nặng' };

/** Everything that works a skill. The trap has a key as well, for a mouse or a hand that is short of a button. */
const keysOf = (slot: SlotName): HTMLElement[] => [keyCap(slot), ...(slot === 'trap' ? [el('kbd', {}, 'Q')] : [])];

/** The description of the car that is chosen: what it is for, how it compares with the others, and what its skills do. */
export class CarSheet {
  readonly element = el('section', { className: 'frame sheet' });
  /** The skills as they are, or as the items make them. */
  private strong = false;
  private id = '';

  /** `show` lets the car in the middle of the lobby do a skill. `kind`: as this item makes it, a place in KINDS, or -1. */
  constructor(public tuning: Tuning, private readonly show: (slot: number, kind: number) => void) {}

  describe(id: string): void {
    this.id = id;
    const car = this.tuning.cars.find((c) => c.id === id)!;
    const stats = statsOf(car, this.tuning.cars).map(({ label, text, share }) => el(
      'div', { className: 'stat' },
      el('span', {}, label), el('b', {}, text), el('div', { className: 'meter' }, el('i', { style: `width: ${(share * 100).toFixed(0)}%` })),
    ));
    const tab = (text: string, strong: boolean): HTMLElement => {
      const button = el('button', { onclick: () => this.turn(strong) }, text);
      button.setAttribute('aria-pressed', String(this.strong === strong));
      return button;
    };
    this.element.replaceChildren(
      el('header', {}, el('h2', {}, car.name), el('span', { className: 'chip' }, car.role), el('span', { className: 'chip dim' }, `Hạng ${CLASS_NAMES[car.carClass].toLowerCase()}`)),
      el('p', { className: 'about' }, car.text),
      el('div', { className: 'stats' }, ...stats),
      el('div', { className: 'switch' }, tab('Skill', false), tab('Khi nhặt vật phẩm', true)),
      ...this.skills(),
    );
  }

  private turn(strong: boolean): void {
    this.strong = strong;
    this.describe(this.id);
    this.element.querySelector<HTMLElement>('.switch [aria-pressed="true"]')!.focus();
  }

  private skills(): HTMLElement[] {
    const { tuning } = this;
    const car = tuning.cars.find((c) => c.id === this.id)!;
    const kit = el('div', { className: 'kit', hidden: this.strong }, ...(car.kit ?? []).map((skill, i) => el(
      'button', { className: 'skillRow', title: 'Bấm để xem xe diễn thử', onclick: () => this.show(i, -1) },
      el('span', { className: 'tile' }, svg('0 0 48 48', ICONS[skill.icon])),
      el('span', {}, el('span', { className: 'name' }, el('b', {}, skill.name), el('span', {}, ...keysOf(SLOTS[i]))), el('small', {}, skill.text), el('small', { className: 'facts' }, skillFacts(skill).join(' · '))),
    )));
    const rapid = tuning.powers[0];
    const boosts = el(
      'div', { className: 'boosts', hidden: !this.strong },
      ...car.boosted.map((skill, i) => {
        const { name, slot } = tuning.items[i];
        return el(
          'button', { className: 'skillRow', title: 'Bấm để xem xe diễn thử', style: `--slot: ${KIND_COLORS[i]}`, onclick: () => this.show(slot, i) },
          el('span', { className: 'tile item' }, svg('0 0 48 48', ITEM_ICONS[i])),
          // The skills for the attack have a name of their own. The others are the same skill, only stronger.
          el('span', {}, el('b', {}, name), slot === ATTACK ? `: ${skill.name}` : '', el('small', {}, skill.text)),
        );
      }),
      el(
        'div', { className: 'skillRow', style: `--slot: ${KIND_COLORS[RAPID]}` },
        el('span', { className: 'tile item' }, svg('0 0 48 48', ITEM_ICONS[RAPID])),
        el('span', {}, el('b', {}, rapid.name), `: ${powerText(rapid)}`, el('small', {}, rapid.text)),
      ),
    );
    return [kit, boosts];
  }
}
