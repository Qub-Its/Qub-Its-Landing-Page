// Flight model of the C172 simulator against its reference numbers (plain node:assert). Run from landing-page-svelte/:
//   node scripts/check-c172.mjs
import assert from 'node:assert/strict';
import { createInitialState } from '../src/labs/c172/lib/schema.js';
import { applyScenario, SCENARIO_LIST, setCrosswind, WINDS } from '../src/labs/c172/lib/scenarios.js';
import { phys, refresh, setBrake, setFlaps, setRudder, setThrottle, setTrim, setYoke, stallSpeed, step, trimFor } from '../src/labs/c172/lib/sim.js';
import { BETA_MAX, FT, V, VS_BY_FLAP } from '../src/labs/c172/lib/aircraft.js';
import { mix } from '../src/labs/c172/audio/audio.js';

const DT = 1 / 60;
let passed = 0;
const failures = [];
function check(name, fn) {
  try { const v = fn(); passed++; console.log(`  ok   ${name}${v ? ` (${v})` : ''}`); } catch (e) { failures.push(name); console.log(`  FAIL ${name}\n       ${String(e.message).split('\n').join('\n       ')}`); }
}
const within = (v, lo, hi, what) => assert.ok(v >= lo && v <= hi, `${what}: ${v} not in ${lo}…${hi}`);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const at = (alt, ias, flaps = 0, vs = 0) => { const s = applyScenario(createInitialState(), 'cruise'); Object.assign(s, { alt, flapSel: flaps, flaps }); return trimFor(s, { ias, vs }); };
/** @param {(s: any) => boolean|void} each stops the run by returning true */
const run = (s, seconds, each) => { for (let i = 0; i < seconds / DT; i++) { if (each?.(s)) return true; step(s, DT); } return false; };

/** Pilot of the checks: path angle by yoke, with a slow integral that the trim wheel would take. */
const pilot = () => { let i = 0; return (s, fpa) => { const e = fpa - s.fpa; i = clamp(i + e * 0.1 * DT, -1, 1); setYoke(s, clamp(0.12 * e + i, -1, 1), clamp(-s.bank * 0.05, -1, 1)); }; };
const holdSpeed = (target) => { const fly = pilot(); let base = null; return (s) => { base ??= s.fpa; const e = s.ias - target; base = clamp(base + e * 0.12 * DT, -15, 15); fly(s, clamp(base + 0.5 * e, -20, 20)); }; };

function stall(flaps) {
  const s = at(3000, VS_BY_FLAP[flaps] + 18, flaps), fly = pilot();
  setThrottle(s, 0);
  let warn = 0, brk = 0;
  // About 1 kt/s: the path is lowered or raised to keep that deceleration.
  let fpa = 0, last = s.ias;
  run(s, 60, () => { const rate = (s.ias - last) / DT; last = s.ias; if (s.t > 0.5) fpa = clamp(fpa + (rate + 1) * 0.6 * DT, -9, 4); fly(s, fpa); if (s.stallWarn && !warn) warn = s.ias; if (s.stalled) { brk = s.ias; return true; } });
  return { warn, brk };
}
for (const flaps of [0, 30]) check(`power-off stall, flaps ${flaps}`, () => { const { brk } = stall(flaps); within(brk, VS_BY_FLAP[flaps] - 2, VS_BY_FLAP[flaps] + 2, 'break'); return `${brk.toFixed(1)} kt`; });
for (const flaps of [0, 30]) check(`stall warning comes first, flaps ${flaps}`, () => { const { warn, brk } = stall(flaps); within(warn - brk, 5, 10, 'lead'); return `${(warn - brk).toFixed(1)} kt`; });

