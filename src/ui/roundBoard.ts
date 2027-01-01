import type { Arena } from '../game/arena';
import { domeOf, fromMiddle } from '../game/dome';
import { DT } from '../game/math';
import { comeBack, phaseOf, ranking, type Phase } from '../game/rounds';
import type { Tuning } from '../game/tuning';
import type { World } from '../game/world';
import { el, setText } from './dom';
import { svg } from './icons';

/** Seconds the GO of the start stays. */
const GO = 0.9;
/** More rows than this are for nobody to read in ten seconds. */
const ROWS = 10;

export interface RoundFrame {
  world: World;
  arena: Arena;
  tuning: Tuning;
  /** The player's own car, and the one in the picture. */
  me: number;
  eye: number;
  viewYaw: number;
  /** The player wants to see how the match stands. */
  table: boolean;
}

/** One of these at a time is said in big letters. */
export type Shout = (text: string, color?: string) => void;

const seconds = (ticks: number): number => Math.max(0, Math.ceil(ticks * DT - 1e-6));
const clock = (ticks: number): string => `${Math.floor(seconds(ticks) / 60)}:${String(seconds(ticks) % 60).padStart(2, '0')}`;

/** How the match stands: a line at the top, the countdown, the way back into the dome, whom one is looking at, and the table after each round. */
export class RoundBoard {
  private readonly round = el('b', {});
  private readonly living = el('span', {});
  private readonly dome = el('span', { className: 'domeTime' });
  private readonly line = el('p', { className: 'matchLine', hidden: true }, this.round, this.living, this.dome);
  private readonly count = el('b', { className: 'countdown', hidden: true });
  private readonly arrow = svg('0 0 48 48', '<path d="M24 3l17 24H30v18H18V27H7z"/>');
  private readonly loss = el('span', {});
  private readonly outside = el('div', { className: 'outside', hidden: true }, this.arrow, el('p', {}, el('b', {}, 'Ngoài vòm!'), this.loss));
  private readonly whom = el('b', {});
  private readonly how = el('span', {});
  private readonly watched = el('p', { className: 'watched', hidden: true }, this.whom, this.how);
  private readonly title = el('h2', {});
  private readonly rows = el('tbody', {});
  private readonly soon = el('p', {});
  private readonly table = el(
    'section', { className: 'frame standings', hidden: true },
    this.title,
    el('table', {}, el('thead', {}, el('tr', {}, ...['', 'Xe', 'Round này', 'Hạ', 'Round thắng', 'Điểm'].map((t) => el('th', {}, t)))), this.rows),
    this.soon,
  );
  private readonly heat = el('div', { className: 'edge dome' });
  /** In the order they are to be drawn: what lies under the rest of the HUD, and what lies over it. */
  readonly under = this.heat;
  readonly elements = [this.line, this.count, this.outside, this.watched, this.table];

  private names: string[] = [];
  private colors: string[] = [];
  private phase: Phase | null = null;
  private number = 0;
  private two = false;
  private shown = '';

  constructor(private readonly shout: Shout) {}

  reset(names: string[], colors: string[]): void {
    Object.assign(this, { names, colors, phase: null, number: 0, two: false, shown: '' });
  }

  rename(names: string[]): void {
    this.names = names;
    this.shown = '';
  }

