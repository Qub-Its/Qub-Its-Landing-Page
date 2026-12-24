// UI strings of the landing simulator. The language comes from the path: /en/... is English, anything else Spanish.

/** @typedef {'es'|'en'} Lang */
/** @returns {Lang} */
export function detectLang() {
  try { return /^\/en(\/|$)/.test(window.location.pathname) ? 'en' : 'es'; } catch { return 'es'; }
}

export const UI = {
  es: {
    title: 'Simulador de aterrizaje A320', back: '← Qub-its', backHref: '/#labs', nav: 'Más laboratorios', pfdHref: '/labs/pfd-trainer/', mcduHref: '/labs/mcdu-trainer/',
    langLabel: 'Switch to English', langText: 'EN', langHref: '/en/labs/landing-trainer/', feedback: 'Feedback',
    viewLabel: 'Vista', views: { cabin: 'Cabina', runway: 'Pista', controls: 'Controles' }, sound: 'Sonido', soundOn: 'Sonido: sí', soundOff: 'Sonido: no', soundWake: 'Activar sonido',
    captions: { retard: 'RETARD', touchdown: 'Toma', spoilers: 'Aerofrenos de tierra desplegados', reverse: 'Reversa', crash: 'Impacto' },
    view: 'Vista desde la cabina', loading: 'Cargando la cabina…', reload: 'Recargar', failed: 'No se ha podido cargar el resultado',
    noWebgl: 'No se puede mostrar la vista 3D', noWebglText: 'Este navegador no tiene WebGL disponible. Activa la aceleración por hardware o prueba con otro navegador.',
    lost: 'La vista 3D se ha detenido', lostText: 'Recarga la página para volver a intentarlo.',
    heading: 'Aterriza el A320', scenarios: 'Situación',
    brief: {
      final15: 'Estás a 1,5 millas náuticas de la pista, en la senda, con la velocidad controlada y sin viento.',
      final3: 'Estás a 3 millas náuticas de la pista, en la senda, con 6 nudos de viento de cara.',
      xwind10: 'Estás a 3 millas náuticas de la pista, con 10 nudos de viento desde la derecha. Verás la pista algo a la izquierda: el morro apunta hacia el viento.',
    },
    steps: ['Durante la bajada corrige poco. Si sueltas la palanca, el avión mantiene la senda y la inclinación.', 'Entre <strong>40 y 30 ft</strong> empieza a tirar con suavidad para frenar el descenso.', 'A <strong>20 ft</strong> pon el empuje a ralentí. Después el avión frena solo.'],
    rudder: 'Ayuda con el timón', rudderText: 'Alinea el morro con la pista antes de tocar y mantiene el avión en el centro al rodar.',
    touch: 'Pantalla táctil', touchRows: [['Círculo izquierdo', 'abajo: tirar; a los lados: inclinar'], ['Palanca derecha', 'empuje; abajo del todo, ralentí'], ['Botón de arriba', 'pausa']],
    keyboard: 'Teclado', gamepad: 'Mando', more: 'Todos los controles',
    keys: [['↓ ↑', 'tirar y empujar'], ['← →', 'inclinar'], ['A Z', 'más y menos empuje'], ['Mayús + Z', 'ralentí'], ['C', 'cambiar de vista; arrastra para mirar'], ['M', 'sonido'], ['P', 'pausa'], ['Mayús + R', 'repetir']],
    pad: [['Palanca izquierda', 'atrás: tirar; a los lados: inclinar'], ['RB / R1 · LB / L1', 'más y menos empuje'], ['LB / L1 dos veces', 'ralentí'], ['Back / Share', 'cambiar de vista'], ['Start', 'pausa; tras aterrizar, repetir'], ['A / ✕', 'empezar; tras aterrizar, ver la repetición']],
    keysMore: [['Q E', 'pedales, sin la ayuda del timón'], ['X', 'reversa, en tierra'], ['B', 'frenos'], ['F R', 'más y menos flaps'], ['G', 'tren'], ['V', 'armar los spoilers'], ['K', 'frenado automático'], ['T', 'empuje automático'], ['Mayús + A', 'empuje máximo para irse al aire'], ['Espacio · ← →', 'en la repetición: pausa y avanzar'], [', .', 'en la repetición: momento anterior y siguiente'], ['[ ] · 1 a 6', 'en la repetición: velocidad y cámara']],
    padMore: [['Gatillos', 'pedales, sin la ayuda del timón'], ['LB / L1 en tierra', 'reversa'], ['A / ✕ en vuelo', 'frenos'], ['Cruceta ↓ ↑', 'más y menos flaps'], ['Cruceta ← →', 'tren; empuje automático'], ['X / □ · B / ○', 'spoilers; frenado automático'], ['Y / △', 'empuje máximo para irse al aire']],
    padHint: 'Si tienes un mando, pulsa cualquier botón para que el navegador lo detecte.', padFound: 'Mando detectado.', padOther: 'Hay un mando o una palanca conectados, pero este simulador aún no los reconoce. Usa el teclado o un mando estándar.',
    fly: 'Volar', paused: 'Pausa', resume: 'Reanudar', again: 'Repetir', change: 'Elegir otra situación', fullscreen: 'Pantalla completa', padLost: 'El mando se ha desconectado. Vuelve a conectarlo o sigue con el teclado.',
    rotate: 'Con el teléfono en horizontal verás mejor la pista.', dismiss: 'Entendido',
    touchStick: 'Palanca de mando táctil', touchLever: 'Palanca de empuje', pauseLabel: 'Pausar',
    readout: { label: 'Instrumentos', ias: 'Velocidad', ra: 'Altura', vs: 'Vertical', thrust: 'Empuje', idle: 'RALENTÍ' },
    legal: 'Datos ficticios. Este simulador no sirve para instrucción de vuelo real y no está afiliado a Airbus ni a ningún fabricante. “A320” se usa solo como referencia nominativa. Los avisos de altura usan una voz sintética.',
  },
  en: {
    title: 'A320 Landing Simulator', back: '← Qub-its', backHref: '/en/#labs', nav: 'More labs', pfdHref: '/en/labs/pfd-trainer/', mcduHref: '/en/labs/mcdu-trainer/',
    langLabel: 'Cambiar a español', langText: 'ES', langHref: '/labs/landing-trainer/', feedback: 'Feedback',
    viewLabel: 'View', views: { cabin: 'Cockpit', runway: 'Runway', controls: 'Controls' }, sound: 'Sound', soundOn: 'Sound: on', soundOff: 'Sound: off', soundWake: 'Turn on sound',
    captions: { retard: 'RETARD', touchdown: 'Touchdown', spoilers: 'Ground spoilers out', reverse: 'Reverse', crash: 'Impact' },
    view: 'View from the cockpit', loading: 'Loading the cockpit…', reload: 'Reload', failed: 'The result could not be loaded',
    noWebgl: 'The 3D view cannot be shown', noWebglText: 'WebGL is not available in this browser. Turn on hardware acceleration or try another browser.',
    lost: 'The 3D view has stopped', lostText: 'Reload the page to try again.',
    heading: 'Land the A320', scenarios: 'Situation',
    brief: {
      final15: 'You are 1.5 nautical miles from the runway, on the glide path, with the speed under control and no wind.',
      final3: 'You are 3 nautical miles from the runway, on the glide path, with a 6-knot headwind.',
      xwind10: 'You are 3 nautical miles from the runway with 10 knots of wind from the right. The runway appears a little to the left: the nose points into the wind.',
    },
    steps: ['Make small corrections on the way down. Let go of the stick and the aircraft keeps its path and its bank.', 'Between <strong>40 and 30 ft</strong>, start pulling gently to slow the descent.', 'At <strong>20 ft</strong>, set the thrust to idle. After that the aircraft brakes by itself.'],
    rudder: 'Rudder assist', rudderText: 'Lines up the nose with the runway before touchdown and keeps the aircraft on the centre line on the ground.',
    touch: 'Touch screen', touchRows: [['Left circle', 'down: pull; sideways: bank'], ['Right lever', 'thrust; all the way down for idle'], ['Top button', 'pause']],
    keyboard: 'Keyboard', gamepad: 'Gamepad', more: 'All controls',
    keys: [['↓ ↑', 'pull and push'], ['← →', 'bank'], ['A Z', 'more and less thrust'], ['Shift + Z', 'idle'], ['C', 'change the view; drag to look around'], ['M', 'sound'], ['P', 'pause'], ['Shift + R', 'try again']],
    pad: [['Left stick', 'back: pull; sideways: bank'], ['RB / R1 · LB / L1', 'more and less thrust'], ['LB / L1 twice', 'idle'], ['Back / Share', 'change the view'], ['Start', 'pause; after landing, try again'], ['A / ✕', 'start; after landing, watch the replay']],
    keysMore: [['Q E', 'pedals, without the rudder assist'], ['X', 'reverse, on the ground'], ['B', 'brakes'], ['F R', 'more and less flaps'], ['G', 'landing gear'], ['V', 'arm the spoilers'], ['K', 'autobrake'], ['T', 'autothrust'], ['Shift + A', 'full thrust to go around'], ['Space · ← →', 'in the replay: pause and scrub'], [', .', 'in the replay: previous and next moment'], ['[ ] · 1 to 6', 'in the replay: speed and camera']],
    padMore: [['Triggers', 'pedals, without the rudder assist'], ['LB / L1 on the ground', 'reverse'], ['A / ✕ in flight', 'brakes'], ['D-pad ↓ ↑', 'more and less flaps'], ['D-pad ← →', 'landing gear; autothrust'], ['X / □ · B / ○', 'spoilers; autobrake'], ['Y / △', 'full thrust to go around']],
    padHint: 'If you have a gamepad, press any button so the browser can detect it.', padFound: 'Gamepad detected.', padOther: 'A gamepad or flight stick is connected, but this simulator does not support it yet. Use the keyboard or a standard gamepad.',
    fly: 'Fly', paused: 'Paused', resume: 'Resume', again: 'Try again', change: 'Choose another situation', fullscreen: 'Full screen', padLost: 'The gamepad was disconnected. Connect it again or carry on with the keyboard.',
    rotate: 'Turn your phone sideways to see the runway better.', dismiss: 'Got it',
    touchStick: 'Touch control stick', touchLever: 'Thrust lever', pauseLabel: 'Pause',
    readout: { label: 'Instruments', ias: 'Speed', ra: 'Height', vs: 'Vertical', thrust: 'Thrust', idle: 'IDLE' },
    legal: 'Fictional data. This simulator is not for real flight training and is not affiliated with Airbus or any manufacturer. “A320” is used only as a nominative reference. The height callouts use a synthetic voice.',
  },
};
