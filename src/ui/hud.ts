import { groundSpeed, type CarState } from '../game/car';
import type { Harm } from '../game/damage';
import { has } from '../game/effects';
import type { SimEvent } from '../game/events';
import type { Item } from '../game/items';
import { skillIn } from '../game/skills';
import { ATTACK, type HurlSkill, type Tuning } from '../game/tuning';
import type { Pose } from '../render/carView';
import { SLOT_COLORS } from '../render/palette';
import { LOOKS } from '../render/smashes';
import { Crosshair } from './crosshair';
import { el, setText } from './dom';
import { effectText } from './effectText';
import { Plates } from './plates';
import { SkillBar } from './skillBar';
import { Tags } from './tags';
import { Words, type Spot } from './words';

/** What took a car's health last. `thing` is the name of the giant thing, if it was one. */
interface Cause {
  how: Harm;
  thing: string;
}
const HOW: Record<Harm, (thing: string) => string> = { shot: () => 'súng', mine: () => 'mìn', ram: () => 'đâm xe', thing: (thing) => thing };
const KILLED_BY: Record<Harm, (who: string, thing: string) => string> = {
  shot: (who) => `${who} bắn hạ bạn. `,
  mine: (who) => `${who} hạ bạn bằng mìn. `,
  ram: (who) => `${who} đâm hạ bạn. `,
  thing: (who, thing) => `${who} ném ${thing} trúng bạn. `,
};
/** Seconds a line stays in the list of knockouts. */
const FEED_TIME = 6;
/** Seconds to read what an item does. */
const TIP_TIME = 5;
/** Further away than this, a hit gets no word. */
const LOUD = 45;
/** Below this share of the health, the bar turns red. */
const LOW = 0.35;

export interface HudFrame {
  items: Item[];
  cars: CarState[];
  /** The same cars where they are drawn this frame. */
  poses: Pose[];
  tuning: Tuning;
  dt: number;
  /** The player steps on it and the car does not move. */
  stuck: boolean;
  /** Direction of the view, radians. */
  viewYaw: number;
  /** The car under the crosshair, or -1. */
  aimedAt: number;
  /** Is a point of the arena in plain sight? */
  sees(x: number, y: number, z: number): boolean;
  /** Where it is on the page, or null when it is behind the camera. */
  spot(x: number, y: number, z: number): Spot;
}

/**
 * Everything on top of the picture. The two bottom corners hold what the player looks up now and then;
 * the car fills the space between them. What cannot wait happens around the crosshair.
 */
export class Hud {
  readonly element: HTMLElement;
  private readonly plates = new Plates();
  private readonly tags = new Tags();
  private readonly words = new Words();
  private readonly crosshair = new Crosshair();
  private readonly skills = new SkillBar();
  private readonly score = el('span', { className: 'score' });
  private readonly effects = el('p', { className: 'effects' });
  private readonly name = el('b', {});
  private readonly hp = el('span', { className: 'hp' });
  private readonly health = el('i', {});
  private readonly lost = el('i', { className: 'lost' });
  private readonly unstick = el('p', { className: 'unstick' });
  private readonly tip = el('p', { className: 'tip' });
  private readonly speed = el('b', {}, '0');
  private readonly driftFill = el('i', {});
  private readonly driftText = el('span', { className: 'driftText' });
  private readonly feed = el('ul', { className: 'feed' });
  private readonly headline = el('b', {});
  private readonly detail = el('span', {});
  private readonly message: HTMLElement;
  private readonly toast = el('div', { className: 'toast' });
  private readonly pain = el('div', { className: 'edge pain' });
  private readonly water = el('div', { className: 'edge water' });
  private readonly frames: HTMLElement | null;
  private names: string[] = [];
  private colors: string[] = [];
  private causes: Cause[] = [];
  /** The giant thing that broke last. The harm it did is reported right after it. */
  private thing = '';
  private killer = '';
  private wait = 0;
  private viewYaw = 0;

