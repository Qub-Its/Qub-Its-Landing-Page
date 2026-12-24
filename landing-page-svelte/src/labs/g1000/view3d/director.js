// WebGL director of the G1000 course: one renderer and canvas, two scenes (C172 cockpit with live screen textures,
// exploded LRU architecture with animated data flows), camera cues, picking/hover, a cross-fade between scenes and a
// push-in toward a screen. Renders on demand: only while something on screen changes. The only
// module of the course that imports three.js; loaded with a dynamic import() by Scene3d.svelte. Named imports so
// Vite can tree-shake three.
import {
  Box3, BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, EdgesGeometry, Group,
  HemisphereLight, Line, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera,
  PlaneGeometry, Raycaster, Scene, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3,
  WebGLRenderer,
} from 'three';
import { buildC172Panel, SCREENS } from '../../shared/three/c172-panel.js';
import { LRUS, FLOWS } from '../content/lru.js';
import { frameBox, tweenFrame } from './camera.js';
import { lruAt, flowPoint, padBox, placeLabels } from './explode-math.js';

const THREE = { BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, TorusGeometry };
const FOV = 40;
const FADE_HALF_MS = 175; // scene change: fade out, swap, fade in
const EXPLODE_MS = 2400;
const FLOW_FADE_MS = 400;
const EDGE = 0x9fb3c2, EDGE_HOVER = 0x3ccbe8, GLOW_HOVER = 0x17525f;
const LRU_COLORS = { gdu: 0x2c3a46, gia: 0x3d5a6c, ahrs: 0x6c4f8a, gmu: 0x6c4f8a, adc: 0x2f7a6a, pitot: 0x2f7a6a, gea: 0x8a6a2f, gtx: 0x4a6a2f, gma: 0x5a5a5a, ant: 0x7a7a7a };

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ debugFail?: boolean, reduced?: boolean, labelsEl?: HTMLElement|null, screens?: () => Partial<Record<'pfd'|'mfd', SVGSVGElement|null>> }} [opts]
 */
