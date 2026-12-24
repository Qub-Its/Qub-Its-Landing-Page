<script>
  // 3D stage: lazy-loads the director (three.js chunk) on first mount, renders only while `active`, on screen and
  // with the tab visible (and then only draws when the picture changes). Explode scene: hover highlights and tapping picks an LRU (onpick). Falls back to an SVG diagram without WebGL
  // (?debug3d=nowebgl forces it); ?debug3d exposes window.__g1000_3d().
  import { onMount, untrack } from 'svelte';
  import Fallback3d from './Fallback3d.svelte';
  import { UI, tr } from '../i18n.js';
  import { LRUS } from '../content/lru.js';

  /**
   * @type {{ lang: 'es'|'en', active: boolean, scene: 'cockpit'|'explode', cue: string, label?: {es: string, en: string}|null,
   *   pickable?: boolean, onpick?: (part: string) => void }}
   */
  let { lang, active, scene, cue, label = null, pickable = false, onpick = () => {} } = $props();
  const t = $derived(UI[lang]);

  let canvas = $state(/** @type {HTMLCanvasElement|undefined} */ (undefined));
  let stage = $state(/** @type {HTMLDivElement|undefined} */ (undefined));
  let labelsEl = $state(/** @type {HTMLDivElement|undefined} */ (undefined));
  let status = $state(/** @type {'loading'|'ready'|'nowebgl'|'error'} */ ('loading'));
  /** @type {Awaited<ReturnType<typeof import('../view3d/director.js').createDirector>> | null} */
  let view = null;
  let onScreen = true, gone = false;
  const debug = new URLSearchParams(location.search).get('debug3d');
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const screens = () => ({
    pfd: /** @type {SVGSVGElement|null} */ (document.querySelector('#gdu-pfd > svg')),
    mfd: /** @type {SVGSVGElement|null} */ (document.querySelector('#gdu-mfd > svg')),
  });

  function load() {
    status = 'loading';
    import('../view3d/director.js')
      .then((m) => m.createDirector(/** @type {HTMLCanvasElement} */ (canvas), { debugFail: debug === 'nowebgl', reduced, screens, labelsEl }))
      .then((v) => {
        if (gone) { v.dispose(); return; }
        view = v;
        const r = stage?.getBoundingClientRect();
        if (r) v.resize(r.width, r.height);
        v.setScene(untrack(() => scene));
        v.cue(untrack(() => cue));
        v.setPickable(untrack(() => pickable));
        status = 'ready';
        sync();
      })
      .catch((e) => { status = e?.message === 'webgl-unavailable' ? 'nowebgl' : 'error'; });
  }
  function sync() {
    if (!view) return;
    if (active && onScreen && !document.hidden) view.start(); else view.stop();
  }

  let wasActive = false;
  $effect(() => {
    const a = active;
    sync();
    // Coming back from the 2D G1000: pushIn moved the camera, so frame the cue again.
    if (a && !wasActive) untrack(() => view?.cue(cue));
    wasActive = a;
  });
  $effect(() => { const sc = scene; if (view && view.scene !== sc) { view.setScene(sc); view.cue(untrack(() => cue)); } });
  $effect(() => { const c = cue; view?.cue(c); });
  $effect(() => { const p = pickable; view?.setPickable(p); });

  /** Called by Stage before crossfading to the 2D G1000. */
  export function pushIn(screen = 'pfd') { return view ? view.pushIn(screen) : Promise.resolve(); }

  /** @param {PointerEvent} e */
  function tap(e) {
    if (!pickable || !view) return;
    const part = view.pick(e.clientX, e.clientY);
    if (part) onpick(part);
  }

  /** Hover highlight: mouse and pen only, a finger has no hover. @param {PointerEvent} e */
  function move(e) {
    if (e.pointerType === 'touch') view?.hover(null);
    else view?.hover(e.clientX, e.clientY);
  }

  onMount(() => {
    load();
    const ro = new ResizeObserver(([e]) => view?.resize(e.contentRect.width, e.contentRect.height));
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); });
    if (stage) { ro.observe(stage); io.observe(stage); }
    document.addEventListener('visibilitychange', sync);
    // A lost context (GPU reset, phone under memory pressure) would leave a frozen picture: show the SVG fallback.
    const onLost = () => { if (gone || !view) return; const v = view; view = null; v.dispose(); status = 'error'; };
    canvas?.addEventListener('webglcontextlost', onLost);
    if (debug !== null) /** @type {any} */ (window).__g1000_3d = () => ({ status, scene: view?.scene ?? null, frames: view?.frames ?? 0 });
    return () => {
      gone = true;
      canvas?.removeEventListener('webglcontextlost', onLost);
      ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      view?.dispose(); view = null;
    };
  });
</script>

<div class="scene3d" bind:this={stage} data-status={status}>
  <canvas bind:this={canvas} hidden={status === 'nowebgl' || status === 'error'} onpointerup={tap} onpointermove={move} onpointerleave={() => view?.hover(null)}></canvas>
  <div class="s3d-lrus" bind:this={labelsEl} aria-hidden="true"></div>
  {#if status === 'nowebgl' || status === 'error'}
    <Fallback3d {lang} {scene} {cue} {pickable} {onpick} />
    <p class="s3d-note">{status === 'nowebgl' ? t.nowebgl : t.error3d}
      {#if status === 'error'}<button type="button" class="linkbtn" onclick={() => location.reload()}>{t.reload}</button>{/if}</p>
  {:else if status === 'loading'}
    <p class="s3d-msg">{t.loading3d}</p>
  {/if}
  {#if label}<span class="s3d-label">{tr(label, lang)}</span>{/if}
  {#if pickable && status === 'ready'}
    <span class="s3d-hint">{t.pick3d}</span>
    <div class="s3d-picks" role="group" aria-label={t.pick3d}>
      {#each LRUS as l}<button type="button" class="sr-only" onclick={() => onpick(l.part)}>{l.model} — {tr(l.name, lang)}</button>{/each}
    </div>
  {/if}
</div>
