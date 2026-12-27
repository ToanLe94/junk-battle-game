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
  sprint: `<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="7" d="M17 9l13 15-13 15M32 9l12 15-12 15"/>
    <path stroke-width="4.500" d="M4 15h7M3 24h13M4 33h7"/></g>`,
  hurl: `<path fill="currentColor" d="M27 2c1 9 13 13 13 26a16 16 0 0 1-32 1c0-8 5-11 7-18 4 3 5 6 5 10 5-5 8-11 7-19z"/>
    <path fill="var(--tile, #fff)" d="M25 23c1 5 6 7 6 13a7.500 7.500 0 0 1-15 0c0-4 3-6 4-9 2 1 2 3 2 5 2-2 3-5 3-9z"/>`,
};
/** Pictures a skill can ask for by name (`icon` in data/skills.json), where the one of its template would say too little. */
const OWN_ICONS: Record<string, string> = {
  // What the guns of Bồn Cầu fire
  poo: `<g fill="currentColor"><path d="M17.500 15.500c4-2 5.500-6.500 8.500-13 1.500 5 5.500 7.500 4.500 13z"/>
    <ellipse cx="24" cy="17.500" rx="9.500" ry="5.200"/><ellipse cx="24" cy="26.500" rx="14" ry="6.300"/><ellipse cx="24" cy="37" rx="19.500" ry="8"/></g>
    <g fill="none" stroke="var(--tile, #fff)" stroke-width="2.200" stroke-linecap="round">
    <path d="M17 22c4.500 2 9.500 2 14 0"/><path d="M12 31.500c7 3 17 3 24 0"/><path d="M19.500 41c3 2.500 6 2.500 9 0"/></g>
    <g fill="var(--tile, #fff)"><circle cx="17.500" cy="36.500" r="2.600"/><circle cx="30.500" cy="36.500" r="2.600"/></g>`,
  // Six shots that spread
  fan: `<g fill="currentColor"><circle cx="8" cy="24" r="5"/><circle cx="23" cy="15.500" r="5.600"/><circle cx="23" cy="32.500" r="5.600"/>
    <circle cx="39.500" cy="7.500" r="6.200"/><circle cx="39.500" cy="24" r="6.200"/><circle cx="39.500" cy="40.500" r="6.200"/></g>`,
};

/** The picture of a skill: its own if it has one, or that of its template. */
export const skillIcon = (skill: Skill): string => OWN_ICONS[skill.icon ?? ''] ?? SKILL_ICONS[skill.template];

/** One for each place in KINDS: what the item turns the skill into. */
export const ITEM_ICONS = [SKILL_ICONS.hurl, SKILL_ICONS.mine, SKILL_ICONS.ward, SKILL_ICONS.sprint, OWN_ICONS.fan];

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
