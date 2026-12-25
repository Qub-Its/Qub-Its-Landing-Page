// Radio of the tower frequency: what is said, by whom and how it reads on the screen. Aviation English, invented call signs.
// The clips in audio/radio/ are made from this table by scripts/generate-atc-voices.py; run it again after changing a line.

/** @typedef {'tower'|'copilot'|'p1'|'p2'|'p3'|'p4'} Speaker */
/** @typedef {{ id: string, by: Speaker, say: string, es?: string, en?: string }} Line say = spelled for the voice; es, en = caption (only the messages for us) */

const DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner'];
const spell = (/** @type {number} */ n, width = 1) => [...String(n).padStart(width, '0')].map((d) => DIGITS[Number(d)]).join(' ');

/** Winds of the situations and the lessons: [from, kt, gust]. Every one needs its own clearance (checked in scripts/check-ldg-atc.mjs). */
export const WINDS = [[0, 0, 0], [50, 5, 0], [70, 5, 0], [70, 6, 0], [70, 8, 0], [90, 15, 8], [160, 10, 0], [160, 15, 0], [160, 20, 5]];
/** Clip of the landing clearance for a wind. @param {{ dir: number, kt: number, gust: number }} w */
export const clearanceId = (w) => (w.kt < 1 ? 'clear-calm' : `clear-${w.dir}-${w.kt}${w.gust ? `g${w.kt + w.gust}` : ''}`);

/** @returns {Line} */
function clearance([dir, kt, gust]) {
  const id = clearanceId({ dir, kt, gust }), deg = String(dir).padStart(3, '0'), top = kt + gust;
  const wind = kt < 1 ? 'wind calm' : `wind ${spell(dir, 3)} degrees, ${spell(kt)} knots${gust ? `, gusting ${spell(top)}` : ''}`;
  const es = kt < 1 ? 'viento en calma' : `viento ${deg}° ${kt} nudos${gust ? `, rachas de ${top}` : ''}`, en = kt < 1 ? 'wind calm' : `wind ${deg}° ${kt} knots${gust ? `, gusting ${top}` : ''}`;
  return { id, by: 'tower', say: `Qubit three two zero, ${wind}, runway zero seven, cleared to land.`, es: `Qubit 320, ${es}, pista 07, autorizados a aterrizar`, en: `Qubit 320, ${en}, runway 07, cleared to land` };
}

/** Messages for our aircraft. @type {Line[]} */
export const OWN = [
  ...WINDS.map(clearance),
  { id: 'readback', by: 'copilot', say: 'Cleared to land, runway zero seven, Qubit three two zero.', es: 'Autorizados a aterrizar, pista 07, Qubit 320', en: 'Cleared to land, runway 07, Qubit 320' },
  { id: 'vacate', by: 'tower', say: 'Qubit three two zero, vacate next right, contact ground, one two one decimal seven.', es: 'Qubit 320, salga por la próxima a la derecha y contacte con rodadura en 121,7', en: 'Qubit 320, vacate next right, contact ground 121.7' },
  { id: 'around', by: 'tower', say: 'Qubit three two zero, roger, fly runway heading, climb three thousand feet.', es: 'Qubit 320, recibido, mantenga rumbo de pista y suba a 3.000 pies', en: 'Qubit 320, roger, fly runway heading, climb 3,000 feet' },
];

// Other traffic. We are about to land, so nobody else is cleared onto the runway: they wait, extend, taxi or leave the frequency.
const talk = (/** @type {string} */ id, /** @type {[Speaker, string][]} */ ...lines) => ({ id, lines: lines.map(([by, say], i) => /** @type {Line} */ ({ id: `${id}-${i + 1}`, by, say })) });
export const CHATTER = [
  talk('hold', ['tower', 'Volcano two one four, hold short runway zero seven, traffic on final.'], ['p1', 'Holding short zero seven, Volcano two one four.']),
  talk('behind', ['tower', 'Coral eight eight one, behind the landing Airbus, line up runway zero seven, behind.'], ['p2', 'Behind the landing Airbus, line up zero seven, behind, Coral eight eight one.']),
  talk('ready', ['p3', 'Tower, Marina five six, holding point Alpha, ready for departure.'], ['tower', 'Marina five six, hold position, number two for departure.']),
  talk('downwind', ['tower', 'Sierra Papa Kilo, extend downwind, number two, follow the Airbus on final.'], ['p4', 'Extending downwind, traffic in sight, Sierra Papa Kilo.']),
  talk('join', ['p4', 'Tower, Sierra Papa Kilo, Cessna one seven two, ten miles south, inbound for landing.'], ['tower', 'Sierra Papa Kilo, join right downwind, runway zero seven.']),
  talk('ground', ['tower', 'Volcano three zero six, contact ground, one two one decimal seven. Good day.'], ['p1', 'One two one decimal seven, Volcano three zero six, good day.']),
  talk('departure', ['tower', 'Coral four zero two, contact departure, one one niner decimal three.'], ['p2', 'One one niner decimal three, Coral four zero two.']),
  talk('taxi', ['p3', 'Marina seven one, request taxi.'], ['tower', 'Marina seven one, taxi to holding point Alpha, runway zero seven.']),
  talk('altimeter', ['p1', 'Tower, Volcano two one four, confirm Q N H.'], ['tower', 'Volcano two one four, Q N H one zero one three.']),
  talk('birds', ['tower', 'All stations, caution, birds reported south of the field.']),
  talk('approach', ['p2', 'Tower, Coral niner one seven, established, I L S runway zero seven.'], ['tower', 'Coral niner one seven, continue approach, number two.']),
  talk('radio', ['p3', 'Tower, Marina five six, radio check.'], ['tower', 'Marina five six, read you five.']),
  talk('slot', ['tower', 'Volcano two one four, expect departure in five minutes.'], ['p1', 'Roger, five minutes, Volcano two one four.']),
  talk('orbit', ['tower', 'Sierra Papa Kilo, make one orbit left, report complete.'], ['p4', 'One orbit left, wilco, Sierra Papa Kilo.']),
];

/** Every line that has a clip. @type {Line[]} */
export const LINES = [...OWN, ...CHATTER.flatMap((c) => c.lines)];