  constructor(showFrames: boolean, private readonly me: number) {
    this.frames = showFrames ? el('p', { className: 'frames' }) : null;
    this.message = el('div', { className: 'message', hidden: true }, this.headline, this.detail);
    this.element = el(
      'div', { className: 'hud' },
      this.pain, this.water, this.tags.element, this.plates.element, this.words.element, this.crosshair.element, this.message, this.toast,
      el(
        'div', { className: 'corner left' },
        this.unstick, this.effects,
        el('p', { className: 'title' }, this.name, this.score),
        el('div', { className: 'healthbar' }, this.lost, this.health, this.hp),
      ),
      el(
        'div', { className: 'corner right' },
        this.tip,
        el('div', { className: 'drive' }, this.driftText, el('p', { className: 'speed' }, this.speed, el('span', {}, 'm/s')), el('div', { className: 'drift' }, this.driftFill)),
        this.skills.element,
      ),
      this.feed,
      ...(this.frames ? [this.frames] : []),
    );
  }

  /** A new match with these cars. */
  reset(names: string[], colors: string[]): void {
    this.names = names;
    this.colors = colors;
    this.feed.replaceChildren();
    this.element.style.setProperty('--mine', colors[this.me]);
    this.plates.reset(names, colors);
  }

  /** What happened in one tick. */
  show(events: SimEvent[], cars: CarState[], tuning: Tuning, spot: HudFrame['spot']): void {
    const mine = cars[this.me];
    for (const e of events) {
      switch (e.type) {
        case 'smash': {
          const { id, name, boosted } = tuning.cars[e.thing];
          this.thing = name.toLowerCase();
          const distance = Math.hypot(e.x - mine.x, e.z - mine.z);
          if (e.car >= 0 && distance < LOUD) this.words.show((boosted[ATTACK] as HurlSkill).word, LOOKS[id].color, spot(e.x, e.y + 3.4, e.z), distance);
          break;
        }
        case 'taken':
          if (e.car === this.me) this.showItem(e.slot, mine, tuning);
          break;
        case 'healed':
          if (e.car === this.me) this.words.show(`+${Math.round(e.amount)} máu`, '#6ff08a', spot(mine.x, mine.y + 3.2, mine.z));
          break;
        case 'mirrored':
          if (e.by === this.me) this.crosshair.hit('blocked');
          break;
        case 'hurt':
          this.causes[e.car] = { how: e.how, thing: this.thing };
          if (e.car === this.me) this.showPain(cars[this.me], cars[e.by], e.amount);
          else if (e.by === this.me) {
            this.plates.number(e.car, e.amount, spot(e.x, e.y, e.z));
            this.crosshair.hit('hurt');
          }
          break;
        case 'blocked':
          if (e.by === this.me && e.car !== this.me) this.crosshair.hit('blocked');
          break;
        case 'knockout':
          this.showKnockout(e.car, e.by, this.causes[e.car]);
          break;
      }
    }
  }

  private showPain(mine: CarState, other: CarState | undefined, amount: number): void {
    this.pain.animate([{ opacity: Math.min(1, 0.35 + amount / 20) }, { opacity: 0 }], { duration: 450, easing: 'ease-out' });
    if (other) this.crosshair.hurtFrom(Math.atan2(other.x - mine.x, other.z - mine.z) - this.viewYaw);
  }

  /** An item is worth a big word in the middle, and a sentence next to the key it is about. */
  private showItem(slot: number, mine: CarState, tuning: Tuning): void {
    const { name, text } = tuning.cars[mine.model].boosted[slot];
    const color = SLOT_COLORS[slot];
    this.shout(`${tuning.items[slot]}!`, color);
    this.tip.style.setProperty('--slot', color);
    this.tip.replaceChildren(el('b', {}, name), `. ${text}`);
    this.tip.animate([{ opacity: 1 }, { opacity: 1, offset: 0.92 }, { opacity: 0 }], { duration: TIP_TIME * 1000 });
  }

  private shout(text: string, color = ''): void {
    setText(this.toast, text);
    this.toast.style.color = color;
    this.toast.animate(
      [
        { opacity: 0, transform: 'translateX(-50%) scale(1.5)' }, { opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 0.12 },
        { opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 0.75 }, { opacity: 0, transform: 'translateX(-50%) scale(1)' },
      ],
      { duration: 1400, easing: 'ease-out' },
    );
  }

