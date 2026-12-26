// The drawings of the badges: enamel medals in SVG, 128 × 128, with no fonts, filters or files, so that they look the same
// on the page and inside the picture that is downloaded. Pure. The shape tells the family: shield, a flight; octagon,
// instruments and panels; hexagon, a course; circle, all the simulators. In the trainers it is loaded when a badge is won.

const C = '#fff4d8', G = '#ffc94d', K = '#0c1a24', R = '#f0563f', SKY = '#4db4e8', EARTH = '#a8683a', GREEN = '#5fe08a';
/** Edge and centre of the enamel, by family of badges. */
const TINT = { sky: ['#0d3d5c', '#3fa3cf'], night: ['#141d55', '#4a6ad6'], fire: ['#571a12', '#cf5c33'], steel: ['#15262f', '#547685'], teal: ['#07393a', '#21898a'], violet: ['#231a4d', '#6d5ab8'], pine: ['#0b3024', '#2f8259'], bronze: ['#4a2b0b', '#b07a2c'], blue: ['#143868', '#4596d8'], wine: ['#310f2a', '#8d3a6c'] };

/** A polygon with round corners. @param {number[][]} pts @param {number} r */
function poly(pts, r) {
  const n = pts.length, at = (/** @type {number[]} */ a, /** @type {number[]} */ b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return `${(a[0] + ((b[0] - a[0]) * r) / l).toFixed(1)} ${(a[1] + ((b[1] - a[1]) * r) / l).toFixed(1)}`; };
  return `${pts.map((p, i) => `${i ? 'L' : 'M'}${at(p, pts[(i + n - 1) % n])}Q${p[0]} ${p[1]} ${at(p, pts[(i + 1) % n])}`).join('')}Z`;
}
const SHAPE = {
  circle: 'M0-58A58 58 0 1 1 0 58A58 58 0 1 1 0-58Z',
  shield: 'M0-60C15-51 31-48 47-48Q53-48 53-42V2C53 32 29 50 0 61C-29 50-53 32-53 2V-42Q-53-48-47-48C-31-48-15-51 0-60Z',
  octagon: poly([[-25, -57], [25, -57], [57, -25], [57, 25], [25, 57], [-25, 57], [-57, 25], [-57, -25]], 8),
  hexagon: poly([[0, -62], [54, -31], [54, 31], [0, 62], [-54, 31], [-54, -31]], 10),
};

