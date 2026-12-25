// What the overhead does: positions of the controls, and the rules that light the lamps and move the gauges (pure). Simplified:
// nothing fails, waits are shortened, and it never touches the flight model. Rules and sources: the design document of 2026-12-25.
import { BY_ID, CONTROLS, LIGHTS } from './panel.js';

/** @typedef {{ onGround: boolean, alt: number, flaps: number, gear: number, flapsMoving: boolean, groundPower: boolean, centreFuel: boolean }} Context  what the aircraft around the panel is doing; flaps = selected, in degrees */
/** @typedef {'off'|'dim'|'bright'} Lamp */
/** @typedef {'cold'|'beforeStart'|'takeoff'} Preset */

/** Shortened waits, seconds. In the aircraft the APU takes about a minute and an alignment several. */
export const WAIT = { valve: 1.5, apuStart: 5, apuStop: 3, align: 8, pump: 1, engine: 6, outflow: 20 };

const COLD = { ...Object.fromEntries(CONTROLS.map((c) => [c.id, c.kind === 'dial' ? 0 : c.kind === 'button' ? (c.latch ? c.positions?.[0] : 'out') : c.guard ?? (c.positions?.includes('·') ? '·' : c.positions?.[0])])),
  fltA: 'ON', fltB: 'ON', bat: 'OFF', altFlaps: 'OFF', emer: 'OFF', position: 'OFF', dome: 'OFF', start1: 'OFF', start2: 'OFF', ign: 'IGN L', vhfNav: 'NORMAL', irsSel: 'NORMAL', fmcSel: 'NORMAL', dispSource: 'AUTO', dispPanel: 'NORMAL', dcSel: 'BAT', acSel: 'GRD PWR',
  sysDspl: 'L', zoneC: 'AUTO', zoneF: 'AUTO', zoneA: 'AUTO', trimAir: 'ON', recircL: 'AUTO', recircR: 'AUTO', cabUtil: 'ON', ife: 'ON', iso: 'AUTO', panelLight: 'DIM', pressMode: 'AUTO', dsplSel: 'PPOS' };
const BEFORE = { ...COLD, bat: 'ON', yaw: 'ON', emer: 'ARMED', chime: 'ON', belts: 'ON', winLS: 'ON', winLF: 'ON', winRF: 'ON', winRS: 'ON', pump1A: 'ON', pump1F: 'ON', pump2F: 'ON', pump2A: 'ON', hydE1: 'ON', hydE2: 'ON', hydL1: 'ON', hydL2: 'ON', irsL: 'NAV', irsR: 'NAV',
  apu: 'ON', apuBleed: 'ON', bleed1: 'ON', bleed2: 'ON', iso: 'OPEN', beacon: 'ON', position: 'STEADY', fltAlt: 35000, landAlt: 500, acSel: 'APU GEN' };
/** Common settings to line up; the choice of anti-ice, ignition and lights depends on the day and the airline. */
const TAKEOFF = { ...BEFORE, apu: 'OFF', apuBleed: 'OFF', iso: 'AUTO', packL: 'AUTO', packR: 'AUTO', probeA: 'ON', probeB: 'ON', start1: 'CONT', start2: 'CONT', acSel: 'GEN1', position: 'STROBE & STEADY', logo: 'ON', landL: 'ON', landR: 'ON', turnL: 'ON', turnR: 'ON' };
export const PRESETS = /** @type {Record<Preset, Record<string, string|number>>} */ ({ cold: COLD, beforeStart: BEFORE, takeoff: TAKEOFF });

/** @param {Preset} [preset] */
export function createOverhead(preset = 'takeoff') {
  const run = preset === 'takeoff', apu = preset === 'beforeStart';
  return {
    t: 0, sw: { ...PRESETS[preset] }, guards: /** @type {Record<string, boolean>} */ (Object.fromEntries(CONTROLS.filter((c) => c.guard).map((c) => [c.id, PRESETS[preset][c.id] !== c.guard]))),
    ctx: /** @type {Context} */ ({ onGround: true, alt: 0, flaps: preset === 'takeoff' ? 5 : 0, gear: 1, flapsMoving: false, groundPower: !run, centreFuel: false }),
    /** Running engines, and when a start in progress ends. */ engine: [run, run], startAt: /** @type {(number|null)[]} */ ([null, null]),
    apu: { state: /** @type {'off'|'starting'|'running'|'stopping'} */ (apu ? 'running' : 'off'), at: 0 },
    /** Source chosen by the pilot for each transfer bus. */ source: /** @type {(null|'gen'|'apu'|'gp')[]} */ (run ? ['gen', 'gen'] : apu ? ['apu', 'apu'] : [null, null]),
    /** Generator drives taken off: they cannot be connected again in the air. */ cut: [false, false], oxygen: false,
    /** When the last movement of each valve or pump ends. */ until: /** @type {Record<string, number>} */ ({}),
    /** Inertial units: when the alignment ends, or null while off. */ align: /** @type {(number|null)[]} */ (preset === 'cold' ? [null, null] : [0, 0]),
    outflow: 1, /** A light shown on purpose, from its explanation. */ show: /** @type {string|null} */ (null),
  };
}
/** @typedef {ReturnType<typeof createOverhead>} Overhead */

