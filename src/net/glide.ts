/** Damping that brings a spring to rest as fast as it can without swinging back. Within `time` 95% of the way is done. */
const STIFF = 4.74;
const AXES = ['x', 'y', 'z', 'yaw'] as const;

/**
 * How far from its true place something is drawn, because a moment ago it seemed to be there. It glides back as if on a
 * spring: it starts gently, so nobody sees it hop.
 */
export class Glide {
  x = 0;
  y = 0;
  z = 0;
  yaw = 0;
  private readonly speed = { x: 0, y: 0, z: 0, yaw: 0 };

  reset(): void {
    for (const a of AXES) this[a] = this.speed[a] = 0;
  }

  settle(dt: number, time: number): void {
    if (time <= 0) return this.reset();
    const k = STIFF / time;
    const left = Math.exp(-k * dt);
    for (const a of AXES) {
      const pull = this.speed[a] + k * this[a];
      this[a] = (this[a] + pull * dt) * left;
      this.speed[a] = (this.speed[a] - k * pull * dt) * left;
    }
  }
}
