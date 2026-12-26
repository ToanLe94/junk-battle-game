import type { Skill, SlotName } from '../game/tuning';

/** An SVG element from its markup. `box` is the width and height of its own units. */
export function svg(box: string, body: string, className = ''): SVGSVGElement {
  const holder = document.createElement('div');
  holder.innerHTML = `<svg viewBox="${box}" class="${className}" aria-hidden="true">${body}</svg>`;
  return holder.firstElementChild as SVGSVGElement;
}

/** One picture per skill template, drawn in the colour of the text around it. */
export const SKILL_ICONS: Record<Skill['template'], string> = {
  gun: `<g fill="currentColor"><path d="M5 12h25V6l13 9-13 9v-6H5z"/><path d="M5 30h25v-6l13 9-13 9v-6H5z" transform="translate(0 1)"/></g>`,
  mine: `<g fill="currentColor"><path d="M21.5 4h5v22h-5z"/><path d="M12 31c0-5 5-8 12-8s12 3 12 8l5 12H7z"/></g>`,
  ward: `<path fill="currentColor" d="M24 3l17 6v13c0 11-7 18-17 23C14 40 7 33 7 22V9z"/>
    <path fill="none" stroke="var(--tile)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M16 24l6 6 11-12"/>`,
  stealth: `<path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"
    d="M25 25a3 3 0 1 0-4-3 8 8 0 1 0 12-5 13 13 0 1 0 2 19M41 27a18 18 0 0 0-10-20"/>`,
};

/** What to press for each skill. The mouse is a picture: "Chuột trái" does not fit on a key. */
export const SKILL_KEYS: Record<SlotName, string> = { attack: '', trap: 'Q', defense: 'E', move: 'Shift' };

const LEFT_BUTTON = `<rect x="3" y="2" width="18" height="26" rx="9" fill="none" stroke="currentColor" stroke-width="2.4"/>
  <path fill="currentColor" d="M11 3.4C7 4 4.2 7 4.2 11v3.5H11z"/>`;

export function keyCap(slot: SlotName): HTMLElement {
  const key = document.createElement('kbd');
  if (SKILL_KEYS[slot]) key.textContent = SKILL_KEYS[slot];
  else {
    key.append(svg('0 0 24 30', LEFT_BUTTON));
    key.setAttribute('aria-label', 'Chuột trái');
    key.className = 'mouse';
  }
  return key;
}
