<script>
  // Flap and trim positions, and the throttle and mixture knobs of the panel.
  import { FLAPS } from '../../lib/aircraft.js';
  import { C, REGIONS } from '../../lib/layout.js';
  let { s, t, takeoffTrim } = $props();
  const F = REGIONS.flap, T = REGIONS.trim, Q = REGIONS.quadrant, TOP = 30, LEN = 112;
  const flapY = $derived(F.y + TOP + (s.flaps / 30) * LEN);
  const trimAt = (/** @type {number} */ v) => T.y + TOP + ((v + 1) / 2) * LEN;
</script>

{#snippet box(r, title)}<rect x={r.x} y={r.y} width={r.w} height={r.h} rx="8" fill={C.bezel} stroke="#39424a" /><text x={r.x + r.w / 2} y={r.y + 17} text-anchor="middle" font-size="11" fill={C.grey} font-family={C.font}>{title}</text>{/snippet}

<g data-part="flapIndicator">
  {@render box(F, t.flapsShort)}
  <rect x={F.x + 20} y={F.y + TOP - 5} width="12" height={LEN + 10} rx="3" fill="#000" stroke="#59646d" />
  <rect x={F.x + 32} y={F.y + TOP + LEN / 3 - 3} width="3" height={(LEN * 2) / 3 + 6} fill={C.white} />
  {#each FLAPS as f}{@const y = F.y + TOP + (f / 30) * LEN}<text x={F.x + 42} y={y + 5} font-size="14" fill={s.flapSel === f ? C.white : C.grey} font-weight={s.flapSel === f ? 700 : 400} font-family={C.font}>{f}°</text>{/each}
  <path d="M0 0L-13 -6V6Z" transform="translate({F.x + 32} {flapY})" fill={C.white} />
</g>
<g data-part="trimIndicator">
  {@render box(T, t.trimShort)}
  <rect x={T.x + 20} y={T.y + TOP - 5} width="12" height={LEN + 10} rx="3" fill="#000" stroke="#59646d" />
  <rect x={T.x + 32} y={trimAt(takeoffTrim) - 5} width="10" height="10" fill={C.white} /><text x={T.x + 46} y={trimAt(takeoffTrim) + 4} font-size="10" fill={C.white} font-family={C.font}>T/O</text>
  <text x={T.x + 38} y={T.y + TOP + 3} font-size="9.5" fill={C.grey} font-family={C.font}>{t.trimDn}</text><text x={T.x + 38} y={T.y + TOP + LEN + 4} font-size="9.5" fill={C.grey} font-family={C.font}>{t.trimUp}</text>
  <path d="M0 0L-13 -6V6Z" transform="translate({T.x + 32} {trimAt(s.trim)})" fill={C.white} />
</g>
<!-- Plungers seen from the front: pushed in (smaller) is full. -->
<g data-part="throttle">
  <rect x={Q.x} y={Q.y} width={Q.w} height="98" rx="8" fill={C.bezel} stroke="#39424a" />
  <circle cx={Q.x + Q.w / 2} cy={Q.y + 42} r="33" fill="#0b0d0f" stroke="#59646d" /><circle cx={Q.x + Q.w / 2} cy={Q.y + 42} r={29 - 9 * s.throttle} fill="#2b3238" stroke="#6b7680" stroke-width="2" />
  <text x={Q.x + Q.w / 2} y={Q.y + 46} text-anchor="middle" font-size="11" fill={C.white} font-family={C.font}>{Math.round(s.throttle * 100)}%</text><text x={Q.x + Q.w / 2} y={Q.y + 91} text-anchor="middle" font-size="10.5" fill={C.grey} font-family={C.font}>THROTTLE</text>
</g>
<g data-part="mixture">
  <rect x={Q.x} y={Q.y + 102} width={Q.w} height="58" rx="8" fill={C.bezel} stroke="#39424a" /><circle cx={Q.x + Q.w / 2} cy={Q.y + 122} r="13" fill="#a3231c" stroke="#e8756e" stroke-width="1.5" />
  <text x={Q.x + Q.w / 2} y={Q.y + 151} text-anchor="middle" font-size="10.5" fill={C.grey} font-family={C.font}>MIXTURE</text>
</g>
