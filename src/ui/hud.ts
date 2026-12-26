import type { CarState } from '../game/car';
import { groundSpeed } from '../game/car';
import type { Tuning } from '../game/tuning';
import { el, setText } from './dom';
import { CLASS_NAMES } from './menu';

/** Lives in the two bottom corners: the car itself fills the lower middle of the screen. */
export class Hud {
  readonly element: HTMLElement;
  private readonly name = el('b', {});
  private readonly kind = el('span', {});
  private readonly unstick = el('p', { className: 'unstick' });
  private readonly speed = el('b', {}, '0.0');
  private readonly drift = el('div', { className: 'drift' }, el('i', {}));
  private readonly driftFill = this.drift.firstElementChild as HTMLElement;
  private readonly driftText = el('span', {}, '');
  private readonly frames: HTMLElement | null;
  private wait = 0;

  constructor(showFrames: boolean) {
    this.frames = showFrames ? el('p', { className: 'frames' }) : null;
    this.element = el(
      'div', { className: 'hud' },
      el('div', { className: 'crosshair' }),
      el('div', { className: 'corner left' }, this.name, this.kind, this.unstick),
      el('div', { className: 'corner right' }, el('p', { className: 'speed' }, this.speed, el('span', {}, 'm/s')), this.drift, this.driftText),
      ...(this.frames ? [this.frames] : []),
    );
  }

  /** `stuck`: the player steps on it and the car does not move. */
  update(car: CarState, tuning: Tuning, dt: number, color: string, stuck: boolean): void {
    // The drift bar moves every frame; text only ten times a second, so it can be read.
    const charge = Math.min(1, car.charge / tuning.ticks.driftCharge);
    const boosting = car.boostTime > 0;
    const fill = boosting ? car.boostTime / tuning.ticks.boost : charge;
    this.driftFill.style.transform = `scaleX(${fill.toFixed(3)})`;
    this.driftFill.style.background = boosting || charge >= 1 ? color : '';

    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.1;
    const spec = tuning.cars[car.model];
    setText(this.name, spec.name);
    setText(this.kind, `Hạng ${CLASS_NAMES[spec.carClass]}, tối đa ${spec.topSpeed} m/s`);
    setText(this.speed, groundSpeed(car).toFixed(1));
    setText(this.driftText, boosting ? 'Tăng tốc!' : charge >= 1 ? 'Nhả Space!' : car.drifting ? 'Đang drift' : '');
    setText(this.unstick, unstickText(car, stuck));
  }

  setFrames(text: string): void {
    if (this.frames) setText(this.frames, text);
  }
}

function unstickText(car: CarState, stuck: boolean): string {
  if (car.unstickTime > 0) return 'Đang gỡ kẹt, đứng yên nhé';
  if (car.unstickWait > 0) return `Gỡ kẹt lại được sau ${Math.ceil(car.unstickWait / 60)} giây`;
  return stuck ? 'Bấm R để gỡ kẹt' : '';
}
