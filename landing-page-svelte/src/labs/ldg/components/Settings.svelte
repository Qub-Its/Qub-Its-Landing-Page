<script>
  // Settings over the start and pause screens. Loaded when it is first opened.
  import { onMount } from 'svelte';
  import { session, setFullscreen, setRudderAssist } from '../lib/session.svelte.js';
  import { prefs, resetPrefs, setPref } from '../lib/prefs.svelte.js';
  import { FOV_RANGE } from '../lib/settings.js';
  import { SETTINGS } from '../content/settings.js';
  import Bindings from './Bindings.svelte';
  /** @type {{ lang: 'es'|'en', cockpit: ReturnType<typeof import('../lib/cockpit.svelte.js').createCockpit>, input: ReturnType<typeof import('../../shared/input/input.js').createInput>, coarse: boolean, onclose: () => void }} */
  let { lang, cockpit, input, coarse, onclose } = $props();
  const t = $derived(SETTINGS[lang]);
  let dialog = $state(/** @type {HTMLDialogElement|undefined} */ (undefined)), capturing = $state(false);
  onMount(() => { dialog?.showModal(); return () => dialog?.close(); });
  function reset() {
    resetPrefs(); setRudderAssist(true); setFullscreen(true);
    if (!cockpit.ui.sound) cockpit.toggleSound(); if (!cockpit.ui.radio) cockpit.toggleRadio();
  }
</script>

{#snippet toggle(on, set, name, text)}
  <label class="switch"><input type="checkbox" checked={on} onchange={(e) => set(e.currentTarget.checked)} /><span><b>{name}</b>{#if text}{' '}{text}{/if}</span></label>
{/snippet}
{#snippet choice(key, options, name, text)}
  <fieldset><legend>{name}</legend>
    <div class="options">{#each options as [value, label] (value)}<label><input type="radio" name={key} {value} checked={prefs[key] === value} onchange={() => setPref(key, value)} /><span>{label}</span></label>{/each}</div>
    {#if text}<p>{text}</p>{/if}
  </fieldset>
{/snippet}

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} id="ldgSettings" aria-labelledby="ldgSettingsTitle" onclose={onclose} oncancel={(e) => { if (capturing) e.preventDefault(); }} onclick={(e) => { if (e.target === dialog && !capturing) dialog?.close(); }}>
  <div class="sheet">
    <header>
      <h1 id="ldgSettingsTitle">{t.title}</h1>
      <!-- svelte-ignore a11y_autofocus -->
      <button type="button" class="close" autofocus onclick={() => dialog?.close()}>{t.done}</button>
    </header>
    <div class="body">
      <section><h2>{t.help}</h2>
        {@render toggle(session.rudderAssist, setRudderAssist, t.rudder, t.rudderText)}
        {@render toggle(prefs.athr, (v) => setPref('athr', v), t.athr, t.athrText)}
        {@render choice('autobrake', t.brakes, t.autobrake)}
        <p>{t.free}</p>
      </section>
      <section><h2>{t.picture}</h2>
        {@render choice('quality', t.qualities, t.quality, t.qualityText)}
        <label class="slide"><span><b>{t.fov}</b> {prefs.fov > 0 ? `+${prefs.fov}` : prefs.fov}°</span><input type="range" min={FOV_RANGE[0]} max={FOV_RANGE[1]} step="1" value={prefs.fov} oninput={(e) => setPref('fov', +e.currentTarget.value)} /></label>
        {@render toggle(prefs.horizonLock, (v) => setPref('horizonLock', v), t.level, t.levelText)}
        {@render toggle(session.fullscreen, setFullscreen, t.fullscreen)}
      </section>
      <section><h2>{t.sound}</h2>
        {@render toggle(cockpit.ui.sound, cockpit.toggleSound, t.soundOn)}
        <label class="slide"><span><b>{t.volume}</b> {Math.round(prefs.volume * 100)} %</span><input type="range" min="0" max="100" step="5" value={Math.round(prefs.volume * 100)} disabled={!cockpit.ui.sound} oninput={(e) => setPref('volume', +e.currentTarget.value / 100)} /></label>
        {@render toggle(cockpit.ui.radio, cockpit.toggleRadio, t.radio)}
      </section>
      <section><h2>{t.controls}</h2>
        {#if !coarse}{@render toggle(prefs.touch, (v) => setPref('touch', v), t.touch, t.touchText)}{/if}
        <Bindings {t} {lang} {input} oncapture={(on) => (capturing = on)} />
      </section>
      <button type="button" class="reset" onclick={reset}>{t.reset}</button>
    </div>
  </div>
</dialog>

<style>
  dialog { width: min(720px, calc(100vw - 24px)); max-width: none; max-height: calc(100dvh - 24px); padding: 0; color: var(--fg); background: #0e1418; border: 1px solid var(--line); border-radius: 14px; overflow: hidden; }
  dialog::backdrop { background: #05080ab3; }
  .sheet { display: flex; flex-direction: column; max-height: calc(100dvh - 26px); }
  header { display: flex; align-items: center; gap: 16px; padding: 14px clamp(14px, 3vw, 24px); border-bottom: 1px solid var(--line); }
  h1 { margin: 0 auto 0 0; font-size: clamp(19px, 2.6vw, 24px); line-height: 1.2; }
  h2 { margin: 0 0 10px; font-size: 18px; }
  .close { min-height: 44px; padding: 8px 18px; font: 600 16px 'IBM Plex Sans', system-ui, sans-serif; color: #06222a; background: var(--cyan); border: 0; border-radius: 8px; cursor: pointer; }
  .body { display: grid; gap: 22px; padding: 16px clamp(14px, 3vw, 24px) 20px; overflow: auto; overscroll-behavior: contain; touch-action: pan-y; }
  section { display: grid; gap: 12px; min-width: 0; }
  section + section { border-top: 1px solid var(--line); padding-top: 18px; }
  section h2 { margin: 0; }
  p { margin: 0; color: var(--muted); font-size: 14px; }
  fieldset { margin: 0; padding: 0; border: 0; min-width: 0; }
  legend { padding: 0; margin-bottom: 6px; font-weight: 600; font-size: 15px; }
  fieldset p { margin-top: 6px; }
  .options { display: flex; flex-wrap: wrap; gap: 8px; }
  .options label { position: relative; cursor: pointer; }
  .options input { position: absolute; inset: 0; opacity: 0; margin: 0; cursor: pointer; }
  .options span { display: block; min-height: 44px; padding: 9px 16px; border: 1px solid #ffffff4d; border-radius: 8px; }
  .options input:checked + span { background: var(--cyan); border-color: var(--cyan); color: #06222a; font-weight: 600; }
  .options input:focus-visible + span { outline: 3px solid #fff; outline-offset: 2px; }
  .slide { display: grid; gap: 6px; font-size: 15px; }
  .slide input { width: 100%; height: 32px; margin: 0; accent-color: var(--cyan); }
  .reset { justify-self: start; min-height: 44px; padding: 8px 16px; color: var(--fg); background: #ffffff14; border: 1px solid #ffffff40; border-radius: 8px; font: inherit; cursor: pointer; }
</style>
