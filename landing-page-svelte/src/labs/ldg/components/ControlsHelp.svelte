<script>
  // The essential controls, shared by the start and pause screens, and the way to all of them.
  import { control } from '../lib/flight.svelte.js';
  let { t, onhelp, onguide } = $props();
</script>

{#snippet rows(list)}<dl>{#each list as [k, what]}<div><dt>{k}</dt><dd>{what}</dd></div>{/each}</dl>{/snippet}
<div class="help">
  <section class="by-touch"><h2>{t.touch}</h2>{@render rows(t.touchRows)}</section>
  <section><h2>{t.keyboard}</h2>{@render rows(t.keys)}</section>
  <section><h2>{t.gamepad}</h2>{@render rows(t.pad)}</section>
</div>
<div class="actions"><button type="button" onclick={onhelp}>{t.more}</button><button type="button" onclick={onguide}>{t.guide}</button></div>
<p class="hint">{control.custom ? t.padCustom : control.pad ? t.padFound : control.otherPad ? t.padOther : t.padHint}</p>
