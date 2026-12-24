<script>
  // Result of a run: grade, what to improve, the numbers behind the grade and the drawings of the flight.
  import { onMount } from 'svelte';
  import { recorder } from '../lib/flight.svelte.js';
  import { demo, flyNext, nextScenario, openReplay, restart, session, toBriefing } from '../lib/session.svelte.js';
  import { BANDS } from '../lib/scoring.js';
  import { profileOf } from '../lib/profile.js';
  import { TIPS } from '../content/tips.js';
  import { TEXT } from '../content/debrief.js';
  import ProfileView from './ProfileView.svelte';
  /** @type {{ lang: 'es'|'en', wind: { dir: number, kt: number, gust: number } }} */
  let { lang, wind } = $props();
  const d = $derived(TEXT[lang]);
  const r = /** @type {import('../lib/scoring.js').Result} */ (session.result);
  let first = $state(/** @type {HTMLButtonElement|undefined} */ (undefined));
  onMount(() => first?.focus({ preventScroll: true }));

  const td = r.touchdown, profile = profileOf(recorder, wind), next = nextScenario(), best = $derived(session.best[session.scenario]);
  const num = (/** @type {number} */ v, digits = 0) => (Math.abs(v) < 0.5 / 10 ** digits ? 0 : v).toLocaleString(lang, { maximumFractionDigits: digits, minimumFractionDigits: digits });
  const title = $derived.by(() => {
    const o = d.outcome;
    if (r.outcome === 'crash') return o[td?.hardestKind === 'crash' ? 'hard' : 'contact'];
    if (r.outcome === 'offRunway') return o[td && td.along < 0 ? 'short' : 'side'];
    return o[r.outcome];
  });
  const signed = (/** @type {number} */ v) => `${v > 0.5 ? '+' : ''}${num(v)}`;
  const rows = $derived.by(() => {
    const c = r.categories, u = d.upTo, range = (/** @type {number[]} */ [a, b], /** @type {string} */ unit) => `${num(a)} ${d.to} ${signed(b).replace('+', a < 0 ? '+' : '')} ${unit}`;
    /** @type {Record<string, [string, string]>} */
    const text = {
      sink: [`${num(c.sink?.value ?? 0)} ft/min`, `${u} ${BANDS.sink.A} ft/min`],
      along: [`${num(c.along?.value ?? 0)} m`, range(BANDS.along.A, 'm')],
      cross: [`${num(Math.abs(c.cross?.value ?? 0), 1)} m${Math.abs(c.cross?.value ?? 0) < 0.5 ? '' : ` ${(c.cross?.value ?? 0) > 0 ? d.right : d.left}`}`, `${u} ${BANDS.cross.A} m`],
      pitch: [`${num(c.pitch?.value ?? 0, 1)}°`, range(BANDS.pitch.A, '°').replace(' °', '°')],
      gate: [r.gate.stable === false ? d.no : d.yes, d.stable],
      bank: [`${num(Math.abs(c.bank?.value ?? 0), 1)}°`, `${u} ${BANDS.bank.A}°`],
      crab: [`${num(Math.abs(c.crab?.value ?? 0), 1)}°`, `${u} ${BANDS.crab.A}°`],
      speed: [`${signed(c.speed?.value ?? 0)} kt`, range(BANDS.speed.A, 'kt')],
      rollout: [c.rollout?.value ? d.misses(c.rollout.value) : d.clean, d.roll],
    };
    return Object.entries(c).map(([id, x]) => ({ id, name: d.cat[id], value: text[id][0], ideal: text[id][1], letter: x.letter }));
  });
  const tips = $derived(r.faults.map((id) => ({ id, ...TIPS[id][lang] })));
</script>

