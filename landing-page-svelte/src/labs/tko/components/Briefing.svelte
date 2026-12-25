<script>
  // Start screen: the lessons, or the free flight with its choice of situation, what to do and the controls.
  import { SCENARIO_LIST } from '../lib/scenarios.js';
  import DeparturePicker from '../../shared/departures/DeparturePicker.svelte';
  import { sid } from '../lib/departure.svelte.js';
  import { chooseDeparture, chooseScenario, demo, fly, lookUp, session, setRudderChoice, showLessons } from '../lib/session.svelte.js';
  import ControlsHelp from './ControlsHelp.svelte';
  import Lessons from './Lessons.svelte';
  /** @type {{ t: any, lang: 'es'|'en', coarse: boolean, onhelp: () => void }} */
  let { t, lang, coarse, onhelp } = $props();
</script>

<h1>{t.heading}</h1>
<div class="modes" role="group" aria-label={t.lessons.modes}>
  <button type="button" aria-pressed={session.lesson === null} onclick={() => showLessons(false)}>{t.lessons.free}</button>
  <button type="button" aria-pressed={session.lesson !== null} onclick={() => showLessons(true)}>{t.lessons.tab}</button>
</div>
{#if session.lesson !== null}<Lessons {t} {lang} {coarse} {onhelp} />{:else}
<DeparturePicker {lang} icao={sid.icao} best={sid.best} onchoose={chooseDeparture} />
<fieldset class="scenarios">
  <legend>{t.situation}</legend>
  {#each SCENARIO_LIST as s (s.id)}
    <label><input type="radio" name="scenario" value={s.id} checked={session.scenario === s.id} onchange={() => chooseScenario(s.id)} /><span>{s.name[lang]}</span></label>
  {/each}
</fieldset>
<p>{t.brief[session.scenario] ?? ''}</p>
<ol>{#each t.steps as step}<li>{@html step}</li>{/each}</ol>
<p>{t.warnTail}</p>
<label class="switch"><input type="checkbox" checked={session.rudderAid} onchange={(e) => setRudderChoice(e.currentTarget.checked)} /><span><b>{t.rudder}</b> {t.rudderText}</span></label>
<button type="button" class="go" onclick={fly}>{t.fly}</button>
<div class="actions"><button type="button" onclick={demo}>{t.lessons.show}</button><button type="button" onclick={() => lookUp(true)}>{t.overhead.open}</button></div>
<ControlsHelp {t} {onhelp} />
{/if}
