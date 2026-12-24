// The pilot's head (views, free look), the sound and the captions of the cockpit. App.svelte feeds it once per frame and
// components/CockpitHud.svelte shows its state; the 3D view receives `pose` and `look`.
import { fovFor } from './camera.js';
import { createCallouts } from './callouts.js';
import { createDeckPose, deckPose, LOOK_LIMITS, VIEW_IDS, VIEWS } from './deck-pose.js';
import { loadSettings, saveSettings } from './settings.js';
import { damp } from '../../shared/three/motion.js';

/** @typedef {keyof typeof VIEWS} ViewId */

/** @param {{ view?: string|null }} [o] view: starts in this view without storing it */
export function createCockpit({ view } = {}) {
  const stored = loadSettings(), known = (id) => (id && id in VIEWS ? /** @type {ViewId} */ (id) : null);
  const ui = $state({ view: known(view) ?? known(stored.view) ?? 'cabin', sound: stored.sound !== false, blocked: false, caption: '' });

  // ---- Sound: the context is created in the gesture that starts the flight; the module is loaded then ----
  let context = /** @type {AudioContext|null} */ (null), audio = /** @type {ReturnType<typeof import('../audio/audio.js').createAudio>|null} */ (null);
  /** Call it from a click, a key or a controller button. */
  function wakeSound() {
    if (!ui.sound) return;
    if (context) { if (context.state !== 'running') context.resume().catch(() => {}); return; }
    // Without a gesture (automatic pilot from the address bar) the browser would refuse it: wait for the first one.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    let ctx;
    try { ctx = context = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
    ctx.resume().catch(() => {});
    import('../audio/audio.js').then((m) => { if (context === ctx) { audio = m.createAudio(ctx); audio.setMuted(!ui.sound); } })
      .catch(() => { if (context === ctx) context = null; ctx.close().catch(() => {}); });
  }
  function toggleSound() {
    if (ui.sound && ui.blocked) { wakeSound(); return; }
    ui.sound = !ui.sound; audio?.setMuted(!ui.sound); wakeSound(); saveSettings({ sound: ui.sound });
  }

  // ---- Captions: every callout and effect is also text ----
  const CAPTION = { retard: 'RETARD', touchdown: 'Toma', spoilers: 'Aerofrenos de tierra desplegados', reverse: 'Reversa', crash: 'Impacto' };
  let captionUntil = 0;
  const feed = createCallouts((id, strength) => {
    audio?.event(id, strength);
    const height = /^h(\d+)$/.exec(id), text = height ? height[1] : CAPTION[id];
    // The spoilers come out an instant after the wheels touch: keep both words.
    if (text) { ui.caption = id === 'spoilers' && ui.caption === CAPTION.touchdown ? `${CAPTION.touchdown} · ${text.toLowerCase()}` : text; captionUntil = performance.now() + (height ? 900 : 1500); }
  });

  // ---- Head: the chosen view plus what the pointer has dragged; the drag springs back when released ----
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), drag = { id: -1, x: 0, y: 0, yaw: 0, pitch: 0 };
  const look = { yaw: /** @type {number} */ (VIEWS[ui.view].yaw), pitch: /** @type {number} */ (VIEWS[ui.view].pitch) }, pose = createDeckPose();
  const clampTo = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
  let fov = /** @type {number} */ (VIEWS[ui.view].fov), last = 0, trimmed = 0.28;
  function setView(/** @type {ViewId} */ id) { ui.view = id; drag.yaw = drag.pitch = 0; saveSettings({ view: id }); }

  return {
    ui, look, pose, wakeSound, toggleSound, setView, feed,
    nextView() { setView(VIEW_IDS[(VIEW_IDS.indexOf(ui.view) + 1) % VIEW_IDS.length]); },
    /** A new run starts: the lever value that stands for the climb detent while the autothrust is on. */
    begin(lever) { trimmed = lever; ui.caption = ''; },
    /** Once per frame. @param {any} s flight state @param {boolean} flying @param {number} aspect @returns {number} vertical field of view */
    update(s, flying, aspect) {
      deckPose(s, trimmed, pose);
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000), k = calm.matches ? 1 : damp(dt, drag.id !== -1 ? 0.03 : 0.14), v = VIEWS[ui.view]; last = now;
      look.yaw += (v.yaw + drag.yaw - look.yaw) * k; look.pitch += (v.pitch + drag.pitch - look.pitch) * k; fov += (v.fov - fov) * k;
      if (audio) { audio.setPlaying(flying); audio.update(s); }
      const blocked = ui.sound && flying && context?.state !== 'running';
      if (blocked !== ui.blocked) ui.blocked = blocked;
      if (ui.caption && now > captionUntil) ui.caption = '';
      return fovFor(aspect, fov);
    },
    /** Pointer handlers of the canvas. */
    pointer: {
      down(/** @type {PointerEvent} */ e) { if (ui.blocked) wakeSound(); if (drag.id !== -1 || e.button !== 0) return; drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; /** @type {Element} */ (e.currentTarget).setPointerCapture(e.pointerId); },
      move(/** @type {PointerEvent} */ e) {
        if (e.pointerId !== drag.id) return;
        const deg = fov / /** @type {Element} */ (e.currentTarget).clientHeight, v = VIEWS[ui.view];
        drag.yaw = clampTo(v.yaw + drag.yaw - (e.clientX - drag.x) * deg, LOOK_LIMITS.yaw) - v.yaw;
        drag.pitch = clampTo(v.pitch + drag.pitch + (e.clientY - drag.y) * deg, LOOK_LIMITS.pitch) - v.pitch;
        drag.x = e.clientX; drag.y = e.clientY;
      },
      up(/** @type {PointerEvent} */ e) { if (e.pointerId === drag.id) { drag.id = -1; drag.yaw = drag.pitch = 0; } },
    },
    /** For the debug hook. */
    debug: () => ({ view: ui.view, sound: ui.sound, blocked: ui.blocked, context: context?.state ?? null, voices: audio?.voices() ?? [] }),
    audio: () => audio,
    dispose() { audio?.dispose(); if (!audio) context?.close().catch(() => {}); audio = null; context = null; },
  };
}
