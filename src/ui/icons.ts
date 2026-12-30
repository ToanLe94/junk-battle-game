import type { SlotName } from '../game/tuning';

/** An SVG element from its markup. `box` is the width and height of its own units. */
export function svg(box: string, body: string, className = ''): SVGSVGElement {
  const holder = document.createElement('div');
  holder.innerHTML = `<svg viewBox="${box}" class="${className}" aria-hidden="true">${body}</svg>`;
  return holder.firstElementChild as SVGSVGElement;
}

/** Pictures of skills, drawn in the colour of the text around them. A skill names its own (`icon` in data/skills.json). */
export const ICONS: Record<string, string> = {
  // For every car: what the items look like. And the skills of Bồn Cầu, which came first
  giant: `<path fill="currentColor" d="M27 2c1 9 13 13 13 26a16 16 0 0 1-32 1c0-8 5-11 7-18 4 3 5 6 5 10 5-5 8-11 7-19z"/>
    <path fill="var(--tile, #fff)" d="M25 23c1 5 6 7 6 13a7.500 7.500 0 0 1-15 0c0-4 3-6 4-9 2 1 2 3 2 5 2-2 3-5 3-9z"/>`,
  plunger: `<g fill="currentColor"><path d="M21.5 4h5v22h-5z"/><path d="M12 31c0-5 5-8 12-8s12 3 12 8l5 12H7z"/></g>`,
  ward: `<path fill="currentColor" d="M24 3l17 6v13c0 11-7 18-17 23C14 40 7 33 7 22V9z"/>
    <path fill="none" stroke="var(--tile)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M16 24l6 6 11-12"/>`,
  boost: `<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="7" d="M17 9l13 15-13 15M32 9l12 15-12 15"/>
    <path stroke-width="4.500" d="M4 15h7M3 24h13M4 33h7"/></g>`,
  fan: `<g fill="currentColor"><circle cx="8" cy="24" r="5"/><circle cx="23" cy="15.500" r="5.600"/><circle cx="23" cy="32.500" r="5.600"/>
    <circle cx="39.500" cy="7.500" r="6.200"/><circle cx="39.500" cy="24" r="6.200"/><circle cx="39.500" cy="40.500" r="6.200"/></g>`,
  poo: `<g fill="currentColor"><path d="M17.500 15.500c4-2 5.500-6.500 8.500-13 1.500 5 5.500 7.500 4.500 13z"/>
    <ellipse cx="24" cy="17.500" rx="9.500" ry="5.200"/><ellipse cx="24" cy="26.500" rx="14" ry="6.300"/><ellipse cx="24" cy="37" rx="19.500" ry="8"/>
    </g><g fill="none" stroke="var(--tile, #fff)" stroke-width="2.200" stroke-linecap="round"><path d="M17 22c4.500 2 9.500 2 14 0"/>
    <path d="M12 31.500c7 3 17 3 24 0"/><path d="M19.500 41c3 2.500 6 2.500 9 0"/></g><g fill="var(--tile, #fff)">
    <circle cx="17.500" cy="36.500" r="2.600"/><circle cx="30.500" cy="36.500" r="2.600"/></g>`,
  // Chảo
  egg: `<path fill="currentColor" d="M13 9c6-7 17-7 21-1 3 4 10 4 12 11 2 8-4 11-6 16-3 8-11 11-18 7-4-2-8 0-13-3C2 34 5 28 3 22 1 15 8 14 13 9z"/><circle fill="var(--tile)" cx="26" cy="22" r="10.500"/><circle fill="currentColor" cx="26" cy="22" r="7.200"/>
    <path fill="none" stroke="var(--tile)" stroke-width="2.600" stroke-linecap="round" d="M22.500 22a4 4 0 0 1 3-3.800"/>`,
  eggs: `<ellipse fill="currentColor" cx="9" cy="24" rx="8.5" ry="7.7"/><circle fill="var(--tile)" cx="9" cy="24" r="4.4"/>
    <circle fill="currentColor" cx="9" cy="24" r="2.5"/><ellipse fill="currentColor" cx="27" cy="12" rx="9.5" ry="8.6"/>
    <circle fill="var(--tile)" cx="27" cy="12" r="4.9"/><circle fill="currentColor" cx="27" cy="12" r="2.9"/>
    <ellipse fill="currentColor" cx="27" cy="36" rx="9.5" ry="8.6"/><circle fill="var(--tile)" cx="27" cy="36" r="4.9"/>
    <circle fill="currentColor" cx="27" cy="36" r="2.9"/><ellipse fill="currentColor" cx="41" cy="24" rx="7" ry="6.3"/>
    <circle fill="var(--tile)" cx="41" cy="24" r="3.6"/><circle fill="currentColor" cx="41" cy="24" r="2.1"/>
    <path fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" d="M4 9h8M2 39h9"/>`,
  oil: `<path fill="currentColor" d="M19 1h10v7c0 3 6 5 6 11v9a5 5 0 0 1-5 5H18a5 5 0 0 1-5-5v-9c0-6 6-8 6-11z"/>
    <path fill="var(--tile)" d="M24 14c3 4 5 6.500 5 9.500a5 5 0 0 1-10 0c0-3 2-5.500 5-9.500z"/>
    <ellipse fill="currentColor" cx="24" cy="41" rx="21.500" ry="5.500"/>
    <path fill="none" stroke="var(--tile)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M12 40.500c3-1.500 7-2 11-2"/>`,
  panShield: `<path fill="currentColor" d="M24 2l18 6v14c0 11.500-7 19-18 24C13 41 6 33.500 6 22V8z"/><circle fill="var(--tile)" cx="21" cy="18.500" r="9.500"/><path fill="none" stroke="var(--tile)" stroke-width="5" stroke-linecap="round" d="M28 25.500l6 6"/><circle fill="none" stroke="currentColor" stroke-width="2" cx="21" cy="18.500" r="6.200"/>`,
  spring: `<path fill="none" stroke="currentColor" stroke-width="4.200" stroke-linecap="round" stroke-linejoin="round" d="M13 45.500h22L13 39h22l-22-6.500h22"/>
    <path fill="currentColor" d="M24 1.500L38 16h-8.500v11h-11V16H10z"/>`,
  // Lavabo
  drop: `<path fill="currentColor" d="M24 1c10 13 17 19 17 29a17 17 0 0 1-34 0C7 20 14 14 24 1z"/>
    <path fill="none" stroke="var(--tile)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M14.500 31c.5 5 4 8 8.500 8.500"/>`,
  hose: `<path fill="currentColor" d="M1 17h9l5 3v8l-5 3H1z"/>
    <path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M20 21L43 6M21 24h25M20 27l23 15"/>
    <g fill="currentColor"><circle cx="33" cy="20" r="2.200"/><circle cx="40" cy="15" r="2.200"/><circle cx="33" cy="28.500" r="2.200"/>
    <circle cx="41" cy="32" r="2.200"/></g>`,
  dishes: `<path fill="currentColor" d="M4 13h32c0 8-4 13.500-10 15H14C8 26.500 4 21 4 13z"/><ellipse fill="currentColor" cx="20" cy="34" rx="18" ry="4.500"/>
    <ellipse fill="currentColor" cx="20" cy="42.500" rx="18" ry="4.500"/>
    <path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M42 44V21"/>
    <ellipse fill="currentColor" cx="42" cy="13.500" rx="5" ry="8"/><circle fill="currentColor" cx="13" cy="6" r="3.500"/>
    <circle fill="currentColor" cx="22" cy="4" r="2.500"/>`,
  waterShield: `<path fill="currentColor" d="M24 2l18 6v14c0 11.500-7 19-18 24C13 41 6 33.500 6 22V8z"/>
    <path fill="var(--tile)" d="M24 9c5.500 7 9 11 9 16.500a9 9 0 0 1-18 0C15 20 18.500 16 24 9z"/>`,
  jet: `<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="7"><path d="M5 15c6-4 10 4 16 0s8-2 10-1M5 33c6-4 10 4 16 0s8-2 10-1"/></g>
    <g fill="currentColor"><circle cx="40" cy="14" r="4"/><circle cx="45" cy="6.500" r="2.400"/><circle cx="45" cy="21" r="2.400"/>
    <circle cx="40" cy="32" r="4"/><circle cx="45" cy="25.500" r="2"/><circle cx="45" cy="40" r="2.400"/></g>`,
  // Tủ Lạnh
  fish: `<path fill="currentColor" d="M2 24c5-9 13-13 21-13 6 0 10 3 13 7l10-8c-2 5-3 9-3 14s1 9 3 14l-10-8c-3 4-7 7-13 7-8 0-16-4-21-13z"/>
    <circle fill="var(--tile)" cx="12.500" cy="21" r="2.800"/>
    <path fill="none" stroke="var(--tile)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M21 17c3 4 3 10 0 14M29 19c2 3 2 7 0 10"/>`,
  snow: `<path fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" d="M27 24L44.3 34.0M37.7 30.2L44.3 28.4M37.7 30.2L39.5 36.8M27 24L27.0 44.0M27.0 36.4L31.8 41.2M27.0 36.4L22.2 41.2M27 24L9.7 34.0M16.3 30.2L14.5 36.8M16.3 30.2L9.7 28.4M27 24L9.7 14.0M16.3 17.8L9.7 19.6M16.3 17.8L14.5 11.2M27 24L27.0 4.0M27.0 11.6L22.2 6.8M27.0 11.6L31.8 6.8M27 24L44.3 14.0M37.7 17.8L39.5 11.2M37.7 17.8L44.3 19.6"/><path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M1 12h6M1 24h5M1 36h6"/>`,
  ice: `<path fill="currentColor" d="M24 2l5 12-3 11h-4l-3-11zM11 9l6 7 3 10h-4L8 18zM37 9l-6 7-3 10h4l8-8z"/>
    <ellipse fill="currentColor" cx="24" cy="37" rx="22" ry="8.500"/>
    <path fill="none" stroke="var(--tile)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M12 38l8-2 5 3 9-3"/>`,
  iceShield: `<path fill="currentColor" d="M24 2l18 6v14c0 11.500-7 19-18 24C13 41 6 33.500 6 22V8z"/>
    <path fill="none" stroke="var(--tile)" stroke-width="3.2" stroke-linecap="round" d="M24 23.5L35.7 30.2M31.2 27.7L35.7 26.5M31.2 27.7L32.4 32.1M24 23.5L24.0 37.0M24.0 31.9L27.2 35.1M24.0 31.9L20.8 35.1M24 23.5L12.3 30.3M16.8 27.7L15.6 32.1M16.8 27.7L12.3 26.5M24 23.5L12.3 16.8M16.8 19.3L12.3 20.5M16.8 19.3L15.6 14.9M24 23.5L24.0 10.0M24.0 15.1L20.8 11.9M24.0 15.1L27.2 11.9M24 23.5L35.7 16.7M31.2 19.3L32.4 14.9M31.2 19.3L35.7 20.5"/>`,
  frost: `<path fill="none" stroke="currentColor" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round" d="M3 11l9 13-9 13"/>
    <path fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" d="M32 24L44.6 31.2M39.8 28.5L44.5 27.2M39.8 28.5L41.1 33.3M32 24L32.0 38.5M32.0 33.0L35.5 36.5M32.0 33.0L28.5 36.5M32 24L19.4 31.3M24.2 28.5L22.9 33.3M24.2 28.5L19.5 27.2M32 24L19.4 16.8M24.2 19.5L19.5 20.8M24.2 19.5L22.9 14.7M32 24L32.0 9.5M32.0 15.0L28.5 11.5M32.0 15.0L35.5 11.5M32 24L44.6 16.7M39.8 19.5L41.1 14.7M39.8 19.5L44.5 20.8"/>`,
  // Máy Giặt
  shirt: `<path fill="currentColor" d="M16 4L2 12l5 11 6-3v24h22V20l6 3 5-11-14-8c-2 5-14 5-16 0z"/>`,
  tornado: `<path fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" d="M4 6h40M10 15h30M14 24h20M19 33h15M21 42h6"/><g fill="currentColor"><circle cx="43" cy="29" r="3"/><circle cx="8" cy="29" r="3.500"/><circle cx="38" cy="39" r="2.500"/></g>`,
  bubbles: `<ellipse fill="currentColor" cx="24" cy="38" rx="21" ry="7.500"/><g fill="currentColor" stroke="var(--tile)" stroke-width="2">
    <circle cx="17" cy="24" r="11"/><circle cx="33.500" cy="27" r="8"/><circle cx="31" cy="10.500" r="6"/></g><g fill="var(--tile)">
    <circle cx="13.500" cy="20" r="2.800"/><circle cx="31" cy="24.500" r="2"/><circle cx="29.200" cy="8.800" r="1.600"/></g>`,
  whirlShield: `<path fill="currentColor" d="M24 2l18 6v14c0 11.500-7 19-18 24C13 41 6 33.500 6 22V8z"/>
    <path fill="none" stroke="var(--tile)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" d="M24.0 23.0L24.4 23.2L24.6 23.7L24.3 24.4L23.5 24.8L22.5 24.7L21.4 24.0L20.8 22.8L20.8 21.1L21.7 19.5L23.4 18.4L25.7 18.2L28.0 19.1L29.7 21.1L30.4 23.9L29.7 26.9L27.6 29.5L24.4 30.8L20.7 30.6L17.3 28.7L15.0 25.2L14.5 20.9L16.1 16.6L19.5 13.4L24.3 11.9L29.4 12.8L33.7 15.9"/>`,
  spin: `<path fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" d="M7.500 21A17 17 0 0 1 34 10.500M40.500 27A17 17 0 0 1 14 37.500"/>
    <g fill="currentColor"><path d="M43 3v15.500H27.500zM5 45V29.500h15.500z"/><circle cx="24" cy="24" r="5"/></g>`,
  // Lò Vi Sóng
  wave: `<path fill="none" stroke="currentColor" stroke-width="5.500" stroke-linecap="round" d="M7 18c4 3.500 4 8.500 0 12M17.500 11.500c8.500 7 8.500 18 0 25M29 5c13.500 11 13.500 27 0 38"/>`,
  beam: `<path fill="none" stroke="currentColor" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round" d="M3 25c3.500-15 8-15 11.500 0s8 15 11.500 0"/><path fill="currentColor" d="M37 10l2.800 8.200 7.700-3.700-3.700 7.700L48 24l-4.200 1.800 3.700 7.700-7.700-3.700L37 38l-2.800-8.200-7.700 3.700 3.700-7.700L26 24l4.200-1.800-3.700-7.700 7.700 3.700z"/>`,
  hot: `<ellipse fill="currentColor" cx="24" cy="39" rx="22" ry="7.500"/>
    <path fill="none" stroke="currentColor" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" d="M12 27c-4-6 4-9.500 0-16M24 27c-4-7.500 4-15 0-24M36 27c-4-6 4-9.500 0-16"/>`,
  door: `<path fill="currentColor" d="M7 5h34a4 4 0 0 1 4 4v30a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z"/>
    <rect fill="var(--tile)" x="8" y="11" width="24" height="26" rx="2"/>
    <path fill="none" stroke="var(--tile)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M38.500 13v22"/><g fill="currentColor">
    <circle cx="13" cy="17" r="1.900"/><circle cx="13" cy="24" r="1.900"/><circle cx="13" cy="31" r="1.900"/><circle cx="20" cy="17" r="1.900"/>
    <circle cx="20" cy="24" r="1.900"/><circle cx="20" cy="31" r="1.900"/><circle cx="27" cy="17" r="1.900"/><circle cx="27" cy="24" r="1.900"/>
    <circle cx="27" cy="31" r="1.900"/></g>`,
  heat: `<path fill="currentColor" d="M46.500 24L28 7v8.500C20 16.500 13 13.500 4 8c2.500 5.500 5.500 8.500 10.500 10.500C9 20.500 6 22 1.500 24 6 26 9 27.500 14.500 29.500 9.500 31.500 6.500 34.500 4 40c9-5.500 16-8.500 24-7.500V41z"/><path fill="var(--tile)" d="M36.500 24l-6-5.500v3c-5 0-9 .3-14 2.500 5 2.200 9 2.500 14 2.500v3z"/>`,
  // Lò Nướng Bánh
  toast: `<g transform="translate(-7 1) scale(1.3 1.42)">
    <path fill="currentColor" d="M12.500 13.500C7.500 10.500 8.500 1.500 16 1.500h16c7.500 0 8.500 9 3.500 12V28a2.500 2.500 0 0 1-2.500 2.500H15a2.500 2.500 0 0 1-2.500-2.500z"/><path fill="none" stroke="var(--tile)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M20 10v13M28 10v13"/></g>`,
  toasts: `<g transform="translate(-3 16) rotate(0 12 12) scale(.5)">
    <path fill="currentColor" d="M12.500 13.500C7.500 10.500 8.500 1.500 16 1.500h16c7.500 0 8.500 9 3.500 12V28a2.500 2.500 0 0 1-2.500 2.500H15a2.500 2.500 0 0 1-2.500-2.500z"/><path fill="none" stroke="var(--tile)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" d="M20 10v12M28 10v12"/></g><g transform="translate(12 2) rotate(-14 12 12) scale(.5)"><path fill="currentColor" d="M12.500 13.500C7.500 10.500 8.500 1.500 16 1.500h16c7.500 0 8.500 9 3.500 12V28a2.500 2.500 0 0 1-2.500 2.500H15a2.500 2.500 0 0 1-2.500-2.500z"/><path fill="none" stroke="var(--tile)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" d="M20 10v12M28 10v12"/></g><g transform="translate(12 29) rotate(14 12 12) scale(.5)"><path fill="currentColor" d="M12.500 13.500C7.500 10.500 8.500 1.500 16 1.500h16c7.500 0 8.500 9 3.500 12V28a2.500 2.500 0 0 1-2.500 2.500H15a2.500 2.500 0 0 1-2.500-2.500z"/><path fill="none" stroke="var(--tile)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" d="M20 10v12M28 10v12"/></g><g transform="translate(27 -3) rotate(-20 12 12) scale(.5)"><path fill="currentColor" d="M12.500 13.500C7.500 10.500 8.500 1.500 16 1.500h16c7.500 0 8.500 9 3.500 12V28a2.500 2.500 0 0 1-2.500 2.500H15a2.500 2.500 0 0 1-2.500-2.500z"/><path fill="none" stroke="var(--tile)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" d="M20 10v12M28 10v12"/></g><g transform="translate(28 15) rotate(0 12 12) scale(.5)"><path fill="currentColor" d="M12.500 13.500C7.500 10.500 8.500 1.500 16 1.500h16c7.500 0 8.500 9 3.500 12V28a2.500 2.500 0 0 1-2.500 2.500H15a2.500 2.500 0 0 1-2.500-2.500z"/><path fill="none" stroke="var(--tile)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" d="M20 10v12M28 10v12"/></g><g transform="translate(27 33) rotate(20 12 12) scale(.5)"><path fill="currentColor" d="M12.500 13.500C7.500 10.500 8.500 1.500 16 1.500h16c7.500 0 8.500 9 3.500 12V28a2.500 2.500 0 0 1-2.500 2.500H15a2.500 2.500 0 0 1-2.500-2.500z"/><path fill="none" stroke="var(--tile)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" d="M20 10v12M28 10v12"/></g>`,
  butter: `<path fill="currentColor" d="M10 17l9-9h22l-7 9zM36 19l7.500-9v12L36 29z"/><path fill="currentColor" d="M9 19h25v11H9z"/>
    <ellipse fill="currentColor" cx="24" cy="39" rx="22" ry="6.500"/>
    <path fill="none" stroke="var(--tile)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M17 19v7"/>
    <path fill="none" stroke="var(--tile)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M10 39c3-1.500 6-2 10-2"/>`,
  crust: `<path fill="currentColor" d="M24 2l18 6v14c0 11.500-7 19-18 24C13 41 6 33.500 6 22V8z"/><g transform="translate(10.500 10) scale(.56 .8)">
    <path fill="var(--tile)" d="M12.500 13.500C7.500 10.500 8.500 1.500 16 1.500h16c7.500 0 8.500 9 3.500 12V28a2.500 2.500 0 0 1-2.500 2.500H15a2.500 2.500 0 0 1-2.500-2.500z"/></g>`,
  eject: `<path fill="currentColor" d="M5 25h38v14a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><g transform="translate(5.500 -2) scale(.44 .68)">
    <path fill="currentColor" d="M12.500 13.500C7.500 10.500 8.500 1.500 16 1.500h16c7.500 0 8.500 9 3.500 12V28a2.500 2.500 0 0 1-2.500 2.500H15a2.500 2.500 0 0 1-2.500-2.500z"/></g><g transform="translate(21.500 -2) scale(.44 .68)"><path fill="currentColor" d="M12.500 13.500C7.500 10.500 8.500 1.500 16 1.500h16c7.500 0 8.500 9 3.500 12V28a2.500 2.500 0 0 1-2.500 2.500H15a2.500 2.500 0 0 1-2.500-2.500z"/></g><path fill="none" stroke="var(--tile)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" d="M12 34h16"/><circle fill="var(--tile)" cx="36" cy="34" r="2.600"/>`,
  // Máy Xay
  fruit: `<path fill="currentColor" d="M23.500 14c-3-3-13-3-14.500 8-1.300 10 5 20 10.500 20 2 0 2.500-1 4-1s2 1 4 1c5.500 0 12-10 10.500-20-1.500-11-11.500-11-14.500-8z"/><path fill="currentColor" d="M25 11c0-6 4-10 11-10 0 6-4 10-11 10z"/><path fill="none" stroke="var(--tile)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M14.500 22c.5-3 2-4.500 4-5"/>`,
  fruits: `<path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M4 6h26M10 15h16M12 24h12M17 33h9M19 42h4"/><g transform="translate(24 11) scale(.52)"><path fill="currentColor" d="M23.500 14c-3-3-13-3-14.500 8-1.300 10 5 20 10.500 20 2 0 2.500-1 4-1s2 1 4 1c5.500 0 12-10 10.500-20-1.500-11-11.500-11-14.500-8z"/><path fill="currentColor" d="M25 11c0-6 4-10 11-10 0 6-4 10-11 10z"/></g><circle fill="currentColor" cx="39" cy="7" r="4"/><circle fill="currentColor" cx="37" cy="40" r="4.500"/>`,
  vortex: `<path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M24.0 30.0L24.5 30.1L24.8 30.5L24.4 31.0L23.4 31.3L22.0 31.3L20.7 30.8L19.7 29.9L19.7 28.7L20.8 27.6L22.9 26.7L25.9 26.4L28.9 27.0L31.4 28.4L32.5 30.3L31.9 32.5L29.5 34.5L25.4 35.7L20.6 35.8L15.9 34.6L12.5 32.3L11.2 29.3L12.6 26.1L16.6 23.4L22.5 22.0L29.2 22.1L35.4 23.9L39.7 27.2L40.9 31.3L38.7 35.5L33.2 38.7L25.3 40.4L16.7 40.0L9.0 37.4L4.0 33.1L2.9 28.0L6.2 22.9"/><path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M24 14V3M19 8l5 6 5-6"/>`,
  blades: `<circle fill="none" stroke="currentColor" stroke-width="4" cx="24" cy="24" r="21"/>
    <path fill="currentColor" transform="rotate(0 24 24)" d="M24 24C20 17 22 9 32 7c1 7-1 13-8 17z"/>
    <path fill="currentColor" transform="rotate(90 24 24)" d="M24 24C20 17 22 9 32 7c1 7-1 13-8 17z"/>
    <path fill="currentColor" transform="rotate(180 24 24)" d="M24 24C20 17 22 9 32 7c1 7-1 13-8 17z"/>
    <path fill="currentColor" transform="rotate(270 24 24)" d="M24 24C20 17 22 9 32 7c1 7-1 13-8 17z"/><circle fill="var(--tile)" cx="24" cy="24" r="3"/>`,
  whirl: `<path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M3 7h25M8 16h18M10 25h14M14 34h9M16 42h4"/><path fill="none" stroke="currentColor" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" d="M31 13l13 11-13 11"/>`,
  // Nồi Cơm Điện
  rice: `<circle fill="currentColor" cx="24" cy="24" r="21"/><g fill="var(--tile)">
    <ellipse cx="16" cy="14" rx="3.600" ry="1.700" transform="rotate(-30 16 14)"/>
    <ellipse cx="28" cy="12" rx="3.600" ry="1.700" transform="rotate(25 28 12)"/>
    <ellipse cx="36" cy="21" rx="3.600" ry="1.700" transform="rotate(70 36 21)"/>
    <ellipse cx="23" cy="23" rx="3.600" ry="1.700" transform="rotate(-10 23 23)"/>
    <ellipse cx="12" cy="25" rx="3.600" ry="1.700" transform="rotate(60 12 25)"/>
    <ellipse cx="33" cy="32" rx="3.600" ry="1.700" transform="rotate(-40 33 32)"/>
    <ellipse cx="20" cy="34" rx="3.600" ry="1.700" transform="rotate(20 20 34)"/></g>`,
  steam: `<path fill="currentColor" d="M2 26h15v13a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z"/>
    <path fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" d="M3 20l13-7"/><g fill="currentColor">
    <circle cx="24" cy="22" r="5"/><circle cx="33" cy="15" r="6.500"/><circle cx="33" cy="29" r="6"/><circle cx="43" cy="8" r="5"/>
    <circle cx="43" cy="22" r="5.500"/><circle cx="43" cy="36" r="5"/></g>`,
  sticky: `<circle fill="none" stroke="currentColor" stroke-width="7.500" cx="24" cy="15" r="11"/><circle fill="currentColor" cx="24" cy="15" r="3.500"/>
    <path fill="currentColor" d="M10 19c3 9 1 14-6 19h40c-7-5-9-10-6-19l-5 7c0 4 0 7 2 10-4-1-6-3-7-8h-8c-1 5-3 7-7 8 2-3 2-6 2-10z"/><ellipse fill="currentColor" cx="24" cy="40.500" rx="22.500" ry="6"/>`,
  steamShield: `<path fill="currentColor" d="M24 2l18 6v14c0 11.500-7 19-18 24C13 41 6 33.500 6 22V8z"/>
    <path fill="none" stroke="var(--tile)" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" d="M16.500 33c-4-6 4-10 0-18M24 36c-4-7.500 4-14.500 0-24M31.500 33c-4-6 4-10 0-18"/>`,
  rocket: `<g transform="rotate(45 24 24)">
    <path fill="currentColor" d="M24-2c6.500 5 8.500 11.500 8.500 18.500V31h-17V16.500C15.500 9.500 17.500 3 24-2zM13.500 20v15L6 38.500V29zM34.500 20v15l7.500 3.500V29zM18.500 34h11L24 49z"/><circle fill="var(--tile)" cx="24" cy="15.500" r="4"/></g>`,
  // Thớt
  knife: `<g transform="rotate(-38 24 24)"><path fill="currentColor" d="M2 20h27v9H17C9 29 3 26 2 20zM31 19.500h13a4 4 0 0 1 0 8H31z"/>
    <circle fill="var(--tile)" cx="36" cy="23.500" r="1.700"/><circle fill="var(--tile)" cx="42" cy="23.500" r="1.700"/></g>`,
  knives: `<g transform="translate(2 14) rotate(-26) scale(-.86 .86) translate(-46 -24)"><path fill="currentColor" d="M2 20h27v9H17C9 29 3 26 2 20zM31 19.500h13a4 4 0 0 1 0 8H31z"/></g>
    <g transform="translate(7 24) rotate(0) scale(-.86 .86) translate(-46 -24)"><path fill="currentColor" d="M2 20h27v9H17C9 29 3 26 2 20zM31 19.500h13a4 4 0 0 1 0 8H31z"/></g>
    <g transform="translate(2 34) rotate(26) scale(-.86 .86) translate(-46 -24)"><path fill="currentColor" d="M2 20h27v9H17C9 29 3 26 2 20zM31 19.500h13a4 4 0 0 1 0 8H31z"/></g>`,
  board: `<ellipse fill="currentColor" cx="24" cy="38" rx="22" ry="8.500"/><g transform="translate(10 31) rotate(-14)">
    <path fill="currentColor" d="M-3.500 0V-19C-3.500-23 0-26 3.500-28V0z"/></g><g transform="translate(23 30) rotate(0)">
    <path fill="currentColor" d="M-3.500 0V-19C-3.500-23 0-26 3.500-28V0z"/></g><g transform="translate(36 31) rotate(14)">
    <path fill="currentColor" d="M-3.500 0V-19C-3.500-23 0-26 3.500-28V0z"/></g>
    <path fill="none" stroke="var(--tile)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M11 39h26"/>`,
  boardShield: `<path fill="currentColor" d="M24 2l18 6v14c0 11.500-7 19-18 24C13 41 6 33.500 6 22V8z"/>
    <path fill="none" stroke="var(--tile)" stroke-width="2.800" d="M17.500 3.500v38M30.500 3.500v38"/><g fill="var(--tile)">
    <circle cx="12" cy="13.500" r="1.900"/><circle cx="24" cy="10" r="1.900"/><circle cx="36" cy="13.500" r="1.900"/></g>`,
  blade: `<path fill="currentColor" d="M47 24L20 11v9H8v8h12v9z"/>
    <path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M2 13h11M2 35h11"/>
    <path fill="none" stroke="var(--tile)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M25 24h12"/>`,
};

