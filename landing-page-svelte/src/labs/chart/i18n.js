// UI strings of the navigation chart course. The language comes from the path: /en/... is English, anything else Spanish.
export function detectLang() { return /^\/en(\/|$)/.test(location.pathname) ? 'en' : 'es'; }

export const UI = {
  es: {
    title: 'Cartas de navegación', back: '← Labs', backHref: '/labs/', nav: 'Más', langLabel: 'Switch to English', langText: 'EN', langHref: '/en/labs/chart-trainer/', modes: 'Modo', mode: { learn: 'Lecciones', explore: 'Explorar' },
    board: 'Carta de San Diego. Arrastra para moverte. Con el teclado: las flechas mueven, más y menos acercan, mayúsculas con flechas gira, e Intro toca el centro.', loading: 'Cargando…', loading3d: 'Levantando el relieve…', failed: 'No se ha podido cargar. Comprueba la conexión y recarga la página.', noModel: 'Este dispositivo no puede mostrar el relieve en 3D. La carta plana sirve para todas las lecciones.',
    how: 'Arrastra para moverte · rueda o dos dedos para acercarte · botón derecho para girar', scaleNote: 'Alturas ×3 · avión no a escala', mast: 'Antena', enters: 'Entras en', hits: 'Chocas', close: 'Muy cerca de la antena', cut: 'Corte de lado', heights: 'alturas', under: 'por debajo del terreno.', howTouch: 'Arrastra para moverte · dos dedos para acercarte', north: 'Poner el norte arriba', tools: 'Vista', turn: 'Girar', tilt: 'Cambiar la inclinación', upTo: 'hasta', from: 'desde', closer: 'Acercar', farther: 'Alejar',
    altitude: 'Altitud', lower: 'Bajar 100 pies', higher: 'Subir 100 pies',
    lessons: 'Elige una lección', done: 'hecha', doneHelped: 'hecha con ayuda', soon: 'Más adelante: trazar rumbos, planear con viento y volar la ruta mirando por la ventana.', finished: 'Lección terminada', helped: 'Repítela sin «Muéstrame» para ganar los puntos.', nextLesson: 'Siguiente', again: 'Repetir', leave: 'Otras lecciones', step: (/** @type {number} */ n, /** @type {number} */ of) => `Paso ${n} de ${of}`,
    next: 'Siguiente', prev: 'Anterior', finish: 'Terminar', demo: 'Muéstrame', right: 'Correcto.', wrong: 'No.', notThere: 'Ahí no.', notThat: 'No es esa.', play: 'Empezar', retry: 'Intentar otra vez', question: (/** @type {number} */ n, /** @type {number} */ of) => `Pregunta ${n} de ${of}`, rights: (/** @type {number} */ n) => `Aciertos: ${n}`, nextQuestion: 'Siguiente', result: 'Ver resultado', score: (/** @type {number} */ n, /** @type {number} */ of) => `${n} de ${of}.`, ended: { pass: 'Superado.', fail: 'Te faltó poco. Cada partida trae preguntas distintas.', time: 'Se acabó el tiempo.' },
    intro: 'Toca un aeropuerto, una cima, un lago, una antena o un número grande: te digo qué es. También ves qué espacio aéreo hay encima.', position: 'Posición', ground: 'Terreno', above: 'Encima hay', noZones: 'ni clase B ni D', atAlt: (/** @type {string} */ a) => `A ${a} estás`, inClass: { B: 'en clase B: necesitas autorización.', D: 'en clase D: tienes que hablar con la torre.', none: 'fuera de las clases B y D.' }, airspace: 'Espacio aéreo', zones: { none: 'Sin espacio aéreo', B: 'Clase B', D: 'Clase D', all: 'Todo' }, slice: 'Pintar de rojo lo que sobresale', goTo: 'Ir a',
    legal: 'Carta de área terminal de San Diego, FAA (Estados Unidos), edición del 24 de diciembre de 2026 al 18 de febrero de 2027. Espacio aéreo: FAA. Relieve: U.S. Geological Survey, suavizado. La FAA no avala esta página. Solo para aprender: no usar para navegar.',
  },
  en: {
    title: 'Navigation Charts', back: '← Labs', backHref: '/en/labs/', nav: 'More', langLabel: 'Cambiar a español', langText: 'ES', langHref: '/labs/chart-trainer/', modes: 'Mode', mode: { learn: 'Lessons', explore: 'Explore' },
    board: 'Chart of San Diego. Drag to move around. With the keyboard: the arrows move, plus and minus zoom, shift with the arrows turns, and Enter taps the centre.', loading: 'Loading…', loading3d: 'Raising the terrain…', failed: 'It could not be loaded. Check the connection and reload the page.', noModel: 'This device cannot show the 3D relief. The flat chart works for every lesson.',
    how: 'Drag to move · wheel or two fingers to zoom · right button to turn', scaleNote: 'Heights ×3 · aeroplane not to scale', mast: 'Mast', enters: 'You enter', hits: 'You hit the ground', close: 'Too close to the mast', cut: 'Side view', heights: 'heights', under: 'below the ground.', howTouch: 'Drag to move · two fingers to zoom', north: 'Put north at the top', tools: 'View', turn: 'Turn', tilt: 'Change the tilt', upTo: 'up to', from: 'from', closer: 'Closer', farther: 'Farther',
    altitude: 'Altitude', lower: 'Down 100 feet', higher: 'Up 100 feet',
    lessons: 'Choose a lesson', done: 'done', doneHelped: 'done with help', soon: 'Coming later: plotting courses, planning with wind and flying the route by looking out of the window.', finished: 'Lesson finished', helped: 'Repeat it without “Show me” to earn the points.', nextLesson: 'Next', again: 'Repeat', leave: 'Other lessons', step: (/** @type {number} */ n, /** @type {number} */ of) => `Step ${n} of ${of}`,
    next: 'Next', prev: 'Previous', finish: 'Finish', demo: 'Show me', right: 'Correct.', wrong: 'No.', notThere: 'Not there.', notThat: 'Not that one.', play: 'Start', retry: 'Try again', question: (/** @type {number} */ n, /** @type {number} */ of) => `Question ${n} of ${of}`, rights: (/** @type {number} */ n) => `Right: ${n}`, nextQuestion: 'Next', result: 'See the result', score: (/** @type {number} */ n, /** @type {number} */ of) => `${n} of ${of}.`, ended: { pass: 'Passed.', fail: 'Not quite. Every game brings different questions.', time: 'Time is up.' },
    intro: 'Tap an airport, a summit, a lake, a mast or a large number: I will tell you what it is. You also see which airspace is above it.', position: 'Position', ground: 'Ground', above: 'Above it', noZones: 'neither class B nor D', atAlt: (/** @type {string} */ a) => `At ${a} you are`, inClass: { B: 'in class B: you need a clearance.', D: 'in class D: you must talk to the tower.', none: 'outside classes B and D.' }, airspace: 'Airspace', zones: { none: 'No airspace', B: 'Class B', D: 'Class D', all: 'All' }, slice: 'Paint red what sticks out', goTo: 'Go to',
    legal: 'San Diego terminal area chart, FAA (United States), edition of 24 December 2026 to 18 February 2027. Airspace: FAA. Terrain: U.S. Geological Survey, smoothed. The FAA does not endorse this page. For learning only: not for navigation.',
  },
};

