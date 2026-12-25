// A turning propeller as the eye sees it: the blades smeared over the angle that they cover in one picture, from still
// blades to a thin disc, in a single square. Takes THREE as a parameter (needs DoubleSide, Mesh, PlaneGeometry, ShaderMaterial).

const VERT = 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG = `
uniform float uR, uSpin, uSmear, uSlow;
varying vec2 vAt;
const float PI = 3.14159265;
void main() {
  float r = length(vAt), k = r / uR;
  if (k > 1.0) discard;
  // Half width of a blade: narrow at the root, widest beyond the middle, round at the tip.
  float w = uR * 0.074 * smoothstep(0.05, 0.42, k) * (1.0 - 0.35 * smoothstep(0.6, 1.0, k)) * sqrt(max(0.0, 1.0 - pow(k, 14.0))) + uR * 0.02;
  float hb = w / max(r, 0.01), a = atan(vAt.y, vAt.x), d = mod(a - uSpin + 0.5 * PI, PI) - 0.5 * PI, s = max(uSmear, 0.004);
  float cover = clamp((min(d + s, hb) - max(d - s, -hb)) / (2.0 * s), 0.0, 1.0);
  float edge = 1.0 - smoothstep(1.0 - 1.5 * fwidth(k), 1.0, k);
  // At speed the eye still finds two pale lobes that drift.
  float lobes = 1.0 + 0.35 * cos(2.0 * (a - uSlow)) * smoothstep(0.6, 1.5, s);
  vec3 c = mix(vec3(0.030, 0.034, 0.038), vec3(0.80, 0.78, 0.70), smoothstep(0.93, 0.945, k));
  gl_FragColor = vec4(c, min(0.92, cover * lobes) * edge);
  #include <colorspace_fragment>
}`;

/** In the plane z = 0, turning clockwise as the pilot sees it. @param {any} THREE @param {{ radius: number }} o */
export function buildPropeller(THREE, { radius }) {
  const u = { uR: { value: radius }, uSpin: { value: 0 }, uSmear: { value: 0 }, uSlow: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  mesh.name = 'propeller';
  return {
    mesh,
    /** @param {number} rpm @param {number} dt s since the last picture; 0 = still picture */
    turn(rpm, dt) {
      const w = (Math.max(0, rpm) * 2 * Math.PI) / 60;
      // The lobes drift: what is left of the real speed in pictures taken 60 times a second.
      u.uSpin.value = (u.uSpin.value - w * dt) % (2 * Math.PI); u.uSlow.value = (u.uSlow.value - (2.2 + rpm * 0.0016) * dt) % (2 * Math.PI);
      u.uSmear.value = Math.min(Math.PI / 2, w / 120); // half of the angle covered in 1/60 s
    },
  };
}