/** The traps from the sky, in the order of HAZARDS. */
const HAZARD_ICONS = [
  `<circle fill="currentColor" cx="21" cy="29" r="17.500"/><path fill="currentColor" d="M25.500 8.500L36.500 15l-4 7-11-6.500z"/>
    <path fill="none" stroke="currentColor" stroke-width="3.400" stroke-linecap="round" d="M32 11c1.500-4 4-5.500 7-5"/>
    <path fill="currentColor" d="M42 0l1.200 3.600L47 2.500l-2 3.300 3 2.200-3.700.6.200 3.800-2.800-2.600-2.700 2.600.1-3.800L35.500 8l3-2.200-2-3.300 3.700 1.100z"/>
    <path fill="none" stroke="var(--tile)" stroke-width="4.200" stroke-linecap="round" stroke-linejoin="round" d="M21 18.500V30l7 4"/>`,
  `<circle fill="currentColor" cx="25" cy="17" r="15"/>
    <path fill="currentColor" d="M1.500 41c0-5 5.500-5 8.500-8.500 2.500-3 5-3 7 0 2.500 3.500 11.500 3.500 14 0 2-3 4.500-3 7 0 3 3.500 8.500 3.500 8.500 8.500 0 7-45 7-45 0z"/>
    <path fill="none" stroke="var(--tile)" stroke-width="3.600" stroke-linecap="round" d="M16 17.500a9.500 9.500 0 0 1 7.500-9"/>
    <path fill="none" stroke="var(--tile)" stroke-width="2.800" stroke-linecap="round" d="M11 41c4 1.500 8 2 13 2"/>`,
  `<g fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
    <path d="M24 20C15 4 3 7 4.500 16c1.200 8 11 9 19.500 4C33 4 45 7 43.500 16 42.300 24 32.500 25 24 20zM22 24L11 43M26 24l11 19"/></g>
    <circle fill="currentColor" stroke="var(--tile)" stroke-width="2.600" cx="24" cy="20.500" r="7"/>
    <path fill="none" stroke="var(--tile)" stroke-width="2.200" stroke-linecap="round" d="M7 11.500l5.500 1.500M9.500 22l3.500-4.500M41 11.500L35.500 13M38.500 22L35 17.500M13.500 32l5 3M34.500 32l-5 3"/>`,
  `<path fill="none" stroke="currentColor" stroke-width="6.500" d="M14.500 24v-8.500a9.500 9.500 0 0 1 19 0V24"/>
    <rect fill="currentColor" x="6" y="21" width="36" height="26" rx="6.500"/><circle fill="var(--tile)" cx="24" cy="31" r="4.400"/>
    <path fill="var(--tile)" d="M22 32h4l2 9h-8z"/>`,
];