/** What feeds the aircraft now. @param {Overhead} s */
export function power(s) {
  const { sw, ctx } = s, ready = (/** @type {number} */ n) => { const k = s.source[n]; return k === 'gen' ? s.engine[n] && !s.cut[n] : k === 'apu' ? s.apu.state === 'running' : k === 'gp' ? ctx.groundPower && ctx.onGround : false; };
  const own = [ready(0), ready(1)], tie = sw.busTrans === 'AUTO', bus = [own[0] || (tie && own[1]), own[1] || (tie && own[0])], ac = bus[0] || bus[1], battery = sw.bat === 'ON';
  return { own, bus, ac, battery, dc: ac || battery, standby: sw.stbyPwr === 'BAT' ? battery : sw.stbyPwr === 'AUTO' && (ac || battery) };
}
/** The isolation valve between the left and the right duct. @param {Overhead} s */
export const isolationOpen = ({ sw }) => sw.iso === 'OPEN' || (sw.iso === 'AUTO' && (sw.bleed1 === 'OFF' || sw.bleed2 === 'OFF' || sw.packL === 'OFF' || sw.packR === 'OFF'));
/** Pressure in the left and the right duct, psi. @param {Overhead} s */
export function ducts(s) {
  const { sw } = s, apu = sw.apuBleed === 'ON' && s.apu.state === 'running' ? 40 : 0, l = Math.max(sw.bleed1 === 'ON' && s.engine[0] ? 38 : 0, apu), r = sw.bleed2 === 'ON' && s.engine[1] ? 38 : 0, all = Math.max(l, r);
  return isolationOpen(s) ? [all, all] : [l, r];
}
const hydraulics = (/** @type {Overhead} */ s, /** @type {boolean} */ ac) => {
  const { sw } = s, ok = { hydE1: sw.hydE1 === 'ON' && s.engine[0], hydL2: sw.hydL2 === 'ON' && ac, hydL1: sw.hydL1 === 'ON' && ac, hydE2: sw.hydE2 === 'ON' && s.engine[1] };
  return { ok, a: ok.hydE1 || ok.hydL2, b: ok.hydL1 || ok.hydE2 };
};

/** Lights that depend on a failure, or on something that this panel does not do: they stay out. */
export const NEVER = ['stbyQty', 'feel', 'speedTrim', 'machTrim', 'autoSlat', 'spoilers', 'filter1', 'filter2', 'trUnit', 'elec', 'apuDoor', 'apuFault', 'apuSpeed', 'equipSmoke', 'callLight', 'engIce1', 'engIce2', 'hotA', 'hotB', 'zoneCLight', 'zoneFLight', 'zoneALight', 'autoFail', 'offSched',
  'irsFaultL', 'irsFaultR', 'dcFailL', 'dcFailR', 'gps', 'ils', 'gls', 'maint', 'rev1', 'rev2', 'revAir1', 'revAir2', 'revLim1', 'revLim2', 'engCtl1', 'engCtl2'];

