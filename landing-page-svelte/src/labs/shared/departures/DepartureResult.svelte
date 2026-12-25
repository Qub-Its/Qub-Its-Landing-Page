<script>
  // After the flight: the grade, what counted against it, and the route flown over the chart.
  import DepartureMap from './DepartureMap.svelte';
  import { fill, height, limitsText, num, TEXT } from './i18n.js';

  /** @type {{ dep: import('../world/departures.js').Departure, lang: 'es'|'en', result: import('../flight/departure-run.js').DepartureResult, trace: { x: number, y: number }[], line: { x: number, y: number }[]|null, demo?: boolean }} */
  let { dep, lang, result: r, trace, line, demo = false } = $props();
  const t = $derived(TEXT[lang]), until = $derived(dep.legs[0].untilFt ?? 0);
</script>

{#if demo}<p class="hint">{t.demoOn}</p>{:else}<p class="grade">{t.grade}: <b>{r.grade}</b></p>{/if}
{#if r.faults.length}<ul>{#each r.faults as f (f)}<li>{t.faults[f]}</li>{/each}</ul>{/if}
<div class="two">
  <DepartureMap {dep} {lang} {trace} {line} />
  <table class="results"><tbody>
    <tr><th scope="row">{t.firstTurn}</th><td class:bad={r.faults.includes('earlyTurn')}><b>{r.turnFt === null ? t.noTurn : `${num(r.turnFt, lang)} ft`}</b></td><td>≥ {num(until, lang)} ft</td></tr>
    <tr><th scope="row">{t.worst}</th><td class:bad={r.worstNm > 1}><b>{num(r.worstNm, lang, 1)} NM</b></td><td>≤ 1 NM</td></tr>
    <tr><th scope="row">{t.bank}</th><td class:bad={r.faults.includes('bank')}><b>{num(r.bank, lang)}°</b></td><td>≤ 35°</td></tr>
    {#each r.crossings as c (c.fix)}<tr><th scope="row">{fill(t.cross, { fix: c.fix })}</th><td class:bad={!c.ok}><b>{height(Math.round(c.alt / 10) * 10, lang)}</b><br />{num(c.ias, lang)} kt</td><td>{#each limitsText(c, lang) as l (l)}<div>{l}</div>{/each}</td></tr>{/each}
  </tbody></table>
</div>

<style>
  .grade { font-size: 18px; } .grade b { font-size: 26px; color: var(--cyan); }
  ul { margin: 0 0 10px; padding-left: 20px; color: var(--amber); }
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr)); gap: 10px 20px; align-items: center; --map-h: 320px; }
</style>
