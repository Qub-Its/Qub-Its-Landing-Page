<script>
  // Attitude indicator: the horizon moves behind a fixed miniature aeroplane.
  import Dial from './Dial.svelte';
  import { C, clamp, DIALS, ticks } from '../../lib/layout.js';
  let { s } = $props();
  const PX = 2.1; // per degree of pitch
  const R = 62;
  const y = $derived(clamp(s.pitch, -28, 28) * PX);
  const LADDER = [5, 10, 15, 20].flatMap((d) => [d, -d]);
  const MINOR = ticks([-20, -10, 10, 20], 66, 73), MAJOR = ticks([-90, -60, -30, 0, 30, 60, 90], 66, 79);
</script>

<Dial at={/** @type {[number, number]} */ (DIALS.attitude)} part="attitude" face="#1a1f23">
  <clipPath id="attClip"><circle r={R} /></clipPath>
  <g transform="rotate({-s.bank})">
    <g data-part="attHorizon" clip-path="url(#attClip)">
      <g transform="translate(0 {y})">
        <rect x="-140" y="-200" width="280" height="200" fill={C.sky} /><rect x="-140" y="0" width="280" height="200" fill={C.ground} />
        <path d="M-140 0H140" stroke={C.white} stroke-width="2" />
        {#each LADDER as d}<path d="M{d % 10 ? -9 : -19} {-d * PX}H{d % 10 ? 9 : 19}" stroke={C.white} stroke-width="1.5" />
          {#if d % 10 === 0}<text x="28" y={-d * PX + 3.5} text-anchor="middle" font-size="9" fill={C.white} font-family={C.font}>{Math.abs(d)}</text>{/if}{/each}
      </g>
    </g>
    <g data-part="attBankScale"><circle r="71" fill="none" stroke="#2f5d80" stroke-width="16" /><path d="M-79 0A79 79 0 0 0 79 0H63A63 63 0 0 1 -63 0Z" fill="#4d3a24" />
      <path d={MINOR} stroke={C.white} stroke-width="2" /><path d={MAJOR} stroke={C.white} stroke-width="3" /><path d="M0 -64L-6 -76H6Z" fill={C.white} /></g>
  </g>
  <path d="M0 -62L-6 -50H6Z" fill={C.orange} stroke="#1a1f23" />
  <g data-part="attMiniature" stroke-linejoin="round"><path d="M-40 0H-15L-8 7L0 0L8 7L15 0H40" fill="none" stroke="#14181b" stroke-width="7" /><path d="M-40 0H-15L-8 7L0 0L8 7L15 0H40" fill="none" stroke={C.orange} stroke-width="4" />
    <path d="M-4 62L-10 82H10L4 62Z" fill="#14181b" /></g>
</Dial>
