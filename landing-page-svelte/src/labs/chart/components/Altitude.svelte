<script>
  // The altitude slider, in hundreds of feet.
  import { feet } from '../lib/rounds.js';
  import { board } from '../lib/store.svelte.js';
  /** @type {{ t: any, lang: 'es'|'en', max?: number }} */
  let { t, lang, max = 10500 } = $props();
  const set = (/** @type {number} */ v) => { board.alt = Math.min(max, Math.max(0, v)); };
</script>

<div class="alt">
  <label for="alt">{t.altitude} <output for="alt">{feet(board.alt)[lang]}</output></label>
  <div><button type="button" onclick={() => set(board.alt - 100)} aria-label={t.lower}>−</button><input id="alt" type="range" min="0" {max} step="100" value={board.alt} oninput={(e) => set(Number(e.currentTarget.value))} aria-valuetext={feet(board.alt)[lang]} /><button type="button" onclick={() => set(board.alt + 100)} aria-label={t.higher}>+</button></div>
</div>

<style>
  .alt { margin: 0 0 10px; } label { display: flex; justify-content: space-between; align-items: baseline; color: var(--muted); font-size: 14px; } output { color: var(--fg); font: 700 21px/1.25 'IBM Plex Sans', sans-serif; font-variant-numeric: tabular-nums; }
  div div { display: flex; align-items: center; gap: 8px; } input { flex: 1; min-width: 0; height: 44px; accent-color: var(--cyan); touch-action: pan-y; } button { width: 44px; padding: 0 !important; }
</style>
