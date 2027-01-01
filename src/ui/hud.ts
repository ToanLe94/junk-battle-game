import { muzzleHeight } from '../game/aim';
import type { Arena } from '../game/arena';
import { groundSpeed, type CarState } from '../game/car';
import type { Harm } from '../game/damage';
import type { SimEvent } from '../game/events';
import { hazardOf } from '../game/items';
import { coolDown, pressureOf, runningIn, skillIn } from '../game/kit';
import { clamp } from '../game/math';
import { CONE_HEIGHT } from '../game/projectiles';
import { comeBack } from '../game/rounds';
import { ATTACK, BEACON, FAN, FLAME, GIANT, MOVE, STRIKE, SWAP, THUNDER, gearOf, isGold, powerOf, strikesAll, type HurlSkill, type Skill, type Tuning } from '../game/tuning';
import type { World } from '../game/world';
import type { AimPoint } from '../render/cameraRig';
import type { Pose } from '../render/carView';
import { FIRE, KIND_COLORS, RUSH_COLORS } from '../render/palette';
import { LOOKS } from '../render/smashes';
import { Crosshair } from './crosshair';
import { el, setText } from './dom';
import { effectText, hintText, keeps, powerText } from './effectText';
import { svg } from './icons';
import { Minimap } from './minimap';
import { Plates } from './plates';
import { RoundBoard } from './roundBoard';
import { SkillBar } from './skillBar';
import { Tags } from './tags';
import { Words, type Spot } from './words';

/** What took a car's health last. `name` is that of the giant thing, or of what came out of the front of a car. */
interface Cause {
  how: Harm;
  name: string;
}
const HOW: Record<Harm, (name: string) => string> = {
  shot: () => 'súng', mine: () => 'mìn', blast: () => 'nổ', ram: () => 'đâm xe', thing: (name) => name, burn: () => 'bỏng', cone: (name) => name, stab: () => 'dao bẫy', grind: () => 'khiên',
  fall: () => 'rơi khỏi sân', bomb: () => 'bom', thunder: () => 'sét đánh', lava: () => 'dung nham', dome: () => 'vòm',
  rocket: () => 'tên lửa', disc: () => 'đĩa', laser: () => 'laze', flame: () => 'bình xịt lửa', orbit: () => 'rác vệ tinh',
};
const KILLED_BY: Record<Harm, (who: string, name: string) => string> = {
  shot: (who) => `${who} bắn hạ bạn. `,
  mine: (who) => `${who} hạ bạn bằng mìn. `,
  blast: (who) => `${who} cho nổ hạ bạn. `,
  ram: (who) => `${who} đâm hạ bạn. `,
  thing: (who, name) => `${who} ném ${name} trúng bạn. `,
  burn: (who) => `${who} thiêu hạ bạn. `,
  cone: (who, name) => `${who} hạ bạn bằng ${name}. `,
  stab: (who) => `${who} hạ bạn bằng bẫy dao. `,
  grind: (who) => `${who} hạ bạn bằng khiên xoay. `,
  fall: (who) => `${who} hất bạn khỏi sân. `,
  bomb: (who) => `${who} dồn bạn vào bom. `,
  thunder: (who) => `${who} gọi sét đánh hạ bạn. `,
  lava: (who) => `${who} dồn bạn xuống dung nham. `,
  dome: (who) => `${who} giữ bạn ngoài vòm. `,
  rocket: (who) => `${who} bắn tên lửa trúng bạn. `,
  disc: (who) => `${who} phóng đĩa hạ bạn. `,
  laser: (who) => `${who} bắn tỉa hạ bạn. `,
  flame: (who) => `${who} phun lửa hạ bạn. `,
  orbit: (who) => `${who} gọi rác vệ tinh rơi trúng bạn. `,
};
/** What becomes of a car when nobody gets the credit for it. */
const ALONE: Partial<Record<Harm, string>> = { fall: 'rơi khỏi sân', bomb: 'trúng bom', lava: 'cháy trong dung nham', dome: 'cháy ngoài vòm' };
/** Seconds a line stays in the list of what has happened. */
const FEED_TIME = 6;
/** Seconds to read what an item does. */
const TIP_TIME = 5;
/** Further away than this, a hit gets no word. */
const LOUD = 45;
/** Below this share of the health, the bar turns red. */
const LOW = 0.35;
/** A flat fan of shots gets marks this high, as a share of its width. */
const FLAT = 0.1;
/** The dial is full at so many times the top speed: a skill for moving gets a car about there. */
const FASTEST = 1.8;

