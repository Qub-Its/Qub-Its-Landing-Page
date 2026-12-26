// The index of the aviation lab: the only list of trainers for the page /labs/ and for the home page. Pure.
// A new trainer needs an entry here, a picture in img/<id>.webp (800 × 500) and, if it has one, its place in the flight.
/** @typedef {{ es: string, en: string }} Text */
/** @typedef {{ id: string, path: string, group: string, phase: string, craft: Text, name: Text, short: Text, about: Text, tags: { es: string[], en: string[] }, home?: true, first?: true }} Lab */

/** Order of the page. */
export const GROUPS = [
  { id: 'fly', es: ['Ponte a los mandos', 'Despega, maniobra y aterriza con teclado, mando de juego o pantalla táctil.'], en: ['Take the controls', 'Take off, manoeuvre and land with keyboard, game controller or touch screen.'] },
  { id: 'deck', es: ['Conoce la cabina', 'Aprende qué dice cada pantalla y qué hace cada botón, a tu ritmo.'], en: ['Know the flight deck', 'Learn what each display says and what each button does, at your own pace.'] },
  { id: 'desk', es: ['Antes y después del vuelo', 'Haz las cuentas antes de salir y anota lo que has conseguido.'], en: ['Before and after the flight', 'Work out the numbers before you go and log what you have achieved.'] },
];

/** Phases of a flight, from left to right on the profile: `x` and `y` in its 900 × 100 drawing, `tilt` of the aeroplane in degrees. */
export const PHASES = [
  { id: 'plan', es: 'Planificación', en: 'Planning', x: 50, y: 100, tilt: 0 },
  { id: 'cockpit', es: 'Cabina', en: 'Cockpit set-up', x: 150, y: 100, tilt: 0 },
  { id: 'route', es: 'Ruta', en: 'Route', x: 250, y: 100, tilt: 0 },
  { id: 'takeoff', es: 'Despegue', en: 'Takeoff', x: 350, y: 100, tilt: -8 },
  { id: 'climb', es: 'Ascenso', en: 'Climb', x: 446, y: 52, tilt: -24 },
  { id: 'work', es: 'Maniobras', en: 'Manoeuvres', x: 550, y: 10, tilt: 0 },
  { id: 'cruise', es: 'Crucero', en: 'Cruise', x: 650, y: 10, tilt: 0 },
  { id: 'landing', es: 'Aterrizaje', en: 'Landing', x: 750, y: 100, tilt: -5 },
  { id: 'after', es: 'Tras el vuelo', en: 'After the flight', x: 850, y: 100, tilt: 0 },
];
/** Line of the profile through those points. */
export const PROFILE = 'M0 100H350C430 100 450 10 550 10H650C690 10 700 100 750 100H900';

