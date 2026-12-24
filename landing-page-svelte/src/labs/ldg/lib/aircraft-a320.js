// A320-type constants for the landing simulator: the only place where the aircraft's numbers live.
// Confidence and sources: docs/superpowers/specs/2026-12-24-landing-simulator-design.md, section 2.
export const G = 9.80665, RHO0 = 1.225, KT = 0.514444, FT = 0.3048, MS_TO_FPM = 196.8504;
export const FLAPS = ['0', '1', '2', '3', 'FULL'];
export const AC = {
  id: 'a320', flaps: FLAPS, massKg: 64000, wingM2: 122.4, spanM: 33.9,
  Ixx: 1.28e6, Iyy: 3.78e6, Izz: 4.88e6, // kg·m²
  clAlpha: 0.09, // per degree
  alpha0: { '0': -1.5, '1': -5.5, '2': -8.5, '3': -10.5, FULL: -12.4 }, // deg
  vls: { '0': 180, '1': 155, '2': 145, '3': 139, FULL: 134 }, // kt at 64 t
  vfe: { '0': 350, '1': 230, '2': 200, '3': 185, FULL: 177 }, // kt
  cd0: 0.022, cdFlap: { '0': 0, '1': 0.012, '2': 0.030, '3': 0.045, FULL: 0.066 }, cdGear: 0.020, cdSpoiler: 0.060, kInduced: 0.0447,
  cyBeta: -0.9, // per radian
  spoilerLiftLoss: 0.6, // share of lift removed at full ground spoilers
  thrustMaxN: 236000, thrustLapseMs: 400, thrustSigmaExp: 0, idleFlight: 0.055, idleGround: 0.04, // thrust = max·thr·(1 − V/lapse)·σ^exp
  spoolTau: 1.8, spoolTauLow: 3.5, spoolLowBelow: 0.2, // s; slower from idle
  reverseMax: 0.38, reverseDeployS: 1.5, // share of thrustMaxN at full reverse
  flapStepS: 6, gearTravelS: 10, spoilerTravelS: 0.8, brakeLagS: 0.3,
  // pitch / roll / yaw response
  tauQ: 0.3, tauP: 0.25, tauR: 0.5, tauBeta: 1.2, betaMaxDeg: 15,
  rollRate: 15, bankHold: 33, bankMax: 67, // deg/s, deg
  nzUp: 1.5, nzDown: 1.0, nzMaxFlaps: 2.0, // load-factor change at full stick; limit with flaps out
  pathHold: 0.5, // 1/s: how fast the normal law corrects the flight path it holds
  flareRate: 5, groundPitchRate: 3, groundQbarRef: 2500, // deg/s at full stick; Pa
  flareBiasFromFt: 30, flareArmFt: 50, flareBiasTargetDeg: -2, flareBiasS: 8,
  // landing gear: body offsets [fwd, right, down] m; k N/m; c N·s/m
  gear: {
    n: { at: [12.09, 0, 2.49], k: 1.46e6, c: 7.3e4, steer: true, brake: false },
    l: { at: [-1.2, -3.67, 2.59], k: 2.19e6, c: 1.75e5, steer: false, brake: true },
    r: { at: [-1.2, 3.67, 2.59], k: 2.19e6, c: 1.75e5, steer: false, brake: true },
  },
  strokeM: 0.45, bottomK: 10, // beyond the stroke the spring is 10× stiffer
  tail: [-15.2, 0, -0.76], tailCompressedDeg: 11.7, // touches at 13.5° (gear extended) and 11.7° (0.45 m compressed)
  crashBankDeg: 14, // at a contact: an engine or the wing tip would hit the ground
  pod: [2.5, 5.75, 2.0], // lowest part with the gear up: rear of an engine, one on each side
  wingDownM: 1.2, // wing reference below the centre of gravity (ground effect)
  eye: [14.55, -0.53, -1.25], // left seat
  nwsMaxDeg: 6, nwsFullBelowKt: 40, nwsZeroAboveKt: 130,
  rudderCn: 0.10, cnBeta: 0.12, // ground yaw: per unit rudder, per radian
  tyre: { roll: 0.02, brakeDry: 0.55, brakeWet: 0.30, sideDry: 0.70, sideWet: 0.40, satDeg: 6 },
  autobrake: { OFF: 0, LO: 2.0, MED: 3.0 }, // m/s²; starts 2 s after the spoilers
  groundLiftGain: 0.08,
  /** Touchdown sink bands, ft/min: up to each value; above `hard` the run ends as a crash. */
  sinkBands: { smooth: 180, firm: 360, hard: 840 },
};
export const SINK_BANDS = AC.sinkBands;
