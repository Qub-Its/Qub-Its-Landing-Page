// Explain-mode texts: one entry for every data-part drawn on the panel or in the controls. Numbers come from
// lib/aircraft.js. Pure JS.
import { ARCS, RPM, V } from '../lib/aircraft.js';

/** @typedef {{ title: string, what: string, read: string, why: string }} PartText */
const t = (title, what, read, why) => ({ title, what, read, why });

/** @type {Record<string, { es: PartText, en: PartText }>} */
export const PARTS = {
  asi: {
    es: t('Anemómetro', 'Mide la velocidad del avión respecto al aire a partir de la presión que entra por el tubo pitot.', 'La aguja marca nudos. Los colores dicen en qué zona estás: blanco, flaps; verde, normal; amarillo, solo en aire en calma; línea roja, nunca.', 'La sustentación depende de la velocidad. Es el instrumento que te dice cuánto margen tienes sobre la pérdida.'),
    en: t('Airspeed indicator', 'It measures how fast the aeroplane moves through the air, from the pressure entering the pitot tube.', 'The needle shows knots. The colours tell which range you are in: white, flaps; green, normal; yellow, smooth air only; red line, never.', 'Lift depends on airspeed. This is the instrument that tells how much margin you have above the stall.'),
  },
  asiWhiteArc: {
    es: t('Arco blanco', 'Las velocidades a las que se pueden usar todos los flaps.', `Empieza en ${ARCS.white[0]} kt, la pérdida con flaps 30°, y termina en ${ARCS.white[1]} kt, el máximo con flaps 20° o 30°.`, `Sacar flaps por encima del límite puede dañarlos. Con 10° el límite es más alto: ${V.fe10} kt.`),
    en: t('White arc', 'The speeds at which full flaps may be used.', `It starts at ${ARCS.white[0]} kt, the stall with flaps 30°, and ends at ${ARCS.white[1]} kt, the maximum with flaps 20° or 30°.`, `Flaps out above their limit can be damaged. With 10° the limit is higher: ${V.fe10} kt.`),
  },
  asiGreenArc: {
    es: t('Arco verde', 'Las velocidades normales de operación.', `Empieza en ${ARCS.green[0]} kt, la pérdida sin flaps, y termina en ${ARCS.green[1]} kt, la máxima de crucero estructural.`, `En turbulencia fuerte se vuela más despacio: a ${V.a} kt o menos, la velocidad de maniobra.`),
    en: t('Green arc', 'The normal operating speeds.', `It starts at ${ARCS.green[0]} kt, the stall with flaps up, and ends at ${ARCS.green[1]} kt, the maximum structural cruising speed.`, `In strong turbulence you fly slower: at ${V.a} kt or less, the manoeuvring speed.`),
  },
  asiYellowArc: {
    es: t('Arco amarillo', 'Zona de precaución.', `De ${ARCS.yellow[0]} a ${ARCS.yellow[1]} kt. Solo en aire en calma y con mandos suaves.`, 'Una ráfaga o un tirón a esta velocidad puede cargar la estructura más de lo previsto.'),
    en: t('Yellow arc', 'The caution range.', `From ${ARCS.yellow[0]} to ${ARCS.yellow[1]} kt. Only in smooth air and with gentle controls.`, 'A gust or a sharp pull at this speed can load the structure beyond its limits.'),
  },
  asiRedLine: {
    es: t('Línea roja', 'La velocidad que nunca se debe superar, VNE.', `Está en ${ARCS.red} kt. Se llega a ella en un picado, no en vuelo nivelado.`, 'Por encima no hay garantía de que la estructura aguante. Si te acercas: potencia al ralentí y morro arriba con suavidad.'),
    en: t('Red line', 'The speed never to exceed, VNE.', `It is at ${ARCS.red} kt. You reach it in a dive, not in level flight.`, 'Above it the structure is not guaranteed to hold. If you get close: throttle to idle and raise the nose gently.'),
  },
  attitude: {
    es: t('Horizonte artificial', 'Un giróscopo que enseña la posición del avión respecto al horizonte: cabeceo y alabeo.', 'Azul es cielo y marrón es tierra. El avioncito fijo eres tú: si está sobre el azul, el morro va arriba; si el horizonte se inclina, estás alabeado.', 'Es el centro del barrido: fijas aquí la actitud y miras los demás instrumentos para comprobar el resultado.'),
    en: t('Attitude indicator', 'A gyroscope that shows the position of the aeroplane against the horizon: pitch and bank.', 'Blue is sky and brown is ground. The fixed little aeroplane is you: on the blue, the nose is up; a tilted horizon means that you are banked.', 'It is the centre of the scan: you set the attitude here and look at the other instruments to check the result.'),
  },
  attHorizon: {
    es: t('Línea del horizonte y cabeceo', 'La frontera entre azul y marrón, con marcas de cabeceo cada 5°.', 'Cuenta las marcas entre el avioncito y el horizonte. En crucero el morro va unos 2° arriba; en el ascenso, unos 10°.', 'Con la misma potencia, un grado de cabeceo cambia unos 200 ft/min. Las correcciones buenas son pequeñas.'),
    en: t('Horizon line and pitch', 'The border between blue and brown, with pitch marks every 5°.', 'Count the marks between the little aeroplane and the horizon. In cruise the nose is about 2° up; in the climb, about 10°.', 'At the same power, one degree of pitch changes about 200 ft/min. Good corrections are small.'),
  },
  attBankScale: {
    es: t('Escala de alabeo', 'Las marcas del borde superior: 10, 20, 30, 60 y 90°.', 'El triángulo naranja señala el alabeo actual. La marca de 30° es más larga: es el máximo de un viraje normal.', 'A más alabeo, más hay que tirar y más sube la velocidad de pérdida: un 7 % a 30° y un 19 % a 45°.'),
    en: t('Bank scale', 'The marks along the top edge: 10, 20, 30, 60 and 90°.', 'The orange triangle points to the present bank. The 30° mark is longer: it is the most you use in a normal turn.', 'The steeper the bank, the more you have to pull and the higher the stall speed: 7 % at 30° and 19 % at 45°.'),
  },
  attMiniature: {
    es: t('Avión en miniatura', 'El símbolo naranja fijo en el centro.', 'Representa tu avión visto desde atrás. No se mueve: se mueve el horizonte detrás de él.', 'Compara siempre las alas del símbolo con el horizonte. Si están paralelas, estás nivelado.'),
    en: t('Miniature aeroplane', 'The orange symbol fixed in the centre.', 'It stands for your aeroplane seen from behind. It does not move: the horizon moves behind it.', 'Always compare the wings of the symbol with the horizon. If they are parallel, your wings are level.'),
  },
  altimeter: {
    es: t('Altímetro', 'Un barómetro que convierte la presión del aire en altitud sobre el nivel del mar.', 'La aguja larga marca cientos de pies, la corta miles y la fina del borde decenas de miles.', 'Todos los aviones de una zona usan el mismo ajuste de presión, y así las altitudes de unos y otros se pueden comparar.'),
    en: t('Altimeter', 'A barometer that turns air pressure into altitude above sea level.', 'The long pointer shows hundreds of feet, the short one thousands and the thin one at the edge tens of thousands.', 'All aeroplanes in an area use the same pressure setting, so that their altitudes can be compared.'),
  },
  altNeedles: {
    es: t('Las tres agujas', 'Cientos, miles y decenas de miles de pies.', 'Lee de la más corta a la más larga. Aguja corta pasado el 3 y larga en el 5: 3500 ft. Una vuelta de la larga son 1000 ft.', 'Confundir mil pies es el error clásico de este instrumento. Comprueba siempre la aguja corta.'),
    en: t('The three pointers', 'Hundreds, thousands and tens of thousands of feet.', 'Read from the shortest to the longest. Short one past 3 and long one on 5: 3,500 ft. One turn of the long pointer is 1,000 ft.', 'Being a thousand feet off is the classic mistake with this instrument. Always check the short pointer.'),
  },
  altKollsman: {
    es: t('Ventanilla de ajuste', 'La presión de referencia con la que trabaja el altímetro, también llamada QNH.', 'Aquí está siempre en la atmósfera estándar: 29.92 inHg, que son 1013 hPa. Puedes cambiar la unidad en Ajustes.', 'Con un ajuste equivocado en 1 inHg, el altímetro se equivoca unos 1000 ft.'),
    en: t('Setting window', 'The reference pressure used by the altimeter, also called QNH.', 'Here it always shows the standard atmosphere: 29.92 inHg, which is 1013 hPa. You can change the unit in Settings.', 'If the setting is wrong by 1 inHg, the altimeter is wrong by about 1,000 ft.'),
  },
  turnCoordinator: {
    es: t('Coordinador de viraje', 'Un giróscopo que enseña el ritmo de viraje, con una bola que enseña si el viraje es coordinado.', 'Con el ala del avioncito en la marca inferior, viras a 3° por segundo: una vuelta completa en dos minutos.', 'Si falla el horizonte artificial, este instrumento te permite mantener las alas niveladas.'),
    en: t('Turn coordinator', 'A gyroscope that shows the rate of turn, with a ball that shows whether the turn is coordinated.', 'With the wing of the little aeroplane on the lower mark, you turn at 3° per second: a full circle in two minutes.', 'If the attitude indicator fails, this instrument lets you keep the wings level.'),
  },
  tcAircraft: {
    es: t('Avioncito del coordinador', 'Se inclina hacia el lado del viraje.', 'Enseña ritmo de viraje, no alabeo. En la marca, viraje estándar de 3° por segundo.', 'A 100 kt, el viraje estándar pide unos 15° de alabeo. Cuanto más rápido vuelas, más alabeo hace falta.'),
    en: t('Turn needle aeroplane', 'It tilts towards the side of the turn.', 'It shows rate of turn, not bank. On the mark, a standard turn of 3° per second.', 'At 100 kt a standard turn takes about 15° of bank. The faster you fly, the more bank it takes.'),
  },
  tcBall: {
    es: t('La bola', 'Una bola en un tubo curvo: se va hacia el lado al que resbala el avión.', 'Centrada, vuelo coordinado. Si se va a la derecha, falta pedal derecho: se dice «pisa la bola».', 'Entrar en pérdida con la bola descentrada hace caer un ala. Aquí el timón automático la mantiene centrada, salvo que lo desactives.'),
    en: t('The ball', 'A ball in a curved tube: it goes to the side the aeroplane is slipping to.', 'Centred, coordinated flight. If it goes right, you need right pedal: “step on the ball”.', 'Stalling with the ball off centre makes a wing drop. Here the automatic rudder keeps it centred unless you turn it off.'),
  },
  headingIndicator: {
    es: t('Indicador de rumbo', 'Un giróscopo con una rosa de rumbos que gira con el avión.', 'El rumbo está arriba, bajo la marca. Los números van en decenas: 9 es 090 (este) y 18 es 180 (sur).', 'Es estable en los virajes, al contrario que la brújula. En el avión real hay que ajustarlo con ella cada 15 minutos.'),
    en: t('Heading indicator', 'A gyroscope with a compass card that turns with the aeroplane.', 'The heading is at the top, under the mark. The numbers are in tens: 9 is 090 (east) and 18 is 180 (south).', 'It is steady in turns, unlike the magnetic compass. In the real aeroplane you reset it against the compass every 15 minutes.'),
  },
  hiBug: {
    es: t('Marca de rumbo', 'Una marca naranja en el borde de la rosa.', 'Señala un rumbo de referencia y gira con la rosa. Vuelas hacia él cuando está arriba.', 'Te ahorra recordar el número en un viraje. En las lecciones y maniobras se coloca en el rumbo pedido.'),
    en: t('Heading bug', 'An orange mark on the edge of the card.', 'It points to a reference heading and turns with the card. You are flying to it when it is at the top.', 'It saves you from remembering the number in a turn. In lessons and manoeuvres it is set on the heading you are asked for.'),
  },
  vsi: {
    es: t('Variómetro', 'Mide a qué ritmo cambia la altitud, en pies por minuto.', 'Arriba de la marca central, subes; abajo, bajas. Los números van en cientos: 5 son 500 ft/min.', 'La tendencia aparece enseguida, pero el valor tarda unos 4 segundos. No persigas la aguja: fija la actitud y espera.'),
    en: t('Vertical speed indicator', 'It measures how fast the altitude changes, in feet per minute.', 'Above the middle mark you climb; below it, you descend. The numbers are in hundreds: 5 is 500 ft/min.', 'The trend shows at once, but the value takes about 4 seconds. Do not chase the needle: set the attitude and wait.'),
  },
  tachometer: {
    es: t('Tacómetro', 'Las revoluciones por minuto del motor y de la hélice, que giran juntos.', 'Los números van en cientos: 23 son 2300 rpm. Con hélice de paso fijo, las rpm son tu indicador de potencia.', 'Con los mismos gases, las rpm suben si aceleras y bajan si frenas. Referencias: unas 2300 rpm en crucero a 100 kt y 1500 al empezar a bajar para aterrizar.'),
    en: t('Tachometer', 'The revolutions per minute of the engine and the propeller, which turn together.', 'The numbers are in hundreds: 23 is 2,300 rpm. With a fixed-pitch propeller, rpm is your power gauge.', 'With the same throttle, rpm rises as you accelerate and falls as you slow down. References: about 2,300 rpm in cruise at 100 kt and 1,500 when you start down to land.'),
  },
  tachGreenArc: {
    es: t('Arco verde del tacómetro', 'La zona normal de trabajo del motor en crucero.', `De ${RPM.greenLo} a ${RPM.greenHi} rpm, con una línea roja en ${RPM.max}.`, 'Pasar la línea roja en un picado con toda la potencia puede dañar el motor: reduce gases antes de bajar el morro.'),
    en: t('Tachometer green arc', 'The normal working range of the engine in cruise.', `From ${RPM.greenLo} to ${RPM.greenHi} rpm, with a red line at ${RPM.max}.`, 'Going past the red line in a dive at full power can damage the engine: reduce the throttle before lowering the nose.'),
  },
  flapIndicator: {
    es: t('Indicador de flaps', 'La posición real de los flaps.', 'De 0 a 30°. Tarda unos segundos en llegar a la posición que has pedido.', 'Con flaps el avión vuela más despacio y baja con más ángulo sin acelerar: justo lo que quieres para aterrizar.'),
    en: t('Flap indicator', 'The actual position of the flaps.', 'From 0 to 30°. It takes a few seconds to reach the position you asked for.', 'With flaps the aeroplane flies slower and descends more steeply without speeding up: just what you want to land.'),
  },
  trimIndicator: {
    es: t('Indicador del compensador', 'La posición del compensador de profundidad.', 'Arriba, morro abajo; abajo, morro arriba. La marca blanca es la posición para despegar.', 'Despegar con el compensador muy atrás hace subir el morro con fuerza nada más dejar el suelo.'),
    en: t('Trim indicator', 'The position of the elevator trim.', 'Top, nose down; bottom, nose up. The white mark is the takeoff position.', 'Taking off with the trim far back raises the nose strongly as soon as you leave the ground.'),
  },
  stallWarning: {
    es: t('Aviso de pérdida', 'En el avión real es una bocina que suena por la succión del aire en el borde del ala. Aquí se enciende un rótulo.', 'Se enciende entre 5 y 10 kt antes de la pérdida, también en un viraje pronunciado a más velocidad.', 'Significa demasiado ángulo de ataque. La respuesta es siempre la misma: afloja los cuernos, y después potencia.'),
    en: t('Stall warning', 'In the real aeroplane it is a horn driven by the suction of the air at the wing’s edge. Here a sign lights up.', 'It comes on 5 to 10 kt before the stall, and also in a steep turn at a higher speed.', 'It means too much angle of attack. The answer is always the same: release the yoke, then add power.'),
  },
  windshield: {
    es: t('Parabrisas', 'Lo que ves delante: horizonte, suelo y la pista del campo ficticio Puerto Alba.', 'El punto de la pista que no se mueve en el cristal es adonde vas. Las cuatro luces a la izquierda de la pista marcan la senda: dos blancas y dos rojas, bien.', 'En un entrenador se vuela mirando fuera la mayor parte del tiempo; los instrumentos sirven para confirmar.'),
    en: t('Windshield', 'What you see ahead: the horizon, the ground and the runway of the fictional field Puerto Alba.', 'The spot of the runway that does not move on the glass is where you are going. The four lights left of the runway show the path: two white and two red is right.', 'In a trainer you fly looking outside most of the time; the instruments are there to confirm.'),
  },
  yoke: {
    es: t('Cuernos', 'El mando de cabeceo y alabeo.', 'Tirar sube el morro, empujar lo baja, girar alabea. Al soltarlos vuelven al centro.', 'Lo que pides al tirar es ángulo de ataque: el avión sube si tiene velocidad de sobra, y frena si no la tiene.'),
    en: t('Yoke', 'The control for pitch and roll.', 'Pulling raises the nose, pushing lowers it, turning it rolls. Released, it returns to the centre.', 'What you ask for by pulling is angle of attack: the aeroplane climbs if it has speed to spare, and slows down if it does not.'),
  },
  throttle: {
    es: t('Palanca de gases', 'La potencia del motor.', 'Adelante, más; atrás, ralentí. El efecto se lee en el tacómetro.', 'Con el mismo compensador, más potencia hace subir el avión y menos lo hace bajar, casi a la misma velocidad.'),
    en: t('Throttle', 'The power of the engine.', 'Forward for more, back for idle. You read its effect on the tachometer.', 'With the same trim, more power makes the aeroplane climb and less makes it descend, at almost the same speed.'),
  },
  mixture: {
    es: t('Mezcla', 'La proporción de combustible y aire que recibe el motor.', 'Aquí está fija en rica, la posición para despegar y aterrizar.', 'En crucero alto se empobrece para ahorrar combustible y evitar que se ensucien las bujías. Este simulador no lo incluye.'),
    en: t('Mixture', 'The proportion of fuel and air fed to the engine.', 'Here it stays rich, the position for takeoff and landing.', 'In high cruise you lean it to save fuel and keep the spark plugs clean. This simulator does not include it.'),
  },
  flapLever: {
    es: t('Palanca de flaps', 'Elige la posición de los flaps: 0, 10, 20 o 30°.', `10° por debajo de ${V.fe10} kt; 20° y 30° por debajo de ${V.fe} kt.`, 'Se sacan y se recogen por pasos. Recogerlos de golpe cerca del suelo hace perder sustentación cuando más la necesitas.'),
    en: t('Flap lever', 'Selects the flap position: 0, 10, 20 or 30°.', `10° below ${V.fe10} kt; 20° and 30° below ${V.fe} kt.`, 'Lower and raise them in stages. Raising them all at once near the ground takes lift away when you need it most.'),
  },
  trimWheel: {
    es: t('Rueda del compensador', 'Quita la fuerza que tienes que hacer en los cuernos.', 'Hacia arriba, morro abajo; hacia abajo, morro arriba. Primero fija la actitud con los cuernos y después compensa.', 'Fija una velocidad: cada vez que cambias de velocidad, hay que compensar otra vez.'),
    en: t('Trim wheel', 'It takes away the force you have to hold on the yoke.', 'Up is nose down; down is nose up. First set the attitude with the yoke, then trim.', 'It sets a speed: every time you change speed you have to trim again.'),
  },
  rudderPedals: {
    es: t('Pedales', 'Mueven el timón de dirección y, en el suelo, la rueda de morro.', 'Con el timón automático no hacen falta. En las lecciones de pedales, o si lo apagas en Ajustes, usa Q y E y mantén la bola centrada.', 'Con mucha potencia y poca velocidad la hélice tira del morro a la izquierda: en el despegue hace falta pedal derecho.'),
    en: t('Rudder pedals', 'They move the rudder and, on the ground, the nose wheel.', 'With the automatic rudder you do not need them. In the pedal lessons, or if you turn it off in Settings, use Q and E and keep the ball centred.', 'At high power and low speed the propeller pulls the nose to the left: takeoff needs right pedal.'),
  },
  brakes: {
    es: t('Frenos', 'Frenan las ruedas principales.', 'Mantén pulsada la tecla B o el botón. Solo actúan en el suelo.', 'Frenan más cuando el peso ya está en las ruedas: deja que el morro baje antes de frenar fuerte.'),
    en: t('Brakes', 'They brake the main wheels.', 'Hold the B key or the button. They only work on the ground.', 'They work better once the weight is on the wheels: let the nose come down before braking hard.'),
  },
};
