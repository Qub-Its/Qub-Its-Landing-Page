<script>
  import { onMount } from 'svelte';
  import { restart, resume, session, setFullscreen, toBriefing } from '../lib/session.svelte.js';
  import ControlsHelp from './ControlsHelp.svelte';
  import { lessonById } from '../content/lessons.js';
  let { t, lang, cockpit, onhelp, onguide, onsettings } = $props();
  const lesson = $derived(lessonById(session.lesson));
  let first = $state(/** @type {HTMLButtonElement|undefined} */ (undefined));
  onMount(() => first?.focus());
</script>

<h1>{t.paused}</h1>
{#if lesson}<p><b>{lesson.name[lang]}.</b> {lesson.task[lang]}</p>{/if}
{#if session.padLost}<p role="alert">{t.padLost}</p>{/if}
<button type="button" class="go" bind:this={first} onclick={resume}>{t.resume}</button>
<div class="actions">
  <button type="button" onclick={restart}>{t.again}</button>
  <button type="button" onclick={toBriefing}>{lesson ? t.lessons.change : t.change}</button>
  <button type="button" onclick={onsettings}>{t.settings}</button>
</div>
<label class="switch"><input type="checkbox" checked={session.fullscreen} onchange={(e) => setFullscreen(e.currentTarget.checked)} /><span>{t.fullscreen}</span></label>
<label class="switch"><input type="checkbox" checked={cockpit.ui.sound} onchange={() => cockpit.toggleSound()} /><span>{t.sound}</span></label>
<label class="switch"><input type="checkbox" checked={cockpit.ui.radio} onchange={cockpit.toggleRadio} /><span>{t.radio}</span></label>
<ControlsHelp {t} {onhelp} {onguide} />