/** @type {Lab[]} */
export const CATALOG = [
  { id: 'c172', path: 'c172-trainer', group: 'fly', phase: 'work', home: true, first: true, craft: { es: 'Cessna 172', en: 'Cessna 172' },
    name: { es: 'Simulador del Cessna 172', en: 'Cessna 172 simulator' }, short: { es: 'Cessna 172', en: 'Cessna 172' },
    about: { es: 'Aprende a volar en el avión de escuela: lecciones paso a paso, maniobras con nota, viento cruzado y pedales.', en: 'Learn to fly in the classic training aeroplane: step-by-step lessons, graded manoeuvres, crosswind and pedals.' },
    tags: { es: ['Lecciones', 'Cabina 3D', 'Maniobras con nota'], en: ['Lessons', '3D cockpit', 'Graded manoeuvres'] } },
  { id: 'tko', path: 'takeoff-trainer', group: 'fly', phase: 'takeoff', home: true, craft: { es: 'Boeing 737 MAX', en: 'Boeing 737 MAX' },
    name: { es: 'Despegue del 737 MAX', en: '737 MAX takeoff' }, short: { es: 'Despegue 737 MAX', en: '737 MAX takeoff' },
    about: { es: 'Acelera, rota y sube desde la cabina 3D. Practica el despegue abortado y salidas publicadas de aeropuertos reales.', en: 'Accelerate, rotate and climb from the 3D cockpit. Practise the rejected takeoff and published departures from real airports.' },
    tags: { es: ['Lecciones', 'Cabina 3D', 'Salidas reales'], en: ['Lessons', '3D cockpit', 'Real departures'] } },
  { id: 'ldg', path: 'landing-trainer', group: 'fly', phase: 'landing', home: true, craft: { es: 'Airbus A320', en: 'Airbus A320' },
    name: { es: 'Aterrizaje del A320', en: 'A320 landing' }, short: { es: 'Aterrizaje A320', en: 'A320 landing' },
    about: { es: 'Lleva el A320 hasta la pista con la torre en la radio y revisa la repetición con tu nota.', en: 'Bring the A320 down to the runway with the tower on the radio, then review the replay with your grade.' },
    tags: { es: ['Lecciones', 'Cabina 3D', 'Pistas reales'], en: ['Lessons', '3D cockpit', 'Real runways'] } },
  { id: 'pfd', path: 'pfd-trainer', group: 'deck', phase: 'climb', craft: { es: 'Airbus A320', en: 'Airbus A320' },
    name: { es: 'Pantalla de vuelo (PFD)', en: 'Primary flight display (PFD)' }, short: { es: 'PFD del A320', en: 'A320 PFD' },
    about: { es: 'Lee la actitud, la velocidad, la altitud y los modos del piloto automático de un vistazo.', en: 'Read attitude, speed, altitude and autopilot modes at a glance.' },
    tags: { es: ['Ejercicios', 'Maniobras con nota'], en: ['Exercises', 'Graded manoeuvres'] } },
  { id: 'mcdu', path: 'mcdu-trainer', group: 'deck', phase: 'route', craft: { es: 'Airbus A320', en: 'Airbus A320' },
    name: { es: 'Computadora de vuelo (MCDU)', en: 'Flight management (MCDU)' }, short: { es: 'MCDU del A320', en: 'A320 MCDU' },
    about: { es: 'Carga la ruta, el combustible y las velocidades, y resuelve cambios en pleno vuelo.', en: 'Load the route, the fuel and the speeds, and deal with changes in flight.' },
    tags: { es: ['Niveles', 'Vuelos con nota', 'Mapa 3D'], en: ['Levels', 'Graded flights', '3D map'] } },
  { id: 'g1000', path: 'g1000-trainer', group: 'deck', phase: 'cruise', craft: { es: 'Cessna 172', en: 'Cessna 172' },
    name: { es: 'Curso del Garmin G1000', en: 'Garmin G1000 course' }, short: { es: 'Curso G1000', en: 'G1000 course' },
    about: { es: 'Domina las dos pantallas digitales del Cessna: radios, navegación y plan de vuelo.', en: 'Master the two digital displays of the Cessna: radios, navigation and flight plan.' },
    tags: { es: ['Curso guiado', 'Escenas 3D'], en: ['Guided course', '3D scenes'] } },
  { id: 'ovh', path: '737-overhead', group: 'deck', phase: 'cockpit', craft: { es: 'Boeing 737 MAX', en: 'Boeing 737 MAX' },
    name: { es: 'Panel superior del 737 MAX', en: '737 MAX overhead panel' }, short: { es: 'Panel 737 MAX', en: '737 MAX panel' },
    about: { es: 'Mueve cada interruptor, mira qué luces responden e imprime el panel para la pared.', en: 'Move every switch, see which lights respond and print the panel for your wall.' },
    tags: { es: ['Recorridos', 'Preguntas', 'Para imprimir'], en: ['Tours', 'Quiz', 'Printable'] } },
  { id: 'ovh320', path: 'a320-overhead', group: 'deck', phase: 'cockpit', craft: { es: 'Airbus A320', en: 'Airbus A320' },
    name: { es: 'Panel superior del A320', en: 'A320 overhead panel' }, short: { es: 'Panel A320', en: 'A320 panel' },
    about: { es: 'Entiende la cabina a oscuras de Airbus: pulsa cada botón, mira qué se enciende e imprime el panel.', en: 'Understand the Airbus dark cockpit: push every button, see what lights up and print the panel.' },
    tags: { es: ['Recorridos', 'Preguntas', 'Para imprimir'], en: ['Tours', 'Quiz', 'Printable'] } },
  { id: 'chart', path: 'chart-trainer', group: 'desk', phase: 'plan', craft: { es: 'Para cualquier avión', en: 'For any aircraft' },
    name: { es: 'Cartas de navegación', en: 'Navigation charts' }, short: { es: 'Cartas', en: 'Charts' },
    about: { es: 'Aprende a leer una carta real de San Diego levantada en 3D y navega con ella en cuatro vuelos con nota.', en: 'Learn to read a real chart of San Diego raised in 3D, and navigate with it in four graded flights.' },
    tags: { es: ['Lecciones', 'Carta en 3D', 'Vuelos con nota'], en: ['Lessons', '3D chart', 'Graded flights'] } },
  { id: 'e6b', path: 'e6b-trainer', group: 'desk', phase: 'plan', craft: { es: 'Para cualquier avión', en: 'For any aircraft' },
    name: { es: 'Computadora de vuelo E6B', en: 'E6B flight computer' }, short: { es: 'E6B', en: 'E6B' },
    about: { es: 'Calcula tiempo, combustible y viento con la regla circular que los pilotos usan desde hace décadas.', en: 'Work out time, fuel and wind with the circular slide rule pilots have used for decades.' },
    tags: { es: ['Ejercicios', 'Práctica sin fin'], en: ['Exercises', 'Endless practice'] } },
  { id: 'wx', path: 'weather-course', group: 'desk', phase: 'plan', craft: { es: 'Para cualquier avión', en: 'For any aircraft' },
    name: { es: 'Meteorología para pilotos', en: 'Weather for pilots' }, short: { es: 'Meteorología', en: 'Weather' },
    about: { es: 'Mueve el cielo, lee METAR y TAF, y decide si sales, con el clima de Costa Rica.', en: 'Move the sky, read METAR and TAF, and decide whether you go, with the climate of Costa Rica.' },
    tags: { es: ['25 lecciones', 'Práctica sin fin', 'Vuelos con nota'], en: ['25 lessons', 'Endless practice', 'Graded flights'] } },
];
/** The pilot logbook keeps the score of the others: it is not a trainer. */
export const LOGBOOK = { id: 'logbook', path: 'logbook', phase: 'after', short: { es: 'Bitácora', en: 'Logbook' } };
/** @param {'es'|'en'} lang @param {string} path */
export const hrefOf = (lang, path) => `${lang === 'en' ? '/en' : ''}/labs/${path}/`;