/** Draw so much of an arc that is 100 long, 0..1. Nothing at all is drawn as nothing, not as a dot. */
function fill(arc: SVGPathElement, share: number): void {
  const dash = share > 0.005 ? `${(share * 100).toFixed(1)} 200` : '0 200';
  if (arc.style.strokeDasharray !== dash) arc.style.strokeDasharray = dash;
}

export interface HudFrame {
  world: World;
  arena: Arena;
  /** The car in the picture: the player's own, unless that one is out and they are watching somebody else. */
  eye: number;
  /** Do they want to see the points? */
  table: boolean;
  /** The same cars where they are drawn this frame. */
  poses: Pose[];
  tuning: Tuning;
  dt: number;
  /** The player steps on it and the car does not move. */
  stuck: boolean;
  /** The player's car is in the lava. */
  inLava: boolean;
  /** Direction of the view, radians. */
  viewYaw: number;
  /** What is under the crosshair. */
  aimedAt: AimPoint;
  /** Is a point of the arena in plain sight? */
  sees(x: number, y: number, z: number): boolean;
  /** Where it is on the page, or null when it is behind the camera. */
  spot(x: number, y: number, z: number): Spot;
}

/**
 * Everything on top of the picture. The two bottom corners hold what the player looks up now and then;
 * the car fills the space between them. What cannot wait happens around the crosshair.
 */
export class Hud {
  readonly element: HTMLElement;
  private readonly plates = new Plates();
  private readonly tags = new Tags();
  private readonly words = new Words();
  private readonly crosshair = new Crosshair();
  private readonly skills = new SkillBar();
  private readonly score = el('span', { className: 'score' });
  private readonly effects = el('p', { className: 'effects' });
  private readonly name = el('b', {});
  private readonly hp = el('span', { className: 'hp' });
  private readonly health = el('i', {});
  private readonly lost = el('i', { className: 'lost' });
  private readonly armor = el('i', { className: 'armor' });
  private readonly map = new Minimap();
  private readonly unstick = el('p', { className: 'unstick' });
  private readonly tip = el('p', { className: 'tip' });
  private readonly speed = el('b', {}, '0');
  /** The arcs of the speed and of what a drift will give: 100 long each. */
  private readonly dial = svg('0 0 168 104', ['rail', 'ticks', 'hot', 'now'].map((name) => `<path class="${name}" pathLength="100" d="M14 90a70 70 0 0 1 140 0"/>`).join('')
    + '<path class="drift" pathLength="100" d="M27 90a57 57 0 0 1 114 0"/>');
  private readonly speedArc: SVGPathElement = this.dial.querySelector('.now')!;
  private readonly driftArc: SVGPathElement = this.dial.querySelector('.drift')!;
  private readonly portrait = el('img', { alt: '', hidden: true });
  private pictures: string[] = [];
  private readonly driftText = el('span', { className: 'driftText' });
  private readonly feed = el('ul', { className: 'feed' });
  private readonly headline = el('b', {});
  private readonly detail = el('span', {});
  private readonly message: HTMLElement;
  private readonly toast = el('div', { className: 'toast' });
  private readonly pain = el('div', { className: 'edge pain' });
  private readonly rush = el('div', { className: 'edge rush' });
  private readonly rounds = new RoundBoard((text, color) => this.shout(text, color));
  private readonly frames: HTMLElement | null;
  /** The player's own car, and the one in the picture. */
  private me = 0;
  private eye = 0;
  private names: string[] = [];
  private colors: string[] = [];
  private causes: (Cause | undefined)[] = [];
  /** The giant thing that broke last. The harm it did is reported right after it. */
  private thing = '';
  private killer = '';
  private wait = 0;
  private viewYaw = 0;
  /** The golden thing that was announced last, and whoever is about to take the player's car: their number, or -1. */
  private gold = -1;
  private thief = -1;
  /** The model whose colour the edges have. */
  private model = -1;

