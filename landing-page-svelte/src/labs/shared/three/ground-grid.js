// Ground with an anti-aliased grid for the labs' 3D views. GridHelper lines alias into moiré bands near the
// horizon; here the lines are drawn in the fragment shader, thinned by their screen-space footprint and faded
// with distance; the plane is large enough for its edge to stay inside the haze. Takes THREE as a parameter (needs Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2).

const VERT = `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = `
uniform vec3 uBase, uLine, uFog;
uniform vec2 uOffset;
uniform float uCell, uFadeNear, uFadeFar, uFogNear, uFogFar;
varying vec3 vWorld;
void main() {
  vec2 c = (vWorld.xz + uOffset) / uCell;
  vec2 w = fwidth(c);
  vec2 g = abs(fract(c - 0.5) - 0.5) / max(w, vec2(1e-6));
  float line = 1.0 - min(min(g.x, g.y), 1.0);
  // Distance over the ground, not to the eye: from high up the ground below stays clear and only the horizon hazes.
  float d = distance(vWorld.xz, cameraPosition.xz);
  // Lines vanish before a cell gets smaller than about two pixels, and with distance.
  line *= 1.0 - smoothstep(0.25, 0.5, max(w.x, w.y));
  line *= 1.0 - smoothstep(uFadeNear, uFadeFar, d);
  vec3 col = mix(uBase, uLine, line * 0.85);
  gl_FragColor = vec4(mix(col, uFog, smoothstep(uFogNear, uFogFar, d)), 1.0);
  #include <colorspace_fragment>
}`;

/**
 * @param {any} THREE
 * @param {{size?: number, cell?: number, base?: number, line?: number, fog?: number, fadeNear?: number, fadeFar?: number, fogNear?: number, fogFar?: number}} [o]
 * @returns {any} a horizontal Mesh; `mesh.userData.offset` (Vector2, metres) scrolls the grid
 */
export function buildGroundGrid(THREE, { size = 40000, cell = 50, base = 0x8b5a2b, line = 0xc9a26b, fog = 0x9fc3e0, fadeNear = 500, fadeFar = 1800, fogNear = 600, fogFar = 2200 } = {}) {
  const offset = new THREE.Vector2();
  const material = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uBase: { value: new THREE.Color(base) }, uLine: { value: new THREE.Color(line) }, uFog: { value: new THREE.Color(fog) },
      uOffset: { value: offset }, uCell: { value: cell },
      uFadeNear: { value: fadeNear }, uFadeFar: { value: fadeFar }, uFogNear: { value: fogNear }, uFogFar: { value: fogFar },
    },
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  mesh.name = 'groundGrid';
  mesh.rotation.x = -Math.PI / 2;
  mesh.userData.offset = offset;
  return mesh;
}
