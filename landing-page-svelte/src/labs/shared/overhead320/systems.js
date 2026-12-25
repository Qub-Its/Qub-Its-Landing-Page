// What the A320 overhead does: positions of the controls, and the rules that light the legends (pure). Simplified: nothing
// fails, waits are shortened, and it never touches the flight model. Rules and sources: the design document of 2026-12-25.
import { createControls } from '../overhead/controls.js';
import { isMomentary } from '../overhead/panel.js';
import { BY_ID, CONTROLS, LAMPS } from './panel.js';

/** @typedef {{ onGround: boolean, alt: number, gear: number, engines: [boolean, boolean], groundPower: boolean }} Context  what the aircraft around the panel is doing; its engines are started on the pedestal, not here */
/** @typedef {'off'|'dim'|'bright'} Lamp */
/** @typedef {'cold'|'beforeStart'|'flight'} Preset */

/** Shortened waits, seconds, except the test of the flight control computers, which is the real one. In the aircraft the APU takes about a minute and an alignment several. */
export const WAIT = { valve: 1.5, computers: 8, apuStart: 5, apuStop: 3, align: 8, onBat: 3, bottle: 2, emerGen: 3, outflow: 20 };

const LEFT_ON = ['pumpG', 'pumpY', 'gen1', 'gen2', 'apuGen', 'commercial', 'galy', 'pack1', 'pack2', 'bleed1', 'bleed2', 'hotAir', 'gen1Line', 'terr', 'gpwsSys', 'gsMode', 'flapMode', 'cabFans', 'cargoHot', 'cargoIso', 'ir1', 'ir2', 'ir3', 'adr1', 'adr2', 'adr3', 'elac1', 'elac2', 'sec1', 'sec2', 'sec3', 'fac1', 'fac2'];
/** Everything off, with the push buttons where the crew finds them. */
const COLD = { ...Object.fromEntries(CONTROLS.map((c) => [c.id, c.kind === 'dial' ? 0 : isMomentary(c) ? 'out' : c.guard ?? (c.positions?.includes('·') ? '·' : c.positions?.includes('OFF') ? 'OFF' : c.positions?.[0])])), ...Object.fromEntries(LEFT_ON.map((id) => [id, BY_ID[id].positions?.[1]])),
  ptu: 'AUTO', busTie: 'AUTO', tempC: 24, tempF: 24, tempA: 24, cargoTemp: 15, packFlow: 'NORM', xbleed: 'AUTO', evacSel: 'CAPT & PURS', annLt: 'BRT', audioSw: 'NORM', elt: 'ARMED', adirsData: 'PPOS', adirsSys: 'OFF', landL: 'RETRACT', landR: 'RETRACT' };
const PUMPS = Object.fromEntries(['tkL1', 'tkL2', 'tkC1', 'tkC2', 'tkR1', 'tkR2'].map((id) => [id, 'ON']));
/** APU running and supplying, boarding finished. */
const BEFORE = { ...COLD, ...PUMPS, bat1: 'AUTO', bat2: 'AUTO', irs1: 'NAV', irs2: 'NAV', irs3: 'NAV', crewOxy: 'ON', apuMaster: 'ON', apuBleed: 'ON', beacon: 'ON', nav: '1', strobe: 'AUTO', belts: 'ON', smoke: 'ON', emerExit: 'ARM' };
/** Common settings in flight; anti-ice and lights depend on the day and the airline. */
const FLIGHT = { ...BEFORE, apuMaster: 'OFF', apuBleed: 'OFF', strobe: 'ON', landL: 'ON', landR: 'ON', rwyTurn: 'ON', nose: 'T.O.', smoke: 'AUTO' };
export const PRESETS = /** @type {Record<Preset, Record<string, string|number>>} */ (/** @type {any} */ ({ cold: COLD, beforeStart: BEFORE, flight: FLIGHT }));