/** @param {Overhead} s @returns {Record<string, Lamp>} */
export function lights(s) {
  const out = /** @type {Record<string, Lamp>} */ ({}), p = power(s), { sw, ctx } = s;
  for (const l of LIGHTS) out[l.id] = 'off';
  if (s.show && s.show in out) out[s.show] = 'bright';
  if (!p.dc) return out;
  const on = (/** @type {string} */ id, /** @type {any} */ lit) => { if (lit) out[id] = 'bright'; }, moving = (/** @type {string} */ id) => (s.until[id] ?? -1) > s.t;
  const h = hydraulics(s, p.ac);
  // Flight controls.
  const standby = sw.fltA === 'STBY RUD' || sw.fltB === 'STBY RUD' || sw.altMaster === 'ARM', pump = standby && p.ac && !moving('standby');
  for (const [k, ok] of /** @type {[string, boolean][]} */ ([['A', h.a], ['B', h.b]])) on(`fltLow${k}`, sw[`flt${k}`] === 'ON' ? !ok : sw[`flt${k}`] === 'OFF' ? true : !pump);
  on('stbyPress', standby && !pump); on('stbyRud', sw.fltA === 'STBY RUD' || sw.fltB === 'STBY RUD');
  on('yawLight', !(sw.yaw === 'ON' && p.ac && (sw.fltB === 'ON' || (sw.fltA === 'STBY RUD' && sw.fltB === 'STBY RUD'))));
  // Fuel. The valves of a stopped engine are closed: dim.
  for (const n of [1, 2]) for (const id of ['engValve', 'spar']) if (!s.engine[n - 1]) out[`${id}${n}`] = 'dim';
  if (moving('xfeed')) out.xfeedLight = 'bright'; else if (sw.xfeed === 'OPEN') out.xfeedLight = 'dim';
  for (const k of ['L', 'R']) on(`ctrLow${k}`, sw[`ctr${k}`] === 'ON' && !(p.ac && ctx.centreFuel));
  for (const k of ['1A', '1F', '2F', '2A']) on(`low${k}`, sw[`pump${k}`] === 'OFF' || !p.ac);
  // Electrical.
  on('batDis', p.battery && !p.ac); on('stbyOff', !p.standby);
  on('gpAvail', ctx.groundPower && ctx.onGround); on('apuGenOff', s.apu.state === 'running' && !s.source.includes('apu'));
  for (const n of [0, 1]) { on(`drive${n + 1}`, !s.engine[n] || s.cut[n]); on(`xferOff${n + 1}`, !p.bus[n]); on(`srcOff${n + 1}`, !p.own[n]); on(`genOff${n + 1}`, !(s.source[n] === 'gen' && p.own[n])); }
  on('apuOil', s.apu.state === 'starting'); on('coolSupOff', !p.ac); on('coolExhOff', !p.ac); on('notArmed', sw.emer !== 'ARMED');
  // Heat and anti-ice.
  for (const k of ['LS', 'LF', 'RF', 'RS']) { on(`winOn${k}`, p.ac && (sw[`win${k}`] === 'ON' || sw.winTest === 'PWR TEST')); on(`winHot${k}`, sw.winTest === 'OVHT' && sw[`win${k}`] === 'ON'); }
  for (let i = 0; i < 4; i++) { on(`prA${i}`, sw.probeA === 'OFF' || !p.ac); on(`prB${i}`, sw.probeB === 'OFF' || !p.ac); }
  on('wingValveL', moving('wingIce')); on('wingValveR', moving('wingIce')); on('cowl1', moving('engAi1')); on('cowl2', moving('engAi2'));
  for (const [id, ok] of Object.entries(h.ok)) on(`${id}Low`, !ok);
  if (ctx.onGround && !s.engine[0] && !s.engine[1]) on('door0', true); // boarding: the forward entry door is open until the first start
  // Air.
  const apuAir = sw.apuBleed === 'ON' && s.apu.state === 'running';
  on('dualBleed', apuAir && (sw.bleed1 === 'ON' || (sw.bleed2 === 'ON' && isolationOpen(s))));
  if (!ctx.onGround) { if (sw.bleed1 === 'OFF' && sw.bleed2 === 'OFF') { on('bleedLight1', true); on('bleedLight2', true); } if (sw.packL === 'OFF' && sw.packR === 'OFF') { on('packLightL', true); on('packLightR', true); } }
  on('wbL', sw.ovhtTest === 'in'); on('wbR', sw.ovhtTest === 'in'); on('altn', sw.pressMode === 'ALTN'); on('manual', sw.pressMode === 'MAN');
  // Aft panel.
  for (const [n, k] of /** @type {[number, string][]} */ ([[0, 'L'], [1, 'R']])) { const mode = sw[`irs${k}`]; if (mode === 'OFF') continue; on(`align${k}`, mode === 'ALIGN' || (s.align[n] ?? Infinity) > s.t); on(`onDc${k}`, !p.ac || moving(`irs${k}`)); }
  const test = sw.leTest === 'in', full = ctx.flaps > 25; // the slats of the -8 stay in the middle up to flaps 25
  for (let i = 1; i <= 8; i++) { on(`slatT${i}`, test || ctx.flapsMoving); on(`slatE${i}`, test || (!ctx.flapsMoving && ctx.flaps > 0 && !full)); on(`slatF${i}`, test || (!ctx.flapsMoving && full)); }
  for (let i = 1; i <= 4; i++) { on(`flapT${i}`, test || ctx.flapsMoving); on(`flapE${i}`, test || (!ctx.flapsMoving && ctx.flaps > 0)); }
  for (const k of ['L', 'N', 'R']) on(`gear${k}`, ctx.gear > 0.99);
  on('eltLight', sw.eltSw === 'ON'); on('assist', sw.jam === 'ON'); on('passOxyLight', s.oxygen);
  for (const n of [1, 2]) { on(`eecOn${n}`, sw[`eec${n}`] === 'ON'); on(`eecAlt${n}`, sw[`eec${n}`] === 'ALTN'); }
  on('recOff', sw.recorder === 'NORMAL' && ctx.onGround && !s.engine[0] && !s.engine[1]);
  return out;
}

