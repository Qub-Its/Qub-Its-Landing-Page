// Cockpit views and the position of the controls in the 737's flight deck (pure).

/** Cockpit views: head turned right, extra look-down (deg, on top of camera.js LOOK_DOWN) and vertical field of view. */
export const VIEWS = /** @type {const} */ ({
  cabin: { yaw: 3, pitch: -7.5, fov: 60 },
  runway: { yaw: 0, pitch: 0, fov: 50 },
  controls: { yaw: 22, pitch: -25, fov: 66 },
});
export const VIEW_IDS = /** @type {(keyof typeof VIEWS)[]} */ (Object.keys(VIEWS));
/** Limits of the free look, deg, for the total head angles. */
export const LOOK_LIMITS = { yaw: [-75, 85], pitch: [-45, 35] };

export const createDeckPose = () => ({ yokePitch: 0, yokeRoll: 0, thrust: 0, reverse: 0, flaps: 3, gear: true, speedbrake: 0, trim: 0 });

/** Fills `out` from the flight state. @param {any} s @param {ReturnType<typeof createDeckPose>} out */
export function deckPose(s, out) {
  out.yokePitch = s.stick.pitch; out.yokeRoll = s.stick.roll; out.thrust = s.lever; out.reverse = s.rev; out.flaps = s.flapSel; out.gear = s.gearSel; out.speedbrake = s.spoilers;
  // The wheels turn while the trim runs: a turn every 8 kt of trim speed.
  out.trim = s.trim / 8;
  return out;
}

/** A hand takes time: how fast the levers that jump from one position to another are moved, per second. */
const HAND = /** @type {const} */ ({ flaps: 7, gear: 2.4, thrust: 3.5, reverse: 5, speedbrake: 4 });
/**
 * Moves the levers shown towards where they should be. The first time, straight there.
 * @param {ReturnType<typeof createDeckPose> & { gear: any }} shown @param {ReturnType<typeof createDeckPose>} to @param {number} dt s, 0 = nothing moves by itself
 */
export function handle(shown, to, dt) {
  const at = { ...shown }; Object.assign(shown, to);
  for (const k of /** @type {(keyof typeof HAND)[]} */ (Object.keys(HAND))) { const end = Number(to[k]), from = Number(at[k]), step = HAND[k] * dt; /** @type {any} */ (shown)[k] = Math.abs(end - from) <= step ? end : from + Math.sign(end - from) * step; }
  return shown;
}
