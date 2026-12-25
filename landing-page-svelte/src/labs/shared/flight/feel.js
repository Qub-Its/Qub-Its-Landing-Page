// What the pilot's head does in the seat (pure): it sinks back with the acceleration, shakes with the runway and the engine,
// and dips when the wheels touch. Millimetres: enough to feel, too little to read the instruments worse.

/** Limits of the movement, m and deg. */
export const FEEL_MAX = { x: 0.012, y: 0.03, z: 0.045, turn: 0.35 };
const G = 9.80665, KT = 0.514444;
const clamp = (/** @type {number} */ v, /** @type {number} */ m) => (Number.isFinite(v) ? Math.min(m, Math.max(-m, v)) : 0);
/** Smooth noise, −1…1. */
function wave(/** @type {number} */ t, /** @type {number} */ seed) {
  const h = (/** @type {number} */ n) => { const x = Math.sin((n + seed) * 127.1) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }, i = Math.floor(t), f = t - i, k = f * f * (3 - 2 * f);
  return h(i) + (h(i + 1) - h(i)) * k;
}

/**
 * @param {{ engine?: number, runway?: number }} [o] engine: shake of the engine at full power, m; runway: of the wheels at 100 kt, m
 * @returns `out` is the same object every time: head = [right, up, back] in metres, and pitch, yaw, roll to add to the look, deg
 */
export function createFeel({ engine = 0, runway = 0.0022 } = {}) {
  const out = { head: [0, 0, 0], pitch: 0, yaw: 0, roll: 0 };
  let t = 0, gs = NaN, push = 0, lift = 0, speed = 0, ground = true, shake = 0;
  function rest() { gs = NaN; push = lift = speed = shake = 0; out.head[0] = out.head[1] = out.head[2] = out.pitch = out.yaw = out.roll = 0; return out; }
  return {
    out, rest,
    /**
     * Once per frame. dt = seconds of flight since the last one: 0 while it waits, and everything stays as it is.
     * @param {{ gs: number, nz: number, onGround: boolean, power?: number, buffet?: number, sink?: number }} s gs kt; nz = load factor;
     *   power and buffet 0…1; sink = ft/min at the last touchdown @param {number} dt
     */
    update(s, dt) {
      if (!(dt > 0)) return out;
      dt = Math.min(dt, 0.1); t += dt;
      const jump = !(Math.abs(s.gs - gs) < 12 * Math.max(1, dt * 30)), ax = jump ? 0 : ((s.gs - gs) * KT) / dt; // another moment, not an acceleration
      gs = s.gs; if (jump) { push = lift = speed = 0; ground = s.onGround; }
      push += (clamp(ax / G, 0.6) * 0.09 - push) * (1 - Math.exp(-dt / 0.35));
      if (s.onGround && !ground) speed -= 0.05 + Math.min(0.35, (s.sink ?? 150) / 1400);
      ground = s.onGround;
      // The body hangs from a spring; in small steps, so that a slow phone gets the same movement.
      const target = -clamp(s.nz - 1, 1) * 0.022;
      for (let left = dt; left > 1e-6; left -= 1 / 120) { const h = Math.min(left, 1 / 120); speed += ((target - lift) * 170 - speed * 15) * h; lift += speed * h; }
      const roll = s.onGround ? runway * Math.min(1.3, Math.max(0, s.gs) / 100) : 0, buffet = 0.0035 * Math.min(1, s.buffet ?? 0), motor = engine * (0.35 + 0.65 * Math.min(1, s.power ?? 0));
      shake += (Math.hypot(roll, buffet) - shake) * (1 - Math.exp(-dt / 0.12));
      const w = (/** @type {number} */ f, /** @type {number} */ n) => wave(t * f, n);
      out.head[0] = clamp(shake * 0.5 * w(9, 1) + motor * 0.6 * w(23, 2), FEEL_MAX.x);
      out.head[1] = clamp(lift + shake * (0.75 * w(11, 3) + 0.5 * w(19, 4)) + motor * w(27, 5), FEEL_MAX.y);
      out.head[2] = clamp(push, FEEL_MAX.z);
      out.pitch = clamp(shake * 22 * w(8, 6) + push * 3 + motor * 18 * w(21, 7), FEEL_MAX.turn); out.yaw = clamp(shake * 12 * w(6, 8), FEEL_MAX.turn); out.roll = 0;
      return out;
    },
  };
}
