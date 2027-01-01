/**
 * Pictures of skills on a field of 48 by 48. A skill names its own (`icon` in data/skills.json).
 *
 * Three tones: the colour around them, half of it, and `--lit` for what shines. `--tile` is what is cut out. While a skill runs or an item
 * makes it stronger there is only one tone, so whatever shines needs a gap or a cut edge around it, or it is lost in what it lies on.
 */
const MAIN = 'fill="currentColor"';
const HALF = 'fill="currentColor" opacity=".5"';
const LIT = 'fill="var(--lit, currentColor)"';
const CUT = 'fill="var(--tile)"';
/** The cut edge around something that lies on something else. */
const EDGE = 'stroke="var(--tile)" stroke-width="2.4" stroke-linejoin="round"';
const TONES = { main: 'stroke="currentColor"', half: 'stroke="currentColor" opacity=".5"', lit: 'stroke="var(--lit, currentColor)"', cut: 'stroke="var(--tile)"' };

const line = (tone: keyof typeof TONES, width: number, d: string): string =>
  `<path fill="none" ${TONES[tone]} stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
const dots = (tone: string, ...all: [x: number, y: number, r: number][]): string => all.map(([x, y, r]) => `<circle ${tone} cx="${x}" cy="${y}" r="${r}"/>`).join('');
const at = (x: number, y: number, turn: number, size: number, part: string): string => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${part}</g>`;

/** Every shield but those that are a thing of their own: two edges, and what it is made of. */
const shield = (inside: string): string => `<path ${MAIN} d="M24 1.5L43 8v13.5C43 34 35 42 24 47 13 42 5 34 5 21.5V8z"/>
  <path ${CUT} d="M24 5.8l15 5.1v10.6c0 10-6 16.5-15 21-9-4.5-15-11-15-21V10.9z"/>
  <path fill="currentColor" opacity=".22" d="M24 5.8l15 5.1v10.6c0 10-6 16.5-15 21z"/>${inside}`;
/** Every trap that covers the ground lies in one of these. */
const PUDDLE = `<ellipse fill="currentColor" fill-opacity=".45" stroke="currentColor" stroke-width="2.6" cx="24" cy="38.5" rx="22" ry="7.8"/>`;
/** A flake of snow around 0, 0. */
const flake = (tone: 'main' | 'lit' | 'half', width: number): string =>
  [0, 60, 120, 180, 240, 300].map((turn) => `<g transform="rotate(${turn})">${line(tone, width, 'M0 0V-10M0-5.5l3.2-3M0-5.5l-3.2-3')}</g>`).join('');
/** A slice of toast around 0, 0, 30 wide and 29 high. */
const SLICE = 'M-11.5-2.5C-16.5-5.5-15.5-14.5-8-14.5H8c7.5 0 8.5 9 3.5 12V12a2.5 2.5 0 0 1-2.5 2.5H-9a2.5 2.5 0 0 1-2.5-2.5z';
const bread = `<path ${MAIN} d="${SLICE}"/><path ${LIT} ${EDGE} transform="translate(0 .3) scale(.76)" d="${SLICE}"/>`;
const GRILL = line('cut', 2.4, 'M-4-5.5V7M4-5.5V7');
/** A small heap, an egg and a bubble around 0, 0. */
const HEAP = 'M-6.5 4.5c0-2.5 1.5-3.7 3.2-4-.6-2.3.7-3.6 2-4.1C-2-6 .3-6.3.6-8.5c2.7 1.5 3.5 3.7 2.6 5.1 1.5.7 2 2.3 1.5 3.9 1.3.4 2 1.7 1.8 3.5C6.3 7-6.5 7-6.5 4.5z';
const egg = `<ellipse ${LIT} rx="9" ry="8"/><circle ${CUT} r="5"/><circle ${MAIN} r="3.2"/>`;
/** The white of a fried egg, on the whole field. */
const WHITE = 'M13 9c6-7 17-7 21-1 3 4 10 4 12 11 2 8-4 11-6 16-3 8-11 11-18 7-4-2-8 0-13-3C2 34 5 28 3 22 1 15 8 14 13 9z';
const bubble = (x: number, y: number, r: number): string => `<circle ${CUT} cx="${x}" cy="${y}" r="${r + 1.6}"/><circle fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="2.6" cx="${x}" cy="${y}" r="${r}"/>
  ${line('lit', 2.4, `M${x - r * 0.5} ${y}a${r * 0.55} ${r * 0.55} 0 0 1 ${r * 0.5}-${r * 0.5}`)}`;