/** Air pressure at an altitude, psi. */
const psi = (/** @type {number} */ ft) => 14.696 * (1 - 6.8756e-6 * ft) ** 5.2559;
/** Numbers for the gauges and windows. @param {Overhead} s */
export function gauges(s) {
  const p = power(s), { sw, ctx } = s, [left, right] = ducts(s), alt = Math.max(0, ctx.alt), cabin = ctx.onGround ? alt : Math.min(8000, alt * 0.2);
  const gen = { GEN1: s.source[0] === 'gen' && p.own[0], GEN2: s.source[1] === 'gen' && p.own[1], 'APU GEN': s.apu.state === 'running', 'GRD PWR': ctx.groundPower && ctx.onGround, 'STBY PWR': p.standby, INV: p.battery }, live = !!gen[/** @type {keyof typeof gen} */ (sw.acSel)];
  const tr = p.ac ? 28 : 0, dc = { 'STBY PWR': p.standby ? (p.ac ? 28 : 24) : 0, 'BAT BUS': p.dc ? (p.ac ? 28 : 24) : 0, BAT: 24, 'AUX BAT': 24, TR1: tr, TR2: tr, TR3: tr }, volts = dc[/** @type {keyof typeof dc} */ (sw.dcSel)] ?? 0;
  const knots = { TEST: '888 888', 'TK/GS': '070 000', PPOS: 'N10 W084', WIND: '000 000', 'HDG/STS': '070 0' }, aligned = sw.irsL !== 'OFF' && (s.align[0] ?? Infinity) <= s.t;
  return { lit: p.dc, meters: { dcVolts: volts, dcAmps: p.ac ? 22 : p.battery ? -18 : 0, hz: live ? 400 : 0, acVolts: live ? 115 : 0, acAmps: live && sw.acSel !== 'GRD PWR' ? 95 : 0 }, fuelTemp: 14, left, right, cabin, diff: Math.max(0, psi(cabin) - psi(alt)), cabinVs: 0, airTemp: p.ac ? 23 : 15,
    outflow: s.outflow, fltAlt: Number(sw.fltAlt), landAlt: Number(sw.landAlt), crewOxy: 1500, irs: p.dc && sw.irsL !== 'OFF' ? (aligned ? knots[/** @type {keyof typeof knots} */ (sw.dsplSel)] : '-- --') : '' };
}

// ---------------------------------------------------------------- Moving the controls
/** Opens or closes a guard. Closing it puts the control back under it. @param {Overhead} s @param {string} id @param {boolean} open @returns {boolean} whether anything changed */
export function guard(s, id, open) {
  const item = BY_ID[id];
  if (!item?.guard || s.guards[id] === open) return false;
  s.guards[id] = open;
  if (!open && s.sw[id] !== item.guard) set(s, id, item.guard);
  return true;
}
/** Moves a control to a position. A closed guard stops it. @param {Overhead} s @param {string} id @param {string|number} to @returns {boolean} whether it moved */
export function move(s, id, to) {
  const item = BY_ID[id];
  if (!item || s.sw[id] === to || (item.guard && !s.guards[id])) return false;
  if (item.kind === 'dial') { const v = Math.min(Number(item.max), Math.max(Number(item.min), Number(to))); if (!Number.isFinite(v) || v === s.sw[id]) return false; s.sw[id] = v; return true; }
  if (item.kind === 'button' && !item.latch ? to !== 'in' && to !== 'out' : !item.positions?.includes(String(to))) return false;
  set(s, id, String(to));
  return true;
}
/** Lets go of a sprung control or a button. @param {Overhead} s @param {string} id @returns {boolean} whether it moved */
export function release(s, id) {
  const item = BY_ID[id]; if (!item) return false;
  const back = item.kind === 'button' && !item.latch ? 'out' : item.rest?.[String(s.sw[id])];
  if (back === undefined || back === s.sw[id]) return false;
  s.sw[id] = back; return true;
}
/** Whether a control goes back by itself when it is let go. @param {Overhead} s @param {string} id */
export const sprung = (s, id) => { const item = BY_ID[id]; return !!item && ((item.kind === 'button' && !item.latch) || item.rest?.[String(s.sw[id])] !== undefined); };
/** Where a tap leads: dir −1 = up or left, 1 = down or right. With two positions either half changes it. @param {Overhead} s @param {string} id @param {number} dir @returns {string|number|null} */
export function towards(s, id, dir) {
  const item = BY_ID[id]; if (!item) return null;
  if (item.kind === 'dial') return Number(s.sw[id]) + dir * Number(item.step);
  if (item.kind === 'button' && !item.latch) return 'in';
  const all = item.positions ?? [], i = all.indexOf(String(s.sw[id]));
  return all.length === 2 ? all[1 - i] : all[i + dir] ?? null;
}

