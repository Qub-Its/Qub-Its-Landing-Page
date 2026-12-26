<script>
  // The chart lying flat: the way to read it closely, and the only one without WebGL. Drawn in metres, north up.
  import { ZONES } from '../data/airspace.js';
  import { clip, legOf, withMast, zoneAt } from '../lib/airspace.js';
  import { metresPerPx } from '../lib/camera.js';
  import { EAST, FT, NORTH, SOUTH, TILE_H, TILE_W, WEST } from '../lib/geo.js';
  import { arrowsOf, FEW_PX, PLAIN, planeOf, ROSE, ROSE_PX } from '../lib/plotter.js';
  import { paintFigures, paintRose } from '../lib/rose.js';
  import { PIECES, WHOLE, WHOLE_M } from '../lib/pieces.js';
  import { board } from '../lib/store.svelte.js';
  /** @type {{ view: import('../lib/camera.js').View, w: number, h: number, terrain: { height: (e: number, n: number) => number }|null }} */
  let { view, w, h, terrain } = $props();
  const m = $derived(metresPerPx(view, h)), box = $derived([view.e - (w * m) / 2, -view.n - (h * m) / 2, w * m, h * m]);
  const near = $derived(m / Math.min(2, window.devicePixelRatio || 1) < WHOLE_M * 1.15);
  const pieces = $derived(near ? PIECES.filter((p) => p.west < box[0] + box[2] && p.west + TILE_W > box[0] && -p.north < box[1] + box[3] && -p.north + TILE_H > box[1]) : []);
  const { show, marks, alt, to } = $derived({ show: board.show, marks: board.marks, alt: board.alt, to: board.to });
  const path = (/** @type {number[]} */ line) => { const p = clip(line, [WEST, SOUTH, EAST, NORTH]); return p.length ? `M${p.map(([e, n]) => `${e} ${-n}`).join('L')}Z` : ''; };
  const zones = $derived(!show.zones ? [] : ZONES.filter((z) => show.zones === 'all' || show.zones === z.cls || (Array.isArray(show.zones) && show.zones.includes(z.id))));
  const leg = $derived(show.leg ? legOf(...show.leg, alt, show.mast ? withMast(terrain?.height ?? null, show.mast) : terrain?.height ?? null, 48).map((p, i, all) => { const [a, b] = /** @type {any} */ (show.leg), n = all.length, q = (/** @type {number} */ k) => [a[0] + ((b[0] - a[0]) * k) / n, -(a[1] + ((b[1] - a[1]) * k) / n)]; return { a: q(i + 0.1), b: q(i + 0.9), ok: p.meets === 'none' }; }) : []);
  /** The lower the floor of a class B, the deeper its blue: as in the relief model. */
  const tint = (/** @type {typeof ZONES[number]} */ z) => { const k = Math.max(0, 1 - z.floor / 6800); return z.cls === 'D' ? undefined : `fill-opacity:${(0.1 + 0.36 * k).toFixed(2)}`; };
  const me = $derived(board.me ?? planeOf(show, board.dial, board.clock)), plane = $derived(me?.at), holds = $derived(plane && show.holds ? zoneAt(plane, alt)?.id : ''), heading = $derived(me?.hdg ?? 0);
  /** Lines of the plotter: body, and the triangle of its tip. */
  const lines = $derived(arrowsOf(show, board.dial, board.clock).map(({ a, b, kind }) => { const x = b[0] - a[0], y = a[1] - b[1], d = Math.hypot(x, y) || 1, [u, v] = [x / d, y / d], k = PLAIN.includes(kind) ? 0 : Math.min(17 * m, d * 0.5), q = [b[0] - u * k, -b[1] - v * k], s = Math.min(8 * m, k * 0.5); return { kind, d: `M${a[0]} ${-a[1]}L${q[0]} ${q[1]}`, tip: k ? `M${b[0]} ${-b[1]}L${q[0] - v * s} ${q[1] + u * s}L${q[0] + v * s} ${q[1] - u * s}Z` : '' }; }));
  const size = $derived(Math.max(ROSE, ROSE_PX * m)), few = $derived(size / m < FEW_PX), rose = $derived(show.rose ? paintRose(!!show.mag, few).toDataURL() : '');

  /** Ground above the altitude, in red. */
  const N = 256;
  const heights = $derived.by(() => { if (!terrain || !show.slice) return null; const a = new Float32Array(N * N); for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++, i++) a[i] = terrain.height(WEST + ((k + 0.5) / N) * (EAST - WEST), NORTH - ((j + 0.5) / N) * (NORTH - SOUTH)) / FT; return a; });
  const red = $derived.by(() => {
    if (!heights) return ''; const c = document.createElement('canvas'); c.width = c.height = N; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), d = g.createImageData(N, N);
    for (let i = 0; i < heights.length; i++) if (heights[i] > alt) { d.data[i * 4] = 220; d.data[i * 4 + 1] = 16; d.data[i * 4 + 2] = 8; d.data[i * 4 + 3] = 185; }
    g.putImageData(d, 0, 0); return c.toDataURL();
  });
</script>

