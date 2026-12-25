// Guide tab: how to read the panel and fly the aeroplane, the speeds card and the keyboard table. Pure JS.
import { V } from '../lib/aircraft.js';

/** The speeds card. @type {{ id: string, kt: number|string, es: string, en: string }[]} */
export const SPEEDS = [
  { id: 'VR', kt: V.r, es: 'Rotación en el despegue', en: 'Rotation on takeoff' },
  { id: 'VX', kt: V.x, es: 'Mejor ángulo de ascenso', en: 'Best angle of climb' },
  { id: 'VY', kt: V.y, es: 'Mejor régimen de ascenso', en: 'Best rate of climb' },
  { id: 'VG', kt: V.glide, es: 'Mejor planeo sin motor', en: 'Best glide without engine' },
  { id: 'VA', kt: V.a, es: 'Maniobra, con turbulencia', en: 'Manoeuvring, in turbulence' },
  { id: 'VFE', kt: `${V.fe10} / ${V.fe}`, es: 'Máxima con flaps 10° / 20-30°', en: 'Maximum with flaps 10° / 20-30°' },
  { id: 'VS1', kt: V.s1, es: 'Pérdida sin flaps', en: 'Stall, flaps up' },
  { id: 'VS0', kt: V.s0, es: 'Pérdida con flaps 30°', en: 'Stall, flaps 30°' },
  { id: 'VNO', kt: V.no, es: 'Máxima de crucero', en: 'Maximum cruising' },
  { id: 'VNE', kt: V.ne, es: 'Nunca superar', en: 'Never exceed' },
];

/** @type {{ keys: string, es: string, en: string }[]} */
export const KEYS = [
  { keys: '↓ ↑', es: 'Tirar / empujar los cuernos (morro arriba / abajo)', en: 'Pull / push the yoke (nose up / down)' },
  { keys: '← →', es: 'Alabear; en el suelo, dirigir', en: 'Roll; steer on the ground' },
  { keys: 'A Z', es: 'Más / menos potencia', en: 'More / less power' },
  { keys: 'W S', es: 'Compensar morro abajo / arriba', en: 'Trim nose down / up' },
  { keys: 'F R', es: 'Flaps: un punto abajo / arriba', en: 'Flaps: one notch down / up' },
  { keys: 'B', es: 'Frenos (mantener)', en: 'Brakes (hold)' },
  { keys: 'Q E', es: 'Pedales, sin timón automático', en: 'Pedals, without automatic rudder' },
  { keys: 'M', es: 'Sonido', en: 'Sound' },
  { keys: 'P', es: 'Pausa', en: 'Pause' },
  { keys: 'C', es: 'Cambiar la vista de la cabina o la cámara 3D', en: 'Change the cockpit view or the 3D camera' },
  { keys: 'Esc', es: 'Salir de la cabina 3D', en: 'Leave the 3D cockpit' },
];

