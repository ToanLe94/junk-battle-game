import { el } from './dom';

// The anime impact frame: ink lines bursting in from the edges of the screen (car-handling.md, 3.9).
// Drawn once onto a canvas, then only faded and scaled, so it costs almost nothing.

const SECONDS = 0.22;
/** At most two a second, so a pile-up does not flicker. */
const MIN_GAP = 0.5;

export class Impact {
  readonly element = el('canvas', { className: 'impact', width: 960, height: 540 });
  private last = -Infinity;
  /** Seconds left of the current impact, for the camera roll. */
  private left = 0;
  private strength = 0;

  constructor() {
    const g = this.element.getContext('2d')!;
    const { width: w, height: h } = this.element;
    const lines = 110;
    for (let i = 0; i < lines; i++) {
      // Uneven spacing and length, but the same picture every time.
      const jitter = Math.sin(i * 12.9898) * 43758.5453;
      const r = jitter - Math.floor(jitter);
      const a = ((i + r * 0.7) / lines) * 2 * Math.PI;
      const inner = 0.62 + 0.3 * r;
      const half = 0.004 + 0.012 * r;
      const at = (angle: number, radius: number): [number, number] => [
        w / 2 + (Math.cos(angle) * w * radius) / 1.5, h / 2 + (Math.sin(angle) * h * radius) / 1.5,
      ];
      g.fillStyle = i % 3 ? '#ffffff' : '#171a2b';
      g.beginPath();
      g.moveTo(...at(a, inner));
      g.lineTo(...at(a - half, 1.7));
      g.lineTo(...at(a + half, 1.7));
      g.fill();
    }
  }

  /** `strength` 0..1. */
  hit(now: number, strength: number): void {
    if (now - this.last < MIN_GAP) return;
    this.last = now;
    this.left = SECONDS;
    this.strength = strength;
    this.element.animate(
      [{ opacity: 0.55 + 0.4 * strength, transform: 'scale(1.12)' }, { opacity: 0.5, transform: 'scale(1)', offset: 0.5 }, { opacity: 0, transform: 'scale(1.05)' }],
      { duration: SECONDS * 1000, easing: 'ease-out' },
    );
  }

  /** Radians to roll the picture by this frame. The crosshair is at the centre, so it does not move. */
  roll(dt: number): number {
    if (this.left <= 0) return 0;
    this.left = Math.max(0, this.left - dt);
    const fade = this.left / SECONDS;
    return Math.sin(this.left * 70) * 0.022 * fade * (0.5 + this.strength / 2);
  }
}
