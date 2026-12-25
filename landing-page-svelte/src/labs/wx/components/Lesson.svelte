<script>
  // One lesson: explain, do it in the picture, answer. "Show me" does the task, and then the lesson gives no points.
  import { tick, untrack } from 'svelte';
  import { shuffle } from '../lib/shuffle.js';
  /** @type {{ t: any, lang: 'es'|'en', lesson: import('../content/kit.js').Lesson, scene: any, set: (s: any, keys?: string[]) => void, patch: (p: any) => void, top: () => void, own: boolean, back: () => void, finish: (own: boolean) => void, next?: () => void }} */
  let { t, lang, lesson, scene, set, patch, top, own, back, finish, next } = $props();
  let i = $state(0), helped = $state(false), solved = $state.raw(/** @type {Record<number, true>} */ ({})), tried = $state.raw(/** @type {number[]} */ ([])), hint = $state(false), over = $state(false), title = $state(/** @type {HTMLElement|undefined} */ (undefined));
  const step = $derived(lesson.steps[i]), ok = $derived(step.type === 'say' || !!solved[i]), order = $derived(step.options ? shuffle(step.options.length, `${lesson.id}${i}`) : []);
  /** The report must not answer the question by itself. */ const start = (/** @type {number} */ n) => { const s = lesson.steps[n]; set(s.scene, s.show); };
  untrack(() => start(0));
  function to(/** @type {number} */ n) { if (n >= lesson.steps.length) { over = true; finish(!helped); } else { over = false; i = n; tried = []; hint = false; start(n); } top(); title?.focus({ preventScroll: true }); }
  $effect(() => { if (step.type === 'task' && !untrack(() => solved[i]) && step.goal?.(scene)) solved = { ...untrack(() => solved), [i]: true }; });
  // The explanation can come up under the edge of a small screen.
  let walk = $state(/** @type {HTMLElement|undefined} */ (undefined));
  $effect(() => { if (step.type !== 'say' && solved[i]) tick().then(() => walk?.scrollIntoView({ block: 'nearest' })); });
  function answer(/** @type {number} */ k) { if (solved[i]) return; if (k === 0) solved = { ...solved, [i]: true }; else tried = [...tried, k]; }
</script>

<div class="lesson">
  <button type="button" class="link" onclick={back}>← {t.all}</button>
  <h2 bind:this={title} tabindex="-1">{lesson.title[lang]}</h2>
  <div class="dots" role="img" aria-label={t.of(over ? lesson.steps.length : i + 1, lesson.steps.length)}>{#each lesson.steps as s, n (n)}<i class:on={over || n <= i} class:ask={s.type !== 'say'}></i>{/each}</div>
  {#if over}
    <div class="good" role="status"><b>{t.finished}</b><p>{helped && !own ? t.noPoints : own && helped ? '' : t.points}</p></div>
    <div class="row">{#if next}<button type="button" class="main" onclick={next}>{t.nextLesson}</button>{/if}<button type="button" onclick={() => { helped = false; solved = {}; to(0); }}>{t.repeat}</button><button type="button" onclick={back}>{t.all}</button></div>
  {:else}
    <p class="say">{step.say[lang]}</p>
    {#if step.type === 'task'}
      {#if solved[i]}<div class="good" role="status"><b>{t.right}</b><p>{step.why?.[lang]}</p></div>
      {:else}<p class="todo">{t.doIt}</p>{#if hint}<p class="hint" role="status">{step.hint?.[lang]}</p>{/if}<div class="row"><button type="button" disabled={hint} onclick={() => { hint = true; }}>{t.hint}</button><button type="button" onclick={() => { helped = true; patch(step.demo); }}>{t.showMe}</button></div>{/if}
    {:else if step.options}
      <div class="options">{#each order as k (k)}<button type="button" class:yes={solved[i] && k === 0} class:no={tried.includes(k)} disabled={solved[i] || tried.includes(k)} onclick={() => answer(k)}>{step.options[k][lang]}</button>{/each}</div>
      {#if solved[i]}<div class="good" role="status"><b>{t.right}</b><p>{step.why?.[lang]}</p></div>{:else if tried.length}<p class="hint" role="status">{t.wrong}</p>{/if}
    {/if}
    <div class="row walk" bind:this={walk}>{#if i}<button type="button" onclick={() => to(i - 1)}>{t.prev}</button>{/if}<button type="button" class="main" disabled={!ok} onclick={() => to(i + 1)}>{i === lesson.steps.length - 1 ? t.finish : t.next}</button></div>
  {/if}
</div>
