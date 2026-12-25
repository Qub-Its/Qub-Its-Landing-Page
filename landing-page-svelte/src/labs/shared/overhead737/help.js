// What goes with each item of the overhead: the other items to look at with it, and where its help was checked (pure data).
import { ITEMS } from './panel.js';

/** Pages of AviationHunt, one for each panel. */
const HUNT = {
  flt: ['flight control panel', 'b737-flight-control-panel'], nav: ['VHF NAV, IRS and FMC switches', 'b737-vhf-nav-irs-fmc-switch'], disp: ['displays source panel', 'b737-displays-source-control-panel'], fuel: ['fuel panel', 'b737-fuel-control-panel'],
  meters: ['AC and DC metering panel', 'b737-ac-dc-metering-panel'], drive: ['generator drive and standby power', 'b737-generator-drive-and-standby-power-panel'], gens: ['ground power and bus switching', 'b737-ground-power-and-bus-switching-panel'], apu: ['APU switch and lights', 'b737-apu-switch-and-lights'],
  cooling: ['equipment cooling panel', 'b737-equipment-cooling-panel'], wiper: ['wiper selector', 'b737-windshield-wiper-selector-panel'], window: ['window heat panel', 'b737-window-heat-panel'], probe: ['probe heat panel', 'b737-probe-heat-panel'],
  ice: ['anti-ice panel', 'b737-anti-ice-panel'], hyd: ['hydraulic panel', 'b737-hydraulic-control-panel'], doors: ['door warning panel', 'b737-door-warning-panel'], cvr: ['cockpit voice recorder panel', 'b737-cockpit-voice-recorder-panel'],
  press: ['cabin pressurisation panel', 'b737-cabin-pressurization-panel'], temp: ['air conditioning panel', 'b737-air-conditioning-control-panel'], bleed: ['bleed air panel', 'b737-bleed-air-control-panel'], start: ['engine start panel', 'b737-engine-start-panel'],
  ext: ['exterior lighting', 'boeing-737-exterior-lighting'], isdu: ['IRS display unit', 'b737-irs-display-unit'], irs: ['IRS mode selector', 'b737-irs-mode-selector-unit'], jam: ['elevator jam landing assist', 'b737-elevator-jam-landing-assist-panel'],
  le: ['leading edge devices panel', 'b737-leading-edge-devices-annunciator-panel'], gear: ['landing gear panel', 'b737-landing-gear-panel'], elt: ['ELT panel', 'b737-elt-control-panel'], light: ['cockpit lighting', 'b737-cockpit-lighting-control'],
  maint: ['maintenance light', 'b737-maintenance-light'], eng: ['engine panel', 'b737-engine-panel'], oxy: ['oxygen panel', 'b737-oxygen-panel'], rec: ['flight recorder panel', 'b737-flight-recorder-panel'],
  mach: ['Mach and airspeed warning test', 'b737-mach-airspeed-warning-test-switches'], stall: ['stall warning test', 'b737-stall-warning-test-switches'], panels: ['list of the 737 MAX panels', 'b737-max-cockpit-panels'],
};
/** Public pages read on 2026-12-25; the texts are our own. The manufacturer's manual was not used. @type {Record<string, [string, string]>} */
export const SOURCES = {
  ...Object.fromEntries(Object.entries(HUNT).map(([k, [name, page]]) => [k, /** @type {[string, string]} */ ([`AviationHunt, ${name}`, `https://www.aviationhunt.com/${page}/`])])),
  fsb: ['FAA, 737 Flight Standardization Board Report', 'https://www.faa.gov/sites/faa.gov/files/2022-08/737_FSB_Report.pdf'], faaElev: ['FAA, 737 elevator control description', 'https://www.faa.gov/sites/faa.gov/files/2022-08/737_789_elevator_control_system_description_safety_analysis.pdf'],
  maxDiffs: ['b737.org.uk, 737 MAX differences', 'http://www.b737.org.uk/737maxdiffs.htm'], maxEng: ['b737.org.uk, 737 MAX engine panel', 'http://www.b737.org.uk/max-engpanel.htm'],
  maxAmber: ['Study cards, 737 MAX amber lights', 'https://www.brainscape.com/flashcards/amber-lights-max-19266163/packs/22984704'], oral: ['Study cards, 737NG oral questions', 'https://www.brainscape.com/flashcards/b737-ng-oral-question-9740724/packs/17282442'],
  led: ['Simple Flying, landing lights of the 737', 'https://simpleflying.com/737-feature-boeing-spent-50-years-perfecting-suddenly-deleted/'], leMaker: ['AvtechTyee, crew warning panels', 'https://www.avtechtyee.com/wp-content/uploads/2023/09/Crew-Warning-Panels-Updated.pdf'],
  comm: ['Study notes, 737 communications', 'https://arvb.pages.dev/vault/B737-Communications'], doorNotes: ['Study notes, 737 doors', 'https://arvb.pages.dev/vault/B737-Doors-and-Windows'], air: ['Study notes, 737 air conditioning', 'https://arvb.net/vault/B737-Air-Conditioning'], iceNotes: ['Study notes, 737 ice and rain', 'https://arvb.pages.dev/vault/B737-Ice-and-Rain-Protection'],
};
/** Sources of each module. @type {Record<string, string[]>} */
export const FROM = {
  flt: ['flt', 'maxAmber'], nav: ['nav', 'disp'], fuel: ['fuel', 'maxAmber'], meters: ['meters'], drive: ['drive', 'maxAmber'], gens: ['gens'], apu: ['apu', 'maxDiffs'], panelLights: ['light'], cooling: ['cooling', 'fsb'], emer: ['oral'], signs: ['panels'], calls: ['comm'], wiper: ['wiper', 'iceNotes'],
  window: ['window', 'iceNotes'], probe: ['probe', 'maxAmber'], ice: ['ice', 'fsb'], hyd: ['hyd'], doors: ['doors', 'doorNotes', 'maxAmber'], cvr: ['cvr'], cabAlt: ['press'], temp: ['temp', 'air'], bleed: ['bleed', 'fsb'], press: ['press'], landing: ['ext', 'led'], apuSw: ['apu'], start: ['start', 'maxDiffs'], ext: ['ext'],
  irsDisp: ['isdu'], irsMode: ['irs'], jam: ['jam', 'faaElev'], le: ['le', 'leMaker'], gear: ['gear'], elt: ['elt', 'light', 'maint', 'comm'], eng: ['eng', 'maxEng'], oxy: ['oxy', 'oral'], warn: ['rec', 'mach', 'stall'],
};
/** Items to look at together, by the name of their text; each one leads back too. */
const TOGETHER = [
  ['fltCtl', 'fltLow', 'stbyRud', 'hydEng', 'hydElec'], ['altMaster', 'altFlaps', 'stbyPress'], ['yaw', 'yawLight', 'fltCtl'], ['spoiler', 'spoilers'], ['irsSel', 'irs', 'irsFault'], ['mainPump', 'mainLow', 'xfeed'], ['ctrPump', 'ctrLow'], ['xfeed', 'xfeedLight'], ['engValve', 'spar'],
  ['meters', 'dcSel', 'acSel'], ['bat', 'batDis', 'stbyPwr'], ['stbyPwr', 'stbyOff'], ['disc', 'drive', 'genOff'], ['gp', 'gpAvail'], ['busTrans', 'xferOff', 'srcOff'], ['gen', 'genOff', 'srcOff'], ['apuGen', 'apuGenOff', 'srcOff'], ['trUnit', 'elec', 'elecMaint'], ['apu', 'apuGenOff', 'apuOil', 'apuBleed'], ['apuDoor', 'apu'], ['apuFault', 'apu'], ['apuSpeed', 'apu'],
  ['cooling', 'coolOff', 'equipSmoke'], ['emer', 'notArmed'], ['callLight', 'attend', 'grdCall'], ['win', 'winOn', 'winHot', 'winTest'], ['probe', 'probeLight'], ['wingIce', 'wingValve'], ['engAi', 'cowl', 'engIceLight'], ['hydEng', 'hydLow'], ['hydElec', 'hydLow', 'hydHot'], ['cabAlt', 'cabVs', 'hornCut'],
  ['airTemp', 'airSel'], ['zone', 'zoneLight', 'trimAir'], ['ovhtTest', 'wingBody'], ['bleed', 'bleedLight', 'duct', 'iso'], ['apuBleed', 'dualBleed', 'iso'], ['pack', 'packLight', 'recirc'], ['tripReset', 'bleedLight', 'packLight', 'zoneLight'], ['pressMode', 'altn', 'manual', 'autoFail', 'outflow'], ['outflow', 'valve'], ['fltAlt', 'fltAltWin', 'offSched'], ['landAlt', 'landAltWin'],
  ['land', 'taxi', 'turnoff'], ['engStart', 'ign', 'duct', 'pack'], ['position', 'beacon'], ['dsplSel', 'irsDisplay', 'sysDspl', 'irsKeys'], ['irs', 'align', 'onDc'], ['dcFail', 'irs'], ['jam', 'assist'], ['leLight', 'leTest'], ['eltSw', 'eltLight'], ['eec', 'eecOn', 'eecAlt', 'engCtl'], ['revCommand', 'revAir', 'revLimited'], ['passOxy', 'passOxyLight', 'cabAlt'], ['recorder', 'recOff'],
];
const FIRST = 5;
/** Side of an item: 1, L or A is the left one; 2, R or B the right one. The electric hydraulic pumps cross over. @param {string} id */
const side = (id) => (/^(hydL2|hotA|prA)/.test(id) ? 0 : /^(hydL1|hotB|prB)/.test(id) ? 1 : /[1LA]$|^pump1|^low1|^hydE1/.test(id) ? 0 : /[2RB]$|^pump2|^low2|^hydE2/.test(id) ? 1 : null);
/** Items to look at with one, the nearest of its own side first. @param {import('../overhead/panel.js').Item} item @returns {import('../overhead/panel.js').Item[]} */
export function related(item) {
  const texts = /** @type {string[]} */ ([]);
  for (const g of [...TOGETHER.filter((q) => q[0] === item.text), ...TOGETHER.filter((q) => q[0] !== item.text && q.includes(item.text))]) for (const t of g[0] === item.text ? g : [g[0], ...g]) if (t !== item.text && !texts.includes(t)) texts.push(t);
  const mine = side(item.id), tail = item.id.replace(/^[a-z]+(?:Hot|On|Low)?/, '');
  return texts.slice(0, FIRST).map((t) => {
    const all = ITEMS.filter((i) => i.text === t);
    return all.find((i) => i.id === `${item.id}Low` || `${i.id}Low` === item.id || `${i.id}Light` === item.id || i.id === `${item.id}Light`) ?? (tail.length === 2 ? all.find((i) => i.id.endsWith(tail)) : undefined) ?? (mine === null ? undefined : all.find((i) => side(i.id) === mine)) ?? all[0];
  });
}
/** @param {import('../overhead/panel.js').Item} item @returns {[string, string][]} */
export const sourcesOf = (item) => FROM[item.module].map((k) => SOURCES[k]);
