// Geometry, scales and colours of the instrument panel (one SVG). Pure JS.
export const VIEW = { w: 960, h: 640 };
export const WINDSHIELD = { x: 0, y: 0, w: 960, h: 230, fovDeg: 60 };
export const DIAL_R = 82, TACH_R = 70;
/** Centres of the dials. */
export const DIALS = {
  asi: [200, 341], attitude: [400, 341], altimeter: [600, 341], turnCoordinator: [200, 533], headingIndicator: [400, 533], vsi: [600, 533], tachometer: [800, 341],
};
export const REGIONS = { annunciator: { x: 330, y: 233, w: 140, h: 17 }, flap: { x: 712, y: 446, w: 84, h: 172 }, trim: { x: 806, y: 446, w: 112, h: 172 }, quadrant: { x: 18, y: 450, w: 86, h: 160 } };
export const C = {
  panel: '#23282d', bezel: '#14181b', face: '#0b0d0f', white: '#f2f4f5', grey: '#9aa5ad', green: '#3fbf5f', yellow: '#f2c230', red: '#e0342a', sky: '#2f86c8', ground: '#7a5630',
  orange: '#f08a1c', runway: '#3a3f44', band: '#3ff27c', font: "'B612', 'IBM Plex Sans', sans-serif",
};
export const FONT = { small: 11, normal: 14, large: 18 };

export const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.min(hi, Math.max(lo, v));
export const wrap360 = (/** @type {number} */ d) => ((d % 360) + 360) % 360;
export const angleDiff = (/** @type {number} */ a, /** @type {number} */ b) => ((((a - b) % 360) + 540) % 360) - 180;

// Needle angles, in degrees clockwise from 12 o'clock.
/** 0 at the top, 40 kt at 30° and 200 kt at 330°. */
export function asiAngle(/** @type {number} */ kt) { const v = clamp(kt, 0, 200); return v < 40 ? v * 0.75 : 30 + ((v - 40) * 300) / 160; }
export function altAngles(/** @type {number} */ ft) { const h = Math.max(0, ft); return { hundreds: ((h % 1000) / 1000) * 360, thousands: ((h % 10000) / 10000) * 360, tenThousands: ((h % 100000) / 100000) * 360 }; }
/** 0 at 9 o'clock (270°); ±2,000 ft/min at 170° from it. */
export function vsiAngle(/** @type {number} */ fpm) { return 270 + (clamp(fpm, -2000, 2000) * 170) / 2000; }
/** 0…3,500 rpm over 240°, starting at 8 o'clock. */
export function tachAngle(/** @type {number} */ rpm) { return -120 + (clamp(rpm, 0, 3500) * 240) / 3500; }

/** Point at a radius and an angle from 12 o'clock, relative to the centre of the dial. @returns {[number, number]} */
export function polar(r, deg) { const a = (deg * Math.PI) / 180; return [r * Math.sin(a), -r * Math.cos(a)]; }
const f = (/** @type {number} */ v) => v.toFixed(2);
/** Arc of a circle around the centre of the dial, as an SVG path. */
export function arc(r, from, to) { const [x0, y0] = polar(r, from), [x1, y1] = polar(r, to); return `M${f(x0)} ${f(y0)}A${r} ${r} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${to > from ? 1 : 0} ${f(x1)} ${f(y1)}`; }
/** Radial marks as one path. @param {number[]} angles */
export function ticks(angles, r0, r1) { return angles.map((a) => { const [x0, y0] = polar(r0, a), [x1, y1] = polar(r1, a); return `M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}`; }).join(''); }
export const range = (from, to, by) => Array.from({ length: Math.floor((to - from) / by + 1e-9) + 1 }, (_, i) => from + i * by);

/** Outline drawn around a highlighted part: a circle or a rectangle in panel coordinates, or null for parts outside the
 *  panel. @param {string|null} part @returns {{ c: [number, number], r: number } | { x: number, y: number, w: number, h: number } | null} */
export function outlineOf(part) {
  if (!part) return null;
  const dial = { asi: 'asi', att: 'attitude', alt: 'altimeter', tur: 'turnCoordinator', tcA: 'turnCoordinator', tcB: 'turnCoordinator', hea: 'headingIndicator', hiB: 'headingIndicator', vsi: 'vsi', tac: 'tachometer' }[part.slice(0, 3)];
  if (dial) return { c: /** @type {[number, number]} */ (DIALS[dial]), r: (dial === 'tachometer' ? TACH_R : DIAL_R) + 7 };
  if (part === 'flapIndicator' || part === 'flapLever') return REGIONS.flap;
  if (part === 'trimIndicator' || part === 'trimWheel') return REGIONS.trim;
  if (part === 'stallWarning') return REGIONS.annunciator;
  if (part === 'windshield') return { x: 3, y: 3, w: WINDSHIELD.w - 6, h: WINDSHIELD.h - 6 };
  if (part === 'throttle' || part === 'mixture') return REGIONS.quadrant;
  return null;
}
