<script>
  // Turn coordinator: rate of turn (20° of tilt at 3°/s) and the ball.
  import Dial from './Dial.svelte';
  import { C, clamp, DIALS, ticks } from '../../lib/layout.js';
  let { s } = $props();
  const tilt = $derived(clamp((s.turnRate * 20) / 3, -42, 42));
</script>

<Dial at={/** @type {[number, number]} */ (DIALS.turnCoordinator)} part="turnCoordinator">
  <path d={ticks([-90, 90, -110, 110], 62, 77)} stroke={C.white} stroke-width="4" />
  <text x="-52" y="42" text-anchor="middle" font-size="13" fill={C.white} font-family={C.font}>L</text><text x="52" y="42" text-anchor="middle" font-size="13" fill={C.white} font-family={C.font}>R</text>
  <text y="-46" text-anchor="middle" font-size="9" fill={C.grey} font-family={C.font}>TURN COORDINATOR</text><text y="66" text-anchor="middle" font-size="9" fill={C.grey} font-family={C.font}>2 MIN</text>
  <g data-part="tcAircraft" transform="rotate({tilt})"><path d="M-59 -2.5L-10 -4A10 10 0 0 1 10 -4L59 -2.5V2.5L10 4A10 10 0 0 1 -10 4L-59 2.5Z M-2 -8V-24H2V-8Z M-14 -21H14V-17H-14Z" fill={C.white} /></g>
  <g data-part="tcBall"><path d="M-37 30Q0 46 37 30V45Q0 61 -37 45Z" fill="#d9dfd2" stroke="#59646d" /><circle cx={s.slip * 26} cy={45 - Math.abs(s.slip) * 6} r="6.6" fill="#101316" /><path d="M-8.5 38V53M8.5 38V53" stroke="#101316" stroke-width="1.6" /></g>
</Dial>
