<script>
  // Study page of an overhead panel: explore it, follow a tour, answer questions or print it. The aircraft comes from main*.js.
  import { onMount, tick } from 'svelte';
  import { mountPilot } from '../shared/pilot/chip.js';
  import { seo } from '../../seo.js';
  import ItemCard from '../shared/overhead/ItemCard.svelte';
  import { detectLang } from './i18n.js';
  import { createStore } from './lib/store.svelte.js';
  import Panel from './components/Panel.svelte';

  /** @type {{ aircraft: import('./aircraft/737.js').Aircraft }} */
  let { aircraft } = $props();
  // svelte-ignore state_referenced_locally
  const { kit } = aircraft, store = createStore(kit, aircraft.key, aircraft.progress), { card, desk, reset, rest, select, setCaptions, shown, start, toggleSound, ui } = store, { BY_ID, MODULES } = kit.P;
  // svelte-ignore state_referenced_locally
  const lang = /** @type {'es'|'en'} */ (detectLang()), t = aircraft.UI[lang], words = kit.TEXT[lang], meta = seo[aircraft.seo][lang];
  // The static head is Spanish; localize-heads.mjs writes the English build, this keeps the dev server in sync.
  document.title = meta.title; document.documentElement.lang = meta.lang; document.querySelector('meta[name="description"]')?.setAttribute('content', meta.description);
  setCaptions(words.sounds);

  const MODES = /** @type {const} */ (['explore', 'learn', 'quiz', 'print']); const asked = new URLSearchParams(location.search).get('mode');
  let mode = $state(/** @type {typeof MODES[number]} */ (MODES.find((m) => m === asked) ?? 'explore'));
  let parts = $state.raw(/** @type {Record<string, [string, string]>|null} */ (null)), late = $state.raw(/** @type {Record<string, any>} */ ({})), failed = $state(false);
  let panel = $state(/** @type {any} */ (undefined)), hidden = $state(false), marks = $state(/** @type {{ id: string, good: boolean }[]} */ ([])), pick = $state.raw(/** @type {((id: string) => void)|null} */ (null));
  let sheet = $state(/** @type {any} */ ({ what: 'both', paper: 'poster', colour: 'colour', names: 'names', key: true }));
  const item = $derived(ui.item ? BY_ID[ui.item] : null), place = $derived(item ? MODULES.find((m) => m.id === item.module)?.title : '');
  const LATE = { learn: () => Promise.all([import('./components/Learn.svelte'), aircraft.tours()]).then(([c, tours]) => { late = { ...late, tours }; return c; }), quiz: () => import('./components/Quiz.svelte'), print: () => import('./components/Print.svelte') };
  function setMode(/** @type {typeof MODES[number]} */ m) { if (mode === m) return; rest(); if (mode === 'learn') reset(kit.ready); mode = m; hidden = false; marks = []; pick = null; select(null); desk.changed = true; const q = new URLSearchParams(location.search); if (m === 'explore') q.delete('mode'); else q.set('mode', m); history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}`); }
  $effect(() => { const m = mode; if (m !== 'explore' && !late[m]) LATE[m]().then((c) => { late = { ...late, [m]: c.default }; }).catch(() => { failed = true; }); });
  onMount(() => {
    kit.parts(lang).then((p) => { parts = p; return tick(); }).then(mountPilot).catch(() => { failed = true; });
    const stop = start((now) => panel?.tick(now)), off = () => rest(), hide = () => { if (document.hidden) rest(); };
    addEventListener('blur', off); document.addEventListener('visibilitychange', hide);
    if (new URLSearchParams(location.search).has('debug')) /** @type {any} */ (window).__ovh = { where: (/** @type {string} */ id, dy = 0) => panel?.where(id, dy), state: () => ({ ...shown.now, item: ui.item, caption: ui.caption }) };
    return () => { stop(); removeEventListener('blur', off); document.removeEventListener('visibilitychange', hide); };
  });
</script>

{#if failed || !parts}<p class="state" role="status">{failed ? t.failed : t.loading}</p>{:else}
<main class="page" class:printing={mode === 'print' && late.print}>
  <header class="top"><a href={t.backHref}>{t.back}</a><h1><span class="long">{t.title}</span><span class="short">{t.short}</span></h1><nav aria-label={t.nav}><a class="sim" href={t.simHref}>{t.sim}</a><a href={t.langHref} hreflang={t.langText.toLowerCase()} aria-label={t.langLabel}>{t.langText}</a></nav><button type="button" class="sound" aria-label={ui.sound ? t.soundOn : t.soundOff} onclick={toggleSound}><span>{ui.sound ? t.soundOn : t.soundOff}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />{#if ui.sound}<path class="wave" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />{:else}<path class="wave" d="m15.5 9.5 5 5m0-5-5 5" />{/if}</svg></button></header>
  <div class="modes" role="group" aria-label={t.modes}>{#each MODES as m (m)}<button type="button" aria-pressed={mode === m} onclick={() => setMode(m)}>{t.mode[m]}</button>{/each}</div>
  <section class="card" aria-label={t.mode[mode]}>
    {#if mode === 'explore'}
      {#if item}<p class="eyebrow">{place} · {words.kinds[item.called ?? item.kind]} <b>{item.label.replace(/\n/g, ' ')}</b></p><ItemCard {kit} {item} {parts} pick={(id) => { select(id); panel?.find(id); }} ui={ui} {lang} {...card} />{:else}<h2>{t.title}</h2><p>{t.intro}</p><p class="note">{t.how}</p>{/if}
      <p class="note">{t.start}:</p><div class="row">{#each Object.entries(t.presets) as [k, name] (k)}<button type="button" onclick={() => reset(/** @type {any} */ (k))}>{name}</button>{/each}</div>
      <p class="row"><a class="note" href={t.simHref}>{t.sim}</a></p>
    {:else if mode === 'learn' && late.learn}<late.learn {store} tours={late.tours} {t} {lang} {parts} find={(/** @type {string} */ id, /** @type {boolean} */ a) => panel?.find(id, a)} whole={() => panel?.whole('fwd')} />
    {:else if mode === 'quiz' && late.quiz}<late.quiz {store} skip={aircraft.skip} {t} {parts} find={(/** @type {string} */ id, /** @type {boolean} */ a) => panel?.find(id, a)} whole={() => panel?.whole('all')} bind:live={hidden} bind:marks bind:pick />
    {:else if mode === 'print' && late.print}<late.print {kit} {t} {lang} {parts} bind:o={sheet} />
    {:else}<p>{t.loading}</p>{/if}
    <p class="legal">{t.legal}</p>
  </section>
  <div class="board" class:paper={mode === 'print'}>
    {#if mode === 'print'}{#if late.print}<late.print {kit} {t} {lang} {parts} bind:o={sheet} preview />{/if}{:else}
      <Panel bind:this={panel} {store} {t} {parts} names={!hidden} {marks} {pick} frame={mode !== 'quiz'} />
      <p class="caption" aria-live="polite">{ui.caption}</p>
      <div class="zoom" role="group" aria-label={t.zoom}><button type="button" aria-label={t.closer} onclick={() => panel?.zoom(1.5)}>+</button><button type="button" aria-label={t.farther} onclick={() => panel?.zoom(1 / 1.5)}>−</button><button type="button" onclick={() => panel?.whole('aft')}>{t.aft}</button><button type="button" onclick={() => panel?.whole('fwd')}>{t.fwd}</button></div>
    {/if}
  </div>
</main>
{/if}
