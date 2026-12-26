// UI strings of the landing simulator. The language comes from the path: /en/... is English, anything else Spanish.

/** @typedef {'es'|'en'} Lang */
/** @returns {Lang} */
export function detectLang() {
  try { return /^\/en(\/|$)/.test(window.location.pathname) ? 'en' : 'es'; } catch { return 'es'; }
}

/** On-screen control of each prompt of the instructor (content/lessons.js, USES). */
const WANTED = { pull: 'pad', push: 'pad', left: 'pad', right: 'pad', more: 'lever', less: 'lever', idle: 'lever', toga: 'toga', athr: 'athrToggle', pedalLeft: 'pedals', flapsUp: 'flapsUp', gear: 'gearToggle', reverse: 'reverse' };

export const UI = {
  es: {
    title: 'Simulador de aterrizaje A320', back: '← Labs', backHref: '/labs/', nav: 'Más laboratorios', pfdHref: '/labs/pfd-trainer/', mcduHref: '/labs/mcdu-trainer/',
    langLabel: 'Switch to English', langText: 'EN', langHref: '/en/labs/landing-trainer/', feedback: 'Feedback',
    viewLabel: 'Vista', views: { cabin: 'Cabina', runway: 'Pista', controls: 'Controles' }, overhead: { view: 'Superior', open: 'Estudiar el panel superior', loading: 'Cargando el panel…', failed: 'No se ha podido cargar el panel superior.', back: 'Volver a la cabina' }, sound: 'Sonido', soundOn: 'Sonido: sí', soundOff: 'Sonido: no', soundWake: 'Activar sonido', radio: 'Radio de la torre (ATC)', radioLabel: 'Radio:',
    captions: { retard: 'RETARD', touchdown: 'Toma', spoilers: 'Aerofrenos de tierra desplegados', reverse: 'Reversa', crash: 'Impacto' },
    view: 'Vista desde la cabina', loading: 'Cargando la cabina…', reload: 'Recargar', failed: 'No se ha podido cargar el resultado',
    noWebgl: 'No se puede mostrar la vista 3D', noWebglText: 'Este navegador no tiene WebGL disponible. Activa la aceleración por hardware o prueba con otro navegador.',
    lost: 'La vista 3D se ha detenido', lostText: 'Recarga la página para volver a intentarlo.',
    heading: 'Aterriza el A320', runway: 'Pista',
    runwayFacts: (/** @type {number} */ m) => `Tienes ${(Math.round(m / 10) * 10).toLocaleString('es', { useGrouping: 'always' })} m para aterrizar.`, scenarios: 'Situación',
    brief: {
      final15: 'Estás a 1,5 millas náuticas de la pista, en la senda, con la velocidad controlada y sin viento.',
      final3: 'Estás a 3 millas náuticas de la pista, en la senda, con 6 nudos de viento de cara.',
      xwind10: 'Estás a 3 millas náuticas de la pista, con 10 nudos de viento desde la derecha. Verás la pista algo a la izquierda: el morro apunta hacia el viento.',
    },
    steps: ['Durante la bajada corrige poco. Si sueltas la palanca, el avión mantiene la senda y la inclinación.', 'Entre <strong>40 y 30 ft</strong> empieza a tirar con suavidad para frenar el descenso.', 'A <strong>20 ft</strong> pon el empuje a ralentí. Después el avión frena solo.'],
    rudder: 'Ayuda con el timón', rudderText: 'Alinea el morro con la pista antes de tocar y mantiene el avión en el centro al rodar.',
    touch: 'Pantalla táctil', touchRows: [['Círculo izquierdo', 'abajo: tirar; a los lados: inclinar'], ['Palanca derecha', 'empuje; abajo del todo, ralentí'], ['Botones de abajo', 'flaps, tren, spoilers, frenos automáticos y empuje; en tierra, frenos y reversa'], ['Pedales', 'aparecen sin la ayuda del timón'], ['Botón de arriba', 'pausa']],
    keyboard: 'Teclado', gamepad: 'Mando', more: 'Todos los controles', guide: 'Guía y glosario',
    keys: [['↓ ↑', 'tirar y empujar'], ['← →', 'inclinar'], ['A Z', 'más y menos empuje'], ['Mayús + Z', 'ralentí'], ['C', 'cambiar de vista; arrastra para mirar'], ['M', 'sonido'], ['P', 'pausa'], ['Mayús + R', 'repetir']],
    pad: [['Palanca izquierda', 'atrás: tirar; a los lados: inclinar'], ['RB / R1 · LB / L1', 'más y menos empuje'], ['LB / L1 dos veces', 'ralentí'], ['Back / Share', 'cambiar de vista'], ['Start', 'pausa; tras aterrizar, repetir'], ['A / ✕', 'empezar; tras aterrizar, ver la repetición']],
    padHint: 'Si tienes un mando, pulsa cualquier botón para que el navegador lo detecte.', padFound: 'Mando detectado.', padOther: 'Hay un mando o una palanca conectados, pero falta decir qué hace cada control. Se hace en Ajustes, en Controles.',
    help: {
      open: 'Ayuda', title: 'Controles del simulador', close: 'Cerrar', resume: 'Seguir volando', frozen: 'El vuelo está en pausa mientras lees esto.',
      mouse: 'Ratón o dedo', mouseRows: [['Arrastrar sobre la cabina', 'mirar alrededor; al soltar, la vista vuelve'], ['Arrastrar en la repetición', 'girar alrededor del avión; con la rueda, acercarse']],
      key: 'La tecla ? abre y cierra esta ayuda.',
    },
    lessons: {
      modes: 'Modo', free: 'Vuelo libre', tab: 'Lecciones', done: 'completada', progress: (/** @type {number} */ n, /** @type {number} */ of) => `${n} de ${of} lecciones completadas. Van de menos a más, pero puedes empezar por la que quieras.`,
      slow: 'Más despacio', slowText: 'El tiempo pasa al 75 % para que puedas reaccionar.', start: 'Empezar la lección', show: 'Ver demostración', showAgain: 'Ver otra vez', coach: 'Instructor', demo: 'Demostración', held: 'Tiempo mantenido', papi: (/** @type {number} */ n) => `Luces de la senda: ${n} blancas y ${4 - n} rojas`,
      shown: 'Así se hace', passed: 'Lección superada', failed: 'Todavía no', yours: 'Ahora tú', next: 'Siguiente', full: 'Ver el resultado completo', change: 'Elegir otra lección', grade: 'Nota', all: 'Has completado todas las lecciones.',
    },
    fly: 'Volar', paused: 'Pausa', resume: 'Reanudar', again: 'Repetir', change: 'Elegir otra situación', fullscreen: 'Pantalla completa', padLost: 'El mando se ha desconectado. Vuelve a conectarlo o sigue con el teclado.',
    rotate: 'Con el teléfono en horizontal verás mejor la pista.', dismiss: 'Entendido',
    settings: 'Ajustes', padCustom: 'Mando detectado, con los controles que elegiste en Ajustes. Aquí se muestran los de fábrica.',
    touchKeys: {
      label: 'Sistemas del avión', pedals: 'PEDALES', toga: 'máximo', athr: 'EMP. AUTO', autobrake: 'FRENO AUTO', spoilers: 'SPOILERS', gear: 'TREN', flaps: 'FLAPS', moreFlaps: 'Más flaps', lessFlaps: 'Menos flaps', brake: 'FRENOS', reverse: 'REVERSA',
      on: 'sí', off: 'no', armed: 'armados', down: 'abajo', up: 'arriba', keep: 'mantener', needIdle: 'pide ralentí', modes: { OFF: 'no', LO: 'suave', MED: 'medio' }, notches: ['0', '1', '2', '3', 'FULL'],
      wanted: WANTED,
    },
    touchStick: 'Palanca de mando táctil', touchLever: 'Palanca de empuje', pauseLabel: 'Pausar',
    readout: { label: 'Instrumentos', ias: 'Velocidad', ra: 'Altura', vs: 'Vertical', thrust: 'Empuje', idle: 'RALENTÍ' },
    legal: 'Los datos del avión y la pista de práctica son ficticios. Las pistas reales de Estados Unidos usan datos públicos de la FAA vigentes desde el 24 de diciembre de 2026; la de Costa Rica, datos de su AIP vigentes desde la misma fecha, sin afiliación ni aprobación de la DGAC, COCESNA o el aeropuerto. El relieve es del U.S. Geological Survey. Todo está simplificado y sin garantía: no sirve para navegar. Los edificios son aproximados. Este simulador no sirve para instrucción de vuelo real y no está afiliado a Airbus ni a ningún fabricante. “A320” se usa solo como referencia nominativa. Los avisos de altura y la radio usan voces sintéticas; la radio es inventada, también en las pistas reales.',
  },
  en: {
    title: 'A320 Landing Simulator', back: '← Labs', backHref: '/en/labs/', nav: 'More labs', pfdHref: '/en/labs/pfd-trainer/', mcduHref: '/en/labs/mcdu-trainer/',
    langLabel: 'Cambiar a español', langText: 'ES', langHref: '/labs/landing-trainer/', feedback: 'Feedback',
    viewLabel: 'View', views: { cabin: 'Cockpit', runway: 'Runway', controls: 'Controls' }, overhead: { view: 'Overhead', open: 'Study the overhead panel', loading: 'Loading the panel…', failed: 'The overhead panel could not be loaded.', back: 'Back to the cockpit' }, sound: 'Sound', soundOn: 'Sound: on', soundOff: 'Sound: off', soundWake: 'Turn on sound', radio: 'Tower radio (ATC)', radioLabel: 'Radio:',
    captions: { retard: 'RETARD', touchdown: 'Touchdown', spoilers: 'Ground spoilers out', reverse: 'Reverse', crash: 'Impact' },
    view: 'View from the cockpit', loading: 'Loading the cockpit…', reload: 'Reload', failed: 'The result could not be loaded',
    noWebgl: 'The 3D view cannot be shown', noWebglText: 'WebGL is not available in this browser. Turn on hardware acceleration or try another browser.',
    lost: 'The 3D view has stopped', lostText: 'Reload the page to try again.',
    heading: 'Land the A320', runway: 'Runway',
    runwayFacts: (/** @type {number} */ m) => `You have ${(Math.round(m / 10) * 10).toLocaleString('en')} m to land.`, scenarios: 'Situation',
    brief: {
      final15: 'You are 1.5 nautical miles from the runway, on the glide path, with the speed under control and no wind.',
      final3: 'You are 3 nautical miles from the runway, on the glide path, with a 6-knot headwind.',
      xwind10: 'You are 3 nautical miles from the runway with 10 knots of wind from the right. The runway appears a little to the left: the nose points into the wind.',
    },
    steps: ['Make small corrections on the way down. Let go of the stick and the aircraft keeps its path and its bank.', 'Between <strong>40 and 30 ft</strong>, start pulling gently to slow the descent.', 'At <strong>20 ft</strong>, set the thrust to idle. After that the aircraft brakes by itself.'],
    rudder: 'Rudder assist', rudderText: 'Lines up the nose with the runway before touchdown and keeps the aircraft on the centre line on the ground.',
    touch: 'Touch screen', touchRows: [['Left circle', 'down: pull; sideways: bank'], ['Right lever', 'thrust; all the way down for idle'], ['Buttons at the bottom', 'flaps, gear, spoilers, autobrake and thrust; on the ground, brakes and reverse'], ['Pedals', 'shown with the rudder assist off'], ['Top button', 'pause']],
    keyboard: 'Keyboard', gamepad: 'Gamepad', more: 'All controls', guide: 'Guide and glossary',
    keys: [['↓ ↑', 'pull and push'], ['← →', 'bank'], ['A Z', 'more and less thrust'], ['Shift + Z', 'idle'], ['C', 'change the view; drag to look around'], ['M', 'sound'], ['P', 'pause'], ['Shift + R', 'try again']],
    pad: [['Left stick', 'back: pull; sideways: bank'], ['RB / R1 · LB / L1', 'more and less thrust'], ['LB / L1 twice', 'idle'], ['Back / Share', 'change the view'], ['Start', 'pause; after landing, try again'], ['A / ✕', 'start; after landing, watch the replay']],
    padHint: 'If you have a gamepad, press any button so the browser can detect it.', padFound: 'Gamepad detected.', padOther: 'A gamepad or flight stick is connected, but it needs to know what each control does. Set it up in Settings, under Controls.',
    help: {
      open: 'Help', title: 'Simulator controls', close: 'Close', resume: 'Keep flying', frozen: 'The flight is paused while you read this.',
      mouse: 'Mouse or finger', mouseRows: [['Drag over the cockpit', 'look around; the view returns when you let go'], ['Drag in the replay', 'go around the aircraft; use the wheel to zoom']],
      key: 'The ? key opens and closes this help.',
    },
    lessons: {
      modes: 'Mode', free: 'Free flight', tab: 'Lessons', done: 'completed', progress: (/** @type {number} */ n, /** @type {number} */ of) => `${n} of ${of} lessons completed. They build on each other, but you can start with any of them.`,
      slow: 'Slower', slowText: 'Time runs at 75% so that you can react.', start: 'Start the lesson', show: 'Show me', showAgain: 'Show me again', coach: 'Instructor', demo: 'Demonstration', held: 'Time held', papi: (/** @type {number} */ n) => `Glide path lights: ${n} white and ${4 - n} red`,
      shown: 'This is how it is done', passed: 'Lesson passed', failed: 'Not yet', yours: 'Your turn', next: 'Next', full: 'See the full result', change: 'Choose another lesson', grade: 'Grade', all: 'You have completed all the lessons.',
    },
    fly: 'Fly', paused: 'Paused', resume: 'Resume', again: 'Try again', change: 'Choose another situation', fullscreen: 'Full screen', padLost: 'The gamepad was disconnected. Connect it again or carry on with the keyboard.',
    rotate: 'Turn your phone sideways to see the runway better.', dismiss: 'Got it',
    settings: 'Settings', padCustom: 'Gamepad detected, with the controls you chose in Settings. The original ones are shown here.',
    touchKeys: {
      label: 'Aircraft systems', pedals: 'PEDALS', toga: 'full', athr: 'AUTOTHR', autobrake: 'AUTOBRAKE', spoilers: 'SPOILERS', gear: 'GEAR', flaps: 'FLAPS', moreFlaps: 'More flaps', lessFlaps: 'Less flaps', brake: 'BRAKES', reverse: 'REVERSE',
      on: 'on', off: 'off', armed: 'armed', down: 'down', up: 'up', keep: 'hold', needIdle: 'needs idle', modes: { OFF: 'off', LO: 'low', MED: 'medium' }, notches: ['0', '1', '2', '3', 'FULL'],
      wanted: WANTED,
    },
    touchStick: 'Touch control stick', touchLever: 'Thrust lever', pauseLabel: 'Pause',
    readout: { label: 'Instruments', ias: 'Speed', ra: 'Height', vs: 'Vertical', thrust: 'Thrust', idle: 'IDLE' },
    legal: 'The aircraft data and the practice runway are fictional. The real runways in the United States use public FAA data in effect from 24 December 2026; the one in Costa Rica uses data from its AIP in effect from the same date, with no affiliation with or approval by the DGAC, COCESNA or the airport. The terrain comes from the U.S. Geological Survey. Everything is simplified and carries no warranty: not for navigation. Buildings are approximate. This simulator is not for real flight training and is not affiliated with Airbus or any manufacturer. “A320” is used only as a nominative reference. The height callouts and the radio use synthetic voices; the radio is invented, also at the real runways.',
  },
};
