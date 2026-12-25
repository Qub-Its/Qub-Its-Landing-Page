<script>
  // The whole panel, flat: moved and brought closer with fingers, mouse or keyboard. Everything is drawn from panel.js.
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import { engraving, frameBox, guardBox, guardParts, isRound, lampShapes, movingParts, svg, titles } from '../../shared/overhead/engraving.js';
  import { createGestures } from '../../shared/overhead/gestures.js';
  import { damp } from '../../shared/three/motion.js';
  /** @type {{ store: import('../lib/store.svelte.js').Store, t: any, names: boolean, parts: Record<string, [string, string]>, marks?: { id: string, good: boolean }[], pick?: ((id: string) => void)|null, frame?: boolean }} names: labels in sight; marks: things pointed at; pick: takes the taps, and nothing moves */
  let { store, t, names, parts, marks = [], pick = null, frame = true } = $props();
  // svelte-ignore state_referenced_locally
  const { desk, isControl, publish, select, shown, ui, kit } = store, { BY_ID, CONTROLS, SCREENS, itemAt, LAMPS, MODULES, moduleAt, PLATES } = kit.P, { STRIP, stripOf } = kit.V;

  let box = $state(/** @type {HTMLElement|undefined} */ (undefined)), width = $state(1), height = $state(1);
  /** Left, top and width of the picture, mm: where it is, where it goes, and what the browser has drawn. */
  let view = $state({ x: 0, y: 0, w: 640 }), drawn = $state({ x: 0, y: 0, w: 640 }); const goal = { x: 0, y: 0, w: 640 };
  let fitted = /** @type {'fwd'|'aft'|'all'|null} */ ('fwd'), still = 0, before = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), coarse = matchMedia('(pointer: coarse)').matches;
  const glow = calm.matches ? { duration: 0 } : { duration: 130 };
  const px = $derived(width / view.w), seen = (w = view.w) => (w * height) / width;
  const plain = $derived({ fwd: svg(engraving(kit.P, 'fwd', { names, titles: false })), aft: svg(engraving(kit.P, 'aft', { names, titles: false })) }), heads = $derived({ fwd: svg(titles(kit.P, 'fwd', width / drawn.w)), aft: svg(titles(kit.P, 'aft', width / drawn.w)) });
  const matrix = $derived(`translate(${(drawn.x - view.x) * px}px, ${(drawn.y - view.y) * px}px) scale(${drawn.w / view.w})`);
  const wrap = (/** @type {{ plate: 'fwd'|'aft' }} */ i) => (i.plate === 'fwd' ? STRIP.fwd : 0);

  const most = () => Math.max(STRIP.w + 12, ((STRIP.h + 12) * width) / height), least = () => Math.min(most(), Math.max(70, width / 12));
  function keep(/** @type {typeof goal} */ v) {
    v.w = Math.min(most(), Math.max(least(), v.w)); const h = seen(v.w), edge = 12;
    const inside = (/** @type {number} */ a, /** @type {number} */ size, /** @type {number} */ see) => (see >= size + 2 * edge ? (size - see) / 2 : Math.min(size + edge - see, Math.max(-edge, a)));
    v.x = inside(v.x, STRIP.w, v.w); v.y = inside(v.y, STRIP.h, h);
  }
  function centre(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w) { goal.w = w; keep(goal); goal.x = x - goal.w / 2; goal.y = y - seen(goal.w) / 2; keep(goal); }
  const around = (/** @type {number} */ w, /** @type {number} */ h) => Math.max(w, (h * width) / height);
  /** Shows one plate, or both. @param {'fwd'|'aft'|'all'} [part] */
  export function whole(part = 'fwd') { fitted = part; const h = part === 'all' ? STRIP.h : PLATES[part].h; centre(STRIP.w / 2, (part === 'fwd' ? STRIP.fwd : 0) + h / 2, around(STRIP.w + 12, h + 12)); }
  export function zoom(/** @type {number} */ k, x = width / 2, y = height / 2) { fitted = null; const at = [goal.x + (x / width) * goal.w, goal.y + (y / height) * seen(goal.w)]; goal.w /= k; keep(goal); goal.x = at[0] - (x / width) * goal.w; goal.y = at[1] - (y / height) * seen(goal.w); keep(goal); }
  /** Brings a module to the middle, but always close enough to read its names (12 px): then around the point given, without leaving the module. */
  function near(/** @type {any} */ m, /** @type {number} */ x, /** @type {number} */ y, edge = 16) {
    const w = Math.min(around(m.w + edge, m.h + edge), Math.max(least(), width / 3.9)), h = seen(w), top = stripOf(m.plate, m.y), mid = (/** @type {number} */ at, /** @type {number} */ from, /** @type {number} */ size, /** @type {number} */ see) => (see >= size + edge ? from + size / 2 : Math.min(from + size + edge / 2 - see / 2, Math.max(from - edge / 2 + see / 2, at)));
    centre(mid(x, m.x, m.w, w), mid(y, top, m.h, h), w);
  }
  /** Brings the module of an item to the middle. @param {string} id @param {boolean} [always] also when it is already in sight */
  export function find(id, always = false) {
    const i = BY_ID[id], m = MODULES.find((q) => q.id === i.module); if (!m) return; fitted = null;
    const x = i.x, y = stripOf(i.plate, i.y), inside = x > goal.x + 12 && x < goal.x + goal.w - 12 && y > goal.y + 12 && y < goal.y + seen(goal.w) - 12;
    if (always || !inside || (coarse && (20 * width) / goal.w < 34)) near(m, x, y); else return;
    if (x < goal.x + 12 || x > goal.x + goal.w - 12 || y < goal.y + 12 || y > goal.y + seen(goal.w) - 12) centre(x, y, goal.w);
  }

  function under(/** @type {number} */ x, /** @type {number} */ y) {
    const mx = view.x + x / px, my = view.y + y / px, plate = /** @type {'fwd'|'aft'} */ (my < STRIP.fold ? 'aft' : 'fwd'), py = plate === 'aft' ? my : my - STRIP.fwd, i = itemAt(plate, mx, py, coarse ? 5 : 3);
    return { i, m: moduleAt(plate, mx, py), dir: !i ? 0 : i.kind === 'toggle' && !i.across ? (py < i.y ? -1 : 1) : mx < i.x ? -1 : 1 };
  }
  const tiny = () => coarse && 20 * px < 34;
  const fingers = createGestures({
    tap(x, y) {
      const { i, m, dir } = under(x, y);
      if (tiny() && m) { fitted = null; near(m, view.x + x / px, view.y + y / px, 12); if (!pick) select(i?.id ?? null); return; }
      if (pick) { if (i) pick(i.id); return; }
      select(i?.id ?? null); if (i && isControl(i.id)) { desk.tap(i.id, dir); publish(); }
    },
    hold(x, y) { const { i, dir } = under(x, y); if (!i || pick || tiny() || !desk.hold(i.id, dir)) return false; select(i.id); publish(); return true; },
    repeat: () => desk.repeat(), release: () => desk.settle(),
    pan(dx, dy) { fitted = null; goal.x = view.x - dx / px; goal.y = view.y - dy / px; goal.w = view.w; keep(goal); Object.assign(view, goal); }, zoom,
  });
  const local = (/** @type {any} */ e) => { const r = /** @type {HTMLElement} */ (box).getBoundingClientRect(); return /** @type {[number, number]} */ ([e.clientX - r.left, e.clientY - r.top]); };
  function up(/** @type {PointerEvent} */ e) { if (e.type === 'pointercancel') fingers.cancel(); else fingers.up(e.pointerId); }

  /** Once per frame. */
  export function tick(/** @type {number} */ now) {
    fingers.tick(now); const dt = Math.min(0.1, (now - before) / 1000); before = now;
    const far = Math.abs(goal.x - view.x) + Math.abs(goal.y - view.y) + Math.abs(goal.w - view.w);
    if (far > 0.05) { const k = calm.matches || far < 0.4 ? 1 : damp(dt, 0.09); for (const q of /** @type {const} */ (['x', 'y', 'w'])) view[q] += (goal[q] - view[q]) * k; still = now; }
    // While it moves, the browser only shifts the picture; once still, it is drawn again, sharp.
    else if (now - still > 120 && (drawn.x !== view.x || drawn.y !== view.y || drawn.w !== view.w)) drawn = { ...view };
  }
  export const where = (/** @type {string} */ id, dy = 0) => { const i = BY_ID[id]; return { x: (i.x - view.x) * px, y: (stripOf(i.plate, i.y + dy) - view.y) * px, mm: px }; };
  onMount(() => {
    const ro = new ResizeObserver(() => { if (!box) return; width = Math.max(1, box.clientWidth); height = Math.max(1, box.clientHeight); if (fitted) whole(fitted); else keep(goal); Object.assign(view, goal); drawn = { ...view }; });
    if (box) ro.observe(box); const off = () => fingers.cancel(); addEventListener('blur', off);
    return () => { ro.disconnect(); removeEventListener('blur', off); };
  });

  function onkey(/** @type {KeyboardEvent} */ e, /** @type {string} */ id) {
    const dir = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1, Enter: 1, ' ': 1 }[e.key]; if (!dir || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); if (pick) { if (!e.key.startsWith('Arrow')) pick(id); return; } desk.tap(id, dir); publish();
  }
  const say = (/** @type {import('../../shared/overhead/panel.js').Item} */ c) => (names ? `${parts[c.text][0]}, ${c.label.replace(/\n/g, ' ')}: ${shown.now.sw[c.id]}` : t.what);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="panel" bind:this={box} role="group" aria-label={t.panel} onpointerdown={(e) => { if (e.button === 0) { box?.setPointerCapture(e.pointerId); fingers.down(e.pointerId, ...local(e), performance.now()); } }} onpointermove={(e) => fingers.move(e.pointerId, ...local(e))} onpointerup={up} onpointercancel={up} onwheel={(e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)), ...local(e)); }}>
  <svg viewBox="{drawn.x} {drawn.y} {drawn.w} {seen(drawn.w)}" preserveAspectRatio="none" style:transform={matrix}>
    {#each /** @type {const} */ (['aft', 'fwd']) as plate (plate)}
      <g transform="translate(0 {plate === 'fwd' ? STRIP.fwd : 0})">
        <g aria-hidden="true">{@html plain[plate]}{@html heads[plate]}</g>
        {#each SCREENS as g (g.id)}{#if g.plate === plate}<g transform="translate({g.x} {g.y})" aria-hidden="true">{@html svg(kit.face(g, shown.now.gauges))}</g>{/if}{/each}
        {#each LAMPS as l (l.id)}{#if l.plate === plate && shown.now.lights[l.id] !== 'off'}<g transition:fade={glow} aria-hidden="true"><rect class="glow {l.color}" class:dim={shown.now.lights[l.id] === 'dim'} x={l.x - l.w / 2 - 1.6} y={l.y - l.h / 2 - 1.6} width={l.w + 3.2} height={l.h + 3.2} rx="2" /><g opacity={shown.now.lights[l.id] === 'dim' ? 0.55 : 1}>{@html svg(lampShapes(l, true, l.x, l.y, { names }))}</g></g>{/if}{/each}
        {#each CONTROLS as c (c.id)}{#if c.plate === plate}
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <g class="control" role="button" tabindex="0" aria-label={say(c)} onfocus={(e) => { if (e.currentTarget.matches(':focus-visible')) { if (!pick) select(c.id); find(c.id); } }} onkeydown={(e) => onkey(e, c.id)}>
            {#each movingParts(c, shown.now.sw[c.id]) as p, k (k)}<g class="part" style:transform={p.move} style:transform-origin="{c.x}px {c.y}px">{@html svg(p.shapes)}</g>{/each}
            {#if c.guard}{@const [edge, lid] = guardParts(c)}{@html svg(edge)}<g class="lid" class:open={shown.now.guards[c.id]} style:transform-origin="{c.x}px {c.y - guardBox(c)[1] / 2}px">{@html svg(lid)}</g>{/if}<rect class="focus" x={c.x - c.w / 2 - 1} y={c.y - c.h / 2 - 1} width={c.w + 2} height={c.h + 2} rx="1.5" />
          </g>
        {/if}{/each}
      </g>
    {/each}
    {#each [...(frame && ui.item && !pick ? [{ id: ui.item, good: true }] : []), ...marks] as m, n (n)}{@const i = BY_ID[m.id]}{@const [w, h] = frameBox(i)}<rect class="mark" class:bad={!m.good} x={i.x - w / 2} y={i.y - h / 2 + wrap(i)} width={w} height={h} rx={isRound(i) ? w / 2 : 1.5} />{/each}
  </svg>
</div>

<style>
  :where(.panel) { position: absolute; inset: 0; }
  .panel { overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; cursor: grab; background: #1b2227; }
  .panel:active { cursor: grabbing; }
  svg { display: block; width: 100%; height: 100%; overflow: visible; transform-origin: 0 0; will-change: transform; font-family: 'IBM Plex Sans', 'Arial Narrow', Arial, sans-serif; font-weight: 600; }
  .control { outline: none; }
  .focus { fill: transparent; stroke: none; }
  .control:focus-visible .focus { stroke: #fff; stroke-width: 1.2; }
  .part { transition: transform .11s cubic-bezier(.3, 1.3, .6, 1); } .lid { transition: transform .2s ease-in, opacity .12s .1s; } .lid.open { transform: scaleY(.08); opacity: 0; }
  .glow { opacity: .3; } .glow.dim { opacity: .1; } .glow.amber { fill: #ffa531; } .glow.blue { fill: #55aaff; } .glow.green { fill: #37e07e; } .glow.white { fill: #fff; } .glow.red { fill: #ff4436; }
  @media (prefers-reduced-motion: reduce) { .part, .lid { transition: none; } }
  .mark { fill: none; stroke: #4fd8ff; stroke-width: 1.3; pointer-events: none; }
  .mark.bad { stroke: #ff7d6e; }
</style>
