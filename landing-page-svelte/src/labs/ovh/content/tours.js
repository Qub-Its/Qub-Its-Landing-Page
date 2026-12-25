// Guided tours of the overhead (pure data). A step is done when the visitor has made its moves and its lights are as it says.
// scripts/check-overhead-page.mjs plays every step.

/** @typedef {{ es: string, en: string }} L10n */
/** @typedef {{ show: string, do?: [string, string][], lit?: string[], out?: string[], ctx?: Partial<import('../../shared/overhead737/systems.js').Context>, say: L10n }} Step
 *   show = item in the middle of the picture; do = moves that it asks for; lit, out = lights that must be on or off afterwards; ctx = what changes around the aircraft as it begins */
/** @typedef {{ id: string, name: L10n, about: L10n, from: import('../../shared/overhead737/systems.js').Preset, steps: Step[] }} Tour */

const t = (/** @type {string} */ es, /** @type {string} */ en) => ({ es, en });
/** @param {string} show @param {L10n} say @param {[string, string][]} [moves] @param {Partial<Step>} [more] @returns {Step} */
const step = (show, say, moves, more = {}) => ({ show, say, ...(moves ? { do: moves } : {}), ...more });

/** @type {Tour[]} */
export const TOURS = [
  { id: 'colours', name: t('Los colores de las luces', 'The colours of the lights'), about: t('Qué te dice cada color antes de leer el nombre.', 'What each colour tells you before you read the name.'), from: 'takeoff', steps: [
    step('winOnLF', t('Listo para despegar, el panel está casi oscuro. Quedan luces verdes: algo trabaja y está bien.', 'Ready for takeoff, the panel is almost dark. Some green lights remain: something is working and all is well.')),
    step('pump1A', t('Ámbar pide atención. Apaga la bomba 1 AFT y mira su luz.', 'Amber asks for attention. Turn off the 1 AFT pump and look at its light.'), [['pump1A', 'OFF']], { lit: ['low1A'] }),
    step('xfeed', t('Azul informa. Abre CROSS FEED: brilla mientras la válvula se mueve y queda tenue al terminar.', 'Blue informs. Open CROSS FEED: it is bright while the valve moves and dim when it finishes.'), [['xfeed', 'OPEN']], { lit: ['xfeedLight'] }),
    step('xfeed', t('Deja todo como estaba. La costumbre del panel es esa: si está oscuro, no hay nada que atender.', 'Put everything back. That is the idea of the panel: if it is dark, nothing needs you.'), [['pump1A', 'ON'], ['xfeed', 'CLOSED']], { out: ['low1A', 'xfeedLight'] }),
  ] },
  { id: 'electrical', name: t('Electricidad', 'Electrical'), about: t('De la batería a los dos generadores.', 'From the battery to both generators.'), from: 'cold', steps: [
    step('bat', t('El avión está apagado. Abre la tapa de BAT y ponlo en ON.', 'The aircraft is off. Open the BAT guard and set it to ON.'), [['bat', 'ON']], { lit: ['batDis'] }),
    step('gpAvail', t('La luz azul dice que hay un equipo de tierra conectado. Todavía no se usa.', 'The blue light says that a ground unit is connected. It is not in use yet.')),
    step('gp', t('Lleva GRD PWR a ON. Vuelve solo al centro, pero ya alimenta las dos barras: se apagan TRANSFER BUS OFF y BAT DISCHARGE.', 'Set GRD PWR to ON. It returns to the centre, but both buses are now fed: TRANSFER BUS OFF and BAT DISCHARGE go out.'), [['gp', 'ON']], { out: ['xferOff1', 'xferOff2', 'batDis'] }),
    step('apu', t('Arranca el APU: llévalo a START y suéltalo. LOW OIL PRESSURE se enciende mientras arranca.', 'Start the APU: take it to START and let go. LOW OIL PRESSURE comes on while it starts.'), [['apu', 'START']], { lit: ['apuGenOff'], out: ['apuOil'] }),
    step('apuGenL', t('La luz azul APU GEN OFF BUS indica que está listo. Conéctalo a los dos lados con sus dos interruptores.', 'The blue APU GEN OFF BUS light shows that it is ready. Connect it to both sides with its two switches.'), [['apuGenL', 'ON'], ['apuGenR', 'ON']], { out: ['apuGenOff', 'srcOff1', 'srcOff2'] }),
    step('busTrans', t('BUS TRANSFER en AUTO permite que un lado alimente al otro. Por eso va siempre bajo su tapa.', 'BUS TRANSFER in AUTO lets one side feed the other. That is why it always stays under its guard.')),
  ] },
  { id: 'fuel', name: t('Combustible', 'Fuel'), about: t('Seis bombas y una válvula que une los dos lados.', 'Six pumps and a valve that joins both sides.'), from: 'takeoff', steps: [
    step('pump1F', t('Cada tanque de ala tiene dos bombas. Apaga las dos del tanque 1.', 'Each wing tank has two pumps. Turn off both in tank 1.'), [['pump1A', 'OFF'], ['pump1F', 'OFF']], { lit: ['low1A', 'low1F'] }),
    step('xfeed', t('Abre CROSS FEED para alimentar los dos motores desde el tanque 2.', 'Open CROSS FEED to feed both engines from tank 2.'), [['xfeed', 'OPEN']], { lit: ['xfeedLight'] }),
    step('pump1F', t('Enciende las bombas del tanque 1 y cierra la válvula.', 'Turn the tank 1 pumps on again and close the valve.'), [['pump1A', 'ON'], ['pump1F', 'ON'], ['xfeed', 'CLOSED']], { out: ['low1A', 'low1F', 'xfeedLight'] }),
    step('ctrL', t('El tanque central va vacío en este vuelo. Enciende CTR L: LOW PRESSURE avisa de que no hay combustible.', 'The centre tank is empty on this flight. Turn on CTR L: LOW PRESSURE warns that there is no fuel.'), [['ctrL', 'ON']], { lit: ['ctrLowL'] }),
    step('ctrL', t('Apágala. En las bombas centrales la luz solo vigila cuando están encendidas.', 'Turn it off. For the centre pumps the light only watches while they are on.'), [['ctrL', 'OFF']], { out: ['ctrLowL'] }),
  ] },
  { id: 'hydraulics', name: t('Hidráulica y mandos', 'Hydraulics and controls'), about: t('Quién mueve los mandos, y quién los mueve si falla.', 'What moves the controls, and what moves them if it fails.'), from: 'takeoff', steps: [
    step('hydE1', t('El sistema A tiene dos bombas: ENG 1 y ELEC 2. Apaga ENG 1: los mandos siguen con la eléctrica.', 'System A has two pumps: ENG 1 and ELEC 2. Turn off ENG 1: the controls stay on the electric one.'), [['hydE1', 'OFF']], { lit: ['hydE1Low'], out: ['fltLowA'] }),
    step('hydL2', t('Apaga también ELEC 2. Ahora sí falta presión en FLT CONTROL A.', 'Turn off ELEC 2 as well. Now FLT CONTROL A has no pressure.'), [['hydL2', 'OFF']], { lit: ['fltLowA'] }),
    step('fltA', t('Abre la tapa de FLT CONTROL A y ponlo en STBY RUD. La bomba de reserva mueve el timón y LOW PRESSURE se apaga.', 'Open the FLT CONTROL A guard and set STBY RUD. The standby pump moves the rudder and LOW PRESSURE goes out.'), [['fltA', 'STBY RUD']], { lit: ['stbyRud'], out: ['fltLowA'] }),
    step('fltA', t('Enciende las dos bombas y devuelve FLT CONTROL A a ON.', 'Turn both pumps on and return FLT CONTROL A to ON.'), [['hydE1', 'ON'], ['hydL2', 'ON'], ['fltA', 'ON']], { out: ['stbyRud', 'fltLowA', 'hydE1Low'] }),
  ] },
  { id: 'air', name: t('Aire y presurización', 'Air and pressurisation'), about: t('De dónde sale el aire de la cabina.', 'Where the cabin air comes from.'), from: 'takeoff', steps: [
    step('duct', t('Las dos agujas marcan casi lo mismo: cada motor da aire a su lado.', 'Both needles read about the same: each engine gives air to its side.')),
    step('bleed1', t('Apaga BLEED 1. La válvula de aislamiento, en AUTO, se abre sola y el lado 2 alimenta a los dos.', 'Turn off BLEED 1. The isolation valve, in AUTO, opens by itself and side 2 feeds both.'), [['bleed1', 'OFF']]),
    step('iso', t('Pon ISOLATION VALVE en CLOSE y mira la aguja L: se queda sin presión.', 'Set ISOLATION VALVE to CLOSE and watch the L needle: it loses its pressure.'), [['iso', 'CLOSE']]),
    step('bleed1', t('Vuelve a dejarlo normal: BLEED 1 en ON y la válvula en AUTO.', 'Back to normal: BLEED 1 to ON and the valve to AUTO.'), [['bleed1', 'ON'], ['iso', 'AUTO']]),
    step('fltAlt', t('FLT ALT y LAND ALT se ponen antes de despegar. Con ellas la presurización trabaja sola.', 'FLT ALT and LAND ALT are set before takeoff. With them the pressurisation works by itself.')),
    step('hornCut', t('Pulsa ALT HORN CUTOUT para oír la bocina de altitud de cabina, y púlsalo otra vez para callarla.', 'Press ALT HORN CUTOUT to hear the cabin altitude horn, and press it again to silence it.')),
  ] },
  { id: 'ice', name: t('Hielo y ventanas', 'Ice and windows'), about: t('Lo que mantiene calientes ventanas, sondas, motores y alas.', 'What keeps windows, probes, engines and wings warm.'), from: 'beforeStart', steps: [
    step('probeA', t('Sin calor, el hielo puede tapar las sondas y dar velocidades falsas. Enciende PROBE HEAT A y B.', 'Without heat, ice can block the probes and give false speeds. Turn on PROBE HEAT A and B.'), [['probeA', 'ON'], ['probeB', 'ON']], { out: ['prA0', 'prB0'] }),
    step('engAi1', t('Enciende el antihielo de los dos motores. COWL VALVE aparece un momento mientras la válvula se mueve.', 'Turn on both engine anti-ice switches. COWL VALVE appears for a moment while the valve moves.'), [['engAi1', 'ON'], ['engAi2', 'ON']], { out: ['cowl1', 'cowl2'] }),
    step('winTest', t('Lleva TEST a OVHT: simula un exceso de calor y se encienden las luces OVERHEAT.', 'Take TEST to OVHT: it simulates an overheat and the OVERHEAT lights come on.'), [['winTest', 'OVHT']]),
    step('wingIce', t('El antihielo del ala usa mucho aire de los motores. En tierra se corta con empuje de despegue.', 'Wing anti-ice uses a lot of engine air. On the ground it is cut off at takeoff thrust.')),
  ] },
  { id: 'aft', name: t('Panel trasero', 'Aft panel'), about: t('Posición, oxígeno, avisos y mantenimiento.', 'Position, oxygen, warnings and maintenance.'), from: 'takeoff', steps: [
    step('irsL', t('Las unidades inerciales van en NAV. Dan actitud, rumbo y posición a todo el avión.', 'The inertial units stay in NAV. They give attitude, heading and position to the whole aircraft.')),
    step('leTest', t('Mantén pulsado TEST: deben encenderse todas las luces de los dispositivos del borde de ataque.', 'Hold TEST: every light of the leading edge devices should come on.'), [['leTest', 'in']]),
    step('passOxy', t('Bajo la tapa roja está el oxígeno de los pasajeros. Las máscaras no se pueden recoger en vuelo.', 'Under the red guard is the passenger oxygen. The masks cannot be put back in flight.')),
    step('mach1', t('Pulsa MACH TEST 1 para reconocer el aviso de exceso de velocidad.', 'Press MACH TEST 1 to learn the sound of the overspeed warning.'), [['mach1', 'in']]),
    step('stall1', t('Pulsa STALL TEST 1: es el vibrador que avisa cerca de la pérdida.', 'Press STALL TEST 1: it is the shaker that warns near the stall.'), [['stall1', 'in']]),
  ] },
  { id: 'flow', name: t('De apagado a listo para despegar', 'From cold to ready for takeoff'), about: t('La secuencia completa, resumida. En un vuelo real manda la lista de tu compañía.', 'The whole sequence, shortened. On a real flight your airline’s checklist rules.'), from: 'cold', steps: [
    step('bat', t('Batería en ON, bajo su tapa.', 'Battery ON, under its guard.'), [['bat', 'ON']]),
    step('gp', t('Conecta la corriente de tierra.', 'Connect the ground power.'), [['gp', 'ON']], { out: ['batDis', 'xferOff1'] }),
    step('irsL', t('Las dos unidades inerciales a NAV. Empiezan a alinearse: el avión no se debe mover.', 'Both inertial units to NAV. They start aligning: the aircraft must not move.'), [['irsL', 'NAV'], ['irsR', 'NAV']], { out: ['alignL', 'alignR'] }),
    step('emer', t('Luces de emergencia a ARMED y amortiguador de guiñada a ON.', 'Emergency lights to ARMED and yaw damper ON.'), [['emer', 'ARMED'], ['yaw', 'ON']], { out: ['notArmed'] }),
    step('winLF', t('Calefacción de las cuatro ventanas.', 'Heat on the four windows.'), [['winLS', 'ON'], ['winLF', 'ON'], ['winRF', 'ON'], ['winRS', 'ON']], { lit: ['winOnLF'] }),
    step('chime', t('Los dos letreros de la cabina de pasajeros a ON.', 'Both passenger cabin signs ON.'), [['chime', 'ON'], ['belts', 'ON']]),
    step('apu', t('Arranca el APU.', 'Start the APU.'), [['apu', 'START']], { lit: ['apuGenOff'] }),
    step('apuGenL', t('Pasa los dos lados al generador del APU.', 'Move both sides to the APU generator.'), [['apuGenL', 'ON'], ['apuGenR', 'ON']], { out: ['srcOff1', 'srcOff2'] }),
    step('pump1F', t('Las cuatro bombas de los tanques de ala.', 'The four wing tank pumps.'), [['pump1A', 'ON'], ['pump1F', 'ON'], ['pump2F', 'ON'], ['pump2A', 'ON']], { out: ['low1A', 'low2A'] }),
    step('hydL1', t('Las cuatro bombas hidráulicas. Las de motor seguirán con su luz hasta arrancar.', 'The four hydraulic pumps. The engine ones keep their light until the start.'), [['hydE1', 'ON'], ['hydL2', 'ON'], ['hydL1', 'ON'], ['hydE2', 'ON']], { out: ['hydL1Low', 'fltLowA'] }),
    step('beacon', t('Luz anticolisión: avisa de que vas a arrancar.', 'Anti-collision light: it warns that you are about to start.'), [['beacon', 'ON']]),
    step('apuBleed', t('Aire para arrancar: los tres BLEED en ON, aislamiento en OPEN y los PACK apagados, como están.', 'Air for the start: all three BLEEDs ON, isolation OPEN and the PACKs off, as they are.'), [['apuBleed', 'ON'], ['bleed1', 'ON'], ['bleed2', 'ON'], ['iso', 'OPEN']]),
    step('start2', t('Motor 2 a GRD. Al arrancar, el selector vuelve solo.', 'Engine 2 to GRD. Once it starts, the selector returns by itself.'), [['start2', 'GRD']], { out: ['drive2'] }),
    step('start1', t('Motor 1 a GRD.', 'Engine 1 to GRD.'), [['start1', 'GRD']], { out: ['drive1'] }),
    step('gen1', t('Conecta los dos generadores de los motores.', 'Connect both engine generators.'), [['gen1', 'ON'], ['gen2', 'ON']], { out: ['genOff1', 'genOff2'] }),
    step('probeA', t('Calefacción de las sondas.', 'Probe heat.'), [['probeA', 'ON'], ['probeB', 'ON']], { out: ['prA0', 'prB0'] }),
    step('packL', t('Aire de cabina: los dos PACK en AUTO y la válvula de aislamiento en AUTO.', 'Cabin air: both PACKs to AUTO and the isolation valve to AUTO.'), [['packL', 'AUTO'], ['packR', 'AUTO'], ['iso', 'AUTO']]),
    step('apuBleed', t('Ya no hace falta el APU: cierra su aire y apágalo.', 'The APU is no longer needed: close its air and turn it off.'), [['apuBleed', 'OFF'], ['apu', 'OFF']], { out: ['dualBleed', 'apuGenOff'] }),
    step('fltAlt', t('Comprueba las altitudes de crucero y destino. En la práctica se ponen con tu plan de vuelo.', 'Check the cruise and landing altitudes. In practice they come from your flight plan.')),
    step('start1', t('Al entrar en pista: encendido de los dos motores en CONT, luces de aterrizaje y destellos.', 'Entering the runway: both engine starts to CONT, landing lights and strobes.'), [['start1', 'CONT'], ['start2', 'CONT'], ['landL', 'ON'], ['landR', 'ON'], ['position', 'STROBE & STEADY']], { ctx: { groundPower: false, flaps: 5 } }),
    step('low1A', t('Repasa el panel: no debe quedar ninguna luz ámbar ni azul. Listo para despegar.', 'Look over the panel: no amber or blue light should remain. Ready for takeoff.')),
  ] },
];

/** Whether a step is complete. @param {Step} step @param {Set<string>} made moves of this step already made, as "id=position" @param {import('../../shared/overhead737/systems.js').Overhead} s @param {Record<string, string>} lights */
export const stepDone = (step, made, s, lights) => (step.do ?? []).every(([id, to]) => s.sw[id] === to || made.has(`${id}=${to}`)) && (step.lit ?? []).every((id) => lights[id] !== 'off') && (step.out ?? []).every((id) => lights[id] === 'off');
