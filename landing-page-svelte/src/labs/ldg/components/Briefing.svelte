<script>
  // Start screen: the lessons, or the free flight with its choice of situation, what to do and the controls.
  import { SCENARIO_LIST } from '../lib/scenarios.js';
  import { chooseScenario, fly, session, setRudderAssist, showLessons } from '../lib/session.svelte.js';
  import ControlsHelp from './ControlsHelp.svelte';
  import Lessons from './Lessons.svelte';
  let { t, lang, coarse, onhelp } = $props();
  const list = SCENARIO_LIST.filter((s) => s.mvp);
</script>

<h1>{t.heading}</h1>
<div class="modes" role="group" aria-label={t.lessons.modes}>
  <button type="button" aria-pressed={session.lesson === null} onclick={() => showLessons(false)}>{t.lessons.free}</button>
  <button type="button" aria-pressed={session.lesson !== null} onclick={() => showLessons(true)}>{t.lessons.tab}</button>
</div>
{#if session.lesson !== null}<Lessons {t} {lang} {coarse} {onhelp} />{:else}
<fieldset class="scenarios">
  <legend>{t.scenarios}</legend>
  {#each list as s (s.id)}
    <label><input type="radio" name="scenario" value={s.id} checked={session.scenario === s.id} onchange={() => chooseScenario(s.id)} /><span>{s.name[lang]}</span></label>
  {/each}
</fieldset>
<p>{t.brief[session.scenario] ?? ''}</p>
<ol>{#each t.steps as step}<li>{@html step}</li>{/each}</ol>
<label class="switch"><input type="checkbox" checked={session.rudderAssist} onchange={(e) => setRudderAssist(e.currentTarget.checked)} /><span><b>{t.rudder}</b> {t.rudderText}</span></label>
<button type="button" class="go" onclick={fly}>{t.fly}</button>
<ControlsHelp {t} {onhelp} />
{/if}
