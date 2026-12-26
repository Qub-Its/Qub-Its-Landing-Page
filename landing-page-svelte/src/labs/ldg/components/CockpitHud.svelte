<script>
  // Over the cockpit view: caption of the last callout or effect, view selector, help button and sound switch. Their keys (C and M) come through the shared input layer.
  import { VIEW_IDS } from '../lib/deck-pose.js';
  /** @type {{ cockpit: ReturnType<typeof import('../lib/cockpit.svelte.js').createCockpit>, t: any, onhelp: () => void, extra?: { label: string, open: () => void } }} extra: one more view, which hides this bar */
  let { cockpit, t, onhelp, extra } = $props();
  const ui = $derived(cockpit.ui);

  /** @param {KeyboardEvent} e */
  function onkeydown(e) {
    if (ui.blocked && e.code !== 'KeyM' && !e.repeat) cockpit.wakeSound();
  }
  // The flying keys must keep going to the aircraft after a click on a button.
  const act = (/** @type {() => void} */ fn) => (/** @type {MouseEvent} */ e) => { fn(); if (e.detail > 0) /** @type {HTMLElement} */ (e.currentTarget).blur(); };
</script>

<svelte:window {onkeydown} />

<p class="caption" aria-live="polite">{ui.caption}</p>
<p class="message" aria-live="polite">{#if ui.message}<b>{t.radioLabel}</b> {ui.message}{/if}</p>
<div class="tools">
  <div role="group" aria-label={t.viewLabel}>
    {#each VIEW_IDS as id (id)}<button type="button" aria-pressed={ui.view === id} onclick={act(() => cockpit.setView(id))}>{t.views[id]}</button>{/each}
    {#if extra}<button type="button" aria-pressed="false" onclick={act(extra.open)}>{extra.label}</button>{/if}
  </div>
  <div class="pair">
  <button type="button" class="help-open" aria-label={t.help.open} onclick={onhelp}><b aria-hidden="true">?</b><span> {t.help.open}</span></button>
  <button type="button" onclick={act(cockpit.toggleSound)}>{!ui.sound ? t.soundOff : ui.blocked ? t.soundWake : t.soundOn}</button>
  </div>
</div>

<style>
  .caption { position: absolute; left: 50%; top: calc(max(12px, env(safe-area-inset-top)) + clamp(62px, 8vw, 88px)); transform: translateX(-50%); margin: 0; padding: 0 14px; border-radius: 8px; background: #0b0f12b8; font: 700 clamp(20px, 3vw, 34px)/1.35 'IBM Plex Sans', system-ui, sans-serif; white-space: nowrap; pointer-events: none; }
  .caption:empty { visibility: hidden; }
  /* Between the touch stick and the lever, below everything the pilot reads. */
  .message { position: absolute; left: 50%; bottom: max(12px, env(safe-area-inset-bottom)); transform: translateX(-50%); width: max-content; max-width: min(620px, calc(100vw - 2 * clamp(110px, 34vmin, 180px) - 60px)); margin: 0; padding: 6px 14px; border-radius: 8px; background: #0b0f12d9; font-size: 15px; line-height: 1.35; text-align: center; pointer-events: none; }
  .message:empty { visibility: hidden; }
  .message b { color: var(--green); font-weight: 600; }
  .tools { position: absolute; right: max(12px, env(safe-area-inset-right)); top: max(12px, env(safe-area-inset-top)); display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
  .tools div { display: flex; }
  .tools .pair { gap: 8px; }
  .help-open b { color: var(--cyan); }
  button { min-height: 36px; padding: 6px 12px; font: 500 14px 'IBM Plex Sans', system-ui, sans-serif; color: var(--fg); background: #0b0f12b8; border: 1px solid var(--line); border-radius: 8px; cursor: pointer; }
  .tools [role='group'] button { border-radius: 0; margin-left: -1px; }
  .tools [role='group'] button:first-child { border-radius: 8px 0 0 8px; }
  .tools [role='group'] button:last-child { border-radius: 0 8px 8px 0; }
  button[aria-pressed='true'] { background: var(--cyan); color: #06222a; }
  button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
  @media (max-width: 760px) and (orientation: portrait) { .tools { top: calc(max(12px, env(safe-area-inset-top)) + 84px); left: 12px; right: 12px; flex-direction: row; justify-content: space-between; } .caption { top: 160px; } .message { max-width: calc(100vw - 24px); padding: 4px 10px; font-size: 13px; } }
  @media (max-width: 460px) { .help-open span { display: none; } .help-open { min-width: 36px; } .tools .pair { gap: 5px; } .tools { flex-wrap: wrap; } .caption { top: 188px; } }
  @media (max-height: 460px) { button { min-height: 34px; padding: 4px 10px; } .caption { top: 60px; } }
</style>
