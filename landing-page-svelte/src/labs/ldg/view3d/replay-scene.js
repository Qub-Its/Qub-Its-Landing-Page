// What the replay adds to the world of the landing simulator: the aircraft from outside, its shadow, tyre smoke, the
// path flown and the 3° path. Takes THREE as a parameter; world3d.js owns the renderer and adds the group to its world
// (x east, y up, −z north, metres from the threshold).
import { buildA320, setControls } from '../../shared/three/aircraft.js';
import { buildSmoke } from '../../shared/three/fx.js';

const RAD = Math.PI / 180;
/** The model has its wheels 4.2 m below the centre of gravity and the simulation 2.59 m: the model is raised by the difference. */
export const MODEL_RISE = 4.2 - 2.59;
/** The aircraft of the replay. flaps: angle by lever position, deg (illustrative, as in the PFD trainer's exterior view); half: right half of its outline from above, [right, forward] in metres. */
const A320 = {
  build: buildA320, set: setControls, rise: MODEL_RISE, flaps: [0, 8, 18, 24, 35],
  half: [[0, 18.5], [1.4, 17], [2, 14], [2, 2], [17.8, -6], [17.8, -7.6], [9, -6], [2, -5], [1.6, -12], [1.2, -14.5], [6, -17.6], [6, -18.7], [0.8, -17.6], [0, -18.8]],
};

/** One mesh per material for what does not move, and the same inside each moving part: the cabin windows alone are 86 meshes. @param {any} THREE @param {any} model */
export function bakeStatic(THREE, model) {
  const moving = new Set(Object.values(model.userData.surfaces)), empty = new THREE.BufferGeometry(), back = model.matrixWorld.clone();
  model.updateMatrixWorld(true);
  const bake = (/** @type {any} */ root) => {
    const groups = new Map(), old = [], inner = []; back.copy(root.matrixWorld).invert();
    const visit = (/** @type {any} */ o) => {
      if (o !== root && moving.has(o)) { inner.push(o); return; }
      if (o.isMesh && !(o === root && moving.has(o))) { if (!groups.has(o.material)) groups.set(o.material, []); groups.get(o.material).push(o.geometry.clone().applyMatrix4(o.matrixWorld).applyMatrix4(back)); old.push(o); }
      for (const c of o.children) visit(c);
    };
    visit(root);
    for (const [material, list] of groups) {
      const parts = list.map((/** @type {any} */ g) => (g.index ? g.toNonIndexed() : g)), geo = new THREE.BufferGeometry();
      for (const name of ['position', 'normal']) {
        const all = new Float32Array(parts.reduce((n, g) => n + g.attributes[name].array.length, 0)); let at = 0;
        for (const g of parts) { all.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
        geo.setAttribute(name, new THREE.BufferAttribute(all, 3));
      }
      const m = new THREE.Mesh(geo, material); m.name = 'static'; root.add(m);
    }
    // The meshes keep their children (moving parts hang from the wing): they only stop drawing themselves.
    for (const o of old) { o.geometry.dispose(); o.geometry = empty; if (!o.children.length) o.removeFromParent(); }
    inner.forEach(bake);
  };
  bake(model);
  return model;
}

/** Colour of the path by sink rate, ft/min: green on the 3° path, amber when steep, red beyond, blue when climbing. */
function sinkColour(vs) {
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), G = [0.1, 0.72, 0.27], A = [0.9, 0.43, 0.05], R = [0.85, 0.08, 0.05], B = [0.1, 0.4, 0.85], d = -vs;
  if (d < 0) return B;
  return d <= 850 ? G : d <= 1100 ? mix(G, A, (d - 850) / 250) : mix(A, R, Math.min(1, (d - 1100) / 400));
}

/**
 * @param {any} THREE needs what buildA320 and buildSmoke need, plus BufferAttribute, BufferGeometry, DirectionalLight, DoubleSide, HemisphereLight, MeshBasicMaterial and ShapeGeometry
 * @param {{ hdg: number }} runway @param {[number, number, number]} sun direction towards the sun
 * @param {typeof A320} craft
 */
