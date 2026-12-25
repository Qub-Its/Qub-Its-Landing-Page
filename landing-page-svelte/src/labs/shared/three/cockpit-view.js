// Draws a cockpit and the world outside in two passes: the flight deck, then the world over a clean depth buffer and only
// where the stencil says that no part of the cockpit was drawn (half of the screen costs nothing). The same renderer shows
// the aircraft from outside. Takes THREE as a parameter (needs AlwaysStencilFunc, CanvasTexture, PerspectiveCamera,
// ReplaceStencilOp, Scene, SRGBColorSpace, WebGLRenderer, and what outdoor.js and the deck need).
import { buildOutdoor, disposeTree } from './outdoor.js';

const RAD = Math.PI / 180;

/** @typedef {{ g: CanvasRenderingContext2D, map: any }} Sheet  a canvas and the texture made from it */
/** @typedef {{ group: any, update: (view: any, now: number) => void }} Deck  update moves the controls and paints the displays */

/**
 * Paints displays in turn, so a frame never paints all of them: the first list every `fastMs`, and one of the second list
 * every `slowMs`. The first time, all.
 * @param {{ sheet: Sheet, draw: (g: CanvasRenderingContext2D, state: any) => void }[]} fast
 * @param {{ sheet: Sheet, draw: (g: CanvasRenderingContext2D, state: any) => void }[]} slow
 */
export function createPainter(fast, slow, { fastMs = 30, slowMs = 90 } = {}) {
  let fastAt = -1e9, slowAt = -1e9, next = 0;
  const paint = (d, state) => { d.draw(d.sheet.g, state); d.sheet.map.needsUpdate = true; };
  return (/** @type {number} */ now, /** @type {any} */ state) => {
    if (now - fastAt >= fastMs) { for (const d of fast) paint(d, state); fastAt = now; }
    const all = slowAt < 0;
    if (all || now - slowAt >= slowMs) {
      for (let i = 0; i < (all ? slow.length : 1); i++) { paint(slow[next], state); next = (next + 1) % slow.length; }
      slowAt = now;
    }
  };
}

/**
 * @param {any} THREE @param {HTMLCanvasElement} canvas
 * @param {{ runway: import('../world/runway.js').Runway, layout: ReturnType<typeof import('../world/runway.js').runwayLayout>, airport?: import('../world/airports.js').Airport,
 *   deck: (sheet: (w: number, h: number) => Sheet) => Deck, debugFail?: boolean, rich?: boolean }} o rich: see outdoor.js; deck: builds the cockpit, once its font is ready
 */
export async function createCockpitView(THREE, canvas, { runway, layout, airport, deck: build, debugFail = false, rich = false }) {
  let renderer;
  try {
    if (debugFail) throw new Error('forced');
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
  } catch {
    throw new Error('webgl-unavailable');
  }
  renderer.autoClear = false;
  renderer.info.autoReset = false;

  const outdoor = buildOutdoor(THREE, { runway, layout, airport, rich }), sheets = /** @type {Sheet[]} */ ([]);
  const sheet = (/** @type {number} */ w, /** @type {number} */ h) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const s = { g: /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), map }; sheets.push(s); return s;
  };
  // The displays use a web font: wait for it (a little) before the first picture.
  await Promise.race([Promise.all(['400', '600', '700'].map((w) => document.fonts.load(`${w} 24px "B612 Mono"`))).catch(() => {}), new Promise((done) => setTimeout(done, 1500))]);
  const inside = new THREE.Scene(), deck = build(sheet), frame = deck.group;
  frame.rotation.order = 'YXZ'; inside.add(frame);
  /** The world outside is not drawn where these are. */
  const mark = (/** @type {any} */ tree) => tree.traverse((/** @type {any} */ o) => { if (o.material) Object.assign(o.material, { stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp }); });
  mark(inside);

  const cam = new THREE.PerspectiveCamera(50, 1, 2, 60000), deckCam = new THREE.PerspectiveCamera(50, 1, 0.05, 20);
  cam.rotation.order = deckCam.rotation.order = 'YXZ';
  let height = 1;
  const look = (x, y, h, fov) => {
    if (cam.fov !== fov) { cam.fov = deckCam.fov = fov; cam.updateProjectionMatrix(); deckCam.updateProjectionMatrix(); }
    outdoor.setEye(x, y, h, fov, height);
  };

  return {
    outdoor,
    /** Adds a part to the cockpit later. @template {{ group: any }} T @param {(sheet: (w: number, h: number) => Sheet) => T} make @returns {T} */
    addInside(make) { const part = make(sheet); mark(part.group); frame.add(part.group); return part; },
    /**
     * @param {{ pitch: number, bank: number, hdg: number }} sample attitude of the aircraft
     * @param {{ eye: { pos: number[], yaw: number, pitch: number, roll: number }, fov: number, head?: number[] }} view the deck also receives it; head = where the pilot has moved the head, m in the body frame
     */
    render(sample, view) {
      const e = view.eye, [x, y, h] = e.pos;
      cam.rotation.set(e.pitch * RAD, -e.yaw * RAD, -e.roll * RAD); deckCam.rotation.copy(cam.rotation);
      look(x, y, h, view.fov);
      frame.rotation.set(sample.pitch * RAD, -sample.hdg * RAD, -sample.bank * RAD);
      if (view.head) { frame.updateMatrix(); deckCam.position.set(view.head[0], view.head[1], view.head[2]).applyMatrix4(frame.matrix); } else deckCam.position.set(0, 0, 0);
      deck.update(view, performance.now());
      renderer.info.reset();
      renderer.clear();
      renderer.render(inside, deckCam);
      renderer.clearDepth();
      renderer.render(outdoor.scene, cam);
    },
    /** The world from outside, without the cockpit. @param {{ pos: number[], target: number[], fov: number }} rig @param {(pxPerRad: number) => void} [before] called once the camera is in place */
    renderExterior(rig, before) {
      const [x, y, h] = rig.pos, dx = rig.target[0] - x, dy = rig.target[1] - y, dz = rig.target[2] - h;
      cam.rotation.set(Math.atan2(dz, Math.hypot(dx, dy)), -Math.atan2(dx, dy), 0);
      look(x, y, h, rig.fov); before?.(height / (2 * Math.tan((rig.fov * RAD) / 2)));
      renderer.info.reset();
      renderer.clear();
      renderer.render(outdoor.scene, cam);
    },
    resize(/** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ pixelRatio) {
      if (w < 1 || h < 1) return;
      renderer.setPixelRatio(pixelRatio); renderer.setSize(w, h, false);
      cam.aspect = deckCam.aspect = w / h; cam.updateProjectionMatrix(); deckCam.updateProjectionMatrix();
      height = h * pixelRatio; outdoor.setLightSize(5 * Math.max(1, pixelRatio));
    },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, whites: outdoor.whites() }),
    dispose() {
      outdoor.dispose(); disposeTree(inside);
      for (const s of sheets) s.map.dispose();
      renderer.forceContextLoss(); renderer.dispose();
    },
  };
}
