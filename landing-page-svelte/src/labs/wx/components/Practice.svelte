<script>
  import { tick, untrack } from 'svelte';
  import { KINDS, question } from '../lib/practice.js';
  import { saveStreak } from '../lib/progress.js';
  /** @type {{ t: any, lang: 'es'|'en', set: (s: any, keys?: string[]) => void, patch: (p: any) => void, progress: import('../lib/progress.js').Progress, save: (p: any) => void, top: () => void }} */
  let { t, lang, set, patch, progress, save, top } = $props();
  let kind = $state('all'), seed = $state(Math.floor(Math.random() * 1e6)), said = $state(/** @type {number|null} */ (null)), run = $state(0), more = $state(/** @type {HTMLElement|undefined} */ (undefined));
  const q = $derived(question(seed, kind === 'all' ? undefined : kind));
  // The picture gives the answer away once it is given.
  $effect(() => { const s = q.scene; untrack(() => set({ ...s, focus: '', mute: true })); });
  function answer(/** @type {number} */ k) { if (said !== null) return; said = k; if (k === q.answer) { run += 1; save(saveStreak(progress, run)); } else run = 0; const s = q.scene; patch(s.id === 'altimeter' ? { qnh: s.real } : { focus: s.focus ?? '', hide: false, mute: false }); tick().then(() => more?.scrollIntoView({ block: 'nearest' })); }
  function another() { seed += 1; said = null; top(); }
</script>

<h2>{t.practice}</h2>
<p class="say">{q.ask[lang]}</p>
<div class="options" class:mono={q.mono}>{#each q.options as o, k (k)}<button type="button" class:yes={said !== null && k === q.answer} class:no={said === k && k !== q.answer} disabled={said !== null} onclick={() => answer(k)}>{o[lang]}</button>{/each}</div>
{#if said !== null}<div class={said === q.answer ? 'good' : 'bad'} role="status">{#if said === q.answer}<b>{t.right}</b>{/if}<p>{q.why[lang]}</p></div><button type="button" class="main" bind:this={more} onclick={another}>{t.another}</button>{/if}
<div class="under"><p class="score"><span>{t.streak} <b>{run}</b></span><span>{t.best} <b>{progress.streak}</b></span></p>
<label class="pick">{t.what}<select bind:value={kind} onchange={another}>{#each ['all', ...KINDS] as k (k)}<option value={k}>{t.kinds[k]}</option>{/each}</select></label>
<p class="note">{t.practiceSay}</p></div>
