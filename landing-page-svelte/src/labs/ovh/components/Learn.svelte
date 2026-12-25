<script>
  // Guided tours: one step at a time over the live panel.
  import { onMount, untrack } from 'svelte';
  import { stepDone } from '../lib/tours.js';
  /** @type {{ store: import('../lib/store.svelte.js').Store, tours: import('../lib/tours.js').Tour[], t: any, lang: 'es'|'en', parts: Record<string, [string, string]>, find: (id: string, always?: boolean) => void }} */
  let { store, tours: TOURS, t, lang, parts, find } = $props();
  // svelte-ignore state_referenced_locally
  const { desk, movers, reset, keep, select, shown, study, kit } = store, { BY_ID } = kit.P, { guard } = kit.O;
  let tour = $state.raw(/** @type {import('../lib/tours.js').Tour|null} */ (null)), n = $state(0), made = $state.raw(/** @type {Set<string>} */ (new Set())), passed = $state(false), over = $state(false), helped = $state(false);
  const done = $derived(study.progress);
  const step = $derived(tour?.steps[n]), pending = $derived(!!step?.do && !passed);
  /** Every move is made, and something still has to happen. */
  const waiting = $derived(pending && !!step?.do?.every(([id, to]) => shown.now.sw[id] === to || made.has(`${id}=${to}`)));
  let title = $state(/** @type {HTMLElement|undefined} */ (undefined));

  function go(/** @type {number} */ to) { n = to; made = new Set(); passed = false; const s = tour?.steps[to]; if (!s) return; if (s.ctx) { Object.assign(desk.s.ctx, s.ctx); desk.changed = true; } select(s.show); find(s.show, true); title?.focus({ preventScroll: true }); }
  function begin(/** @type {import('../lib/tours.js').Tour} */ x) { tour = x; over = helped = false; reset(x.from); go(0); }
  function finish() { over = true; if (tour) study.progress = keep.saveTour($state.snapshot(study.progress), tour.id, !helped); }
  function demo() { helped = true; for (const [id, to] of step?.do ?? []) if (desk.s.sw[id] !== to && !made.has(`${id}=${to}`)) { guard(desk.s, id, true); desk.set(id, to); } }
  export function leave() { tour = null; over = false; reset(kit.ready); select(null); }
  onMount(() => { const note = (/** @type {string} */ id, /** @type {string|number} */ to) => { made = new Set([...made, `${id}=${to}`]); }; movers.add(note); return () => { movers.delete(note); }; });
  $effect(() => { const now = shown.now, m = made; if (step?.do && stepDone(step, m, desk.s, now.lights)) untrack(() => { passed = true; }); });
</script>

{#if !tour}
  <h2>{t.tours}</h2>
  <ul>{#each TOURS as x (x.id)}<li><button type="button" class="tour" onclick={() => begin(x)}><b>{x.name[lang]}</b><span>{x.about[lang]}</span>{#if done.tours[x.id]}<i>✓ {done.own[x.id] ? t.done : t.doneHelped}</i>{/if}</button></li>{/each}</ul>
{:else if over}
  <h2>{t.finished}</h2><p>{tour.name[lang]}</p>{#if !done.own[tour.id]}<p class="note">{t.helped}</p>{/if}
  <div class="row"><button type="button" class="main" onclick={leave}>{t.leave}</button><button type="button" onclick={() => tour && begin(tour)}>{t.again}</button></div>
{:else if step}
  <p class="note" bind:this={title} tabindex="-1">{tour.name[lang]} · {t.step(n + 1, tour.steps.length)}</p>
  <p class="say" aria-live="polite">{step.say[lang]}</p>
  {#if step.do}<ul class="moves">{#each step.do as [id, to] (id)}{@const ok = passed || shown.now.sw[id] === to || made.has(`${id}=${to}`)}<li class:ok><button type="button" onclick={() => { select(id); find(id); }}>{ok ? '✓' : '○'} {BY_ID[id].label.replace(/\n/g, ' ') || parts[BY_ID[id].text][0]}{to === 'in' ? '' : ` → ${to}`}</button></li>{/each}</ul>
    {#if step.do.some(([id]) => BY_ID[id].guard) && pending}<p class="note">{t.guarded}</p>{/if}
    <p class="note" role="status">{passed ? t.good : waiting ? t.wait : ''}</p>{/if}
  <div class="row">
    <button type="button" class="main" disabled={pending} onclick={() => (n + 1 < (tour?.steps.length ?? 0) ? go(n + 1) : finish())}>{n + 1 < tour.steps.length ? t.next : t.finish}</button>
    {#if pending && !waiting}<button type="button" onclick={demo}>{t.demo}</button>{/if}
    <button type="button" onclick={leave}>{t.leave}</button>
  </div>
{/if}

<style>
  ul { list-style: none; margin: 0 0 8px; padding: 0; display: grid; gap: 8px; }
  .tour { display: block; width: 100%; padding: 10px 12px; text-align: left; } .tour span { display: block; color: var(--muted); font-weight: 400; } .tour i { color: var(--green); font-style: normal; font-size: 13px; }
  .say { font-size: 16px; } .moves { gap: 4px; } .moves button { width: 100%; text-align: left; } .ok button { color: var(--green); }
  [tabindex='-1'] { outline: none; }
</style>
