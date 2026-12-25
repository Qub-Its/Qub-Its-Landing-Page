// Glossary of the landing simulator (pure). Definitions in our own words; numbers that belong to this simulator say so.
// Loaded with the guide, not with the page.

/** @typedef {{ es: string, en: string }} L10n */
/** Name: "SHORT — Full name" or just the name. @typedef {{ id: string, n: L10n, d: L10n }} Term */
const term = (/** @type {string} */ id, /** @type {[string, string]} */ es, /** @type {[string, string]} */ en) => ({ id, n: { es: es[0], en: en[0] }, d: { es: es[1], en: en[1] } });

/** @type {Term[]} */
export const GLOSSARY = [
  // ---- speeds and units
  term('vapp', ['VAPP — Velocidad de aproximación', 'La velocidad que se mantiene en la bajada final. Es la VLS más un margen: 5 kt sin viento y algo más con viento de cara.'],
    ['VAPP — Approach speed', 'The speed you hold on the final descent. It is VLS plus a margin: 5 kt in calm air and a little more in a headwind.']),
  term('vls', ['VLS — Velocidad mínima seleccionable', 'La velocidad más baja a la que se debe volar con los flaps que llevas. En la cinta de velocidad es el borde superior de la franja ámbar.'],
    ['VLS — Lowest selectable speed', 'The lowest speed you should fly with the flaps you have set. On the speed tape it is the top of the amber strip.']),
  term('ias', ['IAS — Velocidad indicada', 'La velocidad que marca el avión, medida con la presión del aire. Es la que cuenta para la sustentación.'],
    ['IAS — Indicated airspeed', 'The speed the aircraft shows, measured from air pressure. It is the one that matters for lift.']),
  term('gs', ['GS — Velocidad respecto al suelo', 'Lo rápido que avanzas sobre la pista. Con viento de cara es menor que la velocidad en el aire.'],
    ['GS — Ground speed', 'How fast you move over the runway. In a headwind it is lower than your speed through the air.']),
  term('kt', ['Nudo (kt)', 'Una milla náutica por hora: 1,85 km/h.'], ['Knot (kt)', 'One nautical mile per hour: 1.85 km/h.']),
  term('nm', ['Milla náutica (NM)', '1.852 metros. Las distancias en aviación se dan en millas náuticas.'], ['Nautical mile (NM)', '1,852 metres. Aviation distances are given in nautical miles.']),
  term('ft', ['Pie (ft)', '30,5 centímetros. Las alturas se dan en pies: 100 ft son unos 30 metros.'], ['Foot (ft)', '30.5 centimetres. Heights are given in feet: 100 ft is about 30 metres.']),
  term('vs', ['ft/min — Pies por minuto', 'La unidad de la velocidad vertical. 700 ft/min son unos 3,5 metros por segundo.'], ['ft/min — Feet per minute', 'The unit of vertical speed. 700 ft/min is about 3.5 metres per second.']),
  term('ra', ['RA — Radioaltura', 'La altura de las ruedas sobre el suelo, medida con ondas de radio. Es el número verde y la que canta la voz: «100, 50, 40, 30, 20».'],
    ['RA — Radio height', 'The height of the wheels above the ground, measured with radio waves. It is the green number and the one the voice calls out: “100, 50, 40, 30, 20”.']),
  // ---- the approach
  term('final', ['Final', 'El último tramo de la aproximación, ya alineado con la pista.'], ['Final', 'The last part of the approach, already lined up with the runway.']),
  term('glide', ['Senda de planeo', 'La línea de bajada que lleva a la zona de toma. Lo habitual son 3 grados: unos 300 ft menos por cada milla náutica.'],
    ['Glide path', 'The descent line that leads to the touchdown zone. The usual angle is 3 degrees: about 300 ft down for every nautical mile.']),
  term('papi', ['PAPI — Luces de la senda', 'Cuatro luces junto a la pista. Dos blancas y dos rojas: estás en la senda. Más blancas, alto; más rojas, bajo.'],
    ['PAPI — Glide path lights', 'Four lights beside the runway. Two white and two red: you are on the path. More white, high; more red, low.']),
  term('ils', ['ILS — Sistema de aterrizaje por instrumentos', 'Señales de radio que indican si estás centrado con la pista y en la senda. En la pantalla se ven como dos rombos magenta.'],
    ['ILS — Instrument landing system', 'Radio signals that tell you whether you are lined up with the runway and on the glide path. On the display they are two magenta diamonds.']),
  term('threshold', ['Umbral', 'El inicio de la parte de la pista donde se puede aterrizar. Está marcado con franjas blancas.'], ['Threshold', 'The start of the part of the runway where you may land. It is marked with white stripes.']),
  term('aim', ['Punto de mira', 'El lugar de la pista hacia el que se dirige la bajada, marcado con dos bloques blancos grandes. En la pista de práctica está a 400 m del umbral.'],
    ['Aiming point', 'The place on the runway that the descent points at, marked with two large white blocks. On the practice runway it is 400 m past the threshold.']),
  term('tdz', ['Zona de toma', 'La parte de la pista donde hay que tocar. Aquí, para una A en la pista de práctica, de 300 a 600 m del umbral.'],
    ['Touchdown zone', 'The part of the runway where you should touch down. Here, for an A on the practice runway, 300 to 600 m past the threshold.']),
  term('centreline', ['Línea central', 'La línea blanca discontinua del medio de la pista. Su prolongación imaginaria hacia fuera sirve para alinearse.'],
    ['Centre line', 'The dashed white line along the middle of the runway. You line up with its imaginary extension.']),
  term('stable', ['Aproximación estabilizada', 'Llegar a 500 ft con la velocidad, la senda, el centro, los flaps y el tren en su sitio, de modo que solo falten correcciones pequeñas. Entre nubes las aerolíneas lo exigen antes, a 1.000 ft.'],
    ['Stabilised approach', 'Reaching 500 ft with the speed, glide path, centre line, flaps and gear in place, so that only small corrections are left. In cloud, airlines require it earlier, at 1,000 ft.']),
  term('goAround', ['Motor y al aire', 'Interrumpir el aterrizaje y volver a subir para intentarlo otra vez. Es una maniobra normal.'], ['Go-around', 'Breaking off the landing and climbing away to try again. It is a normal manoeuvre.']),
  term('minimums', ['Mínimos', 'La altura a la que, volando entre nubes, hay que ver la pista o irse al aire. En este simulador el tiempo es siempre bueno.'],
    ['Minimums', 'The height at which, when flying in cloud, you must see the runway or go around. In this simulator the weather is always good.']),
  // ---- attitude and controls
  term('pitch', ['Cabeceo', 'El ángulo del morro respecto al horizonte. En la aproximación son unos 3 grados hacia arriba.'], ['Pitch', 'The angle of the nose against the horizon. On the approach it is about 3 degrees up.']),
  term('bank', ['Alabeo', 'La inclinación lateral de las alas. El avión vira hacia el ala que baja.'], ['Bank', 'The sideways tilt of the wings. The aircraft turns towards the lower wing.']),
  term('sidestick', ['Palanca de mando (sidestick)', 'La palanca pequeña que queda al lado de cada piloto. Pide subir o bajar el morro e inclinar las alas.'],
    ['Sidestick', 'The small stick beside each pilot. It asks for the nose to go up or down and for the wings to bank.']),
  term('fbw', ['Mandos electrónicos (fly-by-wire)', 'La palanca no mueve las alas directamente: un ordenador interpreta la orden. Por eso, al soltarla, el avión mantiene la trayectoria y la inclinación.'],
    ['Fly-by-wire', 'The stick does not move the surfaces directly: a computer interprets the order. That is why the aircraft keeps its path and its bank when you let go.']),
  term('flareLaw', ['Modo de recogida', 'Cerca del suelo el ordenador cambia de comportamiento: desde 30 ft baja el morro poco a poco, para que tengas que tirar como en cualquier avión.'],
    ['Flare mode', 'Near the ground the computer behaves differently: from 30 ft it lowers the nose little by little, so that you have to pull as in any other aircraft.']),
  term('pedals', ['Pedales', 'Mueven el timón de cola y giran el morro a los lados. En tierra también dirigen el avión.'], ['Pedals', 'They move the rudder and swing the nose sideways. On the ground they also steer.']),
  term('heading', ['Rumbo', 'La dirección a la que apunta el morro.'], ['Heading', 'The direction the nose points in.']),
  term('track', ['Trayectoria', 'La dirección en la que avanza el avión sobre el suelo. Con viento de lado no coincide con la del morro.'], ['Track', 'The direction in which the aircraft moves over the ground. In a crosswind it differs from the heading.']),
  // ---- engines
  term('lever', ['Palanca de empuje', 'Regula la fuerza de los motores. En el Airbus tiene posiciones marcadas: ralentí (IDLE), ascenso (CL) y máximo (TOGA).'],
    ['Thrust lever', 'Sets how hard the engines push. On the Airbus it has marked positions: idle (IDLE), climb (CL) and maximum (TOGA).']),
  term('athr', ['A/THR — Empuje automático', 'El avión ajusta los motores para mantener la velocidad. Aquí se desconecta al poner ralentí o empuje máximo.'],
    ['A/THR — Autothrust', 'The aircraft adjusts the engines to hold the speed. Here it disconnects when you set idle or full thrust.']),
  term('idle', ['Ralentí', 'El empuje mínimo de los motores. Se pone justo antes de tocar.'], ['Idle', 'The lowest engine thrust. You set it just before touchdown.']),
  term('retard', ['RETARD', 'La voz que a 20 ft recuerda que hay que llevar la palanca de empuje a ralentí. Se repite hasta que lo haces.'],
    ['RETARD', 'The voice that reminds you at 20 ft to bring the thrust lever to idle. It repeats until you do.']),
  term('toga', ['TOGA — Empuje máximo', 'La posición de despegue y de motor y al aire («take-off / go-around»). Es la que se usa para irse al aire.'],
    ['TOGA — Full thrust', 'The take-off / go-around position of the lever. It is the one you use to go around.']),
  term('n1', ['N1', 'La velocidad de giro de la parte delantera del motor, en porcentaje. Indica cuánto empuja.'], ['N1', 'How fast the front part of the engine turns, in per cent. It shows how hard the engine is pushing.']),
  // ---- configuration and braking
  term('flaps', ['Flaps', 'Partes del ala que se extienden para volar más despacio. Se aterriza con FULL o con 3.'], ['Flaps', 'Parts of the wing that extend so that you can fly more slowly. You land with FULL or 3.']),
  term('gear', ['Tren de aterrizaje', 'Las ruedas y sus patas: dos principales bajo las alas y una delantera. Aquí tarda unos 10 segundos en bajar.'],
    ['Landing gear', 'The wheels and their legs: two main ones under the wings and one at the nose. Here it takes about 10 seconds to come down.']),
  term('spoilers', ['Spoilers o aerofrenos de tierra', 'Placas que se levantan sobre las alas al tocar. Quitan sustentación y dejan el peso en las ruedas, que así frenan mejor.'],
    ['Ground spoilers', 'Panels that rise on top of the wings at touchdown. They remove lift and put the weight on the wheels, which then brake better.']),
  term('autobrake', ['Freno automático', 'Frena las ruedas después de tocar con una intensidad elegida antes: LO, suave, o MED, media. Si pisas los frenos, se desconecta.'],
    ['Autobrake', 'Brakes the wheels after touchdown at a strength chosen beforehand: LO, gentle, or MED, medium. It disconnects if you press the brakes.']),
  term('reverse', ['Reversa', 'Desvía el aire de los motores hacia delante para ayudar a frenar. Solo funciona en tierra.'], ['Reverse thrust', 'Turns the engine air forwards to help you stop. It only works on the ground.']),
  // ---- the touchdown
  term('flare', ['Recogida', 'Levantar un poco el morro en los últimos metros para frenar el descenso antes de tocar.'], ['Flare', 'Raising the nose a little over the last few metres to slow the descent before you touch.']),
  term('touchdown', ['Toma', 'El momento en que las ruedas tocan la pista. Primero, las principales.'], ['Touchdown', 'The moment the wheels touch the runway. The main ones go first.']),
  term('groundEffect', ['Efecto suelo', 'Cerca de la pista el ala sustenta un poco más. Ayuda a posarse, pero también a flotar si llegas rápido.'],
    ['Ground effect', 'Close to the runway the wing produces a little more lift. It cushions the landing, but it also makes you float if you arrive fast.']),
  term('float', ['Flotar', 'Seguir volando a ras de pista sin llegar a tocar. Gasta la pista que hace falta para frenar.'], ['Float', 'Flying on just above the runway without touching. It uses up the runway you need for braking.']),
  term('balloon', ['Globo', 'Volver a subir durante la recogida por tirar demasiado.'], ['Balloon', 'Climbing again during the flare because you pulled too much.']),
  term('bounce', ['Bote', 'Volver al aire después de tocar.'], ['Bounce', 'Going back into the air after touching.']),
  term('tailStrike', ['Golpe de cola', 'La cola toca la pista porque el morro está demasiado alto.'], ['Tail strike', 'The tail touches the runway because the nose is too high.']),
  term('load', ['Factor de carga (g)', 'Cuántas veces sientes tu propio peso. En vuelo recto es 1; al tocar aumenta un instante.'], ['Load factor (g)', 'How many times your own weight you feel. In straight flight it is 1; at touchdown it rises for a moment.']),
  term('rollout', ['Rodaje de aterrizaje', 'El recorrido por la pista desde la toma hasta frenar.'], ['Landing roll', 'The run along the runway from touchdown until you have slowed down.']),
  term('overrun', ['Salida por el final', 'Llegar al final de la pista sin haberse detenido.'], ['Overrun', 'Reaching the end of the runway without having stopped.']),
  // ---- wind
  term('headwind', ['Viento de cara', 'El que viene de frente. Reduce la velocidad sobre la pista y acorta la frenada.'], ['Headwind', 'Wind from ahead. It lowers your speed over the runway and shortens the stop.']),
  term('crosswind', ['Viento cruzado', 'El que viene de lado y empuja el avión fuera del centro.'], ['Crosswind', 'Wind from the side, which pushes the aircraft off the centre line.']),
  term('crab', ['Vuelo en cangrejo', 'Volar con el morro girado hacia el viento para avanzar recto hacia la pista.'], ['Crab', 'Flying with the nose turned into the wind so that you move straight towards the runway.']),
  term('decrab', ['Alinear el morro (decrab)', 'Girar el morro con los pedales, justo antes de tocar, hasta que apunte a lo largo de la pista.'], ['Decrab', 'Swinging the nose with the pedals, just before touchdown, until it points along the runway.']),
  term('drift', ['Deriva', 'El desplazamiento hacia un lado que causa el viento.'], ['Drift', 'The sideways movement caused by the wind.']),
  // ---- displays and radio
  term('pfd', ['PFD — Pantalla principal de vuelo', 'La pantalla con el horizonte, la velocidad, la altitud y los rombos de la aproximación.'], ['PFD — Primary flight display', 'The screen with the horizon, the speed, the altitude and the approach diamonds.']),
  term('nd', ['ND — Pantalla de navegación', 'La pantalla con el rumbo y la posición respecto a la ruta.'], ['ND — Navigation display', 'The screen with the heading and your position along the route.']),
  term('atc', ['ATC — Control de tráfico aéreo', 'Quien da la autorización para aterrizar por radio. El piloto la repite para confirmar que la ha entendido.'],
    ['ATC — Air traffic control', 'Whoever clears you to land by radio. The pilot reads the clearance back to confirm it.']),
];

export const TERM_BY_ID = new Map(GLOSSARY.map((g) => [g.id, g]));
