<script>
  // Start screen: the lessons, or the free flight with its choice of situation, what to do and the controls.
  import { SCENARIO_LIST } from '../lib/scenarios.js';
  import { AIRPORTS } from '../../shared/world/airports.js';
  import { activeAirport, chooseAirport, chooseScenario, fly, lookUp, session, setRudderAssist, showLessons } from '../lib/session.svelte.js';
  import CrNotice from '../../shared/world/CrNotice.svelte';
  import { CR_NOTICE } from '../../shared/world/cr-notice.js';
  import ControlsHelp from './ControlsHelp.svelte';
  import Lessons from './Lessons.svelte';
  let { t, lang, coarse, onhelp, onguide } = $props();
  const list = SCENARIO_LIST.filter((s) => s.mvp);
</script>

<h1>{t.heading}</h1>
<div class="modes" role="group" aria-label={t.lessons.modes}>
  <button type="button" aria-pressed={session.lesson === null} onclick={() => showLessons(false)}>{t.lessons.free}</button>
  <button type="button" aria-pressed={session.lesson !== null} onclick={() => showLessons(true)}>{t.lessons.tab}</button>
</div>
{#if session.lesson !== null}<Lessons {t} {lang} {coarse} {onhelp} {onguide} />{:else}
<fieldset class="scenarios">
  <legend>{t.runway}</legend>
  {#each AIRPORTS as a (a.id)}
    <label><input type="radio" name="airport" value={a.id} checked={session.airport === a.id} onchange={() => chooseAirport(a.id)} /><span>{a.name[lang]}{#if a.icao}<small>{a.runway.id}</small>{/if}</span></label>
  {/each}
</fieldset>
<p>{activeAirport().text[lang]}{#if activeAirport().icao}{' '}{t.runwayFacts(activeAirport().runway.lengthM)}{/if}</p>
{#if activeAirport().source === 'aip-cr'}<CrNotice {lang} />{/if}
<fieldset class="scenarios">
  <legend>{t.scenarios}</legend>
  {#each list as s (s.id)}
    <label><input type="radio" name="scenario" value={s.id} checked={session.scenario === s.id} onchange={() => chooseScenario(s.id)} /><span>{s.name[lang]}</span></label>
  {/each}
</fieldset>
<p>{t.brief[session.scenario] ?? ''}</p>
<ol>{#each t.steps as step}<li>{@html step}</li>{/each}</ol>
<label class="switch"><input type="checkbox" checked={session.rudderAssist} onchange={(e) => setRudderAssist(e.currentTarget.checked)} /><span><b>{t.rudder}</b> {t.rudderText}</span></label>
{#if activeAirport().source === 'aip-cr'}<p class="go-note"><b>{activeAirport().name[lang]} {activeAirport().runway.id}</b> · {CR_NOTICE[lang].short}</p>{/if}
<button type="button" class="go" class:noted={activeAirport().source === 'aip-cr'} onclick={fly}>{t.fly}</button>
<div class="actions"><button type="button" onclick={() => lookUp(true)}>{t.overhead.open}</button></div>
<ControlsHelp {t} {onhelp} {onguide} />
{/if}
