// Writes src/labs/shared/world/airports.data.js and departures.data.js from the FAA's Coded Instrument Flight Procedures (public domain).
// Run by hand when the data has to be renewed; the build does not use it. The cycles (28 days) are at
// https://www.faa.gov/air_traffic/flight_info/aeronav/digital_products/cifp/download/
//   node scripts/import-airports.mjs <path to FAACIFP18>
import { readFileSync, writeFileSync } from 'node:fs';

/** Landing runway of each airport of the catalogue. */
const WANTED = { KSFO: '28R', KJFK: '31L', KSAN: '27' };
/** Published departure of each airport, with the transition flown after its common part (null = none), as coded in the file. */
const DEPARTURES = { KSFO: { id: 'TRUKN2', coded: 'RW28B', transition: null }, KJFK: { id: 'SKORR6', coded: 'RW31B', transition: 'YNKEE' }, KSAN: { id: 'ZZOOO4', coded: 'RW27', transition: 'CENZA' } };
const round = (v, n) => Number(v.toFixed(n));

const file = process.argv[2];
if (!file) { console.error('usage: node scripts/import-airports.mjs <FAACIFP18>'); process.exit(1); }
const lines = readFileSync(file, 'latin1').split('\n');
/** N37365011 / W122212901: degrees, minutes, seconds and hundredths. */
const angle = (s) => {
  const m = /^([NSEW])(\d{2,3})(\d{2})(\d{2})(\d{2})$/.exec(s);
  if (!m) throw new Error(`bad coordinate ${s}`);
  return round((m[1] === 'S' || m[1] === 'W' ? -1 : 1) * (+m[2] + m[3] / 60 + (+m[4] + m[5] / 100) / 3600), 7);
};
/** E0140 → 14, W0130 → −13. */
const variation = (s) => (s[0] === 'W' ? -1 : 1) * Number(s.slice(1)) / 10;
const cycle = lines[0].slice(35, 39); // header record: 13 = part of the volume, then the cycle

const out = {};
for (const [icao, landing] of Object.entries(WANTED)) {
  const own = lines.filter((l) => l.startsWith(`SUSAP ${icao}`)), of = (section) => own.filter((l) => l[12] === section);
  const ref = of('A')[0], ends = {};
  for (const l of of('G')) {
    const m = /^(\d{5})(\d{4}) ([NS]\d{8})([EW]\d{9}).{9}.\d{5}(\d{5}|-\d{4})(\d{4})(\d{2})(\d{3})/.exec(l.slice(22));
    if (!m) throw new Error(`runway record not understood: ${l}`);
    ends[l.slice(15, 18).trim()] = { lat: angle(m[3]), lon: angle(m[4]), magnetic: +m[2] / 10, lengthFt: +m[1], elevFt: +m[5], displacedFt: +m[6], tchFt: +m[7], widthFt: +m[8] };
  }
  const ils = of('I').find((l) => l.slice(29, 32).trim() === landing && /^\d{3}$/.test(l.slice(87, 90)));
  // Without a glide slope, the angle comes from the approaches that end on this runway.
  const rnav = own.filter((l) => l[12] === 'F' && l.slice(13, 19).startsWith(`R${landing}`) && l.slice(29, 34).trim() === `RW${landing}`).map((l) => Number(l.slice(102, 106)) / -100).find((v) => v > 0);
  out[icao] = {
    ref: { lat: angle(ref.slice(32, 41)), lon: angle(ref.slice(41, 51)) }, elevFt: Number(ref.slice(56, 61)), magVar: variation(ref.slice(51, 56)), landing,
    gpDeg: ils ? Number(ils.slice(87, 90)) / 100 : rnav, ils: ils ? { ident: ils.slice(13, 17).trim(), freq: (Number(ils.slice(22, 27)) / 100).toFixed(2) } : null, ends,
  };
  if (!out[icao].gpDeg) throw new Error(`${icao}: no glide path angle`);
}
writeFileSync(new URL('../src/labs/shared/world/airports.data.js', import.meta.url), `// Written by scripts/import-airports.mjs from the FAA CIFP. Do not edit by hand.
// lat, lon: landing threshold (after any displacement). lengthFt: the whole runway. tchFt: height over the threshold on the glide path.
export const CYCLE = '${cycle}';
/** @type {Record<string, { ref: { lat: number, lon: number }, elevFt: number, magVar: number, landing: string, gpDeg: number, ils: { ident: string, freq: string }|null,
 *   ends: Record<string, { lat: number, lon: number, magnetic: number, lengthFt: number, elevFt: number, displacedFt: number, tchFt: number, widthFt: number }> }>} */
export const AIRPORT_DATA = {
${Object.entries(out).map(([k, v]) => { const { ends, ...a } = v; return `  ${k}: {\n    ${JSON.stringify(a).slice(1, -1)}, "ends": {\n${Object.entries(ends).map(([id, e]) => `      "${id}": ${JSON.stringify(e)},`).join('\n')}\n    },\n  },`; }).join('\n')}
};
`);

