<script>
  // Three-pointer altimeter with its setting window.
  import Dial from './Dial.svelte';
  import { altAngles, C, DIALS, polar, range, ticks } from '../../lib/layout.js';
  /** @type {{ s: any, baroUnit?: 'inHg'|'hPa' }} */
  let { s, baroUnit = 'inHg' } = $props();
  const a = $derived(altAngles(s.alt));
  const baro = $derived(baroUnit === 'hPa' ? Math.round(s.baro * 33.8639).toString() : s.baro.toFixed(2));
  const LONG = ticks(range(0, 324, 36), 66, 78), SHORT = ticks(range(0, 352.8, 7.2), 72, 78);
</script>

<Dial at={/** @type {[number, number]} */ (DIALS.altimeter)} part="altimeter">
  <path d={SHORT} stroke={C.white} stroke-width="1.2" /><path d={LONG} stroke={C.white} stroke-width="2.6" />
  {#each range(0, 9, 1) as n}{@const p = polar(55, n * 36)}<text x={p[0]} y={p[1] + 6} text-anchor="middle" font-size="17" fill={C.white} font-family={C.font}>{n}</text>{/each}
  <text x="-22" y="-22" text-anchor="middle" font-size="8" fill={C.grey} font-family={C.font}>100 FT</text><text y="33" text-anchor="middle" font-size="8" fill={C.grey} font-family={C.font}>ALT</text>
  <g data-part="altKollsman"><rect x="14" y="-9" width="36" height="17" rx="2" fill="#000" stroke="#59646d" /><text x="32" y="4" text-anchor="middle" font-size="11" fill={C.white} font-family={C.font}>{baro}</text></g>
  <g data-part="altNeedles">
    <g transform="rotate({a.tenThousands})"><path d="M0 0V-66" stroke={C.white} stroke-width="1.6" /><path d="M0 -64L-6 -77H6Z" fill={C.white} /></g>
    <path d="M-3 10L-6 -28L0 -40L6 -28L3 10Z" fill={C.white} stroke="#0b0d0f" transform="rotate({a.thousands})" />
    <path d="M-2.6 16L-2.2 -60L0 -72L2.2 -60L2.6 16Z" fill={C.white} stroke="#0b0d0f" stroke-width="0.8" transform="rotate({a.hundreds})" />
  </g>
  <circle r="6" fill="#22282d" stroke="#4a535b" />
</Dial>