  constructor(showFrames: boolean) {
    this.frames = showFrames ? el('p', { className: 'frames' }) : null;
    this.message = el('div', { className: 'message', hidden: true }, this.headline, this.detail);
    this.element = el(
      'div', { className: 'hud' },
      this.rounds.under, this.pain, this.rush, this.tags.element, this.plates.element, this.words.element, this.crosshair.element, this.message, this.toast,
      el(
        'div', { className: 'corner left' },
        this.unstick, this.effects,
        el(
          'div', { className: 'vitals' },
          this.portrait, el('p', { className: 'title' }, this.name, this.score),
          el('div', { className: 'healthbar' }, this.lost, this.health, this.armor, this.hp),
        ),
      ),
      el(
        'div', { className: 'corner right' },
        this.tip,
        el('div', { className: 'drive' }, this.dial, this.driftText, el('p', { className: 'speed' }, this.speed, el('span', {}, 'm/s'))),
        this.skills.element,
      ),
      this.map.element, this.feed, ...this.rounds.elements,
      ...(this.frames ? [this.frames] : []),
    );
  }

  /** A new match with these cars, of which the player drives the one with the number `me`. */
  reset(names: string[], colors: string[], me = 0): void {
    this.me = this.eye = me;
    this.names = names;
    this.colors = colors;
    this.causes = [];
    this.feed.replaceChildren();
    this.element.style.setProperty('--mine', colors[me]);
    this.gold = this.thief = -1;
    this.map.reset(colors);
    this.plates.reset(names, colors);
    this.rounds.reset(names, colors);
  }

  /** What the cars look like, in the order of `tuning.cars`. */
  setPictures(pictures: string[]): void {
    this.pictures = pictures;
    this.model = -1;
  }

  /** Some cars have another driver now. */
  rename(names: string[]): void {
    this.names = names;
    this.plates.rename(names);
    this.rounds.rename(names);
  }

  /** What happened in one tick. */
  show(events: SimEvent[], cars: CarState[], tuning: Tuning, spot: HudFrame['spot']): void {
    const mine = cars[this.eye];
    for (const e of events) {
      switch (e.type) {
        case 'smash': {
          const { id, boosted } = tuning.cars[e.thing];
          this.thing = boosted[GIANT].name.toLowerCase();
          const distance = Math.hypot(e.x - mine.x, e.z - mine.z);
          if (e.car >= 0 && distance < LOUD) this.words.show((boosted[GIANT] as HurlSkill).word, LOOKS[id].color, spot(e.x, e.y + 3.4, e.z), distance);
          break;
        }
        case 'taken':
          if (strikesAll(e.kind) || isGold(e.kind)) this.tell(this.who(e.car), ' nhặt ', this.thingOf(e.kind, tuning));
          if (e.car === this.me) this.showItem(e.kind, mine, tuning);
          else if (strikesAll(e.kind) && mine.alive) this.shout(`${this.names[e.car]} ${e.kind === THUNDER ? 'gọi sét!' : 'trói cả sân!'}`, KIND_COLORS[e.kind]);
          else if (isGold(e.kind) && mine.alive) this.shout(`${this.names[e.car]} nhặt ${gearOf(e.kind, tuning)!.name}!`, KIND_COLORS[e.kind]);
          break;
        case 'revived':
          this.tell(...(e.by >= 0 ? [this.who(e.by), ' hạ '] : []), this.who(e.car), ', nhưng bùa dựng dậy');
          if (e.car === this.me) this.shout('Sống lại!', KIND_COLORS[SWAP]);
          break;
        case 'swapped':
          this.tell(this.who(e.by), ' đổi xe với ', this.who(e.car));
          if (e.by === this.me) this.shout(`Đã lấy xe của ${this.names[e.car]}!`, KIND_COLORS[SWAP]);
          else if (e.car === this.me) this.shout(`${this.names[e.by]} đổi xe với bạn!`, KIND_COLORS[SWAP]);
          break;
        case 'snared':
          if (e.car === this.me && e.held) this.showTie(e.kind, hazardOf(e.kind, tuning)!);
          break;
        case 'struck':
          if (e.car === this.me && e.kind !== THUNDER && !e.safe) this.showTie(e.kind, powerOf(e.kind, tuning)!);
          break;
        case 'boom': {
          const distance = Math.hypot(e.x - mine.x, e.z - mine.z);
          if (distance < LOUD) this.words.show(hazardOf(e.kind, tuning)?.word ?? gearOf(e.kind === STRIKE ? BEACON : e.kind, tuning)!.word, FIRE[1], spot(e.x, e.y + 3.4, e.z), distance);
          break;
        }
        case 'hurt':
          this.causes[e.car] = { how: e.how, name: e.how === 'cone' ? tuning.cars[cars[e.by].model].boosted[FAN].name.toLowerCase() : this.thing };
          if (e.car === this.me) this.showPain(cars[this.me], cars[e.by], e.amount);
          else if (e.by === this.me && e.how !== 'fall') {
            this.plates.number(e.car, e.amount, spot(e.x, e.y, e.z));
            this.crosshair.hit('hurt');
          }
          break;
        case 'blocked':
        case 'absorbed':
        case 'mirrored':
        case 'glanced':
        case 'stopped':
          if (e.by === this.me && e.car !== this.me) this.crosshair.hit('blocked');
          break;
        case 'knockout':
          this.showKnockout(e.car, e.by, this.causes[e.car]);
          break;
      }
    }
    // Lightning strikes all of them at once, but that is one bang.
    const [bolt] = events.flatMap((e) => (e.type === 'struck' && e.kind === THUNDER ? [{ ...e, far: Math.hypot(e.x - mine.x, e.z - mine.z) }] : [])).sort((a, b) => a.far - b.far);
    if (bolt?.far < LOUD) this.words.show(powerOf(bolt.kind, tuning)!.word, KIND_COLORS[bolt.kind], spot(bolt.x, bolt.y + 3.4, bolt.z), bolt.far);
  }

