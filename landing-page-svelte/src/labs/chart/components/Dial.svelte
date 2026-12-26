<script>
  // The angle of the plotter: slider in degrees from true north, with one-degree buttons.
  import { deg3, norm } from '../lib/plotter.js';
  import { board } from '../lib/store.svelte.js';
  /** @type {{ t: any, label: string, range?: number[], locked?: boolean }} */
  let { t, label, locked = false, range = [0, 359] } = $props();
  const add = (/** @type {number} */ d) => { board.dial = range[1] - range[0] === 359 ? norm(board.dial + d) : Math.min(range[1], Math.max(range[0], board.dial + d)); };
</script>

<div class="dial">
  <label for="dial">{label} <output for="dial">{deg3(board.dial)}</output></label>
  <div><button type="button" disabled={locked} onclick={() => add(-1)} aria-label={t.dialLeft}>−</button><input id="dial" type="range" min={range[0]} max={range[1]} step="1" disabled={locked} value={Math.round(board.dial)} oninput={(e) => { board.dial = Number(e.currentTarget.value); }} aria-valuetext={deg3(board.dial)} /><button type="button" disabled={locked} onclick={() => add(1)} aria-label={t.dialRight}>+</button></div>
</div>

<style>
  .dial { margin: 0 0 10px; } label { display: flex; justify-content: space-between; align-items: baseline; color: var(--muted); font-size: 14px; } output { color: var(--fg); font: 700 20px/1.3 'B612 Mono', ui-monospace, monospace; }
  div div { display: flex; align-items: center; gap: 8px; } input { flex: 1; min-width: 0; height: 44px; accent-color: var(--cyan); touch-action: pan-y; } button { width: 44px; padding: 0 !important; }
</style>
