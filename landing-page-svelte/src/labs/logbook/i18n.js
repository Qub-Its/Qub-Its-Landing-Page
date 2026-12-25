// Texts of the pilot logbook.
export const detectLang = () => (/^\/en(\/|$)/.test(location.pathname) || new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'es');

/** Trainers: name and address. */
export const LAB = {
  c172: { es: 'Cessna 172', en: 'Cessna 172', path: 'c172-trainer' },
  mcdu: { es: 'MCDU del A320', en: 'A320 MCDU', path: 'mcdu-trainer' },
  ldg: { es: 'Aterrizaje del A320', en: 'A320 landing', path: 'landing-trainer' },
  pfd: { es: 'PFD del A320', en: 'A320 PFD', path: 'pfd-trainer' },
  g1000: { es: 'Curso G1000', en: 'G1000 course', path: 'g1000-trainer' },
  tko: { es: 'Despegue del 737 MAX', en: '737 MAX takeoff', path: 'takeoff-trainer' },
  ovh: { es: 'Panel superior del 737', en: '737 overhead panel', path: '737-overhead' },
  ovh320: { es: 'Panel superior del A320', en: 'A320 overhead panel', path: 'a320-overhead' },
  chart: { es: 'Cartas de navegación', en: 'Navigation charts', path: 'chart-trainer' },
  e6b: { es: 'Computadora E6B', en: 'E6B computer', path: 'e6b-trainer' },
};

