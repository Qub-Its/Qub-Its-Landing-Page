// Everything the visitor can control, for the help panel. Keys and buttons are named by their binding (shared/input/bindings.js),
// not by their label, so scripts/check-ldg-content.mjs can compare this table with what the simulator really obeys.

/**
 * @typedef {{ does: string|string[], keys?: string[], pad?: (number|string)[], es: string, en: string, note?: { es: string, en: string } }} Row
 *   does: action ids; keys: key codes, with 'Shift+' in front when needed; pad: button numbers of the standard layout, or 'axisN'
 */
/** @type {{ id: string, es: string, en: string, rows: Row[] }[]} */
export const CONTROLS = [
  { id: 'fly', es: 'Volar', en: 'Fly', rows: [
    { does: 'pitch', keys: ['ArrowDown', 'ArrowUp'], pad: ['axis1'], es: 'Tirar y empujar: subir y bajar el morro', en: 'Pull and push: nose up and down' },
    { does: 'roll', keys: ['ArrowLeft', 'ArrowRight'], pad: ['axis0'], es: 'Inclinar a izquierda y derecha', en: 'Bank left and right' },
    { does: ['throttleUp', 'throttleDown'], keys: ['KeyA', 'KeyZ'], pad: [5, 4], es: 'Más y menos empuje', en: 'More and less thrust' },
    { does: 'throttleIdle', keys: ['Shift+KeyZ'], pad: ['twice4'], es: 'Empuje a ralentí', en: 'Thrust to idle' },
    { does: 'toga', keys: ['Shift+KeyA'], pad: [3], es: 'Empuje máximo para irse al aire', en: 'Full thrust to go around' },
    { does: 'athrToggle', keys: ['KeyT'], pad: [15], es: 'Empuje automático', en: 'Autothrust' },
    { does: 'yaw', keys: ['KeyQ', 'KeyE'], pad: [6, 7], es: 'Pedales', en: 'Pedals', note: { es: 'con la ayuda del timón quitada', en: 'with the rudder assist off' } },
  ] },
  { id: 'systems', es: 'Configurar y frenar', en: 'Configure and brake', rows: [
    { does: ['flapsDown', 'flapsUp'], keys: ['KeyF', 'KeyR'], pad: [13, 12], es: 'Más y menos flaps', en: 'More and less flaps' },
    { does: 'gearToggle', keys: ['KeyG'], pad: [14], es: 'Tren de aterrizaje', en: 'Landing gear' },
    { does: 'spoilersArm', keys: ['KeyV'], pad: [2], es: 'Armar los spoilers', en: 'Arm the spoilers' },
    { does: 'autobrakeCycle', keys: ['KeyK'], pad: [1], es: 'Frenado automático', en: 'Autobrake' },
    { does: 'brake', keys: ['KeyB'], pad: [0], es: 'Frenos', en: 'Brakes', note: { es: 'mantener', en: 'hold' } },
    { does: ['brakeL', 'brakeR'], keys: ['Comma', 'Period'], es: 'Freno izquierdo y derecho', en: 'Left and right brake', note: { es: 'mantener', en: 'hold' } },
    { does: 'reverse', keys: ['KeyX'], pad: [4], es: 'Reversa', en: 'Reverse', note: { es: 'en tierra y a ralentí; mantener', en: 'on the ground at idle; hold' } },
  ] },
  { id: 'view', es: 'Vista, sonido y partida', en: 'View, sound and session', rows: [
    { does: 'viewCycle', keys: ['KeyC'], pad: [8], es: 'Cambiar de vista', en: 'Change the view' },
    { does: 'mute', keys: ['KeyM'], es: 'Sonido', en: 'Sound' },
    { does: 'pause', keys: ['KeyP', 'Escape'], pad: [9], es: 'Pausa', en: 'Pause' },
    { does: 'reset', keys: ['Shift+KeyR'], pad: ['both89'], es: 'Empezar de nuevo', en: 'Start again' },
  ] },
  { id: 'replay', es: 'Repetición', en: 'Replay', rows: [
    { does: 'replayToggle', keys: ['Enter'], pad: [0], es: 'Ver la repetición', en: 'Watch the replay', note: { es: 'tras aterrizar', en: 'after landing' } },
    { does: 'replayPlay', keys: ['Space'], pad: [0], es: 'Reproducir y parar', en: 'Play and stop' },
    { does: 'replayScrub', keys: ['ArrowLeft', 'ArrowRight'], pad: ['axis0'], es: 'Atrás y adelante', en: 'Back and forward' },
    { does: ['replayPrevEvent', 'replayNextEvent'], keys: ['Comma', 'Period'], pad: [14, 15], es: 'Momento anterior y siguiente', en: 'Previous and next moment' },
    { does: ['replaySlower', 'replayFaster'], keys: ['BracketLeft', 'BracketRight'], pad: [4, 5], es: 'Más lento y más rápido', en: 'Slower and faster' },
    { does: ['camera1', 'camera2', 'camera3', 'camera4', 'camera5', 'camera6'], keys: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'], es: 'Elegir cámara', en: 'Choose the camera' },
    { does: 'replayExit', keys: ['Escape'], pad: [1], es: 'Salir de la repetición', en: 'Leave the replay' },
  ] },
];

/** Actions with a button on the touch screen; the stick, the lever and the pedals are apart. */
export const TOUCH_KEYS = /** @type {const} */ (['athrToggle', 'autobrakeCycle', 'spoilersArm', 'gearToggle', 'flapsUp', 'flapsDown', 'toga', 'brake', 'reverse', 'pause']);

const KEY = { ArrowDown: '↓', ArrowUp: '↑', ArrowLeft: '←', ArrowRight: '→', Comma: ',', Period: '.', BracketLeft: '[', BracketRight: ']', Escape: 'Esc' };
const NAMES = {
  es: { shift: 'Mayús', Space: 'Espacio', Enter: 'Intro', stick: 'Palanca izq.', twice: 'dos veces', dpad: 'Cruceta' },
  en: { shift: 'Shift', Space: 'Space', Enter: 'Enter', stick: 'Left stick', twice: 'twice', dpad: 'D-pad' },
};
const BUTTON = ['A / ✕', 'B / ○', 'X / □', 'Y / △', 'LB / L1', 'RB / R1', 'LT / L2', 'RT / R2', 'Back / Share', 'Start'];
const DPAD = { 12: '↑', 13: '↓', 14: '←', 15: '→' };

/** Keycaps of one binding, held together. @param {string} code @param {'es'|'en'} lang @returns {string[]} */
export function keyCaps(code, lang) {
  const n = NAMES[lang], shift = code.startsWith('Shift+'), c = shift ? code.slice(6) : code;
  const cap = KEY[c] ?? n[c] ?? c.replace(/^(Key|Digit)/, '');
  return shift ? [n.shift, cap] : [cap];
}
/** Name of a controller input. @param {number|string} b @param {'es'|'en'} lang @returns {string} */
export function padName(b, lang) {
  const n = NAMES[lang];
  if (typeof b === 'number') return DPAD[b] ? `${n.dpad} ${DPAD[b]}` : BUTTON[b];
  if (b === 'both89') return `${BUTTON[8]} + ${BUTTON[9]}`;
  if (b === 'twice4') return `${BUTTON[4]} ${n.twice}`;
  return `${n.stick} ${b === 'axis1' ? '↓\u00a0↑' : '←\u00a0→'}`;
}
