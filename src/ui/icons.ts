import type { SlotName } from '../game/tuning';
import { ICONS } from './skillIcons';

export { ICONS };

/** An SVG element from its markup. `box` is the width and height of its own units. */
export function svg(box: string, body: string, className = ''): SVGSVGElement {
  const holder = document.createElement('div');
  holder.innerHTML = `<svg viewBox="${box}" class="${className}" aria-hidden="true">${body}</svg>`;
  return holder.firstElementChild as SVGSVGElement;
}

/** Drawn once, and once more turned around the middle by each of these. */
const around = (part: string, ...degrees: number[]): string => part + degrees.map((d) => `<g transform="rotate(${d} 24 24)">${part}</g>`).join('');

/**
 * Pictures of what falls from the sky. They have three tones where there is room for them: the colour around them, half of it, and `--lit`
 * for what shines. Without `--lit` that is the same colour, and `--tile` is what is cut out.
 */
/** For one skill, in the order of KINDS after the flame: a bear trap, a shield, arrows, rockets. */
const BOOST_ICONS = [
  `<path fill="currentColor" opacity=".55" d="M6 25l2-12 5.5 7.5L17 7l5 11 2-15 2 15 5-11 3.5 13.5L40 13l2 12c-4-4.5-10-6-18-6S10 20.5 6 25z"/>
    <ellipse fill="var(--tile)" cx="24" cy="28" rx="18" ry="8"/><ellipse fill="var(--lit, currentColor)" cx="24" cy="27" rx="7" ry="3"/>
    <path fill="currentColor" d="M3 27c0 11 9 18 21 18s21-7 21-18l-4 7-2.5-6-4.5 9-3-6.5-4 8-3-7.5-3 7.5-4-8-3 6.5-4.5-9L7 34z"/>
    <path fill="none" stroke="var(--tile)" stroke-width="2" stroke-linecap="round" d="M10 39.5c8 3.5 20 3.5 28 0"/>`,
  `<path fill="currentColor" d="M24 1.5L43 8v13.5C43 34 35 42 24 47 13 42 5 34 5 21.5V8z"/>
    <path fill="var(--tile)" d="M24 5.8l15 5.1v10.6c0 10-6 16.5-15 21-9-4.5-15-11-15-21V10.9z"/>
    <path fill="var(--lit, currentColor)" d="M24 9v29.5c-7.5-4-12-9.5-12-17V13z"/><path fill="currentColor" opacity=".7" d="M24 9l12 4v8.5c0 7.5-4.5 13-12 17z"/>`,
  `<path fill="var(--lit, currentColor)" d="M23 5h10l14 19-14 19H23l13-19z"/><path fill="currentColor" d="M12 10h9l10 14-10 14h-9l9.5-14z"/>
    <path fill="currentColor" opacity=".6" d="M0 24l17-3.5v7zM5 13.5l8-1 2.5 4zM5 34.5l8 1 2.5-4z"/>`,
  [[31, 15, 1.02], [15.5, 14, 0.68], [35.5, 33.5, 0.68]].map(([x, y, size]) => `<g transform="translate(${x} ${y}) rotate(45) scale(${size})">
    <path fill="currentColor" d="M0-16c4 3.5 5.8 7 5.8 11.5V-2H-5.8v-2.5C-5.8-9-4-12.5 0-16z"/><path fill="var(--lit, currentColor)" d="M-5.8.5H5.8V9H-5.8z"/>
    <path fill="currentColor" opacity=".55" d="M-5 11.5H5L2.5 20 0 31l-2.5-11z"/></g>`).join(''),
];

