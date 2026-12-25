// State of the study page: the panel, the chosen item, the sounds and the clock that moves the slow things.
import { BY_ID } from '../../shared/overhead737/panel.js';
import { createDesk } from '../../shared/overhead737/desk.js';
import { createPanelSound } from '../../shared/overhead737/sound.js';
import { loadProgress } from './progress.js';
import { gauges, lights, towards } from '../../shared/overhead737/systems.js';

const KEY = 'qubits.ovh.v1';
/** @returns {{ sound?: boolean }} */
function load() { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }
function save(/** @type {object} */ part) { try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...part })); } catch { /* private window: it is simply not kept */ } }
/** Tours and questions done; replaced with every change. */
export const study = $state({ progress: loadProgress() });
const stored = load();

export const ui = $state({ item: /** @type {string|null} */ (null), at: /** @type {string|number} */ (''), open: false, lamp: /** @type {'off'|'dim'|'bright'} */ ('off'), shown: false, reading: true, sound: stored.sound !== false, caption: '' });
/** What the drawing shows; replaced only when something changes. */
let picture = $state.raw(/** @type {{ sw: Record<string, string|number>, guards: Record<string, boolean>, lights: Record<string, 'off'|'dim'|'bright'>, gauges: ReturnType<typeof gauges> }} */ (/** @type {any} */ (null)));
export const shown = { get now() { return picture; } };

// ---- Sound: created in the first gesture that makes a noise ----
let panel = /** @type {ReturnType<typeof import('../../shared/overhead737/sound.js').createPanelSound>|null} */ (null), context = /** @type {AudioContext|null} */ (null), names = /** @type {Record<string, string>} */ ({}), captionUntil = 0;
export function setCaptions(/** @type {Record<string, string>} */ c) { names = c; }
function play(/** @type {import('../../shared/overhead737/sound.js').Sound} */ id) {
  if (names[id]) { ui.caption = names[id]; captionUntil = performance.now() + 2200; }
  if (!ui.sound) return;
  if (!context) { try { context = new AudioContext({ latencyHint: 'interactive' }); } catch { return; } const limit = context.createDynamicsCompressor(), g = context.createGain(); g.gain.value = 0.7; g.connect(limit).connect(context.destination); panel = createPanelSound(context, g); }
  if (context.state !== 'running') context.resume().catch(() => {});
  panel?.play(id);
}
export function toggleSound() { ui.sound = !ui.sound; if (!ui.sound) panel?.stop(); save({ sound: ui.sound }); }

/** Moves that the visitor makes, for the tours. @type {Set<(id: string, to: string|number) => void>} */
export const movers = new Set();
export const desk = createDesk({ play, quiet: () => panel?.stop(), playing: () => panel?.playing() ?? null, moved: (id, to) => { for (const fn of movers) fn(id, to); } });
export const rest = () => { desk.settle(); panel?.stop(); };

export function select(/** @type {string|null} */ id) { if (ui.item === id) return; ui.item = id; desk.s.show = null; desk.changed = true; publish(); }
export const card = {
  set: (/** @type {string} */ id, /** @type {string|number} */ to) => { desk.set(id, to); publish(); }, cover: (/** @type {string} */ id, /** @type {boolean} */ open) => { desk.cover(id, open); publish(); },
  turn: (/** @type {string} */ id, /** @type {number} */ dir) => { desk.to(id, towards(desk.s, id, dir)); publish(); }, show: (/** @type {boolean} */ on) => { desk.s.show = on ? ui.item : null; publish(); },
};
let last = '';
export function publish() {
  const { s } = desk, now = { sw: { ...s.sw }, guards: { ...s.guards }, lights: lights(s), gauges: gauges(s) }, key = JSON.stringify(now); desk.changed = false;
  if (key !== last) { last = key; picture = now; }
  if (ui.item) { ui.at = s.sw[ui.item] ?? ''; ui.open = !!s.guards[ui.item]; ui.lamp = now.lights[ui.item] ?? 'off'; ui.shown = s.show === ui.item; }
}
export function reset(/** @type {import('../../shared/overhead737/systems.js').Preset} */ preset) { desk.reset(preset); publish(); }
/** @param {(now: number) => void} each what else happens in every frame @returns {() => void} */
export function start(each) {
  let raf = 0, before = performance.now(), at = 0;
  const frame = (/** @type {number} */ now) => { raf = requestAnimationFrame(frame); const dt = Math.min(0.25, (now - before) / 1000); before = now; each(now); desk.tick(now, dt); panel?.tick(); if (ui.caption && now > captionUntil && !panel?.playing()) ui.caption = ''; if (desk.changed || now - at > 100) { at = now; publish(); } };
  raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); rest(); context?.close().catch(() => {}); context = null; panel = null; };
}
publish();
export const isControl = (/** @type {string} */ id) => !['light', 'gauge'].includes(BY_ID[id].kind);
