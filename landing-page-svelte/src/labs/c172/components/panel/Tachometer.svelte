<script>
  // Tachometer: 0–3,500 rpm with its green arc and red line.
  import Dial from './Dial.svelte';
  import { RPM } from '../../lib/aircraft.js';
  import { arc, C, DIALS, polar, range, TACH_R, tachAngle, ticks } from '../../lib/layout.js';
  let { s } = $props();
  const LONG = ticks(range(0, 3500, 500).map(tachAngle), 54, 64), SHORT = ticks(range(0, 3500, 100).map(tachAngle), 59, 64);
</script>

<Dial at={/** @type {[number, number]} */ (DIALS.tachometer)} part="tachometer" r={TACH_R}>
  <path data-part="tachGreenArc" d={arc(62, tachAngle(RPM.greenLo), tachAngle(RPM.greenHi))} fill="none" stroke={C.green} stroke-width="6" />
  <path d={SHORT} stroke={C.white} stroke-width="1.1" /><path d={LONG} stroke={C.white} stroke-width="2.2" /><path d={ticks([tachAngle(RPM.max)], 50, 67)} stroke={C.red} stroke-width="4" />
  {#each range(0, 3500, 500) as v}{@const p = polar(43, tachAngle(v))}<text x={p[0]} y={p[1] + 5} text-anchor="middle" font-size="13" fill={C.white} font-family={C.font}>{v / 100}</text>{/each}
  <text y="28" text-anchor="middle" font-size="8.5" fill={C.grey} font-family={C.font}>RPM</text><text y="39" text-anchor="middle" font-size="8.5" fill={C.grey} font-family={C.font}>× 100</text>
  <path d="M-2.6 12L-1.8 -46L0 -57L1.8 -46L2.6 12Z" fill={C.white} transform="rotate({tachAngle(s.rpm)})" /><circle r="6" fill="#22282d" stroke="#4a535b" />
</Dial>