export const UI = {
  es: {
    title: 'Bitácora de piloto', back: '← Labs', backHref: '/labs/', langText: 'EN', langLabel: 'Switch to English', langHref: '/en/labs/logbook/', base: '/labs/',
    intro: 'Tus puntos en todos los simuladores. Se guardan solo en este navegador, sin registro.',
    rank: 'Tu rango', of: (n) => `de ${n} puntos`, missing: (n, r) => `Faltan ${n} puntos para ${r}`, top: 'Tienes el rango más alto', ranks: 'Todos los rangos', from: (n) => `desde ${n}`,
    next: 'Siguiente paso', start: 'Empieza aquí', best: (g) => `Tu mejor nota es ${g}.`, gain: (n) => `Puedes sumar ${n} puntos.`, go: 'Practicar ahora', allDone: 'Lo has completado todo.',
    labs: 'Avance por simulador', open: 'Abrir',
    badges: (n, of) => `Logros: ${n} de ${of}`, earned: (d) => `Conseguido el ${d}`,
    passport: 'Pasaporte', passportNote: 'Un sello por cada aeropuerto real donde aterrices el A320 o vueles la salida publicada con el 737 MAX, con nota C o mejor.', noStamp: 'Sin sello',
    how: 'Cómo se ganan los puntos',
    rules: [['Ejercicio corto o pregunta', '10'], ['Lección de vuelo aprobada o recorrido del panel', '30'], ['Nivel del MCDU', '40, y 20 más sin pistas ni errores'], ['Vuelo, maniobra o ronda de preguntas con nota', 'A\u00a0100 · B\u00a070 · C\u00a040 · D\u00a010']],
    rulesNote: 'Cuenta tu mejor resultado de cada ejercicio, así que repetir solo suma si mejoras. Lo que vuela el instructor no cuenta.',
    keep: 'Guardar y compartir', share: 'Compartir mi rango', shareText: (r, n) => `Soy ${r} con ${n} puntos en los simuladores de Qub-its`, shareDone: 'Imagen descargada.', shareFail: 'No se pudo crear la imagen.',
    copyTitle: 'Llevar el puntaje a otro dispositivo', copyNote: 'La copia lleva tus puntos y tu avance, sin datos personales. En el otro dispositivo, abre esta página y restáurala: se queda con lo mejor de los dos.',
    copy: 'Copiar código', copied: 'Código copiado.', copyFail: 'El navegador no dejó copiar. Descarga el archivo.', download: 'Descargar copia', file: 'bitacora-qub-its.txt',
    paste: 'Pega aquí el código', restore: 'Restaurar', openFile: 'Abrir archivo', bad: 'Ese código no es válido o está incompleto.', restored: (n) => `Copia restaurada: tienes ${n} puntos.`, notKept: 'Este navegador no deja guardar datos, así que la copia no se pudo restaurar.',
    safari: 'En iPhone, iPad y Safari, el navegador borra estos datos si pasas siete días usándolo sin entrar aquí. Guarda una copia de vez en cuando.',
    erase: 'Borrar todo', eraseAsk: 'Se borran los puntos, los logros y el avance de todos los simuladores en este navegador. Los ajustes se conservan.', eraseYes: 'Sí, borrar todo', cancel: 'Cancelar', erased: 'Puntos y avance borrados.',
    blocked: 'Este navegador no deja guardar datos (quizá por el modo privado). Los puntos no se conservarán.',
    game: 'Es un juego para practicar: los rangos no son una licencia ni horas de vuelo.',
  },
  en: {
    title: 'Pilot logbook', back: '← Labs', backHref: '/en/labs/', langText: 'ES', langLabel: 'Cambiar a español', langHref: '/labs/logbook/', base: '/en/labs/',
    intro: 'Your points in every simulator. They are kept only in this browser, with no sign-up.',
    rank: 'Your rank', of: (n) => `of ${n} points`, missing: (n, r) => `${n} points to ${r}`, top: 'You hold the highest rank', ranks: 'All the ranks', from: (n) => `from ${n}`,
    next: 'Next step', start: 'Start here', best: (g) => `Your best grade is ${g}.`, gain: (n) => `You can earn ${n} points.`, go: 'Practise now', allDone: 'You have completed everything.',
    labs: 'Progress by simulator', open: 'Open',
    badges: (n, of) => `Badges: ${n} of ${of}`, earned: (d) => `Earned on ${d}`,
    passport: 'Passport', passportNote: 'One stamp for each real airport where you land the A320 or fly the published departure in the 737 MAX, with grade C or better.', noStamp: 'No stamp',
    how: 'How to earn points',
    rules: [['Short exercise or question', '10'], ['Flying lesson passed or panel tour', '30'], ['MCDU level', '40, plus 20 without hints or errors'], ['Graded flight, manoeuvre or round of questions', 'A\u00a0100 · B\u00a070 · C\u00a040 · D\u00a010']],
    rulesNote: 'Your best result in each exercise counts, so repeating it only adds points if you improve. What the instructor flies does not count.',
    keep: 'Keep and share', share: 'Share my rank', shareText: (r, n) => `I am a ${r} with ${n} points in the Qub-its simulators`, shareDone: 'Image downloaded.', shareFail: 'The image could not be made.',
    copyTitle: 'Take your score to another device', copyNote: 'The backup holds your points and your progress, with no personal data. On the other device, open this page and restore it: it keeps the best of both.',
    copy: 'Copy code', copied: 'Code copied.', copyFail: 'The browser did not allow copying. Download the file.', download: 'Download backup', file: 'qub-its-logbook.txt',
    paste: 'Paste the code here', restore: 'Restore', openFile: 'Open file', bad: 'That code is not valid or is incomplete.', restored: (n) => `Backup restored: you have ${n} points.`, notKept: 'This browser does not allow storing data, so the backup could not be restored.',
    safari: 'On iPhone, iPad and Safari, the browser deletes this data if you use it for seven days without coming here. Keep a backup from time to time.',
    erase: 'Erase everything', eraseAsk: 'This erases the points, the badges and the progress of every simulator in this browser. The settings stay.', eraseYes: 'Yes, erase everything', cancel: 'Cancel', erased: 'Points and progress erased.',
    blocked: 'This browser does not allow storing data (perhaps because of private mode). The points will not be kept.',
    game: 'This is a game for practice: the ranks are not a licence or flight hours.',
  },
};
