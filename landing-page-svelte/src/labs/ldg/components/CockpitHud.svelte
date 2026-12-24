<script>
  // Over the cockpit view: caption of the last callout or effect, view selector and sound switch, with their keys.
  import { VIEW_IDS } from '../lib/deck-pose.js';
  /** @type {{ cockpit: ReturnType<typeof import('../lib/cockpit.svelte.js').createCockpit> }} */
  let { cockpit } = $props();
  const ui = $derived(cockpit.ui);
  const NAME = { cabin: 'Cabina', runway: 'Pista', controls: 'Controles' };

  /** @param {KeyboardEvent} e */
  function onkeydown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.code === 'KeyM') cockpit.toggleSound(); else if (e.code === 'KeyC') cockpit.nextView(); else if (ui.blocked) cockpit.wakeSound();
  }
  // The flying keys must keep going to the aircraft after a click on a button.
  const act = (/** @type {() => void} */ fn) => (/** @type {MouseEvent} */ e) => { fn(); if (e.detail > 0) /** @type {HTMLElement} */ (e.currentTarget).blur(); };
</script>

<svelte:window {onkeydown} />

<p class="caption" aria-live="polite">{ui.caption}</p>
<div class="tools">
  <div role="group" aria-label="Vista">
    {#each VIEW_IDS as id (id)}<button type="button" aria-pressed={ui.view === id} onclick={act(() => cockpit.setView(id))}>{NAME[id]}</button>{/each}
  </div>
  <button type="button" onclick={act(cockpit.toggleSound)}>{!ui.sound ? 'Sonido: no' : ui.blocked ? 'Activar sonido' : 'Sonido: sí'}</button>
</div>

<style>
  .caption { position: absolute; left: 50%; top: calc(max(12px, env(safe-area-inset-top)) + clamp(62px, 8vw, 88px)); transform: translateX(-50%); margin: 0; padding: 0 14px; border-radius: 8px; background: #0b0f12b8; font: 700 clamp(20px, 3vw, 34px)/1.35 'IBM Plex Sans', system-ui, sans-serif; white-space: nowrap; pointer-events: none; }
  .caption:empty { visibility: hidden; }
  .tools { position: absolute; right: max(12px, env(safe-area-inset-right)); top: max(12px, env(safe-area-inset-top)); display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
  .tools div { display: flex; }
  button { min-height: 36px; padding: 6px 12px; font: 500 14px 'IBM Plex Sans', system-ui, sans-serif; color: var(--fg); background: #0b0f12b8; border: 1px solid var(--line); border-radius: 8px; cursor: pointer; }
  .tools div button { border-radius: 0; margin-left: -1px; }
  .tools div button:first-child { border-radius: 8px 0 0 8px; }
  .tools div button:last-child { border-radius: 0 8px 8px 0; }
  button[aria-pressed='true'] { background: var(--cyan); color: #06222a; }
  button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
  @media (max-width: 760px) and (orientation: portrait) { .tools { top: calc(max(12px, env(safe-area-inset-top)) + 84px); left: 12px; right: 12px; flex-direction: row; justify-content: space-between; } .caption { top: 160px; } }
  @media (max-height: 460px) { button { min-height: 34px; padding: 4px 10px; } .caption { top: 60px; } }
</style>
