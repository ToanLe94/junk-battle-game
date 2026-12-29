import type { CarState } from '../game/car';
import { culprit } from '../game/effects';
import type { Tuning } from '../game/tuning';
import type { Pose } from '../render/carView';
import { el, setText } from './dom';
import { effectText } from './effectText';
import { svg } from './icons';
import type { Spot } from './words';

/** Further away than this, a plate would only be a smudge. */
const FAR = 80;
/** Hits on the same car within this many seconds add up to one number. */
const ADD_UP = 0.6;

/** The car whose trap ties up the wheels with dirty dishes. Whoever is in there gets a sign, their driver too. */
const SNARE = 'lavabo';
const PADLOCK = `<path fill="none" stroke="#171a2b" stroke-width="8" d="M6.500 14V9.500a5.500 5.500 0 0 1 11 0V14"/><path fill="none" stroke="#dfe7f2" stroke-width="3.600" d="M6.500 15V9.500a5.500 5.500 0 0 1 11 0V15"/>
  <rect x="1.500" y="13" width="21" height="15.500" rx="3.500" fill="#aab6c9" stroke="#171a2b" stroke-width="2.400"/><path fill="#171a2b" d="M12 17a2.500 2.500 0 0 1 1.300 4.600V25h-2.600v-3.400A2.500 2.500 0 0 1 12 17z"/>`;

interface Plate {
  element: HTMLElement;
  name: HTMLElement;
  bar: HTMLElement;
  lost: HTMLElement;
  effects: HTMLElement;
  rooted: HTMLElement;
}

interface Total {
  element: HTMLElement;
  sum: number;
  left: number;
}

/** Names and health over the other cars, what holds them, and the numbers that jump off them. */
export class Plates {
  readonly element = el('div', { className: 'plates' });
  private plates: Plate[] = [];
  private readonly totals = new Map<number, Total>();

  /** One plate per car. Over the player's own there is only the sign. */
  reset(names: string[], colors: string[]): void {
    this.totals.clear();
    this.plates = names.map((name, i) => {
      const plate = {
        name: el('b', {}, name), bar: el('i', {}), lost: el('i', { className: 'lost' }), effects: el('span', {}),
        rooted: el('div', { className: 'rooted', hidden: true }, svg('0 0 24 30', PADLOCK), 'ROOTED!'),
        element: el('div', { className: 'plate', hidden: true, style: `--color: ${colors[i]}` }),
      };
      plate.element.append(plate.rooted, plate.name, el('div', { className: 'bar' }, plate.lost, plate.bar), plate.effects);
      return plate;
    });
    this.element.replaceChildren(...this.plates.map((p) => p.element));
  }

  rename(names: string[]): void {
    names.forEach((name, i) => setText(this.plates[i].name, name));
  }

  /** `me` is the player's own car, `sees` whether a point of the arena is in plain sight, and `spot` finds it on the page. */
  update(
    cars: CarState[], poses: Pose[], me: number, tuning: Tuning, dt: number,
    sees: (x: number, y: number, z: number) => boolean, spot: (x: number, y: number, z: number) => Spot,
  ): void {
    cars.forEach((c, i) => {
      const plate = this.plates[i];
      const { x, y, z } = poses[i];
      const { size, hp } = tuning.cars[c.model];
      const distance = Math.hypot(x - poses[me].x, z - poses[me].z);
      const rooted = c.alive && tuning.cars[culprit(c, 'root', cars)]?.id === SNARE;
      const near = c.alive && distance < FAR && (i !== me || rooted);
      const at = near && (i === me || sees(c.x, c.y + size.height * 0.8, c.z)) ? spot(x, y + size.height + 0.5, z) : null;
      plate.element.hidden = !at;
      if (!at) return;
      plate.element.classList.toggle('own', i === me);
      plate.rooted.hidden = !rooted;
      const scale = Math.max(0.62, Math.min(1, 1.15 - distance / 90));
      plate.element.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
      const share = `scaleX(${(c.hp / hp).toFixed(3)})`;
      if (plate.bar.style.transform !== share) plate.bar.style.transform = plate.lost.style.transform = share;
      const items = c.slots.flatMap(({ boost, kind }) => (boost > 0 ? [tuning.items[kind].name] : []));
      setText(plate.effects, [...items, ...effectText(c, tuning).map((e) => e.name)].join(' · '));
    });

    for (const [id, total] of this.totals) {
      total.left -= dt;
      if (total.left <= 0) this.totals.delete(id);
    }
  }

  /** The player took this much off a car. */
  number(car: number, amount: number, at: Spot): void {
    let total = this.totals.get(car);
    if (!total && at) {
      total = { element: el('div', { className: 'number' }), sum: 0, left: 0 };
      total.element.style.left = `${at.x}px`;
      total.element.style.top = `${at.y}px`;
      this.element.append(total.element);
      this.totals.set(car, total);
    }
    if (!total) return;
    const { element } = total;
    total.sum += amount;
    total.left = ADD_UP;
    setText(element, String(Math.max(1, Math.round(total.sum))));
    element.getAnimations().forEach((a) => a.cancel());
    element.animate(
      [
        // To the side, because the shot landed right under the crosshair.
        { transform: 'translate(30px, -60%) scale(1.5)', opacity: 1 },
        { transform: 'translate(30px, -80%) scale(1)', opacity: 1, offset: 0.2 },
        { transform: 'translate(30px, -200%) scale(1)', opacity: 0 },
      ],
      { duration: 900, easing: 'ease-out' },
    ).onfinish = () => element.remove();
  }
}
