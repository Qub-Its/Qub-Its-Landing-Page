<script>
  // Result of a run: grade, what to improve and the numbers behind the grade.
  import { onMount } from 'svelte';
  import { demo, openReplay, restart, session, toBriefing } from '../lib/session.svelte.js';
  import { BANDS } from '../lib/scoring.js';
  import { TIPS } from '../content/tips.js';
  import { TEXT } from '../content/debrief.js';
  /** @type {{ lang: 'es'|'en' }} */
  let { lang } = $props();
  const d = $derived(TEXT[lang]), r = /** @type {import('../lib/scoring.js').Result} */ (session.result), best = $derived(session.best[session.scenario]);
  let first = $state(/** @type {HTMLButtonElement|undefined} */ (undefined));
  onMount(() => first?.focus({ preventScroll: true }));

  const num = (/** @type {number} */ v, digits = 0) => (Math.abs(v) < 0.5 / 10 ** digits ? 0 : v).toLocaleString(lang, { maximumFractionDigits: digits, minimumFractionDigits: digits });
  const signed = (/** @type {number} */ v) => `${v >= 0.5 ? '+' : ''}${num(v).replace('-', '−')}`;
  const rows = $derived.by(() => {
    const u = d.upTo, A = /** @type {any} */ (BANDS), range = (/** @type {string} */ id, digits = 0) => `${num(A[id].A[0], digits)} ${d.to} ${num(A[id].A[1], digits)}`;
    /** @type {Record<string, [(v: any) => string, string]>} */
    const show = {
      start: [(v) => `${signed(v)} kt`, `${signed(A.start.A[0])} ${d.to} ${signed(A.start.A[1])} kt`], rate: [(v) => `${num(v, 1)}°/s`, `${range('rate', 1)}°/s`], attitude: [(v) => `${num(v, 1)}°`, `${u} ${num(A.attitude.A[1])}°`],
      centre: [(v) => `${num(v, 1)} m`, `${u} ${A.centre.A} m`], speed35: [(v) => `${signed(v)} kt`, `${signed(A.speed35.A[0])} ${d.to} ${signed(A.speed35.A[1])} kt`], climb: [(v) => `${num(v)} %`, `${d.from} ${A.climb.A[0]} %`],
      gear: [(v) => (v === null ? d.never : `${num(Math.abs(v), 1)} s${v < 0 ? ` ${d.before}` : ''}`), `${u} ${A.gear.A[1]} s`], flaps: [(v) => (v === null ? d.neverFlaps : `${num(v)} ft`), `${d.from} ${num(A.flaps.A[0])} ft`],
    };
    return Object.entries(BANDS).flatMap(([id]) => { const x = r.categories[/** @type {keyof typeof BANDS} */ (id)]; return x ? [{ id, name: d.cat[/** @type {keyof typeof BANDS} */ (id)], value: show[id][0](x.value), ideal: show[id][1], letter: x.letter }] : []; });
  });
  const tips = $derived(r.faults.map((id) => ({ id, ...TIPS[id][lang] })));
</script>

{#snippet tip(x)}<li><b>{x.title}.</b> {x.what} <span>{x.fix}</span></li>{/snippet}

<div class="head">
  {#if r.grade}<p class="grade" data-grade={r.grade}><span class="sr">{d.grade} </span>{r.grade}</p>{/if}
  <div>
    {#if session.demo}<p class="hint">{d.demo}</p>{/if}
    <h1>{d.outcome[r.outcome]}</h1>
    <p>{#if r.grade}{d.verdict[r.grade]} <b>{r.score}</b> {d.points}.{:else}{d.ungraded[r.outcome] ?? ''}{/if}
      {#if session.record}{d.record}{:else if best && !session.demo && best.n > 1}{d.best}: {best.grade}, {best.score}.{/if}</p>
  </div>
</div>
<button type="button" class="go" bind:this={first} onclick={openReplay}>{d.replay}</button>
<div class="actions">
  <button type="button" onclick={restart}>{d.again}</button>
  <button type="button" onclick={demo}>{d.show}</button>
  <button type="button" onclick={toBriefing}>{d.change}</button>
</div>

{#if tips.length || r.outcome === 'complete'}
  <section>
    <h2>{d.improve}</h2>
    {#if !tips.length}<p>{d.nothing}</p>{/if}
    <ul class="tips">{#each tips.slice(0, 3) as x (x.id)}{@render tip(x)}{/each}</ul>
    {#if tips.length > 3}<details><summary>{d.more} ({tips.length - 3})</summary><ul class="tips">{#each tips.slice(3) as x (x.id)}{@render tip(x)}{/each}</ul></details>{/if}
  </section>
{/if}

<table class="marks">
  <caption>{d.table}</caption>
  <thead><tr>{#each d.columns as c, i}<th scope="col">{#if c}{c}{:else}<span class="sr">{i}</span>{/if}</th>{/each}</tr></thead>
  <tbody>{#each rows as x (x.id)}<tr><th scope="row">{x.name}</th><td>{x.value}</td><td class="ideal">{x.ideal}</td><td><b class="letter" data-grade={x.letter}>{x.letter}</b></td></tr>{/each}</tbody>
</table>
<p class="hint">{#if r.stats.liftoffM !== null}{d.liftoff} {num(r.stats.liftoffKt ?? 0)} kt, {num(r.stats.liftoffM)} {d.ofStart}.{:else}{d.stop} {num(r.stats.endM)} {d.ofStart}.{/if} {d.rudder(r.assists.rudder)}</p>
{#if r.full}<p class="hint">{d.full}</p>{/if}

<style>
  .head { display: flex; gap: 18px; align-items: center; }
  .head > div { flex: 1; }
  .grade { flex: none; display: grid; place-items: center; width: 84px; height: 84px; margin: 0; border-radius: 12px; font-size: 52px; font-weight: 700; line-height: 1; color: #06140c; background: var(--g); }
  [data-grade='A'] { --g: var(--green); } [data-grade='B'] { --g: var(--cyan); } [data-grade='C'] { --g: var(--amber); } [data-grade='D'] { --g: var(--red); }
  .letter { display: inline-block; min-width: 26px; padding: 0 6px; text-align: center; border-radius: 5px; color: #06140c; background: var(--g); }
  h2 { margin: 18px 0 6px; font-size: 16px; }
  .tips { margin: 0; padding: 0; list-style: none; }
  .tips li { padding: 8px 0; border-bottom: 1px solid #ffffff1a; color: var(--muted); }
  .tips b, .tips span { color: var(--fg); }
  .marks { font-size: 15px; } .marks caption { font-size: 16px; padding-top: 16px; } .marks tbody th { font-weight: 400; color: var(--fg); }
  .ideal { color: var(--muted); }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  @media (max-width: 480px) { .grade { width: 62px; height: 62px; font-size: 38px; } .head { gap: 12px; } .marks { font-size: 14px; } }
</style>
