<script>
  // Keyboard and gamepad reference, shared by the start and pause screens.
  import { control } from '../lib/flight.svelte.js';
  let { t } = $props();
</script>

{#snippet rows(list)}<dl>{#each list as [k, what]}<div><dt>{k}</dt><dd>{what}</dd></div>{/each}</dl>{/snippet}
<div class="help">
  <section class="by-touch"><h2>{t.touch}</h2>{@render rows(t.touchRows)}</section>
  <section><h2>{t.keyboard}</h2>{@render rows(t.keys)}</section>
  <section><h2>{t.gamepad}</h2>{@render rows(t.pad)}</section>
</div>
<details>
  <summary>{t.more}</summary>
  <div class="help"><section>{@render rows(t.keysMore)}</section><section>{@render rows(t.padMore)}</section></div>
</details>
<p class="hint">{control.pad ? t.padFound : control.otherPad ? t.padOther : t.padHint}</p>
