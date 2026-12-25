<script>
  // 3D exterior view window: lazy-loads the three.js scene on first mount, renders only while open, on screen and
  // with the tab visible. ?debug3d exposes a frame counter; ?debug3d=nowebgl forces
  // the no-WebGL path.
  import { onMount, untrack } from 'svelte';
  import { displayed as flight } from '../lib/flight.svelte.js';
  import { FT } from '../lib/aircraft.js';
  import { UI } from '../i18n.js';
  import { towerPosition } from '../view3d/pose.js';

  /** @type {{ lang: 'es'|'en', open: boolean, camera: string, oncamera: (id: string) => void, onclose: () => void }} */
  let { lang, open, camera, oncamera, onclose } = $props();

  const t = $derived(UI[lang]);
  const CAMS = ['chase', 'side', 'tower'];
  // From the tower there is often only sky behind the aeroplane: how far and how high it is goes in words.
  const far = $derived.by(() => {
    if (camera !== 'tower') return '';
    const at = towerPosition(), m = Math.hypot(at.x - flight.x, at.y - flight.y, flight.agl * FT - at.z), n = (/** @type {number} */ v, d = 0) => v.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
    return `${m < 1852 ? `${n(Math.round(m / 50) * 50)} m` : `${n(m / 1852, 1)} NM`} · ${n(Math.round(flight.agl / 10) * 10)} ft ${t.towerUp}`;
  });
  const camLabel = { chase: 'camChase', side: 'camSide', tower: 'camTower' };

  let canvas = $state(/** @type {HTMLCanvasElement|undefined} */ (undefined));
  let stage = $state(/** @type {HTMLDivElement|undefined} */ (undefined));
  let status = $state(/** @type {'loading'|'ready'|'nowebgl'|'error'} */ ('loading'));
  /** @type {Awaited<ReturnType<typeof import('../view3d/world3d.js').createWorldView>> | null} */
  let view = null;
  // Dragging the picture carries the camera around the aeroplane; a vertical swipe on a phone still scrolls the page.
  let finger = -1, x = 0, y = 0;
  function look(/** @type {PointerEvent & { currentTarget: HTMLElement }} */ e) {
    if (e.type === 'pointerdown' && finger === -1) { e.currentTarget.setPointerCapture(finger = e.pointerId); x = e.clientX; y = e.clientY; return; }
    if (e.pointerId !== finger) return;
    view?.look(e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY;
  }
  const drop = (/** @type {PointerEvent} */ e) => { if (e.pointerId === finger) finger = -1; };
  let onScreen = true;
  let gone = false;
  const debug = new URLSearchParams(location.search).get('debug3d');

  // Loads the scene chunk and creates the view. Re-run on reopen after an error (e.g. chunk fetch failed).
  function load() {
    status = 'loading';
    import('../view3d/world3d.js')
      .then((m) => m.createWorldView(/** @type {HTMLCanvasElement} */ (canvas), () => flight, { camera, debugFail: debug === 'nowebgl' }))
      .then((v) => {
        if (gone) { v.dispose(); return; }
        view = v;
        const r = stage?.getBoundingClientRect();
        if (r) v.resize(r.width, r.height);
        v.setCamera(camera);
        status = 'ready';
        sync();
      })
      .catch((e) => { status = e?.message === 'webgl-unavailable' ? 'nowebgl' : 'error'; });
  }

  function sync() {
    if (!view) return;
    if (open && onScreen && !document.hidden) view.start();
    else view.stop();
  }

  $effect(() => { open; sync(); });
  // Read `camera` before touching `view`: view is null until the lazy scene loads, and `view?.setCamera(camera)` would
  // short-circuit without reading the prop, so the effect would never subscribe to camera changes.
  $effect(() => { const id = camera; view?.setCamera(id); });
  // Retry only on a closed → open transition, never in a loop. Covers scene-creation errors; a failed chunk fetch is
  // cached by the browser's module map until reload, hence the reload button in the error message.
  let wasOpen = untrack(() => open); // initial value on purpose: the effect tracks transitions
  $effect(() => {
    const o = open;
    if (o && !wasOpen && untrack(() => status) === 'error') load();
    wasOpen = o;
  });

  onMount(() => {
    load();
    const ro = new ResizeObserver(([e]) => view?.resize(e.contentRect.width, e.contentRect.height));
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); });
    if (stage) { ro.observe(stage); io.observe(stage); }
    document.addEventListener('visibilitychange', sync);
    // A lost context (GPU reset, phone under memory pressure) would leave a frozen picture: show the message.
    const onLost = () => { if (gone || !view) return; const v = view; view = null; v.dispose(); status = 'error'; };
    canvas?.addEventListener('webglcontextlost', onLost);
    if (debug !== null) /** @type {any} */ (window).__c172_3d = () => ({ status, frames: view?.frames ?? 0, camera: view?.cameraPosition ?? null });
    return () => {
      gone = true;
      canvas?.removeEventListener('webglcontextlost', onLost);
      ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      view?.dispose(); view = null;
    };
  });
