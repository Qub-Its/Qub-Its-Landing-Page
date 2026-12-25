<script>
  // The sky seen from the side, for the flat chart: ground, airspace and altitude along the route, or 9 km to each side of the aeroplane.
  import { legOf, withMast, zonesOver } from '../lib/airspace.js';
  import { FT } from '../lib/geo.js';
  import { feet } from '../lib/rounds.js';
  import { board } from '../lib/store.svelte.js';
  /** @typedef {import('../lib/geo.js').Metres} Metres */
  /** @type {{ t: any, lang: 'es'|'en', terrain: { height: (e: number, n: number) => number }|null }} */
  let { t, lang, terrain } = $props();
  const N = 120, W = 300, H = 150, L = 34;
  const ends = $derived.by(() => { const { leg, plane } = board.show; if (leg) return leg; return plane ? /** @type {[Metres, Metres]} */ ([[plane[0] - 9000, plane[1]], [plane[0] + 9000, plane[1]]]) : null; });
  const ceiling = $derived(board.alt > 5800 ? 11000 : 6000), x = (/** @type {number} */ i) => L + (i / N) * (W - L), y = (/** @type {number} */ ft) => H - 4 - (Math.max(0, ft) / ceiling) * (H - 10);
  const points = $derived(ends ? Array.from({ length: N + 1 }, (_, i) => /** @type {Metres} */ ([ends[0][0] + ((ends[1][0] - ends[0][0]) * i) / N, ends[0][1] + ((ends[1][1] - ends[0][1]) * i) / N])) : []);
  const low = $derived(points.map((p) => (terrain ? terrain.height(...p) / FT : 0)));
  const blocks = $derived.by(() => {
    /** @type {Map<string, { id: string, cls: string, floor: number, top: number, a: number, b: number }>} */ const open = new Map(), all = /** @type {{ id: string, cls: string, floor: number, top: number, a: number, b: number }[]} */ ([]);
    points.forEach((p, i) => { for (const z of zonesOver(p)) { const o = open.get(z.id); if (o && o.b === i - 1) o.b = i; else { const n = { id: z.id, cls: z.cls, floor: z.floor, top: z.top, a: i, b: i }; open.set(z.id, n); all.push(n); } } });
    return all.sort((p, q) => q.cls.localeCompare(p.cls) || 0);
  });
  const leg = $derived(board.show.leg ? legOf(...board.show.leg, board.alt, board.show.mast ? withMast(terrain?.height ?? null, board.show.mast) : terrain?.height ?? null, 60) : []);
  const trouble = $derived.by(() => { const p = leg.find((q) => q.meets !== 'none'), m = board.show.mast; return !p ? '' : p.meets !== 'ground' ? `${t.enters} ${p.meets}` : m && Math.hypot(p.at[0] - m.at[0], p.at[1] - m.at[1]) < 926 ? t.close : t.hits; });
  const me = $derived(x(board.show.leg ? 3 : N / 2)), ticks = $derived(ceiling > 6000 ? [0, 5000, 10000] : [0, 2000, 4000, 6000]);
</script>

{#if ends}
  <figure><figcaption>{#if trouble}<b>{trouble}</b>{:else}{t.cut}{/if}</figcaption>
    <svg viewBox="0 0 {W} {H}" role="img" aria-label="{t.cut}: {feet(board.alt)[lang]}">
      <rect x={L} width={W - L} height={H} fill="#dcecf5" />
      {#each blocks as z (z.id + z.a)}<rect class={z.cls} x={x(z.a)} width={x(z.b) - x(z.a)} y={y(Math.min(z.top, ceiling + 400))} height={y(z.floor) - y(Math.min(z.top, ceiling + 400))} />{#if z.b - z.a > 14}<text class="cls" x={x((z.a + z.b) / 2)} y={Math.min(H - 8, y(z.cls === 'D' ? z.top : z.floor) + (z.cls === 'D' ? 14 : -5))}>{z.cls}</text>{/if}{/each}
      <path class="land" d="M{x(0)} {H}{low.map((f, i) => `L${x(i).toFixed(1)} ${y(f).toFixed(1)}`).join('')}L{x(N)} {H}Z" />
      {#if board.show.mast}<path class="mast" d="M{x(0) + 2} {y(low[0])}V{y(board.show.mast.ft ?? 0)}" />{/if}
      {#if leg.length}{#each leg as p, i (i)}<path class="leg" class:bad={p.meets !== 'none'} d="M{x((i * N) / 60)} {y(board.alt)}H{x(((i + 1) * N) / 60)}" />{/each}{:else}<path class="level" d="M{L} {y(board.alt)}H{W}" />{/if}
      <path class="me" transform="translate({me} {y(board.alt)})" d="M-11-1C-9-3 5-3 9-1.5C12-.5 12 1 9 1.6L-6 2.2L-11 0ZM-11-1L-13-7L-9-7L-6-2Z" />
      <rect width={L} height={H} fill="#0b0f12" />{#each ticks as f (f)}<text x={L - 4} y={Math.min(H - 3, Math.max(11, y(f) + 4))}>{f ? `${f / 1000}k` : 0}</text>{/each}
    </svg></figure>
{/if}

<style>
  figure { position: absolute; left: 10px; bottom: max(10px, env(safe-area-inset-bottom)); width: min(340px, calc(100% - 176px)); margin: 0; border: 1px solid #ffffff40; border-radius: 8px; overflow: hidden; background: #0b0f12; pointer-events: none; }
  figcaption { padding: 3px 8px; font-size: 12px; color: var(--muted); } b { color: var(--red); } svg { display: block; width: 100%; } text { fill: #cfd9df; font-size: 13px; text-anchor: end; } .cls { fill: #0a3f80; font-weight: 700; text-anchor: middle; }
  .B { fill: #1f7fd6; fill-opacity: .42; stroke: #0a3f80; } .D { fill: #12a5dc; fill-opacity: .45; stroke: #086a96; stroke-dasharray: 5 3; } .land { fill: #8b7a58; } .mast { stroke: #0b0f12; stroke-width: 3; }
  .level { stroke: #10202c; stroke-width: 1.5; stroke-dasharray: 4 3; } .leg { stroke: #0e9a52; stroke-width: 4; } .leg.bad { stroke: #e3261a; stroke-width: 7; stroke-dasharray: 3 1.5; } .me { fill: #fff; stroke: #10202c; stroke-width: 1.2; }
</style>