<svg class="flat" viewBox={box.join(' ')} width={w} height={h} aria-hidden="true">
  <image href={WHOLE} x={WEST} y={-NORTH} width={EAST - WEST} height={NORTH - SOUTH} preserveAspectRatio="none" />
  {#each pieces as p (p.id)}<image href={p.url} x={p.west} y={-p.north} width={TILE_W + 8} height={TILE_H + 8} preserveAspectRatio="none" />{/each}
  {#if red}<image href={red} x={WEST} y={-NORTH} width={EAST - WEST} height={NORTH - SOUTH} preserveAspectRatio="none" />{/if}
  {#each zones as z (z.id)}<path class={z.cls} style={tint(z)} d={path(z.line)} />{/each}
  {#if holds}{#each zones.filter((z) => z.id === holds) as z (z.id)}<path class="holds" d={path(z.line)} />{/each}{/if}
  <!-- under the lines: a ring must not hide the tip of an arrow -->
  {#each [...(show.rings ?? []), ...(show.from ? [show.from] : [])] as at (String(at))}<circle class="ring" cx={at[0]} cy={-at[1]} r={(w < 350 ? 9 : 13) * m} />{/each}
  {#if rose && show.rose}<image href={rose} x={show.rose[0] - size} y={-show.rose[1] - size} width={size * 2} height={size * 2} />{/if}
  {#each lines as l, i (i)}<path class="halo" d={l.d} />{#if l.tip}<path class="halo" d={l.tip} />{/if}<path class="line {l.kind}" class:under={l.kind === 'route' && show.wind} d={l.d} />{#if l.tip}<path class="tip {l.kind}" d={l.tip} />{/if}{/each}
  {#if board.track.length > 1}{@const d = `M${[...board.track, ...(board.me ? [board.me.at] : [])].map(([e, n]) => `${e} ${-n}`).join('L')}`}<path class="halo" {d} /><path class="line track" {d} />{/if}
  {#if rose && few && show.rose}<image href={paintFigures().toDataURL()} x={show.rose[0] - size} y={-show.rose[1] - size} width={size * 2} height={size * 2} />{/if}
  {#each leg as p, i (i)}<path class="leg" class:bad={!p.ok} d="M{p.a.join(' ')}L{p.b.join(' ')}" />{/each}
  {#if to && show.from}<path class="ruler" d="M{show.from[0]} {-show.from[1]}L{to[0]} {-to[1]}" />{/if}
  {#each marks as k (String(k.at))}<circle class="mark" class:good={k.good} class:bad={k.good === false} cx={k.at[0]} cy={-k.at[1]} r={12 * m} />{#if k.good === false}<path class="mark bad" d="M{k.at[0] - 8 * m} {-k.at[1] - 8 * m}l{16 * m} {16 * m}m0 {-16 * m}l{-16 * m} {16 * m}" />{/if}{/each}
  {#if show.mast}<circle class="mast" cx={show.mast.at[0]} cy={-show.mast.at[1]} r={926} />{/if}
  {#if plane && !(me?.low && w < 350)}<path class="plane" transform="translate({plane[0]} {-plane[1]}) rotate({heading}) scale({(w <= 620 ? 1.1 : 1.5) * (me?.low ? 0.75 : 1) * m})" d="M0-13C1.6-13 2-10 2-7L2-4L15-1.5L15 2L2 2L1.3 9L5.5 11L5.5 13L0 12.4L-5.5 13L-5.5 11L-1.3 9L-2 2L-15 2L-15-1.5L-2-4L-2-7C-2-10-1.6-13 0-13Z" />{/if}
</svg>

<style>
  .flat { position: absolute; inset: 0; display: block; }
  path, circle { vector-effect: non-scaling-stroke; }
  .holds { fill: none; stroke: #ff9d1c; stroke-width: 5; } .B { fill: #1057b5; stroke: #0c4f94; stroke-width: 2; } .D { fill: #12a5dc3d; stroke: #0b7fb0; stroke-width: 2; stroke-dasharray: 7 5; }
  .ring, .mark { fill: none; stroke: #e0218a; stroke-width: 4; } .mark { stroke: #fff; stroke-width: 5; } .mark.good { stroke: #14b866; } .mark.bad { stroke: #ff3d2e; }
  .halo { fill: none; stroke: #fff; stroke-width: 8; stroke-linejoin: round; } .line { fill: none; stroke: var(--ink); stroke-width: 4.5; } .tip { fill: var(--ink); } .route, .aim { --ink: #e0218a; } .heading { --ink: #1f6fff; } .wind { --ink: #f07800; } .track { --ink: #0f9d55; } .sight, .beam { --ink: #10202c; stroke-width: 2.5; } .under { stroke-width: 11; }
  .mast { fill: #ff3d2e22; stroke: #a3160c; stroke-width: 2; stroke-dasharray: 4 4; }
  .ruler { stroke: #e0218a; stroke-width: 4; stroke-dasharray: 9 5; } .leg { stroke: #14b866; stroke-width: 6; } .leg.bad { stroke: #ff3d2e; stroke-width: 11; }
  .plane { fill: #fff; stroke: #10202c; stroke-width: 1.5; }
</style>
