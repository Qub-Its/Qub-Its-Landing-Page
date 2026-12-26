<script>
  // Free look at the chart: tap anything to know what it is, raise the altitude, put the airspace up.
  import { onMount } from 'svelte';
  import { AIRPORT, nearest, printMef, printShelf } from '../content/places.js';
  import { KINDS } from '../i18n.js';
  import { classAt, zonesOver } from '../lib/airspace.js';
  import { formatLatLon, FT, milesBetween, toLatLon } from '../lib/geo.js';
  import { describe, feet } from '../lib/rounds.js';
  import { bearing, deg3, magnetic, ROSE } from '../lib/plotter.js';
  import { board, lay } from '../lib/store.svelte.js';
  import Altitude from './Altitude.svelte';
  import Cut from './Cut.svelte';
  /** @typedef {import('../lib/geo.js').Metres} Metres */
  /** @type {{ t: any, lang: 'es'|'en', terrain: any, side: boolean, find: (at: Metres, dist?: number) => void, frame: (points: Metres[]) => void }} */
  let { t, lang, terrain, side, find, frame } = $props();
  let at = $state.raw(/** @type {Metres|null} */ (null)), zones = $state(/** @type {''|'B'|'D'|'all'} */ ('')), slice = $state(false);
  const thing = $derived(at ? nearest(at, 1500) : null), over = $derived(at ? zonesOver(at) : []), low = $derived(at && terrain ? Math.round(terrain.height(...at) / FT / 50) * 50 : null), cls = $derived(at ? classAt(at, board.alt) : 'none');
  const under = $derived(low !== null && board.alt < low);
  const say = $derived(thing ? KINDS[lang][thing.kind]({ ...thing, feet: (/** @type {number} */ n) => feet(n)[lang], mef: printMef(thing.kind === 'mef' ? thing.ft ?? 0 : 0), shelf: thing.kind === 'shelf' ? printShelf(thing) : '' }) : null);
  function put() {
    if (measuring) { board.show = { ...(zones ? { zones } : {}), ...(slice ? { slice: true } : {}), ...(ends[0] ? { rose: ends[0] } : {}), ...(ends[1] ? { route: [ends[0], ends[1]] } : {}) }; return; }
    board.show = { ...(zones ? { zones } : {}), ...(slice ? { slice: true } : {}), ...(at ? { plane: at, holds: true } : {}) };
  }
  /** Measuring: two taps make a route; a third one starts again. */
  let measuring = $state(false), ends = $state.raw(/** @type {Metres[]} */ ([]));
  const route = $derived(ends.length === 2 ? { tc: bearing(ends[0], ends[1]), nm: milesBetween(ends[0], ends[1]) } : null), one = (/** @type {number} */ v) => v.toLocaleString(lang === 'es' ? 'es' : 'en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  function measure(on = true) { measuring = on; ends = []; at = null; board.marks = []; put(); }
  function tapped(/** @type {Metres} */ p) {
    if (measuring) { ends = ends.length === 1 && milesBetween(ends[0], p) > 0.5 ? [ends[0], p] : [p]; board.marks = ends.length === 1 ? [{ at: p, good: null }] : []; put(); if (ends[1]) frame([...ends, [ends[0][0] - ROSE, ends[0][1] - ROSE], [ends[0][0] + ROSE, ends[0][1] + ROSE]]); return; }
    at = p; put(); board.marks = [{ at: p, good: null }];
  }
  onMount(() => { lay(); board.alt = 3500; board.tap = tapped; return () => { board.tap = null; }; });
</script>

{#if measuring}<h2>{t.measure}</h2>{#if route}<dl class="route"><dt>{t.measured.tc}</dt><dd>{deg3(route.tc)}</dd><dt>{t.measured.mc}</dt><dd>{deg3(magnetic(route.tc))}</dd><dt>{t.measured.nm}</dt><dd>{one(route.nm)} NM</dd><dt>{t.measured.min}</dt><dd>{one(route.nm * 0.6)} min</dd></dl>{:else}<p role="status">{ends.length ? t.measureTo : t.measureFrom}</p>{/if}
{:else if say && at}<p class="eyebrow">{say.kind}</p><h2>{say.title}</h2>{#each say.lines as l (l)}<p>{l}</p>{/each}
{:else if !at}<h2>{t.title}</h2><p>{t.intro}</p>{/if}
{#if at}
  <dl><dt>{t.position}</dt><dd>{formatLatLon(toLatLon(at))}</dd>{#if low !== null}<dt>{t.ground}</dt><dd>≈ {feet(low)[lang]}</dd>{/if}<dt>{t.above}</dt><dd>{#each over as z (z.id)}<span class={z.cls}>{describe(z, lang)}</span>{:else}{t.noZones}{/each}</dd></dl>
  <p class="here" class:in={cls !== 'none' || under}>{t.atAlt(feet(board.alt)[lang])} <b>{under ? t.under : t.inClass[cls]}</b></p>
{/if}
<div class="row"><button type="button" aria-pressed={measuring} onclick={() => measure(!measuring)}>{t.measure}</button></div>
{#if !measuring || slice}<Altitude {t} {lang} />{/if}
{#if side}<Cut {t} {lang} {terrain} inside />{/if}
<div class="row" role="group" aria-label={t.airspace}>{#each /** @type {const} */ (['', 'B', 'D', 'all']) as z (z)}<button type="button" aria-pressed={zones === z} onclick={() => { zones = z; put(); }}>{t.zones[z || 'none']}</button>{/each}</div>
<div class="row"><button type="button" aria-pressed={slice} onclick={() => { slice = !slice; put(); }}>{t.slice}</button></div>
<p class="note">{t.goTo}</p>
<div class="row">{#each ['SAN', 'MYF', 'SEE', 'RNM', 'SDM'] as c (c)}<button type="button" onclick={() => { tapped(AIRPORT[c].at); if (!measuring) find(AIRPORT[c].at); }}>{AIRPORT[c].name}</button>{/each}</div>

<style>
  dl { display: grid; grid-template-columns: auto 1fr; gap: 3px 12px; margin: 0 0 10px; font-size: 14px; } dt { color: var(--muted); } dd { margin: 0; } .route { font-size: 15px; } .route dd { font-weight: 600; font-variant-numeric: tabular-nums; } dd span { display: block; } dd span::first-letter { text-transform: uppercase; } .B { color: #8cc8ff; } .D { color: #8fe6ff; }
  .here { padding: 8px 12px; border-radius: 8px; background: #ffffff12; font-size: 14px; } .here.in b { color: var(--amber); }
</style>
