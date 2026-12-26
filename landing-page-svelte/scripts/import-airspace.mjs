// Writes src/labs/chart/data/airspace.js, the controlled airspace of the navigation chart course, from the FAA's Coded
// Instrument Flight Procedures (public domain), the file of scripts/import-airports.mjs. Run by hand when the chart is renewed.
//   node scripts/import-airspace.mjs <path to FAACIFP18>
import { readFileSync, writeFileSync } from 'node:fs';
import { toMetres } from '../src/labs/chart/lib/geo.js';

const WANTED = ['KSAN', 'KMYF', 'KSEE', 'KRNM', 'KSDM', 'KNZY', 'KNRS', 'KCRQ'], NM = 1852;
const file = process.argv[2];
if (!file) { console.error('usage: node scripts/import-airspace.mjs <FAACIFP18>'); process.exit(1); }
const all = readFileSync(file, 'latin1').split('\n'), cycle = all[0].slice(35, 39);
const angle = (s) => { const m = /^([NSEW])(\d{2,3})(\d{2})(\d{2})(\d{2})$/.exec(s); if (!m) throw new Error(`bad coordinate ${s}`); return (/[SW]/.test(m[1]) ? -1 : 1) * (+m[2] + m[3] / 60 + (+m[4] + m[5] / 100) / 3600); };
const point = (s) => (s.trim() ? toMetres({ lat: angle(s.slice(0, 9)), lon: angle(s.slice(9, 19)) }) : null);
const feet = (s) => { const v = s.trim(); if (v === 'GND') return 0; if (!/^\d{5}$/.test(v)) throw new Error(`bad height ${v}`); return Number(v); };

// Columns of ARINC 424 airspace records: 10-14 airport, 17 class, 31 kind of side (E in 32 = last), 33-51 point, 52-70 centre
// of the arc, 71-74 its radius in tenths of a mile, 82-86 floor, 88-92 ceiling, 94 on the name.
const zones = []; let open = null;
for (const l of all) {
  if (!l.startsWith('SUSAUC') || !WANTED.includes(l.slice(9, 13))) continue;
  if (!open) { open = { airport: l.slice(9, 13), cls: l[16], floor: feet(l.slice(81, 86)), top: feet(l.slice(87, 92)), sides: [] }; zones.push(open); }
  open.sides.push({ kind: l[30], at: point(l.slice(32, 51)), centre: point(l.slice(51, 70)), radius: (Number(l.slice(70, 74)) / 10) * NM });
  if (l[31] === 'E') open = null;
}
function outline({ sides }) {
  const out = [];
  sides.forEach((s, i) => {
    if (s.kind === 'C') { for (let k = 0; k < 72; k++) out.push([s.centre[0] + s.radius * Math.sin((k * Math.PI) / 36), s.centre[1] + s.radius * Math.cos((k * Math.PI) / 36)]); return; }
    out.push(s.at);
    if (s.kind !== 'R' && s.kind !== 'L') return; // G and H: straight at this size
    const next = (sides[i + 1] ?? sides[0]).at, from = Math.atan2(s.at[0] - s.centre[0], s.at[1] - s.centre[1]), r = Math.hypot(s.at[0] - s.centre[0], s.at[1] - s.centre[1]);
    let to = Math.atan2(next[0] - s.centre[0], next[1] - s.centre[1]);
    if (s.kind === 'R') while (to <= from) to += 2 * Math.PI; else while (to >= from) to -= 2 * Math.PI;
    const n = Math.ceil(Math.abs(to - from) / 0.09);
    for (let k = 1; k < n; k++) { const a = from + ((to - from) * k) / n; out.push([s.centre[0] + r * Math.sin(a), s.centre[1] + r * Math.cos(a)]); }
  });
  return out.flatMap((p) => p.map(Math.round));
}
const seen = {}, lines = zones.map((z) => { const n = seen[z.airport] = (seen[z.airport] ?? 0) + 1; return `  { id: '${z.airport}-${n}', airport: '${z.airport}', cls: '${z.cls}', floor: ${z.floor}, top: ${z.top}, line: [${outline(z).join(',')}] },`; });
writeFileSync(new URL('../src/labs/chart/data/airspace.js', import.meta.url), `// Written by scripts/import-airspace.mjs from the FAA CIFP, cycle ${cycle}. Do not edit by hand.\n// floor, top: feet above the sea (0 = the ground). line: east, north, east, north… in metres from San Diego International.\n/** @typedef {{ id: string, airport: string, cls: 'B'|'D', floor: number, top: number, line: number[] }} Zone */\n/** @type {Zone[]} */\nexport const ZONES = [\n${lines.join('\n')}\n];\n`);
console.log(zones.length, 'zones');
