// Every scene by its name, loaded in groups when a step asks for one.
/** @typedef {{ id: string, draw: (g: CanvasRenderingContext2D, W: number, H: number, s: any, t: number, env: { still: boolean, lang: string }) => void, labels: (s: any, lang: string, W: number, H: number) => { x: number, y: number, text: string, tone: string, side?: string, pick?: any }[], controls: any, ready?: () => Promise<any>, report?: (s: any) => any }} Scene */
const GROUPS = /** @type {[string[], () => Promise<any>][]} */ ([
  [['airfield'], () => import('./airfield.js')],
  [['atmos', 'parcel', 'gallery'], () => import('./section.js')],
  [['altimeter', 'density'], () => import('./altimeter.js')],
  [['pressure', 'breeze', 'mountain', 'front'], () => import('./winds.js')],
  [['cell', 'microburst', 'ice', 'fog', 'planb'], () => import('./hazards.js')],
  [['costarica', 'radar', 'sigmet', 'route', 'region'], () => import('./maps.js')],
]);
export const SCENE_IDS = GROUPS.flatMap(([ids]) => ids);
/** Fetch the code of every scene ahead of time. */
export const sceneLoaders = GROUPS.map(([, load]) => load);
/** @param {string} id @returns {Promise<Scene>} */
export async function loadScene(id) { const g = GROUPS.find(([ids]) => ids.includes(id)); if (!g) throw new Error(`Scene ${id}`); const m = await g[1](), s = /** @type {Scene} */ (Object.values(m).find((x) => /** @type {any} */ (x)?.id === id)); await s.ready?.(); return s; }
/** Drawings that stretch or shrink something on purpose say so. @type {Record<string, { es: string, en: string }>} */
export const NOTES = {
  airfield: { es: 'La manga de viento se dibuja más grande de lo que es.', en: 'The windsock is drawn larger than it is.' },
  atmos: { es: 'El avión y las montañas no están a escala.', en: 'The aeroplane and mountains are not to scale.' },
  parcel: { es: 'La burbuja y las nubes no están a escala.', en: 'The bubble and clouds are not to scale.' },
  gallery: { es: 'Alturas aproximadas; en el trópico las nubes altas suben más.', en: 'Approximate heights; high cloud goes higher in the tropics.' },
  altimeter: { es: 'El avión no está a escala. Regla de 30 ft por hPa.', en: 'The aeroplane is not to scale. Rule of 30 ft per hPa.' },
  density: { es: 'El avión se dibuja más grande que la pista. Cálculo simplificado.', en: 'The aeroplane is drawn larger than the runway. Simplified sum.' },
  pressure: { es: 'Hemisferio norte. Valores de ejemplo.', en: 'Northern hemisphere. Example values.' },
  breeze: { es: 'Las alturas están exageradas. Temperaturas de ejemplo.', en: 'Heights are exaggerated. Example temperatures.' },
  mountain: { es: 'Las alturas están exageradas y el avión no está a escala.', en: 'Heights are exaggerated and the aeroplane is not to scale.' },
  front: { es: 'La pendiente real es mucho más suave: decenas de millas por cada milla de altura.', en: 'The real slope is much gentler: tens of miles for each mile of height.' },
  cell: { es: 'Tiempos de una tormenta sencilla.', en: 'Times of a simple storm.' },
  microburst: { es: 'El avión y las alturas están exagerados. Valores de ejemplo.', en: 'The aeroplane and heights are exaggerated. Example values.' },
  ice: { es: 'El avión no está a escala. Los límites entre tipos de hielo son aproximados.', en: 'The aeroplane is not to scale. The limits between kinds of ice are approximate.' },
  fog: { es: 'Temperaturas de ejemplo para un valle.', en: 'Example temperatures for a valley.' },
  planb: { es: 'Terreno inventado, con las alturas exageradas.', en: 'Invented terrain, with exaggerated heights.' },
  costarica: { es: 'Lluvia: promedios del IMN. Nubes y viento: patrón típico, no un pronóstico.', en: 'Rain: IMN averages. Cloud and wind: typical pattern, not a forecast.' },
  radar: { es: 'Imágenes inventadas para el ejercicio.', en: 'Pictures invented for training.' },
  sigmet: { es: 'Aviso inventado para el ejercicio.', en: 'Warning invented for training.' },
  route: { es: 'Cessna 172S: 110 kt, 9 gal/h y 53 gal útiles. Números de ejercicio.', en: 'Cessna 172S: 110 kt, 9 gal/h and 53 usable gal. Training figures.' },
  region: { es: 'Carta inventada para el ejercicio.', en: 'Chart invented for training.' },
};
