<script>
  // Stall and speed warnings above the attitude indicator.
  import { C, REGIONS } from '../../lib/layout.js';
  let { s, t } = $props();
  const R = REGIONS.annunciator;
  const lit = $derived(s.stallWarn ? { text: t.stall, bg: C.red } : s.overspeed ? { text: t.overspeed, bg: C.red } : s.flapOverspeed ? { text: t.flapSpeed, bg: C.orange } : null);
</script>

<g data-part="stallWarning">
  <rect x={R.x} y={R.y} width={R.w} height={R.h} rx="3" fill={lit?.bg ?? '#0f1214'} stroke="#39424a" />
  <text x={R.x + R.w / 2} y={R.y + 13.5} text-anchor="middle" font-size="13" font-weight="700" letter-spacing="1" fill={lit ? '#fff' : '#454e56'} font-family={C.font}>{lit?.text ?? t.stall}</text>
</g>