/** @param {Preset} [preset] */
export function createOverhead(preset = 'flight') {
  const run = preset === 'flight', live = preset !== 'cold';
  return {
    t: 0, sw: { ...PRESETS[preset] }, guards: /** @type {Record<string, boolean>} */ (Object.fromEntries(CONTROLS.filter((c) => c.guard).map((c) => [c.id, false]))),
    ctx: /** @type {Context} */ ({ onGround: true, alt: 0, gear: 1, engines: [run, run], groundPower: !run }),
    apu: { state: /** @type {'off'|'starting'|'running'|'stopping'} */ (preset === 'beforeStart' ? 'running' : 'off'), at: 0 },
    /** Engines stopped with their FIRE button, and generator drives taken off: neither comes back. */ stopped: [false, false], cut: [false, false],
    /** Extinguisher bottles already used, and when each one is empty. */ bottles: /** @type {Record<string, number>} */ ({}),
    /** When the electrical power came, or null without it. */ poweredAt: /** @type {number|null} */ (live ? -100 : null), /** When both AC buses were lost. */ lostAt: /** @type {number|null} */ (null),
    /** When the last movement of each valve ends. */ until: /** @type {Record<string, number>} */ ({}), /** When the X FEED valve arrives, and where. */ xfeedOpen: false,
    /** Inertial units: when the alignment ends, or null while off. */ align: /** @type {(number|null)[]} */ (live ? [0, 0, 0] : [null, null, null]),
    /** Passenger masks dropped; ram air turbine out. */ oxygen: false, rat: false, /** Evacuation horn of the cockpit silenced. */ hush: false,
    outflow: 1, /** A light shown on purpose, from its explanation. */ show: /** @type {string|null} */ (null),
  };
}
/** @typedef {ReturnType<typeof createOverhead>} Overhead */

/** Whether an engine is turning. @param {Overhead} s @param {number} n 0 or 1 */
export const running = (s, n) => s.ctx.engines[n] && !s.stopped[n];
const popped = (/** @type {Overhead} */ s, /** @type {number} */ n) => s.sw[`fire${n + 1}`] === 'OUT';
/** What feeds the aircraft now. Engine generators first, then external power, then the APU. @param {Overhead} s */
export function power(s) {
  const { sw, ctx } = s, gen = [0, 1].map((n) => running(s, n) && sw[`gen${n + 1}`] === 'ON' && !s.cut[n] && !popped(s, n) && !(n === 0 && sw.gen1Line === 'OFF'));
  const ext = ctx.groundPower && ctx.onGround && sw.extPwr === 'ON', apu = s.apu.state === 'running' && sw.apuGen === 'ON' && sw.fireApu === 'IN', tie = sw.busTie === 'AUTO';
  const from = [0, 1].map((n) => (gen[n] ? `gen${n + 1}` : !tie ? null : ext ? 'ext' : apu ? 'apu' : gen[1 - n] ? `gen${2 - n}` : null)), bus = from.map((f) => f !== null), ac = bus[0] || bus[1];
  const battery = sw.bat1 === 'AUTO' || sw.bat2 === 'AUTO', emer = !ac && s.rat && !ctx.onGround && s.lostAt !== null && s.t - s.lostAt >= WAIT.emerGen;
  return { gen, from, bus, ac, battery, emer, ess: emer || (sw.acEss === 'ALTN' ? bus[1] : ac), dc: ac || battery || emer };
}
/** The valve between the left and the right air ducts. @param {Overhead} s */
export const xbleedOpen = (s) => s.sw.xbleed === 'OPEN' || (s.sw.xbleed === 'AUTO' && apuAir(s));
const apuAir = (/** @type {Overhead} */ s) => s.sw.apuBleed === 'ON' && s.apu.state === 'running' && s.sw.fireApu === 'IN';
/** Whether there is air in the left and in the right duct. @param {Overhead} s */
export function air(s) {
  const own = [0, 1].map((n) => running(s, n) && s.sw[`bleed${n + 1}`] === 'ON' && !popped(s, n)), l = own[0] || apuAir(s);
  return xbleedOpen(s) ? [l || own[1], l || own[1]] : [l, own[1]];
}
/** Whether each hydraulic system has pressure. @param {Overhead} s */
export function hydraulics(s, p = power(s)) {
  const { sw, ctx } = s, one = running(s, 0) || running(s, 1), g0 = sw.pumpG === 'ON' && running(s, 0), y0 = (sw.pumpY === 'ON' && running(s, 1)) || (sw.pumpYE === 'ON' && p.ac), ptu = sw.ptu === 'AUTO' && (one || p.ac);
  const wanted = !ctx.onGround || one || sw.blueOvrd === 'ON', blue = (sw.pumpB === 'AUTO' && p.ac && wanted) || (s.rat && !ctx.onGround);
  return { green: g0 || (ptu && y0), yellow: y0 || (ptu && g0), blue, wanted };
}