</script>

<section class="ext3d" hidden={!open} data-status={status} aria-label={t.ext3dTitle}>
  <div class="ext3d-head">
    <span class="ext3d-title">{t.ext3dTitle}</span>
    <div class="ext3d-cams" role="group" aria-label={t.ext3dTitle}>
      {#each CAMS as id}
        <button type="button" class="ext3d-cam" data-cam={id} aria-pressed={camera === id} onclick={() => oncamera(id)}>{t[camLabel[id]]}</button>
      {/each}
    </div>
    <button type="button" class="ext3d-close" aria-label={t.close} onclick={onclose}>×</button>
  </div>
  <div class="ext3d-stage" bind:this={stage}>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <canvas bind:this={canvas} class:turnable={camera !== 'tower'} hidden={status === 'nowebgl' || status === 'error'} onpointerdown={look} onpointermove={look} onpointerup={drop} onpointercancel={drop}></canvas>
    {#if far && status === 'ready'}<p class="ext3d-far">{far}</p>{/if}
    {#if status !== 'ready'}
      <div class="ext3d-msg">
        <p>{status === 'loading' ? t.ext3dLoading : status === 'nowebgl' ? t.ext3dNoWebgl : t.ext3dError}</p>
        {#if status === 'error'}<button type="button" class="ext3d-reload" onclick={() => location.reload()}>{t.ext3dReload}</button>{/if}
      </div>
    {/if}
  </div>
</section>

<style>
  .ext3d { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; overflow: hidden; display: flex; flex-direction: column; }
  .ext3d { container-type: inline-size; }
  @container (max-width: 340px) { .ext3d-title { display: none; } .ext3d-cams { margin-right: auto; } }
  .ext3d[hidden] { display: none; }
  .ext3d-head { display: flex; align-items: center; gap: 8px; padding: 6px 8px 6px 12px; border-bottom: 1px solid var(--line); background: var(--panel-2); }
  .ext3d-title { font-family: var(--f-ui); font-size: 12px; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); margin-right: auto; }
  .ext3d-cams { display: flex; gap: 4px; }
  .ext3d-far { position: absolute; left: 8px; bottom: 8px; margin: 0; padding: 4px 8px; font: 500 13px var(--f-ui); color: #fff; background: #0b0f12cc; border-radius: 4px; pointer-events: none; }
  @media (pointer: coarse) { .ext3d-cam { min-height: 40px; } .ext3d-close { min-width: 40px; min-height: 40px; } }
  .ext3d-cam { font-family: var(--f-ui); font-size: 12px; letter-spacing: .06em; text-transform: uppercase; background: none; border: 1px solid var(--line); border-radius: 4px; color: var(--muted); padding: 4px 8px; cursor: pointer; }
  .ext3d-cam[aria-pressed="true"] { background: var(--cyan); border-color: var(--cyan); color: #06222a; }
  .ext3d-close { background: none; border: 0; color: var(--muted); font-size: 20px; line-height: 1; padding: 0 6px; cursor: pointer; }
  .ext3d-stage { position: relative; height: 260px; background: #3d86c6; }
  .ext3d-stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  .ext3d-stage canvas.turnable { cursor: grab; touch-action: pan-y; }
  .ext3d-stage canvas.turnable:active { cursor: grabbing; }
  .ext3d-msg { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 16px; text-align: center; color: #fff; background: var(--panel); }
  .ext3d-msg p { margin: 0; }
  .ext3d-reload { font-family: var(--f-ui); font-size: 12px; letter-spacing: .06em; text-transform: uppercase; background: var(--panel-2); border: 1px solid var(--line); border-radius: 4px; color: var(--fg); padding: 6px 12px; cursor: pointer; }
  @media (max-width: 980px) { .ext3d-stage { height: 200px; } }
</style>
