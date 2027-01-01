import { neutralInput, type CarInput } from './game/car';
import { clamp } from './game/math';
import { SLOTS, type SlotName } from './game/tuning';

// Keyboard + mouse and gamepad, turned into the same input a bot produces.
// Keys go by their KeyboardEvent.code. Mouse buttons join them as Mouse0 (left), Mouse1 and Mouse2.

const SKILL_KEYS: Record<SlotName, string[]> = {
  attack: ['Mouse0'],
  trap: ['Mouse2', 'KeyQ'],
  defense: ['KeyE'],
  move: ['ShiftLeft', 'ShiftRight'],
};
/** What a car keeps for the right moment: Hoán Đổi. */
const USE_KEY = 'KeyF';

/** Keys the browser would otherwise use for scrolling, focus or quick find. */
const GAME_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Slash', 'Quote']);

// Standard gamepad mapping.
const PAD = { drift: 0, defense: 1, trap: 2, move: 3, attack: 5, brake: 6, gas: 7, start: 9, use: 12, unstick: 13 };
const STICK_DEAD_ZONE = 0.16;
/** Radians per second with the right stick held all the way. */
const PAD_LOOK_SPEED = { yaw: 3.2, pitch: 1.6 };

/** 0 inside the dead zone, then rising smoothly to 1. */
const stick = (v = 0): number => Math.sign(v) * clamp((Math.abs(v) - STICK_DEAD_ZONE) / (1 - STICK_DEAD_ZONE), 0, 1);

