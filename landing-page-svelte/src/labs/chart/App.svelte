<script>
  // Navigation chart course: lessons and free look over a real chart raised in 3D.
  import { onMount, tick } from 'svelte';
  import { mountPilot } from '../shared/pilot/chip.js';
  import { seo } from '../../seo.js';
  import { detectLang, UI } from './i18n.js';
  import { board, study } from './lib/store.svelte.js';
  import Board from './components/Board.svelte';
  import Fly from './components/Fly.svelte';
  import Explore from './components/Explore.svelte';
  import Learn from './components/Learn.svelte';

  const lang = /** @type {'es'|'en'} */ (detectLang()), t = UI[lang], meta = seo.chart[lang], query = new URLSearchParams(location.search);
  // The static head is Spanish; localize-heads.mjs writes the English build, this keeps the dev server in sync.
  document.title = meta.title; document.documentElement.lang = meta.lang; document.querySelector('meta[name="description"]')?.setAttribute('content', meta.description);
  const MODES = /** @type {const} */ (['learn', 'fly', 'explore']);
  let mode = $state(/** @type {typeof MODES[number]} */ (MODES.find((m) => m === query.get('mode')) ?? 'learn')), flat = $state(query.get('view') === 'flat'), table = $state(/** @type {any} */ (undefined)), terrain = $state.raw(/** @type {any} */ (null));
  const fly = (/** @type {number[]} */ v) => table?.fly(v), find = (/** @type {any} */ at, /** @type {number|undefined} */ d) => table?.find(at, d);
  // On a phone the side view goes in the card: over so small a chart it would hide it.
  let wide = $state(innerWidth); const side = $derived(flat && wide <= 620);
  const frame = (/** @type {any} */ points) => table?.frame(points);
  const chase = (on = true) => table?.chase(on);
  onMount(() => { tick().then(mountPilot).catch(() => {}); if (query.has('debug')) /** @type {any} */ (window).__chart = { board, study, tap: (/** @type {any} */ at) => board.tap?.(at) }; });
</script>

<svelte:window bind:innerWidth={wide} />
<main class="page">
  <header class="top"><a href={t.backHref}>{t.back}</a><h1>{t.title}</h1><nav aria-label={t.nav}><a href={t.langHref} hreflang={t.langText.toLowerCase()} aria-label={t.langLabel}>{t.langText}</a></nav></header>
  <div class="modes" role="group" aria-label={t.modes}>{#each MODES as m (m)}<button type="button" aria-pressed={mode === m} onclick={() => { mode = m; }}>{t.mode[m]}</button>{/each}</div>
  <section class="card" aria-label={t.mode[mode]}>
    {#if mode === 'learn'}<Learn {t} {lang} {fly} {find} {frame} {flat} {terrain} {side} ask={query.get('lesson')} onflights={() => { mode = 'fly'; }} />{:else if mode === 'fly'}<Fly {t} {lang} {fly} {frame} {chase} {terrain} ask={query.get('flight')} />{:else}<Explore {t} {lang} {terrain} {side} {find} {frame} />{/if}
    <p class="legal">{t.legal}</p>
  </section>
  <div class="board"><Board bind:this={table} {t} {lang} {flat} onflat={(on) => { flat = on; }} onterrain={(x) => { terrain = x; }} /></div>
</main>
