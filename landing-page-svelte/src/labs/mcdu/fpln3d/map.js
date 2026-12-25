// WebGL scene for the MCDU trainer's 3D flight plan map. The only module of the tab that imports three.js (named
// imports so the lazy chunk tree-shakes). 1 world unit = 1 NM horizontally; altitude exaggerated ×20.
import {
  Box3, BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Fog,
  GridHelper, Group, HemisphereLight, LatheGeometry, Line, LineBasicMaterial, LineCurve3, LineDashedMaterial, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, RingGeometry,
  Scene, Shape, SphereGeometry, TubeGeometry, Vector2, Vector3, WebGLRenderer, CurvePath, DoubleSide,
} from 'three';
import { buildA320 } from '../../shared/three/aircraft.js';
import { buildRoute, holdPath, pointAt, runwayHeading, headingAt, bankFor, revealed } from './route.js';
import { chaseView, clamp, easeInOut, eyeOf, lerpView, orbit, refit, zoom } from './camera.js';

const THREE = { Group, Mesh, MeshStandardMaterial, Shape, Vector2, ExtrudeGeometry, CylinderGeometry, ConeGeometry, BoxGeometry, LatheGeometry };
// The plane is drawn at 8 % of the route's extent (min 6 NM): true scale would be a few pixels on a 1000 NM route.
const FT_PER_NM = 6076, VEX = 20, RWY_X = 4, PLANE_NM = 6, PLANE_FRAC = 0.08, FLY_S = 20;
const TWEEN_S = 0.7, FOLLOW_S = 0.7, DRAW_S = 0.9, FADE_S = 0.4, CHASE_LENGTHS = 3.5, TUBE_RADIAL = 6;
const GREEN = 0x45df80, YELLOW = 0xf3e24c, CYAN = 0x3ccbe8, GREY = 0x97a5b1;
const toY = (ft) => (ft / FT_PER_NM) * VEX;

