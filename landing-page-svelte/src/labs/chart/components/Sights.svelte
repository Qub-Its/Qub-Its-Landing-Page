<script>
  // What is seen from the aeroplane, from above and with the nose up: things by their kind, not by their name.
  /** @type {{ t: any, list: { id: string, kind: 'airport'|'peak'|'lake', nm: number, side: number }[], far: number }} */
  let { t, list, far } = $props();
  const R = 84, HALF = far / 2, spots = $derived(list.map((p) => { const a = (p.side * Math.PI) / 180, r = (p.nm / far) * R; return { ...p, x: Math.sin(a) * r, y: -Math.cos(a) * r }; }));
  /** The figure of the inner circle goes on the first diagonal without a sign beside it. */
  const half = $derived.by(() => { const all = [135, 225, 45, 315].map((a) => ({ x: Math.sin((a * Math.PI) / 180) * R * 0.5, y: -Math.cos((a * Math.PI) / 180) * R * 0.5 })); return all.find((q) => spots.every((p) => Math.hypot(p.x - q.x, p.y - q.y) > 17)) ?? all[0]; });
  const kinds = /** @type {const} */ (['airport', 'peak', 'lake']);
</script>

{#snippet sign(/** @type {string} */ kind)}{#if kind === 'peak'}<path d="M0-6.5L7 5.5H-7Z" fill="#f0a45c" stroke="#10202c" />{:else if kind === 'lake'}<path d="M-7 1C-7-4-2-3 0-5C3-7 7-3 7 0C7 4 3 3 1 5C-2 7-7 5-7 1Z" fill="#62b8ff" stroke="#10202c" />{:else}<circle r="6.5" fill="#fff" stroke="#10202c" /><path d="M0-5V5" stroke="#10202c" stroke-width="2.6" />{/if}{/snippet}
<figure>
  <svg viewBox="-100 -100 200 200" role="img" aria-label={`${t.sights}: ${list.map((p) => t.sight(t.kinds[p.kind], Math.round(p.nm), Math.round(p.side / 5) * 5)).join('; ')}`}>
    <circle r={R} fill="#1a2a34" stroke="#ffffff66" /><circle r={R / 2} fill="none" stroke="#ffffff45" stroke-dasharray="3 4" />
    {#each [90, 180, 270] as a (a)}<path d="M0-84V-77" stroke="#ffffff88" stroke-width="2" transform="rotate({a})" />{/each}<path d="M0-97L6-86H-6Z" fill="#fff" />
    <path d="M0-20V-78" stroke="#ffffff50" stroke-dasharray="2 5" />
    <path d="M0-13C1.6-13 2-10 2-7L2-4L15-1.5L15 2L2 2L1.3 9L5.5 11L5.5 13L0 12.4L-5.5 13L-5.5 11L-1.3 9L-2 2L-15 2L-15-1.5L-2-4L-2-7C-2-10-1.6-13 0-13Z" fill="#fff" stroke="#10202c" />
    {#each spots as p (p.id)}<g transform="translate({p.x} {p.y})">{@render sign(p.kind)}</g>{/each}
    <text x={half.x} y={half.y + 5} text-anchor="middle">{HALF}</text><text x={R * 0.71 + 3} y={R * 0.71 + 13}>{far} NM</text>
  </svg>
  <figcaption><b>{t.sights}</b>{#each kinds as k (k)}<span><svg viewBox="-9 -9 18 18" width="18" height="18" aria-hidden="true">{@render sign(k)}</svg>{t.kinds[k]}</span>{/each}<small>{t.named}</small></figcaption>
</figure>

<style>
  figure { display: flex; align-items: center; gap: 12px; margin: 0 0 10px; } figure > svg { flex: none; width: 184px; height: 184px; } text { fill: #dfe8ee; stroke: #0b0f12; stroke-width: 3; paint-order: stroke; font: 600 14px 'IBM Plex Sans', sans-serif; }
  small { font-size: 12px; line-height: 1.3; } figcaption { display: grid; gap: 5px; font-size: 13px; color: var(--muted); } figcaption b { color: var(--fg); font-size: 14px; line-height: 1.25; } span { display: flex; align-items: center; gap: 6px; }
</style>
