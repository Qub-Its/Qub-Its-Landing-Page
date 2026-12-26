<script>
  // The picture of a step: canvas, labels as text, its report and its controls. It draws only while it can be seen.
  import { onMount, tick, untrack } from 'svelte';
  import { explain } from '../lib/metar.js';
  import { loadScene, NOTES } from '../art/scenes.js';
  /** `state`: what the scene shows; `show`: the controls on offer; `change`: a control or a label was touched. @type {{ state: any, show?: string[], lang: 'es'|'en', t: any, change?: (patch: any) => void }} */
  let { state: want, show = [], lang, t, change = () => {} } = $props();
  let box = $state(/** @type {HTMLDivElement|undefined} */ (undefined)), canvas = $state(/** @type {HTMLCanvasElement|undefined} */ (undefined)), scene = $state.raw(/** @type {import('../art/scenes.js').Scene|null} */ (null)), labels = $state.raw(/** @type {any[]} */ ([])), failed = $state(false);
  let W = 0, H = 0, dpr = 1, seen = true, raf = 0, last = 0, clock = 0, slow = 0, shown = '', dirty = true; /** @type {any} */ let now = null;
  const controls = $derived.by(() => { if (!scene) return []; const all = typeof scene.controls === 'function' ? scene.controls(want) : scene.controls; return all.filter((/** @type {any} */ c) => show.includes(c.key)); });
  const report = $derived(scene?.report?.(want) ?? null), open = $derived(report?.find((/** @type {any} */ g) => g.kind === want.focus && (!picked || g.text === picked)) ?? report?.find((/** @type {any} */ g) => g.kind === want.focus));
  let picked = $state('');
  $effect(() => { const id = want.id; if (untrack(() => scene?.id) === id) return; let live = true; loadScene(id).then((s) => { if (live) { now = null; labels = []; shown = ''; scene = s; failed = false; wake(); } }).catch(() => { if (live) failed = true; }); return () => { live = false; }; });
  $effect(() => { JSON.stringify(want); if (scene) wake(); });
  $effect(() => { void show; void labels; tick().then(place); });
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function wake() { dirty = true; if (!raf && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
  /** Numbers glide to where they should be. */
  function glide(/** @type {number} */ dt) {
    if (!now || now.id !== want.id || still.matches) { now = { ...want }; return false; }
    let moving = false; const next = { ...want }, defs = typeof scene?.controls === 'function' ? scene.controls(want) : scene?.controls ?? []; for (const k of Object.keys(want)) { if (typeof want[k] !== 'number' || typeof now[k] !== 'number' || k === 'at') continue; const gap = want[k] - now[k], c = defs.find((/** @type {any} */ x) => x.key === k), eps = c ? (c.max - c.min) / 900 : 0.001; if (Math.abs(gap) > eps) { next[k] = now[k] + gap * (1 - Math.exp(-dt * 11)); moving = true; } }
    now = next; return moving;
  }
  function frame(/** @type {number} */ ms) {
    raf = 0; if (!scene || !canvas || !W || scene.id !== want.id) return; const g = canvas.getContext('2d'); if (!g) return; const dt = last ? Math.min(0.1, (ms - last) / 1000) : 0; last = ms; clock += dt; const moving = glide(dt), t0 = performance.now();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.save(); scene.draw(g, W, H, now, clock, { still: still.matches, lang }); g.restore(); dirty = false;
    // A slow phone gets fewer pixels before it gets fewer frames.
    if (!still.matches) { slow = slow * 0.92 + (performance.now() - t0) * 0.08; if (slow > 17 && dpr > 1) { dpr = Math.max(1, dpr - 0.5); slow = 0; size(); } }
    const list = scene.labels(now, lang, W, H), key = JSON.stringify(list); if (key !== shown) { shown = key; labels = list; }
    if (seen && !document.hidden && (!still.matches || moving || dirty)) raf = slow > 24 ? /** @type {any} */ (setTimeout(() => { raf = requestAnimationFrame(frame); }, slow * 0.6)) : requestAnimationFrame(frame);
  }
  function size() { if (!canvas || !box) return; W = box.clientWidth; H = box.clientHeight; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); shown = ''; wake(); }
  onMount(() => {
    dpr = Math.min(2, devicePixelRatio || 1); const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }), vis = () => { if (!document.hidden) wake(); }; if (box) { ro.observe(box); io.observe(box); } document.addEventListener('visibilitychange', vis); still.addEventListener('change', wake);
    return () => { cancelAnimationFrame(raf); clearTimeout(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); still.removeEventListener('change', wake); };
  });
  /** Puts the labels inside the picture and off each other. */
  function place() {
    if (!box) return; const tags = /** @type {HTMLElement[]} */ ([...box.querySelectorAll('.tag')]), size = tags.map((el) => [el.offsetWidth, el.offsetHeight]); /** @type {number[][]} */ const used = [];
    labels.forEach((l, i) => {
      if (!tags[i]) return; const [w, h] = size[i], x = Math.max(6, Math.min(W - w - 6, l.x * W - (l.side === 'left' ? 0 : l.side === 'right' ? w : w / 2))), fit = (/** @type {number} */ v) => Math.max(4, Math.min(H - h - 4, v)), y0 = fit(l.y * H - h / 2);
      const hits = (/** @type {number} */ y) => used.find(([a, b, c, d]) => x < a + c + 3 && a < x + w + 3 && y < b + d + 2 && b < y + h + 2); let y = y0;
      for (const way of [-1, 1]) { let at = y0; for (let k = 0; k < 6; k++) { const o = hits(at); if (!o) break; at = way < 0 ? o[1] - h - 3 : o[1] + o[3] + 3; } if (at === fit(at) && !hits(at) && (y === y0 ? hits(y0) || at === y0 : Math.abs(at - y0) < Math.abs(y - y0))) y = at; }
      used.push([x, y, w, h]); tags[i].style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    });
  }
  const name = $derived(labels.filter((l) => l.tone !== 'dim').map((l) => l.text).join('. '));
