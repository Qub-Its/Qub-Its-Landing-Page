<script>
  // Heading indicator: a compass card that turns under a fixed mark, with the bug.
  import Dial from './Dial.svelte';
  import { C, DIALS, polar, range, ticks } from '../../lib/layout.js';
  let { s } = $props();
  const NAMES = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
  const LONG = ticks(range(0, 350, 10), 65, 76), SHORT = ticks(range(5, 355, 10), 70, 76);
</script>

<Dial at={/** @type {[number, number]} */ (DIALS.headingIndicator)} part="headingIndicator">
  <g transform="rotate({-s.hdg - (s.compass ?? 0)})">
    <path d={LONG} stroke={C.white} stroke-width="2" /><path d={SHORT} stroke={C.white} stroke-width="1.2" />
    {#each range(0, 330, 30) as d}{@const p = polar(53, d)}<text transform="translate({p[0]} {p[1]}) rotate({d})" y="5" text-anchor="middle" font-size={NAMES[d] ? 17 : 14} font-weight={NAMES[d] ? 700 : 400} fill={C.white} font-family={C.font}>{NAMES[d] ?? d / 10}</text>{/each}
    <path data-part="hiBug" d="M-8 -79H8V-70H4L0 -76L-4 -70H-8Z" fill={C.orange} transform="rotate({s.hdgBug + (s.compass ?? 0)})" />
  </g>
  <path d="M0 -62L-5 -80H5Z" fill={C.yellow} stroke="#0b0d0f" />
  <path d="M0 -26L3 -14V-6L26 5V10L3 4V17L10 22V25L0 23L-10 25V22L-3 17V4L-26 10V5L-3 -6V-14Z" fill="none" stroke={C.orange} stroke-width="2" stroke-linejoin="round" />
</Dial>