{#snippet tip(x)}<li><b>{x.title}.</b> {x.what} <span>{x.fix}</span></li>{/snippet}

<div class="head">
  {#if r.grade}<p class="grade" data-grade={r.grade}><span class="sr">{d.grade} </span>{r.grade}</p>{/if}
  <div>
    {#if session.demo}<p class="hint">{d.demo}</p>{/if}
    <h1>{title}</h1>
    <p>{r.outcome === 'goAround' ? (r.grade ? d.goodCall : d.ungraded) : r.grade ? d.verdict[r.grade] : ''}
      {#if r.outcome !== 'goAround'}<b>{r.score}</b> {d.points}.{/if}
      {#if session.record}{d.record}{:else if best && !session.demo && best.n > 1}{d.best}: {best.grade}, {best.score}.{/if}</p>
  </div>
</div>
<button type="button" class="go" bind:this={first} onclick={openReplay}>{d.replay}</button>
<div class="actions">
  <button type="button" onclick={restart}>{d.again}</button>
  {#if next}<button type="button" onclick={flyNext}>{d.next}: {next.name[lang]}</button>{/if}
  <button type="button" onclick={demo}>{d.show}</button>
  <button type="button" onclick={toBriefing}>{d.change}</button>
</div>

{#if tips.length || r.outcome === 'landed'}
  <section>
    <h2>{d.improve}</h2>
    {#if !tips.length}<p>{d.nothing}</p>{/if}
    <ul class="tips">{#each tips.slice(0, 3) as x (x.id)}{@render tip(x)}{/each}</ul>
    {#if tips.length > 3}<details><summary>{d.more} ({tips.length - 3})</summary><ul class="tips">{#each tips.slice(3) as x (x.id)}{@render tip(x)}{/each}</ul></details>{/if}
    {#if r.gate.reasons.length}<p class="hint">{d.reasonLabel}: {r.gate.reasons.map((x) => d.reasons[x]).join(', ')}.</p>{/if}
  </section>
{/if}

{#if rows.length}
  <table class="marks">
    <caption>{d.table}</caption>
    <thead><tr>{#each d.columns as c, i}<th scope="col">{#if c}{c}{:else}<span class="sr">{i}</span>{/if}</th>{/each}</tr></thead>
    <tbody>{#each rows as x (x.id)}<tr><th scope="row">{x.name}</th><td>{x.value}</td><td class="ideal">{x.ideal}</td><td><b class="letter" data-grade={x.letter}>{x.letter}</b></td></tr>{/each}</tbody>
  </table>
  <p class="hint">{d.g}: {num(r.stats.g, 2)} g. {d.bounces}: {r.stats.bounces}. {#if r.outcome === 'landed'}{d.remaining}: {num(r.stats.remaining)} m.{/if} {d.rudder(r.assists.rudder)}</p>
{/if}

<section>
  <h2>{d.plots}</h2>
  <p class="hint">{d.plotsHint}</p>
  <ProfileView points={profile.points} touchdown={td} {d} {lang} />
</section>

{#if Object.keys(r.approach.axes).length}
  <section>
    <h2>{d.approach}</h2>
    <dl class="share">{#each Object.entries(r.approach.axes) as [id, pct] (id)}<div><dt>{d.axes[id]}</dt><dd>{pct} %</dd></div>{/each}</dl>
  </section>
{/if}
{#if r.full}<p class="hint">{d.full}</p>{/if}

<table>
  <caption>{d.attempts}</caption>
  <thead><tr>{#each d.attemptColumns as c}<th scope="col">{c}</th>{/each}</tr></thead>
  <tbody>
    {#each session.attempts.slice(-10).reverse() as a (a.n)}
      <tr><td>{a.n}</td><td>{d.device[a.device]}</td><td>{a.sink === null ? '—' : `${a.sink} ft/min`}</td><td>{a.along === null ? '—' : `${a.along} m`}</td><td>{a.grade ?? '—'}</td></tr>
    {/each}
  </tbody>
</table>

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
  .marks tbody th { font-weight: 400; color: var(--fg); }
  .marks { font-size: 15px; } .marks caption { font-size: 16px; padding-top: 16px; }
  .ideal { color: var(--muted); }
  .share { display: flex; flex-wrap: wrap; gap: 8px 26px; margin: 0 0 14px; }
  .share dt { font-size: 13px; color: var(--muted); } .share dd { margin: 0; font-weight: 600; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  @media (max-width: 480px) { .grade { width: 62px; height: 62px; font-size: 38px; } .head { gap: 12px; } .marks { font-size: 14px; } }
</style>
