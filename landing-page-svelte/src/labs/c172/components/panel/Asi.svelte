<script>
  // Airspeed indicator: 0–200 kt with the coloured arcs of the aeroplane.
  import Dial from './Dial.svelte';
  import { ARCS } from '../../lib/aircraft.js';
  import { arc, asiAngle, C, DIALS, polar, range, ticks } from '../../lib/layout.js';
  let { s } = $props();
  const band = (r, [a, b]) => arc(r, asiAngle(a), asiAngle(b));
  const LONG = ticks(range(40, 200, 10).map(asiAngle), 65, 76), SHORT = ticks(range(45, 195, 10).map(asiAngle), 70, 76), NUMS = range(40, 200, 20);
</script>

<Dial at={/** @type {[number, number]} */ (DIALS.asi)} part="asi">
  <path data-part="asiWhiteArc" d={band(66, ARCS.white)} fill="none" stroke={C.white} stroke-width="4" />
  <path data-part="asiGreenArc" d={band(73, ARCS.green)} fill="none" stroke={C.green} stroke-width="6" />
  <path data-part="asiYellowArc" d={band(73, ARCS.yellow)} fill="none" stroke={C.yellow} stroke-width="6" />
  <path d={LONG} stroke={C.white} stroke-width="2.2" /><path d={SHORT} stroke={C.white} stroke-width="1.3" />
  <path data-part="asiRedLine" d={ticks([asiAngle(ARCS.red)], 60, 78)} stroke={C.red} stroke-width="5" />
  {#each NUMS as n}{@const p = polar(51, asiAngle(n))}<text x={p[0]} y={p[1] + 5} text-anchor="middle" font-size="15" fill={C.white} font-family={C.font}>{n}</text>{/each}
  <text y="-19" text-anchor="middle" font-size="9" fill={C.grey} font-family={C.font}>AIRSPEED</text><text y="29" text-anchor="middle" font-size="9" fill={C.grey} font-family={C.font}>KNOTS</text>
  <path d="M-3 14L-2 -56L0 -68L2 -56L3 14Z" fill={C.white} transform="rotate({asiAngle(s.ias)})" /><circle r="7" fill="#22282d" stroke="#4a535b" />
</Dial>