function climb(alt, ias) {
  const s = at(alt, ias), fly = holdSpeed(ias);
  setThrottle(s, 1); run(s, 40, fly);
  const a0 = s.alt, t0 = s.t; let d = 0;
  run(s, 20, () => { fly(s); d += s.gs * 0.514444 * DT; });
  within(s.ias, ias - 1.5, ias + 1.5, 'speed held');
  return { rate: ((s.alt - a0) / (s.t - t0)) * 60, angle: Math.atan2((s.alt - a0) * FT, d) * 57.3 };
}
check('climb at 74 kt', () => { const c = climb(200, V.y); within(c.rate, 670, 790, 'ft/min'); return `${c.rate.toFixed(0)} ft/min`; });
check('62 kt climbs steeper but slower', () => { const a = climb(200, V.x), b = climb(200, V.y); assert.ok(a.angle > b.angle && a.rate < b.rate, JSON.stringify([a, b])); return `${a.angle.toFixed(2)}° / ${a.rate.toFixed(0)} against ${b.angle.toFixed(2)}° / ${b.rate.toFixed(0)}`; });
function topSpeed(alt) { const s = at(alt, 110), fly = pilot(); setThrottle(s, 1); run(s, 120, () => fly(s, clamp((alt - s.alt) * 0.02, -2, 2))); return s; }
check('maximum level speed at sea level', () => { const s = topSpeed(500); within(s.ias, 122, 130, 'KIAS'); within(s.rpm, 2600, 2700, 'rpm'); return `${s.ias.toFixed(1)} KIAS`; });
check('maximum level speed at 8,500 ft', () => { const s = topSpeed(8500); within(s.tas, 118, 130, 'KTAS'); return `${s.tas.toFixed(1)} KTAS`; });
function glide(ias) { const s = at(5000, ias, 0, -700), fly = holdSpeed(ias); setThrottle(s, 0); run(s, 40, fly); const a0 = s.alt; let d = 0; run(s, 40, () => { fly(s); d += s.gs * 0.514444 * DT; }); return d / ((a0 - s.alt) * FT); }
check('glide at 68 kt', () => { const r = glide(V.glide); within(r, 8.3, 9.7, 'ratio'); return `${r.toFixed(2)}:1`; });
check('best glide speed', () => { let best = 0, v = 0; for (let k = 54; k <= 90; k += 2) { const r = glide(k); if (r > best) { best = r; v = k; } } within(v, 64, 72, 'KIAS'); return `${v} kt`; });
check('service ceiling', () => { let alt = 9000; while (alt < 18000 && climb(alt, V.y).rate > 100) alt += 250; within(alt, 12500, 15500, 'ft'); return `${alt} ft`; });

check('takeoff, flaps 10°', () => {
  const s = applyScenario(createInitialState(), 'runway'); setFlaps(s, 10); s.flaps = 10; setThrottle(s, 1);
  const x0 = s.x; let off = 0, vOff = 0; const fly = pilot();
  assert.ok(run(s, 90, () => { if (s.onGround) setYoke(s, s.ias < 43 ? 0 : s.pitch < 10.4 ? 0.85 : 0.05, 0); else { if (!off) { off = s.x - x0; vOff = s.ias; } fly(s, clamp((s.ias - 50) * 1.2, 0, 8)); } return s.agl >= 50; }), 'never reached 50 ft');
  within(vOff, 49, 54, 'lift-off speed'); within(off / FT, 800, 1150, 'roll, ft'); within((s.x - x0) / FT, 1350, 1950, 'to 50 ft');
  return `${(off / FT).toFixed(0)} ft at ${vOff.toFixed(0)} kt, 50 ft at ${((s.x - x0) / FT).toFixed(0)} ft`;
});
check('landing roll from 61 kt, flaps 30°, full brakes', () => {
  const s = applyScenario(createInitialState(), 'runway'); Object.assign(s, { x: 300, ias: 61, flapSel: 30, flaps: 30 }); refresh(s); setBrake(s, 1);
  run(s, 30, () => s.gs < 0.2); within((s.x - 300) / FT, 480, 700, 'ft'); return `${((s.x - 300) / FT).toFixed(0)} ft`;
});
check('brakes hold it, and it never rolls backwards', () => { const s = applyScenario(createInitialState(), 'runway'); setBrake(s, 1); run(s, 10); assert.equal(s.x, 30); s.wind = { dir: 90, kt: 15 }; run(s, 10); assert.equal(s.x, 30); within(s.ias, 14, 16, 'headwind on the airspeed indicator'); });

