import type { Cue, Hum } from './battleSounds';
import { RANGE, SOUNDS, SOUND_FILES, type Sound, type SoundId } from './sounds';

// Plays what battleSounds.ts asks for, through the Web Audio of the browser. Where a sound comes from is worked out
// here, once, when it starts: sounds are short, and nothing in the game is fast enough to outrun one.

/** Where the player hears from: their car, and the way the camera looks (radians). */
export interface Ear {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** Nearer than this, a sound is as loud as it gets. Further away it fades with the distance. */
const NEAR = 9;
/** A sound right beside the car comes from both sides. Only from this far is it fully left or right. */
const WIDE = 7;
/** The same sound again within this many seconds only adds noise: the louder of the two is kept. */
const CROWD = 0.03;
/** Seconds of a loop that are folded over its own start, so it has no seam. */
const SEAM = 0.09;
/** Quieter than this is silence: cut from both ends of a file. */
const QUIET = 0.004;
/** What every file is brought to: the loudest moment of a sound that is heard once, the average of one that goes on. */
const PEAK = 0.9;
const AVERAGE = 0.085;

/** What brings a file to the same level as every other. `average`: only for one that goes on. */
export function levelOf(peak: number, average?: number): number {
  if (average === undefined) return peak > 0.02 ? Math.min(4, PEAK / peak) : 1;
  return average > 0 ? Math.min(PEAK / peak, AVERAGE / average) : 1;
}

/** How loud something `distance` metres away is, from 0 to 1, and it is gone at `range`. */
export function loudness(distance: number, range: number): number {
  if (distance >= range) return 0;
  const fade = Math.min(1, (range - distance) / (0.25 * range));
  return Math.min(1, NEAR / Math.max(distance, 1e-3)) * fade;
}

/** Where between the left ear (-1) and the right ear (1) a place is heard. */
export function side(ear: Ear, x: number, z: number): number {
  const dx = x - ear.x;
  const dz = z - ear.z;
  const far = Math.hypot(dx, dz);
  if (far < 1e-6) return 0;
  // To the right of the way the camera looks.
  return ((dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / far) * Math.min(1, far / WIDE);
}

/** A file, ready to play. */
interface Clip {
  buffer: AudioBuffer;
  /** Seconds of silence at its start, which are skipped. */
  lead: number;
  /** What makes it as loud as every other file. */
  gain: number;
}

interface Running {
  source: AudioBufferSourceNode;
  gain: GainNode;
  pan: StereoPannerNode;
}

export class SoundPlayer {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly clips = new Map<string, Clip>();
  /** Which file of each sound is next. */
  private readonly turns = new Map<SoundId, number>();
  /** When each sound last started, and how loud. */
  private readonly last = new Map<SoundId, { time: number; gain: number }>();
  private readonly humming = new Map<string, Running>();
  private volume = 1;
  private paused = false;
  private dice = 12345;
  /** The files that could not be fetched or read. */
  readonly missing: string[] = [];
  /** What was asked for lately, oldest first: for checks, which cannot listen. */
  readonly heard: SoundId[] = [];

  /** How many files are ready to play. */
  get ready(): number {
    return this.clips.size;
  }

  /** How loud everything is, from 0 to 1. */
  get loudness(): number {
    return this.volume;
  }

  /** `off` until the player has clicked; then whether sound is running or stands still. */
  get state(): 'off' | AudioContextState {
    return this.context?.state ?? 'off';
  }

  /**
   * Fetch and unpack every file. Needs no click: nothing is played yet. A file that fails is left out and named in
   * `missing`; the game goes on without that sound.
   */
  async load(): Promise<void> {
    if (typeof OfflineAudioContext === 'undefined') return;
    const decoder = new OfflineAudioContext(1, 1, 44100);
    const loops = new Set<string>(Object.values<Sound>(SOUNDS).flatMap((s) => (s.loop ? s.files : [])));
    const wanted = new Set<string>(Object.values<Sound>(SOUNDS).flatMap((s) => s.files));
    await Promise.all([...wanted].map(async (name) => {
      try {
        const url = SOUND_FILES[name];
        if (!url) throw new Error('no such file in assets/audio/sfx');
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const buffer = await decoder.decodeAudioData(await response.arrayBuffer());
        this.clips.set(name, prepare(buffer, loops.has(name)));
      } catch (e) {
        this.missing.push(name);
        console.warn(`The sound "${name}" did not load, the game goes on without it: ${e instanceof Error ? e.message : e}`);
      }
    }));
  }

  /** Browsers only let a page make sound after the player has clicked or pressed something. Call this from there, as often as that happens. */
  unlock(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.context) {
      const context = (this.context = new AudioContext());
      const master = (this.master = context.createGain());
      // Ten cars firing at once must not come out as a crackle.
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.2;
      master.gain.value = this.volume;
      master.connect(limiter).connect(context.destination);
    }
    if (!this.paused) void this.context.resume();
  }

  /** From 0 (silent) to 1. */
  setVolume(volume: number): void {
    this.volume = volume;
    if (this.master && this.context) this.master.gain.setTargetAtTime(volume, this.context.currentTime, 0.03);
  }

  /** While the match stands still, so does every sound, and they go on from where they were. */
  setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    if (!this.context) return;
    if (paused) void this.context.suspend();
    else void this.context.resume();
  }

