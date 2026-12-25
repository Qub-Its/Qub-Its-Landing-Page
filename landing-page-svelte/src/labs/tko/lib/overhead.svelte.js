// The overhead panel in the simulator: its state, the head in front of it, the fingers over it and its sounds. Loaded with
// its 3D model the first time it is opened. It never changes the flight.
import { BY_ID, ITEMS, MODULES, PLATES } from '../../shared/overhead737/panel.js';
import * as O from '../../shared/overhead737/systems.js';
import * as V from '../../shared/overhead737/view.js';
import { itemAt, moduleAt } from '../../shared/overhead737/panel.js';
import { createGestures } from '../../shared/overhead737/gestures.js';
import { clickOf, createPanelSound, warningOf } from '../../shared/overhead737/sound.js';
import { buildOverhead737 } from '../../shared/three/overhead-737.js';
import { damp } from '../../shared/three/motion.js';
import { LOOK_DOWN } from '../../ldg/lib/camera.js';
import { FLAPS } from './aircraft-737.js';

/** How long a tap keeps a sprung switch, or a test, before letting it go, ms. */
const BACK = { switch: 700, button: 1500 };
/** Smallest height on the screen, px, at which a finger can choose the half of a switch. */
const FINGER = 34;

/** @param {{ view: { addOverhead: (build: typeof buildOverhead737, small: boolean) => ReturnType<typeof buildOverhead737> }, bus: () => { ctx: AudioContext, out: AudioNode }|null, caption: (text: string) => void, sounds: Record<string, string>, coarse: boolean }} o */
export async function createPanel({ view, bus, caption, sounds, coarse }) {
  await Promise.race([Promise.all(['600 20px "IBM Plex Sans"'].map((f) => document.fonts.load(f))).catch(() => {}), new Promise((done) => setTimeout(done, 1500))]);
  const model = view.addOverhead(buildOverhead737, coarse), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let s = O.createOverhead('takeoff'), sound = /** @type {ReturnType<typeof createPanelSound>|null} */ (null), changed = true;
  const ui = $state({ item: /** @type {string|null} */ (null), at: /** @type {string|number} */ (''), open: false, lamp: /** @type {'off'|'dim'|'bright'} */ ('off'), shown: false, reading: true });

  // ---- Moving things ----
  let grabbed = /** @type {string|null} */ (null), back = /** @type {{ id: string, at: number }|null} */ (null), turning = 0;
  const play = (/** @type {import('../../shared/overhead737/sound.js').Sound|null} */ id) => { if (!id) return; if (!sound) { const b = bus(); if (b) sound = createPanelSound(b.ctx, b.out); } sound?.play(id); if (sounds[id]) caption(sounds[id]); };
  const quiet = () => sound?.stop();
  function letGo(/** @type {string} */ id) { if (O.release(s, id)) { play(clickOf(BY_ID[id])); if (id !== 'hornCut') quiet(); changed = true; } }
  function settle() { if (back) { const { id } = back; back = null; letGo(id); } if (grabbed) { const id = grabbed; grabbed = null; letGo(id); } turning = 0; }
  function to(/** @type {string} */ id, /** @type {string|number|null} */ next) {
    if (next === null) return false;
    settle();
    if (!O.move(s, id, next)) return false;
    changed = true; const item = BY_ID[id]; play(clickOf(item));
    if (id === 'hornCut') { if (sound?.playing() === 'horn') quiet(); else play('horn'); } else play(warningOf(item, next));
    return true;
  }
  /** A tap or the start of a hold: opens the guard, or moves the control. @param {string} id @param {number} dir */
  function act(id, dir) { if (BY_ID[id].guard && !s.guards[id]) { cover(id, true); return false; } return to(id, O.towards(s, id, dir)); }
  function cover(/** @type {string} */ id, /** @type {boolean} */ open) { settle(); if (O.guard(s, id, open)) { play('guard'); changed = true; } }
  /** Lets a sprung control go after a while. */
  const later = (/** @type {string} */ id) => { if (O.sprung(s, id)) back = { id, at: performance.now() + (BY_ID[id].kind === 'button' ? BACK.button : BACK.switch) }; };

  // ---- Head in front of the panel ----
  const box = { width: 1, height: 1, left: 0, bottom: 0 }, pane = () => ({ aspect: box.width / box.height, left: box.left / box.width, bottom: box.bottom / box.height });
  const cam = { x: V.STRIP.w / 2, v: 0, d: 1 }, goal = { ...cam }, head = [0, 0, 0]; let moved = false, near = 0, before = 0, still = 0, spot = '';
  const mm = (d = cam.d) => V.seenHeight(d, pane().aspect) / box.height; // mm per px
  function whole() { goal.x = V.STRIP.w / 2; goal.d = V.fit(PLATES.fwd.w + 16, PLATES.fwd.h + 16, pane()); goal.v = V.STRIP.fwd + PLATES.fwd.h / 2; V.clampCamera(goal, pane()); }
  /** Brings a rectangle of a plate to the middle. */
  function bring(/** @type {import('../../shared/overhead737/panel.js').PlateId} */ plate, x, y, w, h, closer = true) { const d = V.fit(w, h, pane()); goal.x = x + w / 2; goal.v = V.stripOf(plate, y + h / 2); goal.d = closer ? Math.min(goal.d, Math.max(V.NEAR, d)) : d; V.clampCamera(goal, pane()); }
  /** Shows an item chosen from the card, if it is out of sight. */
  function find(/** @type {string} */ id) {
    const i = BY_ID[id], m = MODULES.find((q) => q.id === i.module), o = pane(), h = V.seenHeight(goal.d, o.aspect), hw = (h * o.aspect * (1 - o.left)) / 2, hh = (h * (1 - o.bottom)) / 2;
    if (!m) return; if (coarse && 20 / mm(goal.d) < FINGER) { bring(m.plate, m.x - 4, m.y - 4, m.w + 8, m.h + 8); }
    else if (Math.abs(i.x - goal.x) > hw - 20 || Math.abs(V.stripOf(i.plate, i.y) - goal.v) > hh - 20) { goal.x = i.x; goal.v = V.stripOf(i.plate, i.y); V.clampCamera(goal, o); }
  }
  function select(/** @type {string|null} */ id, show = false) { moved = true; if (ui.item !== id) { s.show = null; ui.item = id; model.choose(id); changed = true; } if (id && show) find(id); }

  // ---- Fingers ----
  const under = (/** @type {number} */ x, /** @type {number} */ y) => V.hit(cam, pane(), (x / box.width) * 2 - 1, 1 - (y / box.height) * 2);
  /** Item under a point, and which half of it: −1 up or left, 1 down or right. */
  function target(/** @type {number} */ x, /** @type {number} */ y) { const p = under(x, y), i = p && itemAt(p.plate, p.x, p.y, coarse ? 5 : 3); return { p, i, dir: !p || !i ? 0 : i.kind === 'toggle' && !i.across ? (p.y < i.y ? -1 : 1) : p.x < i.x ? -1 : 1 }; }
  const fingers = createGestures({
    tap(x, y) {
      const { p, i, dir } = target(x, y); if (!p) return;
      const m = moduleAt(p.plate, p.x, p.y), tiny = coarse && 20 / mm() < FINGER;
      if (tiny && m) { bring(m.plate, m.x - 4, m.y - 4, m.w + 8, m.h + 8); select(i?.id ?? null); return; }
      select(i?.id ?? null);
      if (i && i.kind !== 'light' && i.kind !== 'gauge' && act(i.id, dir)) later(i.id);
    },
    hold(x, y) {
      const { i, dir } = target(x, y); if (!i || (coarse && 20 / mm() < FINGER)) return false;
      if (i.kind === 'dial') { select(i.id); act(i.id, dir); grabbed = i.id; turning = dir; return true; }
      const next = i.kind === 'light' || i.kind === 'gauge' || (i.guard && !s.guards[i.id]) ? null : O.towards(s, i.id, dir);
      if (next === null || !(i.kind === 'button' ? !i.latch : i.rest?.[String(next)] !== undefined)) return false;
      select(i.id); if (to(i.id, next)) grabbed = i.id; return true;
    },
    repeat() { if (grabbed && turning) { const id = grabbed, d = turning; to(id, O.towards(s, id, d)); grabbed = id; turning = d; } },
    release: settle,
    pan(dx, dy) { moved = true; goal.x = cam.x -= dx * mm(); goal.v = cam.v -= dy * mm(); V.clampCamera(cam, pane()); V.clampCamera(goal, pane()); goal.x = cam.x; goal.v = cam.v; },
    zoom,
  });
  function zoom(/** @type {number} */ k, /** @type {number} */ x, /** @type {number} */ y) {
    // The point under the fingers stays there.
    moved = true;
    const o = pane(), cx = x - (box.width + box.left) / 2, cy = y - (box.height - box.bottom) / 2, d0 = goal.d; goal.d = Math.min(V.farthest(o), Math.max(V.NEAR, goal.d / k)); const m = mm(d0) - mm(goal.d);
    goal.x += cx * m; goal.v += cy * m; V.clampCamera(goal, o);
  }
  const local = (/** @type {any} */ e) => { const r = e.currentTarget.getBoundingClientRect(); return /** @type {[number, number]} */ ([e.clientX - r.left, e.clientY - r.top]); };

  const order = ITEMS.filter((i) => i.kind !== 'gauge' || i.text !== 'irsKeys');
  let shownFor = '';
  function publish() {
    const lights = O.lights(s), key = `${ui.item}`; model.setState(s, lights, O.gauges(s));
    if (ui.item) { const i = BY_ID[ui.item]; ui.at = s.sw[i.id] ?? ''; ui.open = !!s.guards[i.id]; ui.lamp = lights[i.id] ?? 'off'; ui.shown = s.show === i.id; }
    shownFor = key;
  }
  let shownAt = 0;
  publish();

  return {
    ui, order, items: BY_ID,
    select, find, whole() { whole(); moved = false; },
    /** The part of the picture that the card covers, px. @param {number} width @param {number} height @param {number} left @param {number} bottom */
    resize(width, height, left, bottom) { Object.assign(box, { width: Math.max(1, width), height: Math.max(1, height), left, bottom }); if (!moved) { whole(); if (near < 0.5) Object.assign(cam, goal); } else { V.clampCamera(goal, pane()); } },
    step(/** @type {number} */ n) { const i = order.findIndex((q) => q.id === ui.item); select(order[(i + n + order.length + (i < 0 && n < 0 ? 1 : 0)) % order.length].id, true); },
    /** From the card. */ set(/** @type {string} */ id, /** @type {string|number} */ next) { if (to(id, next)) later(id); },
    turn(/** @type {string} */ id, /** @type {number} */ dir) { to(id, O.towards(s, id, dir)); },
    cover,
    show(/** @type {boolean} */ on) { s.show = on ? ui.item : null; changed = true; },
    /** The setting for takeoff again. */ reset() { settle(); quiet(); s = O.createOverhead('takeoff'); s.show = null; changed = true; },
    /** The view closes, the page loses the focus or the flight is paused. */ rest() { fingers.cancel(); settle(); quiet(); },
    /** Jumps to the panel, without the movement of the head. */ jump() { near = 1; },
    /**
     * Once per frame. `look` and `fov` of the cabin are mixed with the ones in front of the panel. @param {any} a flight state @param {boolean} open
     * @param {{ yaw: number, pitch: number }} look @param {number} fov @returns {{ look: { yaw: number, pitch: number }, fov: number, head: number[] }|null} null once the head is back in its place
     */
    update(a, open, look, fov) {
      const now = performance.now(), dt = Math.min(0.1, (now - before) / 1000); before = now;
      if (open) {
        const c = s.ctx, flaps = Number(FLAPS[a.flapSel]) || 0;
        if (c.onGround !== a.onGround || c.flaps !== flaps || Math.abs(c.gear - a.gear) > 0.005) changed = true;
        c.onGround = a.onGround; c.alt = a.alt; c.flaps = flaps; c.gear = a.gear;
        if (back && now >= back.at) settle();
        fingers.tick(now); sound?.tick(); O.advance(s, dt);
        // Lights that go out by themselves after a while, and gauges: ten times a second is enough.
        if (changed || now - shownAt > 100) { changed = false; shownAt = now; publish(); }
      } else if (changed && shownFor !== '-') { changed = false; publish(); }
      near = calm.matches ? Number(open) : open ? Math.min(1, near + dt / 0.7) : Math.max(0, near - dt / 0.5);
      if (!near) return null;
      const k = calm.matches ? 1 : damp(dt, 0.1), o = pane(); for (const q of /** @type {const} */ (['x', 'v', 'd'])) cam[q] += (goal[q] - cam[q]) * k;
      const moving = Math.abs(cam.x - goal.x) + Math.abs(cam.v - goal.v) > 0.4 || Math.abs(cam.d / goal.d - 1) > 0.002; if (moving || near < 1) still = now;
      const id = [cam.x, cam.v, cam.d, box.width, box.height].map((q) => q.toFixed(1 + Number(q < 9) * 2)).join();
      if (now - still > 160 && id !== spot) { spot = id; sharpen(o); }
      const p = V.cameraPose(cam, o), m = near * near * (3 - 2 * near), mix = (/** @type {number} */ x, /** @type {number} */ y) => x + (y - x) * m;
      for (let i = 0; i < 3; i++) head[i] = p.pos[i] * m;
      return { look: { yaw: mix(look.yaw, 0), pitch: mix(look.pitch, p.pitch + LOOK_DOWN) }, fov: mix(fov, V.fovOf(o.aspect)), head };
    },
    /** Pointer handlers of the canvas. */
    pointer: {
      down(/** @type {PointerEvent} */ e) { if (e.button !== 0) return; /** @type {Element} */ (e.currentTarget).setPointerCapture(e.pointerId); fingers.down(e.pointerId, ...local(e), performance.now()); },
      move(/** @type {PointerEvent} */ e) { fingers.move(e.pointerId, ...local(e)); },
      up(/** @type {PointerEvent} */ e) { if (e.type === 'pointercancel') fingers.cancel(); else fingers.up(e.pointerId); },
      wheel(/** @type {WheelEvent} */ e) { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)), ...local(e)); },
    },
    /** For the debug hook and the tests in a browser: where an item is on the screen, px. */
    where(/** @type {string} */ id, dy = 0) { const i = BY_ID[id], o = pane(), h = mm(); return { x: (box.width + box.left) / 2 + (i.x - cam.x) / h, y: (box.height - box.bottom) / 2 + (V.stripOf(i.plate, i.y + dy) - cam.v) / h, px: 20 / h, o }; },
    debug: () => ({ item: ui.item, sw: { ...s.sw }, guards: { ...s.guards }, lights: Object.entries(O.lights(s)).filter(([, v]) => v !== 'off').map(([k]) => k), playing: sound?.playing() ?? null, near, cam: { ...cam } }),
  };

  /** Paints what is in sight with the detail of the screen, when the plates do not have enough. */
  function sharpen(/** @type {import('../../shared/overhead737/view.js').Window} */ o) {
    const px = 1 / (mm() / Math.min(2, devicePixelRatio || 1)); if (px < model.density * 1.1) { model.showSharp(null); return; }
    const c = V.hit(cam, o, o.left, o.bottom); if (!c) { model.showSharp(null); return; }
    const h = V.seenHeight(cam.d, o.aspect) * 1.06, w = h * o.aspect, P = PLATES[c.plate], cx = cam.x - (w * o.left) / 2, cy = cam.v - (c.plate === 'fwd' ? V.STRIP.fwd : 0) + (h * o.bottom) / 2;
    const x0 = Math.max(0, cx - w / 2), y0 = Math.max(0, cy - h / 2), x1 = Math.min(P.w, cx + w / 2), y1 = Math.min(P.h, cy + h / 2);
    model.showSharp(x1 > x0 && y1 > y0 ? { plate: c.plate, x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null);
  }
}
