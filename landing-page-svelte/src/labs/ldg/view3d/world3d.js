// WebGL world of the landing simulator: the only module of this lab that imports three.js, loaded with a dynamic
// import(). It never reads the store: the caller passes a sample and a view for every frame.
// Camera-relative: the world is placed at minus the eye position and the camera stays at the origin, so nothing
// jitters kilometres away from the threshold. Two passes: the flight deck, then the world over a clean depth
// buffer and only where the stencil says that no part of the cockpit was drawn (half of the screen costs nothing).
import {
  AlwaysStencilFunc, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, EqualStencilFunc, ExtrudeGeometry, Fog, Group, HemisphereLight, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Points, ReplaceStencilOp, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, Vector2, Vector3, Vector4, WebGLRenderer,
} from 'three';
import { buildRunway } from '../../shared/three/runway.js';
import { buildFlightDeck } from '../../shared/three/flight-deck.js';
import { buildScenery } from '../../shared/three/scenery.js';
import { papiState } from '../../shared/world/runway.js';
import { createReplayScene } from './replay-scene.js';
import { SIZE, STANDBY_CROP, drawEngines, drawFcu, drawNd, drawPfd, drawWheels } from './displays.js';

const THREE = { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, Group, HemisphereLight, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, Shape, ShapeGeometry, Vector2, Vector3, Vector4 };
const RAD = Math.PI / 180;
/** Milliseconds between two pictures of the PFD, and between two of the other displays (one of them at a time). */
const PFD_MS = 30, SLOW_MS = 90;
const DAY = { zenith: 0x2f6fae, sky: 0x86b4d8, haze: 0xc3d3dc, fogNear: 1200, fogFar: 17000 };

const SUN = new Vector3(-0.35, 0.5, 0.5).normalize();