/** Legends that depend on a failure, or on something that this panel does not do: they stay out. */
export const NEVER = ['ir1Fault', 'ir2Fault', 'ir3Fault', 'adr1Fault', 'adr2Fault', 'adr3Fault', 'gen1LineSmoke', 'terrFault', 'gpwsSysFault', 'ptuFault', 'modeSelFault', 'galyFault', 'bat1Fault', 'bat2Fault', 'idg1Fault', 'idg2Fault', 'apuGenFault', 'hotAirFault', 'pack1Fault', 'pack2Fault', 'bleed1Fault', 'bleed2Fault', 'apuBleedFault', 'pressModeFault', 'apuMasterFault', 'cargoHotFault', 'cargoIsoFault', 'blowerFault', 'extractFault', 'oxyResetWhite'];

/** @param {Overhead} s @returns {Record<string, Lamp>} */
export function lights(s) {
  const out = /** @type {Record<string, Lamp>} */ ({}), p = power(s), { sw, ctx } = s;
  for (const l of LAMPS) out[l.id] = 'off';
  if (s.show && s.show in out) out[s.show] = 'bright';
  if (!p.dc) return out;
  const lit = /** @type {Lamp} */ (sw.annLt === 'DIM' ? 'dim' : 'bright');
  if (sw.annLt === 'TEST') { for (const l of LAMPS) out[l.id] = 'bright'; return out; }
  const on = (/** @type {string} */ id, /** @type {any} */ yes) => { if (yes) out[id] = lit; }, moving = (/** @type {string} */ id) => (s.until[id] ?? -1) > s.t, flash = s.t % 1 < 0.6;
  // White: not in its normal position. The legend says OFF, ON, MAN, ALTN or OVRD.
  for (const c of CONTROLS) if (c.kind === 'korry' && c.latch) for (const l of c.legends ?? []) if (l && l.color !== 'amber' && l.color !== 'red' && l.color !== 'green') on(l.id, l.label === sw[c.id]);
  // Air data and inertial units.
  const units = [1, 2, 3].map((n) => sw[`irs${n}`] !== 'OFF'); on('onBat', units.some((u) => u) && (!p.ac || moving('onBat')));
  // Flight control computers: they test themselves when the power comes.
  for (const id of ['elac1', 'sec1', 'fac1', 'elac2', 'sec2', 'sec3', 'fac2']) on(`${id}Fault`, sw[id] === 'ON' && s.t - (s.poweredAt ?? s.t) < WAIT.computers);
  // Emergencies.
  on('evacEvac', sw.evac === 'ON' && flash); on('emerFault', !p.ac && !p.emer); on('passOxy', s.oxygen);
  if (sw.callEmer === 'ON') { out.callEmerOn = 'off'; on('callEmerOn', flash); on('callEmerCall', flash); }
  // Fire: the button arms the bottles; each one says when it is empty.
  for (const [key, test, agents] of /** @type {[string, string, string[]][]} */ ([['fire1', 'test1', ['agent11', 'agent12']], ['fireApu', 'testApu', ['agentApu']], ['fire2', 'test2', ['agent21', 'agent22']]])) {
    const t = sw[test] === 'in'; on(`${key}Fire`, t); for (const a of agents) { on(`${a}Squib`, t || sw[key] === 'OUT'); on(`${a}Disch`, t || (s.bottles[a] ?? Infinity) <= s.t); }
  }
  const smoke = sw.cargoTest === 'in'; for (const k of ['Fwd', 'Aft']) { on(`smoke${k}`, smoke); on(`cargo${k}Disch`, smoke || (s.bottles[`cargo${k}`] ?? Infinity) <= s.t); }
  // Hydraulics: low pressure of a pump that should be giving it. On the ground with its engine stopped it does not count.
  const h = hydraulics(s, p), idle = ctx.onGround && !running(s, 0) && !running(s, 1);
  on('pumpGFault', sw.pumpG === 'ON' && !running(s, 0) && !ctx.onGround); on('pumpYFault', sw.pumpY === 'ON' && !running(s, 1) && !ctx.onGround);
  on('pumpBFault', sw.pumpB === 'AUTO' && h.wanted && !p.ac && !idle); on('pumpYEFault', sw.pumpYE === 'ON' && !p.ac && !idle);
  // Fuel.
  for (const id of Object.keys(PUMPS)) on(`${id}Fault`, sw[id] === 'ON' && !p.ac); on('xfeedOpen', s.xfeedOpen);
  // Electrical.
  on('acEssFault', !p.ess); on('extPwrAvail', ctx.groundPower && ctx.onGround && sw.extPwr === 'OFF');
  for (const n of [1, 2]) on(`gen${n}Fault`, sw[`gen${n}`] === 'ON' && !p.gen[n - 1]);
  // Anti-ice valves: amber while they are not where the button says, or without air.
  for (const n of [1, 2]) on(`engIce${n}Fault`, moving(`engIce${n}`)); on('wingIceFault', moving('wingIce') || (sw.wingIce === 'ON' && !air(s).every(Boolean)));
  // APU and the rest.
  on('apuStartBlue', s.apu.state === 'starting'); on('apuStartAvail', s.apu.state === 'running' && sw.apuMaster === 'ON');
  on('emerOff', sw.emerExit === 'OFF'); on('eltLight', sw.elt === 'ON' || sw.elt === 'RESET/TEST'); on('apuTestOk', sw.apuTest === 'in' && sw.apuMaster === 'ON'); on('apuTestOn', sw.apuTest === 'in'); on('oxyResetOn', sw.oxyReset === 'in');
  return out;
}

