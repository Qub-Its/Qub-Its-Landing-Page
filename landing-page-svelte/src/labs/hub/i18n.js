// Texts of the index of the aviation lab. The trainers are in catalog.js.
export const detectLang = () => (/^\/en(\/|$)/.test(location.pathname) || new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'es');

export const UI = {
  es: {
    home: '/', homeLabel: 'Qub-its, inicio', menu: 'Secciones', langText: 'EN', langLabel: 'Switch to English', langHref: '/en/labs/',
    nav: { fly: 'Volar', deck: 'Cabina', desk: 'Planificar' }, logbook: 'Bitácora',
    title: 'Lab de aviación', intro: 'Simuladores y entrenamientos de vuelo que se abren en el navegador. Gratis y sin registro.',
    start: 'Empezar con el Cessna 172', all: 'Ver el índice',
    flight: 'Un vuelo completo, de principio a fin', flightText: 'Cada entrenamiento ocupa su lugar en el vuelo. Elige por dónde entrar.', flightLabel: 'Entrenamientos por fase del vuelo',
    first: 'Empieza aquí', open: 'Abrir', points: (n, of) => `${n} de ${of} puntos`,
    logTitle: 'Bitácora de piloto', logText: 'Cada lección suma puntos. Sube de alumno piloto a comandante, gana logros y sella tu pasaporte de aeropuertos.', logOpen: 'Abrir la bitácora', rank: 'Tu rango', total: (n) => `${n} puntos`,
    legal: 'Hecho para aprender y practicar. No sirve para entrenamiento oficial ni para navegar, y no tiene relación con Airbus, Boeing, Cessna ni Garmin.', by: 'Un proyecto de Qub-its',
  },
  en: {
    home: '/en/', homeLabel: 'Qub-its, home', menu: 'Sections', langText: 'ES', langLabel: 'Cambiar a español', langHref: '/labs/',
    nav: { fly: 'Fly', deck: 'Flight deck', desk: 'Plan' }, logbook: 'Logbook',
    title: 'Aviation lab', intro: 'Flight simulators and training that open in your browser. Free, with no sign-up.',
    start: 'Start with the Cessna 172', all: 'See the index',
    flight: 'A whole flight, from start to finish', flightText: 'Each trainer has its place in the flight. Choose where to join.', flightLabel: 'Trainers by phase of flight',
    first: 'Start here', open: 'Open', points: (n, of) => `${n} of ${of} points`,
    logTitle: 'Pilot logbook', logText: 'Every lesson earns points. Rise from student pilot to captain, collect badges and stamp your airport passport.', logOpen: 'Open the logbook', rank: 'Your rank', total: (n) => `${n} points`,
    legal: 'Made for learning and practice. Not for official training or navigation, and not affiliated with Airbus, Boeing, Cessna or Garmin.', by: 'A Qub-its project',
  },
};
