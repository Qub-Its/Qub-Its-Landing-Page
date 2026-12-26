<script>
  // Ten questions with the labels of the panel hidden.
  import { createQuiz, ROUND } from '../lib/quiz.js';
  /** @type {{ store: import('../lib/store.svelte.js').Store, skip: string[], t: any, parts: Record<string, [string, string]>, find: (id: string, always?: boolean) => void, whole: () => void, live: boolean, marks: { id: string, good: boolean }[], pick: ((id: string) => void)|null }} live, marks, pick: what the panel has to show */
  let { store, skip, t, parts, find, whole, live = $bindable(), marks = $bindable(), pick = $bindable() } = $props();
  // svelte-ignore state_referenced_locally
  const { keep, study, kit } = store, { BY_ID, MODULES } = kit.P, { isRight, makeRound } = createQuiz(kit.P, skip);
  let scope = $state(/** @type {'all'|'fwd'|'aft'} */ ('all')), round = $state.raw(/** @type {import('../lib/quiz.js').Question[]} */ ([])), n = $state(0), answer = $state(/** @type {string|null} */ (null)), right = $state(0), missed = $state(/** @type {string[]} */ ([]));
  const best = $derived(study.progress.best[scope] ?? 0);
  const q = $derived(round[n]), good = $derived(!!q && answer !== null && isRight(q, answer)), place = $derived(q ? MODULES.find((m) => m.id === BY_ID[q.id].module)?.title : '');
  let title = $state(/** @type {HTMLElement|undefined} */ (undefined));
  function ask(/** @type {number} */ to) { n = to; answer = null; marks = []; pick = null; const x = round[to]; if (!x) { live = false; study.progress = keep.saveRound($state.snapshot(study.progress), scope, right); return; } live = true; if (x.type === 'what') { marks = [{ id: x.id, good: true }]; find(x.id, true); } else { pick = reply; whole(); } title?.focus({ preventScroll: true }); }
  function begin() { round = makeRound(Math.floor(Math.random() * 2 ** 31), { plate: scope, names: parts }); right = 0; missed = []; ask(0); }
  function reply(/** @type {string} */ a) {
    if (!q || answer !== null) return; answer = a; pick = null; const ok = isRight(q, a); if (ok) right++; else missed = [...missed, q.text];
    if (q.type === 'where') { marks = ok ? [{ id: a, good: true }] : [{ id: a, good: false }, { id: q.id, good: true }]; if (!ok) find(q.id, true); }
    live = false; // the names come back with the answer
  }
  export function stop() { round = []; n = 0; answer = null; live = false; marks = []; pick = null; }
</script>

{#if !round.length}
  <p>{t.quizIntro}</p>
  <fieldset><legend>{t.scope}</legend>{#each Object.entries(t.scopes) as [k, name] (k)}<label><input type="radio" name="scope" value={k} bind:group={scope} /><span>{name}</span></label>{/each}</fieldset>
  <div class="row"><button type="button" class="main" onclick={begin}>{t.begin}</button></div>
  {#if best}<p class="note">{t.best} ({t.scopes[scope]}): {t.score(best, ROUND)}</p>{/if}
{:else if q}
  <p class="note" bind:this={title} tabindex="-1">{t.question(n + 1, round.length)} · {t.score(right, n + Number(answer !== null))}</p>
  <h2>{q.type === 'where' ? t.where : t.what}</h2>
  {#if q.type === 'where'}<p class="big">{parts[q.text][0]}</p>{#if answer === null}<p class="note">{t.tapIt}</p>{/if}
  {:else}<div class="options">{#each q.options as o (o)}<button type="button" disabled={answer !== null} class:good={answer !== null && o === q.text} class:bad={answer === o && o !== q.text} onclick={() => reply(o)}>{parts[o][0]}</button>{/each}</div>{/if}
  <div role="status">{#if answer !== null}<p><b class={good ? 'yes' : 'no'}>{good ? t.right : t.wrong}</b> {#if !good && q.type === 'where'}{t.here} {place}.{/if}</p><p class="note">{parts[q.text][1]}</p>{/if}</div>
  <div class="row">{#if answer !== null}<button type="button" class="main" onclick={() => ask(n + 1)}>{t.next}</button>{/if}<button type="button" onclick={stop}>{t.stop}</button></div>
{:else}
  <h2>{t.result}: {t.score(right, round.length)}</h2><p class="note">{t.best} ({t.scopes[scope]}): {t.score(best, ROUND)}</p>
  {#if missed.length}<p>{t.review}:</p><ul>{#each missed as m (m)}<li>{parts[m][0]}</li>{/each}</ul>{/if}
  <div class="row"><button type="button" class="main" onclick={begin}>{t.again}</button><button type="button" onclick={stop}>{t.stop}</button></div>
{/if}

<style>
  .big { font-size: 19px; font-weight: 600; } .options { display: grid; gap: 6px; margin-bottom: 8px; } .options button { text-align: left; } .options button:disabled { opacity: .7; }
  .options .good { background: var(--green); color: #05240f; opacity: 1; } .options .bad { border-color: var(--red); color: var(--red); opacity: 1; }
  .yes { color: var(--green); } .no { color: var(--red); } ul { margin: 0 0 10px; padding-left: 20px; } [tabindex='-1'] { outline: none; }
</style>