export function createReplayScene(THREE, runway, sun, craft = A320) {
  const group = new THREE.Group(); group.visible = false; group.name = 'replay';
  group.add(new THREE.HemisphereLight(0xdfeeff, 0x6d7350, 1.7));
  const light = new THREE.DirectionalLight(0xfff3dd, 2.4); light.position.set(...sun); group.add(light, light.target); // the target too: the group moves with the camera

  const body = new THREE.Group(), model = bakeStatic(THREE, craft.build(THREE)); body.rotation.order = 'YXZ'; model.position.y = craft.rise; body.add(model); group.add(body);

  // Shadow: the outline seen from above, moved away from the sun by the height.
  const { half, flaps: FLAPS } = craft;
  const outline = new THREE.Shape([...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => new THREE.Vector2(x, y)));
  const shadow = new THREE.Mesh(new THREE.ShapeGeometry(outline), new THREE.MeshBasicMaterial({ color: 0x05080a, transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
  shadow.rotation.order = 'YXZ'; shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = 1; group.add(shadow);

  const smoke = buildSmoke(THREE); group.add(smoke);

  // Flat strips in the air, across the runway in use when the recording is loaded.
  let across = [1, 0];
  /** @param {{ x: number, y: number, h: number, colour: number[] }[]} pts @param {number} width */
  const strip = (pts, width) => {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(pts.length * 6), col = new Float32Array(pts.length * 6), idx = [];
    pts.forEach((p, i) => {
      for (const side of [0, 1]) { const w = (side - 0.5) * width; pos.set([p.x + across[0] * w, p.h, -p.y + across[1] * w], (i * 2 + side) * 3); col.set(p.colour, (i * 2 + side) * 3); }
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    });
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
    return geo;
  };
  const material = (opacity) => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity, depthWrite: false });
  const flown = new THREE.Mesh(new THREE.BufferGeometry(), material(0.85)), ideal = new THREE.Mesh(new THREE.BufferGeometry(), material(0.5));
  for (const m of [flown, ideal]) { m.frustumCulled = false; m.renderOrder = 2; group.add(m); }
  let times = /** @type {number[]} */ ([]), contacts = /** @type {any[]} */ ([]);
  const controls = { aileron: 0, elevator: 0, flaps: 0, gear: true, extension: 1, spoilers: 0, reverse: 0, rudder: 0, compression: { n: 0, l: 0, r: 0 }, fan: 0, rolled: 0, t: 0, landing: true, pxPerRad: /** @type {number|undefined} */ (undefined) };
  let before = NaN;

  return {
    group,
    /**
     * A new recording. path: wheels along the flight, metres, with the sink rate; line: the ideal path of the wheels.
     * @param {{ contacts: any[], path: { t: number, x: number, y: number, h: number, vs: number }[], line: { x: number, y: number, h: number }[] }} r
     */
    load(r) {
      across = [Math.cos(runway.hdg * RAD), Math.sin(runway.hdg * RAD)];
      contacts = r.contacts; times = r.path.map((p) => p.t);
      flown.geometry.dispose(); flown.geometry = strip(r.path.map((p) => ({ ...p, h: Math.max(0.15, p.h), colour: sinkColour(p.vs) })), 1.6);
      ideal.geometry.dispose(); ideal.geometry = strip(r.line.map((p) => ({ ...p, h: Math.max(0.15, p.h), colour: [0.55, 0.85, 1] })), 0.8);
    },
    /** @param {import('../lib/schema.js').LdgState} s @param {boolean} showPath @param {number} [pxPerRad] size of the picture, for the lamps */
    update(s, showPath, pxPerRad) {
      body.position.set(s.x, s.h, -s.y); body.rotation.set(s.pitch * RAD, -s.hdg * RAD, -s.bank * RAD);
      const c = controls, f = Math.min(FLAPS.length - 2, Math.floor(s.flaps));
      c.aileron = s.stick.roll; c.elevator = s.stick.pitch; c.flaps = FLAPS[f] + (FLAPS[f + 1] - FLAPS[f]) * (s.flaps - f); c.gear = s.gear > 0.5; c.extension = s.gear; c.spoilers = s.spoilers; c.reverse = s.rev; c.rudder = s.rudder;
      c.compression.n = s.legs.n.c; c.compression.l = s.legs.l.c; c.compression.r = s.legs.r.c;
      // Fans and wheels turn with the clock of the recording, also backwards. The fan is slower than the real one: at its speed it would seem to stand still.
      const d = Math.abs(s.t - before) < 1 ? s.t - before : 0; before = s.t;
      c.fan = (c.fan + d * s.n1 * 0.095) % (2 * Math.PI); if (s.wow.l || s.wow.r) c.rolled += d * s.gs * 0.514444; c.t = s.t; c.pxPerRad = pxPerRad;
      craft.set(model, c);
      const drop = Math.max(0, s.h - 2.3) / sun[1];
      shadow.position.set(s.x - sun[0] * drop, 0.03, -s.y - sun[2] * drop); shadow.rotation.y = -s.hdg * RAD; shadow.material.opacity = 0.45 * Math.max(0.25, 1 - s.h / 260);
      smoke.userData.update(contacts, s.t, s.windNow);
      flown.visible = ideal.visible = showPath;
      if (showPath) { let n = 0; while (n < times.length && times[n] <= s.t) n++; flown.geometry.setDrawRange(0, Math.max(0, n - 1) * 6); }
    },
  };
}
