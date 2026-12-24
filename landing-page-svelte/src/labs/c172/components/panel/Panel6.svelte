<script>
  // The instrument panel: windshield, six basic instruments, tachometer, flaps and trim in one SVG. A pure view of the state.
  import Windshield from './Windshield.svelte';
  import Asi from './Asi.svelte';
  import Attitude from './Attitude.svelte';
  import Altimeter from './Altimeter.svelte';
  import TurnCoordinator from './TurnCoordinator.svelte';
  import HeadingIndicator from './HeadingIndicator.svelte';
  import Vsi from './Vsi.svelte';
  import Tachometer from './Tachometer.svelte';
  import FlapTrim from './FlapTrim.svelte';
  import Annunciator from './Annunciator.svelte';
  import Bands from './Bands.svelte';
  import { C, outlineOf, VIEW, WINDSHIELD } from '../../lib/layout.js';
  import { PARTS } from '../../content/parts.js';

  /** @type {{ s: any, t: any, lang: 'es'|'en', explain: boolean, highlight: string|null, onpart: (id: string) => void, label: string, bands: any, baroUnit: 'inHg'|'hPa', takeoffTrim: number, children?: import('svelte').Snippet }} */
  let { s, t, lang, explain, highlight, onpart, label, bands, baroUnit, takeoffTrim, children } = $props();
  const STOPS = ['windshield', 'stallWarning', 'asi', 'attitude', 'altimeter', 'tachometer', 'turnCoordinator', 'headingIndicator', 'vsi', 'throttle', 'flapIndicator', 'trimIndicator'];
  const mark = $derived(outlineOf(highlight));
  function click(/** @type {MouseEvent} */ e) {
    if (!explain) return;
    const el = /** @type {Element} */ (e.target).closest('[data-part]');
    if (el) onpart(/** @type {HTMLElement} */ (el).dataset.part ?? '');
  }
</script>

{#snippet outline(o, color, width)}
  {#if 'c' in o}<circle cx={o.c[0]} cy={o.c[1]} r={o.r} fill="none" stroke={color} stroke-width={width} />{:else}<rect x={o.x} y={o.y} width={o.w} height={o.h} rx="6" fill="none" stroke={color} stroke-width={width} />{/if}
{/snippet}

<div class="dash" class:explain>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
  <svg viewBox="0 0 {VIEW.w} {VIEW.h}" role={explain ? 'group' : 'img'} aria-label={label} onclick={click}>
    <rect y={WINDSHIELD.h - 2} width={VIEW.w} height={VIEW.h - WINDSHIELD.h + 2} fill={C.panel} /><rect y={WINDSHIELD.h - 2} width={VIEW.w} height="16" fill="#000" opacity="0.28" />
    <Windshield {s} />
    <Annunciator {s} {t} />
    <Asi {s} /><Attitude {s} /><Altimeter {s} {baroUnit} /><TurnCoordinator {s} /><HeadingIndicator {s} /><Vsi {s} /><Tachometer {s} />
    <FlapTrim {s} {t} {takeoffTrim} />
    {#if bands}<Bands {s} {bands} />{/if}
    {#if mark}<g pointer-events="none">{@render outline(mark, '#3ccbe8', 4)}</g>{/if}
    {#if explain}
      <!-- Keyboard stops: they let the pointer through to the smaller parts underneath. -->
      {#each STOPS as id}{@const o = outlineOf(id)}
        {#if o}<g class="stop" pointer-events="none" tabindex="0" role="button" aria-label={PARTS[id][lang].title} onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onpart(id); } }}>{@render outline(o, 'transparent', 3)}</g>{/if}{/each}
    {/if}
  </svg>
  {@render children?.()}
</div>