/** @typedef {{ id: string, open?: boolean, title: string, blocks: { p?: string, ul?: string[] }[] }} Section */
/** @type {{ es: Section[], en: Section[] }} */
export const GUIDE = {
  es: [
    { id: 'start', open: true, title: 'Tus primeros cinco minutos', blocks: [
      { ul: ['El avión arranca en crucero y compensado: suelta todo y vuela solo.', 'Tira un poco (↓) y mira tres cosas: el horizonte artificial, la velocidad y el altímetro.', 'Añade potencia (A) sin tocar los cuernos: el avión sube, casi a la misma velocidad.', 'Alabea (→) a 20° y suelta: el avión sigue virando hasta que lo nivelas.', 'Cuando te sientas cómodo, elige una lección o una maniobra.'] },
    ] },
    { id: 'formula', title: 'Actitud + potencia = resultado', blocks: [
      { p: 'No se vuela persiguiendo agujas. Pones el morro en una actitud conocida y el motor en unas revoluciones conocidas; el avión, él solo, acaba en la velocidad y el régimen que les corresponden.' },
      { ul: ['Crucero a 100 kt: morro unos 2° arriba y unas 2300 rpm.', `Ascenso: morro unos 10° arriba, toda la potencia, ${V.y} kt.`, 'Descenso a 500 ft/min: unas 300 rpm menos que en crucero.', 'Final: flaps 30°, unas 1500 a 1800 rpm, 65 kt.'] },
    ] },
    { id: 'scan', title: 'El barrido', blocks: [
      { p: 'La mirada sale del horizonte artificial, va a un instrumento y vuelve. Nunca se queda fija en uno.' },
      { ul: ['Nivelado: horizonte, altímetro, horizonte, rumbo, horizonte, velocidad.', 'En un viraje: horizonte, variómetro, horizonte, rumbo.', 'En final: la pista y la velocidad, y poco más.'] },
    ] },
    { id: 'six', title: 'Los seis instrumentos', blocks: [
      { ul: ['Anemómetro: velocidad respecto al aire, en nudos.', 'Horizonte artificial: cabeceo y alabeo.', 'Altímetro: altitud sobre el nivel del mar, con tres agujas.', 'Coordinador de viraje: ritmo de viraje y bola.', 'Indicador de rumbo: hacia dónde apunta el morro.', 'Variómetro: pies por minuto, con unos segundos de retraso.'] },
      { p: 'Con el Modo explicar, toca cualquiera de ellos para ver cómo se lee.' },
    ] },
    { id: 'land', title: 'Cómo aterrizar', blocks: [
      { ul: ['Flaps 30° y 65 kt. Compensa.', 'Mira las cuatro luces junto a la pista: dos blancas y dos rojas es la senda buena. Más rojas, vas bajo.', 'Corrige el eje con alabeos de pocos grados.', 'A unos 20 ft, potencia al ralentí. Mira al fondo de la pista y sube el morro poco a poco.', 'En el suelo, mantén el eje con ← y →, y frena con B.'] },
    ] },
    { id: 'pedals', title: 'Pedales y viento cruzado', blocks: [
      { p: 'Al empezar, el timón automático lleva los pedales por ti. Para usarlos, apágalo en Ajustes o elige una lección del nivel 5, que lo apaga sola.' },
      { ul: ['«Pisa la bola»: si se va a la derecha, pedal derecho (E); a la izquierda, izquierdo (Q).', 'En el suelo, los pedales dirigen y los cuernos van hacia el viento.', 'En final con viento cruzado, apunta el morro un poco hacia el viento y deja la bola centrada.', 'Antes de tocar, alinea el morro con el pedal y baja un poco el ala del lado del viento.', 'El viento se elige junto a la situación. La manga, a la derecha de la pista, enseña hacia dónde sopla. Es constante, sin rachas.'] },
    ] },
  ],
  en: [
    { id: 'start', open: true, title: 'Your first five minutes', blocks: [
      { ul: ['The aeroplane starts in trimmed cruise: let go of everything and it flies itself.', 'Pull a little (↓) and watch three things: the attitude indicator, the airspeed and the altimeter.', 'Add power (A) without touching the yoke: it climbs, at almost the same speed.', 'Roll (→) to 20° and let go: it keeps turning until you level the wings.', 'Once you feel comfortable, choose a lesson or a manoeuvre.'] },
    ] },
    { id: 'formula', title: 'Attitude + power = performance', blocks: [
      { p: 'You do not fly by chasing needles. Put the nose in a known attitude and the engine at known revolutions, and the aeroplane settles by itself at the speed and rate that go with them.' },
      { ul: ['Cruise at 100 kt: nose about 2° up and about 2,300 rpm.', `Climb: nose about 10° up, full power, ${V.y} kt.`, 'Descent at 500 ft/min: about 300 rpm less than in cruise.', 'Final: flaps 30°, about 1,500 to 1,800 rpm, 65 kt.'] },
    ] },
    { id: 'scan', title: 'The scan', blocks: [
      { p: 'Your eyes leave the attitude indicator, visit one instrument and come back. They never stay fixed on one.' },
      { ul: ['Level: horizon, altimeter, horizon, heading, horizon, airspeed.', 'In a turn: horizon, vertical speed, horizon, heading.', 'On final: the runway and the airspeed, and little else.'] },
    ] },
    { id: 'six', title: 'The six instruments', blocks: [
      { ul: ['Airspeed indicator: speed through the air, in knots.', 'Attitude indicator: pitch and bank.', 'Altimeter: altitude above sea level, with three pointers.', 'Turn coordinator: rate of turn and ball.', 'Heading indicator: where the nose points.', 'Vertical speed indicator: feet per minute, a few seconds late.'] },
      { p: 'In Explain mode, tap any of them to see how to read it.' },
    ] },
    { id: 'land', title: 'How to land', blocks: [
      { ul: ['Flaps 30° and 65 kt. Trim.', 'Watch the four lights beside the runway: two white and two red is the right path. More red, you are low.', 'Correct for the centre line with a few degrees of bank.', 'At about 20 ft, throttle to idle. Look at the far end of the runway and raise the nose little by little.', 'On the ground, keep to the centre line with ← and →, and brake with B.'] },
    ] },
    { id: 'pedals', title: 'Pedals and crosswind', blocks: [
      { p: 'At the start, the automatic rudder works the pedals for you. To use them, turn it off in Settings or choose a lesson of level 5, which turns it off by itself.' },
      { ul: ['“Step on the ball”: if it goes right, right pedal (E); if it goes left, left pedal (Q).', 'On the ground, the pedals steer and the yoke goes into the wind.', 'On final with a crosswind, point the nose slightly into the wind and keep the ball centred.', 'Before touching down, line up the nose with the pedal and lower the windward wing slightly.', 'You choose the wind next to the situation. The windsock, right of the runway, shows where it blows. It is steady, with no gusts.'] },
    ] },
  ],
};