/** What the card of a thing says. @type {Record<'es'|'en', Record<string, (p: any) => { kind: string, title: string, lines: string[] }>>} */
export const KINDS = {
  es: {
    airport: (p) => ({ kind: p.military ? 'Aeropuerto militar con torre' : 'Aeropuerto con torre', title: `${p.name} (${p.code})`, lines: [`Torre ${p.tower} · ATIS ${p.atis}`, `Elevación ${p.feet(p.elev)}. Pista más larga: ${p.feet(p.runway * 100)}.`] }),
    peak: (p) => ({ kind: 'Cima', title: p.name, lines: [`${p.feet(p.ft)} sobre el nivel del mar.`] }),
    lake: (p) => ({ kind: 'Embalse', title: p.name, lines: [`${p.ft ? `El agua está a ${p.feet(p.ft)}. ` : ''}El agua se reconoce muy bien desde el aire: buena referencia.`] }),
    obstacle: (p) => ({ kind: 'Obstáculo', title: p.name ?? `${p.ft} (${p.agl})`, lines: [`La punta llega a ${p.feet(p.ft)} sobre el nivel del mar y mide ${p.feet(p.agl)} desde el suelo.`] }),
    mef: (p) => ({ kind: 'Elevación máxima del cuadro (MEF)', title: p.mef, lines: [`Nada conocido en este cuadro llega por encima de ${p.feet(p.ft)}. No incluye margen de seguridad.`] }),
    shelf: (p) => ({ kind: 'Escalón de la clase B', title: p.shelf, lines: [`Techo a ${p.feet(p.top)} y piso ${p.floor ? `a ${p.feet(p.floor)}` : 'en el suelo (SFC)'}.`] }),
    vor: (p) => ({ kind: 'Radioayuda (VORTAC)', title: p.name, lines: ['Una estación de radio que da a los aviones su dirección y distancia respecto a ella.'] }),
  },
  en: {
    airport: (p) => ({ kind: p.military ? 'Military airport with a tower' : 'Airport with a tower', title: `${p.name} (${p.code})`, lines: [`Tower ${p.tower} · ATIS ${p.atis}`, `Elevation ${p.feet(p.elev)}. Longest runway: ${p.feet(p.runway * 100)}.`] }),
    peak: (p) => ({ kind: 'Summit', title: p.name, lines: [`${p.feet(p.ft)} above sea level.`] }),
    lake: (p) => ({ kind: 'Reservoir', title: p.name, lines: [`${p.ft ? `The water is at ${p.feet(p.ft)}. ` : ''}Water is easy to recognise from the air: a good checkpoint.`] }),
    obstacle: (p) => ({ kind: 'Obstacle', title: p.name ?? `${p.ft} (${p.agl})`, lines: [`Its tip reaches ${p.feet(p.ft)} above sea level and it stands ${p.feet(p.agl)} above the ground.`] }),
    mef: (p) => ({ kind: 'Maximum elevation figure (MEF)', title: p.mef, lines: [`Nothing known in this box reaches above ${p.feet(p.ft)}. It includes no safety margin.`] }),
    shelf: (p) => ({ kind: 'Step of the class B', title: p.shelf, lines: [`Ceiling at ${p.feet(p.top)} and floor ${p.floor ? `at ${p.feet(p.floor)}` : 'on the ground (SFC)'}.`] }),
    vor: (p) => ({ kind: 'Radio aid (VORTAC)', title: p.name, lines: ['A radio station that gives aircraft their direction and distance from it.'] }),
  },
};