/** Numbers for the displays. @param {Overhead} s */
export function gauges(s) {
  const p = power(s), { sw } = s, n = Number(sw.adirsSys), at = n ? s.align[n - 1] : null, volts = p.ac ? 28 : p.battery ? 25.4 : 26.2;
  const data = { TEST: '88888888', 'TK/GS': '070  000', PPOS: 'N1000 W08413', WIND: '---  ---', HDG: '070', STS: at !== null && at > s.t ? 'ALIGN' : 'NAV' };
  return { lit: p.dc, volts1: volts, volts2: volts - 0.1, adirs: p.dc && at !== null ? (sw.adirsData === 'TEST' ? data.TEST : at > s.t ? 'ALIGN' : data[/** @type {keyof typeof data} */ (sw.adirsData)]) : '', outflow: s.outflow, radio: p.ess || p.dc };
}

// ---------------------------------------------------------------- Moving the controls
export const { guard, move, release, sprung, towards } = createControls(BY_ID, set, settle);

/** Applies a position and what follows from it. @param {Overhead} s @param {string} id @param {string} to */
function set(s, id, to) {
  const n = id.endsWith('2') ? 1 : 0, pressed = to === 'in';
  s.sw[id] = to;
  if (['xfeed', 'wingIce', 'engIce1', 'engIce2'].includes(id)) s.until[id] = s.t + WAIT.valve;
  else if (id === 'fire1' || id === 'fire2') { if (to === 'OUT' && s.ctx.engines[n]) s.stopped[n] = true; }
  else if (id === 'fireApu') { if (to === 'OUT' && s.apu.state !== 'off') s.apu = { state: 'stopping', at: s.t + WAIT.apuStop }; }
  else if (/^agent/.test(id)) { const of = id === 'agentApu' ? 'fireApu' : `fire${id[5]}`; if (pressed && s.sw[of] === 'OUT' && power(s).dc) s.bottles[id] ??= s.t + WAIT.bottle; }
  else if (id === 'cargoFwd' || id === 'cargoAft') { if (pressed && power(s).dc) s.bottles[id] ??= s.t + WAIT.bottle; }
  else if (id === 'idg1' || id === 'idg2') { if (pressed && running(s, n)) s.cut[n] = true; }
  else if (id === 'rat' || id === 'manOn') { if (pressed) s.rat = true; }
  else if (id === 'maskOn') { if (pressed && power(s).dc) s.oxygen = true; }
  else if (id === 'oxyReset') { if (pressed) s.oxygen = false; }
  else if (id === 'evac') s.hush = false; else if (id === 'hornOff') { if (pressed) s.hush = true; }
  else if (id === 'apuMaster') { if (to === 'OFF' && s.apu.state !== 'off') s.apu = { state: 'stopping', at: s.t + WAIT.apuStop }; }
  else if (id === 'apuStart') { if (pressed && s.sw.apuMaster === 'ON' && s.sw.fireApu === 'IN' && power(s).dc && s.apu.state !== 'running') s.apu = { state: 'starting', at: s.t + WAIT.apuStart }; }
  else if (id === 'apuTest') { if (pressed && s.apu.state === 'running') s.apu = { state: 'stopping', at: s.t + WAIT.apuStop }; }
  else if (/^irs\d/.test(id)) { const u = Number(id[3]) - 1; if (to === 'OFF') s.align[u] = null; else if (s.align[u] === null) align(s, u); else if (to === 'ATT') s.align[u] = s.t + 3; }
  settle(s);
}
/** @param {Overhead} s @param {number} u */
function align(s, u) { if (!power(s).dc) return; s.align[u] = s.t + WAIT.align; s.until.onBat = s.t + WAIT.onBat; }