/** The traps from the sky, in the order of HAZARDS: a bomb with a clock in it, gum, a rope, a padlock on chains. */
const HAZARD_ICONS = [
  `<circle fill="currentColor" cx="22" cy="29" r="16"/><circle fill="var(--tile)" cx="22" cy="29" r="11.5"/>
    <path fill="none" stroke="var(--lit, currentColor)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" d="M22 21v8.5h6"/>
    <path fill="currentColor" d="M27.5 9l8.5 5-3.5 6-8.5-5z"/><path fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" d="M32.5 11c1-3.5 3-5 6-5"/>
    <path fill="var(--lit, currentColor)" d="M41.5 0l1.1 3.6 3.7-1.1-2 3.3 3 2.2-3.7.6.2 3.8-2.3-2.6-3.2 2.6.6-3.8L35.5 8l3-2.2-2-3.3 3.7 1.1z"/>
    <path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" opacity=".55" d="M3 20.5c-2 5.5-2 11.5 0 17M41 20.5c2 5.5 2 11.5 0 17"/>`,
  `<path fill="currentColor" d="M5.5 12.5c3 7 7.5 9 8 15.5C9 29.5 1.5 30 1.5 36.5c0 6 9 4 13.5 6.5 5 3 13 3.5 18 .5 4.5-2.5 13.5-.5 13.5-7 0-6-7.5-7-12-8.5.5-6.5 6-9.5 8.5-15.5l-7-2.5c-1.5 6-6.5 10-12 10s-10-4-11.5-10z"/>
    <circle fill="currentColor" cx="9" cy="9" r="6.5"/><circle fill="currentColor" cx="39.5" cy="9" r="6.5"/><circle fill="currentColor" opacity=".6" cx="24" cy="9.5" r="3.2"/>
    <circle fill="currentColor" opacity=".6" cx="4.5" cy="24" r="2.4"/><circle fill="currentColor" opacity=".6" cx="44" cy="23" r="2"/>
    <g fill="none" stroke="var(--lit, var(--tile))" stroke-width="2.6" stroke-linecap="round"><path d="M6.5 8.5c.3-1.5 1.2-2.3 2.5-2.5M37 8.5c.3-1.5 1.2-2.3 2.5-2.5M10 36.5c4-1.5 7-2.5 9.5-6"/></g>`,
  `<path fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" d="M5 14C12 2 22 13 31 7c9-5 15 5 9 11-7 7-22 2-31 9-8 6-4 16 5 15 9 0 11-9 20-9 5 0 7 3 9 6"/>
    <path fill="none" stroke="var(--tile)" stroke-width="7.4" stroke-dasharray="1.8 9.4" d="M5 14C12 2 22 13 31 7c9-5 15 5 9 11-7 7-22 2-31 9-8 6-4 16 5 15 9 0 11-9 20-9 5 0 7 3 9 6"/>
    <path fill="var(--lit, currentColor)" stroke="var(--tile)" stroke-width="2" stroke-linejoin="round" d="M18.5 15.5l10.5-1.5 2 11-10.5 2z"/><path fill="none" stroke="var(--tile)" stroke-width="2" d="M22.5 15.5l2 10.5"/>`,
  `<g opacity=".75">${around('<g fill="none" stroke="currentColor" stroke-width="3.2"><ellipse cx="5.5" cy="5.5" rx="5.2" ry="3.2" transform="rotate(45 5.5 5.5)"/><ellipse cx="12.5" cy="12.5" rx="5.2" ry="3.2" transform="rotate(45 12.5 12.5)"/></g>', 90, 180, 270)}</g>
    <g stroke="var(--tile)" stroke-width="3" paint-order="stroke"><rect fill="currentColor" x="11" y="21" width="26" height="21" rx="3.5"/></g>
    <path fill="none" stroke="var(--tile)" stroke-width="9" d="M16.5 21v-5.5a7.5 7.5 0 0 1 15 0V21"/>
    <path fill="none" stroke="var(--lit, currentColor)" stroke-width="4.6" d="M16.5 22.5v-7a7.5 7.5 0 0 1 15 0v7"/>
    <circle fill="var(--tile)" cx="24" cy="29" r="3.6"/><path fill="var(--tile)" d="M22.3 30h3.4l1.5 8h-6.4z"/>`,
];