  private showPain(mine: CarState, other: CarState | undefined, amount: number): void {
    // It stays for a moment before it fades: a jet of water hurts six times a second, and that has to glow, not to flicker.
    const opacity = Math.min(1, 0.35 + amount / 20);
    this.pain.animate([{ opacity }, { opacity, offset: 0.4 }, { opacity: 0 }], { duration: 500, easing: 'ease-out' });
    if (other) this.crosshair.hurtFrom(Math.atan2(other.x - mine.x, other.z - mine.z) - this.viewYaw);
  }

  private thingOf(kind: number, tuning: Tuning): HTMLElement {
    return el('b', { style: `color: ${KIND_COLORS[kind]}` }, (powerOf(kind, tuning) ?? gearOf(kind, tuning))!.name);
  }

  private showItem(kind: number, mine: CarState, tuning: Tuning): void {
    const gear = gearOf(kind, tuning);
    if (gear) return this.announce(gear.name, KIND_COLORS[kind], gear.name, gear.text);
    const power = powerOf(kind, tuning);
    if (power) {
      const does = powerText(power);
      return this.announce(power.name, KIND_COLORS[kind], does[0].toUpperCase() + does.slice(1), power.text);
    }
    const { name, text } = tuning.cars[mine.model].boosted[kind];
    this.announce(tuning.items[kind].name, KIND_COLORS[kind], name, text);
  }

  /** The first question of whoever is tied up: for how long, and what still works? */
  private showTie(kind: number, { name, root }: { name: string; root: number }): void {
    this.announce(name, KIND_COLORS[kind], `Bị trói ${root / 60} giây`, 'Vẫn bắn, đặt bẫy và bật khiên được');
  }

  /** What came from the sky is worth a big word in the middle, and a sentence next to the keys it is about. */
  private announce(title: string, color: string, name: string, text: string): void {
    this.shout(`${title}!`, color);
    this.tip.style.setProperty('--slot', color);
    this.tip.replaceChildren(el('b', {}, name), `. ${text}`);
    this.tip.animate([{ opacity: 1 }, { opacity: 1, offset: 0.92 }, { opacity: 0 }], { duration: TIP_TIME * 1000 });
  }

  private shout(text: string, color = ''): void {
    setText(this.toast, text);
    this.toast.style.color = color;
    this.toast.animate(
      [
        { opacity: 0, transform: 'translateX(-50%) scale(1.5)' }, { opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 0.12 },
        { opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 0.75 }, { opacity: 0, transform: 'translateX(-50%) scale(1)' },
      ],
      { duration: 1400, easing: 'ease-out' },
    );
  }

  private who(car: number): HTMLElement {
    return el('b', { style: `color: ${this.colors[car]}` }, this.names[car]);
  }

