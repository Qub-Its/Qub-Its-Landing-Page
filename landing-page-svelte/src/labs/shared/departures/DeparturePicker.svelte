<script>
  // Start screen: the straight climb or one of the published departures, with its chart and its rule.
  import { CHARTS_URL, DEPARTURES, departureOf } from '../world/departures.js';
  import { createRoute } from '../flight/route.js';
  import DepartureMap from './DepartureMap.svelte';
  import { fill, height, TEXT } from './i18n.js';

  /** @type {{ lang: 'es'|'en', icao: string|null, best: Record<string, string>, onchoose: (icao: string|null) => void, onwatch: () => void }} */
  let { lang, icao, best, onchoose, onwatch } = $props();
  const t = $derived(TEXT[lang]), dep = $derived(departureOf(icao));
  /** Flown at about 4.1 nautical miles a minute. */
  const min = $derived(dep ? Math.round(createRoute(dep).line[createRoute(dep).line.length - 1].d / 1852 / 4.1) : 0);
</script>

<fieldset class="scenarios"><legend>{t.choose}</legend>
  <label><input type="radio" name="departure" checked={!dep} onchange={() => onchoose(null)} /><span>{t.straight}<small>{t.practice}</small></span></label>
  {#each DEPARTURES as d (d.icao)}<label><input type="radio" name="departure" value={d.icao} checked={dep === d} onchange={() => onchoose(d.icao)} /><span>{d.airport.name[lang]}<small>{d.runway.id}{best[d.icao] ? ` · ${best[d.icao]}` : ''}</small></span></label>{/each}
</fieldset>
{#if dep}
  <section class="dep">
    <DepartureMap {dep} {lang} />
    <div>
      <h2>{dep.name}</h2>
      <p>{dep.text[lang]}</p>
      <p class="hint">{t.top}: {height(dep.topFt, lang)} · {fill(t.length, { min })}</p>
      <p><a href={CHARTS_URL} target="_blank" rel="noopener">{t.source}</a></p>
      <button type="button" onclick={onwatch}>{t.demo}</button>
    </div>
  </section>
{/if}

<style>
  .dep { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 8px 20px; align-items: center; margin: 0 0 14px; --map-h: 340px; }
  h2 { margin: 0 0 6px; font-size: 18px; }
  a { color: var(--cyan); }
  button { width: 100%; min-height: 44px; padding: 10px 14px; color: var(--fg); background: #ffffff14; border: 1px solid #ffffff40; border-radius: 8px; font: inherit; cursor: pointer; }
  button:hover { background: #ffffff26; }
  @media (max-width: 560px) { .dep { grid-template-columns: 1fr; --map-h: 300px; } }
</style>
