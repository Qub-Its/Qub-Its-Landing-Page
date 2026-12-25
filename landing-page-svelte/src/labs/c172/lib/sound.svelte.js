// Sound of the page: off until the visitor asks for it. The audio module is loaded, and its context created, in a gesture.
import { flight, onTick, saveSettings, settings } from './flight.svelte.js';

let context = /** @type {AudioContext|null} */ (null), audio = /** @type {ReturnType<typeof import('../audio/audio.js').createAudio>|null} */ (null);
let off = /** @type {(() => void)|null} */ (null), steps = 0, landed = /** @type {any} */ (null), over = false;

const playing = () => !flight.paused && !flight.crashed && !document.hidden;
function listen(/** @type {any} */ s) {
  if (!audio) return;
  if (s.touchdown && s.touchdown !== landed) { if (s.touchdown.kind !== 'crash') audio.event('touchdown', Math.min(1, s.touchdown.vs / 600), Math.min(1, Math.abs(s.touchdown.drift) / 12)); }
  landed = s.touchdown;
  if (s.crashed && !over) audio.event('crash');
  over = !!s.crashed;
  if (++steps % 3 === 0) audio.update(s); // 20 times per second: the ramps fill the gaps
}

/** Call it from a click or a key: browsers refuse sound otherwise. */
export function wakeSound() {
  if (!settings.sound) return;
  if (context) { if (context.state !== 'running') context.resume().catch(() => {}); return; }
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  let ctx;
  try { ctx = context = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
  ctx.resume().catch(() => {});
  import('../audio/audio.js').then((m) => {
    if (context !== ctx) return;
    audio = m.createAudio(ctx); audio.setMuted(!settings.sound); audio.setPlaying(playing()); off = onTick(listen);
  }).catch(() => { if (context === ctx) context = null; ctx.close().catch(() => {}); });
}
export function toggleSound() { settings.sound = !settings.sound; audio?.setMuted(!settings.sound); wakeSound(); saveSettings(); }
/** Call it when the flight pauses, resumes or ends, and when the tab is hidden or shown. */
export function followSound() { const on = playing(); audio?.setPlaying(on); } // read first: an effect depends on it
export function stopSound() { off?.(); off = null; audio?.dispose(); if (!audio) context?.close().catch(() => {}); audio = null; context = null; }
export const debugSound = () => ({ on: settings.sound, context: context?.state ?? null, audio });
