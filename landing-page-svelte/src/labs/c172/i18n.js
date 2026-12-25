// UI strings of the C172 simulator. Content (parts, guide, glossary, lessons) lives in content/*.js. The language comes
// from the path: /en/... is English, anything else Spanish.

/** @typedef {'es'|'en'} Lang */
/** @returns {Lang} */
export function detectLang() {
  try { const p = window.location.pathname; return p === '/en' || p.startsWith('/en/') ? 'en' : 'es'; } catch { return 'es'; }
}
const n = (/** @type {number} */ v, lang) => Math.round(v).toLocaleString(lang === 'es' ? 'es-ES' : 'en-US');

export const UI = {
  es: {
    plate: 'LABS', title: 'Simulador C172', subtitle: 'Cessna 172 con panel analógico · datos simplificados',
    explain: '? Modo explicar', explainTitle: 'Cuando está activo, tocar un instrumento o un mando lo explica', glossary: 'Glosario', guide: 'Guía', lessons: 'Lecciones', maneuvers: 'Maniobras', feedback: 'Feedback',
    back: '← Labs', backHref: '/labs/', g1000Link: 'G1000 →', g1000Href: '/labs/g1000-trainer/', e6bLink: 'E6B →', e6bHref: '/labs/e6b-trainer/',
    langLabel: 'Switch to English', langText: 'EN', langHref: '/en/labs/c172-trainer/',
    simLabel: 'Simulador', dialsLabel: 'Panel de instrumentos del Cessna 172 y vista por el parabrisas', panelLabel: 'Guía, lecciones y maniobras', closePanel: 'Cerrar panel', collapsePanel: 'Contraer panel', railLabel: 'Abrir guía, lecciones y maniobras', close: 'Cerrar',
    view3d: '3D', view3dTitle: 'Vista exterior 3D', ext3dTitle: 'Vista exterior', camChase: 'Detrás', camSide: 'Lateral', camTower: 'Torre', towerUp: 'sobre el suelo',
    ext3dLoading: 'Cargando vista 3D…', ext3dNoWebgl: 'Tu navegador no tiene WebGL: la vista 3D no está disponible. El simulador funciona igual.', ext3dError: 'No se pudo cargar la vista 3D.', ext3dReload: 'Recargar página',
    cockpit: 'Cabina', cockpitOpenTitle: 'Volar desde la cabina en 3D', cockpitTitle: 'Cabina en 3D', cockpitViews: 'Vistas de la cabina', cockpitView: { cabin: 'Frente', dials: 'Relojes', left: 'Izquierda' }, cockpitExit: 'Salir', cockpitLoading: 'Cargando la cabina…', cockpitFailed: 'No se pudo mostrar la cabina 3D en este navegador. El vuelo sigue aquí, en pausa.',
    kbdNote: 'Teclado: flechas = cuernos (↓ morro arriba), A/Z = potencia, W/S = compensador, F/R = flaps, B = frenos, Q/E = pedales, M = sonido, P = pausa. También funciona un mando de consola.', rotate: 'En el móvil se vuela mejor en horizontal.',
    explainEmptyTitle: 'Modo explicar', explainEmpty: 'Activa “? Modo explicar” y toca cualquier instrumento o mando.', explainOn: 'Modo explicar activado: toca un instrumento o un mando', explainOff: 'Modo explicar desactivado', what: 'Qué es', read: 'Cómo se lee', why: 'Por qué importa', clearPart: 'Quitar',
    speedsTitle: 'Velocidades (kt indicados)', keysTitle: 'Teclado', howTitle: 'Cómo se vuela',
    // instruments
    stall: 'PÉRDIDA', overspeed: 'VELOCIDAD', flapSpeed: 'FLAPS', flapsShort: 'FLAPS', trimShort: 'TRIM', trimDn: 'MORRO ↓', trimUp: 'MORRO ↑',
    warnStall: 'Aviso de pérdida: baja el morro', warnOver: 'Velocidad por encima de la línea roja', warnFlap: 'Demasiada velocidad para los flaps',
    rAlt: 'Altitud', rIas: 'Velocidad', rHdg: 'Rumbo', rVs: 'Vertical', rRpm: 'Motor',
    // controls
    controls: 'Mandos', yoke: 'Cuernos', yokePad: 'Cuernos: arrastra o usa las flechas del teclado', yokeHint: 'Abajo, morro arriba. Al soltar vuelve al centro.', push: 'EMPUJAR', pull: 'TIRAR', throttle: 'Gases', trim: 'Compensador', trimDownBtn: 'Compensar morro abajo', trimUpBtn: 'Compensar morro arriba', flaps: 'Flaps', brake: 'Frenos', mixture: 'Mezcla: rica', rudder: 'Pedales', rudderL: 'IZQ', rudderR: 'DCHA', rudderValue: (v) => (v ? `${Math.abs(v)} % ${v < 0 ? 'izquierda' : 'derecha'}` : 'centrados'), rudderLocked: '(apagado en este ejercicio)', rudderCrooked: (d) => `tocaste ${n(d, 'es')}° cruzado`,
    wind: 'Viento', soundOn: 'Sonido: sí', soundOff: 'Sonido: no', soundTitle: 'Motor, aire, aviso de pérdida y ruedas (tecla M)',
    airport: 'Aeropuerto', notNav: 'Datos reales simplificados, sin garantía: no sirven para navegar.', levelRunway: 'La pista real sube 7 m; aquí es llana.', scenario: 'Situación', pause: 'Pausa', resume: 'Reanudar', reset: 'Reiniciar', settings: 'Ajustes', autoRudder: 'Timón automático', readouts: 'Lecturas digitales', baroUnit: 'Altímetro en hPa', demoFlying: 'Vuela el instructor',
    padLost: 'Mando desconectado: simulación en pausa',
    crashed: { hard: 'Impacto contra el suelo', nose: 'Tocaste con la rueda de morro', off: 'Fuera de la pista', hill: 'Chocaste con el terreno', stallGround: 'Pérdida cerca del suelo' },
    crashedTip: { hard: 'Bajabas a demasiada velocidad vertical. Empieza la recogida a unos 20 ft y corta la potencia.', nose: 'Sube el morro poco a poco antes de tocar: las ruedas principales van primero.', off: 'En el suelo, mantén el eje con ← y →, o con los pedales (Q y E) si llevas el timón tú. En el aire, alinéate antes de llegar.', hill: 'Aquí el suelo sube y baja. Gana altura antes de acercarte a las montañas y no bajes a los valles.', stallGround: 'Te quedaste sin velocidad. En final, no bajes de 60 kt.' },
    landed: { smooth: 'Toma suave', firm: 'Toma firme', hard: 'Toma dura' }, landedAt: (vs, m) => `${n(vs, 'es')} ft/min, a ${n(m, 'es')} m del umbral`,
    again: 'Reintentar',
    // lessons
    levels: 'Niveles', levelsNote: 'Todos los niveles están abiertos. Cada lección coloca el avión donde hace falta.', progressNote: 'Tu progreso se guarda solo en este navegador.', level: (i) => `Nivel ${i}`, taskOf: (i, k) => `Lección ${i} de ${k}`,
    free: 'Vuelo libre', pickEx: 'Elegir lección', freeTask: 'El avión está compensado: vuela solo si no tocas nada. Prueba los mandos o elige una lección.', start: 'Empezar', cont: 'Continuar', restart: 'Repetir nivel', hint: 'Pista', hideHint: 'Ocultar pista', whyBtn: 'Por qué', hideWhy: 'Ocultar', skip: 'Saltar', retry: 'Reiniciar lección', next: 'Siguiente →', viewLevels: 'Ver niveles', completed: 'completado', levelDone: '¡Nivel completado!', levelDoneText: 'Has terminado todas las lecciones de este nivel.', taskDone: '¡Lección completada!', holdFor: (a, b) => `Mantén ${a.toFixed(0)}/${b} s`, resetProgress: 'Borrar progreso', wrong: 'No es esa. Mira el panel y prueba otra.', pickAnswer: 'Elige una respuesta', clickPart: 'Activa el Modo explicar y toca el instrumento.',
    // manoeuvres
    manTitle: 'Volar con precisión', manIntro: 'Cada maniobra se vuela dentro de unas tolerancias, como en un examen de piloto privado, y termina con una nota y las trazas de lo que hiciste.',
    manMethod: ['Fija la actitud en el horizonte artificial y la potencia en el tacómetro.', 'Compensa y espera a que se estabilice.', 'Comprueba en los demás instrumentos.', 'Corrige poco y vuelve a comprobar.'],
    manTol: 'Tolerancias: ±100 ft, ±10 kt, ±10° de rumbo, ±5° de alabeo y ±200 ft/min. En vuelo lento, de −5 a +10 kt.', manNote: 'Las bandas verdes sobre los instrumentos marcan la tolerancia.',
    manDemo: 'Ver demostración', manFly: 'Tu turno', manRetry: 'Repetir', manOthers: 'Otras maniobras', manBest: 'mejor nota', manDemoTag: 'demostración', manFlyTag: 'tu turno', manExit: 'Salir', manScanOn: 'Mostrar barrido', manScanOff: 'Ocultar barrido', manLook: 'Mira:',
    manDemoNote: 'El instructor vuela con tus mismos mandos: fíjate en los cuernos, los gases y el compensador.', manDemoDone: 'Demostración terminada. Estas son las trazas del instructor.', manIncomplete: 'Maniobra sin completar', manGrade: { A: 'Dentro de tolerancias', B: 'Casi: alguna salida breve', C: 'Fuera de tolerancia buena parte del tiempo', D: 'Hay que repetirla' },
    manPct: (p) => `${p} % del tiempo dentro de tolerancia en el peor eje`, manLost: (ft) => `${n(ft, 'es')} ft perdidos`, manClean: 'Sin salir de tolerancias. Prueba a ocultar el barrido y repetirla.', manChart: (axis, pct, worst, unit) => `${axis}: ${pct} % dentro de tolerancia, peor desviación ${worst} ${unit}`, manChartNote: 'Desviación respecto al objetivo. Franja verde: tolerancia. Zonas claras: tramos que puntúan.',
    axis: { alt: 'Altitud', ias: 'Velocidad', hdg: 'Rumbo', bank: 'Alabeo', vs: 'Vertical' },
    glSearch: 'Buscar término', glEmpty: 'Sin resultados.', terms: (a, b) => (a === b ? `${b} términos` : `${a} de ${b} términos`),
    disclaimer: 'Los datos del avión y la pista de práctica son ficticios. El aeropuerto real usa datos simplificados del AIP de Costa Rica, sin garantía: no sirven para navegar. Este simulador no sirve para instrucción de vuelo real y no está afiliado a Cessna, Textron Aviation ni a ningún fabricante. “Cessna 172”, “C172” y “Skyhawk” se usan solo como referencia nominativa.',
  },
  en: {
    plate: 'LABS', title: 'C172 Simulator', subtitle: 'Cessna 172 with the analogue panel · simplified data',
    explain: '? Explain mode', explainTitle: 'When on, tapping an instrument or a control explains it', glossary: 'Glossary', guide: 'Guide', lessons: 'Lessons', maneuvers: 'Manoeuvres', feedback: 'Feedback',
    back: '← Labs', backHref: '/en/labs/', g1000Link: 'G1000 →', g1000Href: '/en/labs/g1000-trainer/', e6bLink: 'E6B →', e6bHref: '/en/labs/e6b-trainer/',
    langLabel: 'Cambiar a español', langText: 'ES', langHref: '/labs/c172-trainer/',
    simLabel: 'Simulator', dialsLabel: 'Instrument panel of the Cessna 172 and view through the windshield', panelLabel: 'Guide, lessons and manoeuvres', closePanel: 'Close panel', collapsePanel: 'Collapse panel', railLabel: 'Open guide, lessons and manoeuvres', close: 'Close',
    view3d: '3D', view3dTitle: '3D outside view', ext3dTitle: 'Outside view', camChase: 'Chase', camSide: 'Side', camTower: 'Tower', towerUp: 'above the ground',
    ext3dLoading: 'Loading 3D view…', ext3dNoWebgl: 'Your browser does not have WebGL: the 3D view is unavailable. The simulator works all the same.', ext3dError: 'The 3D view could not be loaded.', ext3dReload: 'Reload page',
    cockpit: 'Cockpit', cockpitOpenTitle: 'Fly from the 3D cockpit', cockpitTitle: '3D cockpit', cockpitViews: 'Cockpit views', cockpitView: { cabin: 'Ahead', dials: 'Dials', left: 'Left' }, cockpitExit: 'Exit', cockpitLoading: 'Loading the cockpit…', cockpitFailed: 'The 3D cockpit could not be shown in this browser. Your flight is still here, paused.',
    kbdNote: 'Keyboard: arrows = yoke (↓ nose up), A/Z = power, W/S = trim, F/R = flaps, B = brakes, Q/E = pedals, M = sound, P = pause. A game controller works too.', rotate: 'On a phone it flies better in landscape.',
    explainEmptyTitle: 'Explain mode', explainEmpty: 'Turn on “? Explain mode” and tap any instrument or control.', explainOn: 'Explain mode on: tap an instrument or a control', explainOff: 'Explain mode off', what: 'What it is', read: 'How to read it', why: 'Why it matters', clearPart: 'Clear',
    speedsTitle: 'Speeds (kt indicated)', keysTitle: 'Keyboard', howTitle: 'How to fly it',
    stall: 'STALL', overspeed: 'OVERSPEED', flapSpeed: 'FLAPS', flapsShort: 'FLAPS', trimShort: 'TRIM', trimDn: 'NOSE ↓', trimUp: 'NOSE ↑',
    warnStall: 'Stall warning: lower the nose', warnOver: 'Speed above the red line', warnFlap: 'Too fast for the flaps',
    rAlt: 'Altitude', rIas: 'Airspeed', rHdg: 'Heading', rVs: 'Vertical', rRpm: 'Engine',
    controls: 'Controls', yoke: 'Yoke', yokePad: 'Yoke: drag or use the arrow keys', yokeHint: 'Down is nose up. It centres when released.', push: 'PUSH', pull: 'PULL', throttle: 'Throttle', trim: 'Trim', trimDownBtn: 'Trim nose down', trimUpBtn: 'Trim nose up', flaps: 'Flaps', brake: 'Brakes', mixture: 'Mixture: rich', rudder: 'Pedals', rudderL: 'LEFT', rudderR: 'RIGHT', rudderValue: (v) => (v ? `${Math.abs(v)}% ${v < 0 ? 'left' : 'right'}` : 'centred'), rudderLocked: '(off in this exercise)', rudderCrooked: (d) => `you touched down ${n(d, 'en')}° crooked`,
    wind: 'Wind', soundOn: 'Sound: on', soundOff: 'Sound: off', soundTitle: 'Engine, air, stall warning and wheels (M key)',
    airport: 'Airport', notNav: 'Real data, simplified and with no warranty: not for navigation.', levelRunway: 'The real runway rises 7 m; here it is level.', scenario: 'Situation', pause: 'Pause', resume: 'Resume', reset: 'Reset', settings: 'Settings', autoRudder: 'Automatic rudder', readouts: 'Digital readouts', baroUnit: 'Altimeter in hPa', demoFlying: 'The instructor is flying',
    padLost: 'Controller disconnected: simulation paused',
    crashed: { hard: 'Ground impact', nose: 'Nose wheel touched first', off: 'Off the runway', hill: 'You flew into the terrain', stallGround: 'Stalled near the ground' },
    crashedTip: { hard: 'You were sinking too fast. Start the flare at about 20 ft and close the throttle.', nose: 'Raise the nose little by little before touching down: the main wheels go first.', off: 'On the ground, keep to the centre line with ← and →, or with the pedals (Q and E) when you handle the rudder. In the air, line up before you get there.', hill: 'Here the ground rises and falls. Climb before you get close to the mountains and do not go down into the valleys.', stallGround: 'You ran out of speed. On final, do not go below 60 kt.' },
    landed: { smooth: 'Smooth touchdown', firm: 'Firm touchdown', hard: 'Hard touchdown' }, landedAt: (vs, m) => `${n(vs, 'en')} ft/min, ${n(m, 'en')} m past the threshold`,
    again: 'Try again',
    levels: 'Levels', levelsNote: 'All levels are open. Each lesson puts the aeroplane where it is needed.', progressNote: 'Your progress is stored only in this browser.', level: (i) => `Level ${i}`, taskOf: (i, k) => `Lesson ${i} of ${k}`,
    free: 'Free flight', pickEx: 'Choose a lesson', freeTask: 'The aeroplane is trimmed: it flies itself if you touch nothing. Try the controls or choose a lesson.', start: 'Start', cont: 'Continue', restart: 'Repeat level', hint: 'Hint', hideHint: 'Hide hint', whyBtn: 'Why', hideWhy: 'Hide', skip: 'Skip', retry: 'Restart lesson', next: 'Next →', viewLevels: 'See levels', completed: 'completed', levelDone: 'Level completed!', levelDoneText: 'You have finished every lesson of this level.', taskDone: 'Lesson completed!', holdFor: (a, b) => `Hold ${a.toFixed(0)}/${b} s`, resetProgress: 'Clear progress', wrong: 'Not that one. Look at the panel and try another.', pickAnswer: 'Choose an answer', clickPart: 'Turn on Explain mode and tap the instrument.',
    manTitle: 'Flying with precision', manIntro: 'Each manoeuvre is flown within tolerances, as in a private pilot’s test, and ends with a grade and the traces of what you did.',
    manMethod: ['Set the attitude on the attitude indicator and the power on the tachometer.', 'Trim and wait for it to settle.', 'Check the other instruments.', 'Correct a little and check again.'],
    manTol: 'Tolerances: ±100 ft, ±10 kt, ±10° of heading, ±5° of bank and ±200 ft/min. In slow flight, −5 to +10 kt.', manNote: 'The green bands on the instruments show the tolerance.',
    manDemo: 'Watch a demo', manFly: 'Your turn', manRetry: 'Fly again', manOthers: 'Other manoeuvres', manBest: 'best grade', manDemoTag: 'demo', manFlyTag: 'your turn', manExit: 'Exit', manScanOn: 'Show scan', manScanOff: 'Hide scan', manLook: 'Look at:',
    manDemoNote: 'The instructor flies with the same controls as you: watch the yoke, the throttle and the trim.', manDemoDone: 'Demo finished. These are the instructor’s traces.', manIncomplete: 'Manoeuvre not completed', manGrade: { A: 'Within tolerances', B: 'Close: a brief excursion', C: 'Out of tolerance much of the time', D: 'Needs another go' },
    manPct: (p) => `${p}% of the time within tolerance on the worst axis`, manLost: (ft) => `${n(ft, 'en')} ft lost`, manClean: 'Never out of tolerance. Try hiding the scan and flying it again.', manChart: (axis, pct, worst, unit) => `${axis}: ${pct}% within tolerance, worst deviation ${worst} ${unit}`, manChartNote: 'Deviation from the target. Green band: tolerance. Lighter areas: graded segments.',
    axis: { alt: 'Altitude', ias: 'Airspeed', hdg: 'Heading', bank: 'Bank', vs: 'Vertical' },
    glSearch: 'Search terms', glEmpty: 'No results.', terms: (a, b) => (a === b ? `${b} terms` : `${a} of ${b} terms`),
    disclaimer: 'The aircraft data and the practice runway are fictional. The real airport uses simplified data from the AIP of Costa Rica, with no warranty: not for navigation. This simulator is not for real flight training and is not affiliated with Cessna, Textron Aviation or any manufacturer. “Cessna 172”, “C172” and “Skyhawk” are used only as nominative references.',
  },
};

/** Picks the language branch of a {es, en} object. */
export const tr = (obj, lang) => (obj && (obj[lang] ?? obj.es)) ?? '';
/** Accent- and case-insensitive text for searching. */
export const fold = (t) => String(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
