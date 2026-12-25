// Numbers of the simulated aeroplane: a Cessna 172S (about 2000, 180 hp, fixed-pitch propeller) at 2,550 lb. The only
// place where they live; speeds are indicated knots at sea level. Pure JS.
export const MASS_KG = 1157, G = 9.80665, WEIGHT_N = MASS_KG * G, WING_M2 = 16.2, SPAN_M = 11.0;
export const KT = 0.514444, FT = 0.3048, RHO0 = 1.225;
export const FLAPS = /** @type {const} */ ([0, 10, 20, 30]);

/** Reference speeds, KIAS: instruments, content and checks read these. */
export const V = { s0: 40, s1: 48, r: 55, x: 62, y: 74, glide: 68, a: 105, fe10: 110, fe: 85, no: 129, ne: 163 };
export const VS_BY_FLAP = { 0: 48, 10: 45, 20: 42, 30: 40 };
export const RPM = { idle: 600, static: 2300, max: 2700, greenLo: 2100, greenHi: 2700 };
export const ARCS = { white: [40, 85], green: [48, 129], yellow: [129, 163], red: 163 };
/** Sink rate at touchdown, ft/min; from `hard` on it is a crash. */
export const TOUCHDOWN = { smooth: 150, firm: 350, hard: 600 };

// ---- coefficients tuned against scripts/check-c172.mjs ----
/** Zero-lift and stalling angle of attack by flap setting, deg. */
export const ALPHA0 = { 0: -2, 10: -4.5, 20: -7, 30: -9 };
export const ALPHA_STALL = { 0: 16, 10: 15, 20: 14, 30: 13 };
export const CD0 = 0.033, K_INDUCED = 0.055, CD_SLIP = 0.03;
/** Drag of the windmilling propeller; it fades as power comes up. */
export const CD_IDLE_PROP = 0.021;
export const CD_FLAP = { 0: 0, 10: 0.010, 20: 0.025, 30: 0.045 };
/** Full-throttle thrust at sea level: [KTAS, N]. */
export const THRUST_FULL = [[0, 2300], [55, 2200], [74, 2100], [100, 1830], [126, 1560], [165, 1000]];
/** Angle between the nose and the path through the air with the ball at the end of its tube, deg. Enough to hold the nose
 *  straight in the demonstrated crosswind, 15 kt, at the final approach speed. */
export const BETA_MAX = 13;
export const MU_ROLL = 0.04, MU_BRAKE = 0.35;
/** Angle of attack commanded by the trim wheel (from −1 to +1) and by the yoke: linear, plus a quadratic part when
 *  pulling, so that full aft yoke reaches the stall. */
export const TRIM_ALPHA = [-1.5, 15], YOKE_ALPHA = 9, YOKE_PULL_EXTRA = 6;
/** Share of the flap's lift that the trimmed aeroplane gives back by lowering its nose. */
export const FLAP_TRIM = 0.5;
/** Pilot's eye above the centre of gravity, and centre of gravity above the wheels, m. */
export const EYE_HEIGHT_M = 1.2, GEAR_M = 1.1;