check('cruise, hands off for 120 s', () => { const s = applyScenario(createInitialState(), 'cruise'); let a = 0, v = 0; run(s, 120, () => { a = Math.max(a, Math.abs(s.alt - 3000)); v = Math.max(v, Math.abs(s.ias - 100)); }); within(a, 0, 100, 'ft'); within(v, 0, 5, 'kt'); return `±${a.toFixed(1)} ft, ±${v.toFixed(1)} kt`; });
check('a disturbance dies away (phugoid)', () => { const s = applyScenario(createInitialState(), 'cruise'); s.ias = 115; refresh(s); run(s, 60); let worst = 0; run(s, 40, () => { worst = Math.max(worst, Math.abs(s.ias - 100)); }); within(worst, 0, 7.5, 'kt after 60 s'); return `±${worst.toFixed(1)} kt after 60 s`; });
check('less power, same trim: it descends at the same speed', () => {
  const s = applyScenario(createInitialState(), 'cruise'), rpm = s.rpm; let th = s.throttle;
  run(s, 30, () => { th -= s.rpm > rpm - 300 ? 0.05 * DT : 0; setThrottle(s, th); }); run(s, 60);
  let v = 0, vs = 0, n = 0; run(s, 30, () => { v += s.ias; vs += s.vs; n++; });
  assert.ok(vs / n < -200, `V/S ${vs / n}`); within(v / n, 95, 105, 'IAS'); return `${(vs / n).toFixed(0)} ft/min at ${(v / n).toFixed(1)} kt`;
});
check('more power, same trim: it climbs at the same speed', () => { const s = applyScenario(createInitialState(), 'cruise'); setThrottle(s, s.throttle + 0.2); run(s, 90); let v = 0, n = 0; const a0 = s.alt; run(s, 30, () => { v += s.ias; n++; }); assert.ok(s.alt > a0 + 50); within(v / n, 95, 105, 'IAS'); });

function bankAt(deg, pull) { const s = applyScenario(createInitialState(), 'cruise'), fly = pilot(); setThrottle(s, 0.8); let rate = 0; const a0 = s.alt; run(s, 20, () => { if (pull) fly(s, clamp((a0 - s.alt) * 0.03, -3, 3)); setYoke(s, s.yoke.pitch, clamp((deg - s.bank) * 0.06, -1, 1)); rate = s.turnRate; }); return { s, rate, lost: a0 - s.alt }; }
check('30° of bank at 100 kt', () => {
  const s = at(3000, 100); s.bank = 30; s.aoa = -2 + (s.aoa + 2) / Math.cos(30 / 57.2958); refresh(s); const tas = s.tas; within(s.turnRate * (tas / 100), 5.9, 6.7, '°/s at 100 kt true');
  assert.ok(bankAt(30, false).lost > 100, 'without pulling it must lose altitude'); within(Math.abs(bankAt(30, true).lost), 0, 60, 'ft with back pressure'); return `${s.turnRate.toFixed(2)}°/s at ${tas.toFixed(0)} KTAS`;
});
check('45° of bank raises the stall speed by 19 %', () => { const { s } = bankAt(45, true); within(stallSpeed(s) / V.s1, 1.16, 1.22, 'factor'); });
check('flaps from 0 to 30° at 70 kt, hands off', () => { const s = at(3000, 70); setFlaps(s, 30); let stalled = false; run(s, 120, () => { stalled ||= s.stalled; }); assert.ok(!stalled, 'it stalled'); within(s.ias, 45, 68, 'slower'); return `${s.ias.toFixed(1)} kt`; });
check('full back yoke stalls it from a normal trim, and releasing it recovers', () => {
  for (const f of [0, 30]) { const s = at(3000, 65, f); setThrottle(s, 0); setYoke(s, 1, 0); assert.ok(run(s, 20, () => s.stalled), `no stall with flaps ${f}`); setYoke(s, -0.3, 0); setThrottle(s, 1); run(s, 4); setYoke(s, 0, 0); assert.ok(!s.stalled); run(s, 20); assert.ok(!s.stalled && s.alt > 2300, `${s.alt}`); }
});
check('stalled with the ball to the right, the left wing drops', () => { const s = at(3000, 60); s.autoRudder = false; setThrottle(s, 0); setRudder(s, -1); setYoke(s, 1, 0); run(s, 20, () => s.stalled); assert.ok(s.slip > 0.2); const b = s.bank; run(s, 1); assert.ok(s.bank < b - 5, `${b} → ${s.bank}`); });
check('left-turning tendency without rudder', () => { const s = applyScenario(createInitialState(), 'runway'); s.autoRudder = false; setThrottle(s, 1); run(s, 6); assert.ok(s.hdg < 89 && s.slip > 0, `${s.hdg}`); });
check('wind on the nose', () => { const s = applyScenario(createInitialState(), 'cruise'); s.wind = { dir: 90, kt: 20 }; run(s, 5); within(s.tas - s.gs, 19, 21, 'kt'); within(s.track, 89, 91, 'track'); });

