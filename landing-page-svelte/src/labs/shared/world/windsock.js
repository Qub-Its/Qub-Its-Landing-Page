// The windsock beside a runway (pure): where it stands and which way it points. Drawn by three/windsock.js and by the
// windshield of the C172.
/** Metres past the threshold, right of the centre line, up the pole and along the sock; bigger than a real one, to be read from the threshold. */
export const WINDSOCK = { along: 210, cross: 34, pole: 8, length: 7, stripes: 5 };
/** Wind that holds it out straight, kt. */
const FULL_KT = 15;

/**
 * Unit vector from the pole to the tip: away from where the wind comes from, and hanging down when there is little of it.
 * @param {{ dir: number, kt: number }} wind @param {number} [ref] heading the axes are measured from, deg
 * @returns {[number, number, number]} right of that heading, along it, up (east, north, up when it is 0)
 */
export function sockVector(wind, ref = 0) {
  const lift = Math.min(1, Math.max(0, wind.kt / FULL_KT)), down = (1 - lift) * 85 * (Math.PI / 180), to = ((wind.dir + 180 - ref) * Math.PI) / 180;
  return [Math.sin(to) * Math.cos(down), Math.cos(to) * Math.cos(down), -Math.sin(down)];
}