/** The items that are not for one skill, in the order of POWERS: an alarm clock that starts again and again, a storm, a ball and chain. */
const POWER_ICONS = [
  `<path fill="currentColor" d="M3.500 17A10 10 0 0 1 19 5.500zM44.500 17A10 10 0 0 0 29 5.500z"/>
    <path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" d="M11 41l-3.500 4.500M37 41l3.500 4.500"/>
    <circle fill="currentColor" cx="24" cy="27" r="18"/>
    <path fill="none" stroke="var(--tile)" stroke-width="4.200" stroke-linecap="round" d="M32.500 30.100A9 9 0 1 1 29.300 19.700"/>
    <path fill="var(--tile)" d="M35.500 25L33.700 14.600l-8.200 9.400z"/>`,
  `<path fill="currentColor" d="M12 27A9.700 9.700 0 0 1 10.500 7.800 13.500 13.500 0 0 1 35 7.500 9.900 9.900 0 0 1 37 27z"/>
    <path fill="currentColor" stroke="var(--tile)" stroke-width="2.800" stroke-linejoin="round" d="M23 15L11.500 34h8.800L16 48.500 35.500 28h-9.300L32 15z"/>`,
  `<circle fill="currentColor" cx="16.500" cy="31.500" r="15.500"/>
    <path fill="none" stroke="var(--tile)" stroke-width="3.600" stroke-linecap="round" d="M7.500 31a9 9 0 0 1 7-8.500"/>
    <ellipse fill="none" stroke="currentColor" stroke-width="3.600" cx="29.500" cy="18.500" rx="5.400" ry="3.300" transform="rotate(-45 29.500 18.500)"/>
    <circle fill="none" stroke="currentColor" stroke-width="5.500" cx="38" cy="10" r="7"/>`,
];

/** One for each place in KINDS: what the item turns the skill into. Then what falls from the sky as a trap, and the items that are not for one skill. */
export const ITEM_ICONS = [ICONS.giant, ICONS.plunger, ICONS.ward, ICONS.boost, ICONS.fan, ...HAZARD_ICONS, ...POWER_ICONS];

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
