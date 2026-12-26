// Radio of the tower frequency: what is said, by whom and how it reads on the screen. Aviation English, invented call signs.
// The clips in audio/radio/ are made from this table by scripts/generate-atc-voices.py; run it again after changing a line.
import { AIRPORTS } from '../../shared/world/airports.js';
import { magnetic } from '../../shared/world/runway.js';

/** @typedef {'tower'|'copilot'|'p1'|'p2'|'p3'|'p4'} Speaker */
/** @typedef {{ id: string, by: Speaker, say: string, es?: string, en?: string }} Line say = spelled for the voice; es, en = caption (only the messages for us) */
/** @typedef {{ id: string, lines: Line[] }} Talk */
/** @typedef {import('../../shared/world/runway.js').Runway} Runway */

const DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner'];
const spell = (/** @type {number|string} */ n, width = 1) => [...String(n).padStart(width, '0')].map((d) => DIGITS[Number(d)]).join(' ');
const SIDES = /** @type {Record<string, string>} */ ({ L: ' left', R: ' right', C: ' center' });
/** "28R" → "two eight right" */
export const sayRunway = (/** @type {string} */ id) => spell(id.slice(0, 2)) + (SIDES[id[2]] ?? '');

/** Winds of the situations and the lessons, for a runway of course 070: [from, kt, gust]. Every one needs its own clearance (checked in scripts/check-ldg-atc.mjs). */
export const WINDS = [[0, 0, 0], [50, 5, 0], [70, 5, 0], [70, 6, 0], [70, 8, 0], [90, 15, 8], [160, 10, 0], [160, 15, 0], [160, 20, 5]];
/** Wind direction as a tower gives it: magnetic, to the nearest ten degrees. @param {number} dir true @param {Runway} rw */
const reported = (dir, rw) => (Math.round(magnetic(dir, rw) / 10) * 10) % 360 || 360;
/** Clip of the landing clearance for a runway and a wind (true direction). @param {{ dir: number, kt: number, gust: number }} w @param {Runway} rw */
export const clearanceId = (w, rw) => `${rw.id}-clear-${w.kt < 1 ? 'calm' : `${reported(w.dir, rw)}-${w.kt}${w.gust ? `g${w.kt + w.gust}` : ''}`}`;

/** @param {Runway} rw @returns {Line} */
function clearance(rw, [from, kt, gust]) {
  const dir = (from + rw.hdg - 70 + 360) % 360, deg = String(reported(dir, rw)).padStart(3, '0'), top = kt + gust;
  const wind = kt < 1 ? 'wind calm' : `wind ${spell(deg)} degrees, ${spell(kt)} knots${gust ? `, gusting ${spell(top)}` : ''}`;
  const es = kt < 1 ? 'viento en calma' : `viento ${deg}° ${kt} nudos${gust ? `, rachas de ${top}` : ''}`, en = kt < 1 ? 'wind calm' : `wind ${deg}° ${kt} knots${gust ? `, gusting ${top}` : ''}`;
  return { id: clearanceId({ dir, kt, gust }, rw), by: 'tower', say: `Qubit three two zero, ${wind}, runway ${sayRunway(rw.id)}, cleared to land.`, es: `Qubit 320, ${es}, pista ${rw.id}, autorizados a aterrizar`, en: `Qubit 320, ${en}, runway ${rw.id}, cleared to land` };
}
const unique = (/** @type {Line[]} */ lines) => [...new Map(lines.map((l) => [l.id, l])).values()];

/** Altitude after a go-around, ft: some 3,000 ft above the runway, in round thousands. @param {{ elevFt?: number }} rw */
export const aroundFt = (rw) => Math.round(((rw.elevFt ?? 0) + 3000) / 1000) * 1000;
const AROUND = /** @type {Line} */ ({ id: 'around', by: 'tower', say: 'Qubit three two zero, roger, fly runway heading, climb three thousand feet.', es: 'Qubit 320, recibido, mantenga rumbo de pista y suba a 3.000 pies', en: 'Qubit 320, roger, fly runway heading, climb 3,000 feet' });
/** San José is almost 3,000 ft high. */
const AROUND_6000 = /** @type {Line} */ ({ id: 'around-6000', by: 'tower', say: 'Qubit three two zero, roger, fly runway heading, climb six thousand feet.', es: 'Qubit 320, recibido, mantenga rumbo de pista y suba a 6.000 pies', en: 'Qubit 320, roger, fly runway heading, climb 6,000 feet' });
const VACATE = /** @type {Line} */ ({ id: 'vacate', by: 'tower', say: 'Qubit three two zero, vacate next right, contact ground, one two one decimal seven.', es: 'Qubit 320, salga por la próxima a la derecha y contacte con rodadura en 121,7', en: 'Qubit 320, vacate next right, contact ground 121.7' });
/** At the real airports no exit side and no frequency are given: neither would be the real one. */
const EXIT = /** @type {Line} */ ({ id: 'exit', by: 'tower', say: 'Qubit three two zero, exit when able, contact ground.', es: 'Qubit 320, salga de la pista cuando pueda y contacte con rodadura', en: 'Qubit 320, exit when able, contact ground' });

