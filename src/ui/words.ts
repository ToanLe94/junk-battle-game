import { el } from './dom';

export type Spot = { x: number; y: number } | null;

/** BOONG! Big letters at the place where something happened, like in a comic. */
export class Words {
  readonly element = el('div', { className: 'words' });
  private turn = 0;

  /** `distance` in metres: what is further away gets smaller letters. */
  show(text: string, color: string, at: Spot, distance = 0): void {
    if (!at) return;
    const word = el('b', { style: `color: ${color}; left: ${at.x.toFixed(0)}px; top: ${at.y.toFixed(0)}px` }, text);
    this.element.append(word);
    const tilt = `rotate(${(this.turn = (this.turn + 5) % 13) - 6}deg)`; // not two alike in a row
    const size = Math.max(0.5, Math.min(1, 16 / Math.max(1, distance)));
    const frame = (scale: number, rise: number) => `translate(-50%, calc(-50% - ${rise}px)) ${tilt} scale(${(scale * size).toFixed(3)})`;
    word.animate(
      [
        { transform: frame(0.3, 0), opacity: 0 }, { transform: frame(1.25, 10), opacity: 1, offset: 0.14 },
        { transform: frame(1, 16), opacity: 1, offset: 0.26 }, { transform: frame(1, 34), opacity: 1, offset: 0.75 }, { transform: frame(0.9, 50), opacity: 0 },
      ],
      { duration: 950, easing: 'ease-out' },
    ).onfinish = () => word.remove();
  }
}