const SKY_VERT = 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
const SKY_FRAG = `
uniform vec3 uZenith, uSky, uHaze, uSun;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float e = max(d.y, 0.0);
  vec3 c = mix(uHaze, uSky, smoothstep(0.0, 0.16, e));
  c = mix(c, uZenith, smoothstep(0.12, 0.75, e));
  float s = max(dot(d, uSun), 0.0);
  c += vec3(1.0, 0.92, 0.75) * (pow(s, 1500.0) * 1.2 + pow(s, 12.0) * 0.10);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;
// Airport plain: a patchwork of fields with grass grain close by. Without texture on the ground the flare gives no
// sense of height or speed. Coordinates come from the eye's position, so the plane itself never moves.
const GROUND_VERT = 'varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const GROUND_FRAG = `
uniform vec3 uFog;
uniform vec2 uEye, uAlong;   // eye: metres along and across the runway; runway direction in x, z
uniform vec3 uRunway;        // length, half width of the mown strip, –
uniform float uFogNear, uFogFar;
varying vec3 vWorld;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 q = vWorld.xz;
  vec2 r = uEye + vec2(dot(q, uAlong), dot(q, vec2(-uAlong.y, uAlong.x))); // along, across
  float px = max(length(fwidth(r)), 1e-3), d = length(q);
  // Fields: rows of different widths, turned a little from the runway, with darker hedges between them.
  vec2 f = vec2(r.x * 0.966 - r.y * 0.259, r.x * 0.259 + r.y * 0.966) + 14.0 * vec2(noise(r / 310.0), noise(r / 270.0 + 9.0));
  float row = floor(f.y / 340.0);
  float w = 260.0 + 300.0 * hash(vec2(row, 3.0));
  vec2 cell = vec2(floor(f.x / w + hash(vec2(row, 7.0))), row);
  float t = hash(cell + 17.0), v = hash(cell + 31.0);
  vec3 field = mix(vec3(0.125, 0.185, 0.062), vec3(0.235, 0.225, 0.105), smoothstep(0.45, 1.0, t));
  field = mix(field, vec3(0.085, 0.150, 0.050), smoothstep(0.35, 0.0, t)) * (0.86 + 0.28 * v);
  vec2 g = vec2(fract(f.x / w + hash(vec2(row, 7.0))) * w, fract(f.y / 340.0) * 340.0);
  float edge = min(min(g.x, w - g.x), min(g.y, 340.0 - g.y));
  field = mix(field * 0.62, field, smoothstep(2.5, 2.5 + max(5.0, 1.5 * px), edge + 0.7 * px));
  // Mown strip around the runway.
  float strip = smoothstep(uRunway.y + 40.0, uRunway.y, abs(r.y)) * smoothstep(-420.0, -340.0, r.x) * smoothstep(uRunway.x + 420.0, uRunway.x + 340.0, r.x);
  float mow = mix(0.5, step(0.5, fract(r.y / 24.0)), 1.0 - smoothstep(3.0, 12.0, px));
  vec3 col = mix(field, vec3(0.150, 0.215, 0.080) * (0.95 + 0.10 * mow), strip);
  // Grain at three scales, each gone before it gets smaller than the pixel.
  float grain = (noise(r / 60.0) - 0.5) * 0.30 * (1.0 - smoothstep(25.0, 60.0, px))
    + (noise(r / 9.0) - 0.5) * 0.30 * (1.0 - smoothstep(4.0, 9.0, px)) + (noise(r / 1.6) - 0.5) * 0.28 * (1.0 - smoothstep(0.7, 1.6, px));
  col *= 1.0 + grain;
  gl_FragColor = vec4(mix(col, uFog, smoothstep(uFogNear, uFogFar, d)), 1.0);
  #include <colorspace_fragment>
}`;
const LIGHT_VERT = `
attribute vec3 tint;
uniform float uPxPerRad, uMin;
varying vec3 vTint;
void main() {
  vTint = tint;
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_PointSize = clamp(2.2 * uPxPerRad / max(1.0, -p.z), uMin, 60.0);
}`;
const LIGHT_FRAG = `
varying vec3 vTint;
void main() {
  float r = 2.0 * length(gl_PointCoord - 0.5);
  float a = smoothstep(1.0, 0.35, r);
  gl_FragColor = vec4(mix(vTint, vec3(1.0), 0.3 * smoothstep(0.4, 0.0, r)), a);
  #include <colorspace_fragment>
}`;

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ runway: import('../../shared/world/runway.js').Runway, layout: ReturnType<typeof import('../../shared/world/runway.js').runwayLayout>, debugFail?: boolean }} o
 */
export async function createWorldView(canvas, { runway, layout, debugFail = false }) {
  let renderer;
  try {
    if (debugFail) throw new Error('forced');
    renderer = new WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
  } catch {
    throw new Error('webgl-unavailable');
  }
  renderer.autoClear = false;
  renderer.info.autoReset = false;

  const scene = new Scene(), world = new Group();
  scene.add(world);
  const sky = new Mesh(new SphereGeometry(100, 32, 24), new ShaderMaterial({
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: BackSide, depthTest: false, depthWrite: false,
    uniforms: { uZenith: { value: new Color(DAY.zenith) }, uSky: { value: new Color(DAY.sky) }, uHaze: { value: new Color(DAY.haze) }, uSun: { value: SUN } },
  }));
  sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);

  const sinH = Math.sin(runway.hdg * RAD), cosH = Math.cos(runway.hdg * RAD);
  // The ground writes no depth and is drawn before the runway, so the two can lie in the same plane.
  const ground = new Mesh(new PlaneGeometry(110000, 110000), new ShaderMaterial({
    vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, depthWrite: false,
    uniforms: { uFog: { value: new Color(DAY.haze) }, uFogNear: { value: DAY.fogNear }, uFogFar: { value: DAY.fogFar }, uEye: { value: new Vector2() }, uAlong: { value: new Vector2(sinH, -cosH) }, uRunway: { value: new Vector3(layout.length, 150, 0) } },
  }));
  ground.rotation.x = -Math.PI / 2; ground.renderOrder = -1; ground.frustumCulled = false; scene.add(ground);

  const field = new Group(); field.rotation.y = -runway.hdg * RAD; world.add(field);
  field.add(buildRunway(THREE, layout, { fog: DAY.haze, fogNear: DAY.fogNear, fogFar: DAY.fogFar }));
  scene.fog = new Fog(DAY.haze, DAY.fogNear, DAY.fogFar);
  field.add(buildScenery(THREE, layout, { haze: DAY.haze }));

  // PAPI: four lights, white or red from the eye's angle.
  const papiPos = new Float32Array(12), papiTint = new Float32Array(12);
  layout.papi.forEach((p, i) => papiPos.set([p.cross, 1, -p.along], i * 3));
  const papiGeo = new BufferGeometry();
  papiGeo.setAttribute('position', new BufferAttribute(papiPos, 3)); papiGeo.setAttribute('tint', new BufferAttribute(papiTint, 3));
  const lightMat = new ShaderMaterial({ vertexShader: LIGHT_VERT, fragmentShader: LIGHT_FRAG, transparent: true, depthWrite: false, uniforms: { uPxPerRad: { value: 1000 }, uMin: { value: 5 } } });
  const papi = new Points(papiGeo, lightMat); papi.frustumCulled = false; papi.renderOrder = 1; field.add(papi);
  let whites = -1;
  const setPapi = (n) => {
    if (n === whites) return;
    whites = n;
    // Unit 0 is next to the runway and has the highest angle: the whites start at the far side.
    for (let i = 0; i < 4; i++) { const w = i >= 4 - n; papiTint[i * 3] = 1; papiTint[i * 3 + 1] = w ? 0.96 : 0.012; papiTint[i * 3 + 2] = w ? 0.86 : 0.01; }
    papiGeo.attributes.tint.needsUpdate = true;
  };

  // Displays: canvases used as textures. The canvas font is a web font, so wait for it (a little) before the first picture.
  const sheet = (w, h) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return { g: /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), map };
  };
  await Promise.race([Promise.all(['400', '600', '700'].map((w) => document.fonts.load(`${w} 24px "B612 Mono"`))).catch(() => {}), new Promise((done) => setTimeout(done, 1500))]);
  const pfd = sheet(SIZE, SIZE), nd = sheet(SIZE, SIZE), ewd = sheet(SIZE, SIZE), sd = sheet(SIZE, SIZE), fcu = sheet(512, 64), extra = /** @type {any[]} */ ([]);
  const slow = [{ s: ewd, draw: drawEngines }, { s: nd, draw: drawNd }, { s: sd, draw: drawWheels }, { s: fcu, draw: drawFcu }];
  let pfdAt = -1e9, slowAt = -1e9, next = 0;
  const paint = (at, state) => {
    if (at - pfdAt >= PFD_MS) { drawPfd(pfd.g, state); pfd.map.needsUpdate = true; pfdAt = at; }
    // The first time all of them, then one at a time.
    const all = slowAt < 0;
    if (all || at - slowAt >= SLOW_MS) {
      for (let i = 0; i < (all ? slow.length : 1); i++) { const d = slow[next]; d.draw(d.s.g, state, runway); d.s.map.needsUpdate = true; next = (next + 1) % slow.length; }
      slowAt = at;
    }
  };

  const deck = new Scene(), cockpit = buildFlightDeck(THREE, {
    textures: { pfd: pfd.map, nd: nd.map, ewd: ewd.map, sd: sd.map, fcu: fcu.map }, standbyCrop: STANDBY_CROP,
    textTexture: (draw, size) => { const t = sheet(size, size); draw(t.g); extra.push(t); return t.map; },
  }), frame = cockpit.group;
  frame.rotation.order = 'YXZ'; deck.add(frame);

  const mask = (root, props) => root.traverse((/** @type {any} */ o) => { if (o.material) Object.assign(o.material, { stencilWrite: true, ...props }); });
  mask(deck, { stencilFunc: AlwaysStencilFunc, stencilRef: 1, stencilZPass: ReplaceStencilOp });
  mask(scene, { stencilFunc: EqualStencilFunc, stencilRef: 0 });

  const cam = new PerspectiveCamera(50, 1, 2, 60000), deckCam = new PerspectiveCamera(50, 1, 0.05, 20);
  cam.rotation.order = deckCam.rotation.order = 'YXZ';
  let height = 1;
  /** The world seen from a point: x east, y north, h up. */
  const look = (x, y, h, fov) => {
    if (cam.fov !== fov) { cam.fov = deckCam.fov = fov; cam.updateProjectionMatrix(); deckCam.updateProjectionMatrix(); }
    world.position.set(-x, -h, y);
    ground.position.y = -h;
    const along = x * sinH + y * cosH;
    ground.material.uniforms.uEye.value.set(along, x * cosH - y * sinH);
    setPapi(papiState(runway, along, h));
    lightMat.uniforms.uPxPerRad.value = height / (2 * Math.tan((fov * RAD) / 2));
  };
  /** Built the first time a replay is opened. */
  let replay = /** @type {ReturnType<typeof createReplayScene>|null} */ (null);

  return {
    /** Prepares the replay of a recording (lib/replay.svelte.js). @param {Parameters<ReturnType<typeof createReplayScene>['load']>[0]} data */
    loadReplay(data) {
      if (!replay) { replay = createReplayScene(THREE, runway, /** @type {any} */ (SUN.toArray())); world.add(replay.group); mask(replay.group, { stencilFunc: EqualStencilFunc, stencilRef: 0 }); }
      replay.load(data);
    },
    /**
     * The aircraft from outside. @param {import('../lib/schema.js').LdgState} s @param {{ pos: number[], target: number[], fov: number }} rig @param {boolean} path
     */
    renderExterior(s, rig, path) {
      if (!replay) return;
      const [x, y, h] = rig.pos, dx = rig.target[0] - x, dy = rig.target[1] - y, dz = rig.target[2] - h;
      cam.rotation.set(Math.atan2(dz, Math.hypot(dx, dy)), -Math.atan2(dx, dy), 0);
      look(x, y, h, rig.fov);
      replay.group.visible = true; replay.update(s, path);
      renderer.info.reset();
      renderer.clear();
      renderer.render(scene, cam);
      replay.group.visible = false;
    },
    /**
     * @param {{ pitch: number, bank: number, hdg: number }} sample
     * `state`: what the displays show; `pose`: where the controls stand (lib/deck-pose.js).
     * @param {{ mode: 'cockpit', state: any, pose: ReturnType<typeof import('../lib/deck-pose.js').createDeckPose>, eye: { pos: number[], yaw: number, pitch: number, roll: number }, fov: number }} view
     */
    render(sample, view) {
      const e = view.eye, [x, y, h] = e.pos;
      cam.rotation.set(e.pitch * RAD, -e.yaw * RAD, -e.roll * RAD); deckCam.rotation.copy(cam.rotation);
      look(x, y, h, view.fov);
      frame.rotation.set(sample.pitch * RAD, -sample.hdg * RAD, -sample.bank * RAD);
      cockpit.setPose(view.pose); paint(performance.now(), view.state);
      renderer.info.reset();
      renderer.clear();
      renderer.render(deck, deckCam);
      renderer.clearDepth();
      renderer.render(scene, cam);
    },
    resize(w, h, pixelRatio) {
      if (w < 1 || h < 1) return;
      renderer.setPixelRatio(pixelRatio); renderer.setSize(w, h, false);
      cam.aspect = deckCam.aspect = w / h; cam.updateProjectionMatrix(); deckCam.updateProjectionMatrix();
      height = h * pixelRatio; lightMat.uniforms.uMin.value = 5 * Math.max(1, pixelRatio);
    },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, whites }),
    dispose() {
      for (const s of [scene, deck]) s.traverse((/** @type {any} */ o) => { o.geometry?.dispose(); o.material?.dispose(); });
      for (const t of [pfd, nd, ewd, sd, fcu, ...extra]) t.map.dispose();
      renderer.forceContextLoss(); renderer.dispose();
    },
  };
}
