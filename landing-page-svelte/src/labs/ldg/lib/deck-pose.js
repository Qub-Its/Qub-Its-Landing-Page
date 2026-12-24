// Cockpit views and the position of the controls in the 3D flight deck (pure).

/** Cockpit views: head turned right, extra look-down (deg, on top of camera.js LOOK_DOWN) and vertical field of view. */
export const VIEWS = /** @type {const} */ ({
  cabin: { yaw: 3, pitch: -7.5, fov: 60 },
  runway: { yaw: 0, pitch: 0, fov: 50 },
  controls: { yaw: 24, pitch: -24, fov: 64 },
});
export const VIEW_IDS = /** @type {(keyof typeof VIEWS)[]} */ (Object.keys(VIEWS));
/** Limits of the free look, deg, for the total head angles. */
export const LOOK_LIMITS = { yaw: [-75, 85], pitch: [-45, 35] };
/** Climb detent on the thrust quadrant. */
export const CLIMB = 0.8;

/**
 * Where the thrust levers stand on the quadrant, 0 idle … 1 TOGA. With autothrust on, the real levers rest in the climb
 * detent while the engines follow the computer; the model instead starts with its lever at the trimmed thrust. This maps
 * that start value to the detent. Autothrust disconnects only at 0 or 1, where both maps agree, so nothing jumps.
 */
export function leverPosition(lever, athrOn, trimmed) {
  if (!athrOn) return lever;
  const t = Math.min(0.95, Math.max(0.05, trimmed));
  return lever <= t ? (lever / t) * CLIMB : CLIMB + ((lever - t) / (1 - t)) * (1 - CLIMB);
}

export const createDeckPose = () => ({ thrust: CLIMB, reverse: 0, flaps: 4, gear: true, spoilersArmed: true, stickPitch: 0, stickRoll: 0 });

/** Fills `out` from the flight state. @param {any} s @param {number} trimmed lever value at the start of the run */
export function deckPose(s, trimmed, out) {
  out.thrust = leverPosition(s.lever, s.athr.on, trimmed); out.reverse = s.rev; out.flaps = s.flapSel; out.gear = s.gearSel;
  out.spoilersArmed = s.spoilersArmed; out.stickPitch = s.stick.pitch; out.stickRoll = s.stick.roll;
  return out;
}
