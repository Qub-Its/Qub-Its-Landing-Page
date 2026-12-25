<script>
  // On-screen yoke, thrust lever and one button that does what comes next (lib/touch-action.js), for phones and tablets.
  // They write the shared input layer's pointer state.
  import { onDestroy } from 'svelte';
  import { control, flight } from '../lib/flight.svelte.js';
  import { TOUCH_INPUT } from '../lib/touch-action.js';
  /** @type {{ t: any, state: ReturnType<typeof import('../../shared/input/input.js').createInput>['pointerState'], onpause: () => void }} */
  let { t, state: p, onpause } = $props();

  let x = $state(0), y = $state(0), grab = { id: -1, from: 0, lever: 0, height: 1 };
  let thumb = -1; // one finger per control: a second one on it is ignored
  const unit = (/** @type {number} */ v) => Math.min(1, Math.max(-1, v));
  const write = (/** @type {number} */ nx, /** @type {number} */ ny) => { x = nx; y = ny; p.stickX = nx; p.stickY = ny; };
  /** @param {PointerEvent & { currentTarget: HTMLElement }} e */
  function yoke(e) {
    if (e.type === 'pointerdown' && thumb === -1) e.currentTarget.setPointerCapture(thumb = e.pointerId);
    if (e.pointerId !== thumb) return;
    const r = e.currentTarget.getBoundingClientRect();
    write(unit(((e.clientX - r.left) / r.width) * 2 - 1), unit(((e.clientY - r.top) / r.height) * 2 - 1));
  }
  const centre = (/** @type {PointerEvent} */ e) => { if (e.pointerId === thumb) { thumb = -1; write(0, 0); } };
  /** The lever moves with the finger from where it is, so touching it never makes it jump. @param {PointerEvent & { currentTarget: HTMLElement }} e */
  function lever(e) {
    if (e.type === 'pointerdown' && grab.id === -1) { e.currentTarget.setPointerCapture(e.pointerId); p.leverUp = false; grab = { id: e.pointerId, from: e.clientY, lever: flight.lever, height: e.currentTarget.clientHeight }; }
    if (e.pointerId !== grab.id) return;
    p.lever = Math.min(1, Math.max(0, grab.lever + (grab.from - e.clientY) / grab.height));
  }
  const drop = (/** @type {PointerEvent} */ e) => { if (e.pointerId === grab.id) { grab.id = -1; p.leverUp = true; } };

  // The button keeps the action it had when it was touched, although the next one may already be due.
  let holding = $state(/** @type {string|null} */ (null)), timer = /** @type {any} */ (0);
  const next = $derived(control.pilot ? null : flight.touch); // in a demonstration the pilot does it
  function press(/** @type {PointerEvent & { currentTarget: HTMLElement }} */ e) {
    if (!next || holding) return;
    const id = TOUCH_INPUT[next]; holding = id; p.buttons.add(id);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the pointer has already gone */ }
    // A tap can end before the next frame reads it.
    clearTimeout(timer);
  }
  function release() { const id = holding; if (!id) return; holding = null; timer = setTimeout(() => p.buttons.delete(id), id === TOUCH_INPUT.brake ? 0 : 60); }
  onDestroy(() => { clearTimeout(timer); write(0, 0); p.buttons.clear(); p.lever = null; p.leverUp = false; });
</script>

<div class="touch">
  <div class="pad" role="application" aria-label={t.touchStick} onpointerdown={yoke} onpointermove={yoke} onpointerup={centre} onpointercancel={centre}>
    <i style:left="{50 + x * 38}%" style:top="{50 + y * 38}%"></i>
  </div>
  <button type="button" class="hold" aria-label={t.pauseLabel} onclick={onpause}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3v14H7zM14 5h3v14h-3z" /></svg></button>
  {#if next || holding}<button type="button" class="next" class:stop={next === 'idle' || next === 'brake'} onpointerdown={press} onpointerup={release} onpointercancel={release}>{next ? t.touchDo[next] : ''}</button>{/if}
  <div class="lever" role="application" aria-label={t.touchLever} onpointerdown={lever} onpointermove={lever} onpointerup={drop} onpointercancel={drop}>
    <i style:bottom="{flight.lever * 82}%"></i>
  </div>
</div>

<style>
  .next { right: calc(max(14px, env(safe-area-inset-right)) + 72px); bottom: calc(max(14px, env(safe-area-inset-bottom)) + 8px); min-width: 92px; min-height: 64px; padding: 8px 14px; font: 600 17px 'IBM Plex Sans', system-ui, sans-serif; color: #06222a; background: var(--cyan); border: 0; border-radius: 12px; }
  .next.stop { color: #2a0d08; background: var(--amber); }
  .next:active { filter: brightness(1.2); }
  /* Beside the button: this page has no row of system buttons under the stick, as the A320 has. */
  @media (max-width: 760px) and (orientation: portrait) { .touch .pad, .touch .lever { bottom: calc(max(14px, env(safe-area-inset-bottom)) + 60px); } }
  @media (max-width: 760px) and (orientation: portrait) { .next { bottom: calc(max(14px, env(safe-area-inset-bottom)) + 60px); } }
</style>
