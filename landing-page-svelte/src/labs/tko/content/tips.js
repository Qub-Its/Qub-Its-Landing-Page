// What went wrong and what to do about it: one entry for every fault id of lib/scoring.js.
import { V } from '../lib/aircraft-737.js';
import { CLIMB_KT } from '../lib/director.js';

/** @typedef {{ title: string, what: string, fix: string }} Tip */
/** @type {Record<string, { es: Tip, en: Tip }>} */
export const TIPS = {
  rotEarly: {
    es: { title: 'Rotación adelantada', what: `Empezaste a levantar el morro antes de ${V.vr} nudos.`, fix: 'Espera al aviso «Rota»: antes de esa velocidad las alas aún no levantan el avión y la cola se acerca a la pista.' },
    en: { title: 'Early rotation', what: `You began to raise the nose before ${V.vr} knots.`, fix: 'Wait for the “Rotate” call: below that speed the wings do not lift the aircraft yet and the tail gets close to the runway.' } },
  rotLate: {
    es: { title: 'Rotación tardía', what: `Empezaste a levantar el morro bastante después de ${V.vr} nudos.`, fix: 'Prepárate al oír «V1» y tira en cuanto oigas «Rota». Cada segundo de más gasta unos 70 metros de pista.' },
    en: { title: 'Late rotation', what: `You began to raise the nose well after ${V.vr} knots.`, fix: 'Get ready when you hear “V1” and pull as soon as you hear “Rotate”. Every extra second uses about 70 metres of runway.' } },
  rateFast: {
    es: { title: 'Morro demasiado deprisa', what: 'El morro subió más rápido de lo normal y la cola pasó cerca de la pista.', fix: 'Tira menos y de forma continua: entre 2 y 3 grados por segundo.' },
    en: { title: 'Nose up too fast', what: 'The nose came up faster than normal and the tail passed close to the runway.', fix: 'Pull less and steadily: between 2 and 3 degrees per second.' } },
  rateSlow: {
    es: { title: 'Morro demasiado despacio', what: 'El morro tardó en subir y el avión siguió rodando.', fix: 'Mantén el tirón sin aflojar hasta que las ruedas dejen la pista.' },
    en: { title: 'Nose up too slowly', what: 'The nose took long to come up and the aircraft kept rolling.', fix: 'Keep pulling without easing off until the wheels leave the runway.' } },
  attitudeHigh: {
    es: { title: 'Poco margen para la cola', what: 'Dejaste la pista con el morro muy alto. La cola toca a unos 11°.', fix: 'Al pasar 7° u 8° frena la subida del morro hasta que el avión esté en el aire.' },
    en: { title: 'Little tail clearance', what: 'You left the runway with the nose very high. The tail touches at about 11°.', fix: 'Past 7° or 8°, slow the nose down until the aircraft is in the air.' } },
  offCentre: {
    es: { title: 'Lejos del centro', what: 'Te separaste de la línea central durante el rodaje.', fix: 'Mira al final de la pista y corrige pronto, con toques cortos de pedal, o activa la ayuda con el timón.' },
    en: { title: 'Away from the centre', what: 'You moved away from the centre line during the roll.', fix: 'Look at the far end of the runway and correct early with short pedal taps, or turn on the rudder aid.' } },
  slow35: {
    es: { title: 'Lento al dejar la pista', what: `A 35 pies ibas por debajo de V2, ${V.v2} nudos.`, fix: 'No levantes el morro antes de tiempo ni pases de 15° justo después de despegar.' },
    en: { title: 'Slow leaving the runway', what: `At 35 feet you were below V2, ${V.v2} knots.`, fix: 'Do not raise the nose early or go past 15° just after lift-off.' } },
  fast35: {
    es: { title: 'Rápido al dejar la pista', what: 'A 35 pies llevabas bastante más velocidad de la prevista.', fix: 'Sigue levantando el morro hasta 15° después de dejar la pista, sin pararte a 8° o 10°.' },
    en: { title: 'Fast leaving the runway', what: 'At 35 feet you had a good deal more speed than planned.', fix: 'Keep raising the nose to 15° after leaving the runway, without stopping at 8° or 10°.' } },
  climbSlow: {
    es: { title: 'Subida lenta de velocidad', what: `En la primera subida ibas por debajo de los ${CLIMB_KT} nudos previstos.`, fix: 'Baja el morro uno o dos grados y espera: la velocidad tarda unos segundos en responder.' },
    en: { title: 'Too slow in the climb', what: `In the first climb you were below the planned ${CLIMB_KT} knots.`, fix: 'Lower the nose by one or two degrees and wait: the speed takes a few seconds to respond.' } },
  climbFast: {
    es: { title: 'Demasiada velocidad en la subida', what: `En la primera subida pasaste de los ${CLIMB_KT} nudos previstos.`, fix: 'Levanta el morro uno o dos grados. Con los flaps en 5, unos 15° mantienen la velocidad.' },
    en: { title: 'Too fast in the climb', what: `In the first climb you went past the planned ${CLIMB_KT} knots.`, fix: 'Raise the nose by one or two degrees. With flaps 5, about 15° holds the speed.' } },
  gearEarly: {
    es: { title: 'Tren arriba antes de tiempo', what: 'Subiste el tren antes de que el avión ganara altura de verdad.', fix: 'Espera al aviso de ascenso positivo.' },
    en: { title: 'Gear up too soon', what: 'You raised the gear before the aircraft was really gaining height.', fix: 'Wait for the positive rate call.' } },
  gearLate: {
    es: { title: 'Tren arriba tarde', what: 'El tren siguió abajo varios segundos después del ascenso positivo.', fix: 'Súbelo en cuanto oigas el aviso: abajo frena mucho.' },
    en: { title: 'Gear up late', what: 'The gear stayed down for several seconds after the positive rate.', fix: 'Raise it as soon as you hear the call: down, it causes a lot of drag.' } },
  gearForgot: {
    es: { title: 'Tren olvidado', what: 'Terminaste la subida con el tren abajo.', fix: 'Hazlo parte de la secuencia: ascenso positivo, tren arriba.' },
    en: { title: 'Gear forgotten', what: 'You finished the climb with the gear down.', fix: 'Make it part of the sequence: positive rate, gear up.' } },
  flapsGround: {
    es: { title: 'Flaps movidos en la pista', what: 'Subiste los flaps antes de despegar y las alas perdieron sustentación.', fix: 'Déjalos en 5 hasta pasar 1000 pies.' },
    en: { title: 'Flaps moved on the runway', what: 'You raised the flaps before taking off and the wings lost lift.', fix: 'Leave them at 5 until you pass 1,000 feet.' } },
  flapsLow: {
    es: { title: 'Flaps arriba demasiado bajo', what: 'Empezaste a subir los flaps por debajo de 1000 pies.', fix: 'Primero altura: a 1000 pies baja el morro, acelera y entonces súbelos.' },
    en: { title: 'Flaps up too low', what: 'You began to raise the flaps below 1,000 feet.', fix: 'Height first: at 1,000 feet lower the nose, accelerate and then raise them.' } },
  flapsForgot: {
    es: { title: 'Flaps olvidados', what: 'Llegaste a 3000 pies con los flaps de despegue.', fix: 'Desde 1000 pies baja el morro a unos 10°. Flaps 1 a 175 nudos y arriba a 195.' },
    en: { title: 'Flaps forgotten', what: 'You reached 3,000 feet with the takeoff flaps.', fix: 'From 1,000 feet lower the nose to about 10°. Flaps 1 at 175 knots and up at 195.' } },
  tailStrike: {
    es: { title: 'La cola tocó la pista', what: 'El morro llegó a unos 11° con las ruedas aún en la pista. En un avión real hay que volver a tierra a revisarlo.', fix: 'Tira a la velocidad de rotación y con suavidad: sigue tirando unos cuatro segundos, no más.' },
    en: { title: 'The tail touched the runway', what: 'The nose reached about 11° with the wheels still on the runway. A real aircraft has to return to be inspected.', fix: 'Pull at the rotation speed and gently: keep pulling for about four seconds, no more.' } },
  offRunway: {
    es: { title: 'Fuera de la pista', what: 'El avión salió por un lado.', fix: 'Corrige antes y con menos pedal, o activa la ayuda con el timón. Si ya vas muy desviado a poca velocidad, aborta.' },
    en: { title: 'Off the runway', what: 'The aircraft went off the side.', fix: 'Correct earlier and with less pedal, or turn on the rudder aid. If you are far off at low speed, reject.' } },
  overrun: {
    es: { title: 'Se acabó la pista', what: 'Llegaste al final sin despegar ni parar.', fix: `Antes de ${V.v1} nudos aún puedes parar; después, tira a ${V.vr} y despega.` },
    en: { title: 'Out of runway', what: 'You reached the end without taking off or stopping.', fix: `Before ${V.v1} knots you can still stop; after that, pull at ${V.vr} and take off.` } },
  crash: {
    es: { title: 'Impacto', what: 'El avión golpeó el suelo.', fix: 'Después de despegar mantén el morro cerca de 15° y las alas niveladas.' },
    en: { title: 'Impact', what: 'The aircraft hit the ground.', fix: 'After lift-off keep the nose near 15° and the wings level.' } },
  gearUp: {
    es: { title: 'Contacto con el tren arriba', what: 'El avión volvió a la pista cuando el tren ya estaba subiendo.', fix: 'No sueltes el morro al dejar la pista y sube el tren solo con ascenso positivo.' },
    en: { title: 'Contact with the gear up', what: 'The aircraft came back to the runway with the gear already going up.', fix: 'Do not drop the nose after leaving the runway, and raise the gear only with a positive rate.' } },
};
