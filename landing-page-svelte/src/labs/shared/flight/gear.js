// One landing-gear leg: spring-damper that only pushes, plus tyre friction (pure, no allocation).
// Earth axes: x east, y north, z up. Body offsets: [fwd, right, down] metres from the centre of gravity.
const DEG = 180 / Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/**
 * @typedef {{ h: number, pitch: number, bank: number, hdg: number, vx: number, vy: number, vz: number, q: number, p: number, r: number,
 *   steerDeg: number, brake: number, strokeM: number, bottomK: number, mu: {roll: number, brake: number, side: number, satDeg: number} }} LegContext
 *   angles in rad and rates in rad/s; h = height of the centre of gravity above the runway, m; brake 0…1
 * @typedef {{ fx: number, fy: number, fz: number, mPitch: number, mRoll: number, mYaw: number }} Accumulator
 *   earth-frame force (N) and moments (N·m): nose up, right wing down, nose right
 */

/**
 * Writes leg.c (vertical compression, m) and leg.load (N) and adds the leg's force and moments to `acc`.
 * @param {{c: number, load: number}} leg
 * @param {{at: number[], k: number, c: number, steer: boolean, brake: boolean}} def
 * @param {LegContext} ctx @param {Accumulator} acc
 */
export function legForce(leg, def, ctx, acc) {
  const sT = Math.sin(ctx.pitch), cT = Math.cos(ctx.pitch), sB = Math.sin(ctx.bank), cB = Math.cos(ctx.bank);
  const sH = Math.sin(ctx.hdg), cH = Math.cos(ctx.hdg);
  const F = def.at[0], R = def.at[1], D = def.at[2];
  // Offset from the centre of gravity: a along the heading, b to its right, z up.
  const b = R * cB - D * sB, u = -R * sB - D * cB; // right and up before pitching
  const a = F * cT - u * sT, z = F * sT + u * cT;
  const c = -(ctx.h + z);
  if (c <= 0) { leg.c = 0; leg.load = 0; return; }
  // Velocity of the contact point: v + ω × r, with q about the heading's right axis, p about the nose, r about down.
  const va = ctx.vx * sH + ctx.vy * cH, vb = ctx.vx * cH - ctx.vy * sH;
  const pa = -ctx.q * z - ctx.r * b + ctx.p * sT * b;
  const pb = ctx.r * a - ctx.p * (sT * a - cT * z);
  const pz = ctx.q * a - ctx.p * cT * b;
  const wa = va + pa, wb = vb + pb, wz = ctx.vz + pz;
  const spring = c <= ctx.strokeM ? def.k * c : def.k * (ctx.strokeM + (c - ctx.strokeM) * ctx.bottomK);
  const N = Math.max(0, spring - def.c * wz);
  leg.c = c; leg.load = N;
  if (N === 0) return;
  // Tyre: along and across the wheel (the nose wheel may be steered). Forces fade in over the last 0.2 m/s.
  const st = def.steer ? ctx.steerDeg / DEG : 0, cS = Math.cos(st), sS = Math.sin(st);
  const along = wa * cS + wb * sS, side = wb * cS - wa * sS, speed = Math.hypot(along, side);
  const fAlong = -clamp(along / 0.2, -1, 1) * (ctx.mu.roll + (def.brake ? ctx.mu.brake * ctx.brake : 0)) * N;
  const slip = Math.atan2(side, Math.abs(along)) * DEG;
  const fSide = -clamp(slip / ctx.mu.satDeg, -1, 1) * Math.min(1, speed) * ctx.mu.side * N;
  const fa = fAlong * cS - fSide * sS, fb = fAlong * sS + fSide * cS;
  acc.fx += fa * sH + fb * cH; acc.fy += fa * cH - fb * sH; acc.fz += N;
  const mb = a * N - z * fa; // about the heading's right axis (nose up)
  const ma = -(b * N - z * fb); // about the heading axis (right wing down)
  acc.mPitch += mb; acc.mYaw += a * fb - b * fa; acc.mRoll += ma * cT - (a * fb - b * fa) * sT;
}
