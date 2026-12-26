<script>
  // Graded flights: the reports, the sky that they describe and three questions.
  import { FLIGHTS } from '../content/flights.js';
  import { MODULES } from '../content/modules.js';
  import { duration, grade, thirdRight } from '../lib/case.js';
  import { clock, localHour, STATIONS } from '../lib/metar.js';
  import { saveFlight } from '../lib/progress.js';
  import { shuffle } from '../lib/shuffle.js';
  /** @type {{ t: any, lang: 'es'|'en', scene: any, set: (s: any, keys?: string[]) => void, progress: import('../lib/progress.js').Progress, save: (p: any) => void, top: () => void }} */
  let { t, lang, scene, set, progress, save, top } = $props();
  const local = (/** @type {number} */ h) => clock(localHour(h), (h % 1) * 60);
  let f = $state.raw(/** @type {import('../lib/case.js').Flight|null} */ (null)), a = $state(/** @type {{ choice?: any, fact?: any, third?: any }} */ ({})), result = $state.raw(/** @type {ReturnType<typeof grade>|null} */ (null)), nag = $state(false);
  const views = $derived(f ? [...Object.keys(f.metar).map((id) => ({ name: t.seeNow(STATIONS[id].short), s: { id: 'airfield', metar: /** @type {any} */ (f).metar[id] }, k: /** @type {string[]} */ ([]) })), ...Object.keys(f.taf).map((id) => ({ name: t.seeLater(STATIONS[id].short), s: { id: 'airfield', taf: /** @type {any} */ (f).taf[id], at: Math.floor(/** @type {any} */ (f).depart), worst: false }, k: ['at', 'worst'] })), { name: t.route, s: f.sigmet?.route ? { id: 'sigmet', after: Math.max(0, f.depart - f.sigmet.from), way: 'direct' } : { id: 'route', from: f.from, to: f.to, alt: f.alt ?? 'none', fuel: 30, headwind: f.headwind ?? 0 }, k: f.sigmet?.route ? ['after'] : f.third.kind === 'fuel' ? [] : ['fuel'] }] : []);
  const facts = ['storm', 'ceiling', 'vis', 'cross', 'gust', 'sigmet', 'none'], same = (/** @type {any} */ v) => (v.metar ?? v.taf ?? v.id) === (scene.metar ?? scene.taf ?? scene.id);
  const thirds = $derived(f ? shuffle(f.third.values.length, f.id).map((i) => /** @type {any} */ (f).third.values[i]) : []), word = (/** @type {any} */ v) => (f?.third.kind === 'hour' ? local(v) : f?.third.kind === 'alt' ? STATIONS[v].short : `${v} gal`);
  function start(/** @type {import('../lib/case.js').Flight|null} */ x) { f = x; a = {}; result = null; nag = false; if (x) set({ id: 'airfield', metar: x.metar[x.from] }); top(); }
  function check() { if (!f) return; if (!a.choice || !a.fact || a.third === undefined) { nag = true; return; } result = grade(f, /** @type {any} */ (a)); save(saveFlight(progress, f.id, result.grade)); top(); }
</script>

{#if !f}
  <h2>{t.flights}</h2><p>{t.flightsSay}</p>
  <ul class="flights">{#each FLIGHTS as x (x.id)}<li><button type="button" onclick={() => start(x)}><span>{x.title[lang]}<small>{MODULES.find((m) => m.id === x.module)?.name[lang]}</small></span><b class="mark {progress.best[x.id] ?? ''}" aria-label={progress.best[x.id] ? `${t.best2}: ${progress.best[x.id]}` : undefined}>{progress.best[x.id] ?? '–'}</b></button></li>{/each}</ul>
{:else}
  <button type="button" class="link" onclick={() => start(null)}>← {t.more}</button><h2>{f.title[lang]}</h2>
  {#if result}
    <div class="grade {result.grade}" role="status"><b>{result.grade}</b><div><strong>{result.score}/100</strong><p>{t.best1[result.right]}</p></div></div>
    {#if result.unsafe}<p class="bad">{t.unsafe}</p>{:else if a.choice !== result.right}<p class="note">{t.cautious}</p>{/if}
    <p>{f.why[lang]}</p><ul class="marks">{#each /** @type {const} */ (['choice', 'fact', 'third']) as k (k)}<li>{t.parts[k]}<b>{result.points[k]}/{k === 'choice' ? 50 : 25}</b></li>{/each}<li>{t.answer}<b>{word(thirdRight(f)[0])}</b></li></ul>
    <div class="row"><button type="button" class="main" onclick={() => start(null)}>{t.more}</button><button type="button" onclick={() => start(f)}>{t.retry}</button></div>
  {:else}
    <p>{f.brief[lang]}</p><p class="score"><span>{t.leave} <b>{local(f.depart)}</b> ({clock(f.depart, (f.depart % 1) * 60)} UTC)</span><span>{t.trip} <b>{Math.round(duration(f) * 60)} min</b></span></p>
  {/if}
  <p class="todo">{t.look}</p><div class="row">{#each views as v (v.name)}<button type="button" aria-pressed={same(v.s)} onclick={() => set(v.s, v.k)}>{v.name}</button>{/each}</div>
  <details open={!result}><summary>{t.reports}</summary>{#each [...Object.values(f.metar), ...Object.values(f.taf), ...(f.sigmet ? [f.sigmet.text] : [])] as r (r)}<p class="raw">{r}</p>{/each}</details>
  <details><summary>{t.limits}</summary><ul class="plain">{#each t.limitList as x (x)}<li>{x}</li>{/each}</ul></details>
  {#if !result}
    <fieldset class="ask"><legend>{t.q1}</legend>{#each [['go', t.go], ['wait', t.wait(local(f.wait))], ['cancel', t.cancel]] as [v, n] (v)}<label><input type="radio" name="choice" value={v} bind:group={a.choice}><span>{n}</span></label>{/each}</fieldset>
    <fieldset class="ask"><legend>{t.q2}</legend>{#each facts as v (v)}<label><input type="radio" name="fact" value={v} bind:group={a.fact}><span>{t.issues[v]}</span></label>{/each}</fieldset>
    <fieldset class="ask"><legend>{f.third.kind === 'fuel' ? t.q3.fuel(STATIONS[/** @type {string} */ (f.alt)].short, f.headwind) : t.q3[f.third.kind]}</legend>{#if f.third.kind === 'fuel'}<p class="note">{t.fuelHelp}</p>{/if}{#each thirds as v (v)}<label><input type="radio" name="third" value={v} bind:group={a.third}><span>{word(v)}</span></label>{/each}</fieldset>
    {#if nag}<p class="hint" role="status">{t.missing}</p>{/if}<button type="button" class="main" onclick={check}>{t.check}</button>
  {/if}
{/if}
