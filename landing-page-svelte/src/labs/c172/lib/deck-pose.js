// The 3D cockpit in numbers (pure): where every needle, card and control stands, the views, and the pilot's eye.
import { FT, GEAR_M } from './aircraft.js';
import { altAngles, asiAngle, clamp, tachAngle, vsiAngle } from './layout.js';

/** Pilot's eye in the body, from the centre of gravity: [forward, right, down], m. */
export const EYE = [-0.12, -0.28, -0.6];

/** Views: head turned right and up (deg, on top of the camera's own look-down of 6°) and vertical field of view. */
export const VIEWS = /** @type {const} */ ({
  cabin: { yaw: 5, pitch: -9, fov: 62 },
  dials: { yaw: 8, pitch: -21, fov: 40 },
  left: { yaw: -62, pitch: 3, fov: 62 },
});
export const VIEW_IDS = /** @type {(keyof typeof VIEWS)[]} */ (Object.keys(VIEWS));
/** Limits of the free look, deg, for the total head angles. */
export const LOOK_LIMITS = { yaw: [-118, 118], pitch: [-50, 35] };
/** Vertical field of view, deg, that always keeps the six dials in the width of the picture. */
export function fovFor(/** @type {number} */ aspect, /** @type {number} */ fov) {
  return Math.min(95, Math.max(fov, (2 * Math.atan(Math.tan((23 * Math.PI) / 180) / Math.max(0.1, aspect)) * 180) / Math.PI));
}

export const createDeckPose = () => ({
  asi: 0, altHundreds: 0, altThousands: 0, altTenThousands: 0, vsi: 270, tach: -120, // needles, deg clockwise from 12 o'clock
  horizonPitch: 0, horizonBank: 0, card: 0, bug: 0, turn: 0, ball: 0,
  yokePitch: 0, yokeRoll: 0, throttle: 0, flapLever: 0, flapNeedle: 0, trim: 0, rudder: 0, rpm: 600, oil: 110,
});
/** @typedef {ReturnType<typeof createDeckPose>} DeckPose */

/** Fills `out` from the flight state, with the scales of the panel. @param {any} s @param {DeckPose} out */
export function deckPose(s, out) {
  const a = altAngles(s.alt);
  out.asi = asiAngle(s.ias); out.altHundreds = a.hundreds; out.altThousands = a.thousands; out.altTenThousands = a.tenThousands;
  out.vsi = vsiAngle(s.vsiShown); out.tach = tachAngle(s.rpm);
  out.horizonPitch = clamp(s.pitch, -28, 28); out.horizonBank = -s.bank; out.card = -s.hdg - (s.compass ?? 0); out.bug = s.hdgBug - s.hdg;
  out.turn = clamp((s.turnRate * 20) / 3, -42, 42); out.ball = clamp(s.slip, -1, 1);
  out.yokePitch = s.yoke.pitch; out.yokeRoll = s.yoke.roll; out.throttle = s.throttle; out.flapLever = s.flapSel; out.flapNeedle = s.flaps; out.trim = s.trim;
  out.rudder = s.rudder; out.rpm = s.rpm;
  // Oil pressure for show: about 30 psi at idle and 75 from 1,500 rpm, on a scale of 115 psi.
  out.oil = 150 - (clamp(s.rpm / 20, 0, 30 + clamp((s.rpm - 600) / 20, 0, 45)) / 115) * 120;
  return out;
}

/** Position and attitude of the aeroplane for the camera; h = centre of gravity above the ground, m. */
export function sampleOf(/** @type {any} */ s, out = { x: 0, y: 0, h: 0, pitch: 0, bank: 0, hdg: 0 }) {
  out.x = s.x; out.y = s.y; out.h = (s.level ?? s.agl) * FT + GEAR_M; out.pitch = s.pitch; out.bank = s.bank; out.hdg = s.hdg;
  return out;
}
