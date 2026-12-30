import { levelOf } from './soundPlayer';

// What is heard outside a match: the click of a button and the music of the menu. It has an AudioContext of its own, because the
// one of the match stands still while the menu is open (soundPlayer.ts), and this is exactly when it has to play.
// The files are in assets/audio/menu (the click was supplied, the music is from Pixabay: design/systems/effects.md 3.7). One that is not there is simply not heard.

const FILES = import.meta.glob<string>('../../assets/audio/menu/*.mp3', { query: '?url', import: 'default', eager: true });
export const MENU_FILES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(FILES).map(([path, url]) => [/([^/]+)\.mp3$/.exec(path)![1], url]),
);

const CLICK = 'ui-click';
const MUSIC = 'lobby';
/**
 * How loud each is, of the volume the player chose. The music stays under everything else. The click is brought to the level of
 * every sound by its peak; the music file is not measured here (it is streamed, never unpacked whole), so it is brought to
 * -18 LUFS when it is put in the folder.
 */
const CLICK_LEVEL = 0.45;
const MUSIC_LEVEL = 0.35;
/** Seconds over which the music comes in and goes away. */
const FADE_IN = 1.2;
const FADE_OUT = 0.6;
/** Seconds over which the end of the music fades out while its start fades in again: the loop has no seam to hear. */
const SEAM = 1.5;
/** Quieter than this is silence, at the start of the click. */
const QUIET = 0.004;

/** One player of the music file. There are two, so that one can begin again while the other ends. */
interface Deck {
  audio: HTMLAudioElement;
  gain: GainNode;
}

