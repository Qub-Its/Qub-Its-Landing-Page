// Glossary of the C172 simulator. Each entry: id, aliases found in running text (`a`), name (`n`) and definition (`d`) in
// ES/EN. glossHtml() turns the first mention of every term into a tooltip button, as in the other trainers.

/** @typedef {{ id: string, a: string[], n: {es: string, en: string}, d: {es: string, en: string} }} Term */

/** @type {Term[]} */
export const GLOSSARY = [
  { id: 'ias', a: ['IAS'], n: { es: 'IAS — Velocidad indicada', en: 'IAS — Indicated airspeed' },
    d: { es: 'La velocidad que marca el anemómetro. Es la que cuenta para la sustentación y la pérdida.', en: 'The speed shown by the airspeed indicator. It is the one that matters for lift and the stall.' } },
  { id: 'tas', a: ['TAS'], n: { es: 'TAS — Velocidad verdadera', en: 'TAS — True airspeed' },
    d: { es: 'La velocidad real respecto al aire. A más altitud, mayor que la indicada: alrededor de un 2 % por cada 1000 ft.', en: 'The actual speed through the air. It exceeds the indicated speed by about 2 % for every 1,000 ft.' } },
  { id: 'gs', a: ['GS'], n: { es: 'GS — Velocidad respecto al suelo', en: 'GS — Ground speed' },
    d: { es: 'La velocidad verdadera más o menos el viento.', en: 'True airspeed plus or minus the wind.' } },
  { id: 'kt', a: ['nudos', 'knots'], n: { es: 'Nudo (kt)', en: 'Knot (kt)' },
    d: { es: 'Una milla náutica por hora: 1,85 km/h.', en: 'One nautical mile per hour: 1.85 km/h.' } },
  { id: 'msl', a: ['MSL'], n: { es: 'MSL — Sobre el nivel del mar', en: 'MSL — Above mean sea level' },
    d: { es: 'La referencia del altímetro. El campo Puerto Alba está a 45 ft MSL.', en: 'The reference of the altimeter. The field Puerto Alba is at 45 ft MSL.' } },
  { id: 'agl', a: ['AGL'], n: { es: 'AGL — Sobre el suelo', en: 'AGL — Above ground level' },
    d: { es: 'La altura sobre el terreno. El altímetro no la marca: hay que restar la elevación.', en: 'Height above the terrain. The altimeter does not show it: you subtract the elevation.' } },
  { id: 'qnh', a: ['QNH'], n: { es: 'QNH — Ajuste del altímetro', en: 'QNH — Altimeter setting' },
    d: { es: 'La presión a nivel del mar que se pone en la ventanilla para que el altímetro marque altitud.', en: 'The sea-level pressure you set in the window so that the altimeter reads altitude.' } },
  { id: 'inhg', a: ['inHg'], n: { es: 'inHg — Pulgadas de mercurio', en: 'inHg — Inches of mercury' },
    d: { es: 'Unidad de presión usada en América. 29.92 inHg equivalen a 1013 hPa.', en: 'The pressure unit used in the Americas. 29.92 inHg equals 1013 hPa.' } },
  { id: 'vs', a: ['ft/min'], n: { es: 'ft/min — Pies por minuto', en: 'ft/min — Feet per minute' },
    d: { es: 'La unidad del régimen de ascenso o descenso. 500 ft/min son 2,5 m/s.', en: 'The unit of the rate of climb or descent. 500 ft/min is 2.5 m/s.' } },
  { id: 'rpm', a: ['rpm'], n: { es: 'rpm — Revoluciones por minuto', en: 'rpm — Revolutions per minute' },
    d: { es: 'El giro del motor. Con hélice de paso fijo indica la potencia.', en: 'The speed of the engine. With a fixed-pitch propeller it indicates power.' } },
  { id: 'attitude', a: ['actitud', 'attitude'], n: { es: 'Actitud', en: 'Attitude' },
    d: { es: 'La posición del avión respecto al horizonte: cabeceo y alabeo.', en: 'The position of the aeroplane against the horizon: pitch and bank.' } },
  { id: 'pitch', a: ['cabeceo', 'pitch'], n: { es: 'Cabeceo — Pitch', en: 'Pitch' },
    d: { es: 'El ángulo del morro sobre el horizonte.', en: 'The angle of the nose above the horizon.' } },
  { id: 'bank', a: ['alabeo', 'bank'], n: { es: 'Alabeo — Bank', en: 'Bank' },
    d: { es: 'La inclinación lateral de las alas.', en: 'The sideways tilt of the wings.' } },
  { id: 'aoa', a: ['ángulo de ataque', 'angle of attack'], n: { es: 'Ángulo de ataque — AoA', en: 'Angle of attack — AoA' },
    d: { es: 'El ángulo entre el ala y el aire que le llega. La pérdida depende de él, no de la velocidad.', en: 'The angle between the wing and the air meeting it. The stall depends on it, not on speed.' } },
  { id: 'stall', a: ['pérdida', 'stall'], n: { es: 'Pérdida — Stall', en: 'Stall' },
    d: { es: 'El ala supera su ángulo de ataque máximo y deja de sustentar bien. Se sale bajando el morro.', en: 'The wing goes beyond its maximum angle of attack and no longer lifts well. You leave it by lowering the nose.' } },
  { id: 'trim', a: ['compensador', 'trim'], n: { es: 'Compensador — Trim', en: 'Trim' },
    d: { es: 'Ajuste que quita la fuerza en los cuernos y fija una velocidad.', en: 'An adjustment that takes the force off the yoke and sets a speed.' } },
  { id: 'flaps', a: ['flaps'], n: { es: 'Flaps', en: 'Flaps' },
    d: { es: 'Partes móviles del borde trasero del ala. Dan más sustentación y más resistencia para volar despacio.', en: 'Moving parts of the trailing edge of the wing. They give more lift and more drag to fly slowly.' } },
  { id: 'yoke', a: ['cuernos', 'yoke'], n: { es: 'Cuernos — Yoke', en: 'Yoke' },
    d: { es: 'El volante del avión: tirar y empujar para el cabeceo, girar para el alabeo.', en: 'The control wheel: pull and push for pitch, turn for roll.' } },
  { id: 'rudder', a: ['timón', 'pedales', 'rudder', 'pedals'], n: { es: 'Timón y pedales — Rudder', en: 'Rudder and pedals' },
    d: { es: 'Mueven el morro a los lados y mantienen la bola centrada.', en: 'They move the nose sideways and keep the ball centred.' } },
  { id: 'slip', a: ['resbale', 'slip'], n: { es: 'Resbale y derrape — Slip, skid', en: 'Slip and skid' },
    d: { es: 'Vuelo descoordinado: el avión va un poco de lado y la bola se descentra.', en: 'Uncoordinated flight: the aeroplane moves slightly sideways and the ball leaves the centre.' } },
  { id: 'crosswind', a: ['viento cruzado', 'crosswind'], n: { es: 'Viento cruzado — Crosswind', en: 'Crosswind' },
    d: { es: 'La parte del viento que sopla de lado a la pista. Empuja el avión fuera del eje.', en: 'The part of the wind that blows across the runway. It pushes the aeroplane off the centre line.' } },
  { id: 'crab', a: ['deriva', 'drift'], n: { es: 'Deriva — Drift', en: 'Drift' },
    d: { es: 'El ángulo entre el morro y la trayectoria sobre el suelo. Con viento cruzado se corrige apuntando el morro hacia él.', en: 'The angle between the nose and the path over the ground. In a crosswind you correct it by pointing the nose into the wind.' } },
  { id: 'std', a: ['viraje estándar', 'standard turn'], n: { es: 'Viraje estándar', en: 'Standard-rate turn' },
    d: { es: 'Un viraje de 3° por segundo: 360° en dos minutos.', en: 'A turn of 3° per second: 360° in two minutes.' } },
  { id: 'load', a: ['factor de carga', 'load factor'], n: { es: 'Factor de carga (g)', en: 'Load factor (g)' },
    d: { es: 'Cuántas veces su peso soportan las alas. En un viraje nivelado de 45° son 1,4 g.', en: 'How many times its weight the wings are holding. In a level 45° turn it is 1.4 g.' } },
  { id: 'vr', a: ['VR'], n: { es: 'VR — Velocidad de rotación', en: 'VR — Rotation speed' },
    d: { es: 'A la que se tira para despegar: 55 kt aquí.', en: 'The speed at which you pull to take off: 55 kt here.' } },
  { id: 'vx', a: ['VX'], n: { es: 'VX — Mejor ángulo de ascenso', en: 'VX — Best angle of climb' },
    d: { es: 'Gana la mayor altura en la menor distancia: 62 kt. Sirve para salvar un obstáculo.', en: 'Gains the most height in the least distance: 62 kt. Used to clear an obstacle.' } },
  { id: 'vy', a: ['VY'], n: { es: 'VY — Mejor régimen de ascenso', en: 'VY — Best rate of climb' },
    d: { es: 'Gana la mayor altura en el menor tiempo: 74 kt.', en: 'Gains the most height in the least time: 74 kt.' } },
  { id: 'va', a: ['VA'], n: { es: 'VA — Velocidad de maniobra', en: 'VA — Manoeuvring speed' },
    d: { es: 'Por debajo, el avión entra en pérdida antes de sobrecargar el ala: 105 kt con el peso máximo.', en: 'Below it the aeroplane stalls before overloading the wing: 105 kt at maximum weight.' } },
  { id: 'vfe', a: ['VFE'], n: { es: 'VFE — Máxima con flaps', en: 'VFE — Maximum with flaps' },
    d: { es: '110 kt con flaps 10° y 85 kt con 20° o 30°.', en: '110 kt with flaps 10° and 85 kt with 20° or 30°.' } },
  { id: 'vno', a: ['VNO'], n: { es: 'VNO — Máxima de crucero', en: 'VNO — Maximum cruising speed' },
    d: { es: 'El final del arco verde: 129 kt.', en: 'The end of the green arc: 129 kt.' } },
  { id: 'vne', a: ['VNE'], n: { es: 'VNE — Nunca superar', en: 'VNE — Never exceed' },
    d: { es: 'La línea roja: 163 kt.', en: 'The red line: 163 kt.' } },
  { id: 'vs0', a: ['VS0', 'VS1'], n: { es: 'VS0 / VS1 — Velocidades de pérdida', en: 'VS0 / VS1 — Stall speeds' },
    d: { es: '40 kt con flaps 30° (VS0) y 48 kt sin flaps (VS1).', en: '40 kt with flaps 30° (VS0) and 48 kt with flaps up (VS1).' } },
  { id: 'pattern', a: ['circuito', 'circuit', 'traffic pattern'], n: { es: 'Circuito de tránsito', en: 'Traffic circuit' },
    d: { es: 'El rectángulo alrededor de la pista: viento en cara, viento cruzado, viento en cola, base y final.', en: 'The rectangle around the runway: upwind, crosswind, downwind, base and final.' } },
  { id: 'downwind', a: ['viento en cola', 'downwind'], n: { es: 'Tramo de viento en cola', en: 'Downwind leg' },
    d: { es: 'Paralelo a la pista en sentido contrario al aterrizaje, a mil pies sobre el campo.', en: 'Parallel to the runway, opposite to the landing direction, a thousand feet above the field.' } },
  { id: 'final', a: ['final'], n: { es: 'Final', en: 'Final' },
    d: { es: 'El último tramo, alineado con la pista.', en: 'The last leg, lined up with the runway.' } },
  { id: 'flare', a: ['recogida', 'flare'], n: { es: 'Recogida — Flare', en: 'Flare' },
    d: { es: 'Subir el morro poco a poco justo antes de tocar, para reducir el descenso.', en: 'Raising the nose little by little just before touchdown, to reduce the sink.' } },
  { id: 'papi', a: ['senda', 'glidepath'], n: { es: 'Senda de aproximación', en: 'Glidepath' },
    d: { es: 'La trayectoria de 3° hacia la pista. Cuatro luces la marcan: dos blancas y dos rojas, en la senda.', en: 'The 3° path to the runway. Four lights mark it: two white and two red, on the path.' } },
  { id: 'goaround', a: ['irse al aire', 'go around'], n: { es: 'Irse al aire — Go-around', en: 'Go-around' },
    d: { es: 'Abandonar el aterrizaje: toda la potencia, morro arriba y flaps por pasos.', en: 'Giving up the landing: full power, nose up and flaps in stages.' } },
  { id: 'idle', a: ['ralentí', 'idle'], n: { es: 'Ralentí — Idle', en: 'Idle' },
    d: { es: 'La potencia mínima del motor.', en: 'The minimum power of the engine.' } },
  { id: 'scan', a: ['barrido', 'scan'], n: { es: 'Barrido — Scan', en: 'Scan' },
    d: { es: 'El recorrido ordenado de la vista por los instrumentos.', en: 'The orderly path of your eyes over the instruments.' } },
];

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const reEscape = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