/** The items that are not for one skill, in the order of POWERS: a clock that starts again and again, lightning that strikes, a wheel under lock. */
const POWER_ICONS = [
  `${around('<path fill="none" stroke="currentColor" stroke-width="4.6" stroke-linecap="round" d="M4.5 25A19.5 19.5 0 0 1 37 9.5"/><path fill="currentColor" d="M44.5 1.5V17H29z"/>', 180)}
    <circle fill="currentColor" opacity=".25" cx="24" cy="24" r="12"/>
    <path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M24 13v1.5M24 33.5V35M13 24h1.5M33.5 24H35"/>
    <path fill="none" stroke="var(--lit, currentColor)" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" d="M24 16.5V24l5.5 4"/>`,
  `<ellipse fill="none" stroke="currentColor" stroke-width="2.8" cx="24" cy="39" rx="17" ry="6"/>
    <path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M2 39h8M38 39h8M24 43v4"/>
    <path fill="currentColor" opacity=".7" d="M4 12l10 7-3.5 1.5L17 30 5.5 22.5l4-2zM44 12l-10 7 3.5 1.5L31 30l11.5-7.5-4-2z"/>
    <path fill="var(--lit, currentColor)" stroke="var(--tile)" stroke-width="2.2" stroke-linejoin="round" d="M22 0L13 23h8l-3.5 18L35 17h-8.5L33 0z"/>`,
  `<circle fill="none" stroke="currentColor" stroke-width="7.5" cx="21" cy="21" r="17"/><circle fill="none" stroke="var(--tile)" stroke-width="3" stroke-dasharray="1.8 6.21" cx="21" cy="21" r="20.4"/>
    <circle fill="currentColor" opacity=".55" cx="21" cy="21" r="11"/><path stroke="var(--tile)" stroke-width="2.4" d="M21 21V10M21 21l10.5-3.400M21 21l6.5 8.900M21 21l-6.5 8.900M21 21l-10.5-3.400"/>
    <circle fill="currentColor" cx="21" cy="21" r="4.2"/>
    <g transform="translate(-1.5 -1)"><path fill="none" stroke="var(--tile)" stroke-width="10" d="M28 32v-5.5a7 7 0 0 1 14 0V32"/><rect fill="var(--tile)" x="20" y="27" width="30" height="24" rx="5"/>
    <path fill="none" stroke="var(--lit, currentColor)" stroke-width="4.4" d="M28 32v-5.5a7 7 0 0 1 14 0V32"/><rect fill="var(--lit, currentColor)" x="22.5" y="30" width="25" height="17.5" rx="3"/>
    <circle fill="var(--tile)" cx="35" cy="36.5" r="2.8"/><path fill="var(--tile)" d="M33.7 37h2.6l1.2 6.5h-5z"/></g>`,
];

/** What a car keeps, in the order of GEAR: health, armour, the five weapons, a battery, a heart with a halo and two arrows. Last comes what a beacon calls down. */
const GEAR_ICONS = [
  `<path fill="currentColor" d="M16 3h16v4.5h-4V7h-8v4h-4z"/><rect fill="currentColor" x="2" y="10" width="44" height="34" rx="5"/>
    <path fill="var(--lit, var(--tile))" stroke="var(--tile)" stroke-width="2" d="M19 15h10v7h7v10h-7v7H19v-7h-7V22h7z"/>`,
  `<path fill="currentColor" d="M6 5l12 2 6-5 6 5 12-2v20c0 10-8 17-18 22C14 42 6 35 6 25z"/><path fill="none" stroke="var(--tile)" stroke-width="6" d="M5 31L40 8"/>
    <path fill="none" stroke="var(--lit, currentColor)" stroke-width="3" stroke-dasharray="5 3" d="M7 30L40 8"/>
    ${[[13, 13], [35, 21], [16, 33], [29, 37]].map(([x, y]) => `<circle fill="var(--tile)" cx="${x}" cy="${y}" r="2.8"/>`).join('')}`,
  ICONS.gas, ICONS.disc, ICONS.laser, ICONS.torch, ICONS.beacon,
  `<path fill="currentColor" d="M18 0h12v5h6a4 4 0 0 1 4 4v35a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4h6z"/><path fill="var(--tile)" d="M12 21h24v23H12z" opacity=".55"/>
    <path fill="var(--lit, var(--tile))" stroke="var(--tile)" stroke-width="2" stroke-linejoin="round" d="M27 9L14 29h8l-3 14 15-20h-9z"/>`,
  `<ellipse fill="none" stroke="var(--lit, currentColor)" stroke-width="3.4" cx="24" cy="6" rx="12" ry="4"/>
    <path fill="currentColor" d="M24 47C9 37 3 30 3 22.5 3 16 8 12 13.5 12c4.5 0 8 2.5 10.5 6 2.5-3.5 6-6 10.5-6C40 12 45 16 45 22.5 45 30 39 37 24 47z"/>
    <path fill="none" stroke="var(--tile)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" d="M9 27h8l3.5-6 5 12 3.5-6h10"/>`,
  `${around('<path fill="none" stroke="currentColor" stroke-width="7" d="M7 30A18 18 0 0 1 32 8"/><path fill="var(--lit, currentColor)" stroke="var(--tile)" stroke-width="1.5" d="M29-3l16 12-17 10z"/>', 180)}<circle fill="currentColor" cx="24" cy="24" r="5"/>`,
  `<path fill="currentColor" d="M14 20a13 13 0 1 1 0 18 13 13 0 0 1 0-18z"/><path fill="var(--tile)" d="M17 25h12v8H17z"/><path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" d="M33 15L45 3M25 11l5-8M38 23l8-5"/>`,
];

