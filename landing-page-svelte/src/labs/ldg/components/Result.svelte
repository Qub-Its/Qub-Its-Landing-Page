<script>
  // Result of a run. The graded debrief and the replay replace it in Phase 3.
  import { onMount } from 'svelte';
  import { flight } from '../lib/flight.svelte.js';
  import { restart, session, toBriefing } from '../lib/session.svelte.js';
  let { t, lang } = $props();
  let first = $state(/** @type {HTMLButtonElement|undefined} */ (undefined));
  onMount(() => first?.focus());

  const td = $derived(flight.touchdown);
  const num = (/** @type {number} */ v, digits = 0) => (Math.abs(v) < 0.5 / 10 ** digits ? 0 : v).toLocaleString(lang, { maximumFractionDigits: digits, minimumFractionDigits: digits });
  const title = $derived.by(() => {
    const o = flight.outcome ?? 'landed';
    if (o === 'crash') return t.outcome[td?.hardestKind === 'crash' ? 'hard' : 'contact'];
    if (o === 'offRunway') return t.outcome[td && td.along < 0 ? 'short' : 'side'];
    return t.outcome[o];
  });
</script>

<h1>{title}</h1>
{#if td}
  <dl class="result" data-kind={td.kind}>
    <div><dt>{t.result.sink}</dt><dd>{num(td.vs)} ft/min</dd><dd class="tag">{t.kind[td.kind]}</dd></div>
    {#if td.hardestVs > td.vs + 1}<div><dt>{t.result.hardest}</dt><dd>{num(td.hardestVs)} ft/min</dd><dd class="tag" data-kind={td.hardestKind}>{t.kind[td.hardestKind]}</dd></div>{/if}
    <div><dt>{t.result.pitch}</dt><dd>{num(td.pitch, 1)}°</dd></div>
    <div><dt>{t.result.along}</dt><dd>{num(td.along)} m</dd></div>
    <div><dt>{t.result.cross}</dt><dd>{num(Math.abs(td.cross), 1)} m</dd></div>
    <div><dt>{t.result.crab}</dt><dd>{num(Math.abs(td.crab), 1)}°</dd></div>
    <div><dt>{t.result.bounces}</dt><dd>{flight.bounces}</dd></div>
  </dl>
{/if}
<button type="button" class="go" bind:this={first} onclick={restart}>{t.again}</button>
<div class="actions"><button type="button" onclick={toBriefing}>{t.change}</button></div>
<table>
  <caption>{t.attempts}</caption>
  <thead><tr>{#each t.columns as c}<th>{c}</th>{/each}</tr></thead>
  <tbody>
    {#each session.attempts.slice(-10).reverse() as a (a.n)}
      <tr><td>{a.n}</td><td>{t.device[a.device]}</td><td>{a.sink === null ? '—' : `${a.sink} ft/min`}</td><td>{a.along === null ? '—' : `${a.along} m`}</td><td>{a.ok ? t.yes : t.no}</td></tr>
    {/each}
  </tbody>
</table>
