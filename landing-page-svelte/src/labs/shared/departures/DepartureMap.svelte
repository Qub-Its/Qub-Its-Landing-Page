<script>
  // Simplified chart of a departure: runway, route, fixes with their limits, the aircraft and where it has been.
  import { DEPARTURE_CYCLE } from '../world/departures.js';
  import { createRoute } from '../flight/route.js';
  import { mapView, placeLabel } from './map.js';
  import { fill, limitsText, TEXT } from './i18n.js';

  /** plane: metres from the threshold and true heading. trace: points flown. line: the route in use, laid again when the first turn begins.
   *  @type {{ dep: import('../world/departures.js').Departure, lang: 'es'|'en', plane?: { x: number, y: number, hdg: number }|null, trace?: { x: number, y: number }[], line?: { x: number, y: number }[]|null, leg?: number, size?: number }} */
  let { dep, lang, plane = null, trace = [], line = null, leg = -1, size = 440 } = $props();

  const t = $derived(TEXT[lang]);
  const planned = $derived(createRoute(dep).line), view = $derived(mapView(dep, planned, size)), drawn = $derived(planned.map(view.at)), rw = $derived(dep.runway);
  const along = (/** @type {number} */ m) => { const h = (rw.hdg * Math.PI) / 180; return { x: m * Math.sin(h), y: m * Math.cos(h) }; };
  const ends = $derived([view.at(along(-(rw.displacedM ?? 0))), view.at(along(rw.lengthM))]);
  const fixes = $derived(dep.legs.flatMap((l, i) => (l.fix ? [{ ...l, i, at: view.at(/** @type {{ x: number, y: number }} */ (l)), limits: limitsText(l, lang) }] : [])).map((f) => ({ ...f, label: placeLabel(f.at, f.limits.some((l) => l.length > 10) ? 92 : 54, 16 + 14 * f.limits.length, drawn, view) })));
  const me = $derived(plane ? view.at(plane) : null);
  const inside = $derived(!!me && me[0] > 0 && me[0] < view.width && me[1] > 0 && me[1] < view.height);
  const first = $derived(dep.legs[0]), firstAt = $derived(view.at(planned.filter((p) => p.leg === 0).at(-1) ?? planned[0]));
  const rwLabel = $derived(placeLabel(ends[0], 62, 16, [...drawn, firstAt], view)), firstLabel = $derived(placeLabel(firstAt, 40, 14, [...drawn, ...[0, 0.25, 0.5, 0.75, 1].map((k) => /** @type {[number, number]} */ ([ends[0][0] + k * (ends[1][0] - ends[0][0]), ends[0][1] + k * (ends[1][1] - ends[0][1])]))], view));
</script>

<figure class="dep-map">
  <svg viewBox="0 0 {view.width.toFixed(0)} {view.height.toFixed(0)}" role="img" aria-label="{t.mapLabel}: {dep.name}, {dep.airport.name[lang]}">
    <polyline class="route" points={view.points(line ?? planned, 3)} />
    {#if trace.length > 1}<polyline class="trace" points={view.points(trace, 2)} />{/if}
    <line class="runway" x1={ends[0][0]} y1={ends[0][1]} x2={ends[1][0]} y2={ends[1][1]} />
    <text class="rw" x={ends[0][0] + rwLabel.x} y={ends[0][1] + rwLabel.y + 13} text-anchor={rwLabel.anchor}>{dep.icao} {rw.id}</text>
    <circle class="turn" cx={firstAt[0]} cy={firstAt[1]} r="3.5" />
    <text class="limit" x={firstAt[0] + firstLabel.x} y={firstAt[1] + firstLabel.y + 12} text-anchor={firstLabel.anchor}>{Math.round(first.untilFt ?? 0)} ft</text>
    {#each fixes as f (f.i)}
      <g class="fix" class:now={f.i === leg} transform="translate({f.at[0].toFixed(1)} {f.at[1].toFixed(1)})">
        <path d="M0-8 2.4-2.4 8 0 2.4 2.4 0 8-2.4 2.4-8 0-2.4-2.4Z" />
        {#if f.flyOver}<circle r="11" />{/if}
        <text x={f.label.x} y={f.label.y + 13} text-anchor={f.label.anchor}><tspan class="name">{f.fix}</tspan>{#each f.limits as l (l)}<tspan class="limit" x={f.label.x} dy="14">{l}</tspan>{/each}</text>
      </g>
    {/each}
    {#if me && inside && plane}<path class="plane" transform="translate({me[0].toFixed(1)} {me[1].toFixed(1)}) rotate({plane.hdg.toFixed(0)})" d="M0-11 7 8 0 4-7 8Z" />{/if}
    <g class="frame" transform="translate(16 {view.height - 14})"><path d="M0-5V0H{view.bar.px.toFixed(1)}V-5" /><text x={view.bar.px + 6} y="1">{view.bar.nm} NM</text></g>
    <g class="frame" transform="translate({view.bar.px + 66} {view.height - 14})"><path d="M0 0V-20M-4-14 0-22 4-14" /><text x="6" y="1">N</text></g>
  </svg>
  <figcaption>{fill(t.note, { cycle: DEPARTURE_CYCLE })}</figcaption>
</figure>

<style>
  .dep-map { margin: 0; color: var(--fg, #eef3f6); }
  svg { display: block; width: 100%; height: auto; max-height: var(--map-h, 46dvh); font: 500 13px 'IBM Plex Sans', system-ui, sans-serif; }
  text { fill: currentColor; paint-order: stroke; stroke: #0e1418; stroke-width: 4px; stroke-linejoin: round; }
  .route { fill: none; stroke: #d77bea; stroke-width: 3; stroke-linejoin: round; }
  .trace { fill: none; stroke: #58dd8d; stroke-width: 2.5; stroke-linejoin: round; }
  .runway { stroke: currentColor; stroke-width: 6; }
  .rw, .name { font-weight: 600; } .limit { fill: #a9b6bf; font-size: 12px; }
  .turn { fill: #0e1418; stroke: #d77bea; stroke-width: 2; }
  .fix path { fill: currentColor; } .fix circle { fill: none; stroke: currentColor; stroke-width: 1.5; }
  .fix.now path { fill: #5fd3ea; } .fix.now circle { stroke: #5fd3ea; } .fix.now .name { fill: #5fd3ea; }
  .plane { fill: #f3b04a; stroke: #0e1418; stroke-width: 1.5; }
  .frame path { fill: none; stroke: #a9b6bf; stroke-width: 1.5; } .frame text { fill: #a9b6bf; font-size: 12px; }
  figcaption { color: var(--muted, #a9b6bf); font-size: 12px; }
</style>