// Departures: ARINC 424 legs (VA = heading to an altitude, DF = direct to a fix, TF = track between fixes).
const feet = (s) => { const v = s.trim(); return v === '' ? null : v.startsWith('FL') ? Number(v.slice(2)) * 100 : Number(v); };
const departures = {};
for (const [icao, { id, coded, transition }] of Object.entries(DEPARTURES)) {
  // The name in the file is the fix and the number: TRUKN2.
  const own = lines.filter((l) => l.startsWith(`SUSAP ${icao}`)), rows = own.filter((l) => l[12] === 'D' && l.slice(13, 19).trim() === id);
  const part = (name) => rows.filter((l) => l.slice(20, 25).trim() === name && (l[38] === '0' || l[38] === '1')).sort((a, b) => Number(a.slice(26, 29)) - Number(b.slice(26, 29)));
  const legs = [];
  for (const [i, l] of [...part(coded), ...(transition ? part(transition) : [])].entries()) {
    const type = l.slice(47, 49), fix = l.slice(29, 34).trim(), alt = l[82], a1 = feet(l.slice(84, 89)), a2 = feet(l.slice(89, 94)), kt = Number(l.slice(99, 102)) || null;
    if (type === 'IF' && legs.at(-1)?.fix === fix) continue; // the transition starts where the common part ended
    if (!['VA', 'DF', 'TF'].includes(type)) throw new Error(`${icao} ${id}: leg ${i} is of type ${type}`);
    if (![' ', '+', 'B'].includes(alt)) throw new Error(`${icao} ${id}: altitude rule ${alt}`);
    if (kt && l[117] !== '-') throw new Error(`${icao} ${id}: speed rule ${l[117]}`);
    legs.push({ type, ...(fix && { fix }), ...(type === 'VA' && { magnetic: Number(l.slice(70, 74)) / 10 }), ...('LR'.includes(l[43]) && { turn: l[43] }), ...(l[40] === 'Y' && { flyOver: true }),
      ...(alt === '+' && { minFt: a1 }), ...(alt === 'B' && { maxFt: a1, minFt: a2 }), ...(kt && { maxKt: kt }) });
  }
  if (!legs.length) throw new Error(`${icao}: no ${id}`);
  const fixes = {};
  for (const { fix } of legs) if (fix) {
    const l = own.find((x) => x[12] === 'C' && x.slice(13, 18).trim() === fix) ?? lines.find((x) => x.startsWith('SUSAEAENRT') && x.slice(13, 18).trim() === fix);
    if (!l) throw new Error(`${icao}: no position for ${fix}`);
    fixes[fix] = { lat: angle(l.slice(32, 41)), lon: angle(l.slice(41, 51)) };
  }
  departures[icao] = { id, runway: WANTED[icao], transition, legs, fixes };
}
writeFileSync(new URL('../src/labs/shared/world/departures.data.js', import.meta.url), `// Written by scripts/import-airports.mjs from the FAA CIFP, cycle ${cycle}. Do not edit by hand.
// Legs as published: VA = heading until an altitude, DF = direct to a fix, TF = track to a fix. magnetic: heading, deg. minFt, maxFt, maxKt: limits at the
// end of the leg, above sea level and indicated. flyOver: pass over the fix before turning.
export const DEPARTURE_CYCLE = '${cycle}';
/** @typedef {{ type: 'VA'|'DF'|'TF', fix?: string, magnetic?: number, turn?: 'L'|'R', flyOver?: boolean, minFt?: number, maxFt?: number, maxKt?: number }} CodedLeg */
/** @type {Record<string, { id: string, runway: string, transition: string|null, legs: CodedLeg[], fixes: Record<string, { lat: number, lon: number }> }>} */
export const DEPARTURE_DATA = {
${Object.entries(departures).map(([k, d]) => `  ${k}: { id: '${d.id}', runway: '${d.runway}', transition: ${d.transition ? `'${d.transition}'` : 'null'},\n    legs: [\n${d.legs.map((l) => `      ${JSON.stringify(l)},`).join('\n')}\n    ],\n    fixes: ${JSON.stringify(d.fixes)} },`).join('\n')}
};
`);
console.log(`cycle ${cycle}: ${Object.entries(out).map(([k, v]) => `${k} ${v.landing} ${v.gpDeg}° ${v.ils?.ident ?? 'RNAV'}`).join(', ')}`);
