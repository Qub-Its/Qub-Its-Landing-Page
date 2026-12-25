// The pilot's head (views, free look), the sound and the captions of the 737's cockpit. App.svelte feeds it once per frame;
// the HUD shows its state and the 3D view receives `pose` and `look`. Same idea as the A320's store, without its autothrust
// and radio.
import { fovFor } from '../../ldg/lib/camera.js';
import { createDeckPose, deckPose, LOOK_LIMITS, VIEW_IDS, VIEWS } from './deck-pose.js';
import { createSounds } from './callouts.js';
import { loadSettings, saveSettings } from './settings.js';
import { damp } from '../../shared/three/motion.js';

/** @typedef {keyof typeof VIEWS} ViewId */

/** @param {{ view?: string|null, captions: Record<string, string> }} o view: starts in this view without storing it; captions: text of the calls and effects */
export function createCockpit({ view, captions }) {
  const stored = loadSettings(), known = (/** @type {any} */ id) => (id && Object.hasOwn(VIEWS, id) ? /** @type {ViewId} */ (id) : null);
  const ui = $state({ view: known(view) ?? known(stored.view) ?? 'cabin', sound: stored.sound !== false, blocked: false, caption: '' });

  // ---- Sound: the context is created in the gesture that starts the flight; the module is loaded then ----
  let context = /** @type {AudioContext|null} */ (null), audio = /** @type {ReturnType<typeof import('../../ldg/audio/audio.js').createAudio>|null} */ (null);
  /** Call it from a click, a key or a controller button. */
  function wakeSound() {
    if (!ui.sound) return;
    if (context) { if (context.state !== 'running') context.resume().catch(() => {}); return; }
    // Without a gesture (automatic pilot from the address bar) the browser would refuse it: wait for the first one.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    let ctx;
    try { ctx = context = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
    ctx.resume().catch(() => {});
    Promise.all([import('../../ldg/audio/audio.js'), import('../audio/clips.js')]).then(([m, { clips }]) => { if (context === ctx) { audio = m.createAudio(ctx, { clips }); audio.setMuted(!ui.sound); } })
      .catch(() => { if (context === ctx) context = null; ctx.close().catch(() => {}); });
  }
  function toggleSound() {
    if (ui.sound && ui.blocked) { wakeSound(); return; }
    ui.sound = !ui.sound; audio?.setMuted(!ui.sound); wakeSound(); saveSettings({ sound: ui.sound });
  }

  // ---- Captions: every call is also text ----
  let captionUntil = 0;
  /** A call or an effect. @param {string} id @param {number} [strength] */
  function say(id, strength = 1) {
    audio?.event(id, strength);
    if (captions[id]) { ui.caption = captions[id]; captionUntil = performance.now() + 2200; }
  }
  /** Only the text. @param {string} text */
  function caption(text) { ui.caption = text; captionUntil = performance.now() + 2200; }
  const feed = createSounds(say);

  // ---- Head: the chosen view plus what the pointer has dragged; the drag springs back when released ----
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), drag = { id: -1, x: 0, y: 0, yaw: 0, pitch: 0 };
  const look = { yaw: /** @type {number} */ (VIEWS[ui.view].yaw), pitch: /** @type {number} */ (VIEWS[ui.view].pitch) }, pose = createDeckPose();
  const clampTo = (/** @type {number} */ v, /** @type {number[]} */ [lo, hi]) => Math.min(hi, Math.max(lo, v));
  let fov = /** @type {number} */ (VIEWS[ui.view].fov), last = 0;
  function setView(/** @type {ViewId} */ id) { ui.view = id; drag.yaw = drag.pitch = 0; saveSettings({ view: id }); }

  return {
    ui, look, pose, wakeSound, toggleSound, setView, say, caption,
    /** Where the overhead panel adds its sounds; null until the sound is loaded. */ bus: () => audio?.bus() ?? null,
    /** Every simulation step, for the noises. */ feed,
    nextView() { setView(VIEW_IDS[(VIEW_IDS.indexOf(ui.view) + 1) % VIEW_IDS.length]); },
    /** A new run starts. */
    begin() { ui.caption = ''; },
    /** Once per frame. @param {any} s flight state @param {boolean} flying @param {number} aspect @returns {number} vertical field of view */
    update(s, flying, aspect) {
      deckPose(s, pose);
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
    debug: () => ({ view: ui.view, sound: ui.sound, blocked: ui.blocked, caption: ui.caption, context: context?.state ?? null, voices: audio?.voices() ?? [] }),
    dispose() { audio?.dispose(); if (!audio) context?.close().catch(() => {}); audio = null; context = null; },
  };
}
