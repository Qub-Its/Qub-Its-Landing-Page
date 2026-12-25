<script>
  // In flight: the next instruction, three figures with their targets, and the chart.
  import DepartureMap from './DepartureMap.svelte';
  import { course3, height, instruction, num, TEXT } from './i18n.js';

  /** @type {{ dep: import('../world/departures.js').Departure, lang: 'es'|'en', guide: import('../flight/route.js').Guide, now: { onGround: boolean, ias: number, alt: number, vs: number, track: number },
   *   plane: { x: number, y: number, hdg: number }, trace: { x: number, y: number }[], line: { x: number, y: number }[]|null, demo?: boolean, open: boolean, ontoggle: () => void }} */
  let { dep, lang, guide, now, plane, trace, line, demo = false, open, ontoggle } = $props();
  const t = $derived(TEXT[lang]), what = $derived(instruction({ dep, guide }, now, lang)), off = $derived(Math.abs(guide.crossM) / 1852);
  // The limit to respect next: a floor that is not reached yet, or the ceiling.
  const limit = $derived(guide.minFt && now.alt < guide.minFt ? `≥ ${height(guide.minFt, lang)}` : `${t.max} ${height(guide.maxFt, lang)}`);
</script>

<aside class="dep-bar" class:open>
  <header><strong>{dep.name}{#if demo}<small>{t.demoOn}</small>{/if}</strong><button type="button" aria-expanded={open} onclick={(e) => { ontoggle(); e.currentTarget.blur(); }}>{t.map}</button></header>
  <p class="what" aria-live="polite">{what}</p>
  <dl>
    <div><dt>{t.course}</dt><dd>{course3(now.track, dep.runway)}°<i class:near={guide.turning}>→ {course3(guide.targetTrack, dep.runway)}°</i></dd></div>
    <div><dt>{t.altitude}</dt><dd>{num(now.alt, lang)}<i>{limit}</i></dd></div>
    <div><dt>{t.speed}</dt><dd>{num(now.ias, lang)}<i class:near={now.ias > guide.maxKt}>{t.max} {guide.maxKt} kt</i></dd></div>
  </dl>
  {#if guide.leg > 0}<p class="off" class:near={off > 0.5}>{off < 0.1 ? t.onRoute : `${t.offRoute}: ${num(off, lang, 1)} NM ${guide.crossM > 0 ? t.right : t.left}`}</p>{/if}
  {#if open}<DepartureMap {dep} {lang} {plane} {trace} {line} leg={guide.leg} size={300} />{/if}
</aside>

<style>
  .dep-bar { position: absolute; left: max(12px, env(safe-area-inset-left)); top: max(12px, env(safe-area-inset-top)); width: 296px; padding: 8px 12px 10px; background: #0b0f12d9; border: 1px solid var(--line); border-radius: 10px; font-size: 14px; --map-h: calc(100dvh - 370px); }
  header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  small { display: block; font-weight: 400; font-size: 12px; color: var(--cyan); }
  button { min-height: 32px; padding: 3px 12px; color: var(--fg); background: #ffffff14; border: 1px solid #ffffff40; border-radius: 8px; font: inherit; cursor: pointer; }
  button[aria-expanded='true'] { border-color: var(--cyan); color: var(--cyan); }
  .what { margin: 6px 0; font-size: 18px; font-weight: 600; line-height: 1.3; min-height: 2.6em; display: flex; align-items: center; }
  dl { display: grid; grid-template-columns: repeat(3, auto); gap: 8px; margin: 0; } dt { color: var(--muted); font-size: 12px; }
  dd { margin: 0; font: 700 16px/1.3 'B612 Mono', ui-monospace, monospace; } dd i { display: block; font: 500 12px/1.4 'IBM Plex Sans', system-ui, sans-serif; color: var(--muted); white-space: nowrap; }
  .off { margin: 6px 0 4px; color: var(--green); } .near, dd i.near { color: var(--amber); }
  @media (max-width: 900px), (max-height: 560px) {
    .dep-bar { width: 230px; padding: 6px 10px; --map-h: calc(100dvh - 190px); } .what { font-size: 15px; margin: 2px 0; min-height: 0; } dl { gap: 6px; } dd { font-size: 13px; } dd i { font-size: 11px; } .off { margin: 2px 0; font-size: 12px; }
    .open dl, .open .off { display: none; }
  }
  /* On a low window the readouts are in the corner. */
  @media (max-height: 460px) { .dep-bar { top: 66px; --map-h: calc(100dvh - 206px); } }
  @media (max-width: 760px) and (orientation: portrait) { .dep-bar { left: 8px; right: 8px; width: auto; top: calc(max(12px, env(safe-area-inset-top)) + 118px); --map-h: 32dvh; } }
</style>
