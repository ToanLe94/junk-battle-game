import type { OnlineMatch } from '../onlineMatch';
import { el, setText } from './dom';

/** From here on, in milliseconds, the player feels how far away the server is. */
const SLOW = 150;

/** In a corner: which room this is and how far away the server is. In the middle, when it cannot be heard: that it is so. */
export class NetSign {
  private readonly room = el('span', {});
  private readonly ping = el('span', {});
  private readonly trouble = el('p', { className: 'trouble' }, 'Mất kết nối với server, đang nối lại');
  readonly element = el('div', { className: 'net', hidden: true }, el('p', { className: 'room' }, this.room, this.ping), this.trouble);

  /** Call once a frame. */
  show(match: OnlineMatch | null): void {
    this.element.hidden = !match;
    if (!match) return;
    setText(this.room, `Phòng ${match.code}`);
    setText(this.ping, match.ping ? `${Math.round(match.ping)} ms` : '');
    this.ping.classList.toggle('slow', match.ping > SLOW);
    this.trouble.hidden = !match.stuck;
  }
}