export class MenuAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private click: { buffer: AudioBuffer; lead: number; gain: number } | null = null;
  private decks: Deck[] = [];
  /** Which deck plays now, and whether it is handing over to the other. */
  private playing = 0;
  private crossing = false;
  /** When the music, faded out, stops altogether. */
  private stopTimer = 0;
  private volume = 1;
  private wanted = false;
  private hidden = false;
  /** How often a click was asked for: for checks, which cannot listen. */
  clicks = 0;

  /** Whether the music is asked for now. */
  get musicOn(): boolean {
    return this.wanted;
  }

  /** Whether the music file really plays now (it may still be fading out), and how far into it, in seconds. */
  get musicAt(): { playing: boolean; time: number } {
    const audio = this.decks[this.playing]?.audio;
    return { playing: !!audio && !audio.paused, time: audio?.currentTime ?? 0 };
  }

  /** `off` until the player has clicked or pressed something; then whether sound is running or stands still. */
  get state(): 'off' | AudioContextState {
    return this.context?.state ?? 'off';
  }

  /** Fetch and unpack the click. The music is not fetched here: it streams once it plays. A missing file only means silence. */
  async load(): Promise<void> {
    const url = MENU_FILES[CLICK];
    if (!url || typeof OfflineAudioContext === 'undefined') return;
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const buffer = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await response.arrayBuffer());
      const { first, peak } = measure(buffer);
      this.click = { buffer, lead: first / buffer.sampleRate, gain: levelOf(peak) };
    } catch (e) {
      console.warn(`The sound "${CLICK}" did not load, the menu goes on without it: ${e instanceof Error ? e.message : e}`);
    }
  }

  /** Browsers let a page make sound only after a click or a key. Call this from there, as often as that happens. */
  unlock(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.context) {
      const context = (this.context = new AudioContext());
      this.master = context.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(context.destination);
      this.musicGain = context.createGain();
      this.musicGain.gain.value = 0;
      this.musicGain.connect(this.master);
      this.decks = makeDecks(context, this.musicGain);
      this.decks.forEach((deck, i) => {
        deck.audio.addEventListener('timeupdate', () => this.nearEnd(i));
        deck.audio.addEventListener('ended', () => this.nearEnd(i, true));
      });
      this.setMusic(this.wanted);
    }
    if (!this.hidden) void this.context.resume();
  }

  /** From 0 (silent) to 1: the same volume as the match. */
  setVolume(volume: number): void {
    this.volume = volume;
    if (this.master && this.context) this.master.gain.setTargetAtTime(volume, this.context.currentTime, 0.03);
  }

  /** In the menu and the lobby the music plays; in a match it fades away, and it goes on from where it was when it comes back. */
  setMusic(on: boolean): void {
    this.wanted = on;
    const { context, musicGain } = this;
    if (!context || !musicGain) return;
    const now = context.currentTime;
    const play = on && !this.hidden;
    musicGain.gain.cancelScheduledValues(now);
    musicGain.gain.setValueAtTime(musicGain.gain.value, now);
    musicGain.gain.linearRampToValueAtTime(play ? MUSIC_LEVEL : 0, now + (play ? FADE_IN : FADE_OUT));
    clearTimeout(this.stopTimer);
    const deck = this.decks[this.playing];
    if (!deck) return;
    // A player that plays on in silence still costs work, so it stops once it is quiet.
    if (play) void deck.audio.play().catch(() => undefined); // refused before the first click: the next one tries again
    else this.stopTimer = window.setTimeout(() => this.decks.forEach((d) => d.audio.pause()), FADE_OUT * 1000 + 100);
  }

  /** A tab nobody looks at is silent. */
  setHidden(hidden: boolean): void {
    if (hidden === this.hidden) return;
    this.hidden = hidden;
    if (!this.context) return;
    if (hidden) void this.context.suspend();
    else void this.context.resume();
    this.setMusic(this.wanted);
  }

  /** The click of a button. */
  tap(): void {
    this.clicks++;
    const { context, master, click } = this;
    if (!context || !master || !click) return;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = click.buffer;
    gain.gain.value = CLICK_LEVEL * click.gain;
    source.connect(gain).connect(master);
    source.onended = () => gain.disconnect();
    source.start(0, click.lead);
  }

  /** Shortly before the deck that plays runs out, the other one starts the music again and the two cross over. */
  private nearEnd(i: number, ended = false): void {
    const { context } = this;
    const from = this.decks[i];
    const to = this.decks[1 - i];
    if (!context || !to || i !== this.playing || this.crossing) return;
    const { currentTime, duration } = from.audio;
    if (!ended && !(Number.isFinite(duration) && currentTime >= duration - SEAM)) return;
    this.crossing = true;
    this.playing = 1 - i;
    const now = context.currentTime;
    to.audio.currentTime = 0;
    to.gain.gain.cancelScheduledValues(now);
    to.gain.gain.setValueAtTime(0, now);
    to.gain.gain.linearRampToValueAtTime(1, now + SEAM);
    from.gain.gain.cancelScheduledValues(now);
    from.gain.gain.setValueAtTime(from.gain.gain.value, now);
    from.gain.gain.linearRampToValueAtTime(0, now + SEAM);
    void to.audio.play().catch(() => undefined);
    window.setTimeout(() => {
      from.audio.pause();
      from.audio.currentTime = 0;
      this.crossing = false;
    }, SEAM * 1000 + 200);
  }
}

/** Two players of the music file, fed into the sound of the menu. The first is the one heard. */
function makeDecks(context: AudioContext, into: GainNode): Deck[] {
  const url = MENU_FILES[MUSIC];
  if (!url) return [];
  return [1, 0].map((level) => {
    const audio = new Audio(url);
    audio.preload = 'auto';
    const gain = context.createGain();
    gain.gain.value = level;
    context.createMediaElementSource(audio).connect(gain).connect(into);
    return { audio, gain };
  });
}

/** Where a sound really begins, and its loudest moment. */
function measure(buffer: AudioBuffer): { first: number; peak: number } {
  const data = buffer.getChannelData(0);
  let first = 0;
  while (first < data.length - 1 && Math.abs(data[first]) <= QUIET) first++;
  let peak = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    for (const v of buffer.getChannelData(c)) peak = Math.max(peak, Math.abs(v));
  }
  return { first, peak };
}
