import { setText, el } from './dom';
import { svg } from './icons';

const RING = 21;
const AROUND = 2 * Math.PI * RING;

/** The circle in the middle, and everything the player should notice without looking away from it. */
export class Crosshair {
  readonly element: HTMLElement;
  private readonly note = el('span', {});
  private readonly reload: SVGCircleElement;
  private readonly marker: SVGGElement;
  private readonly arrows: SVGGElement[];
  private next = 0;

  constructor() {
    const picture = svg('-90 -90 180 180', `
      <circle class="dark" r="12"/><circle class="line" r="12"/><circle class="dot" r="2.5"/>
      <circle class="track" r="${RING}"/><circle class="reload" r="${RING}" transform="rotate(-90)" stroke-dasharray="${AROUND}"/>
      <g class="marker"><path d="M-9-9l-9-9M9-9l9-9M-9 9l-9 9M9 9l9 9"/></g>
      ${'<g class="arrow"><path d="M-26-64Q0-78 26-64L20-56Q0-66-20-56Z"/></g>'.repeat(3)}`);
    this.reload = picture.querySelector('.reload')!;
    this.marker = picture.querySelector('.marker')!;
    this.arrows = [...picture.querySelectorAll<SVGGElement>('.arrow')];
    this.element = el('div', { className: 'crosshair' }, picture, this.note);
  }

  /** `reload` 0..1: how much of the wait for the next shot is over. */
  update(reload: number, on: 'nothing' | 'enemy' | 'too far'): void {
    this.reload.style.strokeDashoffset = String(AROUND * (1 - reload));
    this.element.classList.toggle('loading', reload < 1);
    this.element.classList.toggle('enemy', on === 'enemy');
    this.element.classList.toggle('far', on === 'too far');
    setText(this.note, on === 'too far' ? 'Ngoài tầm' : '');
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