  /** Start these sounds now. */
  play(cues: Cue[], ear: Ear): void {
    for (const cue of cues) {
      this.heard.push(cue.sound);
      if (this.heard.length > 64) this.heard.shift();
      const sound: Sound = SOUNDS[cue.sound];
      const turn = this.turns.get(cue.sound) ?? 0;
      this.turns.set(cue.sound, turn + 1);
      const clip = this.clips.get(sound.files[turn % sound.files.length]);
      const { context, master } = this;
      if (!clip || !context || !master) continue;
      const far = Math.hypot(cue.x - ear.x, cue.y - ear.y, cue.z - ear.z);
      const gain = sound.volume * cue.volume * clip.gain * (cue.own ? 1 : loudness(far, sound.range ?? RANGE));
      if (gain < 0.004) continue;
      const before = this.last.get(cue.sound);
      if (before && context.currentTime - before.time < CROWD && before.gain >= gain) continue;
      this.last.set(cue.sound, { time: context.currentTime, gain });

      const source = context.createBufferSource();
      const level = context.createGain();
      const pan = context.createStereoPanner();
      source.buffer = clip.buffer;
      source.playbackRate.value = (sound.rate ?? 1) * cue.rate * (1 + (sound.jitter ?? 0) * (2 * this.random() - 1));
      level.gain.value = gain;
      pan.pan.value = cue.own ? 0 : side(ear, cue.x, cue.z);
      source.connect(level).connect(pan).connect(master);
      source.onended = () => pan.disconnect();
      const [from, to = Infinity] = sound.part ?? [clip.lead];
      source.start(0, from, Math.min(to - from, clip.buffer.duration));
    }
  }

  /** Keep exactly these going. What is not asked for any more fades out. */
  hum(hums: Hum[], ear: Ear): void {
    const { context, master } = this;
    if (!context || !master) return;
    const now = context.currentTime;
    const wanted = new Set<string>();
    for (const hum of hums) {
      const sound: Sound = SOUNDS[hum.sound];
      const clip = this.clips.get(sound.files[0]);
      if (!clip) continue;
      wanted.add(hum.key);
      let running = this.humming.get(hum.key);
      if (!running) {
        const source = context.createBufferSource();
        const gain = context.createGain();
        const pan = context.createStereoPanner();
        source.buffer = clip.buffer;
        source.loop = true;
        gain.gain.value = 0;
        source.connect(gain).connect(pan).connect(master);
        // Not all from the same spot of the loop, or five engines would sound like one loud one.
        source.start(0, this.random() * clip.buffer.duration);
        this.humming.set(hum.key, (running = { source, gain, pan }));
      }
      const far = Math.hypot(hum.x - ear.x, hum.y - ear.y, hum.z - ear.z);
      const level = sound.volume * hum.volume * clip.gain * (hum.own ? 1 : loudness(far, sound.range ?? RANGE));
      running.gain.gain.setTargetAtTime(level, now, 0.06);
      running.source.playbackRate.setTargetAtTime((sound.rate ?? 1) * hum.rate, now, 0.08);
      running.pan.pan.setTargetAtTime(hum.own ? 0 : side(ear, hum.x, hum.z), now, 0.06);
    }
    for (const [key, { source, gain, pan }] of this.humming) {
      if (wanted.has(key)) continue;
      this.humming.delete(key);
      gain.gain.setTargetAtTime(0, now, 0.05);
      source.stop(now + 0.4);
      source.onended = () => pan.disconnect();
    }
  }

  /** For show only: the simulation has its own random numbers. */
  private random(): number {
    this.dice = (Math.imul(this.dice, 1664525) + 1013904223) | 0;
    return (this.dice >>> 0) / 2 ** 32;
  }
}

/** Find where a file really begins and how loud it is. A loop also loses its silent ends and gets its end folded over its start. */
function prepare(buffer: AudioBuffer, loop: boolean): Clip {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
  const loud = (i: number) => channels.some((data) => Math.abs(data[i]) > QUIET);
  let first = 0;
  let last = buffer.length - 1;
  while (first < last && !loud(first)) first++;
  while (last > first && !loud(last)) last--;
  let peak = 0;
  let squares = 0;
  for (const data of channels) {
    for (let i = first; i <= last; i++) {
      peak = Math.max(peak, Math.abs(data[i]));
      squares += data[i] ** 2;
    }
  }
  if (!loop) return { buffer, lead: first / buffer.sampleRate, gain: levelOf(peak) };
  const gain = levelOf(peak, Math.sqrt(squares / (channels.length * (last - first + 1))));

  const seam = Math.min(Math.floor(SEAM * buffer.sampleRate), Math.floor((last - first + 1) / 4));
  const length = last - first + 1 - seam;
  const folded = new AudioBuffer({ length, sampleRate: buffer.sampleRate, numberOfChannels: buffer.numberOfChannels });
  channels.forEach((data, c) => {
    const to = folded.getChannelData(c);
    for (let i = 0; i < length; i++) to[i] = data[first + i];
    // The last bit of the file fades out over the first bit fading in: where the loop jumps back, both sides hold the same sound.
    for (let i = 0; i < seam; i++) {
      const t = i / seam;
      to[i] = data[first + i] * Math.sin((t * Math.PI) / 2) + data[first + length + i] * Math.cos((t * Math.PI) / 2);
    }
  });
  return { buffer: folded, lead: 0, gain };
}
