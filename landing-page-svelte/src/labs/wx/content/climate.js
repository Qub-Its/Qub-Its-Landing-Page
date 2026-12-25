// Climate of four airports. Figures: Instituto Meteorológico Nacional of Costa Rica, aeronautical climatology of each airport
// (records from 2004-2005 to 2023-2024). `rain`: mean monthly rain in mm; `days`: days with rain, January to December.
export const CLIMATE = {
  MROC: { rain: [4.1, 6.2, 17.3, 126.3, 246, 273.6, 176, 227.3, 345.4, 328.1, 153.3, 32.8], days: [3, 2, 3, 11, 21, 22, 19, 22, 25, 26, 20, 8] },
  MRPV: { rain: [4.4, 10.2, 17.7, 102.5, 229.9, 207.8, 149.5, 219.1, 283.9, 295.4, 138, 20.4], days: [2, 2, 3, 12, 20, 23, 19, 22, 25, 25, 17, 6] },
  MRLB: { rain: [0.9, 0.5, 5.1, 49.6, 197, 233.2, 124.5, 204.1, 240.9, 333.8, 164.6, 12.7], days: [1, 1, 1, 4, 14, 19, 13, 18, 23, 23, 13, 3] },
  MRLM: { rain: [315.5, 197.3, 212.9, 243.8, 306.1, 261.6, 487.2, 241, 142.5, 149.8, 358.9, 359.7], days: [21, 18, 20, 19, 21, 21, 25, 19, 15, 18, 22, 24] },
};
export const MONTHS = { es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
/** Strength of the trade wind by month, 0..1: strong from December to March, with a second, smaller peak in July. */
export const TRADES = [1, 1, 0.95, 0.65, 0.35, 0.3, 0.5, 0.35, 0.15, 0.12, 0.45, 0.85];
