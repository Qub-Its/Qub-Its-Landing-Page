<script>
  // Result of a published departure: how it ended, its grade and the route flown over the chart.
  import { onMount } from 'svelte';
  import DepartureResult from '../../shared/departures/DepartureResult.svelte';
  import { TEXT as DEP } from '../../shared/departures/i18n.js';
  import { TEXT } from '../content/debrief.js';
  import { flight } from '../lib/flight.svelte.js';
  import { sid } from '../lib/departure.svelte.js';
  import { demo, openReplay, restart, session, toBriefing } from '../lib/session.svelte.js';
  /** @type {{ lang: 'es'|'en', dep: import('../../shared/world/departures.js').Departure }} */
  let { lang, dep } = $props();
  const d = $derived(TEXT[lang]), t = $derived(DEP[lang]), r = $derived(sid.result);
  const title = $derived(r?.hit ? t.terrain : r?.lost ? t.lost : r?.complete ? t.done : d.outcome[/** @type {keyof typeof d.outcome} */ (flight.outcome)]);
  let first = $state(/** @type {HTMLButtonElement|undefined} */ (undefined));
  onMount(() => first?.focus({ preventScroll: true }));
</script>

<h1>{title}</h1>
{#if r && !flight.onGround}<DepartureResult {dep} {lang} result={r} trace={sid.trace} line={sid.line} demo={session.demo} />{/if}
<button type="button" class="go" bind:this={first} onclick={openReplay}>{d.replay}</button>
<div class="actions">
  <button type="button" onclick={restart}>{d.again}</button>
  <button type="button" onclick={demo}>{d.show}</button>
  <button type="button" onclick={toBriefing}>{d.change}</button>
</div>
