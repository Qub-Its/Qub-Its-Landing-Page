<script>
  // The board: the relief model or the flat chart, moved with a finger, the mouse or the keyboard. It only reads lib/store.
  import { onMount } from 'svelte';
  import { createGestures } from '../../shared/overhead737/gestures.js';
  import { createTerrain, loadPicture, terrainUrl } from '../../shared/world/terrain.js';
  import { zonesOver } from '../lib/airspace.js';
  import { feet } from '../lib/rounds.js';
  import { GRID } from '../content/lessons.js';
  import { between, HOME, limit, metresPerPx, pan, turn, zoom } from '../lib/camera.js';
  import { inside, milesBetween } from '../lib/geo.js';
  import { board } from '../lib/store.svelte.js';
  import Flat from './Flat.svelte';
  /** @typedef {import('../lib/geo.js').Metres} Metres */
  /** @type {{ t: any, lang: 'es'|'en', flat: boolean, onflat: (on: boolean) => void, onterrain?: (t: any) => void }} */
  let { t, lang, flat, onflat, onterrain } = $props();
  let host = $state(/** @type {HTMLElement|undefined} */ (undefined)), canvas = $state(/** @type {HTMLCanvasElement|undefined} */ (undefined)), w = $state(0), h = $state(0);
  let view = $state.raw({ ...HOME }), terrain = $state.raw(/** @type {any} */ (null)), model = $state.raw(/** @type {any} */ (null)), status = $state(/** @type {'loading'|'ready'|'none'} */ ('loading')), beat = $state(0), used = $state(false);
  const touch = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, query = new URLSearchParams(location.search);
  const solid = $derived(!flat && status !== 'none'), shown = $derived(flat || status === 'none' ? { ...view, yaw: 0, pitch: 90 } : view);

  // ---- Moving ----
  let trip = 0;
  const stop = () => { cancelAnimationFrame(trip); trip = 0; };
  const move = (/** @type {typeof view} */ v) => { stop(); used = true; view = v; };
  function go(/** @type {typeof view} */ to, ms = 1100) {
    stop(); const from = view; if (calm) { view = to; return; }
    const start = performance.now(), step = (/** @type {number} */ now) => { const k = Math.min(1, Math.max(0, (now - start) / ms)); view = between(from, to, k); trip = k < 1 ? requestAnimationFrame(step) : 0; };
    trip = requestAnimationFrame(step);
  }
  /** A narrow board needs more distance to show the same width. */
  const fit = (/** @type {number} */ dist) => dist * Math.max(1, 1.12 / Math.max(0.4, w / Math.max(1, h)));
  /** @param {number[]} v east, north and distance in km, yaw and pitch */
  export function fly([e, n, dist, yaw = 0, pitch = 60]) { go(limit({ e: e * 1000, n: n * 1000, dist: fit(dist * 1000), yaw, pitch })); }
  export function find(/** @type {Metres} */ at, dist = 24000) { go(limit({ ...view, e: at[0], n: at[1], dist: Math.min(view.dist, fit(dist)) })); }
  /** Zoom that keeps the place under the pointer. */
  function near(/** @type {number} */ k, /** @type {number} */ x, /** @type {number} */ y) {
    const at = pick(x, y), v = zoom(view, k), s = 1 - v.dist / view.dist;
    move(at && inside(at) ? limit({ ...v, e: v.e + (at[0] - view.e) * s, n: v.n + (at[1] - view.n) * s }) : v);
  }
  const pick = (/** @type {number} */ x, /** @type {number} */ y) => { if (solid) return model?.pick(x, y) ?? null; const m = metresPerPx(shown, h); return /** @type {Metres} */ ([view.e + (x - w / 2) * m, view.n - (y - h / 2) * m]); };
  function tap(/** @type {number} */ x, /** @type {number} */ y) { const at = pick(x, y); if (at && inside(at)) board.tap?.(at); }

  const fingers = createGestures({ tap, hold: () => false, repeat() {}, release() {}, pan: (dx, dy) => move(pan(shownNow(), dx, dy, h)), zoom: near });
  const shownNow = () => (solid ? view : { ...view, yaw: 0, pitch: 90 });
  let spin = /** @type {{ x: number, y: number }|null} */ (null);
  const xy = (/** @type {PointerEvent|WheelEvent} */ e) => { const r = /** @type {HTMLElement} */ (host).getBoundingClientRect(); return /** @type {[number, number]} */ ([e.clientX - r.left, e.clientY - r.top]); };
  function down(/** @type {PointerEvent} */ e) { host?.setPointerCapture(e.pointerId); if (solid && e.pointerType === 'mouse' && (e.button === 2 || e.shiftKey)) { spin = { x: e.clientX, y: e.clientY }; return; } if (e.button) return; fingers.down(e.pointerId, ...xy(e), e.timeStamp); }
  function moved(/** @type {PointerEvent} */ e) { if (spin) { move(turn(view, (e.clientX - spin.x) * 0.35, (e.clientY - spin.y) * 0.3)); spin = { x: e.clientX, y: e.clientY }; return; } fingers.move(e.pointerId, ...xy(e)); }
  function up(/** @type {PointerEvent} */ e) { if (spin) { spin = null; return; } fingers.up(e.pointerId); }
  function key(/** @type {KeyboardEvent} */ e) {
    const s = e.shiftKey && solid, act = /** @type {Record<string, () => void>} */ ({
      ArrowLeft: () => move(s ? turn(view, -10, 0) : pan(shownNow(), 60, 0, h)), ArrowRight: () => move(s ? turn(view, 10, 0) : pan(shownNow(), -60, 0, h)), ArrowUp: () => move(s ? turn(view, 0, 6) : pan(shownNow(), 0, 60, h)), ArrowDown: () => move(s ? turn(view, 0, -6) : pan(shownNow(), 0, -60, h)),
      '+': () => move(zoom(view, 1.3)), '=': () => move(zoom(view, 1.3)), '-': () => move(zoom(view, 1 / 1.3)), Enter: () => tap(w / 2, h / 2), ' ': () => tap(w / 2, h / 2),
    })[e.key];
    if (act) { e.preventDefault(); act(); }
  }
  let focused = $state(false);

  onMount(() => {
    let dead = false; const size = new ResizeObserver(([r]) => { w = r.contentRect.width; h = r.contentRect.height; }); if (host) size.observe(host);
    // Preventing the page from scrolling needs a listener that is not passive.
    const wheel = (/** @type {WheelEvent} */ e) => { e.preventDefault(); near(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0022), ...xy(e)); }; host?.addEventListener('wheel', wheel, { passive: false });
    const start = async () => {
      const picture = await loadPicture(/** @type {string} */ (terrainUrl('KSAN'))).catch(() => null); if (dead) return;
      if (picture?.px) { terrain = createTerrain(picture.px); onterrain?.(terrain); }
      try {
        if (!terrain) throw new Error('no-terrain');
        const { createBoard } = await import('../view3d/board3d.js'); if (dead || !canvas) return;
        const made = await createBoard(canvas, terrain, { onframe: () => { beat++; }, onlost: () => { status = 'none'; onflat(true); }, debugFail: query.get('debug3d') === 'nowebgl' });
        if (dead) { made.dispose(); return; }
        model = made; status = 'ready'; if (query.has('debug3d')) /** @type {any} */ (window).__chart3d = made;
      } catch { if (!dead) { status = 'none'; onflat(true); } }
    };
    const quiet = setTimeout(() => { used = true; }, 12000); start();
    const hide = () => model?.run(!document.hidden && solid); document.addEventListener('visibilitychange', hide);
    return () => { dead = true; clearTimeout(quiet); stop(); size.disconnect(); host?.removeEventListener('wheel', wheel); document.removeEventListener('visibilitychange', hide); model?.dispose(); };
  });
  $effect(() => { model?.run(solid && !document.hidden); });
  $effect(() => { if (w && h) model?.resize(w, h); });
  $effect(() => { model?.look(view); });
  $effect(() => { model?.set({ show: board.show, alt: board.alt, marks: board.marks, to: board.to }, board.low, calm); });

  // ---- Names over the drawing ----
  /** Beside the aeroplane: its altitude, and where each airspace over it begins or ends. Only with a few volumes, where they can be read. */
  const heights = $derived.by(() => {
    const { plane, leg, zones } = board.show, at = plane ?? leg?.[0]; if (!at || !solid) return [];
    const marks = Array.isArray(zones) ? [at, ...(leg ? [leg[1]] : [])].flatMap((p) => zonesOver(p).filter((z) => zones.includes(z.id)).map((z) => ({ at: p, ft: z.cls === 'D' ? z.top : z.floor, text: `${z.cls} ${z.cls === 'D' ? t.upTo : t.from} ${feet(z.cls === 'D' ? z.top : z.floor)[lang]}`, tone: z.cls }))) : [];
    return [...marks, { at, ft: board.alt, text: feet(board.alt)[lang], tone: 'me' }];
  });
  const words = $derived([...(board.show.grid ? GRID : []), ...(board.to && board.show.from ? [{ at: /** @type {Metres} */ ([(board.to[0] + board.show.from[0]) / 2, (board.to[1] + board.show.from[1]) / 2]), text: `${milesBetween(board.to, board.show.from).toLocaleString(lang === 'es' ? 'es' : 'en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} NM`, big: true }] : []), ...heights]);
  const tags = $derived.by(() => { void beat; const m = metresPerPx(shown, h); return words.map((x) => ({ ...x, ...(solid ? model?.where(x.at, 'ft' in x ? x.ft : undefined) ?? { seen: false } : { x: w / 2 + (x.at[0] - view.e) / m, y: h / 2 - (x.at[1] - view.n) / m, seen: true }) })).filter((x) => x.seen); });
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div class="table" bind:this={host} role="application" aria-label={t.board} tabindex="0" onpointerdown={down} onpointermove={moved} onpointerup={up} onpointercancel={() => { spin = null; fingers.cancel(); }} oncontextmenu={(e) => e.preventDefault()} onkeydown={key} onfocus={() => { focused = !!host?.matches(':focus-visible'); }} onblur={() => { focused = false; }}>
  <canvas bind:this={canvas} class:off={!solid || status !== 'ready'}></canvas>
  {#if !solid && w && h}<Flat view={shown} {w} {h} {terrain} />{/if}
  {#each tags as x (x.text + x.at)}<span class="tag {'tone' in x ? `at ${x.tone}` : ''}" class:big={'big' in x} style:transform="translate({x.x}px, {x.y}px) translate({'tone' in x ? (x.tone === 'me' ? 'calc(-100% - 30px)' : '14px') : '-50%'}, -50%)">{x.text}</span>{/each}
  {#if focused}<i class="cross" aria-hidden="true"></i>{/if}
  {#if solid && status === 'loading'}<p class="wait" role="status">{t.loading3d}</p>{/if}
</div>
{#if solid && status === 'ready' && !used}<p class="how">{touch ? t.howTouch : t.how}</p>{/if}
{#if solid && status === 'ready'}<button type="button" class="north" onclick={() => go({ ...view, yaw: 0 }, 600)} aria-label={t.north} title={t.north}><svg viewBox="-20 -20 40 40" width="34" height="34" aria-hidden="true" style:transform="rotate({-view.yaw}deg)"><path d="M0-15L6 2H-6Z" fill="#ff6a5a" /><path d="M0 15L6 2H-6Z" fill="#dfe8ee" /></svg></button>{/if}
<div class="tools" role="group" aria-label={t.tools}>
  <button type="button" onclick={() => onflat(!flat)} disabled={status === 'none'} aria-pressed={!flat && status !== 'none'}>3D</button>
  {#if solid}<button type="button" onclick={() => go(turn(view, 45, 0), 500)} aria-label={t.turn} title={t.turn}>↻</button><button type="button" onclick={() => go({ ...view, pitch: view.pitch > 65 ? 45 : view.pitch > 35 ? 24 : 88 }, 500)} aria-label={t.tilt} title={t.tilt}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M3 17L8 11H21L16 17ZM12 3V7M9.5 5L12 2.5L14.5 5" /></svg></button>{/if}
  <button type="button" onclick={() => go(zoom(view, 1.6), 300)} aria-label={t.closer} title={t.closer}>+</button><button type="button" onclick={() => go(zoom(view, 1 / 1.6), 300)} aria-label={t.farther} title={t.farther}>−</button>
</div>

<style>
  .table { position: absolute; inset: 0; overflow: hidden; touch-action: none; cursor: grab; user-select: none; -webkit-user-select: none; outline: none; } .table:active { cursor: grabbing; } .table:focus-visible { box-shadow: inset 0 0 0 3px #fff; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; animation: in .5s ease-out; } .off { display: none; } @keyframes in { from { opacity: 0; } }
  .tag { position: absolute; left: 0; top: 0; padding: 1px 7px; border-radius: 6px; background: #0b0f12d9; font-size: 13px; white-space: nowrap; pointer-events: none; } .tag.big { background: #e0218a; color: #fff; font-weight: 600; font-size: 15px; }
  .tag.at::before { content: ''; position: absolute; top: 50%; width: 12px; border-top: 2px solid currentColor; } .tag.B, .tag.D { border-left: 3px solid; } .tag.B::before, .tag.D::before { right: 100%; } .tag.B { color: #8cc8ff; } .tag.D { color: #8fe6ff; } .tag.me { background: #fff; color: #10202c; font-weight: 700; } .tag.me::before { left: 100%; width: 14px; border-color: #fff; }
  .cross { position: absolute; left: 50%; top: 50%; width: 22px; height: 22px; margin: -11px; border: 2px solid #fff; border-radius: 50%; box-shadow: 0 0 0 2px #0008; pointer-events: none; }
  .wait, .how { position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%); margin: 0; padding: 6px 14px; border-radius: 8px; background: #0b0f12d9; font-size: 14px; pointer-events: none; } .wait { bottom: 50%; } .how { left: 12px; transform: none; max-width: calc(100% - 100px); }
  .north { position: absolute; right: 10px; top: 10px; width: 44px; padding: 0 !important; display: grid; place-items: center; background: #0b0f12d9 !important; border-radius: 50% !important; }
  .tools { position: absolute; right: 10px; bottom: max(10px, env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 6px; } .tools button { width: 44px; padding: 0; font-size: 17px; } .tools button:not([aria-pressed='true']) { background: #0b0f12e0; }
  @media (max-width: 620px) and (orientation: portrait), (max-height: 460px) { .tools { flex-direction: row; } .how { bottom: auto; top: 12px; font-size: 13px; padding: 5px 10px; } }
  @media (prefers-reduced-motion: reduce) { canvas { animation: none; } }
</style>
