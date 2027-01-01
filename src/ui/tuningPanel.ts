import type { Knob } from '../game/tuning';
import { readStore, writeStore } from '../settings';
import { el, setText } from './dom';

// Sliders for every number in data/*.json. Changes are tried live and kept in this browser;
// "Chép" puts them on the clipboard so they can be written into the data files.

export interface KnobGroup {
  label: string;
  /** Where the group sits in data/, for example `handling.drift`. */
  path: string;
  knobs: Record<string, Knob>;
  /** It is open from the start. */
  open?: boolean;
}

const KEY = 'junk-battle.tuning';

/** Enough decimals for the step of a knob. */
const format = (k: Knob): string => k.value.toFixed(Math.max(0, Math.ceil(-Math.log10(k.step) - 1e-9)));

export class TuningPanel {
  readonly element: HTMLElement;
  private readonly rows: { path: string; knob: Knob; original: number; refresh(): void }[] = [];
  private readonly summary = el('p', { className: 'changed' });

  /** The knobs are changed in place; `changed` is called after every change. */
  constructor(groups: KnobGroup[], private readonly changed: () => void) {
    const saved = readStore<Record<string, number>>(KEY);
    const copy = el('button', { className: 'plain', onclick: () => void this.copy(copy) }, 'Chép các số đã đổi');
    this.element = el(
      'section', { className: 'frame tuning' },
      el('h2', {}, 'Bảng chỉnh số'),
      this.summary,
      el('div', { className: 'buttons' }, copy, el('button', { className: 'plain', onclick: () => this.reset() }, 'Về số gốc')),
      ...groups.map((g) => el('details', { open: !!g.open }, el('summary', {}, g.label), ...Object.entries(g.knobs).map(([name, knob]) => this.row(g.path, name, knob, saved)))),
    );
    this.refreshSummary();
  }

  private row(group: string, name: string, knob: Knob, saved: Partial<Record<string, number>>): HTMLElement {
    const path = `${group}.${name}`;
    const original = knob.value;
    const stored = saved[path];
    if (typeof stored === 'number' && stored >= knob.min && stored <= knob.max) knob.value = stored;

    const input = el('input', { type: 'range', min: String(knob.min), max: String(knob.max), step: String(knob.step) });
    const output = el('output', {});
    const label = el('label', { className: 'row', title: name }, el('span', {}, knob.label ?? name), input, output);
    const refresh = () => {
      input.value = String(knob.value);
      setText(output, format(knob));
      label.classList.toggle('edited', knob.value !== original);
    };
    input.oninput = () => {
      knob.value = input.valueAsNumber;
      refresh();
      this.apply();
    };
    refresh();
    this.rows.push({ path, knob, original, refresh });
    return label;
  }

  private edits(): Record<string, number> {
    return Object.fromEntries(this.rows.filter((r) => r.knob.value !== r.original).map((r) => [r.path, r.knob.value]));
  }

  private apply(): void {
    writeStore(KEY, this.edits());
    this.refreshSummary();
    this.changed();
  }

  private reset(): void {
    for (const r of this.rows) {
      r.knob.value = r.original;
      r.refresh();
    }
    this.apply();
  }

  private refreshSummary(): void {
    const n = Object.keys(this.edits()).length;
    setText(this.summary, n === 0 ? 'Đang dùng đúng số trong data/.' : `Đang dùng ${n} số khác với data/. Lưu trong trình duyệt này.`);
    this.summary.classList.toggle('edited', n > 0);
  }

  private async copy(button: HTMLButtonElement): Promise<void> {
    try {
      await navigator.clipboard.writeText(JSON.stringify(this.edits(), null, 2));
      setText(button, 'Đã chép');
    } catch {
      setText(button, 'Trình duyệt không cho chép');
    }
    setTimeout(() => setText(button, 'Chép các số đã đổi'), 1500);
  }
}
