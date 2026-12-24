<script>
  // On-screen stick and thrust lever for phones and tablets. They write the shared input layer's pointer state.
  // Task 2.3 completes them (pedals, buttons, looking around).
  import { onDestroy } from 'svelte';
  import { flight } from '../lib/flight.svelte.js';
  let { t, state: p, onpause } = $props();

  let x = $state(0), y = $state(0), grab = { id: -1, from: 0, lever: 0, height: 1 };
  let thumb = -1; // one finger per control: a second one on it is ignored
  const unit = (/** @type {number} */ v) => Math.min(1, Math.max(-1, v));
  const write = (/** @type {number} */ nx, /** @type {number} */ ny) => { x = nx; y = ny; p.stickX = nx; p.stickY = ny; };

  /** @param {PointerEvent & { currentTarget: HTMLElement }} e */
  function stick(e) {
    if (e.type === 'pointerdown' && thumb === -1) e.currentTarget.setPointerCapture(thumb = e.pointerId);
    if (e.pointerId !== thumb) return;
    const r = e.currentTarget.getBoundingClientRect();
    write(unit(((e.clientX - r.left) / r.width) * 2 - 1), unit(((e.clientY - r.top) / r.height) * 2 - 1));
  }
  /** The lever moves with the finger from where it is, so touching it never makes it jump. @param {PointerEvent & { currentTarget: HTMLElement }} e */
  function lever(e) {
    if (e.type === 'pointerdown' && grab.id === -1) { e.currentTarget.setPointerCapture(e.pointerId); p.leverUp = false; grab = { id: e.pointerId, from: e.clientY, lever: flight.lever, height: e.currentTarget.clientHeight }; }
    if (e.pointerId !== grab.id) return;
    p.lever = Math.min(1, Math.max(0, grab.lever + (grab.from - e.clientY) / grab.height));
  }
  const drop = (/** @type {PointerEvent} */ e) => { if (e.pointerId === grab.id) { grab.id = -1; p.leverUp = true; } };
  const centre = (/** @type {PointerEvent} */ e) => { if (e.pointerId === thumb) { thumb = -1; write(0, 0); } };
  onDestroy(() => { write(0, 0); p.lever = null; p.leverUp = false; });
</script>

<div class="touch">
  <div class="pad" role="application" aria-label={t.touchStick} onpointerdown={stick} onpointermove={stick} onpointerup={centre} onpointercancel={centre}>
    <i style:left="{50 + x * 38}%" style:top="{50 + y * 38}%"></i>
  </div>
  <button type="button" class="hold" aria-label={t.pauseLabel} onclick={onpause}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3v14H7zM14 5h3v14h-3z" /></svg></button>
  <div class="lever" role="application" aria-label={t.touchLever} onpointerdown={lever} onpointermove={lever} onpointerup={drop} onpointercancel={drop}>
    <i style:bottom="{flight.lever * 82}%"></i>
  </div>
</div>
