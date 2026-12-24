// UI strings of the takeoff simulator. The language comes from the path (/en/...) or, while there is no English address, from ?lang=en.

/** @returns {'es'|'en'} */
export function detectLang() {
  try { return /^\/en(\/|$)/.test(location.pathname) || new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'es'; } catch { return 'es'; }
}

export const UI = {
  es: {
    title: 'Prueba de despegue del 737 MAX', view: 'Vista desde la cabina', loading: 'Cargando la cabina…', reload: 'Recargar', back: '← Qub-its', backHref: '/#labs', langText: 'EN', langLabel: 'Switch to English', langHref: '?lang=en',
    noWebgl: 'No se puede mostrar la vista 3D', noWebglText: 'Este navegador no tiene WebGL disponible. Activa la aceleración por hardware o prueba con otro navegador.', lost: 'La vista 3D se ha detenido', lostText: 'Recarga la página para volver a intentarlo.',
    heading: 'Despega el 737 MAX', standIn: 'Es una prueba del vuelo: la cabina y sus pantallas son provisionales, las del A320. La del 737 viene después.',
    situation: 'Situación', steps: ['Pon el empuje de despegue con <kbd>Mayús</kbd> + <kbd>A</kbd>.', 'A <strong>136 nudos</strong> verás «Rota». Mantén pulsada <kbd>↓</kbd> unos 4 segundos, hasta unos 12° de morro.', 'Suelta y corrige con toques cortos para quedarte cerca de 15°. Sube el tren con <kbd>G</kbd>.'],
    warnTail: 'Si tiras demasiado pronto o demasiado fuerte, la cola toca la pista a unos 11°.',
    rudder: 'Ayuda con el timón', rudderText: 'Mantiene el avión en el centro de la pista.', fly: 'Despegar', again: 'Repetir', resume: 'Seguir', change: 'Cambiar la situación', paused: 'En pausa', pause: 'Pausa', padLost: 'Se ha desconectado el mando.',
    controls: 'Controles', keys: [['Mayús + A', 'empuje de despegue'], ['Mayús + Z', 'cortar el empuje: abortar'], ['↓ ↑', 'tirar y empujar'], ['← →', 'inclinar'], ['W S', 'compensar: más y menos velocidad'], ['G', 'tren'], ['R F', 'subir y bajar flaps'], ['B', 'frenos'], ['X', 'reversa, con el empuje cortado'], ['C', 'cambiar de vista; arrastra para mirar'], ['M', 'sonido'], ['P', 'pausa'], ['Mayús + R', 'repetir']],
    pad: 'También funciona con un mando: palanca izquierda para volar, Y / △ para el empuje de despegue, A / ✕ para frenar.', coarse: 'Esta prueba necesita un teclado o un mando. Los controles táctiles vienen después.',
    ias: 'Velocidad', pitch: 'Morro', height: 'Altura', speeds: 'Velocidades', trim: 'Compensado a', flaps: 'Flaps', gear: 'Tren', up: 'arriba', down: 'abajo', sound: 'Sonido', on: 'sí', off: 'no', viewLabel: 'Vista', views: { cabin: 'Cabina', runway: 'Pista', controls: 'Controles' },
    calls: { kt80: '80 nudos', v1: 'V1', rotate: 'Rota', reject: 'Despegue abortado', liftoff: 'En el aire', positiveRate: 'Ascenso positivo: tren arriba', gearUp: 'Tren arriba', flapsUp: 'Flaps arriba' }, prompt: 'Empuje de despegue: Mayús + A', tail: 'Cuidado con la cola',
    outcomes: { complete: 'Despegue completado', stopped: 'Avión detenido', crash: 'Impacto contra la pista', tailStrike: 'La cola ha tocado la pista', offRunway: 'Te has salido de la pista', overrun: 'Se ha acabado la pista', gearUp: 'Contacto con el tren arriba' },
    rows: { rotation: 'Empezaste a levantar el morro a', rate: 'Ritmo de rotación', liftoff: 'Dejaste la pista con', margin: 'La cola pasó a', at35: 'Velocidad a 35 ft', stop: 'Punto donde acabó' }, target: 'objetivo', of: 'de', noRotation: 'No llegaste a levantar el morro.',
    legal: 'No sirve para el entrenamiento real de vuelo. Sin relación con Boeing. Las velocidades son aproximadas, no de un manual.',
  },
  en: {
    title: '737 MAX takeoff test', view: 'View from the cockpit', loading: 'Loading the cockpit…', reload: 'Reload', back: '← Qub-its', backHref: '/en/#labs', langText: 'ES', langLabel: 'Cambiar a español', langHref: '?lang=es',
    noWebgl: 'The 3D view cannot be shown', noWebglText: 'WebGL is not available in this browser. Turn on hardware acceleration or try another browser.', lost: 'The 3D view has stopped', lostText: 'Reload the page to try again.',
    heading: 'Take off in the 737 MAX', standIn: 'This is a test of the flying: the cockpit and its displays are temporary, the A320’s. The 737’s come later.',
    situation: 'Situation', steps: ['Set takeoff thrust with <kbd>Shift</kbd> + <kbd>A</kbd>.', 'At <strong>136 knots</strong> you will see “Rotate”. Hold <kbd>↓</kbd> for about 4 seconds, up to about 12° nose up.', 'Let go and use short taps to stay near 15°. Raise the gear with <kbd>G</kbd>.'],
    warnTail: 'If you pull too early or too hard, the tail touches the runway at about 11°.',
    rudder: 'Rudder aid', rudderText: 'Keeps the aircraft on the centre line.', fly: 'Take off', again: 'Again', resume: 'Resume', change: 'Change the situation', paused: 'Paused', pause: 'Pause', padLost: 'The controller was disconnected.',
    controls: 'Controls', keys: [['Shift + A', 'takeoff thrust'], ['Shift + Z', 'close the thrust: reject'], ['↓ ↑', 'pull and push'], ['← →', 'bank'], ['W S', 'trim: more and less speed'], ['G', 'gear'], ['R F', 'flaps up and down'], ['B', 'brakes'], ['X', 'reverse, with the thrust closed'], ['C', 'change view; drag to look'], ['M', 'sound'], ['P', 'pause'], ['Shift + R', 'again']],
    pad: 'A controller works too: left stick to fly, Y / △ for takeoff thrust, A / ✕ to brake.', coarse: 'This test needs a keyboard or a controller. Touch controls come later.',
    ias: 'Speed', pitch: 'Nose', height: 'Height', speeds: 'Speeds', trim: 'Trimmed to', flaps: 'Flaps', gear: 'Gear', up: 'up', down: 'down', sound: 'Sound', on: 'on', off: 'off', viewLabel: 'View', views: { cabin: 'Cockpit', runway: 'Runway', controls: 'Controls' },
    calls: { kt80: '80 knots', v1: 'V1', rotate: 'Rotate', reject: 'Rejected takeoff', liftoff: 'Airborne', positiveRate: 'Positive rate: gear up', gearUp: 'Gear up', flapsUp: 'Flaps up' }, prompt: 'Takeoff thrust: Shift + A', tail: 'Watch the tail',
    outcomes: { complete: 'Takeoff complete', stopped: 'Aircraft stopped', crash: 'Impact with the runway', tailStrike: 'The tail touched the runway', offRunway: 'You left the runway', overrun: 'You ran out of runway', gearUp: 'Contact with the gear up' },
    rows: { rotation: 'You began to raise the nose at', rate: 'Rotation rate', liftoff: 'You left the runway at', margin: 'The tail cleared it by', at35: 'Speed at 35 ft', stop: 'Where it ended' }, target: 'target', of: 'of', noRotation: 'You did not raise the nose.',
    legal: 'Not for real flight training. Not affiliated with Boeing. The speeds are approximate, not from a manual.',
  },
};