  private showKnockout(car: number, by: number, { how, thing }: Cause): void {
    const who = (i: number) => el('b', { style: `color: ${this.colors[i]}` }, this.names[i]);
    const line = by >= 0 ? el('li', {}, who(by), ' hạ ', who(car), el('small', {}, HOW[how](thing))) : el('li', {}, who(car), ' bị loại');
    this.feed.prepend(line);
    while (this.feed.children.length > 5) this.feed.lastElementChild!.remove();
    line.animate([{ opacity: 1 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }], { duration: FEED_TIME * 1000 }).onfinish = () => line.remove();
    if (car === this.me) this.killer = by >= 0 ? KILLED_BY[how](this.names[by], thing) : '';
    if (by !== this.me || car === this.me) return;
    this.crosshair.hit('knockout');
    this.shout(`Hạ ${this.names[car]}!`);
  }

  update({ items, cars, poses, tuning, dt, stuck, viewYaw, aimedAt, sees, spot }: HudFrame): void {
    this.viewYaw = viewYaw;
    const car = cars[this.me];
    const spec = tuning.cars[car.model];
    this.plates.update(cars, poses, this.me, tuning, dt, sees, spot);
    this.tags.update(items, poses[this.me], viewYaw, sees, spot);
    this.skills.update(car, tuning);

    const gun = skillIn(car, ATTACK, tuning);
    const target = aimedAt >= 0 ? cars[aimedAt] : null;
    const range = gun && 'range' in gun ? gun.range : 0;
    const on = !target || !gun ? 'nothing' : Math.hypot(target.x - car.x, target.z - car.z) < range ? 'enemy' : 'too far';
    this.crosshair.update(gun ? 1 - car.slots[ATTACK].wait / gun.cooldown : 1, on);

    // Bars move every frame, words only when they change.
    const share = `scaleX(${(car.hp / spec.hp).toFixed(3)})`;
    if (this.health.style.transform !== share) this.health.style.transform = this.lost.style.transform = share;
    this.element.classList.toggle('low', car.hp < LOW * spec.hp);
    this.element.classList.toggle('out', !car.alive);
    setText(this.hp, `${Math.ceil(car.hp)} / ${spec.hp}`);
    const hidden = car.alive && has(car, 'stealth');
    this.element.classList.toggle('hiding', hidden);
    this.showMessage(car, hidden);

    const charge = Math.min(1, car.charge / tuning.ticks.driftCharge);
    const boosting = car.boostTime > 0;
    this.driftFill.style.transform = `scaleX(${(boosting ? car.boostTime / tuning.ticks.boost : charge).toFixed(3)})`;
    this.driftFill.classList.toggle('full', boosting || charge >= 1);

    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.1;
    setText(this.name, spec.name);
    setText(this.score, `Hạ ${car.knockouts}, bị hạ ${car.deaths}`);
    setText(this.speed, String(car.alive ? Math.round(groundSpeed(car)) : 0));
    setText(this.driftText, boosting ? 'Tăng tốc!' : charge >= 1 ? 'Nhả Space!' : car.drifting ? 'Đang drift' : '');
    setText(this.unstick, unstickText(car, stuck));
    this.effects.replaceChildren(
      ...effectText(car).map((e) => el('span', { className: e.good ? 'good' : 'bad' }, `${e.name} ${e.seconds.toFixed(1)}s`)),
    );
  }

  private showMessage(car: CarState, hidden: boolean): void {
    this.message.hidden = car.alive && !hidden;
    if (!car.alive) {
      setText(this.headline, 'Bạn bị hạ');
      setText(this.detail, `${this.killer}Trở lại sau ${Math.ceil(car.respawnTime / 60)} giây`);
    } else if (hidden) {
      const left = car.effects.find((e) => e.kind === 'stealth')!.time / 60;
      setText(this.headline, `Đang tàng hình ${left.toFixed(1)}s`);
      setText(this.detail, 'Bấm Shift để hiện hình');
    }
  }

  setFrames(text: string): void {
    if (this.frames) setText(this.frames, text);
  }
}

function unstickText(car: CarState, stuck: boolean): string {
  if (car.unstickTime > 0) return 'Đang gỡ kẹt, đứng yên nhé';
  if (car.unstickWait > 0) return `Gỡ kẹt lại được sau ${Math.ceil(car.unstickWait / 60)} giây`;
  return stuck && car.alive ? 'Bấm R để gỡ kẹt' : '';
}
