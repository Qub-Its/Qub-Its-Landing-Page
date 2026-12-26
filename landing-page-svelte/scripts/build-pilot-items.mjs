// Writes the list of everything that gives points (src/labs/shared/pilot/items.js) and its names (names.js) from the real
// content of the trainers, so that no page has to load the lessons of the others. Run it after adding a lesson, an exercise,
// a graded flight or an airport; check-pilot.mjs fails while the files are out of date.
//   node scripts/build-pilot-items.mjs
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXERCISES as E6B } from '../src/labs/e6b/content/exercises.js';
import { EXERCISES as PFD } from '../src/labs/pfd/content/exercises.js';
import { MANEUVERS as PFD_MAN } from '../src/labs/pfd/lib/maneuvers.js';
import { LESSONS as G1000, progressIds } from '../src/labs/g1000/content/lessons.js';
import { LESSONS as C172 } from '../src/labs/c172/content/lessons.js';
import { MANEUVERS as C172_MAN } from '../src/labs/c172/lib/maneuvers.js';
import { LESSONS as LDG } from '../src/labs/ldg/content/lessons.js';
import { SCENARIO_LIST as LDG_FLIGHTS } from '../src/labs/ldg/lib/scenarios.js';
import { LESSONS as TKO } from '../src/labs/tko/content/lessons.js';
import { SCENARIO_LIST as TKO_FLIGHTS } from '../src/labs/tko/lib/scenarios.js';
import { TOURS } from '../src/labs/ovh/content/tours-737.js';
import { TOURS as TOURS_A320 } from '../src/labs/ovh/content/tours-a320.js';
import { UI as OVH } from '../src/labs/ovh/i18n.js';
import { FLIGHT_NAMES, MODULES as WX } from '../src/labs/wx/content/modules.js';
import { LESSONS as CHART } from '../src/labs/chart/content/lessons.js';
import { FLIGHTS as CHART_FLIGHTS } from '../src/labs/chart/content/flights.js';
import { AIRPORTS } from '../src/labs/shared/world/airports.js';
import { DEPARTURES } from '../src/labs/shared/world/departures.js';
import { LEVELS as MCDU, count } from '../src/labs/mcdu/levels.js';

const at = (name, place) => ({ es: `${name.es}, ${place.es}`, en: `${name.en}, ${place.en}` });
const list = (items, name = (x) => x.name) => items.map((x) => [x.id, name(x)]);

/** Tours and questions of the study page of an overhead panel. */
const overhead = (tours) => ({
  lesson: list(tours),
  grade: Object.keys(OVH.es.scopes).map((k) => [k, { es: `${OVH.es.mode.quiz}: ${OVH.es.scopes[k].toLowerCase()}`, en: `${OVH.en.mode.quiz}: ${OVH.en.scopes[k].toLowerCase()}` }]),
});
/** Trainer → kind → [id, name] in the order in which they are learnt. Kinds: see points.js. */
export const CONTENT = {
  c172: {
    task: list(C172.filter((l) => l.level === 0), (l) => l.task),
    lesson: list(C172.filter((l) => l.level > 0), (l) => l.task),
    grade: list(C172_MAN),
  },
  mcdu: { level: list(MCDU.filter((l) => !l.graded)), grade: list(MCDU.filter((l) => l.graded)) },
  ldg: {
    lesson: list(LDG),
    // Only the situations that the start screen offers, at every airport: the ids are those of its progress.
    grade: AIRPORTS.flatMap((a, i) => LDG_FLIGHTS.filter((s) => s.mvp).map((s) => [i ? `${a.id}:${s.id}` : s.id, i ? at(s.name, a.name) : s.name])),
  },
  pfd: { task: list(PFD, (e) => e.task), grade: list(PFD_MAN) },
  g1000: { task: G1000.flatMap((l) => progressIds(l).map((id) => [id, l.title])) },
  tko: {
    lesson: list(TKO), grade: list(TKO_FLIGHTS),
    departure: DEPARTURES.map((d) => [d.icao, { es: `Salida publicada de ${d.airport.name.es}`, en: `Published departure from ${d.airport.name.en}` }]),
  },
  ovh: overhead(TOURS),
  ovh320: overhead(TOURS_A320),
  wx: { lesson: WX.flatMap((m) => m.lessons), grade: FLIGHT_NAMES },
  chart: { lesson: list(CHART), grade: list(CHART_FLIGHTS) },
  e6b: { task: list(E6B, (e) => e.task) },
};
const map = (f) => Object.fromEntries(Object.entries(CONTENT).map(([lab, kinds]) => [lab, Object.fromEntries(Object.entries(kinds).map(([k, l]) => [k, f(l)]))]));
const steps = Object.fromEntries(MCDU.filter((l) => !l.graded).map((l) => [l.id, count(l)]));
const airports = AIRPORTS.filter((a) => a.icao).map((a) => [a.icao, a.name]);

const HEAD = '// Written by scripts/build-pilot-items.mjs from the content of the trainers. Do not edit by hand.\n';
const lines = (o) => Object.entries(o).map(([lab, kinds]) => `  ${lab}: ${JSON.stringify(kinds)},`).join('\n');
export const FILES = {
  'items.js': `${HEAD}/** @type {Record<string, Record<string, string[]>>} */\nexport const ITEMS = {\n${lines(map((l) => l.map(([id]) => id)))}\n};\n/** Tasks of each MCDU level. @type {Record<string, number>} */\nexport const MCDU_STEPS = ${JSON.stringify(steps)};\n/** Real airports, for the passport. */\nexport const AIRPORT_IDS = ${JSON.stringify(airports.map(([id]) => id))};\n`,
  'names.js': `${HEAD}/** Only the logbook loads them. @type {Record<string, Record<string, Record<string, { es: string, en: string }>>>} */\nexport const NAMES = {\n${lines(map((l) => Object.fromEntries(l.map(([id, n]) => [id, { es: n.es, en: n.en }]))))}\n};\n/** @type {Record<string, { es: string, en: string }>} */\nexport const AIRPORT_NAMES = ${JSON.stringify(Object.fromEntries(airports))};\n`,
};
export const DIR = join(import.meta.dirname, '../src/labs/shared/pilot');
if (process.argv[1] === import.meta.filename) for (const [file, text] of Object.entries(FILES)) { writeFileSync(join(DIR, file), text); console.log(`wrote ${file}`); }