/** One for each place in KINDS: what the item turns the skill into. Then what falls from the sky as a trap, the items that are not for one skill, and what a car keeps. */
export const ITEM_ICONS = [ICONS.giant, ...BOOST_ICONS, ...HAZARD_ICONS, ...POWER_ICONS, ...GEAR_ICONS];

/** What stands in front of a heading, in lines of light. */
const EMBLEMS = {
  cube: `<path fill="currentColor" opacity=".3" d="M24 4l17 9.5L24 23 7 13.5z"/><path d="M24 4l17 9.5v21L24 44 7 34.5v-21zM7 13.5L24 23l17-9.5M24 23v21"/>
    <path opacity=".7" d="M13 24l5 2.8v6M35 24l-5 2.8v6"/>`,
  radar: `<path d="M41.5 17A19 19 0 1 0 43 24H24L38 11"/><path opacity=".75" d="M33 14.5a12.5 12.5 0 1 0 3.3 7"/><path d="M24 2v6M24 40v6M2 24h6"/><circle fill="currentColor" cx="24" cy="24" r="2.5"/>`,
  spikes: `<path fill="currentColor" fill-opacity=".3" d="M24 3l5 29H19zM11 15l4 17H7zM37 15l4 17h-8z"/><path d="M7 37h34l4 7H3z"/>`,
  keys: `<rect fill="currentColor" fill-opacity=".2" x="3" y="11" width="42" height="27" rx="4"/><path d="M11 19h1M20 19h1M28 19h1M37 19h1M11 25h1M20 25h1M28 25h1M37 25h1M15 32h18"/>`,
  gear: `<path fill="currentColor" fill-opacity=".2" d="M20.5 4h7l1.3 5.5 4 1.7 4.8-3 5 5-3 4.8 1.7 4L46.5 23v4l-5.2 1.5-1.7 4 3 4.8-5 5-4.8-3-4 1.7L27.5 46h-7l-1.3-5-4-1.7-4.8 3-5-5 3-4.8-1.7-4L1.5 27v-4l5.2-1 1.7-4-3-4.8 5-5 4.8 3 4-1.7z"/><circle cx="24" cy="25" r="7"/>`,
};

/** The heading of a page or a column: a plate with a picture in its bay. */
export function heading(emblem: keyof typeof EMBLEMS, text: string): HTMLElement {
  const title = document.createElement('h2');
  title.className = 'heading';
  title.append(svg('0 0 48 48', `<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${EMBLEMS[emblem]}</g>`), text);
  return title;
}

/** What to press for each skill. A button of the mouse is a picture: its name does not fit on a key. */
const SKILL_KEYS: Record<SlotName, { key: string } | { name: string; picture: string }> = {
  attack: { name: 'Chuột trái', picture: 'M11 3.4C7 4 4.2 7 4.2 11v3.5H11z' },
  trap: { name: 'Chuột phải', picture: 'M13 3.4c4 .6 6.800 3.600 6.800 7.600v3.500H13z' },
  defense: { key: 'E' },
  move: { key: 'Shift' },
};
const MOUSE = '<rect x="3" y="2" width="18" height="26" rx="9" fill="none" stroke="currentColor" stroke-width="2.4"/>';

export function keyCap(slot: SlotName): HTMLElement {
  const key = document.createElement('kbd');
  const button = SKILL_KEYS[slot];
  if ('key' in button) key.textContent = button.key;
  else {
    key.append(svg('0 0 24 30', `${MOUSE}<path fill="currentColor" d="${button.picture}"/>`));
    key.setAttribute('aria-label', button.name);
    key.className = 'mouse';
  }
  return key;
}
