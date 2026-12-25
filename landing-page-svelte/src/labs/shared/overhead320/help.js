// What goes with each item of the A320 overhead: the other items to look at with it, and where its help was checked (pure data).
import { ITEMS } from './panel.js';

const FBW = 'https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/', HUNT = 'https://www.aviationhunt.com/a320-';
/** [name, page of the FlyByWire documentation, page of AviationHunt]. @type {Record<string, [string, string, string]>} */
const PAGES = {
  adirs: ['ADIRS', 'ovhd/adirs', 'adirs-control-panel'], flt: ['flight controls', 'ovhd/flight-control-computer', 'flight-control-panel'], evac: ['evacuation', 'ovhd/evacuation', 'evacuation-panel'], emer: ['emergency electrical', 'ovhd/emergency-electric', 'emergency-electric-power-panel'], gpws: ['GPWS', 'ovhd/gpws', 'gpws-control-panel'],
  rcdr: ['recorder', 'ovhd/voice-recorder', 'voice-recorder-panel'], oxy: ['oxygen', 'ovhd/oxygen', 'oxygen-control-panel'], calls: ['calls', 'ovhd/calls', 'calls-panel'], wiper: ['wipers', 'ovhd/wipers', 'wiper-panel'], fire: ['fire', 'ovhd/fire', 'fire-control-panel'], hyd: ['hydraulics', 'ovhd/hyd', 'hydraulic-control-panel'],
  fuel: ['fuel', 'ovhd/fuel', 'fuel-control-panel'], elec: ['electrical', 'ovhd/elec', 'electrical-control-panel'], air: ['air conditioning', 'ovhd/ac', 'air-cond-control-panel'], ice: ['anti-ice', 'ovhd/anti-ice', 'anti-ice-control-panel'], press: ['cabin pressure', 'ovhd/cab-press', 'cabin-pressurization-control-panel'], ext: ['exterior lights', 'ovhd/ext-lt', 'exterior-lighting-control-panel'],
  apu: ['APU', 'ovhd/apu', 'apu-control-panel'], int: ['interior lights', 'ovhd/int-lt', 'integral-lighting-control-panel'], signs: ['signs', 'ovhd/signs', 'signs-control-panel'], acp: ['third audio panel', 'ovhd/3rd-acp', 'audio-control-panel'], smoke: ['cargo smoke', 'ovhd/cargo-smoke', 'cargo-smoke-panel'], vent: ['ventilation', 'ovhd/vent', 'ventilation-control-panel'],
  man: ['engine manual start', 'ovhd/eng-man', 'engine-manual-start-panel'], maint: ['maintenance', 'ovhd-aft/maintenance', 'maintenance-panel'], elt: ['ELT', 'ovhd-aft/elt', 'elt-control-panel'], door: ['cockpit door', 'ovhd-aft/cockpit-door', 'cockpit-door-overhead-control-panel'], load: ['data loading', 'ovhd-aft/fms-load', 'data-loading-selector-panel'],
};
/** Public pages read on 2026-12-25; the texts are our own. The manufacturer's manuals were not used. @type {Record<string, [string, string]>} */
export const SOURCES = {
  ...Object.fromEntries(Object.entries(PAGES).flatMap(([k, [name, f, h]]) => [[k, /** @type {[string, string]} */ ([`FlyByWire A32NX, ${name}`, `${FBW}${f}/`])], [`${k}H`, /** @type {[string, string]} */ ([`AviationHunt, A320 ${name}`, `${HUNT}${h}/`])]])),
  cargoVent: ['FlyByWire A32NX, cargo ventilation', `${FBW}ovhd/cargo-vent/`], cb: ['FlyByWire A32NX, circuit breakers', `${FBW}ovhd-aft/circuit/`], reading: ['FlyByWire A32NX, reading lights', `${FBW}ovhd-aft/reading-light/`], pedestal: ['FlyByWire A32NX, audio switching', `${FBW}ovhd-aft/pedestal-light/`],
  notes: ['Airbus Driver, A319/320/321 notes', 'http://www.airbusdriver.net/airbusnotes.pdf'], switches: ['The Airline Pilots, A320 lights and switches', 'https://www.theairlinepilots.com/forumarchive/a320/a320-lights-switches.pdf'],
  tape: ['SIMon A320, a real cockpit with a tape measure', 'https://sim-on-a320.com/gallery/a320-cockpit-dimensions/'], cdu: ['SIMon A320, a real ADIRS panel', 'https://sim-on-a320.com/pin-out/adirs-cdu-panel/'],
  skalarki: ['Skalarki, replica of the aft overhead', 'https://skalarki-electronics.com/products/homeline-aft-overhead'], fsc: ['Flight Simulator Center, replica of the aft overhead', 'https://www.fsc.it/en/97-A320-overhead-panel-aft-airbus-style.html'],
  cards: ['Pilots’ study cards, A320 electrical panel', 'https://www.brainscape.com/flashcards/9756013/packs/17223834'], cards2: ['Pilots’ study cards, A320 cargo heating', 'https://www.brainscape.com/flashcards/pressurization-732445/packs/1377277'],
  photo: ['Wikimedia Commons, overhead of an A320', 'https://commons.wikimedia.org/wiki/File:Overhead_panel_of_A320_aircraft_at_parking_stand.jpg'],
};
const both = (/** @type {string} */ k) => [k, `${k}H`];
/** Sources of each module. @type {Record<string, string[]>} */
export const FROM = {
  adirs: [...both('adirs'), 'cdu'], fltL: [...both('flt'), 'switches'], fltR: [...both('flt'), 'switches'], evacMod: both('evac'), emerElec: both('emer'), gpws: both('gpws'), rcdr: both('rcdr'), oxygen: both('oxy'), calls: both('calls'), wipL: both('wiper'), wipR: both('wiper'), fire: both('fire'), hyd: both('hyd'), fuel: [...both('fuel'), 'notes'], elec: [...both('elec'), 'notes', 'cards'],
  air: [...both('air'), 'switches'], ice: both('ice'), press: both('press'), extLt: both('ext'), apu: [...both('apu'), 'notes'], intLt: both('int'), signs: both('signs'), acpMod: both('acp'), rmpMod: ['photo'], cargoHeat: ['cargoVent', 'photo', 'cards2'], cargoSmoke: both('smoke'), vent: both('vent'), manStart: both('man'),
  cbMod: ['cb', 'skalarki', 'fsc'], maint: [...both('maint'), 'tape', 'fsc'], readModL: ['reading', 'tape', 'skalarki', 'fsc'], readModR: ['reading', 'tape', 'skalarki', 'fsc'], eltMod: both('elt'), doorMod: both('door'), loadMod: [...both('load'), 'tape'], audioMod: ['pedestal', 'skalarki', 'fsc'],
};
/** Items to look at together, by the name of their text; each one leads back too. */
const TOGETHER = [
  ['irs', 'ir', 'adr', 'onBat', 'adirsSys'], ['adirsDisplay', 'adirsData', 'adirsSys', 'adirsKeys'], ['elac', 'sec', 'fac'], ['evac', 'hornOff', 'evacSel'], ['emerFault', 'manOn', 'acEss', 'gen'], ['gen1Line', 'gen', 'busTie'], ['emerTest', 'pumpB', 'emerFault'], ['gpwsSys', 'terr', 'gsMode', 'flapMode', 'ldgFlap3'], ['gndCtl', 'cvrErase', 'cvrTest'],
  ['maskOn', 'passOxy', 'oxyReset'], ['crewOxy', 'maskOn'], ['callEmer', 'callCabin', 'callMech'], ['rain', 'wiper'], ['fireEng', 'agent', 'fireTest', 'gen', 'bleed'], ['fireApu', 'agent', 'fireTest', 'apuMaster'], ['hydEng', 'ptu', 'pumpYE'], ['pumpB', 'blueOvrd', 'rat'], ['rat', 'manOn'], ['leak', 'hydEng', 'pumpB'],
  ['modeSel', 'ctrPump', 'wingPump'], ['xfeed', 'wingPump'], ['bat', 'volts', 'extPwr'], ['extPwr', 'apuGen', 'gen', 'busTie'], ['gen', 'idg', 'busTie'], ['acEss', 'busTie'], ['galy', 'commercial'], ['pack', 'packFlow', 'bleed', 'xbleed'], ['temp', 'hotAir', 'pack'], ['apuBleed', 'xbleed', 'apuStart'], ['bleed', 'xbleed', 'wingIce'], ['ramAir', 'pack', 'ditching'],
  ['wingIce', 'engIce', 'probe', 'wingLt'], ['pressMode', 'manVs', 'ldgElev'], ['ditching', 'pressMode'], ['apuMaster', 'apuStart', 'apuGen', 'apuBleed'], ['apuTest', 'apuReset', 'fireApu'], ['strobe', 'beacon', 'nav'], ['land', 'nose', 'rwyTurn'], ['annLt', 'integ', 'dome'], ['iceInd', 'engIce'], ['belts', 'smoke', 'emerExit'], ['emerExit', 'emerOff'], ['acp', 'audioSw', 'rmp'],
  ['cargoHot', 'cargoTemp', 'cargoIso'], ['cargoLamp', 'cargoAgent', 'cargoTest', 'cargoIso'], ['avVent', 'cabFans'], ['man', 'fadec'], ['elt', 'eltLight'], ['svceInt', 'callMech'], ['avionicsLt', 'avVent'], ['reading', 'dome'], ['breakers', 'fadec'], ['dataLoad', 'adirsDisplay'], ['doorPanel', 'callCabin'],
];
const FIRST = 5;
/** Side of an item: 1, G, L and forward are the first one; 2, Y, R and aft the second. In the fire bottles the first digit counts. @param {string} id */
const side = (id) => /^agent(\d)/.exec(id)?.[1] ?? (/^tkL|[GL]$|Fwd$/.test(id) ? '1' : /^tkR|[YR]$|Aft$/.test(id) ? '2' : /\d$/.exec(id)?.[0] ?? null);
/** Items to look at with one, the ones of its own side first. @param {import('../overhead/panel.js').Item} item @returns {import('../overhead/panel.js').Item[]} */
export function related(item) {
  const texts = /** @type {string[]} */ ([]), mine = side(item.id);
  for (const g of [...TOGETHER.filter((q) => q[0] === item.text), ...TOGETHER.filter((q) => q[0] !== item.text && q.includes(item.text))]) for (const t of g[0] === item.text ? g : [g[0], ...g]) if (t !== item.text && !texts.includes(t)) texts.push(t);
  return texts.slice(0, FIRST).map((t) => { const all = ITEMS.filter((i) => i.text === t); return (t === 'fireTest' && item.id === 'fireApu' ? all.find((i) => i.id === 'testApu') : t === 'agent' && item.id === 'fireApu' ? all.find((i) => i.id === 'agentApu') : mine === null ? undefined : all.find((i) => side(i.id) === mine)) ?? all[0]; });
}
/** @param {import('../overhead/panel.js').Item} item @returns {[string, string][]} */
export const sourcesOf = (item) => FROM[item.module].map((k) => SOURCES[k]);
