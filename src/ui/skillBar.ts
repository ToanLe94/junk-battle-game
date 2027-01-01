import type { CarState, SlotState } from '../game/car';
import { strongest } from '../game/effects';
import { allowed, pressureOf, ready, runningIn, skillIn } from '../game/kit';
import { ATTACK, FLAME, RAPID, SLOTS, gearOf, powerOf, type Skill, type Tuning } from '../game/tuning';
import { KIND_COLORS } from '../render/palette';
import { el, setText } from './dom';
import { ICONS, ITEM_ICONS, keyCap, svg } from './icons';

interface Tile {
  element: HTMLElement;
  icon: SVGSVGElement;
  /** Covers the part of the wait that is still to come. */
  cover: HTMLElement;
  seconds: HTMLElement;
  /** How many shots a weapon from the sky still has. */
  ammo: HTMLElement;
  /** How much longer an item makes this skill stronger, and the item whose colour it has: a place in KINDS. */
  boost: HTMLElement;
  kind: number;
  /** The name of its picture. */
  picture: string;
  /** The longest wait since the skill was last ready: with an item the same skill waits for a shorter time. */
  full: number;
  usable: boolean;
  down: boolean;
}

/** How long a skill stays on, in ticks, for those that do. The pressure before it counts as well. */
const lasting = (skill: Skill): number => (('duration' in skill && skill.duration) || 0) + (('windup' in skill && skill.windup) || 0);
/** What is left to wait. */
const inSeconds = (seconds: number): string => (seconds <= 0 ? '' : seconds < 1 ? seconds.toFixed(1) : String(Math.ceil(seconds)));

/** The four skills in the bottom right corner: which key, how long until ready, is it running, and does an item make it stronger. */
export class SkillBar {
  readonly element = el('div', { className: 'skills' });
  private readonly tiles = SLOTS.map((_, i) => buildTile(i));
  private readonly nothing = el('p', { className: 'none' }, 'Chưa có skill. Nhặt vật phẩm để mượn');
  /** Next to them while an item makes all four ready again in no time: how long it still does. */
  private readonly clock = buildClock();
  private model = -1;

  constructor() {
    this.element.append(this.clock.element, ...this.tiles.map((t) => t.element), this.nothing);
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
      const skill = runningIn(car, i, tuning) ?? skillIn(car, i, tuning);
      tile.element.hidden = !skill;
      if (!skill) return;
      shown++;
      updateTile(tile, car, slot, skill, i, tuning);
    });
    this.nothing.hidden = shown > 0;
    this.showRapid(strongest(car, 'rapid')?.time ?? 0, tuning);
  }

  private showRapid(left: number, tuning: Tuning): void {
    const { element, cover, seconds, note } = this.clock;
    this.element.classList.toggle('rapid', left > 0);
    element.hidden = left === 0;
    if (left === 0) return;
    const { duration, cooldown } = powerOf(RAPID, tuning)!;
    cover.style.transform = `scaleY(${Math.max(0, 1 - left / duration).toFixed(3)})`;
    setText(seconds, inSeconds(left / 60));
    setText(note, `hồi ${cooldown / 60}s`);
  }
}

function updateTile(tile: Tile, car: CarState, slot: SlotState, skill: Skill, i: number, tuning: Tuning): void {
  const { element } = tile;
  if (tile.picture !== skill.icon) {
    tile.picture = skill.icon;
    const icon = svg('0 0 48 48', ICONS[skill.icon]);
    tile.icon.replaceWith(icon);
    tile.icon = icon;
  }
  element.classList.toggle('boosted', slot.boost > 0);
  if (slot.boost > 0) {
    tile.boost.style.transform = `scaleX(${(slot.boost / tuning.boostTime).toFixed(3)})`;
    if (tile.kind !== slot.kind) element.style.setProperty('--slot', KIND_COLORS[(tile.kind = slot.kind)]);
  }

  const weapon = i === ATTACK && slot.boost === 0 ? gearOf(car.weapon, tuning) : null;
  element.classList.toggle('armed', !!weapon);
  if (weapon) element.style.setProperty('--slot', KIND_COLORS[(tile.kind = car.weapon)]);
  setText(tile.ammo, !weapon ? '' : car.weapon === FLAME ? `${(car.ammo / 60).toFixed(1)}s` : `×${car.ammo}`);

  const usable = ready(slot);
  if (usable && !tile.usable && i !== ATTACK) {
    element.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
  }
  tile.full = slot.wait === 0 ? 0 : Math.max(tile.full, slot.wait);

  const lasts = lasting(skill);
  /** It fills the tile, and then all of it comes out. */
  const pressure = pressureOf(car, i, tuning);
  const running = pressure === null && slot.active > 0 && (lasts > 0 || skill.template === 'leap'); // nobody can say how long a leap takes
  const left = pressure ?? (running ? (lasts > 0 ? 1 - slot.active / lasts : 0) : usable ? 0 : slot.wait / tile.full);
  tile.cover.style.transform = `scaleY(${Math.max(0, left).toFixed(3)})`;
  element.classList.toggle('running', running);
  element.classList.toggle('pressing', pressure !== null);
  element.classList.toggle('waiting', !running && !usable);
  element.classList.toggle('blocked', !car.alive || (!running && !allowed(car, i)));
  const seconds = running ? (lasts - slot.active) / 60 : usable ? 0 : slot.wait / 60;
  setText(tile.seconds, i === ATTACK ? '' : inSeconds(seconds));

  // Pressed, but there is nothing to give yet.
  if (slot.down && !tile.down && i !== ATTACK && !usable && slot.wait > tuning.rules.pressBuffer) {
    element.animate([0, -4, 4, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 220 });
  }
  tile.down = slot.down;
  tile.usable = usable;
}

function buildClock() {
  const [cover, seconds, note] = [el('i', {}), el('b', {}), el('span', {})];
  const face = el('div', { className: 'face' }, svg('0 0 48 48', ITEM_ICONS[RAPID]), cover, seconds);
  return { element: el('div', { className: 'clock', hidden: true, style: `--slot: ${KIND_COLORS[RAPID]}` }, face, note), cover, seconds, note };
}

function buildTile(i: number): Tile {
  const cover = el('i', {});
  const seconds = el('b', {});
  const boost = el('i', {});
  const ammo = el('em', {});
  const icon = svg('0 0 48 48', '');
  const element = el(
    'div', { className: 'skill', hidden: true },
    el('div', { className: 'left' }, boost),
    el('div', { className: 'face' }, icon, cover, seconds), ammo,
    keyCap(SLOTS[i]),
  );
  return { element, icon, cover, seconds, ammo, boost, kind: -1, picture: '', full: 0, usable: true, down: false };
}
