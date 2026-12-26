<script>
  // Weather course: lessons, practice, graded flights and glossary around one picture that the visitor moves.
  import { onMount } from 'svelte';
  import { mountPilot } from '../shared/pilot/chip.js';
  import { seo } from '../../seo.js';
  import { detectLang, UI } from './i18n.js';
  import { MODULES } from './content/modules.js';
  import { loadProgress, saveLesson } from './lib/progress.js';
  import Stage from './components/Stage.svelte';
  import Lesson from './components/Lesson.svelte';
  import Practice from './components/Practice.svelte';
  import Flights from './components/Flights.svelte';
  import Words from './components/Words.svelte';
  import { sceneLoaders } from './art/scenes.js';
  import { reloadOnce, warmUp } from '../shared/reload.js';

  const lang = /** @type {'es'|'en'} */ (detectLang()), t = UI[lang], meta = seo.wx[lang];
  // The static head is Spanish; localize-heads.mjs writes the English build, this keeps the dev server in sync.
  document.title = meta.title; document.documentElement.lang = meta.lang; document.querySelector('meta[name="description"]')?.setAttribute('content', meta.description);

  const MODES = /** @type {const} */ (['learn', 'practice', 'flights', 'words']), asked = new URLSearchParams(location.search);
  const HOME = { id: 'airfield', metar: 'METAR MROC 251330Z 07007KT 9999 FEW030 SCT045 23/16 Q1016', hide: true };
  let mode = $state(/** @type {typeof MODES[number]} */ (MODES.find((m) => m === asked.get('mode')) ?? 'learn')), progress = $state.raw(loadProgress()), lesson = $state.raw(/** @type {import('./content/kit.js').Lesson|null} */ (null)), opening = $state(''), failed = $state(false);
  let scene = $state.raw(/** @type {any} */ (HOME)), show = $state.raw(/** @type {string[]} */ ([])), card = $state(/** @type {HTMLElement|undefined} */ (undefined));
  const list = MODULES.flatMap((m) => m.lessons.map(([id, title]) => ({ id: /** @type {string} */ (id), title: /** @type {any} */ (title), module: m }))), upNext = $derived(list.find((l) => !progress.done[l.id]) ?? list[0]), count = $derived(list.filter((l) => progress.done[l.id]).length);
  // The tabs come with the page: they are small, and a click must not depend on the network.
  const PARTS = { practice: Practice, flights: Flights, words: Words };
  const set = (/** @type {any} */ s, /** @type {string[]} */ keys = []) => { scene = s; show = keys; }, patch = (/** @type {any} */ p) => { scene = { ...scene, ...p }; };
  function address() { const q = new URLSearchParams(location.search); q.delete('lesson'); if (mode === 'learn') q.delete('mode'); else q.set('mode', mode); if (mode === 'learn' && lesson) q.set('lesson', lesson.id); history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}`); }
  function go(/** @type {typeof MODES[number]} */ m) { mode = m; lesson = null; failed = false; set(HOME); address(); card?.scrollTo(0, 0); }
  async function open(/** @type {string} */ id) {
    const l = list.find((x) => x.id === id); if (!l) return; opening = id; failed = false;
    try { const m = (await l.module.load()).default; if (opening !== id) return; mode = 'learn'; lesson = m.find((/** @type {any} */ x) => x.id === id) ?? null; address(); card?.scrollTo(0, 0); } catch { if (opening !== id) return; const q = new URLSearchParams(location.search); q.delete('mode'); q.set('lesson', id); failed = !reloadOnce(`${location.pathname}?${q}`); } finally { if (opening === id) opening = ''; }
  }
  const next = $derived.by(() => { const i = list.findIndex((l) => l.id === lesson?.id); return i >= 0 ? list[i + 1] : undefined; });
  onMount(() => {
    mountPilot(); const id = asked.get('lesson'); if (id && mode === 'learn') open(id);
    warmUp([...MODULES.map((m) => m.load), ...sceneLoaders]);
    if (asked.has('debug')) /** @type {any} */ (window).__wx = { set: (/** @type {any} */ s, /** @type {string[]} */ k = []) => { mode = 'learn'; lesson = null; set(s, k); }, state: () => scene };
  });
</script>

<main class="page" class:inside={mode === 'learn' && !!lesson} class:idle={mode === 'words' || (mode === 'learn' && !lesson)}>
  <header class="top"><a href={t.backHref}>{t.back}</a><h1>{t.title}</h1><nav aria-label={t.nav}><a href={t.langHref} hreflang={t.langText.toLowerCase()} aria-label={t.langLabel}>{t.langText}</a></nav></header>
  <div class="modes" role="group" aria-label={t.modes}>{#each MODES as m (m)}<button type="button" aria-pressed={mode === m} onclick={() => go(m)}>{t.mode[m]}</button>{/each}</div>
  <section class="card" bind:this={card}>
    {#if failed}<p role="status">{t.failed}</p><button type="button" onclick={() => location.reload()}>{t.retry}</button>{/if}
    {#if mode === 'learn'}
      {#if lesson}{#key lesson.id}<Lesson {t} {lang} {lesson} {scene} {set} {patch} top={() => card?.scrollTo(0, 0)} own={!!progress.own[lesson.id]} back={() => go('learn')} finish={(own) => { if (lesson) progress = saveLesson(progress, lesson.id, own); }} next={next ? () => open(next.id) : undefined} />{/key}
      {:else}
        <p>{t.intro}</p><button type="button" class="main" disabled={!!opening} onclick={() => open(upNext.id)}>{count ? (count === list.length ? t.again : t.resume) : t.start}: {upNext.title[lang]}</button>
        <p class="note">{t.lessons(count, list.length)}</p><div class="bar" aria-hidden="true"><i style:width="{(100 * count) / list.length}%"></i></div>
        {#each MODULES as m, i (m.id)}{@const n = m.lessons.filter(([id]) => progress.done[/** @type {string} */ (id)]).length}
          <details open={m === upNext.module}><summary><span class="num" class:full={n === m.lessons.length}>{i + 1}</span><span><b>{m.name[lang]}</b><small>{m.say[lang]}</small></span><small>{t.of(n, m.lessons.length)}</small></summary>
            <ul>{#each m.lessons as [id, title] (id)}{@const k = /** @type {string} */ (id)}<li><button type="button" disabled={opening === k} onclick={() => open(k)}><span>{/** @type {any} */ (title)[lang]}</span><small class:ok={progress.own[k]}>{progress.own[k] ? `✓ ${t.done}` : progress.done[k] ? t.helped : ''}</small></button></li>{/each}</ul></details>{/each}
      {/if}
    {:else}{@const Part = PARTS[mode]}<Part {t} {lang} {scene} {set} {patch} {progress} save={(/** @type {any} */ p) => { progress = p; }} top={() => card?.scrollTo(0, 0)} />
    {/if}
    <p class="legal">{t.legal}{#if ['costarica', 'radar', 'sigmet', 'route', 'region'].includes(scene.id) || mode === 'words'}{' '}{t.credits}{/if}</p>
  </section>
  <div class="board"><Stage state={scene} {show} {lang} {t} change={patch} /></div>
</main>