  /** One more line in the list of what has happened. */
  private tell(...what: (Node | string)[]): HTMLElement {
    const line = el('li', {}, ...what);
    this.feed.prepend(line);
    while (this.feed.children.length > 5) this.feed.lastElementChild!.remove();
    line.animate([{ opacity: 1 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }], { duration: FEED_TIME * 1000 }).onfinish = () => line.remove();
    return line;
  }

  /** The cause is not known when the player came in between the hit and this. */
  private showKnockout(car: number, by: number, cause?: Cause): void {
    const alone = by < 0 && cause && ALONE[cause.how];
    const line = by < 0
      ? this.tell(this.who(car), ` ${alone || 'bị loại'}`)
      : this.tell(this.who(by), ' hạ ', this.who(car), ...(cause ? [el('small', {}, HOW[cause.how](cause.name))] : []));
    line.className = car === this.me ? 'lost' : by === this.me ? 'won' : '';
    if (car === this.me) this.killer = by >= 0 && cause ? KILLED_BY[cause.how](this.names[by], cause.name) : alone ? `Bạn ${alone}. ` : '';
    if (by !== this.me || car === this.me) return;
    this.crosshair.hit('knockout');
    this.shout(`Hạ ${this.names[car]}!`);
  }

  update({ world, arena, eye, table, poses, tuning, dt, stuck, inLava, viewYaw, aimedAt, sees, spot }: HudFrame): void {
    const { items, cars, match } = world;
    this.viewYaw = viewYaw;
    this.eye = eye;
    const car = cars[this.me];
    const spec = tuning.cars[car.model];
    this.plates.update(cars, poses, this.me, eye, tuning, dt, sees, spot);
    this.tags.update(items, cars[eye], poses[eye], viewYaw, tuning, sees, spot);
    this.map.draw({ world, arena, eye, me: this.me, poses, tuning, viewYaw, sees });
    this.warn(world);
    this.skills.update(car, tuning);
    this.rounds.update({ world, arena, tuning, me: this.me, eye, viewYaw, table });

    const gun = skillIn(car, ATTACK, tuning);
    const target = aimedAt.car >= 0 ? cars[aimedAt.car] : null;
    const on = !target || !gun ? 'nothing' : Math.hypot(target.x - car.x, target.z - car.z) < rangeOf(gun) ? 'enemy' : 'too far';
    const from = { ...poses[this.me], y: poses[this.me].y + muzzleHeight(spec) };
    this.crosshair.update(loadedOf(car, gun, tuning), on, coneOf(gun, from, aimedAt, spot), dt);

    // Bars move every frame, words only when they change.
    const share = `scaleX(${(car.hp / spec.hp).toFixed(3)})`;
    if (this.health.style.transform !== share) this.health.style.transform = this.lost.style.transform = share;
    this.element.classList.toggle('low', car.hp < LOW * spec.hp);
    this.element.classList.toggle('out', !car.alive);
    this.armor.style.transform = `scaleX(${Math.min(1, car.armor / spec.hp).toFixed(3)})`;
    setText(this.hp, `${Math.ceil(car.hp)} / ${spec.hp}${car.armor > 0 ? ` +${Math.ceil(car.armor)} giáp` : ''}`);
    this.element.classList.toggle('rushing', car.alive && !!runningIn(car, MOVE, tuning) && pressureOf(car, MOVE, tuning) === null);
    if (this.model !== car.model) {
      this.model = car.model;
      this.rush.style.setProperty('--rush', RUSH_COLORS[spec.id]);
      const picture = this.pictures[car.model];
      this.portrait.hidden = !picture;
      if (picture) this.portrait.src = picture;
    }
    const back = comeBack(world);
    const place = match?.scores[this.me].place ?? 0;
    this.element.classList.toggle('watching', !car.alive && !back);
    // Whoever came too late, or has won before they drove over the edge, has not lost anything. And whoever watches has read it.
    this.message.hidden = car.alive || (!back && (place < 2 || eye !== this.me));
    if (!car.alive) {
      setText(this.headline, 'Bạn bị hạ');
      setText(this.detail, this.killer + (back ? `Trở lại sau ${Math.ceil(car.respawnTime / 60)} giây` : `Về thứ ${place}`));
    }

    const charge = Math.min(1, car.charge / tuning.ticks.driftCharge);
    const boosting = car.boostTime > 0;
    fill(this.driftArc, boosting ? car.boostTime / tuning.ticks.boost : charge);
    this.driftArc.classList.toggle('full', boosting || charge >= 1);
    const speed = car.alive ? groundSpeed(car) : 0;
    fill(this.speedArc, Math.min(1, speed / (FASTEST * spec.topSpeed)));

    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.1;
    setText(this.name, spec.name);
    setText(this.score, match?.round ? `${match.scores[this.me].points} điểm, hạ ${car.knockouts}` : `Hạ ${car.knockouts}, bị hạ ${car.deaths}`);
    setText(this.speed, String(Math.round(speed)));
    setText(this.driftText, boosting ? 'Tăng tốc!' : charge >= 1 ? 'Nhả Space!' : car.drifting ? 'Đang drift' : '');
    setText(this.unstick, hintText(car, stuck, inLava));
    this.effects.replaceChildren(
      ...keeps({ ...car, weapon: -1 }, tuning).map((name) => el('span', { className: 'gold' }, car.swap && name === gearOf(SWAP, tuning)!.name ? `${name}: giữ F` : name)),
      ...effectText(car, tuning).map((e) => el('span', { className: e.good ? 'good' : 'bad' }, `${e.name} ${e.seconds.toFixed(1)}s`)),
    );
  }