  update(f: RoundFrame): void {
    const { world, arena, tuning, me, eye } = f;
    const { match, cars, tick } = world;
    const phase = phaseOf(world, tuning);
    this.line.hidden = !match;
    this.watched.hidden = !match || eye === me || cars[me].alive;
    const over = phase === 'rest' || phase === 'finale';
    const dome = domeOf(world, arena, tuning);
    const burning = !!dome && dome.burn > 0 && cars[eye].alive && fromMiddle(arena, cars[eye].x, cars[eye].z) > dome.radius;
    this.heat.style.opacity = burning ? '1' : '0';
    this.outside.hidden = !burning || eye !== me;
    this.table.hidden = !match || match.round === 0 || !(over || f.table);
    this.count.hidden = true;
    if (!match) return;

    const living = cars.filter((c) => c.alive).length;
    const { scores } = match;
    const there = scores.filter((s) => s.place >= 0).length;
    if (phase === 'warmUp') {
      setText(this.round, 'Chạy thử');
      setText(this.living, 'Có từ 2 xe trở lên là vào round 1');
      setText(this.dome, '');
    } else {
      setText(this.round, `Round ${match.round}/${tuning.match.rounds}`);
      setText(this.living, `Còn ${living}/${there}`);
      setText(this.dome, !dome || phase === 'ready' ? '' : dome.wait > 0 ? `Vòm co sau ${clock(dome.wait)}` : dome.radius > 0 ? 'Vòm đang co' : 'Vòm đã đóng');
      this.dome.classList.toggle('now', !!dome && dome.wait === 0);
    }

    if (phase === 'ready') {
      this.count.hidden = false;
      const left = String(seconds(match.start - tick));
      if (this.count.textContent !== left) this.pop(left, '');
    } else if (phase === 'fight' && (tick - match.start) * DT < GO) {
      this.count.hidden = false;
      if (this.count.textContent !== 'CHẠY!') this.pop('CHẠY!', 'go');
    }
    if (match.round !== this.number) {
      this.number = match.round;
      this.two = false;
      // Whoever has one more to win may end the match in this round.
      if (phase === 'ready' && tuning.match.wins > 1 && scores.some((s) => s.wins === tuning.match.wins - 1)) this.shout('MATCH POINT', 'var(--warn)');
    }
    if (phase === 'fight' && living === 2 && there > 2 && !this.two) {
      this.two = true;
      this.shout('ĐẤU TAY ĐÔI', 'var(--warn)');
    }
    this.phase = phase;

    if (burning && dome) {
      const [dx, dz] = [arena.dome.x - cars[eye].x, arena.dome.z - cars[eye].z];
      this.arrow.style.transform = `rotate(${(Math.atan2(dx, dz) - f.viewYaw).toFixed(3)}rad)`;
      setText(this.loss, `Mất ${dome.burn}% máu mỗi giây. Vào trong ${Math.ceil(fromMiddle(arena, cars[eye].x, cars[eye].z) - dome.radius)} m`);
    }
    if (!this.watched.hidden) {
      setText(this.whom, `Đang xem ${this.names[eye]}`);
      this.whom.style.color = this.colors[eye];
      setText(this.how, over ? '' : comeBack(world) ? '' : `${scores[me].place < 0 ? 'Bạn vào từ round sau. ' : `Bạn về thứ ${scores[me].place}. `}Bấm chuột để đổi xe, giữ Tab để xem điểm`);
    }
    if (!this.table.hidden) this.fill(f, over);
  }

  private pop(text: string, className: string): void {
    setText(this.count, text);
    this.count.className = `countdown ${className}`;
    this.count.animate([{ transform: 'translate(-50%, -50%) scale(1.7)', opacity: 0.2 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 }], { duration: 180, easing: 'ease-out' });
  }

  private fill({ world, tuning, me }: RoundFrame, over: boolean): void {
    const { match, cars, tick } = world;
    const { scores, end, round } = match!;
    const order = ranking(match!, cars, tuning);
    const left = this.phase === 'finale' ? end + tuning.match.finale - tick : end + tuning.match.rest + tuning.match.countdown - tick;
    setText(this.soon, !over ? '' : this.phase === 'finale' ? `Trận mới sau ${seconds(left)} giây` : `Round ${round + 1} sau ${seconds(left)} giây. Đổi xe ở sảnh (Esc)`);
    const key = JSON.stringify([scores, order, over, cars.map((c) => [c.knockouts, c.model])]);
    if (key === this.shown) return;
    this.shown = key;
    const [winner, ...others] = scores.flatMap((s, i) => (s.place === 1 ? [i] : []));
    const name = (i: number) => (i === me ? 'Bạn' : this.names[i]);
    setText(this.title, !over ? `Round ${round}/${tuning.match.rounds}` : this.phase === 'finale' ? `${name(order[0])} thắng trận!`
      : winner === undefined || others.length > 0 ? `Round ${round}: cùng nổ, không ai thắng` : `${name(winner)} thắng round ${round}`);
    this.title.style.color = over && (this.phase === 'finale' || others.length === 0) ? this.colors[this.phase === 'finale' ? order[0] : winner] ?? '' : '';
    // The player always finds themselves, however far down they are.
    const rows = order.length > ROWS && order.indexOf(me) >= ROWS ? [...order.slice(0, ROWS - 1), me] : order.slice(0, ROWS);
    this.rows.replaceChildren(...rows.map((i) => {
      const { points, gained, wins, place } = scores[i];
      return el(
        'tr', { className: i === me ? 'own' : '', style: `--color: ${this.colors[i]}` },
        el('td', {}, String(order.indexOf(i) + 1)),
        el('td', {}, el('b', {}, name(i)), el('small', {}, tuning.cars[cars[i].model].name)),
        el('td', {}, place < 0 ? 'Chờ' : `${place === 0 ? 'Còn sống' : place === 1 ? 'Nhất' : `Thứ ${place}`}, +${gained}`),
        el('td', {}, String(cars[i].knockouts)),
        el('td', { className: 'wins' }, ...Array.from({ length: tuning.match.wins }, (_, k) => el('i', { className: k < wins ? 'won' : '' }))),
        el('td', {}, el('b', {}, String(points))),
      );
    }));
  }
}
