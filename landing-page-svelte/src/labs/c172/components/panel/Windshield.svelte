<script>
  // View through the windshield in plain SVG: horizon, hills, ground and the runway in perspective.
  import { C, WINDSHIELD as W } from '../../lib/layout.js';
  import { sceneFor } from '../../lib/outside.js';
  import { scenery } from '../../lib/flight.svelte.js';
  let { s } = $props();
  const v = $derived((void scenery.n, sceneFor(s)));
  const n = (/** @type {number} */ x) => x.toFixed(1);
  const poly = (/** @type {[number, number][]|null} */ p) => (p ? `M${p.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z` : '');
  const lines = $derived(v.grid.map(([a, b, c, d]) => `M${n(a)} ${n(b)}L${n(c)} ${n(d)}`).join(''));
  // Haze: a strip that follows the horizon.
  const tilt = $derived((Math.atan2(v.horizon[3] - v.horizon[1], v.horizon[2] - v.horizon[0]) * 180) / Math.PI);
  const mid = $derived([(v.horizon[0] + v.horizon[2]) / 2, (v.horizon[1] + v.horizon[3]) / 2]);
</script>

<defs>
  <clipPath id="wsClip"><rect x={W.x} y={W.y} width={W.w} height={W.h} /></clipPath>
  <linearGradient id="wsSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f78b8" /><stop offset="0.75" stop-color="#7fb4dc" /><stop offset="1" stop-color="#cfe2ec" /></linearGradient>
  <linearGradient id="wsLand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9c9b8" /><stop offset="0.12" stop-color="#7f9566" /><stop offset="0.5" stop-color="#5d7a41" /><stop offset="1" stop-color="#4b6a33" /></linearGradient>
</defs>
<g data-part="windshield" clip-path="url(#wsClip)">
  <rect x={W.x} y={W.y} width={W.w} height={W.h} fill="#2f78b8" />
  <g transform="translate({n(mid[0])} {n(mid[1])}) rotate({tilt.toFixed(2)})"><rect x="-1500" y="-420" width="3000" height="421" fill="url(#wsSky)" /></g>
  <path d={poly(v.hills)} fill="#86a0a8" />
  <g transform="translate({n(mid[0])} {n(mid[1])}) rotate({tilt.toFixed(2)})"><rect x="-1500" y="0" width="3000" height="420" fill="url(#wsLand)" /><rect x="-1500" y="419" width="3000" height="2600" fill="#4b6a33" /></g>
  <path d={lines} stroke="#3e5a2b" stroke-opacity="0.55" stroke-width="1.4" fill="none" />
  {#if v.runway}<path d={poly(v.runway)} fill={C.runway} stroke="#c9d0d4" stroke-width="1" />{/if}
  <path d={v.dashes.map(poly).join('') + v.paint.map(poly).join('')} fill="#eef1f2" />
  {#if v.lights}{#each [0, 1, 2, 3] as i}<circle cx={v.lights.x + (i - 3) * v.lights.gap} cy={v.lights.y} r={Math.min(6, Math.max(2.4, v.lights.gap * 0.36))} fill="#fff" class:red={3 - i >= v.lights.white} stroke="#1b2429" stroke-width="0.8" />{/each}{/if}
  {#if v.sock}
    {@const [x, y] = v.sock.top}
    {@const [tx, ty] = v.sock.tip}
    <path d="M{n(v.sock.foot[0])} {n(v.sock.foot[1])}L{n(x)} {n(y)}" stroke="#e2e6e8" stroke-width={Math.max(1, v.sock.width * 0.18)} />
    {#each [0, 1, 2, 3, 4] as i}<path d="M{n(x + ((tx - x) * i) / 5)} {n(y + ((ty - y) * i) / 5)}L{n(x + ((tx - x) * (i + 1)) / 5)} {n(y + ((ty - y) * (i + 1)) / 5)}" stroke={i % 2 ? '#f4f4f0' : '#ff6a1a'} stroke-width={v.sock.width * (1 - i * 0.11)} />{/each}
  {/if}
  <!-- Frame of the windshield, cowling and glareshield -->
  <path d="M0 0H960V10H0Z" fill="#1a1e22" /><path d="M0 0H44L10 230H0Z M960 0H916L950 230H960Z" fill="#1a1e22" />
  <path d="M170 230Q300 196 480 193Q660 196 790 230Z" fill="#e9ecee" /><path d="M170 230Q300 196 480 193Q660 196 790 230L770 230Q640 203 480 201Q320 203 190 230Z" fill="#aeb7bd" />
  <path d="M0 230V220Q240 211 480 210Q720 211 960 220V230Z" fill="#15191c" />
</g>

<style>
  circle.red { fill: #ff3b2f; }
</style>