// ---- pieces that several badges share, each centred on 0, 0
const put = (/** @type {string} */ s, x = 0, y = 0, k = 1, a = 0) => `<g transform="translate(${x} ${y})${a ? ` rotate(${a})` : ''}${k === 1 ? '' : ` scale(${k})`}">${s}</g>`;
const line = (/** @type {string} */ d, c = C, w = 3, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
const fill = (/** @type {string} */ d, c = C) => `<path d="${d}" fill="${c}"/>`;
const dot = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, c = C) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const box = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, c = C, r = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const both = (/** @type {string} */ s) => `${s}<g transform="scale(-1 1)">${s}</g>`;
const star = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, c = G) => fill(`${Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; return `${i ? 'L' : 'M'}${(x + q * Math.sin(a)).toFixed(1)} ${(y - q * Math.cos(a)).toFixed(1)}`; }).join('')}Z`, c);
/** Runway seen from the approach, from the height y down. */
const runway = (/** @type {number} */ y, c = '#26333c') => `${fill(`M-60 ${y}H60V70H-60Z`, '#0000003d')}${fill(`M-9 ${y}H9L34 64H-34Z`, c)}${line(`M0 ${y + 5}V${y + 9}M0 ${y + 16}V${y + 22}M0 ${y + 30}V${y + 39}`, C, 2.6)}`;
const jetFront = `${both(`${fill('M6 2L49-6V-9L8-4Z')}${fill('M5-7L21-12V-14.4L3-11Z', '#d8c79c')}<circle cx="21" cy="6" r="6.4" fill="${C}"/><circle cx="21" cy="6" r="4" fill="${K}"/>${line('M9 9V17', C, 2.4)}${box(6.4, 15, 5.4, 7, K, 1.6)}`)}${fill('M-2-9L-1-32H1L2-9Z')}${dot(0, 0, 11.5)}${line('M0 10V17', C, 2)}${box(-2, 15, 4, 6, K, 1.4)}${fill('M-7-3.4Q0-8 7-3.4L5.6 0H-5.6Z', K)}`;
const jetSide = `${fill('M-34-5L-46-25H-38L-22-6Z', G)}${fill('M46 2C45-4 37-8 29-8H-30L-45-5Q-47-3-43-1L-22 7H31C40 7 46 6 46 2Z')}${fill('M-33-3L-49-7H-43L-27-3Z', '#d8c79c')}${line('M-20-2.6H28', K, 2.2, ' stroke-dasharray="0.1 5"')}${fill('M34-6L41-2H35Z', K)}${box(-1, 6, 14, 7, '#d8c79c', 3.4)}${fill('M12 2L-13 19H-20L-7 2Z', G)}`;
const jetTop = `${fill('M0-44C4-39 5.4-33 5.4-26V-11L42 15V22L5.4 9L4 29L15 38V43L0 38L-15 43V38L-4 29L-5.4 9L-42 22V15L-5.4-11V-26C-5.4-33-4-39 0-44Z')}${both(box(14, -5, 5, 10, G, 2.4))}${fill('M-3-34Q0-38 3-34L2.6-31H-2.6Z', K)}`;
const cessnaFront = `${both(`${line('M8 2L30-12', '#d8c79c', 2.4)}${line('M7 11L18 23', C, 3)}${box(15, 20, 6.4, 11, K, 3)}`)}${fill('M-2-14L-1.2-33H1.2L2-14Z')}${box(-19, -8, 38, 3.6, '#d8c79c', 1.6)}${fill('M-9-13H9L12 4Q12 15 0 16Q-12 15-12 4Z')}${fill('M-7.4-10H7.4L9-2H-9Z', K)}${box(-52, -16, 104, 5.4, C, 2.7)}${box(-52, -16, 12, 5.4, G, 2.7)}${box(40, -16, 12, 5.4, G, 2.7)}${box(-2.4, 14, 4.8, 13, K, 2.2)}${line('M0-9V21', K, 2.6)}${dot(0, 6, 4, G)}`;
const cessnaSide = `${fill('M-32-3L-46-22H-37L-20-5Z', G)}${fill('M41-3Q44 3 39 8L12 12L-42 2Q-46-1-42-4L-12-6L-5-14H15L24-5Z')}${fill('M-1-11.5H5V-5H-8ZM8-11.5H14L20-5H8Z', K)}${line('M4 9L10-13', '#d8c79c', 2.4)}${box(-9, -18.5, 33, 5.6, G, 2.6)}${line('M8 11L4 19M32 8L34 18', '#d8c79c', 2.6)}${dot(4, 20, 4.4, K)}${dot(34, 19, 3.8, K)}${line('M43-9V13', K, 3)}`;
const cessnaTop = `${fill('M-15 29H15V37L3 39H-3L-15 37Z')}${fill('M0-33C6-33 8-28 8-20L6 4L2.6 38H-2.6L-6 4L-8-20C-8-28-6-33 0-33Z')}${box(-44, -14, 88, 14, C, 4)}${box(-44, -14, 9, 14, G, 3)}${box(35, -14, 9, 14, G, 3)}${fill('M-5.6-18H5.6L4.6-13.6H-4.6Z', K)}${line('M-10-35H10', K, 2.6)}${line('M0 27V40', G, 2.6)}`;
/** Attitude indicator: the ball, with the horizon at the angle. */
const ball = (/** @type {number} */ r, /** @type {number} */ a, low = 0) => `<g transform="rotate(${a})"><path d="M${-r} ${low}A${r} ${r} 0 0 1 ${r} ${low}Z" fill="${SKY}"/><path d="M${-r} ${low}A${r} ${r} 0 0 0 ${r} ${low}Z" fill="${EARTH}"/>${line(`M${-r} ${low}H${r}`, C, 2.6)}${line(`M-8-11H8M-5-19H5M-8 11H8M-5 19H5`, C, 2)}</g>`;
const wingsBar = `${line('M-24 0H-11V6M24 0H11V6', K, 6)}${line('M-24 0H-11V6M24 0H11V6', G, 3.2)}${dot(0, 0, 3.4, K)}${dot(0, 0, 2, G)}`;
const arrow = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, c = G, k = 1) => put(fill('M9 0L-6-8L-3 0L-6 8Z', c), x, y, k, a);
const CLOUD = 'M-26 16A14 14 0 0 1-28-12A19 19 0 0 1 8-15A15.5 15.5 0 0 1 27 16Z';
/** A small gauge of the basic six. */
const gauge = (/** @type {number} */ x, /** @type {number} */ y, /** @type {string} */ s) => put(`${dot(0, 0, 14)}${dot(0, 0, 11.4, K)}${s}`, x, y);
const needle = (/** @type {number} */ a) => `${line('M0-9.4V-7.6M9.4 0H7.6M0 9.4V7.6M-9.4 0H-7.6', C, 1.6)}<g transform="rotate(${a})">${line('M0 2V-6.4', G, 2.6)}</g>${dot(0, 0, 2, C)}`;

