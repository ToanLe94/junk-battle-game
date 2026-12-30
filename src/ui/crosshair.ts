import { setText, el } from './dom';
import { svg } from './icons';

const RING = 21;
/** The inner ring in four parts, and a mark between each two of them. */
const TICKS = `${[0, 1, 2, 3].map((i) => {
  const at = (angle: number, r: number) => `${(r * Math.cos(angle)).toFixed(1)} ${(r * Math.sin(angle)).toFixed(1)}`;
  const turn = (i * Math.PI) / 2;
  return `M${at(turn + 0.45, 12)}A12 12 0 0 1 ${at(turn + Math.PI / 2 - 0.45, 12)}M${at(turn, 9)}L${at(turn, 18)}`;
}).join('')}`;
const AROUND = 2 * Math.PI * RING;
/** The two arcs of a cone reach this far up and down around the ellipse they are part of: the sine and the cosine of 50°. */
const ARC = { up: 0.77, out: 0.64 };
/** They stay clear of the rings in the middle, pixels, and follow the distance the player aims at within this many seconds. */
const NARROWEST = 27;
const FOLLOW = 0.06;

/** The circle in the middle, and everything the player should notice without looking away from it. */
export class Crosshair {
  readonly element: HTMLElement;
  private readonly note = el('span', {});
  private readonly reload: SVGCircleElement;
  private readonly marker: SVGGElement;
  private readonly arrows: SVGGElement[];
  private readonly cone: SVGPathElement;
  /** Half the width of the cone as it is drawn, pixels. 0 without one. */
  private wide = 0;
  private next = 0;

  constructor() {
    const picture = svg('-90 -90 180 180', `
      <path class="dark" d="${TICKS}"/><path class="line" d="${TICKS}"/><circle class="dot" r="2.5"/>
      <circle class="track" r="${RING}"/><circle class="reload" r="${RING}" transform="rotate(-90)" stroke-dasharray="${AROUND}"/>
      <path class="cone"/>
      <g class="marker"><path d="M-9-9l-9-9M9-9l9-9M-9 9l-9 9M9 9l9 9"/></g>
      ${'<g class="arrow"><path d="M-26-64Q0-78 26-64L20-56Q0-66-20-56Z"/></g>'.repeat(3)}`);
    this.reload = picture.querySelector('.reload')!;
    this.marker = picture.querySelector('.marker')!;
    this.cone = picture.querySelector('.cone')!;
    this.arrows = [...picture.querySelectorAll<SVGGElement>('.arrow')];
    this.element = el('div', { className: 'crosshair' }, picture, this.note);
  }

  /**
   * `reload` 0..1: how much of the wait for the next shot is over. `cone`: half the width and height, in pixels, of what
   * a volley covers where the player aims, or null when the shots do not spread.
   */
  update(reload: number, on: 'nothing' | 'enemy' | 'too far', cone: { wide: number; high: number } | null, dt: number): void {
    this.reload.style.strokeDashoffset = String(AROUND * (1 - reload));
    this.element.classList.toggle('loading', reload < 1);
    this.element.classList.toggle('enemy', on === 'enemy');
    this.element.classList.toggle('far', on === 'too far');
    setText(this.note, on === 'too far' ? 'Ngoài tầm' : '');
    this.element.classList.toggle('spreading', !!cone);
    if (!cone) {
      this.wide = 0;
      return;
    }
    const wide = Math.max(NARROWEST, cone.wide);
    this.wide = this.wide > 0 ? this.wide + (wide - this.wide) * (1 - Math.exp(-dt / FOLLOW)) : wide;
    const [rx, ry] = [this.wide, (this.wide * cone.high) / cone.wide];
    const [x, y] = [(rx * ARC.out).toFixed(1), (ry * ARC.up).toFixed(1)];
    const arc = (way: 0 | 1) => `A${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 ${way}`;
    this.cone.setAttribute('d', `M${x}-${y}${arc(1)} ${x} ${y}M-${x}-${y}${arc(0)}-${x} ${y}`);
  }

  /** The player hit somebody. */
  hit(kind: 'hurt' | 'blocked' | 'knockout'): void {
    this.marker.setAttribute('class', `marker ${kind}`);
    const scale = kind === 'knockout' ? 1.7 : 1.15;
    this.marker.animate(
      [{ opacity: 1, transform: `scale(${scale})` }, { opacity: 1, transform: 'scale(1)', offset: 0.4 }, { opacity: 0, transform: 'scale(1)' }],
      { duration: kind === 'knockout' ? 520 : 220, easing: 'ease-out' },
    );
  }

  /** The player was hit from this side. 0 is straight ahead, positive is to the right. Radians. */
  hurtFrom(angle: number): void {
    const arrow = this.arrows[this.next++ % this.arrows.length];
    arrow.style.rotate = `${angle}rad`;
    arrow.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration: 1100 });
  }
}