/** What the power, the engines and the ground do by themselves. @param {Overhead} s */
function settle(s) {
  const { sw, ctx } = s; if (sw.extPwr === 'ON' && !(ctx.groundPower && ctx.onGround)) sw.extPwr = 'OFF';
  if ((running(s, 0) || running(s, 1)) && sw.gndCtl === 'ON') sw.gndCtl = 'AUTO';
  const p = power(s);
  if (!p.dc) { s.poweredAt = null; if (s.apu.state !== 'off') s.apu = { state: 'off', at: 0 }; s.align = [null, null, null]; }
  else if (s.poweredAt === null) { s.poweredAt = s.t; for (const u of [0, 1, 2]) if (sw[`irs${u + 1}`] !== 'OFF') align(s, u); }
  if (p.ac) s.lostAt = null; else { s.lostAt ??= s.t; if (!ctx.onGround) s.rat = true; }
}

/** Lets time pass. @param {Overhead} s @param {number} dt */
export function advance(s, dt) {
  s.t += dt; settle(s);
  if (s.apu.state === 'starting' && s.t >= s.apu.at) s.apu.state = 'running'; else if (s.apu.state === 'stopping' && s.t >= s.apu.at) s.apu.state = 'off';
  if (s.xfeedOpen !== (s.sw.xfeed === 'ON') && power(s).dc && s.t >= (s.until.xfeed ?? 0)) s.xfeedOpen = s.sw.xfeed === 'ON';
  const { manVs, pressMode, ditching } = s.sw, auto = s.ctx.onGround ? 1 : 0.15, aim = ditching === 'ON' && pressMode === 'AUTO' ? 0 : pressMode === 'AUTO' ? auto : manVs === 'UP' ? 1 : manVs === 'DN' ? 0 : s.outflow, step = dt / WAIT.outflow;
  s.outflow += Math.max(-step, Math.min(step, aim - s.outflow));
}
/** Whether the evacuation horn sounds in the cockpit. @param {Overhead} s */
export const horn = (s) => s.sw.evac === 'ON' && !s.hush && power(s).dc;
