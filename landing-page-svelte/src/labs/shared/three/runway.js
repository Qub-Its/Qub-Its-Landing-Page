// Runway for the labs' 3D views: one quad with every marking drawn in the fragment shader, in runway metres. Each edge
// is box-filtered over the pixel's footprint, so stripes stay clean from kilometres away and nothing z-fights.
// Takes THREE as a parameter (needs BufferAttribute, BufferGeometry, Color, Mesh, ShaderMaterial, Vector2–4).
// Local frame: x = right of the centre line, −z = along the runway from the threshold, y up.

const VERT = `
attribute vec2 runway;
varying vec2 vR;
varying vec3 vWorld;
void main() {
  vR = runway;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = `
precision highp int;
uniform vec3 uAsphalt, uShoulder, uPaint, uFog;
uniform float uFogNear, uFogFar, uLength, uWidth, uStripes;
uniform vec4 uAim;      // at, len, width, offset
uniform vec4 uCentre;   // from, stripe, gap, half width
uniform vec3 uTdz[6];   // at, pairs, –
uniform vec2 uTdzSize;  // len, width
uniform vec2 uRubber;
uniform vec2 uDisplaced;  // paved metres before the threshold, and after the far threshold
uniform vec2 uDigits;   // at, height
uniform int uRows[21];
uniform int uCount;
varying vec2 vR;        // cross, along
varying vec3 vWorld;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// Share of the pixel [x − w/2, x + w/2] covered by [a, b].
float box(float x, float a, float b, float w) { return clamp((min(x + 0.5 * w, b) - max(x - 0.5 * w, a)) / w, 0.0, 1.0); }
// Same for stripes of length s repeated every p, starting at 0.
float stripes(float x, float s, float p, float w) {
  float a = (x - 0.5 * w) / p, b = (x + 0.5 * w) / p;
  float ia = floor(a) * s + min(fract(a) * p, s), ib = floor(b) * s + min(fract(b) * p, s);
  return clamp((ib - ia) / w, 0.0, 1.0);
}
float digit(vec2 q) { // q in cells of the 5 × 7 bitmap row across all digits, y up
  int cx = int(floor(q.x)), cy = int(floor(q.y));
  int d = cx / 7, col = cx - d * 7;
  if (q.x < 0.0 || cy < 0 || cy > 6 || d >= uCount || col > 4) return 0.0;
  return float((uRows[d * 7 + (6 - cy)] >> (4 - col)) & 1);
}
void main() {
  float x = vR.x, y = vR.y, ax = abs(x), wx = max(fwidth(x), 1e-4), wy = max(fwidth(y), 1e-4);
  float paved = box(y, -uDisplaced.x, uLength, wy), half_ = 0.5 * uWidth;
  float paint = 0.0;
  // Metres from the far threshold, which can be short of the end.
  float far_ = uLength - uDisplaced.y - y;
  // Threshold: stripes 1.8 m wide on both sides of the centre line, at both ends.
  float n = 0.5 * uStripes, pitch_ = (half_ - 3.0) / n;
  float bars = stripes(ax - 1.5, 0.55 * pitch_, pitch_, wx) * box(ax, 1.5, 1.5 + n * pitch_ - 0.4 * pitch_, wx);
  paint = max(paint, bars * (box(y, 6.0, 36.0, wy) + box(far_, 6.0, 36.0, wy)));
  // Centre line, stopping before the far threshold.
  float cl = stripes(y - uCentre.x, uCentre.y, uCentre.y + uCentre.z, wy) * box(y, uCentre.x, uLength - uDisplaced.y - uCentre.x, wy);
  paint = max(paint, cl * box(ax, -uCentre.w, uCentre.w, wx));
  // Side stripes and the threshold line.
  paint = max(paint, box(ax, half_ - 1.4, half_ - 0.5, wx) * paved);
  // Aiming point and touchdown zone, for both landing directions.
  paint = max(paint, box(ax, uAim.w, uAim.w + uAim.z, wx) * (box(y, uAim.x, uAim.x + uAim.y, wy) + box(far_, uAim.x, uAim.x + uAim.y, wy)));
  for (int i = 0; i < 6; i++) {
    if (uTdz[i].y < 0.5) continue;
    float along = box(y, uTdz[i].x, uTdz[i].x + uTdzSize.x, wy) + box(far_, uTdz[i].x, uTdz[i].x + uTdzSize.x, wy);
    paint = max(paint, along * stripes(ax - uAim.w, uTdzSize.y * 0.6, uTdzSize.y, wx) * box(ax, uAim.w, uAim.w + (uTdz[i].y - 0.4) * uTdzSize.y, wx));
  }
  // Before a displaced threshold: the threshold bar, and arrows on the centre line that point to it.
  for (int i = 0; i < 2; i++) {
    float before = i == 0 ? -y : -far_, room = i == 0 ? uDisplaced.x : uDisplaced.y;
    if (room < 1.0 || before < -5.0) continue;
    float at = mod(before - 20.0, 60.0), on = box(before, 20.0, room - 10.0, wy);
    float shaft = box(at, 12.0, 40.0, wy) * box(ax, 0.0, 0.45, wx), head = box(at, 0.0, 12.0, wy) * box(ax, at * 0.2 - 0.7, at * 0.2 + 0.2, wx);
    paint = max(paint, max(on * max(shaft, head), box(before, 0.0, 3.0, wy) * box(ax, 0.0, half_, wx)));
  }
  // Designation: 5 × 7 characters, cells twice as tall as wide, averaged over the pixel.
  float cellY = uDigits.y / 7.0, cellX = cellY * 0.5, total = float(uCount * 7 - 2) * cellX;
  float g = 0.0;
  for (int i = 0; i < 4; i++) for (int j = 0; j < 2; j++) {
    vec2 o = vec2((float(j) - 0.5) * 0.5 * wx, (float(i) - 1.5) * 0.25 * wy);
    g += digit(vec2((x + o.x + 0.5 * total) / cellX, (y + o.y - uDigits.x) / cellY));
  }
  paint = max(paint, g / 8.0);
  // Surface: patches along the pour lanes, grain up close, and rubber in the touchdown zone.
  float grain = noise(vR * vec2(1.3, 1.1)) * (1.0 - smoothstep(0.3, 1.5, max(wx, wy)));
  float patches_ = noise(vec2(floor(x / 7.5) * 3.1 + 40.0, y / 55.0)) * 0.6 + noise(vR / 23.0) * 0.4;
  vec3 col = uAsphalt * (0.88 + 0.2 * patches_ + 0.12 * (grain - 0.5));
  float lane = exp(-pow((ax - 3.8) / 2.6, 2.0)) + 0.35 * exp(-pow(ax / 7.0, 2.0));
  float zone = smoothstep(uRubber.x - 130.0, uRubber.x + 90.0, y) * (1.0 - smoothstep(uRubber.y - 150.0, uRubber.y + 350.0, y));
  float rubber = clamp(lane * zone * (0.6 + 0.35 * noise(vec2(x * 1.7, y / 40.0))), 0.0, 0.85);
  col = mix(col, uPaint * (0.86 + 0.14 * grain), clamp(paint, 0.0, 1.0));
  col = mix(col, vec3(0.022), rubber * 0.8);
  // Paved shoulders and the strips before the threshold and after the end.
  float body = box(ax, -half_, half_, wx) * paved;
  vec3 sh = uShoulder * (0.92 + 0.16 * noise(vR / 9.0));
  float chevron = 0.0;
  if (y < -uDisplaced.x) chevron = stripes(-y - uDisplaced.x - ax + 100.0, 1.6, 15.0, wx + wy) * box(ax, 0.0, half_ - 1.5, wx);
  sh = mix(sh, vec3(0.62, 0.45, 0.06), chevron * 0.75);
  col = mix(sh, col, body);
  float d = distance(vWorld.xz, cameraPosition.xz);
  gl_FragColor = vec4(mix(col, uFog, smoothstep(uFogNear, uFogFar, d)), 1.0);
  #include <colorspace_fragment>
}`;

// 5 × 7 bitmaps, one row per number, top first.
const GLYPHS = {
  0: [14, 17, 17, 17, 17, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 6, 8, 16, 31], 3: [14, 17, 1, 6, 1, 17, 14],
  4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [14, 16, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 4, 8, 8],
  8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 1, 14], L: [16, 16, 16, 16, 16, 16, 31], C: [14, 17, 16, 16, 16, 17, 14], R: [30, 17, 17, 30, 20, 18, 17],
};

/**
 * @param {any} THREE
 * @param {ReturnType<typeof import('../world/runway.js').runwayLayout>} layout
 * @param {{ fog?: number, fogNear?: number, fogFar?: number }} [o]
 * @returns {any} Mesh; place its origin on the threshold and turn it by −heading about y
 */
export function buildRunway(THREE, layout, { fog = 0x9fc3e0, fogNear = 2000, fogFar = 16000 } = {}) {
  const { near, far } = layout.displaced, BLAST = 60, SIDE = 7.5, w = layout.width / 2 + SIDE, a0 = -BLAST - near, a1 = layout.length + BLAST;
  const geo = new THREE.BufferGeometry();
  // Short segments: a triangle that reaches behind the camera is clipped, and a software rasteriser then shifts its
  // interpolated coordinates by up to a metre. At 10 m those triangles stay hidden under the glareshield.
  const N = Math.ceil((a1 - a0) / 10), pos = [], rw = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const a = a0 + ((a1 - a0) * i) / N;
    pos.push(-w, 0, -a, w, 0, -a); rw.push(-w, a, w, a);
    if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('runway', new THREE.BufferAttribute(new Float32Array(rw), 2));
  geo.setIndex(idx);
  const rows = new Int32Array(21);
  [...layout.designation.text].slice(0, 3).forEach((c, i) => rows.set(GLYPHS[c] ?? GLYPHS[0], i * 7));
  const tdz = Array.from({ length: 6 }, (_, i) => new THREE.Vector3(layout.tdz[i]?.at ?? 0, layout.tdz[i]?.pairs ?? 0, 0));
  const c = layout.centre, aim = layout.aim;
  const material = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: {
      uAsphalt: { value: new THREE.Color(0x5d6063) }, uShoulder: { value: new THREE.Color(0x6f6d64) }, uPaint: { value: new THREE.Color(0xeceeea) }, uFog: { value: new THREE.Color(fog) },
      uFogNear: { value: fogNear }, uFogFar: { value: fogFar }, uLength: { value: layout.length }, uWidth: { value: layout.width },
      uDisplaced: { value: new THREE.Vector2(near, far) }, uStripes: { value: layout.threshold.stripes }, uAim: { value: new THREE.Vector4(aim.at, aim.len, aim.width, aim.offset) },
      uCentre: { value: new THREE.Vector4(c.from, c.stripe, c.gap, 0.45) }, uTdz: { value: tdz }, uTdzSize: { value: new THREE.Vector2(layout.tdzLen, layout.tdzWidth) },
      uRubber: { value: new THREE.Vector2(layout.rubber.from, layout.rubber.to) }, uDigits: { value: new THREE.Vector2(layout.designation.at, layout.designation.height) },
      uRows: { value: rows }, uCount: { value: Math.min(3, layout.designation.text.length) },
    },
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'runway'; mesh.frustumCulled = false;
  return mesh;
}