/** Shape, enamel and picture of each badge of badges.js. @type {Record<string, [keyof typeof SHAPE, keyof typeof TINT, string]>} */
export const ART = {
  six: ['shield', 'sky', `${gauge(-30, -18, needle(-50))}${gauge(0, -18, ball(11.4, -14).replace(/<path d="M-8-11.*?\/>/, '') + line('M-6 0H6', G, 2.6))}${gauge(30, -18, needle(35))}${gauge(-30, 14, `${line('M-7.4-2H7.4M0-5V-2', G, 2.4)}${line('M-6 4Q0 7.4 6 4', C, 1.8)}${dot(0, 5.4, 1.9)}`)}${gauge(0, 14, line('M0-8V8M-7-1H7M-3 6H3', G, 2.6))}${gauge(30, 14, needle(-90))}${star(0, 41, 8)}`],
  solo: ['shield', 'sky', `${dot(0, -4, 27, '#f39a3c')}${dot(0, -4, 21, '#f8b455')}${runway(20)}${put(cessnaFront, 0, 0, 0.88)}`],
  stall: ['shield', 'sky', `${line('M-36 26C-44 8-42-10-35-20', C, 3.4, ' stroke-dasharray="0.1 7"')}${put(`${cessnaSide}${line('M20-27q-5-6-10 0t-10 0t-10 0M14-36q-5-6-10 0t-10 0', '#a9dcf2', 3.2)}`, 2, 0, 0.92, 32)}`],
  crosswind: ['shield', 'night', `${runway(26)}${line('M-26 40V-34', '#d8c79c', 4)}${dot(-26, -36, 4, G)}${fill('M-24-32L-10-29V-5L-24-2Z', R)}${fill('M-10-29L4-25V-7L-10-5Z')}${fill('M4-25L18-21V-9L4-7Z', R)}${fill('M18-21L31-17V-11L18-9Z')}${line('M-46-22H-34M-46-10H-34M4 8H34Q43 8 43 1M-12 17H22', '#b9c9ff', 3)}`],
  silk: ['shield', 'night', `${runway(8)}${[0, 1, 2, 3].map((i) => both(dot(13 + i * 7.4, 13 + i * 12, 1.8 + i * 0.5))).join('')}${put(jetFront, 0, -8, 0.92)}${star(-15, -40, 5)}${star(0, -44, 6.4)}${star(15, -40, 5)}`],
  goaround: ['shield', 'night', `${runway(30)}${line('M-46-8C-28 26 10 32 38-13', C, 4.6)}${arrow(40.5, -18, -60, C, 1.3)}${put(jetSide, -4, -14, 0.82, -24)}`],
  v1: ['shield', 'fire', `${runway(-16)}${line('M-34-34L-20 8L-6-34', K, 13)}${line('M12-24L24-34V8M14 8H34', K, 13)}${line('M-34-34L-20 8L-6-34', C, 8)}${line('M12-24L24-34V8M14 8H34', C, 8)}${box(-36, 22, 72, 9, C, 2)}${[-36, -18, 0, 18].map((x) => fill(`M${x + 2} 22H${x + 11}L${x + 16} 31H${x + 7}Z`, R)).join('')}`],
  departure: ['shield', 'fire', `${put(`${box(-5, -14, 10, 28, '#26333c', 1.5)}${line('M0-10V10', C, 2, ' stroke-dasharray="4 5"')}`, -24, 36, 1, 20)}${line('M-19 22C-10-4-34-14-28-30C-26-39-14-35-4-26', C, 3.4, ' stroke-dasharray="7 6"')}${[[-21, 2], [-28, -29]].map(([x, y]) => `${fill(`M${x} ${y - 9}L${x + 8} ${y + 5}H${x - 8}Z`, K)}${fill(`M${x} ${y - 5.4}L${x + 5} ${y + 3}H${x - 5}Z`, G)}`).join('')}${put(jetTop, 20, -4, 0.68, 132)}`],
  overhead: ['octagon', 'steel', `${box(-40, -34, 80, 68, '#93a2aa', 5)}${box(-37, -31, 74, 62, '#7b8b94', 3.5)}${[-24, 0, 24].map((x) => `${box(x - 9, -26, 18, 10, K, 2)}${box(x - 6, -23, 12, 4, GREEN, 1)}${dot(x, 9, 9.6, K)}${dot(x, 9, 6.6, '#aebac0')}${box(x - 3.4, -9, 6.8, 19, C, 3.4)}${dot(x, -8, 4.6)}`).join('')}`],
  overhead320: ['octagon', 'steel', `${put(box(-40, -40, 80, 80, '#5f7d92', 5) + [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => { const x = c * 24 - 34, y = r * 24 - 34; return `${box(x, y, 20, 20, '#33495a', 3)}${box(x + 2, y + 2, 16, 16, K, 2)}${line(`M${x + 6} ${y + 7}H${x + 14}M${x + 6} ${y + 13}H${x + 14}`, '#4a6172', 2)}`; })).join(''), -3, -3, 0.84)}${dot(29, 27, 16, K)}${dot(29, 27, 13.6, '#1f9a5a')}${line('M22.4 27.4L27.2 32.4L36 21.8', C, 4.4)}`],
  passport: ['circle', 'wine', `${put(`${box(-27, -36, 54, 72, '#1d3f73', 5)}${box(-27, -36, 7, 72, '#142d54', 3)}<g transform="translate(3 -8)">${line('M0-16A16 16 0 1 0 0 16A16 16 0 1 0 0-16M-16 0H16M0-16C-9-8-9 8 0 16C9 8 9-8 0-16M-13.6-8H13.6M-13.6 8H13.6', G, 2.2)}</g>${line('M-10 19H16M-4 26H10', G, 2.6)}`, -7, 2, 1, -9)}${put(`${dot(0, 0, 18, K)}${dot(0, 0, 16, R)}<circle r="12.6" fill="none" stroke="${C}" stroke-width="1.6"/>${put(jetTop, 0, 0, 0.24, 45)}`, 27, 24)}`],
  reader: ['octagon', 'teal', `${box(-43, -36, 86, 72, K, 6)}${fill('M-24-4V-22Q-24-30-16-30H16Q24-30 24-22V-4Z', SKY)}${fill('M-24-4V14Q-24 22-16 22H16Q24 22 24 14V-4Z', EARTH)}${line('M-24-4H24', C, 2.6)}${line('M-5-12H5M-9-20H9M-5 4H5M-9 12H9', C, 2)}${put(wingsBar, 0, -4, 0.84)}${box(-40, -29, 11, 52, '#4c5b66', 1.5)}${box(29, -29, 11, 52, '#4c5b66', 1.5)}${line('M-36-22H-30M-36-13H-30M-36 7H-30M-36 16H-30M30-22H36M30-13H36M30 7H36M30 16H36', C, 1.8)}${fill('M-40-7H-30L-26-3L-30 1H-40Z', G)}${fill('M40-7H30L26-3L30 1H40Z', GREEN)}${box(-24, 26, 48, 7, '#4c5b66', 1.5)}${line('M-18 28V31M-9 28V31M9 28V31M18 28V31', C, 1.8)}${line('M0 24V33', G, 2.6)}`],
  upset: ['octagon', 'teal', `${dot(0, 0, 34, K)}${put(ball(31, 38), 0, 0)}${line('M-22 0H22', K, 8)}${line('M-24 0H-9L0 7L9 0H24', K, 7)}${line('M-24 0H-9L0 7L9 0H24', G, 3.8)}${line('M-38-18A42 42 0 0 1 16-38.8', C, 4.4)}${arrow(21, -36.2, 29, C, 1.15)}`],
  alone: ['octagon', 'violet', `${box(-29, -44, 58, 88, '#3a454e', 6)}${box(-22, -38, 44, 38, K, 3)}${star(0, -18, 15)}${[0, 1, 2].map((i) => `${box(-28, -33 + i * 10, 4, 6, C, 1)}${box(24, -33 + i * 10, 4, 6, C, 1)}`).join('')}${[0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => box(c * 11.4 - 21.6, 7 + r * 11.4, 8.4, 8, '#c9d3da', 2))).join('')}`],
  dispatch: ['octagon', 'violet', `${box(-30, -38, 60, 80, '#8a5a2b', 5)}${box(-25, -31, 50, 68, C, 2)}${box(-12, -44, 24, 13, '#c3ccd2', 4)}${dot(0, -40, 2.6, K)}${[0, 1, 2].map((i) => `${line(`M-18 ${-16 + i * 15}L-14.4 ${-12 + i * 15}L-7.6 ${-20 + i * 15}`, '#1f9a5a', 3.6)}${line(`M0 ${-15 + i * 15}H17`, '#8d8468', 3)}`).join('')}${put(jetSide.replaceAll(C, '#3f51a3'), 0, 28, 0.36, -10)}`],
  avionics: ['octagon', 'pine', `${box(-46, -31, 92, 62, '#2b343b', 6)}${box(-34, -26, 68, 46, SKY, 2)}${fill('M-34 0L-22-9L-12-1L2-13L16 0L24-6L34 2V20H-34Z', '#7a5233')}${fill('M-34 9L-14 3L6 9L34 5V20H-34Z', '#3f8a4f')}${line('M-12-3L0-8L12-3', G, 3.4)}${both(box(29, -24, 5, 36, '#0c1a2499', 0))}${line('M-15 20A15 15 0 0 1 15 20', C, 2.4)}${line('M0 20V11', '#e85ad0', 3)}${both(`${dot(40, -18, 4, '#aeb9c0')}${dot(40, 0, 4, '#aeb9c0')}${dot(40, 18, 4, '#aeb9c0')}`)}${[-24, -12, 0, 12, 24].map((x) => box(x - 4, 23, 8, 4, '#aeb9c0', 1)).join('')}`],
  streak: ['octagon', 'bronze', `${dot(0, 0, 43)}${Array.from({ length: 36 }, (_, i) => `<g transform="rotate(${i * 10})">${line(`M0-40V${i % 3 ? -36.6 : -33}`, K, 1.8)}</g>`).join('')}${dot(0, 0, 30, '#d8c79c')}${Array.from({ length: 24 }, (_, i) => `<g transform="rotate(${i * 15 + 6})">${line(`M0-27.4V${i % 2 ? -25 : -22.6}`, K, 1.6)}</g>`).join('')}${dot(0, 0, 20, '#1c3a4c')}${line('M-9-6L-4-10V10M8-10C1-10 1 10 8 10C15 10 15-10 8-10Z', G, 4.6)}${fill('M0-48L-5-40H5Z', R)}`],
  weather: ['hexagon', 'blue', `${put(`${[-50, 0, 50, 95].map((a) => `<g transform="rotate(${a})">${line('M0-20V-25', G, 3.6)}</g>`).join('')}${dot(0, 0, 15.6, G)}`, 12, -21)}${fill(CLOUD, '#b9cddc')}${put(fill(CLOUD), -0.6, -1.8, 0.95)}${line('M-24 24L-28 33M22 24L18 33M-10 35L-13 42', '#a9dcf2', 3.6)}${fill('M4 10L-7 28H1L-4 46L14 22H5L11 10Z', G)}`],
  chartwork: ['hexagon', 'pine', `${fill('M-40-22L-14-32V26L-40 36Z', '#f6ecc9')}${fill('M-14-32L13-22V36L-14 26Z', '#dccf9f')}${fill('M13-22L40-32V26L13 36Z', '#f6ecc9')}${fill('M-40 8L-30 4C-26 12-20 14-14 12V26L-40 36Z', '#8cc7e6')}${fill('M-14 12C-8 10-8 20 0 22L2 32L-14 26Z', '#6fb0d4')}${line('M20 8C26 0 32 2 37-4M22 15C28 7 33 9 37 4', '#b98a55', 2.2)}${line('M-31 16L-6-9L30-20', K, 7)}${line('M-31 16L-6-9L30-20', '#e23fa0', 4)}${dot(-31, 16, 5.4, '#e23fa0')}${dot(-31, 16, 2.4)}${dot(30, -20, 5.4, '#e23fa0')}${dot(30, -20, 2.4)}${put(cessnaTop, -3, -10, 0.42, 73)}`],
  fix: ['hexagon', 'pine', `${line('M30-25L-32 31', C, 3.4)}${line('M-31-24L32 28.8', C, 3.4)}${put(`${fill('M-7 12L-4-10H4L7 12Z')}${fill('M-5.6 2L-4.8-4H4.8L5.6 2Z', R)}${box(-6, -16, 12, 7, K, 1.5)}${box(-3, -14, 6, 4, G, 1)}`, 30, -25)}${put(`${fill('M-15 9L-3-12L3-3L6-7L15 9Z')}${fill('M-15 9L-3-12L0-7.5L-4 9Z', '#cfc4a0')}`, -31, -24)}<circle cx="0" cy="2" r="17" fill="#0c1a2466" stroke="${K}" stroke-width="9"/><circle cx="0" cy="2" r="17" fill="none" stroke="${G}" stroke-width="5"/>${dot(0, 2, 5.4, K)}${dot(0, 2, 3.6, G)}`],
  navigator: ['hexagon', 'pine', `${dot(0, 0, 42)}${dot(0, 0, 38.6, '#17415a')}${Array.from({ length: 36 }, (_, i) => `<g transform="rotate(${i * 10})">${line(`M0-36V${i % 3 ? -32.6 : -29.4}`, C, 1.7)}</g>`).join('')}${line('M-18 28L18-28', '#ff5cb8', 4)}${fill('M0-50L-6-41H6Z', R)}${put(cessnaTop, 0, 0, 0.58, 32.7)}`],
  allround: ['circle', 'wine', `${line('M0-37A37 37 0 1 1 0 37A37 37 0 1 1 0-37', '#e3a9c8', 1.6)}${[45, 135, 225, 315].map((a) => put(`${fill('M0-30L6-6L0 0Z', '#e3a9c8')}${fill('M0-30L-6-6L0 0Z', '#b06a90')}`, 0, 0, 1, a)).join('')}${[0, 90, 180, 270].map((a) => put(`${fill('M0-46L8-8L0 0Z', C)}${fill('M0-46L-8-8L0 0Z', G)}`, 0, 0, 1, a)).join('')}${dot(0, 0, 18, K)}${dot(0, 0, 15.6, '#1d6fa3')}${put(jetTop, 0, 0, 0.3, 45)}`],
};

