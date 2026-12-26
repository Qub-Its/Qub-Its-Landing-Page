<script>
  // The clock of a flight along a route: played at a minute per second, or moved by hand.
  import { onDestroy } from 'svelte';
  import { hhmm } from '../lib/rounds.js';
  import { board } from '../lib/store.svelte.js';
  /** @type {{ t: any, max: number, locked?: boolean }} */
  let { t, max, locked = false } = $props();
  let raf = 0, playing = $state(false);
  const stop = () => { cancelAnimationFrame(raf); playing = false; };
  function play() {
    if (playing) { stop(); return; } if (board.clock >= max) board.clock = 0; playing = true; let last = performance.now();
    const step = (/** @type {number} */ now) => { board.clock = Math.min(max, board.clock + Math.min(0.1, (now - last) / 1000)); last = now; if (board.clock < max && playing && !locked) raf = requestAnimationFrame(step); else stop(); };
    raf = requestAnimationFrame(step);
  }
  const set = (/** @type {number} */ v) => { stop(); board.clock = Math.min(max, Math.max(0, v)); };
  $effect(() => { if (locked) stop(); });
  onDestroy(stop);
</script>

<div class="clock">
  <label for="clock">{t.clock} <output for="clock">{hhmm(board.clock)}</output></label>
  <div><button type="button" class="play" disabled={locked} onclick={play} aria-label={playing ? t.pause : t.fly} title={playing ? t.pause : t.fly}>{playing ? '❚❚' : '▶'}</button><input id="clock" type="range" min="0" {max} step="0.25" disabled={locked} value={board.clock} oninput={(e) => set(Number(e.currentTarget.value))} aria-valuetext={hhmm(board.clock)} /></div>
</div>

<style>
  .clock { margin: 0 0 10px; } label { display: flex; justify-content: space-between; align-items: baseline; color: var(--muted); font-size: 14px; } output { color: var(--fg); font: 700 21px/1.25 'IBM Plex Sans', sans-serif; font-variant-numeric: tabular-nums; }
  div div { display: flex; align-items: center; gap: 8px; } input { flex: 1; min-width: 0; height: 44px; accent-color: var(--cyan); touch-action: pan-y; } .play { width: 56px; padding: 0 !important; font-size: 15px !important; }
</style>
