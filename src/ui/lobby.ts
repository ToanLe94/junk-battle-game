import { CODE_LENGTH, tidyCode, tidyName } from '../net/lobby';
import { el, setText } from './dom';

export interface LobbyActions {
  rename(name: string): void;
  /** Into a new one, for friends. */
  create(): void;
  /** Into the one with this code. */
  enter(code: string): void;
  leave(): void;
}

/** A room as it is shown to somebody who is in it. */
export interface RoomInfo {
  code: string;
  /** The places of the room, those without a driver as well. */
  seats: Seat[];
}

export interface Seat {
  /** '' for a car without a driver. The bots come as `BOT 3`. */
  name: string;
  car: string;
  color: string;
  /** The player at this screen. */
  own: boolean;
}

const isBot = ({ name }: Seat): boolean => name.startsWith('BOT ');

/** Addresses that mean this very computer, whoever asks. */
const HERE = ['localhost', '127.0.0.1', '[::1]'];

/** The address that leads to an arena, and into a room there if it says which. Whatever else is in the address bar stays there. */
export function linkTo(arena: string, code?: string): string {
  const url = new URL(location.href);
  url.searchParams.set('arena', arena);
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  return url.href;
}

/** The part of the menu that is about playing with others: ways into a room, and who is there. */
export class Lobby {
  readonly element: HTMLElement;
  private readonly code = el('input', { size: CODE_LENGTH, placeholder: 'ABCDE', autocomplete: 'off', spellcheck: false });
  private readonly news = el('p', { className: 'news', role: 'status' });
  private readonly room = el('b', { className: 'code' });
  private readonly count = el('h3', {});
  private readonly seats = el('ul', { className: 'seats' });
  /** What the list of places shows right now. */
  private shown = '';
  private readonly link = el('input', { readOnly: true });
  private readonly copyButton: HTMLButtonElement;
  private readonly outside: HTMLElement;
  private readonly inside: HTMLElement;

  /** `arena` is the one the page has loaded: the rooms this leads to are there. */
  constructor(private readonly arena: string, name: string, actions: LobbyActions) {
    const nameInput = el('input', { value: name, placeholder: 'Người chơi', autocomplete: 'off', spellcheck: false });
    nameInput.onchange = () => {
      nameInput.value = tidyName(nameInput.value);
      actions.rename(nameInput.value);
    };
    this.code.oninput = () => { this.code.value = tidyCode(this.code.value); };
    const byCode = el('form', { className: 'field' }, el('label', {}, el('span', {}, 'Mã phòng'), this.code), el('button', { className: 'plain' }, 'Vào phòng'));
    byCode.onsubmit = (e) => {
      e.preventDefault();
      if (this.code.value.length === CODE_LENGTH) actions.enter(this.code.value);
      else this.say(`Mã phòng có ${CODE_LENGTH} chữ cái.`, true);
    };
    this.outside = el(
      'div', {},
      el('div', { className: 'field' }, el('label', {}, el('span', {}, 'Tên của bạn'), nameInput)),
      byCode,
      el('button', { className: 'plain wide', onclick: actions.create }, 'Tạo phòng'),
      el('p', {}, 'Chơi nhanh đưa bạn vào một phòng đang mở. Tạo phòng thì chỉ người có mã hoặc link vào được.'),
    );
    this.copyButton = el('button', { className: 'plain', onclick: () => void this.copy() }, 'Chép link');
    this.link.onfocus = () => this.link.select();
    this.inside = el(
      'div', { hidden: true },
      el('h3', {}, 'Mã phòng'),
      this.room,
      el('div', { className: 'field' }, el('label', {}, el('span', {}, 'Link mời'), this.link), this.copyButton),
      ...(HERE.includes(location.hostname)
        ? [el('p', {}, 'Link này chỉ mở được trên máy bạn. Để mời máy khác, hãy mở game bằng địa chỉ mà server in ra.')] : []),
      this.count,
      this.seats,
      el('button', { className: 'plain wide', onclick: actions.leave }, 'Rời phòng'),
    );
    this.element = el('div', { className: 'lobby' }, this.outside, this.inside, this.news);
  }

  /** A friend has sent this code. */
  invite(code: string): void {
    this.code.value = code;
    this.say(`Bạn được mời vào phòng ${code}. Đặt tên rồi vào nhé.`);
  }

  /** Something to tell the player, or ''. */
  say(text: string, bad = false): void {
    setText(this.news, text);
    this.news.classList.toggle('bad', bad);
  }

  /** While the page is on its way into a room, nothing here can be clicked. */
  busy(on: boolean): void {
    this.outside.inert = on;
  }

  /** The room the player is in, or null. Call it as often as you like. */
  show(room: RoomInfo | null): void {
    this.outside.hidden = !!room;
    this.inside.hidden = !room;
    if (!room) return;
    setText(this.room, room.code);
    const link = linkTo(this.arena, room.code);
    if (this.link.value !== link) this.link.value = link;
    const now = JSON.stringify(room.seats);
    if (now === this.shown) return;
    this.shown = now;
    const people = room.seats.filter((seat) => seat.name && !isBot(seat));
    setText(this.count, `Trong phòng: ${people.length} người, ${room.seats.filter(isBot).length} bot`);
    // People first: they are who the player looks for.
    const order = [...people, ...room.seats.filter(isBot), ...room.seats.filter((seat) => !seat.name)];
    this.seats.replaceChildren(...order.map(({ name, car, color, own }) => el(
      'li', { className: own ? 'own' : name ? '' : 'free', style: `--color: ${color}` },
      el('b', {}, name || 'Chỗ trống'), el('span', {}, name ? car : ''),
    )));
  }

  private async copy(): Promise<void> {
    this.link.select();
    // Browsers only offer the clipboard on pages that came over https or from this computer. The old way works anywhere.
    const copied = navigator.clipboard ? await navigator.clipboard.writeText(this.link.value).then(() => true, () => false) : document.execCommand('copy');
    setText(this.copyButton, copied ? 'Đã chép' : 'Bấm Ctrl+C');
    setTimeout(() => setText(this.copyButton, 'Chép link'), 2000);
  }
}