</script>

<div class="stage">
  <div class="picture" bind:this={box}>
    <canvas bind:this={canvas} role="img" aria-label={name || t.picture}></canvas>
    {#each labels as l, i (i)}{#if l.pick && show.includes(Object.keys(l.pick)[0])}<button type="button" class="tag dim" onclick={() => change(l.pick)}>{l.text}</button>{:else}<span class="tag {l.tone}" aria-hidden="true">{l.text}</span>{/if}{/each}
    {#if failed}<p class="lost" role="status">{t.failed}<button type="button" onclick={() => location.reload()}>{t.retry}</button></p>{:else if !scene}<p class="lost" role="status">{t.loading}</p>{/if}
  </div>
  {#if report}
    <div class="report"><span class="kind">{t.exercise}</span>{#each report as g, i (i)}{#if g.start}<i class="cut"></i>{/if}<button type="button" class:off={!g.on} disabled={want.mute} aria-pressed={open === g} onclick={() => { picked = g.text; change({ focus: open === g ? '' : g.kind }); }}>{g.text}</button>{/each}</div>
    <p class="means" aria-live="polite">{open ? `${open.text}: ${explain(open, lang)}` : want.mute ? '' : t.tap}</p>
  {/if}
  {#if controls.length}
    <div class="controls">
      {#each controls as c (c.key)}
        {#if c.type === 'seg'}<fieldset><legend>{c.label[lang]}</legend>{#each c.options as o (String(o.value))}<button type="button" aria-pressed={want[c.key] === o.value} title={o.title?.[lang]} onclick={() => change({ [c.key]: o.value })}>{o.label[lang]}</button>{/each}</fieldset>
        {:else}<label><span>{c.label[lang]}<b>{c.format(want[c.key], lang)}</b></span><input type="range" min={c.min} max={c.max} step={c.step} value={want[c.key]} aria-valuetext={c.format(want[c.key], lang)} oninput={(e) => change({ [c.key]: +e.currentTarget.value })}></label>{/if}
      {/each}
    </div>
  {/if}
  {#if scene}<p class="scale">{NOTES[scene.id][lang]}</p>{/if}
</div>