  /** What nobody should miss: something golden is on its way, and somebody is about to take the player's car. */
  private warn({ items, cars }: World): void {
    const gold = items.find((i) => isGold(i.kind));
    if (gold && gold.id !== this.gold) {
      this.gold = gold.id;
      if (gold.fall > 0) this.shout('Đồ vàng đang rơi!', KIND_COLORS[gold.kind]);
    }
    const thief = cars.findIndex((c) => c.alive && c.effects.some((e) => e.kind === 'lock' && e.by === this.me));
    if (thief >= 0 && thief !== this.thief) this.shout(`${this.names[thief]} đang đổi xe với bạn! Nấp đi`, KIND_COLORS[SWAP]);
    this.thief = thief;
  }

  setFrames(text: string): void {
    if (this.frames) setText(this.frames, text);
  }
}

/** How far away the middle of an enemy may be, metres. */
const rangeOf = (gun: Skill): number => ('range' in gun ? gun.range : 0);

/** How full the ring around the crosshair is: how soon the next shot is, how much is left of what is coming out, or the pressure that rises before that. */
function loadedOf(car: CarState, gun: Skill | null, tuning: Tuning): number {
  const pressure = pressureOf(car, ATTACK, tuning);
  if (pressure !== null) return pressure;
  const lock = car.effects.find((e) => e.kind === 'lock');
  if (lock) return clamp(1 - lock.time / gearOf(SWAP, tuning)!.time, 0, 1);
  const { active, wait } = car.slots[ATTACK];
  const running = runningIn(car, ATTACK, tuning);
  if (running?.template === 'cone' && car.slots[ATTACK].strong === FLAME) return car.ammo / gearOf(FLAME, tuning)!.ammo;
  if (running?.template === 'cone') return Math.max(0, 1 - (active - (running.windup ?? 0)) / running.duration);
  return gun ? clamp(1 - wait / coolDown(car, gun, tuning), 0, 1) : 1;
}

/** Half the width and height of a cone on the page, where it reaches what the player aims at or the end of its range. */
function coneOf(gun: Skill | null, from: { x: number; y: number; z: number }, to: AimPoint, spot: HudFrame['spot']): { wide: number; high: number } | null {
  const angle = gun?.template === 'gun' ? gun.spread : gun?.template === 'cone' ? gun.angle : 0;
  if (!gun || !angle) return null;
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const flat = Math.hypot(dx, dz) || 1;
  const far = Math.hypot(flat, dy);
  const share = Math.min(1, rangeOf(gun) / far);
  const reach = far * share * Math.sin(angle);
  const [x, y, z] = [from.x + dx * share, from.y + dy * share, from.z + dz * share];
  const middle = spot(x, y, z);
  const edge = spot(x + (dz / flat) * reach, y, z - (dx / flat) * reach);
  if (!middle || !edge) return null;
  const wide = Math.max(1, Math.hypot(edge.x - middle.x, edge.y - middle.y));
  return { wide, high: wide * ('flat' in gun && gun.flat ? FLAT : CONE_HEIGHT) };
}
