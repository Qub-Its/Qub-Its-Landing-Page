// State of the study page: the panel, the chosen item, the sounds and the clock that moves the slow things.
import { deskOf } from '../../shared/overhead/desk.js';
import { createPanelSound } from '../../shared/overhead/sound.js';
import { createProgress } from './progress.js';

/** @typedef {ReturnType<typeof createStore>} Store */
/** @param {import('../../shared/overhead/kit.js').Kit} kit @param {string} KEY where the settings of the visitor are kept @param {string} PROGRESS where what they have completed is */
export function createStore(kit, KEY, PROGRESS) {
  const { O: { gauges, lights, towards }, P: { BY_ID, LAMPS } } = kit;
  /** @returns {{ sound?: boolean }} */
  function load() { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }
  function save(/** @type {object} */ part) { try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...part })); } catch { /* private window: it is simply not kept */ } }
  const keep = createProgress(PROGRESS, KEY);
  /** Tours and questions done; replaced with every change. */
  const study = $state({ progress: keep.loadProgress() });
  const stored = load();

  const ui = $state({ item: /** @type {string|null} */ (null), at: /** @type {string|number} */ (''), open: false, lamp: /** @type {'off'|'dim'|'bright'} */ ('off'), lamps: /** @type {Record<string, 'off'|'dim'|'bright'>} */ ({}), shown: /** @type {string|null} */ (null), reading: true, sound: stored.sound !== false, caption: '' });
  /** What the drawing shows; replaced only when something changes. */
  let picture = $state.raw(/** @type {{ sw: Record<string, string|number>, guards: Record<string, boolean>, lights: Record<string, 'off'|'dim'|'bright'>, gauges: ReturnType<typeof gauges> }} */ (/** @type {any} */ (null)));
  const shown = { get now() { return picture; } };

  // ---- Sound: created in the first gesture that makes a noise ----
  let panel = /** @type {ReturnType<typeof createPanelSound>|null} */ (null), context = /** @type {AudioContext|null} */ (null), names = /** @type {Record<string, string>} */ ({}), captionUntil = 0;
  function setCaptions(/** @type {Record<string, string>} */ c) { names = c; }
  function play(/** @type {import('../../shared/overhead/sound.js').Sound} */ id) {
    if (names[id]) { ui.caption = names[id]; captionUntil = performance.now() + 2200; }
    if (!ui.sound) return;
    if (!context) { try { context = new AudioContext({ latencyHint: 'interactive' }); } catch { return; } const limit = context.createDynamicsCompressor(), g = context.createGain(); g.gain.value = 0.7; g.connect(limit).connect(context.destination); panel = createPanelSound(context, g); }
    if (context.state !== 'running') context.resume().catch(() => {});
    panel?.play(id);
  }
  function toggleSound() { ui.sound = !ui.sound; if (!ui.sound) panel?.stop(); save({ sound: ui.sound }); }

  /** Moves that the visitor makes, for the tours. @type {Set<(id: string, to: string|number) => void>} */
  const movers = new Set();
  const desk = deskOf(kit, { play, quiet: () => panel?.stop(), playing: () => panel?.playing() ?? null, moved: (id, to) => { for (const fn of movers) fn(id, to); } });
  const rest = () => { desk.settle(); panel?.stop(); };

  function select(/** @type {string|null} */ id) { if (ui.item === id) return; ui.item = id; desk.s.show = null; desk.changed = true; publish(); }
  const card = {
    set: (/** @type {string} */ id, /** @type {string|number} */ to) => { desk.set(id, to); publish(); }, cover: (/** @type {string} */ id, /** @type {boolean} */ open) => { desk.cover(id, open); publish(); },
    turn: (/** @type {string} */ id, /** @type {number} */ dir) => { desk.to(id, towards(desk.s, id, dir)); publish(); }, show: (/** @type {string|null} */ id) => { desk.s.show = id; publish(); },
  };
  let last = '';
  function publish() {
    const { s } = desk, now = { sw: { ...s.sw }, guards: { ...s.guards }, lights: lights(s), gauges: gauges(s) }, key = JSON.stringify(now); desk.changed = false;
    if (key !== last) { last = key; picture = now; }
    if (ui.item) { ui.at = s.sw[ui.item] ?? ''; ui.open = !!s.guards[ui.item]; ui.lamp = now.lights[ui.item] ?? 'off'; ui.lamps = Object.fromEntries(LAMPS.filter((l) => l.of === ui.item).map((l) => [l.id, now.lights[l.id]])); ui.shown = s.show; }
  }
  function reset(/** @type {string} */ preset) { desk.reset(preset); publish(); }
  /** @param {(now: number) => void} each what else happens in every frame @returns {() => void} */
  function start(each) {
    let raf = 0, before = performance.now(), at = 0;
    const frame = (/** @type {number} */ now) => { raf = requestAnimationFrame(frame); const dt = Math.min(0.25, (now - before) / 1000); before = now; each(now); desk.tick(now, dt); panel?.tick(); if (ui.caption && now > captionUntil && !panel?.playing()) ui.caption = ''; if (desk.changed || now - at > 100) { at = now; publish(); } };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); rest(); context?.close().catch(() => {}); context = null; panel = null; };
  }
  publish();
  const isControl = (/** @type {string} */ id) => !['light', 'gauge'].includes(BY_ID[id].kind);
  return { keep, study, ui, shown, setCaptions, toggleSound, movers, desk, rest, select, card, publish, reset, start, isControl, kit };
}