check('right pedal: the nose goes right at once, the path bends slowly', () => {
  const s = at(3000, 70); s.autoRudder = false; setRudder(s, 0); run(s, 3); const h = s.hdg, tr = s.track; setRudder(s, 0.8); run(s, 1.5);
  within(s.hdg - h, 7, 16, 'nose'); within(s.track - tr, 0, 4, 'path'); assert.ok(s.slip < -0.6, 'the ball goes left'); return `nose ${(s.hdg - h).toFixed(1)}°, path ${(s.track - tr).toFixed(1)}°`;
});
check('a slip comes down steeper at the same speed', () => {
  const sink = (ball) => { const s = at(4000, V.glide, 0, -700), fly = holdSpeed(V.glide); s.autoRudder = false; setThrottle(s, 0); let a0 = 0; run(s, 50, () => { fly(s); setRudder(s, s.rudder - (ball - s.slip) * 0.05); setYoke(s, s.yoke.pitch, clamp((ball * 8 - s.bank) * 0.05, -1, 1)); if (s.t < 25) a0 = s.alt; }); return ((a0 - s.alt) / 25) * 60; };
  const clean = sink(0), slip = sink(-0.9); within(slip / clean, 1.2, 1.8, 'ratio'); return `${clean.toFixed(0)} against ${slip.toFixed(0)} ft/min`;
});
check('every wind: the final starts crabbed into it, with the path on the runway', () => { for (const w of WINDS) { const s = setCrosswind(applyScenario(createInitialState(), 'final'), w.cross); run(s, 20); within(s.track, 89.5, 90.5, w.id); assert.equal(Math.sign(Math.round(s.hdg - 90)), Math.sign(w.cross)); within(Math.abs(s.hdg - 90), Math.abs(w.cross) * 0.7, Math.abs(w.cross) * 1, `${w.id}: crab`); } });
check('full pedal holds the nose straight in 15 kt across at 65 kt', () => within(Math.sin((BETA_MAX * Math.PI) / 180) * 65, 14.5, 17, 'kt'));
check('on the ground the nose turns into the wind and the upwind wing rises', () => {
  for (const cross of [-12, 12]) { const s = setCrosswind(applyScenario(createInitialState(), 'runway'), cross); assert.equal(s.gs, 0); s.autoRudder = false; Object.assign(s, { ias: 40 }); refresh(s); run(s, 1); assert.equal(Math.sign(s.hdg - 90), Math.sign(cross)); assert.equal(Math.sign(s.bank), -Math.sign(cross)); setYoke(s, 0, Math.sign(cross)); run(s, 1.5); within(Math.abs(s.bank), 0, 0.1, 'bank with aileron into the wind'); }
});
check('a stopped aeroplane stays put in any wind', () => { for (const w of WINDS) { const s = setCrosswind(applyScenario(createInitialState(), 'runway'), w.cross); run(s, 10); within(Math.abs(s.y), 0, 0.01, 'm'); within(Math.abs(s.hdg - 90), 0, 0.01, 'deg'); } });
check('a crabbed touchdown slides, then follows its wheels', () => {
  const s = setCrosswind(at(60, 60, 30, -200), -12); Object.assign(s, { x: 400, y: 0, alt: 45.5 }); refresh(s); s.aoa += 3; run(s, 5, () => s.onGround);
  assert.ok(s.touchdown.drift > 9, `drift ${s.touchdown.drift}`); within(s.track, 88, 92, 'no jump of the path'); const h = s.hdg; run(s, 2); assert.ok(s.hdg > h + 4, 'the nose swings to the path'); within(Math.abs(s.track - s.hdg), 0, 1, 'no more sliding');
});
check('lift-off in a crosswind does not jump sideways', () => { const s = setCrosswind(applyScenario(createInitialState(), 'runway'), 12); s.ias = 60; refresh(s); setThrottle(s, 1); setYoke(s, 0.6, 0); let last = null; run(s, 6, () => { if (last !== null) within(Math.abs(s.track - last), 0, 0.5, 'path per step'); last = s.track; }); assert.ok(!s.onGround); });
check('sound: louder with power, horn only when stalling in the air, silent wheels in the air', () => {
  const s = at(3000, 90), of = (o) => mix({ ...s, ...o }, /** @type {any} */ ({}));
  assert.ok(of({ throttle: 1, rpm: 2600 }).engine > 1.5 * of({ throttle: 0, rpm: 900 }).engine); assert.equal(of({ rpm: 2400 }).engineHz, 80); assert.equal(of({}).horn, 0); assert.equal(of({}).roll, 0); assert.ok(of({ stallWarn: true }).horn > 0 && of({ stallWarn: true, onGround: true }).horn === 0); assert.ok(of({ flapSel: 30 }).flaps > 0);
  for (const v of Object.values(of({ ias: 200, rpm: 2700, throttle: 1, slip: 1, onGround: true, gs: 200 }))) assert.ok(Number.isFinite(v));
});

