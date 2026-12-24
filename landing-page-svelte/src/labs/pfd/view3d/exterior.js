// WebGL scene for the PFD trainer's 3D exterior view. The only module that imports three.js; loaded with a
// dynamic import() by Exterior3d.svelte so three lands in its own chunk. Pure view of the flight state.
// Named imports (not `import * as`) so Vite can tree-shake three; THREE below is the subset this view and
// buildA320 use.
import {
  ArrowHelper, BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Fog, Group, HemisphereLight, LatheGeometry, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Shape, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { buildA320, setControls, FLAP_DEG } from '../../shared/three/aircraft.js';
import { angleDelta, damp, easeInOut, lerp3 } from '../../shared/three/motion.js';
import { buildGroundGrid } from '../../shared/three/ground-grid.js';
import { poseFrom, aoaArc, groundDrop, CAMERAS, cameraOffset } from './pose.js';

const THREE = { ArrowHelper, BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Fog, Group, HemisphereLight, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Shape, Vector2, Vector3, WebGLRenderer, LatheGeometry };

const CELL = 50, KT = 0.5144, RWY_W = 45, DASH = 60;
const ARC_N = 24, ARC_R = 34;

/**
 * @param {HTMLCanvasElement} canvas
 * @param {() => import('../lib/schema.js').FlightState} getState
 * @param {{camera?: 'side'|'rear'|'q34', debugFail?: boolean}} [opts]
 */
export async function createExteriorView(canvas, getState, { camera = 'side', debugFail = false } = {}) {
  let renderer;
  try {
    if (debugFail) throw new Error('forced');
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch {
    throw new Error('webgl-unavailable');
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x3d86c6);
  scene.fog = new THREE.Fog(0x9fc3e0, 600, 2200);
  scene.add(new THREE.HemisphereLight(0xe6f2ff, 0x6b4a2a, 1.3));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(40, 80, 30); scene.add(sun);

  // Ground at the real height below the aircraft (radio altitude), so takeoff, flare and climb read as such.
  const ground = buildGroundGrid(THREE, { cell: CELL });
  scene.add(ground);
  // Runway under the wheels while on the ground: a strip along the heading with a scrolling centre line.
  const runway = new THREE.Group(); runway.visible = false; scene.add(runway);
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(RWY_W, 1600), new THREE.MeshBasicMaterial({ color: 0x3a3f44 }));
  strip.rotation.x = -Math.PI / 2; runway.add(strip);
  const dashes = new THREE.Group(); runway.add(dashes);
  const dashGeo = new THREE.PlaneGeometry(0.9, DASH / 2), dashMat = new THREE.MeshBasicMaterial({ color: 0xe8eef2 });
  for (let i = -13; i <= 13; i++) {
    const d = new THREE.Mesh(dashGeo, dashMat);
    d.rotation.x = -Math.PI / 2; d.position.set(0, 0.05, i * DASH); dashes.add(d);
  }
  // Blob shadow: reads height and bank against the ground when low.
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.scale.set(13, 18, 1); scene.add(shadow);

  const body = new THREE.Group(); body.rotation.order = 'YXZ'; scene.add(body);
  const model = buildA320(THREE); body.add(model);
  // Body axis (white) and AoA arc (amber), both in the body frame.
  const axis = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -19), new THREE.Vector3(0, 0, -48)]),
    new THREE.LineBasicMaterial({ color: 0xffffff }));
  body.add(axis);
  const arcPos = new Float32Array(ARC_N * 3);
  const arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPos, 3));
  const arc = new THREE.Line(arcGeo, new THREE.LineBasicMaterial({ color: 0xf3a533 }));
  body.add(arc);
  const fpvArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, 0), 48, 0x45df80, 6, 3.5);
  scene.add(fpvArrow);

  const cam = new THREE.PerspectiveCamera(38, 1, 1, 5000);
  const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // Camera: an offset in the heading frame (right, up, forward) that eases between presets, on a heading that
  // trails the aircraft's, so a turn shows as the aircraft yawing in the picture before the camera comes round.
  let camFrom = CAMERAS[camera] ?? CAMERAS.side, camTo = camFrom, camT = 1, camHdg = /** @type {number|null} */ (null);
  const placeCamera = (hdgDeg, dt) => {
    camT = reduced ? 1 : Math.min(1, camT + dt / 0.6);
    camHdg = camHdg == null || reduced ? hdgDeg : camHdg + angleDelta(camHdg, hdgDeg) * damp(dt, 0.9);
    const [x, y, z] = cameraOffset(lerp3(camFrom, camTo, easeInOut(camT)), camHdg);
    cam.position.set(x, y, z); cam.lookAt(0, 0, 0);
  };

  let raf = 0, last = 0, frames = 0, dx = 0, dz = 0, roll = 0;
  let lastPitch = 0, lastBank = 0, ail = 0, elev = 0, flap = 0;
  const v = new THREE.Vector3();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0; last = now;
    const s = getState(), p = poseFrom(s);
    body.rotation.set(p.pitch, p.yaw, p.roll);
    fpvArrow.setDirection(v.set(...p.fpv));
    // AoA arc: from the nose axis to the FPV, in the plane they span (ends on the FPV at any bank).
    arcPos.set(aoaArc(p, ARC_N, ARC_R).points);
    arcGeo.attributes.position.needsUpdate = true;
    // Ground scrolls under the aircraft along the track (IAS as a speed proxy: decorative, not to scale).
    const speed = (Number.isFinite(s.ias) ? s.ias : 0) * KT * Math.cos(p.fpa * Math.PI / 180);
    dx = (dx + p.fpv[0] * speed * dt) % CELL; dz = (dz + p.fpv[2] * speed * dt) % CELL;
    ground.userData.offset.set(dx, dz);
    const y = -groundDrop(s);
    ground.position.y = y;
    // Haze and grid reach further from higher up, so the ground stays readable at any height.
    const u = ground.material.uniforms, h = -y;
    u.uFogNear.value = 600 + 3 * h; u.uFogFar.value = 2200 + 8 * h;
    u.uFadeNear.value = 500 + 2 * h; u.uFadeFar.value = 1800 + 6 * h;
    // Surfaces follow the motion (roll and pitch rate), so they move under the autopilot as well as by hand.
    if (dt > 0) {
      const k = damp(dt, 0.12);
      ail += (Math.max(-1, Math.min(1, (s.bank - lastBank) / dt / 12)) - ail) * k;
      elev += (Math.max(-1, Math.min(1, (s.pitch - lastPitch) / dt / 3)) - elev) * k;
      flap += ((FLAP_DEG[s.flaps] ?? 0) - flap) * damp(dt, 0.8);
    }
    lastBank = s.bank; lastPitch = s.pitch;
    setControls(model, { aileron: ail, elevator: elev, flaps: flap, gear: s.gearDown });
    const onGround = s.radioAlt === 0;
    runway.visible = onGround;
    if (onGround) {
      roll = (roll + speed * dt) % DASH;
      runway.position.y = y + 0.05; runway.rotation.y = p.yaw; dashes.position.z = roll;
    }
    shadow.visible = -y < 400;
    shadow.position.y = y + 0.12; shadow.rotation.z = p.yaw;
    shadow.material.opacity = 0.32 * Math.max(0, 1 - -y / 400);
    placeCamera(Number.isFinite(s.hdg) ? s.hdg : 0, dt);
    renderer.render(scene, cam);
    frames++;
  }

  return {
    setCamera(id) {
      if (id === camera || !CAMERAS[id]) return;
      camFrom = lerp3(camFrom, camTo, easeInOut(camT)); camTo = CAMERAS[id]; camT = 0; camera = id;
    },
    resize(w, h) {
      if (w < 1 || h < 1) return;
      renderer.setSize(w, h, false);
      cam.aspect = w / h; cam.updateProjectionMatrix();
    },
    start() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } },
    stop() { cancelAnimationFrame(raf); raf = 0; },
    dispose() {
      this.stop();
      scene.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => x.dispose()); });
      renderer.forceContextLoss(); // release the context now: reopening would otherwise pile them up until GC
      renderer.dispose();
    },
    get frames() { return frames; },
    /** Rendered camera position (debug/smoke checks). */
    get cameraPosition() { return cam.position.toArray().map((n) => Math.round(n)); },
  };
}