/** Applies a position and what follows from it. @param {Overhead} s @param {string} id @param {string} to */
function set(s, id, to) {
  const n = id.endsWith('2') || id.endsWith('R') ? 1 : 0;
  s.sw[id] = to;
  if (['xfeed', 'wingIce', 'engAi1', 'engAi2'].includes(id)) s.until[id] = s.t + WAIT.valve;
  else if (['fltA', 'fltB', 'altMaster'].includes(id)) { if (to === 'STBY RUD' || to === 'ARM') s.until.standby = Math.max(s.until.standby ?? 0, s.t + WAIT.pump); }
  else if (id === 'gen1' || id === 'gen2') { if (to === 'ON' && s.engine[n] && !s.cut[n]) s.source[n] = 'gen'; else if (to === 'OFF' && s.source[n] === 'gen') s.source[n] = null; }
  else if (id === 'apuGenL' || id === 'apuGenR') { if (to === 'ON' && s.apu.state === 'running') { s.source[n] = 'apu'; if (s.source[1 - n] === 'gp') s.source[1 - n] = null; } else if (to === 'OFF' && s.source[n] === 'apu') s.source[n] = null; }
  else if (id === 'gp') { if (to === 'ON' && s.ctx.groundPower && s.ctx.onGround) s.source = ['gp', 'gp']; else if (to === 'OFF') s.source = s.source.map((k) => (k === 'gp' ? null : k)); }
  else if (id === 'disc1' || id === 'disc2') { if (to === 'DISCONNECT' && s.engine[n]) s.cut[n] = true; }
  else if (id === 'apu') { if (to === 'START' && power(s).battery && s.apu.state !== 'running') s.apu = { state: 'starting', at: s.t + WAIT.apuStart }; else if (to === 'OFF' && s.apu.state !== 'off') { s.apu = { state: 'stopping', at: s.t + WAIT.apuStop }; s.source = s.source.map((k) => (k === 'apu' ? null : k)); } }
  else if (id === 'bat') { if (to === 'OFF') { s.apu = { state: 'off', at: 0 }; } }
  else if (id === 'passOxy') { if (to === 'ON') s.oxygen = true; }
  else if (id === 'start1' || id === 'start2') s.startAt[n] = to === 'GRD' && !s.engine[n] && ducts(s)[n] > 25 ? s.t + WAIT.engine : null;
  else if (id === 'irsL' || id === 'irsR') { if (to === 'OFF') s.align[n] = null; else if (s.align[n] === null) { s.align[n] = s.t + WAIT.align; s.until[id] = s.t + 1; } else if (to === 'ATT') s.align[n] = s.t + 3; else if (to === 'ALIGN') s.align[n] = s.t + 2; }
}

/** Lets time pass. @param {Overhead} s @param {number} dt */
export function advance(s, dt) {
  s.t += dt;
  if (s.apu.state === 'starting' && s.t >= s.apu.at) s.apu.state = 'running'; else if (s.apu.state === 'stopping' && s.t >= s.apu.at) s.apu.state = 'off';
  for (const n of [0, 1]) { const at = s.startAt[n]; if (at !== null && s.t >= at) { s.engine[n] = true; s.startAt[n] = null; s.sw[`start${n + 1}`] = 'OFF'; } }
  const { outflow, pressMode } = s.sw, auto = s.ctx.onGround ? 1 : 0.15, aim = pressMode !== 'MAN' ? auto : outflow === 'OPEN' ? 1 : outflow === 'CLOSE' ? 0 : s.outflow, step = dt / WAIT.outflow;
  s.outflow += Math.max(-step, Math.min(step, aim - s.outflow));
}
