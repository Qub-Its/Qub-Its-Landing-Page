<script>
  // Vertical speed indicator, ±2,000 ft/min, with the lag of the real one (it draws vsiShown).
  import Dial from './Dial.svelte';
  import { C, DIALS, polar, range, ticks, vsiAngle } from '../../lib/layout.js';
  let { s } = $props();
  const LONG = ticks(range(-2000, 2000, 500).map(vsiAngle), 64, 77), SHORT = ticks(range(-2000, 2000, 100).map(vsiAngle), 71, 77);
</script>

<Dial at={/** @type {[number, number]} */ (DIALS.vsi)} part="vsi">
  <path d={SHORT} stroke={C.white} stroke-width="1.2" /><path d={LONG} stroke={C.white} stroke-width="2.6" />
  {#each range(-2000, 2000, 500) as v}{@const p = polar(52, vsiAngle(v))}<text x={p[0]} y={p[1] + (v === 2000 ? -2 : v === -2000 ? 12 : 5)} text-anchor="middle" font-size="15" fill={C.white} font-family={C.font}>{Math.abs(v / 100)}</text>{/each}
  <text x="6" y="-19" text-anchor="middle" font-size="8.5" fill={C.grey} font-family={C.font}>VERTICAL SPEED</text><text x="6" y="27" text-anchor="middle" font-size="8.5" fill={C.grey} font-family={C.font}>100 FT/MIN</text>
  <path d="M-3 14L-2 -56L0 -69L2 -56L3 14Z" fill={C.white} transform="rotate({vsiAngle(s.vsiShown)})" /><circle r="7" fill="#22282d" stroke="#4a535b" />
</Dial>
