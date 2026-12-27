import type { CarState, SlotState } from '../game/car';
import { allowed, skillIn } from '../game/skills';
import { ATTACK, SLOTS, type Skill, type Tuning } from '../game/tuning';
import { SLOT_COLORS } from '../render/palette';
import { el, setText } from './dom';
import { keyCap, skillIcon, svg } from './icons';

interface Tile {
  element: HTMLElement;
  icon: SVGSVGElement;
  /** Covers the part of the wait that is still to come. */
  cover: HTMLElement;
  seconds: HTMLElement;
  /** How much longer an item makes this skill stronger. */
  boost: HTMLElement;
  /** What the icon shows: the markup of its picture. */
  picture: string | null;
  /** The longest wait since the skill was last ready, because some skills take longer the more they are used. */
  full: number;
  down: boolean;
}

/** How long a skill stays on, in ticks, for those that do. */
const lasting = (skill: Skill): number => (skill.template === 'ward' ? skill.duration : skill.template === 'stealth' ? skill.maxTime : 0);

/** The four skills in the bottom right corner: which key, how long until ready, is it running, and does an item make it stronger. */
export class SkillBar {
  readonly element = el('div', { className: 'skills' });
  private readonly tiles = SLOTS.map((_, i) => buildTile(i));
  private readonly nothing = el('p', { className: 'none' }, 'Chưa có skill. Nhặt vật phẩm để mượn');
  private model = -1;

  constructor() {
    this.element.append(...this.tiles.map((t) => t.element), this.nothing);
  }

  update(car: CarState, tuning: Tuning): void {
    if (this.model !== car.model) {
      this.model = car.model;
      for (const tile of this.tiles) tile.full = 0; // another car, another set of waits
    }
    let shown = 0;
    this.tiles.forEach((tile, i) => {
      const slot = car.slots[i];
      // What an item began goes on after the item is over, even when it was only borrowed.
      const skill = slot.active > 0 && slot.strong ? tuning.cars[car.model].boosted[i] : skillIn(car, i, tuning);
      tile.element.hidden = !skill;
      if (!skill) return;
      shown++;
      updateTile(tile, car, slot, skill, i, tuning);
    });
    this.nothing.hidden = shown > 0;
  }
}

function updateTile(tile: Tile, car: CarState, slot: SlotState, skill: Skill, i: number, tuning: Tuning): void {
  const { element } = tile;
  const picture = skillIcon(skill);
  if (tile.picture !== picture) {
    tile.picture = picture;
    const icon = svg('0 0 48 48', picture);
    tile.icon.replaceWith(icon);
    tile.icon = icon;
  }
  element.classList.toggle('boosted', slot.boost > 0);
  if (slot.boost > 0) tile.boost.style.transform = `scaleX(${(slot.boost / tuning.boostTime).toFixed(3)})`;

  if (tile.full > 0 && slot.wait === 0 && i !== ATTACK) {
    element.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
  }
  tile.full = slot.wait === 0 ? 0 : Math.max(tile.full, slot.wait);

  const running = lasting(skill) > 0 && slot.active > 0;
  const left = running ? 1 - slot.active / lasting(skill) : tile.full > 0 ? slot.wait / tile.full : 0;
  tile.cover.style.transform = `scaleY(${Math.max(0, left).toFixed(3)})`;
  element.classList.toggle('running', running);
  element.classList.toggle('waiting', !running && slot.wait > 0);
  // Reappearing is the one thing a hidden car can do, so that tile stays lit.
  element.classList.toggle('blocked', !car.alive || (!running && !allowed(car, i)));
  const seconds = running ? (lasting(skill) - slot.active) / 60 : slot.wait / 60;
  setText(tile.seconds, i === ATTACK || seconds <= 0 ? '' : seconds < 1 ? seconds.toFixed(1) : String(Math.ceil(seconds)));

  // Pressed, but there is nothing to give yet.
  if (slot.down && !tile.down && i !== ATTACK && slot.wait > tuning.rules.pressBuffer) {
    element.animate([0, -4, 4, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 220 });
  }
  tile.down = slot.down;
}

function buildTile(i: number): Tile {
  const cover = el('i', {});
  const seconds = el('b', {});
  const boost = el('i', {});
  const icon = svg('0 0 48 48', '');
  const element = el(
    'div', { className: 'skill', hidden: true, style: `--slot: ${SLOT_COLORS[i]}` },
    el('div', { className: 'left' }, boost),
    el('div', { className: 'face' }, icon, cover, seconds),
    keyCap(SLOTS[i]),
  );
  return { element, icon, cover, seconds, boost, picture: null, full: 0, down: false };
}
