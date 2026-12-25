<script>
  // Drawings of the landing guide. What they say is also in the text beside them, so they are hidden from screen readers.
  import { GUIDE_FACTS } from '../content/guide.js';
  /** @type {{ id: 'picture'|'papi'|'flare'|'crab', x: any }} x: the guide's texts in the language of the page */
  let { id, x } = $props();

  // The runway in perspective, from 1,500 m before the threshold: width 45 m, 2,800 m long, aiming point at 400 m.
  const VIEWS = [4.6, 3, 1.5].map((deg) => {
    const eye = 1900 * Math.tan((deg * Math.PI) / 180), at = (/** @type {number} */ d, /** @type {number} */ side) => [75 + (side * 22.5 * 1500) / d, 14 + (eye * 1100) / d];
    const [near, far] = [1500, 4300];
    return { shape: [at(near, -1), at(near, 1), at(far, 1), at(far, -1)].map((p) => p.map((v) => v.toFixed(1)).join()).join(' '), aim: at(1900, 0)[1] };
  });
  const GROUND = 150, px = (/** @type {number} */ m) => 90 + m * 0.62, py = (/** @type {number} */ ft) => GROUND - ft * 1.6;
  const path = (/** @type {number[][]} */ p) => p.map(([m, ft], i) => `${i ? 'L' : 'M'}${px(m).toFixed(1)} ${py(ft).toFixed(1)}`).join('');
  const slope = Math.tan(Math.PI / 60) / 0.3048, F = GUIDE_FACTS, wheels = [[-120, 51 + 128 * slope], ...F.flarePath, [560, 0]];
</script>

{#if id === 'papi'}
  <ul class="papi" aria-hidden="true">
    {#each x.papi as name, i}<li class:good={i === 2}><span>{#each [0, 1, 2, 3] as n}<i class:white={n < 4 - i}></i>{/each}</span>{name}</li>{/each}
  </ul>
{:else if id === 'picture'}
  <div class="row" aria-hidden="true">
    {#each VIEWS as v, i}
      <div class:good={i === 1}>
        <svg viewBox="0 0 150 130"><rect width="150" height="14" fill="#35566b" /><rect y="14" width="150" height="116" fill="#26382a" />
          <polygon points={v.shape} fill="#565d63" stroke="#e8edf0" stroke-width="1" />
          <path d="M66 {v.aim}h6M78 {v.aim}h6" stroke="#fff" stroke-width="4" /><path d="M98 {v.aim}h46" stroke="#f3b04a" stroke-dasharray="4 3" /></svg>
        <span>{x.picture[i]}</span>
      </div>
    {/each}
  </div>
  <p class="key" aria-hidden="true"><i></i>{x.aim}</p>
{:else if id === 'flare'}
  <svg class="flare" viewBox="0 0 440 184" aria-hidden="true">
    <path d="M0 {GROUND}H{px(0)}" stroke="#4d6b52" stroke-width="3" /><path d="M{px(0)} {GROUND}H440" stroke="#c4ccd1" stroke-width="3" />
    <path d={path([[-120, 520 * slope], [400, 0]])} stroke="#5fd3ea" stroke-dasharray="6 5" /><path d={path(wheels)} stroke="#58dd8d" stroke-width="3" stroke-linejoin="round" />
    <path d="M{px(400)} {GROUND}v9M{px(0)} {GROUND}v9" stroke="#a9b6bf" />
    <text x={px(0)} y={GROUND + 24} text-anchor="middle">{x.flare.threshold}</text><text x={px(400)} y={GROUND + 24} text-anchor="middle">{x.flare.aim}</text>
    <text x={px(75)} y="38" fill="#5fd3ea">{x.flare.eyes}</text>
    <text x="8" y="124" fill="#58dd8d">{x.flare.wheels}</text>
    {#each [[95, 35, `40–30 ft: ${x.flare.pull}`, 90], [184, 20, `20 ft: ${x.flare.idle}`, 90], [F.touchdownM, 0, x.flare.touch, 30]] as [m, ft, label, dx]}
      <circle cx={px(m)} cy={py(ft)} r="4.5" fill="#0e1418" stroke="#f3b04a" stroke-width="2.5" />
      <path d="M{px(m) + 4} {py(ft) - 5}L{px(m) + dx} {py(ft) - 24}" stroke="#f3b04a" stroke-width=".8" />
      <text x={px(m) + dx + 4} y={py(ft) - 21}>{label}</text>
    {/each}
  </svg>
{:else}
  <div class="row two" aria-hidden="true">
    {#each x.crab as name, i}
      <div>
        <svg viewBox="0 0 150 150"><rect x="52" width="46" height="150" fill="#3c4348" /><path d="M75 4V150" stroke="#e8edf0" stroke-dasharray="12 8" stroke-width="2" />
          <g transform="translate(75 82) rotate({i ? 0 : 16})"><path d="M0-36C4-30 4-24 4-10L34 8V14L4 7 3 25 13 32V36L0 33-13 36V32L-3 25-4 7-34 14V8L-4-10C-4-24-4-30 0-36Z" fill="#eef3f6" /></g>
          <path d="M146 40H112M118 34L111 40 118 46" stroke="#5fd3ea" stroke-width="2.5" /><text x="128" y="28" text-anchor="middle" fill="#5fd3ea">{x.wind}</text>
        </svg><span>{name}</span>
      </div>
    {/each}
  </div>
{/if}

<style>
  svg { display: block; width: 100%; fill: none; border-radius: 6px; }
  text { font: 500 15px 'IBM Plex Sans', system-ui, sans-serif; } text:not([fill]) { fill: var(--fg); }
  .flare { max-width: 600px; background: #0b0f12; }
  .row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; max-width: 600px; text-align: center; font-size: 14px; }
  .two { grid-template-columns: repeat(2, 1fr); max-width: 360px; }
  .row span { display: block; margin-top: 4px; } .row .good { color: var(--green); }
  .key { display: flex; align-items: center; gap: 8px; margin: 6px 0 0; color: var(--muted); font-size: 13px; } .key i { width: 26px; border-top: 2px dashed var(--amber); }
  .papi { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; font-size: 15px; }
  .papi li { display: flex; align-items: center; gap: 14px; } .papi .good { color: var(--green); }
  .papi span { display: flex; gap: 6px; padding: 6px 8px; background: #05080a; border-radius: 6px; }
  .papi i { width: 13px; height: 13px; border-radius: 50%; background: #e5382c; } .papi i.white { background: #fff; }
</style>