/** The medal of a badge as an SVG text. `uid` keeps the colours apart when the same medal is twice in a page. @param {string} id */
export function medal(id, uid = 'm', size = 128) {
  const [shape, tint, art] = ART[id], d = SHAPE[shape], [edge, mid] = TINT[tint], u = `${uid}-${id}`;
  const at = (/** @type {number} */ k, /** @type {string} */ paint, more = '') => `<path d="${d}" transform="scale(${k})" fill="${paint}"${more}/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-64 -64 128 128" width="${size}" height="${size}" aria-hidden="true"><defs>
<linearGradient id="${u}a" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff0b8"/><stop offset=".35" stop-color="#eeb03e"/><stop offset=".62" stop-color="#9c5f14"/><stop offset="1" stop-color="#f5c65c"/></linearGradient>
<linearGradient id="${u}b" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8a5210"/><stop offset=".5" stop-color="#e2a336"/><stop offset="1" stop-color="#ffe9a6"/></linearGradient>
<radialGradient id="${u}c" cy=".38" r=".68"><stop stop-color="${mid}"/><stop offset="1" stop-color="${edge}"/></radialGradient>
<clipPath id="${u}d"><path d="${d}" transform="scale(.86)"/></clipPath></defs>
${at(1, '#4a2b08')}${at(0.985, `url(#${u}a)`)}${at(0.915, `url(#${u}b)`)}${at(0.875, '#00000073')}${at(0.86, `url(#${u}c)`)}
<g clip-path="url(#${u}d)">${put(art, 0, 0, 0.9)}<path d="M-64-64H64V-40C30-22-20-16-64 6Z" fill="#fff" opacity=".1"/></g></svg>`;
}
