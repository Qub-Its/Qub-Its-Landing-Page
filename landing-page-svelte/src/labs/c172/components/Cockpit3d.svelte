<script>
  // Full-window 3D cockpit. It loads its scene (and three.js) when it is opened and frees it when it is closed; meanwhile
  // the aeroplane waits. Without WebGL, or if the picture is lost, onfail takes the pilot back to the flat panel, paused.
  // ?debug3d exposes a frame counter; ?debug3d=nowebgl forces the fallback.
  import { onMount } from 'svelte';
  import { displayed, flight, pause, SCENARIOS, settings, togglePause } from '../lib/flight.svelte.js';
  import { toggleSound } from '../lib/sound.svelte.js';
  import { VIEW_IDS } from '../lib/deck-pose.js';
  import { UI } from '../i18n.js';
  import { CR_NOTICE } from '../../shared/world/cr-notice.js';
  import { scenarioName } from '../lib/scenarios.js';

  /** @type {{ lang: 'es'|'en', view: keyof typeof import('../lib/deck-pose.js').VIEWS, alarm: string, onview: (id: any) => void, onscenario: (id: string) => void, onclose: () => void, onreset: () => void, onfail: () => void, place?: string,
   *   strip: import('svelte').Snippet, over: import('svelte').Snippet, figures: import('svelte').Snippet, controls: import('svelte').Snippet }} */
  let { lang, view, alarm, onview, onscenario, onclose, onreset, onfail, place = '', strip, over, figures, controls } = $props();
  const t = $derived(UI[lang]);
  const coarse = matchMedia('(pointer: coarse)').matches, small = coarse && matchMedia('(max-width: 980px)').matches;
  let status = $state(/** @type {'loading'|'ready'} */ ('loading'));
  let hands = $state(coarse);
  let root = $state(/** @type {HTMLElement|undefined} */ (undefined)), canvas = $state(/** @type {HTMLCanvasElement|undefined} */ (undefined));
  let scene = $state.raw(/** @type {Awaited<ReturnType<typeof import('../view3d/cockpit3d.js').createCockpit3d>>|null} */ (null));
  $effect(() => { const id = view; scene?.setView(id); });

  // Dragging the picture turns the head.
  let finger = -1, x = 0, y = 0;
  function look(/** @type {PointerEvent & { currentTarget: HTMLElement }} */ e) {
    if (e.type === 'pointerdown' && finger === -1) { e.currentTarget.setPointerCapture(finger = e.pointerId); x = e.clientX; y = e.clientY; return; }
    if (e.pointerId !== finger) return;
    scene?.look(e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY;
  }
  const drop = (/** @type {PointerEvent} */ e) => { if (e.pointerId === finger) finger = -1; };

  onMount(() => {
    const debug = new URLSearchParams(location.search).get('debug3d'), resume = !flight.paused;
    let gone = false, failed = false;
    pause(true); root?.focus();
    const lost = () => { if (gone) return; failed = true; pause(true); onfail(); };
    import('../view3d/cockpit3d.js')
      .then((m) => m.createCockpit3d(/** @type {HTMLCanvasElement} */ (canvas), () => displayed, { small, debugFail: debug === 'nowebgl' }))
      .then((v) => {
        if (gone) { v.dispose(); return; }
        const r = /** @type {HTMLElement} */ (root).getBoundingClientRect();
        scene = v; v.setView(view); v.resize(r.width, r.height); v.start(); status = 'ready';
        if (resume) pause(false);
      })
      .catch(lost);
    const ro = new ResizeObserver(([e]) => scene?.resize(e.contentRect.width, e.contentRect.height));
    if (root) ro.observe(root);
    canvas?.addEventListener('webglcontextlost', lost);
    if (debug !== null) /** @type {any} */ (window).__c172_cockpit = () => ({ status, view, frames: scene?.frames ?? 0, ...scene?.info() });
    return () => {
      gone = true; ro.disconnect(); canvas?.removeEventListener('webglcontextlost', lost);
      if (status === 'loading' && resume && !failed) pause(false);
      scene?.dispose(); scene = null;
    };
  });
</script>

<div class="ck" class:hands bind:this={root} role="region" aria-label={t.cockpitTitle} tabindex="-1" data-status={status}>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <canvas bind:this={canvas} aria-hidden="true" onpointerdown={look} onpointermove={look} onpointerup={drop} onpointercancel={drop}></canvas>
  <div class="ck-top">
    <div class="ck-strip">{@render strip()}</div>
    <div class="ck-bar">
      <div class="ck-views" role="group" aria-label={t.cockpitViews}>
        {#each VIEW_IDS as id}<button type="button" class="btn" data-view={id} aria-pressed={view === id} onclick={() => onview(id)}>{t.cockpitView[id]}</button>{/each}
      </div>
      <select class="btn" aria-label={t.scenario} value={flight.scenario} onchange={(e) => { onscenario(e.currentTarget.value); e.currentTarget.blur(); }}>
        {#each SCENARIOS as sc (sc.id)}<option value={sc.id}>{scenarioName(sc, lang, flight.airport)}</option>{/each}
      </select>
      <button type="button" class="btn" data-hands aria-pressed={hands} onclick={() => (hands = !hands)}>{t.controls}</button>
      <button type="button" class="btn" data-sound aria-pressed={settings.sound} title={t.soundTitle} onclick={toggleSound}>{settings.sound ? t.soundOn : t.soundOff}</button>
      <button type="button" class="btn" aria-pressed={flight.paused && status === 'ready'} onclick={togglePause}>{t.pause}</button>
      <button type="button" class="btn" onclick={onreset}>{t.reset}</button>
      <button type="button" class="btn primary" data-cockpit-exit onclick={onclose}>{t.cockpitExit}</button>
      {#if place}<p class="ck-place"><b>{place}</b> · {CR_NOTICE[lang].short}</p>{/if}
    </div>
  </div>
  {#if status === 'loading'}<p class="ck-msg" role="status">{t.cockpitLoading}</p>{:else}{@render over()}{/if}
  {#if alarm}<p class="ck-alarm" aria-hidden="true">{alarm}</p>{/if}
  {@render figures()}
  {#if hands}{@render controls()}{/if}
</div>
