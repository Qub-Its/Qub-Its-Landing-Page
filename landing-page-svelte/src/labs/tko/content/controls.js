// Everything the visitor can control, for the help panel. Keys and buttons are named by their binding (shared/input/bindings.js),
// not by their label, so scripts/check-tko-content.mjs can compare this table with what the simulator really obeys.
export { keyCaps, padName } from '../../ldg/content/controls.js';

/** @typedef {import('../../ldg/content/controls.js').Row} Row */
/** @type {{ id: string, es: string, en: string, rows: Row[] }[]} */
export const CONTROLS = [
  { id: 'fly', es: 'Volar', en: 'Fly', rows: [
    { does: 'toga', keys: ['Shift+KeyA'], pad: [3], es: 'Empuje de despegue', en: 'Takeoff thrust' },
    { does: 'throttleIdle', keys: ['Shift+KeyZ'], pad: ['twice4'], es: 'Cortar el empuje: abortar', en: 'Close the thrust: reject' },
    { does: ['throttleUp', 'throttleDown'], keys: ['KeyA', 'KeyZ'], pad: [5, 4], es: 'Más y menos empuje', en: 'More and less thrust' },
    { does: 'pitch', keys: ['ArrowDown', 'ArrowUp'], pad: ['axis1'], es: 'Tirar y empujar: subir y bajar el morro', en: 'Pull and push: nose up and down' },
    { does: 'roll', keys: ['ArrowLeft', 'ArrowRight'], pad: ['axis0'], es: 'Inclinar a izquierda y derecha', en: 'Bank left and right' },
    { does: 'yaw', keys: ['KeyQ', 'KeyE'], pad: [6, 7], es: 'Pedales', en: 'Pedals', note: { es: 'con la ayuda del timón quitada', en: 'with the rudder aid off' } },
    { does: ['trimDown', 'trimUp'], keys: ['KeyW', 'KeyS'], es: 'Compensar para más y menos velocidad', en: 'Trim for more and less speed', note: { es: 'mantener', en: 'hold' } },
  ] },
  { id: 'systems', es: 'Configurar y frenar', en: 'Configure and brake', rows: [
    { does: 'gearToggle', keys: ['KeyG'], pad: [14], es: 'Tren de aterrizaje', en: 'Landing gear' },
    { does: ['flapsUp', 'flapsDown'], keys: ['KeyR', 'KeyF'], pad: [12, 13], es: 'Menos y más flaps', en: 'Less and more flaps' },
    { does: 'autobrakeCycle', keys: ['KeyK'], pad: [1], es: 'Frenado automático al abortar', en: 'Automatic brake for a reject' },
    { does: 'brake', keys: ['KeyB'], pad: [0], es: 'Frenos', en: 'Brakes', note: { es: 'mantener', en: 'hold' } },
    { does: ['brakeL', 'brakeR'], keys: ['Comma', 'Period'], es: 'Freno izquierdo y derecho', en: 'Left and right brake', note: { es: 'mantener', en: 'hold' } },
    { does: 'reverse', keys: ['KeyX'], pad: [4], es: 'Reversa', en: 'Reverse', note: { es: 'en la pista, con el empuje cortado; mantener', en: 'on the runway with the thrust closed; hold' } },
  ] },
  { id: 'view', es: 'Vista, sonido y partida', en: 'View, sound and session', rows: [
    { does: 'viewCycle', keys: ['KeyC'], pad: [8], es: 'Cambiar de vista', en: 'Change the view' },
    { does: 'mute', keys: ['KeyM'], es: 'Sonido', en: 'Sound' },
    { does: 'pause', keys: ['KeyP', 'Escape'], pad: [9], es: 'Pausa', en: 'Pause' },
    { does: 'reset', keys: ['Shift+KeyR'], pad: ['both89'], es: 'Empezar de nuevo', en: 'Start again' },
  ] },
  { id: 'replay', es: 'Repetición', en: 'Replay', rows: [
    { does: 'replayToggle', keys: ['Enter'], pad: [0], es: 'Ver la repetición', en: 'Watch the replay', note: { es: 'al terminar el vuelo', en: 'when the flight ends' } },
    { does: 'replayPlay', keys: ['Space'], pad: [0], es: 'Reproducir y parar', en: 'Play and stop' },
    { does: 'replayScrub', keys: ['ArrowLeft', 'ArrowRight'], pad: ['axis0'], es: 'Atrás y adelante', en: 'Back and forward' },
    { does: ['replayPrevEvent', 'replayNextEvent'], keys: ['Comma', 'Period'], pad: [14, 15], es: 'Momento anterior y siguiente', en: 'Previous and next moment' },
    { does: ['replaySlower', 'replayFaster'], keys: ['BracketLeft', 'BracketRight'], pad: [4, 5], es: 'Más lento y más rápido', en: 'Slower and faster' },
    { does: ['camera1', 'camera2', 'camera3', 'camera4', 'camera5', 'camera6'], keys: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'], es: 'Elegir cámara', en: 'Choose the camera' },
    { does: 'replayExit', keys: ['Escape'], pad: [1], es: 'Salir de la repetición', en: 'Leave the replay' },
  ] },
];
