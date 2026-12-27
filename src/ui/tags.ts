import type { Item } from '../game/items';
import { wrapAngle } from '../game/math';
import { SLOTS, type Tuning } from '../game/tuning';
import { KIND_COLORS } from '../render/palette';
import type { Pose } from '../render/carView';
import { el } from './dom';
import { ITEM_ICONS, keyCap, svg } from './icons';
import type { Spot } from './words';

/** Further away than this, the column of light has to do. */
const FAR = 45;
/** Metres above the ground, and ticks before it lands. */
const ABOVE = 2.7;
const EARLY = 30;
/** Pixels from the edge of the page: closer than this does not count as in the picture. */
const EDGE = 40;

/** Over every item: the picture and the key of the skill it makes stronger. At the side of the picture: where to turn for the nearest one. */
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
    this.pointAside(items, eye, viewYaw, tuning, spot);
    for (const [id, tag] of this.tags) {
      if (items.some((i) => i.id === id)) continue;
      tag.remove();
      this.tags.delete(id);
    }
    for (const { id, kind, x, y, z, fall } of items) {
      const distance = Math.hypot(x - eye.x, z - eye.z);
      const at = fall < EARLY && distance < FAR && sees(x, y + 1.2, z) ? spot(x, y + ABOVE, z) : null;
      let tag = this.tags.get(id);
      if (!tag) {
        if (!at) continue;
        this.tags.set(id, (tag = buildTag(kind, tuning)));
        this.element.append(tag);
      }
      tag.hidden = !at;
      if (!at) continue;
      const scale = Math.max(0.6, Math.min(1, 1.2 - distance / 60));
      tag.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
    }
  }

  private pointAside(items: Item[], eye: Pose, viewYaw: number, tuning: Tuning, spot: (x: number, y: number, z: number) => Spot): void {
    const [nearest] = items.map((item) => ({ ...item, distance: Math.hypot(item.x - eye.x, item.z - eye.z) })).sort((a, b) => a.distance - b.distance);
    const at = nearest && spot(nearest.x, nearest.y + 1.2, nearest.z);
    const inside = at && at.x > EDGE && at.x < this.width - EDGE && at.y > EDGE && at.y < this.height;
    this.aside.hidden = !nearest || !!inside;
    if (this.aside.hidden) return;
    const angle = wrapAngle(Math.atan2(nearest.x - eye.x, nearest.z - eye.z) - viewYaw);
    if (this.asideKind !== nearest.kind) {
      this.asideKind = nearest.kind;
      this.aside.replaceChildren(buildTag(nearest.kind, tuning));
    }
    this.aside.classList.toggle('right', angle > 0);
    this.aside.style.top = `${(30 + (30 * Math.abs(angle)) / Math.PI).toFixed(1)}%`; // the further behind, the further down
  }
}

const buildTag = (kind: number, tuning: Tuning): HTMLElement =>
  el('div', { className: 'tag', style: `--slot: ${KIND_COLORS[kind]}` }, svg('0 0 48 48', ITEM_ICONS[kind]), keyCap(SLOTS[tuning.items[kind].slot]));