// Other traffic. We are about to land, so nobody else is cleared onto the runway: they wait, extend, taxi or leave the frequency.
const talk = (/** @type {string} */ id, /** @type {[Speaker, string][]} */ ...lines) => /** @type {Talk} */ ({ id, lines: lines.map(([by, say], i) => ({ id: `${id}-${i + 1}`, by, say })) });
/** Anywhere. */
const COMMON = [
  talk('birds', ['tower', 'All stations, caution, birds reported south of the field.']),
  talk('radio', ['p3', 'Tower, Marina five six, radio check.'], ['tower', 'Marina five six, read you five.']),
  talk('slot', ['tower', 'Volcano two one four, expect departure in five minutes.'], ['p1', 'Roger, five minutes, Volcano two one four.']),
];
/** Naming the runway in use. */
const local = (/** @type {Runway} */ { id, ils }, rwy = sayRunway(id)) => [
  talk(`${id}-hold`, ['tower', `Volcano two one four, hold short runway ${rwy}, traffic on final.`], ['p1', `Holding short ${rwy}, Volcano two one four.`]),
  // Its answer is the same everywhere: one clip.
  talk(`${id}-approach`, ['p2', `Tower, Coral niner one seven, ${ils ? 'established, I L S' : 'on final,'} runway ${rwy}.`], ['tower', 'Coral niner one seven, continue approach, number two.']),
].map((t) => ({ ...t, lines: t.lines.map((l) => (l.id === `${id}-approach-2` ? { ...l, id: 'approach-2' } : l)) }));
/** Only at the practice airport: its frequencies, taxiway and light traffic are fictional. */
const PRACTICE = [
  talk('behind', ['tower', 'Coral eight eight one, behind the landing Airbus, line up runway zero seven, behind.'], ['p2', 'Behind the landing Airbus, line up zero seven, behind, Coral eight eight one.']),
  talk('ready', ['p3', 'Tower, Marina five six, holding point Alpha, ready for departure.'], ['tower', 'Marina five six, hold position, number two for departure.']),
  talk('downwind', ['tower', 'Sierra Papa Kilo, extend downwind, number two, follow the Airbus on final.'], ['p4', 'Extending downwind, traffic in sight, Sierra Papa Kilo.']),
  talk('join', ['p4', 'Tower, Sierra Papa Kilo, Cessna one seven two, ten miles south, inbound for landing.'], ['tower', 'Sierra Papa Kilo, join right downwind, runway zero seven.']),
  talk('ground', ['tower', 'Volcano three zero six, contact ground, one two one decimal seven. Good day.'], ['p1', 'One two one decimal seven, Volcano three zero six, good day.']),
  talk('departure', ['tower', 'Coral four zero two, contact departure, one one niner decimal three.'], ['p2', 'One one niner decimal three, Coral four zero two.']),
  talk('taxi', ['p3', 'Marina seven one, request taxi.'], ['tower', 'Marina seven one, taxi to holding point Alpha, runway zero seven.']),
  talk('altimeter', ['p1', 'Tower, Volcano two one four, confirm Q N H.'], ['tower', 'Volcano two one four, Q N H one zero one three.']),
  talk('orbit', ['tower', 'Sierra Papa Kilo, make one orbit left, report complete.'], ['p4', 'One orbit left, wilco, Sierra Papa Kilo.']),
];
/** Only at the real airports: airliners, with no frequencies or taxiways, which would not be the real ones. */
const REAL = [
  talk('gate', ['tower', 'Volcano three zero six, contact ground. Good day.'], ['p1', 'Over to ground, Volcano three zero six, good day.']),
  talk('leaving', ['tower', 'Coral four zero two, contact departure.'], ['p2', 'Contact departure, Coral four zero two, so long.']),
  talk('sequence', ['p3', 'Tower, Marina five six, ready in sequence.'], ['tower', 'Marina five six, roger, hold position, number two.']),
  talk('speed', ['tower', 'Coral niner one seven, reduce to final approach speed, Airbus ahead on short final.'], ['p2', 'Reducing, traffic in sight, Coral niner one seven.']),
  talk('wake', ['p1', 'Tower, Volcano eight zero five, how many ahead of us?'], ['tower', 'Volcano eight zero five, you are number three, after two arrivals.']),
  talk('ride', ['tower', 'Marina seven one, any turbulence on final?'], ['p3', 'Light chop below one thousand, Marina seven one.']),
];

/** Everything that can be heard on the approach to a runway. @param {Runway} rw */
export function frequency(rw) {
  // Not by its number: San José has a runway 07 too.
  const practice = rw.lat === undefined, say = sayRunway(rw.id);
  return {
    clearances: unique(WINDS.map((w) => clearance(rw, w))),
    readback: /** @type {Line} */ ({ id: `${rw.id}-readback`, by: 'copilot', say: `Cleared to land, runway ${say}, Qubit three two zero.`, es: `Autorizados a aterrizar, pista ${rw.id}, Qubit 320`, en: `Cleared to land, runway ${rw.id}, Qubit 320` }),
    around: aroundFt(rw) === 6000 ? AROUND_6000 : AROUND, leave: practice ? VACATE : EXIT,
    chatter: [...COMMON, ...local(rw), ...(practice ? PRACTICE : REAL)],
  };
}

/** Every line that has a clip. @type {Line[]} */
export const LINES = unique(AIRPORTS.flatMap(({ runway }) => { const f = frequency(runway); return [...f.clearances, f.readback, f.around, f.leave, ...f.chatter.flatMap((c) => c.lines)]; }));
