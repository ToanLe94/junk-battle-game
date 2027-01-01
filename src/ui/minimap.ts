import { BOTTOM, groundAt, slickAt, swallows, type Arena } from '../game/arena';
import type { CarState } from '../game/car';
import { standing } from '../game/crystals';
import { domeOf } from '../game/dome';
import { hides } from '../game/effects';
import { hazardOf } from '../game/items';
import { STRIKE, isGold, isWeapon, strikeBlast, strikesAll, type Tuning } from '../game/tuning';
import type { World } from '../game/world';
import { DANGER, INK, KIND_COLORS, mix } from '../render/palette';
import type { Pose } from '../render/carView';
import { el } from './dom';

/** Across the map, CSS pixels, and how many of its own it has for each. */
const SIZE = 184;
const SHARP = 2;
/** It reaches so many metres in every direction. */
const REACH = 62;
/** Somebody this near is on it, seen or not. Further away only who is in plain sight is. */
const CLOSE = 24;
/** The picture of the ground has so many points for each metre. */
const GRAIN = 2;
const COLORS = { low: '#245d7c', high: '#a8e3f7', lava: '#e85a1c', dome: '#d58bff', beyond: '#8a1fb055', slick: '#57c8ee', crystal: '#e9fbff' };
const SCALE = (SIZE * SHARP) / 2 / REACH;

/** The arena from above, once and for all: higher is lighter, lava glows, slick ice is bright, and where nothing is nothing is drawn. What can break is left out. */
function paintGround(whole: Arena): { picture: HTMLCanvasElement; from: number } {
  const arena = standing(whole, whole.crystals.all.map(() => ({ hp: 0, back: 0 })));
  const far = Math.ceil(Math.min(arena.radius, 140));
  const size = 2 * far * GRAIN;
  const picture = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = picture.getContext('2d')!;
  const image = pen.createImageData(size, size);
  const top = Math.max(4, arena.crest, ...arena.solids.map((s) => s.height).filter((h) => h < 30));
  const tones = Array.from({ length: 16 }, (_, i) => mix(COLORS.low, COLORS.high, i / 15));
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const [x, z] = [(column + 0.5) / GRAIN - far, far - (row + 0.5) / GRAIN];
      if (Math.hypot(x, z) > arena.radius) continue;
      const { y } = groundAt(arena, x, z, 200, 0);
      if (y <= BOTTOM) continue;
      const color = swallows(arena, y) ? COLORS.lava : slickAt(arena, x, z, y) ? COLORS.slick : tones[Math.min(15, Math.max(0, Math.round((15 * y) / top)))];
      image.data.set([1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16)).concat(235), 4 * (row * size + column));
    }
  }
  pen.putImageData(image, 0, 0);
  return { picture, from: -far };
}

/** Is a car this far away on it? Who hides is not, and who is out is not either. */
export const onMap = (c: CarState, far: number, seen: () => boolean, own: boolean): boolean =>
  c.alive && !hides(c, own) && far <= REACH && (far <= CLOSE || seen());

export interface MapFrame {
  world: World;
  arena: Arena;
  /** The car in the middle. */
  eye: number;
  me: number;
  poses: Pose[];
  tuning: Tuning;
  viewYaw: number;
  sees(x: number, y: number, z: number): boolean;
}

/** Where everything is around the player's car: what lies ahead of the camera is up. */
export class Minimap {
  readonly element = el('canvas', { className: 'minimap', width: SIZE * SHARP, height: SIZE * SHARP });
  private readonly pen = this.element.getContext?.('2d') ?? null;
  private ground: { arena: Arena; picture: HTMLCanvasElement; from: number } | null = null;
  private colors: string[] = [];

  reset(colors: string[]): void {
    this.colors = colors;
  }

