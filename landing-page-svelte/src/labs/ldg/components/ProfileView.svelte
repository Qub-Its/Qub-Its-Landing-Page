<script>
  // Drawings of a landing against the distance from the threshold: height, view from above, stick and thrust. They share
  // the horizontal axis and one cursor.
  import { RUNWAY } from '../lib/sim.js';
  /** @type {{ points: ReturnType<typeof import('../lib/profile.js').profileOf>['points'], touchdown: any, d: any, lang: string }} */
  const half = RUNWAY.widthM / 2, edge = half + 2.5;
  let { points, touchdown: td, d, lang } = $props();

  let width = $state(600), at = $state(/** @type {number|null} */ (null));
  const L = 40, R = 18, from = -1500, to = $derived(Math.max(1000, Math.ceil((points.at(-1)?.along ?? 0) / 500) * 500));
  const x = $derived((/** @type {number} */ a) => L + ((a - from) / (to - from)) * (width - L - R));
  const ticks = $derived(Array.from({ length: Math.round((to - from) / 500) + 1 }, (_, i) => from + i * 500).filter((v) => width > 520 || v % 1000 === 0));
  const topFt = $derived(Math.max(100, Math.ceil(Math.max(...points.map((p) => p.height)) / 100) * 100));
  const inside = $derived(points.filter((p) => p.along >= from));
  const line = (/** @type {(p: any) => number} */ y) => inside.map((p, i) => `${i ? 'L' : 'M'}${x(p.along).toFixed(1)} ${y(p).toFixed(1)}`).join('');
  // The aiming point of the wheels is where the glide path meets the ground.
  const zero = $derived(inside.find((p) => p.path <= 0)?.along ?? RUNWAY.aimM);
  const plots = $derived([
    { id: 'height', h: 150, lo: 0, hi: topFt, marks: [0, topFt / 2, topFt], of: (/** @type {any} */ p) => p.height, show: (/** @type {any} */ p) => `${num(p.height)} ft` },
    { id: 'plan', h: 90, lo: edge, hi: -edge, marks: [-half, 0, half], of: (/** @type {any} */ p) => Math.max(-edge, Math.min(edge, p.cross)), show: (/** @type {any} */ p) => `${num(Math.abs(p.cross), 1)} m${Math.abs(p.cross) < 0.05 ? '' : ` ${p.cross > 0 ? d.right : d.left}`}` },
    { id: 'stick', h: 70, lo: -1, hi: 1, marks: [-1, 0, 1], of: (/** @type {any} */ p) => p.stick, show: (/** @type {any} */ p) => `${num(p.stick * 100)} %` },
    { id: 'thrust', h: 70, lo: 0, hi: 1, marks: [0, 1], of: (/** @type {any} */ p) => p.thrust, show: (/** @type {any} */ p) => `${num(p.thrust * 100)} %` },
  ]);
  const T = 8, B = 6;
  const yOf = (/** @type {any} */ p, /** @type {number} */ v) => T + ((p.hi - v) / (p.hi - p.lo)) * (p.h - T - B);
  const num = (/** @type {number} */ v, digits = 0) => (Math.abs(v) < 0.5 / 10 ** digits ? 0 : v).toLocaleString(lang, { maximumFractionDigits: digits });
  const label = (/** @type {any} */ p, /** @type {number} */ m) => (p.id === 'plan' ? num(Math.abs(m), 1) : p.id === 'thrust' ? num(m * 100) : p.id === 'stick' ? (m > 0 ? '+' : m < 0 ? '−' : '0') : num(m));
  const shown = $derived(at === null ? null : inside.reduce((a, b) => (Math.abs(b.along - /** @type {number} */ (at)) < Math.abs(a.along - /** @type {number} */ (at)) ? b : a)));
  const move = (/** @type {PointerEvent & { currentTarget: HTMLElement }} */ e) => { const r = e.currentTarget.getBoundingClientRect(); at = from + ((e.clientX - r.left - L) / (width - L - R)) * (to - from); };
</script>

<div class="plots" bind:clientWidth={width} role="group" aria-label={d.plots} onpointermove={move} onpointerdown={move} onpointerleave={() => { at = null; }}>
  {#each plots as p (p.id)}
    <p><span>{d[p.id]}</span>{#if shown}<b>{p.show(shown)}</b> <i>{d.at} {num(shown.along)} {d.ofThreshold}</i>{/if}</p>
    <svg viewBox="0 0 {width} {p.h}" {width} height={p.h} aria-hidden="true">
      {#if p.id === 'plan'}<rect x={x(0)} y={yOf(p, -half)} width={x(Math.min(to, RUNWAY.lengthM)) - x(0)} height={yOf(p, half) - yOf(p, -half)} class="runway" />{/if}
      {#each p.marks as m}<line x1={L} x2={width - R} y1={yOf(p, m)} y2={yOf(p, m)} class="grid" /><text x={L - 6} y={yOf(p, m) + 4} text-anchor="end">{label(p, m)}</text>{/each}
      {#if p.id === 'height'}
        <line x1={x(from)} y1={yOf(p, inside[0]?.path ?? 0)} x2={x(zero)} y2={yOf(p, 0)} class="ideal" />
        <text x={x(-700)} y={yOf(p, inside.find((q) => q.along >= -700)?.path ?? 0) - 12}>{d.ideal}</text>
        <rect x={x(0)} y={yOf(p, 0)} width={x(Math.min(to, RUNWAY.lengthM)) - x(0)} height="4" class="tarmac" />
      {/if}
      <path d={line((q) => yOf(p, p.of(q)))} class="you" />
      {#if td}<line x1={x(td.along)} x2={x(td.along)} y1={T} y2={p.h - B} class="touch" />{#if p.id === 'height'}<text x={x(td.along) + 6} y={T + 12} class="strong">{d.touch}</text>{/if}{/if}
      {#if shown}<line x1={x(shown.along)} x2={x(shown.along)} y1={T} y2={p.h - B} class="cursor" /><circle cx={x(shown.along)} cy={yOf(p, p.of(shown))} r="4.5" class="dot" />{/if}
    </svg>
  {/each}
  <svg viewBox="0 0 {width} 20" {width} height="20" aria-hidden="true">{#each ticks as v}<text x={x(v)} y="13" text-anchor="middle">{num(v)}</text>{/each}</svg>
</div>

<style>
  .plots { touch-action: pan-y; }
  p { display: flex; flex-wrap: wrap; gap: 0 8px; margin: 8px 0 0; font-size: 13px; color: var(--muted); min-height: 20px; }
  p span { margin-right: auto; } p b { color: var(--fg); } p i { font-style: normal; }
  svg { display: block; }
  text { fill: var(--muted); font-size: 12px; } text.strong { fill: var(--fg); }
  .grid { stroke: #ffffff1f; } .runway { fill: #ffffff12; } .tarmac { fill: #ffffff59; }
  .you { fill: none; stroke: var(--cyan); stroke-width: 2; stroke-linejoin: round; }
  .ideal { stroke: var(--muted); stroke-width: 1.5; stroke-dasharray: 5 5; }
  .touch { stroke: var(--fg); stroke-width: 1.5; } .cursor { stroke: #ffffff8c; }
  .dot { fill: var(--cyan); stroke: #0e1418; stroke-width: 2; }
</style>