export class Controls {
  /** While false the menu is open and the car gets no input. */
  active = false;
  /** Keys that are down right now. Followed in the menu too, so a key held while clicking "play" counts at once. */
  private readonly held = new Set<string>();
  /** Keys that went down since the last tick. */
  private readonly pressed = new Set<string>();
  private lookX = 0;
  private lookY = 0;
  private padWasDown = false;
  private capturing = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly on: { change(active: boolean): void; key(code: string): void },
  ) {
    window.addEventListener('keydown', (e) => {
      this.held.add(e.code);
      if (!this.active) return;
      if (e.code === 'Escape') return this.stop(); // the browser handles Esc itself only while the mouse is locked
      if (GAME_KEYS.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.pressed.add(e.code);
      this.on.key(e.code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('mousedown', (e) => {
      const code = `Mouse${e.button}`;
      this.held.add(code);
      if (this.active) this.pressed.add(code);
    });
    window.addEventListener('mouseup', (e) => this.held.delete(`Mouse${e.button}`));
    // The right button throws the trap. Its menu comes up when the button is let go, wherever the free cursor is then.
    window.addEventListener('contextmenu', (e) => (this.active || e.target === canvas) && e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      if (!this.active) return;
      this.lookX += e.movementX;
      this.lookY += e.movementY;
    });
    window.addEventListener('blur', () => this.letGo());
    document.addEventListener('visibilitychange', () => document.hidden && this.letGo());
    document.addEventListener('pointerlockchange', () => {
      if (!this.locked) this.stop();
      else if (!this.active) document.exitPointerLock(); // it came through after the player went back to the menu
    });
  }

  private get locked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  /**
   * Start playing at once and ask for the mouse on the side: right after Esc the browser refuses it for about a second.
   * Until it is granted, or where it is not allowed at all, the free cursor turns the view.
   */
  async capture(): Promise<void> {
    this.start();
    if (this.capturing) return;
    this.capturing = true;
    for (let i = 0; i < 6 && this.active && !this.locked; i++) {
      await this.lockPointer();
      if (!this.locked) await new Promise((done) => setTimeout(done, 300));
    }
    this.capturing = false;
  }

  /** One try. Being refused is normal, see `capture`. */
  private async lockPointer(): Promise<void> {
    try {
      await this.canvas.requestPointerLock({ unadjustedMovement: true });
    } catch (e) {
      if ((e as DOMException).name !== 'NotSupportedError') return;
      await this.canvas.requestPointerLock().catch(() => undefined); // no raw mouse input here: take the ordinary one
    }
  }

  start(): void {
    if (this.active) return;
    this.pressed.clear();
    this.lookX = this.lookY = 0;
    this.active = true;
    this.on.change(true);
  }

  /** Back to the menu. */
  stop(): void {
    if (!this.active) return;
    this.active = false;
    if (this.locked) document.exitPointerLock();
    this.on.change(false);
  }

  /** The window lost focus: from here on, the page is not told when a key goes up. */
  private letGo(): void {
    this.held.clear();
    this.stop();
  }

  /** For tests: hold or press a key or a mouse button. */
  hold(code: string, on: boolean): void {
    if (on) this.held.add(code);
    else this.held.delete(code);
  }
  press(code: string): void {
    this.pressed.add(code);
    this.on.key(code);
  }

  isHeld(code: string): boolean {
    return this.active && this.held.has(code);
  }

  /** Input for one simulation tick, apart from where the guns point. A quick tap still counts for one tick. */
  drive(): CarInput {
    const input = neutralInput();
    if (!this.active) return input;
    const down = (...codes: string[]) => codes.some((c) => this.held.has(c) || this.pressed.has(c));
    const axis = (more: boolean, less: boolean) => Number(more) - Number(less);
    input.throttle = axis(down('KeyW', 'ArrowUp'), down('KeyS', 'ArrowDown'));
    input.steer = axis(down('KeyD', 'ArrowRight'), down('KeyA', 'ArrowLeft'));
    input.drift = down('Space');
    input.unstick = this.pressed.has('KeyR');
    input.use = down(USE_KEY);
    for (const slot of SLOTS) input[slot] = down(...SKILL_KEYS[slot]);

    const pad = this.pad();
    if (pad) {
      const value = (i: number) => pad.buttons[i]?.value ?? 0;
      const pressed = (i: number) => pad.buttons[i]?.pressed ?? false;
      input.throttle = clamp(input.throttle + value(PAD.gas) - value(PAD.brake), -1, 1);
      input.steer = clamp(input.steer + stick(pad.axes[0]), -1, 1);
      input.drift ||= pressed(PAD.drift);
      input.unstick ||= pressed(PAD.unstick);
      input.use ||= pressed(PAD.use);
      for (const slot of SLOTS) input[slot] ||= pressed(PAD[slot]);
    }
    this.pressed.clear();
    return input;
  }

  /** How far the view turned since the last frame, in radians. */
  look(dt: number, sensitivity: number, invertY: boolean): { yaw: number; pitch: number } {
    const flip = invertY ? -1 : 1;
    // Mouse down means look down, so pitch goes the other way.
    const look = { yaw: this.lookX * sensitivity, pitch: this.lookY * sensitivity * -flip };
    this.lookX = this.lookY = 0;
    const pad = this.active ? this.pad() : null;
    if (pad) {
      const curve = (v: number) => v * Math.abs(v); // fine near the middle, fast at the edge
      look.yaw += curve(stick(pad.axes[2])) * PAD_LOOK_SPEED.yaw * dt;
      look.pitch -= curve(stick(pad.axes[3])) * PAD_LOOK_SPEED.pitch * dt * flip;
    }
    return look;
  }

  /** Start and pause with a gamepad. Call every frame. */
  watchPad(): void {
    const pad = this.pad();
    const down = !!pad && (pad.buttons[PAD.start]?.pressed || (!this.active && pad.buttons[PAD.drift]?.pressed));
    if (down && !this.padWasDown) {
      if (this.active) this.stop();
      else this.start(); // no mouse needed
    }
    this.padWasDown = down;
  }

  private pad(): Gamepad | null {
    return navigator.getGamepads?.().find((p) => p?.connected && p.mapping === 'standard') ?? null;
  }
}
