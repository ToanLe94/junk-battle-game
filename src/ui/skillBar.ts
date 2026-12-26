import type { CarState, SlotState } from '../game/car';
import { allowed } from '../game/skills';
import { ATTACK, SLOTS, type Skill, type Tuning } from '../game/tuning';
import { el, setText } from './dom';
import { SKILL_ICONS, keyCap, svg } from './icons';

interface Tile {
  element: HTMLElement;
  /** Covers the part of the wait that is still to come. */
  cover: HTMLElement;
  seconds: HTMLElement;
  /** The longest wait since the skill was last ready, because some skills take longer the more they are used. */
  full: number;
  down: boolean;
}

/** How long a skill stays on, in ticks, for those that do. */
const lasting = (skill: Skill): number => (skill.template === 'ward' ? skill.duration : skill.template === 'stealth' ? skill.maxTime : 0);

/** The four skills in the bottom right corner: which key, how long until ready, and is it running. */
export class SkillBar {
  readonly element = el('div', { className: 'skills' });
  private tiles: Tile[] = [];
  private model = -1;

  update(car: CarState, tuning: Tuning): void {
    const { kit } = tuning.cars[car.model];
    if (this.model !== car.model) {
      this.model = car.model;
      this.tiles = kit?.map(buildTile) ?? [];
      const nothing = el('p', { className: 'none' }, 'Chưa có skill: chỉ lái và đâm xe');
      this.element.replaceChildren(...(kit ? this.tiles.map((t) => t.element) : [nothing]));
    }
    kit?.forEach((skill, i) => this.updateTile(this.tiles[i], car, car.slots[i], skill, i, tuning));
  }

  private updateTile(tile: Tile, car: CarState, slot: SlotState, skill: Skill, i: number, tuning: Tuning): void {
    const { element } = tile;
    if (tile.full > 0 && slot.wait === 0 && i !== ATTACK) {
      element.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
    }
    tile.full = slot.wait === 0 ? 0 : Math.max(tile.full, slot.wait);

    const running = lasting(skill) > 0 && slot.active > 0;
    const left = running ? 1 - slot.active / lasting(skill) : tile.full > 0 ? slot.wait / tile.full : 0;
    tile.cover.style.transform = `scaleY(${left.toFixed(3)})`;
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
}

function buildTile(skill: Skill, i: number): Tile {
  const cover = el('i', {});
  const seconds = el('b', {});
  const element = el(
    'div', { className: 'skill', title: skill.name },
    el('div', { className: 'face' }, svg('0 0 48 48', SKILL_ICONS[skill.template]), cover, seconds),
    keyCap(SLOTS[i]),
  );
  return { element, cover, seconds, full: 0, down: false };
}