const HANDS_OFF = { runway: 1, cruise: 1, final: 1, downwind: 1 };
for (const { id } of SCENARIO_LIST) check(`scenario ${id} starts steady`, () => {
  assert.ok(HANDS_OFF[id]); const s = applyScenario(createInitialState(), id), vs0 = s.vs, v0 = s.ias;
  run(s, 10, () => { within(Math.abs(s.vs - vs0), 0, 150, 'V/S change'); within(Math.abs(s.ias - v0), 0, 3, 'IAS change'); }); if (id !== 'final') within(Math.abs(vs0), 0, 20, 'V/S');
});
check('10 minutes of random inputs stay finite', () => {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const s = applyScenario(createInitialState(), 'cruise');
  for (let k = 0; k < 600; k++) {
    if (s.crashed || s.onGround) applyScenario(s, 'cruise');
    s.autoRudder = rnd() > 0; setYoke(s, rnd(), rnd()); setThrottle(s, rnd()); setTrim(s, rnd()); setRudder(s, rnd()); setFlaps(s, [0, 10, 20, 30][Math.floor((rnd() + 1) * 2)]);
    run(s, 1, () => { for (const [n, v] of Object.entries(s)) if (typeof v === 'number') assert.ok(Number.isFinite(v), n); within(s.ias, 0, 200.01, 'IAS'); within(s.bank, -80, 80, 'bank'); });
  }
});
check('paused or crashed, nothing moves', () => { for (const o of [{ paused: true }, { crashed: 'hard' }]) { const s = Object.assign(applyScenario(createInitialState(), 'cruise'), o), was = structuredClone(s); run(s, 1); assert.deepEqual(s, was); } });
check('touchdown kinds', () => {
  const land = (vs, pitchUp, x = 400, y = 0) => { const s = at(60, 60, 30, -vs); Object.assign(s, { x, y, alt: 45.5 }); s.fpa -= 0; refresh(s); if (pitchUp) { s.aoa += pitchUp; } run(s, 0.4); return s; };
  assert.equal(land(100, 0).touchdown?.kind, 'smooth'); assert.equal(land(700, 6).crashed, 'hard'); assert.equal(land(300, 0).crashed, 'nose'); assert.equal(land(100, 0, 400, 60).crashed, 'off'); assert.equal(land(900, 6, 400, 60).crashed, 'hard');
});
check('step() is cheap', () => { const s = applyScenario(createInitialState(), 'cruise'); const n = 60000, t0 = performance.now(); for (let i = 0; i < n; i++) step(s, DT); const ms = (performance.now() - t0) / n; assert.ok(ms < 0.05, `${ms} ms`); assert.ok(phys.liftN(s) > 0); return `${(ms * 1000).toFixed(1)} µs`; });

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);
