// What went wrong and what to do about it: one entry for every fault id of lib/scoring.js. The ids of the bands are explained there.
/** @typedef {{ title: string, what: string, fix: string }} Tip */
/** @type {Record<string, { es: Tip, en: Tip }>} */
export const TIPS = {
  sinkHard: {
    es: { title: 'Toma dura', what: 'Llegaste a la pista bajando demasiado deprisa.', fix: 'Empieza a tirar un poco antes, entre 40 y 30 ft, y sigue tirando con suavidad hasta tocar.' },
    en: { title: 'Hard touchdown', what: 'You reached the runway descending too fast.', fix: 'Start pulling a little earlier, between 40 and 30 ft, and keep pulling gently until you touch.' } },
  sinkFirm: {
    es: { title: 'Toma firme', what: 'El contacto fue algo fuerte, aunque dentro de lo normal.', fix: 'Aumenta un poco la presión hacia atrás en los últimos 15 ft.' },
    en: { title: 'Firm touchdown', what: 'The contact was a bit strong, though within normal limits.', fix: 'Add a little more back pressure in the last 15 ft.' } },
  flareLate: {
    es: { title: 'Recogida tardía', what: 'El morro empezó a subir cuando casi no quedaba altura.', fix: 'Usa el aviso de «40» como señal para prepararte y el de «30» para tirar.' },
    en: { title: 'Late flare', what: 'The nose only began to rise when there was almost no height left.', fix: 'Take the “40” callout as the cue to get ready and “30” as the cue to pull.' } },
  flareHigh: {
    es: { title: 'El avión volvió a subir', what: 'Tiraste demasiado y el avión ganó altura antes de tocar.', fix: 'Tira menos y mantén. Si el avión sube, afloja un poco; no empujes.' },
    en: { title: 'The aircraft climbed again', what: 'You pulled too much and the aircraft gained height before touching.', fix: 'Pull less and hold. If the aircraft climbs, relax a little; do not push.' } },
  long: {
    es: { title: 'Toma larga', what: 'Tocaste más allá de la zona prevista y gastaste pista para frenar.', fix: 'Llega en la senda y pon el empuje a ralentí a 20 ft para no flotar.' },
    en: { title: 'Long landing', what: 'You touched beyond the target zone and used up runway needed for braking.', fix: 'Arrive on the glide path and set idle at 20 ft so you do not float.' } },
  short: {
    es: { title: 'Toma corta', what: 'Tocaste antes de la zona prevista, con poco margen sobre el inicio de la pista.', fix: 'Mantén dos luces blancas y dos rojas hasta el umbral y no bajes el morro al final.' },
    en: { title: 'Short landing', what: 'You touched before the target zone, with little margin over the start of the runway.', fix: 'Keep two white and two red lights until the threshold and do not lower the nose at the end.' } },
  fast: {
    es: { title: 'Demasiada velocidad', what: 'Tocaste más rápido de lo previsto; el avión tarda más en posarse y en frenar.', fix: 'Llega a 50 ft con la velocidad de aproximación y quita el empuje a 20 ft.' },
    en: { title: 'Too fast', what: 'You touched faster than planned; the aircraft takes longer to settle and to stop.', fix: 'Reach 50 ft at the approach speed and take the thrust off at 20 ft.' } },
  slow: {
    es: { title: 'Poca velocidad', what: 'Tocaste con menos velocidad de la prevista y con poca reserva de sustentación.', fix: 'No quites el empuje antes de 20 ft y no alargues la recogida.' },
    en: { title: 'Too slow', what: 'You touched slower than planned, with little lift in reserve.', fix: 'Do not take the thrust off before 20 ft and do not stretch the flare.' } },
  float: {
    es: { title: 'Flotaste sobre la pista', what: 'Pasó mucho tiempo entre los 50 ft y el contacto.', fix: 'Deja que el avión siga bajando despacio: el objetivo es posarlo, no mantenerlo en el aire.' },
    en: { title: 'You floated over the runway', what: 'A lot of time passed between 50 ft and touchdown.', fix: 'Let the aircraft keep descending slowly: the aim is to put it down, not to hold it up.' } },
  offCentre: {
    es: { title: 'Fuera del centro', what: 'Tocaste a un lado de la línea central.', fix: 'Corrige con inclinaciones pequeñas antes de los 100 ft. Mira al final de la pista, no al morro.' },
    en: { title: 'Off the centre line', what: 'You touched to one side of the centre line.', fix: 'Correct with small bank angles before 100 ft. Look at the far end of the runway, not at the nose.' } },
  crabbed: {
    es: { title: 'Morro cruzado al tocar', what: 'El morro no apuntaba en la dirección en que avanzaba el avión.', fix: 'Alinea el morro con la pista usando los pedales durante la recogida, o activa la ayuda con el timón.' },
    en: { title: 'Nose not aligned at touchdown', what: 'The nose was not pointing the way the aircraft was moving.', fix: 'Line up the nose with the runway using the pedals during the flare, or turn on the rudder assist.' } },
  drift: {
    es: { title: 'Desplazamiento lateral', what: 'El viento empujaba el avión hacia un lado al tocar.', fix: 'Al alinear el morro, inclina un par de grados hacia el lado del viento.' },
    en: { title: 'Sideways drift', what: 'The wind was pushing the aircraft sideways at touchdown.', fix: 'As you line up the nose, bank a couple of degrees into the wind.' } },
  bankTouch: {
    es: { title: 'Alas inclinadas al tocar', what: 'Una rueda principal recibió el golpe antes que la otra.', fix: 'Por debajo de 50 ft corrige muy poco hacia los lados y nivela antes de tocar.' },
    en: { title: 'Wings not level at touchdown', what: 'One main wheel took the load before the other.', fix: 'Below 50 ft make only tiny sideways corrections and level the wings before touching.' } },
  pitchHigh: {
    es: { title: 'Morro demasiado alto', what: 'Con tanto cabeceo la cola queda cerca de la pista.', fix: 'Si necesitas tanto morro arriba, vas lento o has tirado demasiado pronto. No pases de 8°.' },
    en: { title: 'Nose too high', what: 'With that much pitch the tail gets close to the runway.', fix: 'If you need that much nose-up you are slow or you pulled too early. Stay below 8°.' } },
  flat: {
    es: { title: 'Toma plana', what: 'El morro estaba casi a nivel, y la rueda delantera quedó cerca de tocar a la vez.', fix: 'Sube el morro unos 3° o 4° durante la recogida para tocar primero con el tren principal.' },
    en: { title: 'Flat touchdown', what: 'The nose was almost level, so the nose wheel came close to touching at the same time.', fix: 'Raise the nose 3° or 4° during the flare so that the main wheels touch first.' } },
  bounce: {
    es: { title: 'Bote', what: 'El avión volvió al aire después de tocar.', fix: 'Mantén el morro donde está y el empuje a ralentí. Si el bote es alto, vete al aire.' },
    en: { title: 'Bounce', what: 'The aircraft went back into the air after touching.', fix: 'Hold the nose where it is and keep the thrust at idle. If the bounce is high, go around.' } },
  noseSlam: {
    es: { title: 'Rueda delantera brusca', what: 'El morro cayó deprisa después de tocar con el tren principal.', fix: 'No sueltes la palanca al tocar: baja el morro poco a poco.' },
    en: { title: 'Nose wheel dropped', what: 'The nose came down quickly after the main wheels touched.', fix: 'Do not let go of the stick at touchdown: lower the nose gradually.' } },
  noSpoilers: {
    es: { title: 'Sin aerofrenos de tierra', what: 'Los aerofrenos no salieron y las alas siguieron sustentando.', fix: 'Comprueba que están armados y lleva el empuje a ralentí antes de tocar.' },
    en: { title: 'No ground spoilers', what: 'The spoilers did not come out, so the wings kept producing lift.', fix: 'Check that they are armed and bring the thrust to idle before touching.' } },
  noReverse: {
    es: { title: 'Sin reversa', what: 'Frenaste solo con las ruedas.', fix: 'Con el tren en tierra y el empuje a ralentí, mantén la reversa hasta unos 70 kt.' },
    en: { title: 'No reverse thrust', what: 'You slowed down with the wheels alone.', fix: 'With the wheels on the ground and the thrust at idle, hold reverse until about 70 kt.' } },
  thrustLate: {
    es: { title: 'Empuje quitado tarde', what: 'Los motores seguían empujando por debajo de 10 ft.', fix: 'Lleva la palanca a ralentí con el primer aviso de RETARD, a 20 ft.' },
    en: { title: 'Thrust taken off late', what: 'The engines were still pushing below 10 ft.', fix: 'Bring the lever to idle at the first RETARD callout, at 20 ft.' } },
  unstable: {
    es: { title: 'Buena decisión', what: 'La aproximación no estaba estabilizada a 500 ft y te fuiste al aire.', fix: 'Es lo correcto. En el próximo intento ajusta antes la velocidad y la senda.' },
    en: { title: 'Good decision', what: 'The approach was not stable at 500 ft and you went around.', fix: 'That is the right call. Next time, sort out speed and glide path earlier.' } },
  continuedUnstable: {
    es: { title: 'Seguiste sin estar estabilizado', what: 'A 500 ft algo estaba fuera de margen y continuaste hasta la pista.', fix: 'Si a 500 ft no lo tienes todo en su sitio, empuje máximo y al aire.' },
    en: { title: 'You continued unstable', what: 'Something was out of limits at 500 ft and you carried on to the runway.', fix: 'If everything is not in place at 500 ft, apply full thrust and go around.' } },
  tailStrike: {
    es: { title: 'Golpe de cola', what: 'El morro subió tanto que la cola tocó la pista.', fix: 'No pases de unos 8° cerca del suelo. Si flotas, aguanta el cabeceo en vez de aumentarlo.' },
    en: { title: 'Tail strike', what: 'The nose rose so much that the tail hit the runway.', fix: 'Stay below about 8° near the ground. If you float, hold the pitch instead of adding more.' } },
  offRunway: {
    es: { title: 'Fuera de la pista', what: 'Las ruedas pisaron fuera del pavimento.', fix: 'Mantén la línea central bajo el asiento y corrige pronto y poco, también al rodar.' },
    en: { title: 'Off the runway', what: 'The wheels went off the pavement.', fix: 'Keep the centre line under your seat and correct early and gently, also on the ground.' } },
  overrun: {
    es: { title: 'Te quedaste sin pista', what: 'El avión llegó al final de la pista sin detenerse.', fix: 'Toca antes de los 600 m, con el empuje a ralentí. Si vas largo, vete al aire.' },
    en: { title: 'You ran out of runway', what: 'The aircraft reached the end of the runway without stopping.', fix: 'Touch before 600 m with the thrust at idle. If you are long, go around.' } },
  gearUp: {
    es: { title: 'Tren sin bajar', what: 'Los motores tocaron la pista porque el tren no estaba abajo.', fix: 'Comprueba el tren antes de 500 ft. Tarda unos 10 segundos en bajar.' },
    en: { title: 'Landing gear not down', what: 'The engines hit the runway because the gear was not down.', fix: 'Check the gear before 500 ft. It takes about 10 seconds to come down.' } },
  crash: {
    es: { title: 'Impacto', what: 'El contacto superó lo que el avión puede soportar.', fix: 'Si a 30 ft bajas deprisa o vas muy inclinado, no intentes salvarlo: empuje máximo y al aire.' },
    en: { title: 'Impact', what: 'The contact was more than the aircraft can take.', fix: 'If you are sinking fast or steeply banked at 30 ft, do not try to save it: full thrust and go around.' } },
};
