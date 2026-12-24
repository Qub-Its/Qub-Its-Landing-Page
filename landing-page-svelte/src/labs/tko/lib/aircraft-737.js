// 737-8-type constants for the takeoff simulator: the only place where the aircraft's numbers live. Same shape as the A320's.
// Sources and confidence: docs/superpowers/specs/2026-12-24-takeoff-simulators-design.md. No official speed table: the
// speeds are derived, and the aerodynamic coefficients are tuned to the figures of that document.
export const KT = 0.514444, FT = 0.3048, G = 9.80665, RHO0 = 1.225;
export const FLAPS = ['UP', '1', '2', '5', '10', '15', '25', '30', '40'];
/** @param {number[]} v one value for each flap position */
const byFlap = (v) => /** @type {Record<string, number>} */ (Object.fromEntries(FLAPS.map((k, i) => [k, v[i]])));
/** Takeoff speeds at 65 t with flaps 5, kt. */
export const V = { v1: 134, vr: 136, v2: 148 };
/** Attitude at which the tail touches with the wheels on the runway, deg. */
export const TAIL_DEG = 11;
export const VFE = byFlap([340, 250, 250, 250, 210, 200, 190, 175, 166]);
export const FLAPS_TAKEOFF = 3; // index of '5'
export const AC737 = {
  id: 'b737-8', flaps: FLAPS, massKg: 65000, wingM2: 127, spanM: 35.92,
  Ixx: 1.35e6, Iyy: 4.0e6, Izz: 5.1e6, // kg·m²
  clAlpha: 0.09, // per degree
  alpha0: byFlap([-1.6, -3.0, -4.0, -5.5, -6.3, -7.2, -8.5, -10.0, -12.0]), // deg
  vls: byFlap([190, 168, 162, 150, 146, 142, 139, 136, 132]), // kt, 1.23 × stall at 65 t
  vfe: VFE,
  cd0: 0.024, cdFlap: byFlap([0, 0.007, 0.010, 0.018, 0.024, 0.032, 0.046, 0.060, 0.082]), cdGear: 0.020, cdSpoiler: 0.060, kInduced: 0.043,
  cyBeta: -0.9, // per radian
  spoilerLiftLoss: 0.6,
  thrustMaxN: 249000, thrustLapseMs: 300, thrustSigmaExp: 0.7, idleFlight: 0.06, idleGround: 0.045,
  spoolTau: 1.8, spoolTauLow: 3.0, spoolLowBelow: 0.2, // s; slower from idle
  reverseMax: 0.38, reverseDeployS: 1.5,
  flapStepS: 4, gearTravelS: 8, spoilerTravelS: 0.8, brakeLagS: 0.3,
  // response of the controls
  tauQ: 0.3, tauP: 0.25, tauR: 0.5, tauBeta: 1.2, betaMaxDeg: 15,
  rollRate: 15, bankMax: 60, groundQbarRef: 2500, // deg/s at full yoke; deg; Pa
  groundPitchRate: 5, noseDownRate: 2, // deg/s: full yoke at VR; nose settling with the yoke released
  yokeUp: 10, yokeDown: 8, tauAoa: 0.8, // deg of angle of attack at full yoke; s
  surgeDamping: 0.35, // deg of angle of attack per kt/s: damps the slow exchange of speed and height
  // landing gear: body offsets [fwd, right, down] m; k N/m; c N·s/m
  gear: {
    n: { at: [14.4, 0, 2.9], k: 1.3e6, c: 7.0e4, steer: true, brake: false },
    l: { at: [-1.2, -2.86, 3.0], k: 2.2e6, c: 1.75e5, steer: false, brake: true },
    r: { at: [-1.2, 2.86, 3.0], k: 2.2e6, c: 1.75e5, steer: false, brake: true },
  },
  strokeM: 0.45, bottomK: 10,
  tail: [-16.5, 0, -0.12], tailCompressedDeg: TAIL_DEG,
  crashBankDeg: 13,
  pod: [2.8, 4.83, 2.4], wingDownM: 1.3,
  eye: [15.9, -0.53, -1.0], // left seat
  nwsMaxDeg: 7, nwsFullBelowKt: 40, nwsZeroAboveKt: 130,
  rudderCn: 0.10, cnBeta: 0.12,
  tyre: { roll: 0.018, brakeDry: 0.55, brakeWet: 0.30, sideDry: 0.70, sideWet: 0.40, satDeg: 6 },
  autobrake: { OFF: 0, RTO: 1 }, // RTO = full pressure when the thrust is closed at rtoAboveKt or more
  rtoAboveKt: 90,
  groundLiftGain: 0.08,
  sinkBands: { smooth: 180, firm: 360, hard: 840 },
};
