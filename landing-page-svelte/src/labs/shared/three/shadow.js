// Shadow of an aircraft on level ground: its outline seen from above, moved away from the sun by the height. Takes THREE as
// a parameter (needs Mesh, MeshBasicMaterial, Shape, ShapeGeometry, Vector2). World axes: x east, y up, −z north.
const RAD = Math.PI / 180;

/** @param {any} THREE @param {number[][]} half right half of the outline from the nose to the tail: [right, forward], m @param {number[]} sun direction towards the sun @param {number} [rest] height of the wing and body above the ground at rest, m */
export function buildShadow(THREE, half, sun, rest = 0) {
  const outline = new THREE.Shape([...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => new THREE.Vector2(x, y)));
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(outline), new THREE.MeshBasicMaterial({ color: 0x05080a, transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
  mesh.name = 'shadow'; mesh.rotation.order = 'YXZ'; mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 1; mesh.frustumCulled = false;
  return {
    mesh,
    /** @param {number} x east @param {number} y north @param {number} h height above its place at rest, m @param {number} hdg deg @param {number} [bank] deg: a banked wing covers less ground @param {number} [pitch] deg: so does a steep body */
    set(x, y, h, hdg, bank = 0, pitch = 0) {
      const drop = (Math.max(0, h) + rest) / sun[1], fade = Math.max(0, 1 - h / 320);
      mesh.visible = fade > 0; mesh.position.set(x - sun[0] * drop, 0.03, -y - sun[2] * drop); mesh.rotation.y = -hdg * RAD; mesh.scale.x = Math.max(0.3, Math.cos(bank * RAD)); mesh.scale.y = Math.max(0.3, Math.cos(pitch * RAD)); mesh.material.opacity = 0.42 * fade;
    },
  };
}