const ALIASES = GLOSSARY.flatMap((g) => g.a.map((a) => [a, g.id])).sort((x, y) => y[0].length - x[0].length);
const ALIAS_ID = new Map(ALIASES);
// No letter or digit before, no letter after.
const TERM_RE = new RegExp(`(?<![\\p{L}\\p{N}])(${ALIASES.map(([a]) => reEscape(a)).join('|')})(?!\\p{L})`, 'gu');

export const TERM_BY_ID = new Map(GLOSSARY.map((g) => [g.id, g]));

/** Escapes text; `code` spans become <code>; first mention of each term becomes a tooltip button. */
export function glossHtml(text, lang) {
  void lang;
  const seen = new Set();
  return String(text).split('`').map((chunk, i) => {
    if (i % 2) return `<code>${esc(chunk)}</code>`;
    let out = '', last = 0;
    for (const m of chunk.matchAll(TERM_RE)) {
      const id = ALIAS_ID.get(m[1]);
      out += esc(chunk.slice(last, m.index));
      out += seen.has(id) ? esc(m[1]) : `<button type="button" class="term" data-term="${id}">${esc(m[1])}</button>`;
      seen.add(id);
      last = m.index + m[1].length;
    }
    return out + esc(chunk.slice(last));
  }).join('');
}