  draw({ world, arena, eye, me, poses, tuning, viewYaw, sees }: MapFrame): void {
    const { pen } = this;
    if (!pen) return;
    if (this.ground?.arena !== arena) this.ground = { arena, ...paintGround(arena) };
    const { picture, from } = this.ground;
    const middle = (SIZE * SHARP) / 2;
    const me0 = poses[eye];
    const [sin, cos] = [Math.sin(viewYaw), Math.cos(viewYaw)];
    /** A place in the arena, in points from the middle. */
    const at = (x: number, z: number): [number, number] => {
      const [dx, dz] = [x - me0.x, z - me0.z];
      return [(dx * cos - dz * sin) * SCALE, -(dx * sin + dz * cos) * SCALE];
    };
    pen.setTransform(1, 0, 0, 1, middle, middle);
    pen.clearRect(-middle, -middle, 2 * middle, 2 * middle);
    pen.save();
    pen.beginPath();
    pen.arc(0, 0, middle - 3, 0, 7);
    pen.clip();
    pen.fillStyle = '#061420cc';
    pen.fill();
    pen.save();
    pen.rotate(-viewYaw);
    pen.scale(SCALE, SCALE);
    const size = picture.width / GRAIN;
    pen.drawImage(picture, from - me0.x, from + me0.z, size, size);
    pen.restore();

    arena.crystals.all.forEach(({ x, z, radius }, i) => {
      if (world.crystals[i].hp > 0) this.crystal(at(x, z), Math.max(5, 0.85 * radius * SCALE));
    });
    this.drawDome(at, world, arena, tuning, middle);
    const { cars, items } = world;
    for (const { kind, x, z, fall } of items) {
      if (kind === STRIKE) {
        this.ring(at(x, z), strikeBlast(STRIKE, tuning)!.area * SCALE, DANGER, 3);
        continue;
      }
      if (hazardOf(kind, tuning)) this.ring(at(x, z), 4, DANGER, 2.5);
      else this.item(at(x, z), kind, fall > 0, middle);
    }
    cars.forEach((c, i) => {
      const { x, y, z } = poses[i];
      const far = Math.hypot(x - me0.x, z - me0.z);
      if (i !== eye && onMap(c, far, () => sees(x, y + 1, z), i === me)) this.dot(at(x, z), 7, this.colors[i]);
    });
    pen.restore();

    // The player: an arrow the way their car points
    pen.save();
    pen.rotate(me0.yaw - viewYaw);
    pen.beginPath();
    pen.moveTo(0, -13);
    pen.lineTo(9, 10);
    pen.lineTo(0, 5);
    pen.lineTo(-9, 10);
    pen.closePath();
    Object.assign(pen, { fillStyle: '#ffffff', strokeStyle: INK, lineWidth: 3, lineJoin: 'round' });
    pen.stroke();
    pen.fill();
    pen.restore();
  }

  /** Where it stands, all that is outside of it, and how small it gets next. */
  private drawDome(at: (x: number, z: number) => [number, number], world: World, arena: Arena, tuning: Tuning, middle: number): void {
    const dome = domeOf(world, arena, tuning);
    if (!dome) return;
    const pen = this.pen!;
    const [x, y] = at(arena.dome.x, arena.dome.z);
    const r = dome.radius * SCALE;
    pen.beginPath();
    pen.rect(-middle, -middle, 2 * middle, 2 * middle);
    pen.arc(x, y, r, 0, 2 * Math.PI, true);
    pen.fillStyle = COLORS.beyond;
    pen.fill('evenodd');
    if (r > 0) this.ring([x, y], r, COLORS.dome, 5);
    if (dome.next <= 0) return;
    pen.setLineDash([9, 8]);
    this.ring([x, y], dome.next * SCALE, '#ffffff', 2.5);
    pen.setLineDash([]);
  }

  private ring([x, y]: [number, number], r: number, color: string, width: number): void {
    const pen = this.pen!;
    pen.beginPath();
    pen.arc(x, y, r, 0, 2 * Math.PI);
    Object.assign(pen, { strokeStyle: color, lineWidth: width });
    pen.stroke();
  }

  private dot([x, y]: [number, number], r: number, color: string): void {
    const pen = this.pen!;
    pen.beginPath();
    pen.arc(x, y, r, 0, 2 * Math.PI);
    Object.assign(pen, { fillStyle: color, strokeStyle: INK, lineWidth: 3 });
    pen.stroke();
    pen.fill();
  }

  /** Six corners, as crystals have. */
  private crystal([x, y]: [number, number], r: number): void {
    const pen = this.pen!;
    pen.beginPath();
    for (let i = 0; i < 6; i++) pen.lineTo(x + r * Math.sin((i * Math.PI) / 3), y - r * Math.cos((i * Math.PI) / 3));
    pen.closePath();
    Object.assign(pen, { fillStyle: COLORS.crystal, strokeStyle: INK, lineWidth: 2.5, lineJoin: 'round' });
    pen.stroke();
    pen.fill();
  }

  /** Something to pick up: a diamond, and a bigger one that stays at the edge of the map for what everybody wants. */
  private item([x, y]: [number, number], kind: number, falling: boolean, middle: number): void {
    const pen = this.pen!;
    const great = strikesAll(kind) || isGold(kind);
    const far = Math.hypot(x, y);
    if (great && far > middle - 16) [x, y] = [(x / far) * (middle - 16), (y / far) * (middle - 16)];
    const r = great ? 11 : isWeapon(kind) ? 8 : 6.5;
    pen.beginPath();
    pen.moveTo(x, y - r);
    pen.lineTo(x + r, y);
    pen.lineTo(x, y + r);
    pen.lineTo(x - r, y);
    pen.closePath();
    Object.assign(pen, { fillStyle: falling ? '#00000000' : KIND_COLORS[kind], strokeStyle: falling ? KIND_COLORS[kind] : INK, lineWidth: falling ? 3 : 2.5, lineJoin: 'miter' });
    pen.stroke();
    pen.fill();
  }
}

