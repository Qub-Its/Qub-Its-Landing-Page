<script>
  // The board: the relief model or the flat chart, moved with a finger, the mouse or the keyboard. It only reads lib/store.
  import { onMount, untrack } from 'svelte';
  import { createGestures } from '../../shared/overhead/gestures.js';
  import { createTerrain, loadPicture, terrainUrl } from '../../shared/world/terrain.js';
  import { legOf, withMast, zonesOver } from '../lib/airspace.js';
  import { feet } from '../lib/rounds.js';
  import { GRID } from '../content/lessons.js';
  import { between, FOV, HOME, limit, metresPerPx, pan, turn, zoom } from '../lib/camera.js';
  import { inside, milesBetween } from '../lib/geo.js';
  import { arrowsOf, deg3, planeOf } from '../lib/plotter.js';
  import { board } from '../lib/store.svelte.js';
  import Cut from './Cut.svelte';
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
  const move = (/** @type {typeof view} */ v, keep = false) => { stop(); used = true; if (!keep) board.follow = false; view = v; };
  function go(/** @type {typeof view} */ to, ms = 1100) {
    stop(); const from = view; if (calm) { view = to; return; }
    const start = performance.now(), step = (/** @type {number} */ now) => { const k = Math.min(1, Math.max(0, (now - start) / ms)); view = between(from, to, k); trip = k < 1 ? requestAnimationFrame(step) : 0; };
    trip = requestAnimationFrame(step);
  }
  /** A narrow board needs more distance to show the same width. */
  const fit = (/** @type {number} */ dist) => dist * Math.max(1, 1.12 / Math.max(0.4, w / Math.max(1, h)));
  let waiting = /** @type {(() => void)|null} */ (null);
  $effect(() => { if (w && h && waiting) { const f = waiting; waiting = null; untrack(f); } });
  /** @param {number[]} v east, north and distance in km, yaw and pitch */
  export function fly([e, n, dist, yaw = 0, pitch = 60]) {
    if (!w || !h) { waiting = () => fly([e, n, dist, yaw, pitch]); return; }
    // Flat, the side view covers a corner: the route or the aeroplane goes beside it.
    const { leg, plane, trip } = board.show; if (!solid && trip) { frame([...trip.leg]); return; } if (!solid && leg) { frame([...leg]); return; } if (!solid && plane) { frame([[plane[0] - 5500, plane[1] - 5500], [plane[0] + 5500, plane[1] + 5500]]); return; } 
    // On a low board the names of the parallels need room under the note: farther away, and looking more to the north.
    const low = !!board.show.grid && h < 300; go(limit({ e: e * 1000, n: (low ? Math.max(n, 12) : n) * 1000, dist: fit(dist * 1000) * (low ? 1.2 : 1), yaw, pitch }));
  }
  export function find(/** @type {Metres} */ at, dist = 24000) { go(limit({ ...view, e: at[0], n: at[1], dist: Math.min(view.dist, fit(dist)) })); }
  /** Shows all these places from above, clear of the buttons. @param {Metres[]} points */
  export function frame(points) {
    if (!w || !h) { waiting = () => frame(points); return; }
    // On the smallest board the triangle of the wind matters more than the whole circle.
    if (w <= 350 && board.show.wind) points = arrowsOf(board.show, board.dial).flatMap((x) => [x.a, x.b]);
    const es = points.map((p) => p[0]), ns = points.map((p) => p[1]), [w0, e0, s0, n0] = [Math.min(...es), Math.max(...es), Math.min(...ns), Math.max(...ns)], bar = w <= 620 || h <= 420, cut = !solid && w > 620 && (board.show.leg || (board.show.plane && !board.show.route && !board.show.bare)), left = cut ? Math.min(340, w - 176) + 24 : 14, right = bar ? 62 : 66, top = (solid ? (bar ? (hint ? 74 : 42) : 62) + (bar && (board.show.rose || h < 300) ? 14 : 0) : 34) + (board.show.winds ? 24 : 0) + (board.me && solid ? 26 : 0), low = bar ? (h < 300 && board.me ? 84 : 64) : 16;
    const m = Math.max((e0 - w0) / (w - left - right), (n0 - s0) / Math.max(60, h - top - low), 9) * 1.08, dx = (left - right) / 2, dy = (top - low) / 2;
    go(limit({ e: (w0 + e0) / 2 - dx * m, n: (s0 + n0) / 2 + dy * m, dist: (m * h) / (2 * Math.tan((FOV * Math.PI) / 360)), yaw: 0, pitch: 84 }));
  }
  /** Zoom that keeps the place under the pointer. */
  function near(/** @type {number} */ k, /** @type {number} */ x, /** @type {number} */ y) {
    if (board.follow) { move(zoom(view, k), true); return; }
    const at = pick(x, y), v = zoom(view, k), s = 1 - v.dist / view.dist;
    move(at && inside(at) ? limit({ ...v, e: v.e + (at[0] - view.e) * s, n: v.n + (at[1] - view.n) * s }) : v);
  }
  const pick = (/** @type {number} */ x, /** @type {number} */ y) => { if (solid) return model?.pick(x, y) ?? null; const m = metresPerPx(shown, h); return /** @type {Metres} */ ([view.e + (x - w / 2) * m, view.n - (y - h / 2) * m]); };
  function tap(/** @type {number} */ x, /** @type {number} */ y) { const at = pick(x, y); if (at && inside(at)) board.tap?.(at); }

  const fingers = createGestures({ tap, hold: () => false, repeat() {}, release() {}, pan: (dx, dy) => move(pan(shownNow(), dx, dy, h)), zoom: near });
  const shownNow = () => (solid ? view : { ...view, yaw: 0, pitch: 90 });
  let spin = /** @type {{ x: number, y: number }|null} */ (null);
  const xy = (/** @type {PointerEvent|WheelEvent} */ e) => { const r = /** @type {HTMLElement} */ (host).getBoundingClientRect(); return /** @type {[number, number]} */ ([e.clientX - r.left, e.clientY - r.top]); };
  function down(/** @type {PointerEvent} */ e) { used = true; host?.setPointerCapture(e.pointerId); if (solid && e.pointerType === 'mouse' && (e.button === 2 || e.shiftKey)) { spin = { x: e.clientX, y: e.clientY }; return; } if (e.button) return; fingers.down(e.pointerId, ...xy(e), e.timeStamp); }
  function moved(/** @type {PointerEvent} */ e) { if (spin) { move(turn(view, (e.clientX - spin.x) * 0.35, (e.clientY - spin.y) * 0.3)); spin = { x: e.clientX, y: e.clientY }; return; } fingers.move(e.pointerId, ...xy(e)); }
  function up(/** @type {PointerEvent} */ e) { if (spin) { spin = null; return; } fingers.up(e.pointerId); }
  function key(/** @type {KeyboardEvent} */ e) {
    const s = e.shiftKey && solid, act = /** @type {Record<string, () => void>} */ ({
      ArrowLeft: () => move(s ? turn(view, -10, 0) : pan(shownNow(), 60, 0, h)), ArrowRight: () => move(s ? turn(view, 10, 0) : pan(shownNow(), -60, 0, h)), ArrowUp: () => move(s ? turn(view, 0, 6) : pan(shownNow(), 0, 60, h)), ArrowDown: () => move(s ? turn(view, 0, -6) : pan(shownNow(), 0, -60, h)),
      '+': () => move(zoom(view, 1.3), true), '=': () => move(zoom(view, 1.3), true), '-': () => move(zoom(view, 1 / 1.3), true), Enter: () => tap(w / 2, h / 2), ' ': () => tap(w / 2, h / 2),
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
  $effect(() => { model?.set({ show: board.show, alt: board.alt, dial: board.dial, clock: board.clock, marks: board.marks, to: board.to, me: board.me, track: board.track, near: board.follow }, board.low, calm); });

  // On a flight seen from behind, the view goes with the aeroplane.
  $effect(() => { const { trip } = board.show, at = trip?.chase && solid && board.clock > 0 ? planeOf(board.show, 0, board.clock)?.at : null; if (at) untrack(() => { stop(); view = limit({ ...view, e: at[0], n: at[1] }); }); });

  // On a graded flight it also turns with it, softly; on the flat chart north stays up.
  $effect(() => { const { me, follow } = board; if (me && follow) untrack(() => { if (trip) return; const d = ((me.hdg - view.yaw + 540) % 360) - 180; view = limit({ ...view, e: me.at[0], n: me.at[1], yaw: view.yaw + d * 0.06 }); }); });
  /** To the aeroplane and with it, or the whole route from above. */
  export function chase(on = true) { const { me } = board; board.follow = on; if (on && me) go(limit({ e: me.at[0], n: me.at[1], dist: fit(17000), yaw: me.hdg, pitch: 44 }), 900); else frame([...(board.show.rings ?? []), ...(me ? [me.at] : [])]); }

  /** How to move, until the first touch. On a phone it gives way to the names of the lines. */
  const hint = $derived(solid && status === 'ready' && !used && !((w <= 620 || h <= 420) && (board.marks.length || board.show.lines || board.show.grid || board.show.bare || board.show.rose || board.show.route || board.show.trip || board.me)));

  // ---- Names over the drawing ----
  /** Beside the aeroplane: its altitude, and where each airspace over it begins or ends. Only with a few volumes, where they can be read. */
  const heights = $derived.by(() => {
    const { plane, leg, zones, mast, route, bare } = board.show, at = plane ?? leg?.[0]; if (board.me) return [...(zones ? zonesOver(board.me.at).filter((z) => z.cls === 'B').slice(0, 1).map((z) => ({ at: /** @type {Metres} */ (board.me?.at), ft: solid ? z.floor : NaN, text: `B ${t.from} ${feet(z.floor)[lang]}`, tone: 'B' })) : []), { at: board.me.at, ft: solid ? board.alt : NaN, text: feet(Math.round(board.alt / 10) * 10)[lang], tone: 'me' }]; if (!at || route || bare) return [];
    const runs = /** @type {{ at: Metres, ft: number, text: string, tone: string }[]} */ ([]);
    if (leg) {
      const all = legOf(...leg, board.alt, mast ? withMast(terrain?.height ?? null, mast) : terrain?.height ?? null, 48);
      for (let i = 0; i < all.length; i++) { let j = i; while (j + 1 < all.length && all[j + 1].meets === all[i].meets) j++; const p = all[(i + j) >> 1], what = p.meets; if (what !== 'none') runs.push({ at: p.at, ft: board.alt, tone: 'bad', text: what === 'ground' ? (mast && Math.hypot(p.at[0] - mast.at[0], p.at[1] - mast.at[1]) < 926 ? t.close : t.hits) : `${t.enters} ${what}` }); i = j; }
    }
    if (!solid) return [...runs, { at, ft: board.alt, text: feet(board.alt)[lang], tone: 'me' }];
    const marks = Array.isArray(zones) ? [at, ...(leg ? [leg[1]] : [])].flatMap((p) => zonesOver(p).filter((z) => zones.includes(z.id)).map((z) => ({ at: p, ft: z.cls === 'D' ? z.top : z.floor, text: `${z.cls} ${z.cls === 'D' ? t.upTo : t.from} ${feet(z.cls === 'D' ? z.top : z.floor)[lang]}`, tone: z.cls }))) : [];
    return [...marks, ...runs, ...(mast ? [{ at: mast.at, ft: mast.ft ?? 0, text: `${t.mast} ${feet(mast.ft ?? 0)[lang]}`, tone: 'mast' }] : []), { at, ft: board.alt, text: feet(board.alt)[lang], tone: 'me' }];
  });
  /** Names of the arrows of the wind triangle. On a phone they are only in the legend of the card. */
  const arrowNames = $derived(w <= 620 ? [] : arrowsOf(board.show, board.dial).filter((x) => ['heading', 'wind', 'track'].includes(x.kind) && !!board.show.wind).map(({ a, b, kind }) => ({ at: kind === 'wind' ? /** @type {Metres} */ ([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) : b, ft: NaN, tone: kind, text: kind === 'wind' ? `${t.arrows.wind} ${board.show.wind?.dir}°/${board.show.wind?.kt} kt` : kind === 'heading' ? `${t.arrows.heading} ${deg3(board.dial)}` : t.arrows.track })));
  const words = $derived([...(board.to && board.show.from ? [{ at: /** @type {Metres} */ ([(board.to[0] + board.show.from[0]) / 2, (board.to[1] + board.show.from[1]) / 2]), text: `${milesBetween(board.to, board.show.from).toLocaleString(lang === 'es' ? 'es' : 'en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} NM`, big: true }] : []), ...heights, ...arrowNames, ...(board.show.labels ?? []).map((x) => ({ at: x.at, ft: NaN, tone: 'note', text: x.text[lang], to: x.left }))]);
  const tags = $derived.by(() => {
    void beat; const m = metresPerPx(shown, h), spot = (/** @type {Metres} */ at, /** @type {number} */ ft = NaN) => (solid ? model?.where(at, Number.isNaN(ft) ? undefined : ft) ?? { x: 0, y: 0, seen: false } : { x: w / 2 + (at[0] - view.e) / m, y: h / 2 - (at[1] - view.n) / m, seen: Math.abs(at[0] - view.e) < (w / 2) * m && Math.abs(at[1] - view.n) < (h / 2) * m });
    // The name of a line goes on its first stretch that is clear of the edges, the notes and the buttons.
    const bar = w <= 620 || h <= 420, clear = (/** @type {{ x: number, y: number, seen: boolean }} */ p) => p.seen && p.x > 42 && p.x < w - 46 && p.y > 14 && p.y < h - 14 && !(p.y < 48 && p.x < 240) && !(hint && p.y < 78 && p.x < (touch ? 335 : 550)) && !(p.y < 70 && p.x > w - 100) && !(bar ? p.y > h - 68 && p.x > w - 300 : p.x > w - 112 && p.y > h - 300);
    const dots = [...board.marks.map((k) => spot(k.at)), ...(board.show.rings ?? []).map((k) => spot(k))], put = /** @type {{ at: Metres, text: string, x: number, y: number, seen: boolean }[]} */ ([]);
    const free = (/** @type {{ x: number, y: number }} */ p) => !dots.some((d) => Math.abs(d.x - p.x) < 52 && Math.abs(d.y - p.y) < 26) && !put.some((d) => Math.abs(d.x - p.x) < 84 && Math.abs(d.y - p.y) < 24);
    if (board.show.grid) for (const g of GRID) {
      if (board.show.grid === 'lat' && !g.text.endsWith('N')) continue; const at = g.line.map((p) => ({ p, ...spot(p) })).find((p) => clear(p) && free(p)); if (at) put.push({ at: at.p, text: g.text, x: at.x, y: at.y, seen: true }); }
    const narrow = w <= 620, rest = words.filter((x) => !(narrow && board.show.leg && 'tone' in x && (x.tone === 'me' || (x.tone === 'mast' && heights.some((q) => q.tone === 'bad'))))).map((x) => ({ ...x, ...spot(x.at, 'ft' in x ? x.ft : undefined) })).filter((x) => x.seen).map((x) => ({ ...x, left: 'tone' in x && (((x.tone === 'me' || x.tone === 'mast') && x.x > 150) || x.tone === 'heading' || (x.tone === 'note' && (('to' in x && x.to) || x.x > w - 130 || (x.x > 150 && dots.some((d) => d.x > x.x + 14 && d.x < x.x + 34 + x.text.length * 8 && Math.abs(d.y - x.y) < 24)))) || (x.tone === 'bad' && x.x > w - 180)), off: board.show.leg && 'tone' in x && x.tone !== 'me' && x.tone !== 'mast' ? (x.tone === 'bad' ? 20 : -18) : 0 }));
    // A name with no room on either side of its mark goes above the marks beside it.
    for (const x of rest) if ('tone' in x && x.tone === 'note' && !x.left && dots.some((d) => d.x > x.x + 14 && d.x < x.x + 34 + x.text.length * 8 && Math.abs(d.y - x.y) < 24)) x.off = -26;
      else if ('tone' in x && x.tone === 'note' && x.left && dots.some((d) => d.x < x.x - 30 && d.x > x.x - 60 - x.text.length * 8 && Math.abs(d.y - x.y) < 24)) x.off = 26;
    // Names beside each other never cover one another: from top to bottom, each one makes room for the next.
    for (const side of [true, false]) { const all = rest.filter((x) => 'tone' in x && x.left === side).sort((a, b) => a.y + a.off - b.y - b.off); all.forEach((x, i) => { const q = all[i - 1]; if (q && Math.abs(q.x - x.x) < 170) x.off = Math.max(x.off, q.y + q.off + 25 - x.y); }); }
    // Nor under the notes of a flight, at the top left.
    if (board.show.winds) { const low = 14 + 27 * (board.show.winds.length + (solid ? 1 : 0)); for (const x of rest) if ('tone' in x && x.y + x.off < low + 12 && x.x - (x.left ? 30 + x.text.length * 8 : 0) < 205) x.off = low + 14 - x.y; }
    // Nor do they go under the buttons at the bottom of a phone.
    if (bar) for (const x of rest) if ('tone' in x && x.y + x.off > h - 80 && (x.left ? x.x - 30 : x.x + 170) > w - (solid ? 262 : 160)) x.off = h - 82 - x.y;
    // On a flight: from the bottom up they make room again, and none goes under the button that follows the aeroplane.
    if (bar && board.show.winds) {
      const names = rest.filter((x) => 'tone' in x && !x.left).sort((a, b) => b.y + b.off - a.y - a.off); names.forEach((x, i) => { const q = names[i - 1]; if (q && Math.abs(q.x - x.x) < 70 && q.y + q.off - x.y - x.off < 24) x.off = q.y + q.off - 24 - x.y; });
      if (board.me) for (const x of rest) { const y = x.y + x.off, wide = x.text.length * 7.6 + 16; if ('tone' in x && !x.left && y > 48 && y < 120 && x.x + 14 + wide > w - 58) { if (x.x - 30 - wide > 4 && x.tone !== 'B') x.left = true; else x.off = 122 - x.y; } }
    }
    // A name far from its place would name another one: better none.
    return [...put, ...(board.show.winds ? rest.filter((x) => !('tone' in x && x.tone === 'note' && Math.abs(x.off) > 36)) : rest)];
  });
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div class="table" bind:this={host} role="application" aria-label={t.board} tabindex="0" onpointerdown={down} onpointermove={moved} onpointerup={up} onpointercancel={() => { spin = null; fingers.cancel(); }} oncontextmenu={(e) => e.preventDefault()} onkeydown={key} onfocus={() => { focused = !!host?.matches(':focus-visible'); }} onblur={() => { focused = false; }}>
  <canvas bind:this={canvas} class:off={!solid || status !== 'ready'}></canvas>
  {#if !solid && w && h}<Flat view={shown} {w} {h} {terrain} />{/if}
  {#each tags as x ('tone' in x && x.tone === 'me' ? 'me' : x.text + x.at)}<span class="tag {'tone' in x ? `at ${x.tone}` : ''}" class:left={'left' in x && x.left} class:big={'big' in x} style:transform="translate({x.x}px, {x.y + ('off' in x ? x.off : 0)}px) translate({'tone' in x ? ('left' in x && x.left ? 'calc(-100% - 30px)' : '14px') : '-50%'}, -50%)">{x.text}</span>{/each}
  {#if focused}<i class="cross" aria-hidden="true"></i>{/if}
  {#if solid && status === 'loading'}<p class="wait" role="status">{t.loading3d}</p>{/if}
</div>
{#if !solid && w > 620}<Cut {t} {lang} {terrain} />{/if}
<div class="notes">{#if solid}<p>{t.scaleNote}</p>{:else if status === 'none'}<p>{t.noModel}</p>{/if}{#each board.show.winds ?? [] as x (x.name)}<p class="wind"><svg viewBox="-12 -12 24 24" width="22" height="22" aria-hidden="true" style:transform="rotate({x.dir + 180 - shown.yaw}deg)"><path d="M0-11L7-1H2.2V11H-2.2V-1H-7Z" /></svg>{t.winds[x.name]} {deg3(x.dir)}/{x.kt} kt</p>{/each}{#if hint}<p>{touch ? t.howTouch : t.how}</p>{/if}</div>
{#if solid && status === 'ready'}<button type="button" class="north" onclick={() => go({ ...view, yaw: 0 }, 600)} aria-label={t.north} title={t.north}><svg viewBox="-20 -20 40 40" width="34" height="34" aria-hidden="true" style:transform="rotate({-view.yaw}deg)"><path d="M0-15L6 2H-6Z" fill="#ff6a5a" /><path d="M0 15L6 2H-6Z" fill="#dfe8ee" /></svg></button>{/if}
{#if board.me}<button type="button" class="with" aria-pressed={board.follow} onclick={() => chase(!board.follow)} aria-label={t.follow} title={t.follow}><svg viewBox="-16 -15 32 30" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M0-13C1.6-13 2-10 2-7L2-4L15-1.5L15 2L2 2L1.3 9L5.5 11L5.5 13L0 12.4L-5.5 13L-5.5 11L-1.3 9L-2 2L-15 2L-15-1.5L-2-4L-2-7C-2-10-1.6-13 0-13Z" /></svg></button>{/if}
<div class="tools" role="group" aria-label={t.tools}>
  <button type="button" onclick={() => onflat(!flat)} disabled={status === 'none'} aria-pressed={!flat && status !== 'none'}>3D</button>
  {#if solid}<button type="button" onclick={() => go(turn(view, 45, 0), 500)} aria-label={t.turn} title={t.turn}>↻</button><button type="button" onclick={() => go({ ...view, pitch: view.pitch > 65 ? 45 : view.pitch > 35 ? 24 : 88 }, 500)} aria-label={t.tilt} title={t.tilt}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M3 17L8 11H21L16 17ZM12 3V7M9.5 5L12 2.5L14.5 5" /></svg></button>{/if}
  <button type="button" onclick={() => go(zoom(view, 1.6), 300)} aria-label={t.closer} title={t.closer}>+</button><button type="button" onclick={() => go(zoom(view, 1 / 1.6), 300)} aria-label={t.farther} title={t.farther}>−</button>
</div>

<style>
  .table { position: absolute; inset: 0; overflow: hidden; touch-action: none; cursor: grab; user-select: none; -webkit-user-select: none; outline: none; } .table:active { cursor: grabbing; } .table:focus-visible { box-shadow: inset 0 0 0 3px #fff; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; animation: in .5s ease-out; } .off { display: none; } @keyframes in { from { opacity: 0; } }
  .tag { position: absolute; left: 0; top: 0; padding: 1px 7px; border-radius: 6px; background: #0b0f12d9; font-size: 13px; white-space: nowrap; pointer-events: none; } .tag.big { background: #e0218a; color: #fff; font-weight: 600; font-size: 15px; }
  .tag.at::before { content: ''; position: absolute; top: 50%; width: 12px; border-top: 2px solid currentColor; } .tag.B, .tag.D { border-left: 3px solid; } .tag.at::before { right: 100%; } .tag.left::before { right: auto; left: 100%; width: 27px; } .tag.B { color: #8cc8ff; } .tag.D { color: #8fe6ff; } .tag.me { background: #fff; color: #10202c; font-weight: 700; } .tag.mast { color: #ffd0a6; } .tag.bad { background: #c3170c; color: #fff; font-weight: 600; } .tag.me::before { border-color: #fff; } .tag.note { border-left: 3px solid; color: #fff; } .tag.heading { color: #9cc2ff; } .tag.wind { color: #ffb469; } .tag.track { color: #7fe3a9; }
  .cross { position: absolute; left: 50%; top: 50%; width: 22px; height: 22px; margin: -11px; border: 2px solid #fff; border-radius: 50%; box-shadow: 0 0 0 2px #0008; pointer-events: none; }
  .notes { position: absolute; left: 10px; top: 10px; max-width: calc(100% - 74px); display: grid; justify-items: start; gap: 4px; pointer-events: none; } .notes p { margin: 0; padding: 3px 9px; border-radius: 7px; background: #0b0f12d9; font-size: 13px; }
  .notes .wind { display: flex; align-items: center; gap: 5px; padding-left: 5px; color: #ffb469; } .wind svg { fill: #f07800; stroke: #fff; stroke-width: 1.2; }
  .wait { position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%); margin: 0; padding: 6px 14px; border-radius: 8px; background: #0b0f12d9; font-size: 14px; pointer-events: none; } .wait { bottom: 50%; }
  .north { position: absolute; right: 10px; top: 10px; width: 44px; padding: 0 !important; display: grid; place-items: center; background: #0b0f12d9 !important; border-radius: 50% !important; }
  .with { position: absolute; right: 10px; top: 62px; width: 44px; padding: 0 !important; display: grid; place-items: center; } .with:not([aria-pressed='true']) { background: #0b0f12e0 !important; }
  .tools { position: absolute; right: 10px; bottom: max(10px, env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 6px; } .tools button { width: 44px; padding: 0; font-size: 17px; } .tools button:not([aria-pressed='true']) { background: #0b0f12e0; }
  @media (max-width: 620px) and (orientation: portrait), (max-height: 460px) { .tools { flex-direction: row; } .notes p { font-size: 12px; } }
  @media (max-width: 350px) { .notes p + p { display: none; } }
  @media (prefers-reduced-motion: reduce) { canvas { animation: none; } }
</style>
