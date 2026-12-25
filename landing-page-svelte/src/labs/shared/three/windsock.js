// Procedural windsock: pole and striped sock. Takes THREE as a parameter; the origin is the foot of the pole, up +y.
import { sockVector, WINDSOCK } from '../world/windsock.js';

/** `set(wind, hdg)` turns it; −z of the group is the heading `hdg` (a runway group: its own heading; a north-up scene: 0). */
export function buildWindsock(THREE) {
  const { pole, length, stripes } = WINDSOCK, group = new THREE.Group(), sock = new THREE.Group();
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, pole, 8), new THREE.MeshStandardMaterial({ color: 0xd8dde0, roughness: 0.7 }));
  mast.position.y = pole / 2; sock.position.y = pole; group.add(mast, sock);
  const paint = [0xff6a1a, 0xf4f4f0].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide })), step = length / stripes;
  const radius = (/** @type {number} */ i) => 0.85 - (0.45 * i) / stripes;
  for (let i = 0; i < stripes; i++) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(radius(i + 1), radius(i), step, 12, 1, true), paint[i % 2]);
    ring.position.y = (i + 0.5) * step; sock.add(ring);
  }
  sock.name = 'sock';
  const up = new THREE.Vector3(0, 1, 0), to = new THREE.Vector3();
  let dir = NaN, kt = NaN;
  return {
    group,
    /** @param {{ dir: number, kt: number }} wind @param {number} [hdg] */
    set(wind, hdg = 0) {
      if (wind.dir === dir && wind.kt === kt) return;
      dir = wind.dir; kt = wind.kt;
      const [right, along, rise] = sockVector(wind, hdg);
      sock.quaternion.setFromUnitVectors(up, to.set(right, rise, -along));
    },
  };
}
