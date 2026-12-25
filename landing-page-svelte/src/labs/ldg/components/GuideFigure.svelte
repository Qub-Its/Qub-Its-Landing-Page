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

  // The flare, in pixels of the page so that the letters keep their size on a phone: metres past the threshold and feet.
  // The eyes are 15 ft above the wheels on the way down and, with the nose up, almost 6 m above them at touchdown.
  const F = GUIDE_FACTS, FROM = -130, TO = 490, FT_PX = 2, GROUND = 190, END = F.touchdownM;
  let width = $state(600);
  const px = (/** @type {number} */ m) => ((m - FROM) / (TO - FROM)) * width, py = (/** @type {number} */ ft) => GROUND - ft * FT_PX;
  const slope = Math.tan(Math.PI / 60) / 0.3048, [first] = F.flarePath, wheels = [[FROM, first[1] + (first[0] - FROM) * slope], ...F.flarePath];
  const above = F.eyesOverThresholdFt - F.wheelsOverThresholdFt, eyesEnd = F.eyesAtTouchdownM / 0.3048;
  const eyes = wheels.map(([m, ft]) => [m, ft + above + (eyesEnd - above) * Math.max(0, (m - 125) / (END - 125))]);
  const at = (/** @type {number[][]} */ line, /** @type {number} */ m) => { const i = Math.max(1, line.findIndex((q) => q[0] >= m)), [a, b] = [line[i - 1], line[i]]; return a[1] + ((b[1] - a[1]) * (m - a[0])) / (b[0] - a[0]); };
  /** A smooth line through the points (Catmull-Rom). */
  const curve = (/** @type {number[][]} */ line) => {
    const p = line.map(([m, ft]) => [px(m), py(ft)]), f = (/** @type {number[]} */ q) => q.map((v) => v.toFixed(1)).join(' ');
    return `M${f(p[0])}` + p.slice(1).map((c, i) => { const [a, b, d] = [p[Math.max(0, i - 1)], p[i], p[Math.min(p.length - 1, i + 2)]]; return `C${f([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6])} ${f([c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6])} ${f(c)}`; }).join('');
  };
  // An A320 from above, in metres: 34 m of span and 37.6 of length, on a runway 45 m wide.
  const PLANE = 'M0-18.8C1.3-18.4 2-16.6 2-14.2V-5.2L17-.9 17 2.6 6.4 2.4 2 2.6 1.7 10.5 1.1 13.2 6.2 16.4V17.9L.7 16.9 0 18.8-.7 16.9-6.2 17.9V16.4L-1.1 13.2-1.7 10.5-2 2.6-6.4 2.4-17 2.6-17-.9-2-5.2V-14.2C-2-16.6-1.3-18.4 0-18.8Z';
  const ENGINES = 'M4.7-7.4H6.8L7-3.4H4.5ZM-4.7-7.4H-6.8L-7-3.4H-4.5Z', CRAB = 14;
  const ahead = (/** @type {number} */ r, deg = CRAB) => `${(r * Math.sin((deg * Math.PI) / 180)).toFixed(1)} ${(-r * Math.cos((deg * Math.PI) / 180)).toFixed(1)}`;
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
          <path d="M66 {v.aim}h6M78 {v.aim}h6" stroke="#fff" stroke-width="4" style="vector-effect: none" /><path d="M0 14H150" stroke="#9fc0d3" /><path d="M98 {v.aim}h46" stroke="#f3b04a" stroke-dasharray="4 3" /></svg>
        <span>{x.picture[i]}</span>
      </div>
    {/each}
  </div>
  <p class="key" aria-hidden="true"><i></i>{x.aim}</p>
{:else if id === 'flare'}
  <div class="flare" bind:clientWidth={width} aria-hidden="true">
    <svg viewBox="0 0 {width} 236" height="236">
      <path d="M0 {GROUND + 1.5}H{px(0)}" stroke="#4d6b52" stroke-width="3" /><path d="M{px(0)} {GROUND + 1.5}H{width}" stroke="#c4ccd1" stroke-width="3" />
      <path d={curve(eyes)} stroke="#5fd3ea" stroke-width="2.5" stroke-dasharray="7 5" /><path d={curve(wheels)} stroke="#58dd8d" stroke-width="3" />
      <path d="M{px(END) - 5} {py(eyesEnd)}h10M{px(END)} {py(eyesEnd)}V{GROUND - 7}" stroke="#5fd3ea" stroke-width="1.5" /><text x={px(END) + 9} y={py(eyesEnd / 2) + 1} fill="#5fd3ea">≈ {Math.round(F.eyesAtTouchdownM)} m</text>
      <text x={px(110) + 12} y={py(at(eyes, 110)) - 10} fill="#5fd3ea">{x.flare.eyes}</text>
      <text x="8" y={py(at(wheels, FROM + (90 * (TO - FROM)) / width)) + 18} fill="#58dd8d">{x.flare.wheels}</text>
      {#each [[95, 35, `40–30 ft: ${x.flare.pull}`, 31], [184, 20, `20 ft: ${x.flare.idle}`, 13]] as [m, ft, label, up]}
        <path d="M{px(m) - 2} {py(ft) + 6}L{px(m) - 7} {GROUND - up - 13}" stroke="#f3b04a" /><circle cx={px(m)} cy={py(ft)} r="5" fill="#0e1418" stroke="#f3b04a" stroke-width="2.5" />
        <text x={px(m) - 2} y={GROUND - up} text-anchor="end">{label}</text>
      {/each}
      <circle cx={px(END)} cy={GROUND} r="5" fill="#0e1418" stroke="#f3b04a" stroke-width="2.5" />
      <path d="M{px(0)} {GROUND + 3}v7M{px(400)} {GROUND + 3}v24" stroke="#a9b6bf" />
      <text x={px(0)} y={GROUND + 23} text-anchor="middle">{x.flare.threshold}</text><text x={px(END) + 4} y={GROUND + 23} text-anchor="end">{x.flare.touch}</text>
      <text x={px(400) + 4} y={GROUND + 41} text-anchor="end">{x.flare.aim}</text>
    </svg>
  </div>
{:else}
  <div class="row two" aria-hidden="true">
    {#each x.crab as name, i}
      <div>
        <svg viewBox="-36 -44 72 78"><rect x="-36" y="-44" width="72" height="78" fill="#26382a" /><rect x="-22.5" y="-44" width="45" height="78" fill="#4a5157" />
          <path d="M-21.5-44V34M21.5-44V34" stroke="#e8edf0" /><path d="M0-44V34" stroke="#e8edf0" stroke-dasharray="6 5" stroke-opacity=".55" />
          <path d="M0-23V-39M-3-35.5L0-39.5 3-35.5" stroke="#58dd8d" stroke-width="3" />
          <g transform="translate(0 9)">
            {#if i}
              <path d={PLANE} transform="rotate({CRAB})" stroke="#eef3f6" stroke-opacity=".5" stroke-dasharray="3 3" />
              <path d="M{ahead(23, 34)}A23 23 0 0 0 .8-23M3.8-25.4L.6-23 3.6-20.2" stroke="#f3b04a" stroke-width="2.5" />
            {:else}<path d="M{ahead(20)}L{ahead(46)}" stroke="#fff" stroke-width="2.5" stroke-dasharray="5 4" />{/if}
            <g transform="rotate({i ? 0 : CRAB})"><path d={ENGINES} fill="#aab6be" /><path d={PLANE} fill="#eef3f6" /></g>
          </g>
          <path d="M34-14H25M28-17L24.5-14 28-11" stroke="#5fd3ea" stroke-width="3" /></svg><span>{name}</span>
      </div>
    {/each}
  </div>
  <ul class="legend" aria-hidden="true">
    {#each [['#58dd8d', ''], ['#fff', '5 4'], ['#5fd3ea', ''], ['#f3b04a', '']] as [color, dash], i}
      <li><svg viewBox="0 0 26 12"><path d={dash ? 'M1 6H25' : 'M1 6H24M19 1.5L24.5 6 19 10.5'} stroke={color} stroke-width="2.5" stroke-dasharray={dash || null} /></svg>{x.crabKey[i]}</li>
    {/each}
  </ul>
{/if}

<style>
  svg { display: block; width: 100%; fill: none; border-radius: 6px; }
  path { vector-effect: non-scaling-stroke; stroke-linejoin: round; }
  text { font: 500 14px 'IBM Plex Sans', system-ui, sans-serif; } text:not([fill]) { fill: var(--fg); }
  .flare { max-width: 600px; background: #0b0f12; border-radius: 6px; overflow: hidden; }
  .row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; max-width: 600px; text-align: center; font-size: 14px; }
  .two { grid-template-columns: repeat(2, 1fr); max-width: 480px; }
  .legend { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 4px 16px; max-width: 600px; margin: 10px 0 0; padding: 0; list-style: none; font-size: 14px; }
  .legend li { display: flex; align-items: center; gap: 10px; } .legend svg { flex: none; width: 26px; height: 12px; }
  .row span { display: block; margin-top: 4px; } .row .good { color: var(--green); }
  .key { display: flex; align-items: center; gap: 8px; margin: 6px 0 0; color: var(--muted); font-size: 13px; } .key i { width: 26px; border-top: 2px dashed var(--amber); }
  .papi { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; font-size: 15px; }
  .papi li { display: flex; align-items: center; gap: 14px; } .papi .good { color: var(--green); }
  .papi span { display: flex; gap: 6px; padding: 6px 8px; background: #05080a; border-radius: 6px; }
  .papi i { width: 13px; height: 13px; border-radius: 50%; background: #e5382c; } .papi i.white { background: #fff; }
</style>