// Renders on demand: a frame is requested only when something changed and the loop idles once every animation
// (camera tween, follow blend, flight, route draw-in, colour fade) has finished.
export async function createPlanMap(canvas, { onLabels, onFlight, debugFail = false } = {}) {
  let renderer;
  try {
    if (debugFail) throw new Error('forced');
    renderer = new WebGLRenderer({ canvas, antialias: true });
  } catch {
    throw new Error('webgl-unavailable');
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new Scene();
  scene.background = new Color(0x11171c);
  scene.fog = new Fog(0x11171c, 800, 4000);
  scene.add(new HemisphereLight(0xdfefff, 0x1d252c, 1.4));
  const sun = new DirectionalLight(0xffffff, 1.4); sun.position.set(-300, 600, 400); scene.add(sun);
  const ground = new Mesh(new PlaneGeometry(1, 1), new MeshLambertMaterial({ color: 0x1d252c }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  let grid = null;

  const routeGroup = new Group(); scene.add(routeGroup);
  const plane = new Group(); plane.rotation.order = 'YXZ'; scene.add(plane);
  const model = buildA320(THREE); model.scale.setScalar(PLANE_NM / 37.6); plane.add(model);
  plane.visible = false;

  const cam = new PerspectiveCamera(40, 1, 1, 20000);
  const size = { w: 1, h: 1 };
  let route = null, color = null, bboxKey = '', geomKey = '', flyT = 0, flying = false;
  let raf = 0, last = 0, frames = 0, renders = 0, rebuilds = 0, running = false, dirty = false;
  // Camera: `view` is the orbit framing (fit + user input); the chase view is blended over it by `followK`, and
  // `tweenFrom`/`tweenK` ease from a previous picture into the result. `shown` is what was last put on screen.
  let fitView = null, view = null, tweenFrom = null, tweenK = 1, shown = null, planeLen = PLANE_NM;
  let follow = false, followK = 0, bank = 0;
  const chase = { az: 0, el: (18 * Math.PI) / 180, zoom: 1 };
  let drawK = 1, fadeK = 1, legs = [], labelsStale = true, camKey = '', flightKey = '';
  const routeMat = new MeshBasicMaterial({ color: GREEN }), fadeFrom = new Color(GREEN), fadeTo = new Color(GREEN);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const disposeGroup = (g) => { for (const o of [...g.children]) { g.remove(o); o.traverse((c) => { c.geometry?.dispose?.(); const m = c.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => x.dispose()); }); } };
  const v3 = (p) => new Vector3(p.x, toY(p.altFt), p.z);

  function rebuild() {
    rebuilds++;
    disposeGroup(routeGroup);
    legs = [];
    if (!route || route.points.length < 1) return;
    const span = Math.max(50, ...route.points.map((p) => Math.max(Math.abs(p.x), Math.abs(p.z))));
    const tubeR = Math.max(0.6, span * 0.004);
    for (const [i, seg] of route.segments.entries()) {
      const leg = { d0: route.points[i].distNm, d1: route.points[i + 1].distNm, mesh: null, tubular: 16 * seg.pts.length };
      legs.push(leg);
      if (seg.disco) {
        const g = new BufferGeometry().setFromPoints(seg.pts.map(v3));
        const l = new Line(g, new LineDashedMaterial({ color: GREY, dashSize: span * 0.02, gapSize: span * 0.015 }));
        l.computeLineDistances(); routeGroup.add(l);
        leg.mesh = l; leg.tubular = 0;
      } else {
        const path = new CurvePath();
        for (let i = 1; i < seg.pts.length; i++) path.add(new LineCurve3(v3(seg.pts[i - 1]), v3(seg.pts[i])));
        leg.mesh = new Mesh(new TubeGeometry(path, leg.tubular, tubeR, TUBE_RADIAL, false), routeMat);
        routeGroup.add(leg.mesh);
      }
    }
    // ground shadow and drop lines
    routeGroup.add(new Line(new BufferGeometry().setFromPoints(route.points.map((p) => new Vector3(p.x, 0.05, p.z))), new LineBasicMaterial({ color: 0x34414c })));
    for (const p of route.points) {
      routeGroup.add(new Line(new BufferGeometry().setFromPoints([new Vector3(p.x, 0, p.z), v3(p)]), new LineBasicMaterial({ color: GREY, transparent: true, opacity: 0.5 })));
    }
    // airports: ring + runways (×4 length), selected runway cyan
    const snap = lastSnap;
    for (const p of route.points.filter((q) => q.kind === 'orig' || q.kind === 'dest')) {
      const ring = new Mesh(new RingGeometry(span * 0.012, span * 0.016, 32), new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, 0.1, p.z); routeGroup.add(ring);
      const sel = p.kind === 'orig' ? snap?.depRwy : snap?.arrRwy;
      for (const [id, lenM] of snap?.airports?.[p.id]?.rwys || []) {
        const len = (lenM / 1852) * RWY_X;
        const bar = new Mesh(new BoxGeometry(Math.max(0.25, span * 0.0025), 0.1, len), new MeshBasicMaterial({ color: id === sel ? CYAN : GREY }));
        bar.position.set(p.x, 0.15, p.z); bar.rotation.y = -runwayHeading(id) * Math.PI / 180; routeGroup.add(bar);
      }
    }
    // holds: drawn as a fifth of the half route, or they could not be seen (the runways are enlarged too)
    for (const h of route.holds) {
      const y = toY(h.altFt), pts = holdPath(h, Math.max(1, (span * 0.22) / (h.nm + 2.4))).map((p) => new Vector3(p.x, y, p.z));
      const path = new CurvePath(); for (let i = 1; i < pts.length; i++) if (pts[i].distanceTo(pts[i - 1]) > 1e-6) path.add(new LineCurve3(pts[i - 1], pts[i]));
      routeGroup.add(new Mesh(new TubeGeometry(path, 160, tubeR * 0.7, 6, false), new MeshBasicMaterial({ color: CYAN })));
    }
    for (const m of [route.toc, route.tod]) if (m) {
      const s = new Mesh(new SphereGeometry(tubeR * 1.8, 12, 8), new MeshBasicMaterial({ color: 0xffffff }));
      s.position.copy(v3(m)); routeGroup.add(s);
    }
    // ground + grid sized to the route
    const g = span * 2.2; ground.scale.set(g, g, 1);
    if (grid) { scene.remove(grid); grid.geometry.dispose(); grid.material.dispose(); }
    grid = new GridHelper(g, Math.max(2, Math.round(g / 50)), 0x2a3640, 0x232d35); grid.position.y = 0.02; scene.add(grid);
  }

  function applyDraw() {
    const p = easeInOut(drawK);
    for (const l of legs) {
      const f = revealed(p, route.totalNm, l.d0, l.d1);
      l.mesh.visible = f > 0;
      if (l.tubular) l.mesh.geometry.setDrawRange(0, Math.ceil(f * l.tubular) * TUBE_RADIAL * 6);
    }
  }
  const applyColor = () => routeMat.color.copy(fadeFrom).lerp(fadeTo, fadeK);

  // Camera beside the route (perpendicular to origin→destination), raised ~28°, so the vertical profile reads as a
  // side view and the route fills the width.
  function fit() {
    if (!route || !route.points.length) return null;
    const pts = route.points, a = pts[0], b = pts[pts.length - 1];
    const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    let dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) { dx = 1; dz = 0; } else { dx /= len; dz /= len; }
    const px = -dz, pz = dx; // perpendicular, to the right of the route direction
    const along = Math.max(...pts.map((p) => Math.abs((p.x - cx) * dx + (p.z - cz) * dz)));
    const across = Math.max(...pts.map((p) => Math.abs((p.x - cx) * px + (p.z - cz) * pz)));
    const vfov = (cam.fov * Math.PI) / 180, hfov = 2 * Math.atan(Math.tan(vfov / 2) * cam.aspect);
    const top = toY(Math.max(route.crzFt || 0, ...pts.map((p) => p.altFt)));
    const dist = Math.max(40, (along * 1.15) / Math.tan(hfov / 2), ((top + across) * 1.3) / Math.tan(vfov / 2));
    planeLen = Math.max(PLANE_NM, along * 2 * PLANE_FRAC);
    model.scale.setScalar(planeLen / 37.6);
    return { tx: cx, ty: top / 2, tz: cz, az: Math.atan2(px, pz), el: (28 * Math.PI) / 180, dist };
  }

  // Ease from whatever is on screen to `next` (jump on first framing or with reduced motion).
  function frameTo(next) {
    if (!next) return;
    if (shown && !motion.matches) { tweenFrom = shown; tweenK = 0; } else { tweenFrom = null; tweenK = 1; }
    view = next;
    followK = 0;
  }
  function placeCamera() {
    if (!view) return;
    let v = view;
    if (followK > 0 && plane.visible) {
      const c = chaseView(plane.position.toArray(), headingAt(route, flyT * route.totalNm).headingDeg, planeLen * CHASE_LENGTHS * chase.zoom, chase.el);
      c.az += chase.az;
      v = lerpView(v, c, easeInOut(followK));
    }
    if (tweenFrom) v = lerpView(tweenFrom, v, easeInOut(tweenK));
    shown = v;
    cam.position.set(...eyeOf(v));
    cam.lookAt(v.tx, v.ty, v.tz);
    const far = fitView.dist * 8, out = Math.max(1, v.dist / fitView.dist);
    if (cam.far !== far) { cam.far = far; cam.updateProjectionMatrix(); }
    scene.fog.near = 800 * out; scene.fog.far = 4000 * out;
  }

  function emitLabels() {
    if (!onLabels) return;
    if (!route) { onLabels([]); return; }
    cam.updateMatrixWorld();
    const out = [], v = new Vector3();
    // Skip a label that would overlap one already placed (airports first, then waypoints, then T/C, T/D).
    const add = (id, text, p, kind) => {
      v.set(p.x, toY(p.altFt), p.z).project(cam);
      if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) return;
      const x = ((v.x + 1) / 2) * size.w, y = ((1 - v.y) / 2) * size.h;
      if (out.some((o) => Math.abs(o.x - x) < 7 * Math.max(o.text.length, text.length) && Math.abs(o.y - y) < 14)) return;
      out.push({ id, text, kind, x, y });
    };
    const pts = route.points;
    for (const p of pts.filter((q) => q.kind === 'orig' || q.kind === 'dest')) add(p.id, p.id, p, p.kind);
    for (const p of pts.filter((q) => q.kind !== 'orig' && q.kind !== 'dest')) add(p.id, p.id, p, p.kind);
    if (route.toc) add('TOC', 'T/C', route.toc, 'toc');
    if (route.tod) add('TOD', 'T/D', route.tod, 'tod');
    onLabels(out);
  }

  function placePlane() {
    if (!route || route.points.length < 2) { plane.visible = false; return; }
    const p = pointAt(route, flyT), ahead = pointAt(route, Math.min(1, flyT + 0.002));
    const { headingDeg, degPerNm } = headingAt(route, p.distNm);
    bank = bankFor((degPerNm * route.totalNm) / FLY_S);
    plane.visible = true;
    plane.position.set(p.x, toY(p.altFt) + 0.4, p.z);
    const dH = Math.hypot(ahead.x - p.x, ahead.z - p.z), dV = toY(ahead.altFt) - toY(p.altFt);
    // Order YXZ: yaw, then pitch, then roll (−z = right wing down with the nose toward −z).
    plane.rotation.set(dH > 1e-6 ? Math.atan2(dV, dH) : 0, -headingDeg * Math.PI / 180, -bank * Math.PI / 180);
  }

  const followWanted = () => (follow && plane.visible && (flying || (flyT > 0 && flyT < 1)) ? 1 : 0);
  const animating = () => flying || tweenFrom !== null || drawK < 1 || fadeK < 1 || followK !== followWanted();
  function notifyFlight() {
    const key = `${flyT.toFixed(3)}|${flying}`;
    if (key !== flightKey) { flightKey = key; onFlight?.({ t: flyT, flying }); }
  }

  function render() {
    placeCamera();
    renderer.render(scene, cam); renders++;
    const k = `${cam.position.toArray()}|${cam.quaternion.toArray()}`;
    if (labelsStale || k !== camKey) { camKey = k; labelsStale = false; emitLabels(); }
    dirty = false;
  }
  function schedule() { if (running && !raf) raf = requestAnimationFrame(frame); }
  const invalidate = () => { dirty = true; schedule(); };

  function frame(now) {
    raf = 0;
    frames++;
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0; last = now;
    const step = (k, secs) => (motion.matches ? 1 : Math.min(1, k + dt / secs));
    if (flying) { flyT = Math.min(1, flyT + dt / FLY_S); if (flyT >= 1) flying = false; placePlane(); dirty = true; }
    if (tweenFrom) { tweenK = step(tweenK, TWEEN_S); if (tweenK >= 1) tweenFrom = null; dirty = true; }
    const want = followWanted();
    if (followK !== want) {
      followK = motion.matches ? want : clamp(followK + (want ? 1 : -1) * (dt / FOLLOW_S), 0, 1);
      dirty = true;
    }
    if (drawK < 1) { drawK = step(drawK, DRAW_S); applyDraw(); dirty = true; }
    if (fadeK < 1) { fadeK = step(fadeK, FADE_S); applyColor(); dirty = true; }
    if (dirty) render();
    notifyFlight();
    if (animating()) schedule(); else last = 0;
  }

  let lastSnap = null, pending = null, appliedKey = '';
  function apply() {
    if (!pending) return;
    const snap = pending;
    pending = null;
    const key = JSON.stringify(snap);
    if (key === appliedKey) return;
    appliedKey = key;
    lastSnap = snap;
    const prevColor = color;
    route = buildRoute(snap);
    color = route.points.length >= 2 ? (snap?.tmpy ? 'yellow' : 'green') : null;
    if (color) {
      const hex = color === 'yellow' ? YELLOW : GREEN;
      if (color !== prevColor) {
        fadeFrom.copy(routeMat.color); fadeTo.setHex(hex);
        fadeK = prevColor && !motion.matches ? 0 : 1;
        applyColor();
      }
    }
    const nextGeom = route.points.length < 2 ? '' : route.points.map((p, i) => `${p.x.toFixed(1)},${p.z.toFixed(1)},${Math.round(p.altFt)},${route.legs[i]?.disco ? 1 : 0}`).join('|') + JSON.stringify([route.holds, route.steps]);
    if (nextGeom !== geomKey) { geomKey = nextGeom; drawK = nextGeom && !motion.matches ? 0 : 1; }
    rebuild();
    if (legs.length) applyDraw();
    const fitKey = route.points.map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`).join('|') + '|' + route.crzFt;
    if (fitKey !== bboxKey) {
      bboxKey = fitKey; flyT = 0; flying = false;
      const next = fit();
      if (next) { fitView = next; frameTo(next); }
    }
    placePlane();
    labelsStale = true;
    notifyFlight();
    invalidate();
  }

  // User input acts on the chase offsets while following, on the orbit framing otherwise.
  function userMove(onChase, onView) {
    if (!view) return;
    if (followK > 0.5) onChase();
    // Grabbing the map during a transition takes over from the picture on screen.
    else { view = onView(tweenFrom && followK === 0 ? shown : view); tweenFrom = null; tweenK = 1; }
    invalidate();
  }

  return {
    // Plans arrive on every MCDU key press: keep the latest and apply it only while running (or on start()),
    // and skip snapshots identical to the one already drawn.
    setPlan(snap) { pending = snap; if (running) apply(); },
    fly() { if (!route || route.points.length < 2) return; if (flyT >= 1) flyT = 0; flying = true; placePlane(); notifyFlight(); invalidate(); },
    pause() { flying = false; notifyFlight(); invalidate(); },
    /** Scrub to fraction t ∈ [0, 1] of the route (pauses the flight). */
    seek(t) { if (!route || route.points.length < 2) return; flying = false; flyT = clamp(t, 0, 1); placePlane(); notifyFlight(); invalidate(); },
    setFollow(on) { follow = !!on; invalidate(); },
    orbitBy(dx, dy) {
      userMove(() => {
        const o = orbit({ az: chase.az, el: chase.el }, dx, dy, size.w, size.h);
        chase.az = o.az; chase.el = o.el;
      }, (v) => orbit(v, dx, dy, size.w, size.h));
    },
    zoomBy(factor) {
      userMove(() => { chase.zoom = clamp(chase.zoom * factor, 0.4, 3); }, (v) => zoom(v, factor, fitView.dist));
    },
    resetView() {
      chase.az = 0; chase.el = (18 * Math.PI) / 180; chase.zoom = 1;
      if (!view) return;
      if (shown && !motion.matches) { tweenFrom = shown; tweenK = 0; }
      view = fitView;
      invalidate();
    },
    resize(w, h) {
      if (w < 1 || h < 1 || (w === size.w && h === size.h)) return;
      size.w = w; size.h = h;
      renderer.setSize(w, h, false);
      cam.aspect = w / h; cam.updateProjectionMatrix();
      const next = fit();
      if (next) { view = fitView && view ? refit(view, fitView, next) : next; fitView = next; }
      labelsStale = true;
      // setSize cleared the canvas: redraw now so it does not flash for a frame.
      if (running) render(); else dirty = true;
    },
    start() { if (!running) { running = true; last = 0; apply(); invalidate(); } },
    stop() { running = false; cancelAnimationFrame(raf); raf = 0; },
    dispose() {
      this.stop();
      disposeGroup(routeGroup);
      routeMat.dispose();
      scene.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => x.dispose()); });
      renderer.forceContextLoss(); // release the context now instead of at GC
      renderer.dispose();
    },
    get frames() { return frames; },
    /** On-screen size of the plane (px, largest side of its projected bounding box). */
    get planePx() {
      if (!plane.visible) return 0;
      plane.updateMatrixWorld(true); cam.updateMatrixWorld();
      const b = new Box3().setFromObject(plane), xs = [], ys = [];
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
        const v = new Vector3(x, y, z).project(cam); xs.push(((v.x + 1) / 2) * size.w); ys.push(((1 - v.y) / 2) * size.h);
      }
      return Math.round(Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)));
    },
    get debug() {
      const deg = (r) => Math.round((r * 1800) / Math.PI) / 10;
      return { points: route?.points.length ?? 0, color, flying, t: flyT, renders, rebuilds, planePx: this.planePx, plane: plane.position.toArray().map((n) => Math.round(n * 10) / 10),
        idle: !raf, follow, followK, bank: Math.round(bank * 10) / 10, draw: drawK, lineColor: `#${routeMat.color.getHexString()}`,
        view: shown && { az: deg(shown.az), el: deg(shown.el), dist: Math.round(shown.dist), fitDist: Math.round(fitView.dist) } };
    },
  };
}
