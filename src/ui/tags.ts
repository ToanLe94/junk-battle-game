import { hazardOf, type Item } from '../game/items';
import { DT, wrapAngle } from '../game/math';
import { SLOTS, powerOf, strikesAll, type Tuning } from '../game/tuning';
import { PANIC, ticksLeft } from '../render/fuse';
import { KIND_COLORS } from '../render/palette';
import type { Pose } from '../render/carView';
import { el, setText } from './dom';
import { ITEM_ICONS, keyCap, svg } from './icons';
import type { Spot } from './words';

/** Further away than this, the column of light has to do. What strikes everybody is named from further away: for that one there is a race. */
const FAR = 45;
const RACE = 90;
/** Metres above the ground, and ticks before it lands. A trap is named as soon as it is on its way. */
const ABOVE = 2.7;
const EARLY = 30;
/** Pixels from the edge of the page: closer than this does not count as in the picture. */
const EDGE = 40;

/**
 * Over every item: the picture and the key of the skill it makes stronger, or who it is for. At the side of the picture: where to turn
 * for the nearest one, or for the one that strikes everybody. Over every trap: what it is, and how many seconds a bomb still has.
 */
export class Tags {
  readonly element = el('div', { className: 'tags' });
  private readonly tags = new Map<number, HTMLElement>();
  private readonly aside = el('div', { className: 'aside', hidden: true });
  /** The kind of item it shows. */
  private asideKind = -1;
  /** Size of the page. Asking for it every frame could make the browser lay everything out again. */
  private width = window.innerWidth;
  private height = window.innerHeight;

  constructor() {
    this.element.append(this.aside);
    window.addEventListener('resize', () => {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
    });
  }

  /** `eye` is the player's car and `viewYaw` the direction of the view, radians. */
  update(
    items: Item[], eye: Pose, viewYaw: number, tuning: Tuning,
    sees: (x: number, y: number, z: number) => boolean, spot: (x: number, y: number, z: number) => Spot,
  ): void {
    this.pointAside(items.filter((i) => !hazardOf(i.kind, tuning)), eye, viewYaw, tuning, spot);
    for (const [id, tag] of this.tags) {
      if (items.some((i) => i.id === id)) continue;
      tag.remove();
      this.tags.delete(id);
    }
    for (const { id, kind, x, y, z, fall, life } of items) {
      const hazard = hazardOf(kind, tuning);
      const distance = Math.hypot(x - eye.x, z - eye.z);
      const all = strikesAll(kind);
      const at = (hazard || all || fall < EARLY) && distance < (all ? RACE : FAR) && sees(x, y + 1.2, z) ? spot(x, y + ABOVE, z) : null;
      let tag = this.tags.get(id);
      if (!tag) {
        if (!at) continue;
        this.tags.set(id, (tag = buildTag(kind, tuning)));
        this.element.append(tag);
      }
      tag.hidden = !at;
      if (!at) continue;
      if (hazard?.blast && fall === 0) {
        const left = life * DT;
        setText(tag.lastElementChild as HTMLElement, String(Math.ceil(left)));
        tag.classList.toggle('panic', left < PANIC.from && Math.ceil(ticksLeft(left)) % 2 === 0);
      }
      const scale = Math.max(0.6, Math.min(1, 1.2 - distance / 60));
      tag.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
    }
  }

  private pointAside(items: Item[], eye: Pose, viewYaw: number, tuning: Tuning, spot: (x: number, y: number, z: number) => Spot): void {
    const inside = (item: Item): boolean => {
      const at = spot(item.x, item.y + 1.2, item.z);
      return !!at && at.x > EDGE && at.x < this.width - EDGE && at.y > EDGE && at.y < this.height;
    };
    const far = (item: Item): number => Math.hypot(item.x - eye.x, item.z - eye.z);
    const [nearest] = items.filter((i) => !strikesAll(i.kind)).sort((a, b) => far(a) - far(b));
    const wanted = items.find((i) => strikesAll(i.kind) && !inside(i)) ?? nearest;
    this.aside.hidden = !wanted || inside(wanted);
    if (this.aside.hidden) return;
    const angle = wrapAngle(Math.atan2(wanted.x - eye.x, wanted.z - eye.z) - viewYaw);
    if (this.asideKind !== wanted.kind) {
      this.asideKind = wanted.kind;
      this.aside.replaceChildren(buildTag(wanted.kind, tuning));
    }
    this.aside.classList.toggle('right', angle > 0);
    this.aside.style.top = `${(30 + (30 * Math.abs(angle)) / Math.PI).toFixed(1)}%`; // the further behind, the further down
  }
}

function buildTag(kind: number, tuning: Tuning): HTMLElement {
  const power = powerOf(kind, tuning);
  const word = hazardOf(kind, tuning) ? '!' : power && (power.cooldown ? `${power.cooldown / 60}s` : 'Cả sân');
  return el(
    'div', { className: `tag${hazardOf(kind, tuning) ? ' trap' : strikesAll(kind) ? ' all' : ''}`, style: `--slot: ${KIND_COLORS[kind]}` },
    svg('0 0 48 48', ITEM_ICONS[kind]), word ? el('b', {}, word) : keyCap(SLOTS[tuning.items[kind].slot]),
  );
}