/** A kitchen knife along x: its point at -22, the end of its handle at 24. */
const knife = `<path ${LIT} d="M-22-4H5v9H-7C-15 5-21 2-22-4z"/><path ${MAIN} d="M7.5-4.5H20a4 4 0 0 1 0 8.5H7.5z"/>${dots(CUT, [12.5, -0.3, 1.5], [18, -0.3, 1.5])}`;
/** The arrow of everything that makes a car faster. */
const AHEAD = `<path ${LIT} d="M26 6h9l12 18-12 18h-9l12-18z"/>`;
const APPLE = `<path ${MAIN} d="M23.5 14c-3-3-13-3-14.5 8-1.3 10 5 21 10.5 21 2 0 2.5-1 4-1s2 1 4 1c5.5 0 12-11 10.5-21-1.5-11-11.5-11-14.5-8z"/>
  <path ${LIT} d="M25 11c0-6 4-10 11.5-10 0 6-4 10-11.5 10z"/>${line('lit', 3, 'M14.5 24c.4-3.5 1.8-5.5 4.3-6')}`;

export const ICONS: Record<string, string> = {
  // The flame of Nộ Cấp 1 is for every car
  giant: `<path ${HALF} d="M8 20c-1 5-5 8-4 14 1 6 6 10 12 11-5-4-7-9-7-14 0-4 0-7-1-11zM40 20c1 5 5 8 4 14-1 6-6 10-12 11 5-4 7-9 7-14 0-4 0-7 1-11z"/>
    <path ${MAIN} d="M25.5 1c1 9 11.5 14.5 11.5 28 0 10-6 17-13 17S11 39 11 30c0-7 4.5-10 6.5-16 3 2 4 5 4 8.5 4-5 6-13 4-21.5z"/>
    <path ${CUT} d="M24 45.5c-5 0-8.5-4-8.5-9 0-4 2.5-6 3.5-9.5 2 1.5 3 3.5 3 6 2.5-2.5 3.5-6 3-10 4.5 3.5 7.5 8.5 7.5 13.5 0 5.5-3.5 9-8.5 9z"/>
    <path ${LIT} d="M24 45.5c-3 0-5-2-5-4.7 0-2.8 3-4 5-7.8 2 3.8 5 5 5 7.8 0 2.7-2 4.7-5 4.7z"/>${dots(LIT, [8, 12, 1.7], [39, 11, 2], [14, 5, 1.3])}`,

  // Bồn Cầu
  poo: `<path ${LIT} d="M17.5 14c4.5-2 5.5-6.5 8.5-12.5 1.5 5 6 7 4.5 12.5-3 2-10 2-13 0z"/>
    <path ${MAIN} d="M14 20.5c0-2.5 1.5-3.8 3.5-4.5 4 1.7 9.5 1.7 13 0 2.5.8 4 2.3 4 4.5 0 2-1.2 3.2-3 4-4.5 1.8-10 1.8-14.5 0-1.8-.8-3-2-3-4z"/>
    <path ${MAIN} d="M9 30c0-2.8 2.2-4.3 5-5 6 2.5 14 2.5 20 0 3 .7 5 2.3 5 5 0 1.5-.8 2.7-2 3.5-7.5 2.7-18.5 2.7-26 0-1.2-.8-2-2-2-3.5z"/>
    <path ${MAIN} d="M3 39.5c0-3 2.5-4.5 6-5 8.5 3 21.5 3 30 0 3.5.5 6 2 6 5 0 10-42 10-42 0z"/>
    ${dots(LIT, [17, 39.5, 3.2], [31, 39.5, 3.2])}${dots(CUT, [17.6, 40, 1.6], [30.4, 40, 1.6])}${line('cut', 2, 'M21.5 43c1.7 1 3.3 1 5 0')}`,
  plunger: `<path ${LIT} d="M21.5 1h5A1.5 1.5 0 0 1 28 2.5V20h-8V2.5A1.5 1.5 0 0 1 21.5 1z"/>
    <path ${MAIN} d="M10.5 35c0-8 4-13 13.5-13s13.5 5 13.5 13z"/>${line('cut', 2.8, 'M16 31.5c.5-3 2.3-4.8 5-5.3')}
    <path ${MAIN} d="M7 37.5h34l3.5 6A2 2 0 0 1 43 46.5H5a2 2 0 0 1-1.5-3z"/>${line('half', 3, 'M6 28.5l-3.5-4.5M42 28.5l3.5-4.5M8.5 20l-1.5-5M39.5 20l1.5-5')}`,
  ward: shield(line('lit', 5, 'M15.5 23l6 6.5L33 16.5')),
  boost: `${AHEAD}<path ${MAIN} d="M14 11h8.5l9 13-9 13H14l9-13z"/>${line('half', 4, 'M2 14c3-2.5 5 2 8.5 0M2 24c4-2.5 8 2 13 0M2 34c3-2.5 5 2 8.5 0')}`,
  fan: [[7.5, 24, 0.85, LIT], [22.5, 14.5, 1, MAIN], [22.5, 34, 1, MAIN], [39.5, 7.5, 1.05, MAIN], [39.5, 24.5, 1.05, MAIN], [39.5, 41, 1.05, MAIN]]
    .map(([x, y, size, tone]) => at(+x, +y, 0, +size, `<path ${tone} d="${HEAP}"/>`)).join(''),

  // Chảo
  egg: `<path ${LIT} d="${WHITE}"/>${dots(CUT, [25, 23, 11.2])}${dots(MAIN, [25, 23, 8.6])}
    ${line('lit', 2.6, 'M20.5 22.5c.2-2.3 1.5-3.7 3.7-4')}`,
  eggs: `${at(10, 24, 0, 0.9, egg)}${at(28, 11, -14, 1, egg)}${at(28, 37, 14, 1, egg)}${at(41, 24, 0, 0.75, egg)}${line('half', 3.6, 'M3 8h9M3 40h9')}`,
  oil: `${PUDDLE}<path ${MAIN} ${EDGE} d="M19.5 8.5h9V12c0 3 6.5 5 6.5 11v12a4 4 0 0 1-4 4H17a4 4 0 0 1-4-4V23c0-6 6.5-8 6.5-11z"/><rect ${LIT} x="18.5" y="1" width="11" height="5.5" rx="1.5"/>
    <path ${CUT} d="M24 15.5c4 5 6.5 8 6.5 11.7a6.5 6.5 0 0 1-13 0c0-3.7 2.5-6.7 6.5-11.7z"/><path ${LIT} d="M24 20.5c2.3 3 3.7 5 3.7 7a3.7 3.7 0 0 1-7.4 0c0-2 1.4-4 3.7-7z"/>`,
  panShield: shield(`${line('main', 5.6, 'M27 26l6.5 7')}${dots(CUT, [33, 32.5, 1.3])}${dots(MAIN, [21, 19.5, 10])}${dots(CUT, [21, 19.5, 8])}<path ${LIT} transform="translate(21 19.5) scale(.33) translate(-24.5 -23)" d="${WHITE}"/>${dots(MAIN, [21.4, 19.5, 2.8])}`),
  spring: `<path ${LIT} d="M24 1l14.5 15H30v10.5H18V16H9.5z"/>${line('main', 4.2, 'M13 45.5h22L13 39h22l-22-6.5h22')}${line('half', 3.2, 'M5 24v9M43 24v9')}`,

  // Lavabo
  drop: `<path ${MAIN} d="M24 1c10 13 17 19 17 29a17 17 0 0 1-34 0C7 20 14 14 24 1z"/>${line('lit', 4.4, 'M14 30.5c.5 5.5 4 9 9 9.5')}
    ${[7, 41].map((x) => at(x, 10, 0, 1, `<path ${HALF} d="M0-7.5C3-3.5 4.5-1.5 4.5 1a4.5 4.5 0 0 1-9 0C-4.5-1.5-3-3.5 0-7.5z"/>`)).join('')}`,
  hose: `<path ${LIT} d="M1 15.5h10l6 4.5v8l-6 4.5H1z"/>${line('main', 5, 'M22 20L43 6M23.5 24H46M22 28l21 14')}${dots(HALF, [34, 18.3, 2.3], [42, 15.5, 2.3], [34, 29.7, 2.3], [42, 32.5, 2.3])}`,
  dishes: `<path ${LIT} d="M4 12h30c0 8-4 13-9.5 14.5h-11C8 25 4 20 4 12z"/><path ${MAIN} d="M1 31h36c0 3-4 5.5-9 5.5H10c-5 0-9-2.5-9-5.5zM1 40h36c0 3-4 5.5-9 5.5H10C5 45.5 1 43 1 40z"/>
    ${line('main', 3, 'M38 5v8a4.2 4.2 0 0 0 8.4 0V5M42.2 5v40')}${dots(HALF, [11, 6, 3.5], [20.5, 4.5, 3], [28, 7.5, 2.2])}`,
  waterShield: shield(`<path ${LIT} d="M24 9.5c6 7.5 9.5 11.5 9.5 16.5a9.5 9.5 0 0 1-19 0c0-5 3.5-9 9.5-16.5z"/>${line('cut', 3, 'M19 26.5c.3 2.7 1.8 4.3 4.3 4.8')}`),
  jet: `<path ${LIT} d="M33 10h9a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4h-9l-5.5-6V16z"/>${line('main', 5.4, 'M23 16.5c-5-3.5-8 3-12.5 0s-6-1-8-.2M23 31.5c-5-3.5-8 3-12.5 0s-6-1-8-.2')}
    ${line('half', 4, 'M23 24c-5-3-8 2.5-12.5 0')}${dots(HALF, [4, 24, 2.4], [6, 7.5, 2.6], [6, 41, 2.6])}`,

  // Tủ Lạnh
  fish: `<path ${MAIN} d="M1 26c5-9 12-12 19-12 7 0 11 3.5 14 8.5v7C31 34.5 27 38 20 38 13 38 6 35 1 26z"/><path ${LIT} d="M36.5 23L47 14c-2 4.5-3 8-3 12s1 7.5 3 12l-10.5-9z"/>
    ${dots(CUT, [11, 23.5, 3.2])}${dots(LIT, [11, 23.5, 1.7])}${line('cut', 3, 'M20 19c3 4 3 10 0 14M27.5 21.5c2 3 2 6 0 9')}${at(35, 7, 0, 0.55, flake('half', 3.4))}${at(18, 6, 0, 0.42, flake('half', 3.6))}`,
  snow: `${at(29, 24, 0, 1.75, flake('lit', 2.1))}${line('main', 4.2, 'M1.5 9.5h9M1.5 24h7M1.5 38.5h9')}`,
  ice: `${PUDDLE}<path ${MAIN} ${EDGE} d="M10 10l8 9 3 16h-9L5 21zM38 10l-8 9-3 16h9l7-14z"/><path ${LIT} ${EDGE} d="M24 1l7.5 14L28 37h-8l-3.5-22z"/>${line('cut', 1.8, 'M24 8l-2 8 2 16')}`,
  iceShield: shield(at(24, 23.5, 0, 1.2, flake('lit', 2.7))),
  frost: `${AHEAD}${at(15, 24, 0, 1.25, flake('main', 2.7))}`,

  // Máy Giặt
  shirt: `<path ${MAIN} d="M16 3L2 11l5 11 6-3v5h22v-5l6 3 5-11-14-8c-2 5-14 5-16 0z"/><path ${LIT} d="M13 26.5h22v6H13z"/><path ${MAIN} d="M13 35h22v8H13z"/>${dots(HALF, [6, 31, 4], [42, 30, 3.5], [5.5, 42, 2.6], [43, 41, 4])}`,
  tornado: `${line('main', 5.4, 'M4 5.5h40M14 24h20M21 42.5h6')}${line('lit', 5.4, 'M10 14.8h30M18 33.3h16')}${dots(HALF, [43, 27, 3.2], [7, 27, 3.6], [39, 39, 2.6], [12, 38, 2.4])}`,
  bubbles: `${PUDDLE}${bubble(33.5, 27.5, 7.5)}${bubble(16, 23.5, 11)}${bubble(32, 9.5, 6)}`,
  whirlShield: shield(line('lit', 3.4, 'M24.0 23.0L24.4 23.2L24.6 23.7L24.3 24.4L23.5 24.8L22.5 24.7L21.4 24.0L20.8 22.8L20.8 21.1L21.7 19.5L23.4 18.4L25.7 18.2L28.0 19.1L29.7 21.1L30.4 23.9L29.7 26.9L27.6 29.5L24.4 30.8L20.7 30.6L17.3 28.7L15.0 25.2L14.5 20.9L16.1 16.6L19.5 13.4L24.3 11.9L29.4 12.8L33.7 15.9')),
  spin: `${line('main', 5.6, 'M6.5 21A18 18 0 0 1 34.5 9.5M41.5 27a18 18 0 0 1-28 11.5')}<path ${MAIN} d="M44 2v16H28zM4 46V30h16z"/>
    <circle ${HALF} cx="24" cy="24" r="10.5"/>${dots(CUT, [24, 18.6, 4], [29, 27, 4], [19, 27, 4])}${dots(LIT, [24, 18.6, 2.7], [29, 27, 2.7], [19, 27, 2.7])}`,

  // Lò Vi Sóng
  wave: `${dots(LIT, [6, 24, 4.5])}${line('lit', 5.2, 'M15.5 16.5c4.5 4.5 4.5 10.5 0 15')}${line('main', 5.2, 'M24.5 10c8.5 8 8.5 20 0 28')}${line('half', 5.2, 'M33.5 4c13 11.5 13 28.5 0 40')}`,
  beam: `${line('main', 5.4, 'M3 25c3-14 7.5-14 10.5 0s7.5 14 10.5 1')}<path ${LIT} d="M36 8l3 9.5 8.5-4-4 8.5L48 24l-4.5 2 4 8.5-8.5-4L36 40l-3-9.5-8.5 4 4-8.5L24 24l4.5-2-4-8.5 8.5 4z"/>${dots(CUT, [36, 24, 3])}`,
  hot: `${PUDDLE}${line('cut', 8, 'M12 30c-4-6 4-10 0-17M24 34c-4-8 4-16 0-28M36 30c-4-6 4-10 0-17')}${line('main', 4.4, 'M12 29c-4-6 4-10 0-17M36 29c-4-6 4-10 0-17')}${line('lit', 4.8, 'M24 32c-4-8.5 4-17 0-28')}`,
  door: `<path ${MAIN} d="M7 4h34a4 4 0 0 1 4 4v32a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z"/><rect ${CUT} x="7.5" y="9" width="24.5" height="30" rx="2.5"/>
    ${dots(LIT, ...[14, 20.7, 27.3, 34].flatMap((y) => [13, 19.7, 26.5].map((x): [number, number, number] => [x, y, 2])))}${line('cut', 6.5, 'M38.5 14v20')}${line('lit', 3, 'M38.5 14v20')}`,
  heat: `<path ${MAIN} d="M47 24L28.5 6v9.5C20 16.5 12 13.5 3 7c2.5 6 6 9.5 11 11.5C9 20.5 5.5 22 1 24c4.5 2 8 3.5 13 5.5C9 31.5 5.5 35 3 41c9-6.5 17-9.5 25.5-8.5V42z"/><path ${LIT} ${EDGE} d="M39.5 24l-9-8v4.5c-5 .2-9 1.2-13 3.5 4 2.3 8 3.3 13 3.5V32z"/>`,

  // Lò Nướng Bánh
  toast: `<g transform="translate(24 24) scale(1.35 1.42)">${bread}${GRILL}</g>`,
  toasts: [[9, 24, 0, LIT], [23.5, 11.5, -14, MAIN], [23.5, 36.5, 14, MAIN], [39, 7.5, -20, MAIN], [40, 24, 0, MAIN], [39, 40.5, 20, MAIN]]
    .map(([x, y, turn, tone]) => at(+x, +y, +turn, 0.5, `<path ${tone} d="${SLICE}"/>${line('cut', 3.4, 'M-4-6V7M4-6V7')}`)).join(''),
  butter: `${PUDDLE}<g ${EDGE}><path ${LIT} d="M8 16l10-10h24l-8 10z"/><path ${MAIN} d="M8 18.5h26V34H8z"/><path fill="currentColor" d="M36.5 17.5L44 8v14.5l-7.5 10z"/></g>${line('cut', 2.6, 'M16.5 19v7M25 19v7')}${line('lit', 2.8, 'M13 41c4 1.3 8 1.6 13 1.4')}`,
  crust: shield(`<g transform="translate(24 23.5) scale(.7 .76)">${bread}</g>`),
  eject: `${[15.5, 32.5].map((x) => `<g transform="translate(${x} 13.5) scale(.46 .82)"><path ${LIT} d="${SLICE}"/>${line('cut', 3.2, 'M-4-5V9M4-5V9')}</g>`).join('')}
    <path ${MAIN} d="M5 27h38v14a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/>${line('cut', 3.2, 'M11.5 36h14')}${dots(CUT, [35.5, 36, 3.2])}${line('half', 3.2, 'M3.5 12v9M44.5 12v9M24 3v7')}`,

  // Máy Xay
  fruit: APPLE,
  vortex: `${line('main', 4, 'M24.0 30.0L24.5 30.1L24.8 30.5L24.4 31.0L23.4 31.3L22.0 31.3L20.7 30.8L19.7 29.9L19.7 28.7L20.8 27.6L22.9 26.7L25.9 26.4L28.9 27.0L31.4 28.4L32.5 30.3L31.9 32.5L29.5 34.5L25.4 35.7L20.6 35.8L15.9 34.6L12.5 32.3L11.2 29.3L12.6 26.1L16.6 23.4L22.5 22.0L29.2 22.1L35.4 23.9L39.7 27.2L40.9 31.3L38.7 35.5L33.2 38.7L25.3 40.4L16.7 40.0L9.0 37.4L4.0 33.1L2.9 28.0L6.2 22.9')}
    <path ${LIT} d="M21 1h6v8h6.5L24 19 14.5 9H21z"/>${line('half', 3.4, 'M6 8l4 6M42 8l-4 6')}`,
  blades: `<circle fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="3.4" cx="24" cy="24" r="21.5"/>
    ${[0, 90, 180, 270].map((turn, i) => `<path ${i % 2 ? MAIN : LIT} transform="rotate(${turn} 24 24)" d="M23 21.5C19.5 16 22 8.5 32 6.5c1 7-1.5 12.5-7 15.5z"/>`).join('')}${dots(LIT, [24, 24, 2.6])}`,
  whirl: `${AHEAD}${line('main', 4.6, 'M3 7h18M6 15.5h19M9 24h19M12 32.5h13M14.5 41H21')}`,
  fruits: `${line('main', 4.6, 'M4 6h27M10 15h16M12 24h11M17 33h6M19 42h2.5')}${at(24, 13, 0, 0.56, APPLE)}${dots(LIT, [40, 7, 4.2])}${dots(HALF, [7, 33, 3.2], [9, 42, 2.4])}`,

  // Nồi Cơm Điện
  rice: `${dots(MAIN, [24, 24, 21.5])}${[[16, 13, -30], [29, 11.5, 25], [37, 21.5, 70], [23.5, 22.5, -10], [11, 25, 60], [33, 33, -40], [19.5, 35, 20]]
    .map(([x, y, turn]) => `<ellipse ${LIT} stroke="var(--tile)" stroke-width="1.8" rx="4.8" ry="2.9" transform="translate(${x} ${y}) rotate(${turn})"/>`).join('')}`,
  sticky: `${PUDDLE}<circle fill="none" stroke="currentColor" stroke-width="7" cx="24" cy="15" r="11"/>${dots(LIT, [24, 15, 3.6])}
    <path ${LIT} ${EDGE} d="M9 18c3 10 1 15-6 20.5 10 5 32 5 42 0C38 33 36 28 39 18l-5.5 8c0 4 0 6 1.5 9-4-1-6-3-7-7.5h-8c-1 4.5-3 6.5-7 7.5 1.5-3 1.5-5 1.5-9z"/>`,
  steamShield: shield(`${line('main', 3.8, 'M16.5 32c-4-6 4-10 0-17M31.5 32c-4-6 4-10 0-17')}${line('lit', 4.2, 'M24 35.5c-4-7.5 4-15 0-24')}`),
  rocket: `<g transform="rotate(45 24 24)"><path ${MAIN} d="M24-3c6.5 5 8.5 11.5 8.5 18.5V31h-17V15.5C15.5 8.5 17.5 2 24-3z"/><path ${HALF} d="M13 19.5v14L5 38.5V29zM35 19.5v14l8 5V29z"/>
    <path ${LIT} d="M18 34h12l-2.5 7L24 51l-3.5-10z"/>${dots(CUT, [24, 14.5, 5.2])}${dots(LIT, [24, 14.5, 3])}</g>`,
  steam: `<path ${MAIN} d="M1.5 27H17v12a4 4 0 0 1-4 4H5.5a4 4 0 0 1-4-4z"/>${line('lit', 4.6, 'M3 20.5L15.5 13')}${dots(LIT, [24, 23, 4.8], [32.5, 15.5, 5.8], [32.5, 30, 5.8])}${dots(MAIN, [43, 7.5, 4.8], [43.5, 22.5, 4.5], [43, 37.5, 4.8])}`,

  // The weapons from the sky
  gas: `<g transform="translate(24 24) rotate(45)"><path ${MAIN} d="M0-25c5.5 2.5 9 6.5 9 12V9a5 5 0 0 1-5 5h-8a5 5 0 0 1-5-5v-22c0-5.5 3.5-9.5 9-12z"/><path ${LIT} ${EDGE} d="M-9.5-7h19V1h-19z"/>
    <path ${HALF} d="M-11.5 2v11L-18 18V9zM11.5 2v11L18 18V9z"/><path ${LIT} d="M-5 17H5L2.5 21 0 29l-2.5-8z"/></g>${line('half', 3, 'M4 6l7 7M37 42l6 3')}`,
  disc: `<ellipse ${HALF} cx="14" cy="36" rx="13.5" ry="7.5"/><ellipse ${MAIN} ${EDGE} cx="28.5" cy="18.5" rx="18" ry="11.5" transform="rotate(-20 28.5 18.5)"/>
    <ellipse ${LIT} ${EDGE} cx="28.5" cy="18.5" rx="10.5" ry="6.200" transform="rotate(-20 28.5 18.5)"/>${line('main', 3.4, 'M2 20l8-6M3 46h13M30 41l12-4')}`,
  laser: `<g transform="rotate(45 24 24)"><rect ${MAIN} x="15.5" y="14" width="17" height="35" rx="4"/>${dots(CUT, [20.5, 28, 2.1], [27.5, 28, 2.1], [20.5, 35, 2.1], [27.5, 35, 2.1], [24, 42, 2.4])}
    <rect ${CUT} x="19" y="18" width="10" height="5" rx="1"/>${line('lit', 4.4, 'M24 9.5V-10')}${line('half', 3, 'M15 7l-4-6M33 7l4-6')}</g>`,
  torch: `<path ${MAIN} d="M3 27h17a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H3a3 3 0 0 1-3-3V30a3 3 0 0 1 3-3z"/><path ${HALF} d="M9 17h8v8H9z"/>${line('cut', 3, 'M6 27v20')}
    <path ${MAIN} d="M19 13h7v8h-7z"/><path ${LIT} d="M28 17C33 6 38 8 48 1c-2 6 1 8 0 13-.5 3-2.5 4-2 8 .4 3-4 9-10 6-3-1.5-3-7-8-11z"/><path ${CUT} d="M33.5 17.5c3-4 5.5-3.5 9-6-.5 4 .5 9-3.5 10.5-2 .7-3-2.5-5.5-4.5z"/>`,
  beacon: `<path ${MAIN} d="M10 34a14 14 0 0 1 28 0v4H10z"/><path ${LIT} d="M6 40.5h36V47H6z"/>${line('cut', 3, 'M17 34a7 7 0 0 1 6-7')}
    <path ${LIT} d="M24 0l4.5 8.5H19.5zM21.5 8h5v6h-5z" transform="rotate(180 24 8)"/>${line('half', 3.8, 'M9 21L2 16M39 21l7-5M13 9L8 2M35 9l5-7')}`,

  // Thớt
  knife: `<g transform="translate(24 24) rotate(-40) scale(-1.04 1.3)">${knife}</g>`,
  knives: [[-27, 11], [0, 24], [27, 37]].map(([turn, y]) => `<g transform="translate(24 ${y}) rotate(${turn}) scale(-.96 .95)">${knife}</g>`).join(''),
  board: `${PUDDLE}${[[10.5, -13, MAIN], [37.5, 13, MAIN], [24, 0, LIT]].map(([x, turn, tone]) => at(+x, 36, +turn, 1.1, `<path ${tone} ${EDGE} d="M-4.5 0V-19C-4.5-24-1-28 4.5-31V0z"/>`)).join('')}`,
  boardShield: shield(`<path ${LIT} d="M20.5 9h7v6H31a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V18a3 3 0 0 1 3-3h3.5z"/>${dots(CUT, [24, 12.5, 1.8])}${line('cut', 2.2, 'M19.5 20v9M24 20v9M28.5 20v9')}`),
  blade: `<path ${LIT} d="M47 24L32 14.5V20H5v8h27v6.5z"/><g transform="translate(23 8) scale(-.96)">${knife}</g><g transform="translate(23 40) scale(-.96 .96)">${knife}</g>`,
};