export async function createDirector(canvas, { debugFail = false, reduced = false, labelsEl = null, screens = () => ({}) } = {}) {
  let renderer;
  try {
    if (debugFail) throw new Error('forced');
    renderer = new WebGLRenderer({ canvas, antialias: true });
  } catch {
    throw new Error('webgl-unavailable');
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  const camera = new PerspectiveCamera(FOV, 16 / 9, 0.01, 50);

  // ---------- cockpit scene
  const cockpit = new Scene();
  cockpit.background = new Color(0x12161a);
  cockpit.add(new HemisphereLight(0xfff1dc, 0x2a2018, 2.2));
  const lamp = new DirectionalLight(0xffe2b8, 1.8); lamp.position.set(0.4, 1.2, 1.2); cockpit.add(lamp);
  const panel = buildC172Panel(THREE);
  cockpit.add(panel);
  /** Live textures for the two screens (SVG → image → canvas). */
  const tex = {};
  for (const [key, name] of Object.entries(SCREENS)) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 768;
    const g2 = c.getContext('2d');
    if (g2) { g2.fillStyle = '#05080a'; g2.fillRect(0, 0, c.width, c.height); }
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
    const material = new MeshBasicMaterial({ map: t, toneMapped: false });
    tex[key] = { canvas: c, texture: t, material, busy: false, xml: '' };
    const mesh = /** @type {any} */ (panel.getObjectByName(name));
    mesh.material = material;
  }
  let lastTex = 0;
  /** Something on screen changed: the next frame must be rendered. */
  let dirty = true;
  function refreshScreens(now) {
    if (now - lastTex < 250) return;
    lastTex = now;
    const src = screens();
    for (const key of /** @type {const} */ (['pfd', 'mfd'])) {
      const svg = src[key];
      const slot = tex[key];
      if (!svg || slot.busy) continue;
      const xml = new XMLSerializer().serializeToString(svg);
      if (xml === slot.xml) continue; // same picture as the one on the texture
      slot.busy = true;
      const url = URL.createObjectURL(new Blob([xml.includes('xmlns=') ? xml : xml.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')], { type: 'image/svg+xml' }));
      const img = new Image();
      img.onload = () => {
        slot.canvas.getContext('2d')?.drawImage(img, 0, 0, 1024, 768);
        slot.texture.needsUpdate = true;
        slot.xml = xml;
        dirty = true;
        URL.revokeObjectURL(url); slot.busy = false;
      };
      img.onerror = () => { URL.revokeObjectURL(url); slot.busy = false; };
      img.src = url;
    }
  }

  // ---------- exploded scene
  const explode = new Scene();
  explode.background = new Color(0x0e1418);
  explode.add(new HemisphereLight(0xe6f2ff, 0x1a2228, 1.5));
  const key = new DirectionalLight(0xffffff, 1.1); key.position.set(1, 2, 3); explode.add(key);
  const lruGroup = new Group();
  explode.add(lruGroup);
  /** @type {Record<string, any>} */
  const lruMesh = {};
  for (const l of LRUS) {
    const m = new Mesh(new BoxGeometry(...l.size), new MeshStandardMaterial({ color: LRU_COLORS[l.part.slice(4)] ?? 0x445566, roughness: 0.6, metalness: 0.2 }));
    m.name = l.id;
    m.userData.part = l.part;
    const edges = new LineSegments(new EdgesGeometry(m.geometry), new LineBasicMaterial({ color: EDGE }));
    m.add(edges);
    m.userData.edges = edges;
    // The two displays show the live G1000, so the exploded view reads as the same system as the cockpit.
    const live = l.id === 'gdu1' ? tex.pfd : l.id === 'gdu2' ? tex.mfd : null;
    if (live) {
      const face = new Mesh(new PlaneGeometry(l.size[1] * 0.88 * (4 / 3), l.size[1] * 0.88), live.material);
      face.position.z = l.size[2] / 2 + 0.002;
      m.add(face);
    }
    lruGroup.add(m);
    lruMesh[l.id] = m;
  }
  /** Flow lines and their travelling pulses. */
  const flows = FLOWS.map((f, k) => {
    const pts = f.path.map((id) => new Vector3(...(LRUS.find((l) => l.id === id)?.pos ?? [0, 0, 0])));
    const line = new Line(new BufferGeometry().setFromPoints(pts), new LineBasicMaterial({ color: 0x3ccbe8, transparent: true, opacity: 0.35 }));
    const pulses = [0, 1, 2].map(() => { const s = new Mesh(new SphereGeometry(0.025, 10, 8), new MeshBasicMaterial({ color: 0x3ccbe8, transparent: true })); explode.add(s); return s; });
    explode.add(line);
    return { f, line, pulses, phase: k * 0.23 };
  });

  // Unit names as HTML over the canvas (sharp at any size, page font), placed each time the picture changes.
  const labels = LRUS.map((l) => {
    const el = document.createElement('span');
    el.className = 's3d-lru';
    el.textContent = l.model;
    el.style.opacity = '0';
    labelsEl?.append(el);
    return { l, el, w: 0, css: '' };
  });
  if (labelsEl) labelsEl.hidden = true; // shown by setScene('explode')
  let labelsDirty = true, viewW = 1, viewH = 1;
  const remeasureLabels = () => { for (const lb of labels) lb.w = 0; labelsDirty = true; dirty = true; };
  let disposed = false;
  // Label widths are cached; measure again once the page font is in.
  document.fonts?.ready.then(() => { if (!disposed) remeasureLabels(); });
  const corner = new Vector3();
  function layoutLabels(p) {
    if (!labelsEl) return;
    const items = [];
    for (const lb of labels) {
      if (!lb.w) lb.w = lb.el.offsetWidth;
      const m = lruMesh[lb.l.id], hy = lb.l.size[1] / 2;
      corner.set(m.position.x, m.position.y + hy, m.position.z).project(camera);
      const x = (corner.x + 1) / 2 * viewW, top = (1 - corner.y) / 2 * viewH, behind = corner.z > 1;
      corner.set(m.position.x, m.position.y - hy, m.position.z).project(camera);
      const bottom = (1 - corner.y) / 2 * viewH;
      if (!behind && x > 0 && x < viewW && bottom > 0 && top < viewH) items.push({ id: lb.l.id, x, top, bottom, w: lb.w });
    }
    const at = placeLabels(items);
    for (const lb of labels) {
      const a = at[lb.l.id];
      const css = a && p > 0.85 ? `1|translate(${Math.round(a.x)}px,${Math.round(a.y)}px)` : '0|';
      if (css === lb.css) continue;
      lb.css = css;
      const [o, tr] = css.split('|');
      lb.el.style.opacity = o;
      if (tr) lb.el.style.transform = tr;
    }
  }

  // ---------- highlight halo (pulsing cyan box around the cue target)
  const halo = new LineSegments(new EdgesGeometry(new BoxGeometry(1, 1, 1)), new LineBasicMaterial({ color: 0x3ccbe8, transparent: true }));
  halo.visible = false;

  // ---------- state
  let sceneId = /** @type {'cockpit'|'explode'} */ ('cockpit');
  let explodeT0 = 0;
  let focusFlow = /** @type {string|null} */ (null);
  let haloTarget = /** @type {any} */ (null);
  let from = { pos: /** @type {[number,number,number]} */ ([0, 0.1, 1.6]), target: /** @type {[number,number,number]} */ ([0, 0, 0]) };
  let to = from, tween0 = 0, tweenMs = 1, tweenDone = () => {};
  let raf = /** @type {number|null} */ (null);
  let frames = 0;
  /** Cross-fade in progress: out until `swapAt`, then the new scene fades in. */
  let fade = /** @type {{ swapAt: number, swapped: boolean }|null} */ (null);
  let opacity = 1;
  const current = () => (sceneId === 'cockpit' ? cockpit : explode);

  const tmpBox = new Box3(), tmpSize = new Vector3(), lookAt = new Vector3();
  function boxOf(obj) {
    obj.updateMatrixWorld(true);
    const b = tmpBox.setFromObject(obj);
    return { min: /** @type {[number,number,number]} */ (b.min.toArray()), max: /** @type {[number,number,number]} */ (b.max.toArray()) };
  }
  /** Framing box of the FINAL exploded layout (the live meshes start packed at the origin). */
  function explodedBox(lrus) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const l of lrus) for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], l.pos[i] - l.size[i] / 2);
      max[i] = Math.max(max[i], l.pos[i] + l.size[i] / 2);
    }
    return { min: /** @type {[number,number,number]} */ (min), max: /** @type {[number,number,number]} */ (max) };
  }
  function flyTo(frame, ms = 900) {
    const now = performance.now();
    from = tweenAt(now); to = frame; tweenMs = reduced ? 1 : ms;
    tween0 = fade ? Math.max(now, fade.swapAt) : now; // during a cross-fade the camera moves once the new scene shows
    dirty = true;
    labelsDirty = true; // with reduced motion no frame counts as moving, yet the camera jumps
    return new Promise((resolve) => { tweenDone(); tweenDone = resolve; });
  }
  function tweenAt(now) { return tweenFrame(from, to, (now - tween0) / tweenMs); }

  /** Frames a node of the active scene: cockpit node name, LRU id, flow id or 'all'. */
  function cue(focus) {
    const sc = current();
    focusFlow = null;
    haloTarget = null;
    let obj = null;
    let box = null;
    if (sceneId === 'explode') {
      const flow = FLOWS.find((f) => f.id === focus);
      if (flow) { focusFlow = flow.id; obj = lruGroup; }
      else obj = focus === 'all' ? lruGroup : lruMesh[focus] ?? lruGroup;
      // One unit: keep its neighbours in view instead of filling the picture with a single face.
      box = obj === lruGroup ? explodedBox(LRUS) : padBox(explodedBox(LRUS.filter((l) => l.id === focus)), [1.5, 0.85, 0]);
    } else obj = focus === 'panel' ? panel : sc.getObjectByName(focus) ?? panel;
    if (obj !== lruGroup && obj !== panel) haloTarget = obj;
    sc.add(halo);
    halo.visible = !!haloTarget;
    return flyTo(frameBox(box ?? boxOf(obj), FOV, camera.aspect));
  }

  function setOpacity(v) {
    if (v === opacity) return;
    opacity = v;
    // The canvas and the HTML over it (unit names, cue label) read this in g1000.css.
    if (v >= 1) canvas.parentElement?.style.removeProperty('--s3d-fade');
    else canvas.parentElement?.style.setProperty('--s3d-fade', v.toFixed(3));
  }
  /** Brings the HTML over the canvas in line with the scene being drawn. */
  function showScene() {
    if (labelsEl) labelsEl.hidden = sceneId !== 'explode';
    for (const lb of labels) { lb.css = '0|'; lb.el.style.opacity = '0'; }
    labelsDirty = true;
    dirty = true;
  }
  function setScene(id) {
    const now = performance.now();
    sceneId = id;
    halo.visible = false;
    setHovered(null);
    // Nothing on screen yet, or reduced motion: hard cut. Otherwise dip to the stage background and back.
    if (reduced || !frames) { fade = null; setOpacity(1); showScene(); }
    else if (!fade || fade.swapped) fade = { swapAt: now + opacity * FADE_HALF_MS, swapped: false };
    if (id === 'explode') explodeT0 = fade ? fade.swapAt : now;
  }

  /** Cockpit only: flies into a screen (before the 2D G1000 crossfades in). */
  function pushIn(screen = 'pfd') {
    if (sceneId !== 'cockpit') return Promise.resolve();
    const m = panel.getObjectByName(SCREENS[screen]);
    halo.visible = false;
    return m ? flyTo(frameBox(boxOf(m), FOV, camera.aspect), 700) : Promise.resolve();
  }

  const ray = new Raycaster(), ndc = new Vector2();
  /** Explode scene: LRU mesh under a client point, or null. */
  function meshAt(clientX, clientY) {
    if (sceneId !== 'explode' || (fade && !fade.swapped)) return null;
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(Object.values(lruMesh), false)[0]?.object ?? null;
  }
  /** Explode scene: LRU part under a client point, or null. */
  function pick(clientX, clientY) { return meshAt(clientX, clientY)?.userData.part ?? null; }

  // ---------- hover (mouse/pen only; Scene3d.svelte never reports touch)
  let pickable = false;
  let pointer = /** @type {[number, number]|null} */ (null);
  let hovered = /** @type {any} */ (null);
  function setHovered(mesh) {
    if (mesh === hovered) return;
    for (const [m, on] of /** @type {const} */ ([[hovered, false], [mesh, true]])) {
      if (!m) continue;
      m.material.emissive.setHex(on ? GLOW_HOVER : 0x000000);
      m.userData.edges.material.color.setHex(on ? EDGE_HOVER : EDGE);
    }
    hovered = mesh;
    canvas.style.cursor = mesh ? 'pointer' : '';
    dirty = true;
  }
  function updateHover() { setHovered(pickable && pointer ? meshAt(...pointer) : null); }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const t = (now - tween0) / tweenMs;
    const moving = t < 1;
    if (!moving) { tweenDone(); tweenDone = () => {}; }
    refreshScreens(now);
    if (fade) {
      // Fading out: leave the last picture of the old scene on the canvas.
      if (now < fade.swapAt) { setOpacity(Math.min(1, (fade.swapAt - now) / FADE_HALF_MS)); return; }
      if (!fade.swapped) { fade.swapped = true; showScene(); }
      setOpacity(Math.min(1, (now - fade.swapAt) / FADE_HALF_MS));
      if (opacity >= 1) fade = null;
    }

    // What keeps changing by itself; anything else raises `dirty` when it happens.
    const exploding = sceneId === 'explode';
    const elapsed = now - explodeT0;
    const p = reduced ? 1 : Math.max(0, Math.min(1, elapsed / EXPLODE_MS));
    const flowIn = reduced ? 1 : Math.max(0, Math.min(1, (elapsed - EXPLODE_MS) / FLOW_FADE_MS));
    const animating = moving
      || (exploding && !reduced) // explosion, flow fade-in and travelling pulses
      || (halo.visible && !reduced);
    if (!dirty && !animating) return;
    dirty = animating; // one more pass after the last animated frame

    const c = tweenAt(now);
    camera.position.set(...c.pos);
    camera.lookAt(lookAt.set(...c.target));
    if (exploding) {
      for (const l of LRUS) lruMesh[l.id].position.set(...lruAt(l, p));
      // Reduced motion: the flows stay drawn with their pulses parked along them.
      const clock = reduced ? 0 : now / 2600;
      for (const fl of flows) {
        const on = !focusFlow || focusFlow === fl.f.id;
        /** @type {any} */ (fl.line.material).opacity = flowIn * (on ? (focusFlow ? 1 : 0.45) : 0.08);
        fl.pulses.forEach((s, i) => {
          s.visible = flowIn > 0 && on;
          /** @type {any} */ (s.material).opacity = flowIn;
          s.position.set(...flowPoint(fl.f.path, (clock + fl.phase + i / 3) % 1));
        });
      }
      if (moving || p < 1 || labelsDirty) {
        camera.updateMatrixWorld();
        layoutLabels(p);
        labelsDirty = p < 1 || moving; // one more pass after the last moving frame
      }
    }
    if (haloTarget && halo.visible) {
      const b = tmpBox.setFromObject(haloTarget);
      b.getCenter(halo.position);
      const size = b.getSize(tmpSize);
      halo.scale.set(size.x + 0.02, size.y + 0.02, size.z + 0.02);
      /** @type {any} */ (halo.material).opacity = reduced ? 0.9 : 0.55 + 0.45 * Math.sin(now / 220);
    }
    renderer.render(current(), camera);
    frames++;
    // The units can move under a still pointer.
    if (pointer && (moving || p < 1)) updateHover();
  }

  return {
    setScene, cue, pushIn, pick,
    get frames() { return frames; },
    get scene() { return sceneId; },
    resize(w, h) {
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      viewW = w; viewH = h;
      remeasureLabels();
    },
    /** Whether units can be picked (hover highlight and pointer cursor). */
    setPickable(on) { pickable = on; updateHover(); },
    /** Mouse/pen position over the canvas, or null when it leaves. */
    hover(clientX, clientY) { pointer = clientX == null ? null : [clientX, /** @type {number} */ (clientY)]; updateHover(); },
    start() { if (raf == null) { dirty = true; raf = requestAnimationFrame(frame); } },
    stop() { if (raf != null) cancelAnimationFrame(raf); raf = null; },
    dispose() {
      if (raf != null) cancelAnimationFrame(raf);
      raf = null;
      disposed = true;
      tweenDone();
      for (const sc of [cockpit, explode]) sc.traverse((o) => { /** @type {any} */ (o).geometry?.dispose?.(); const m = /** @type {any} */ (o).material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { x.map?.dispose?.(); x.dispose?.(); }); });
      for (const lb of labels) lb.el.remove();
      renderer.forceContextLoss(); // release the context now instead of at GC
      renderer.dispose();
    },
  };
}
