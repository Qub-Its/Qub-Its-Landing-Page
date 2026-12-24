<script>
  // Strip above the simulator while a manoeuvre runs (phase, what to look at, live deviation against the
  // tolerance) and its debrief (grade, per-axis traces against the tolerance band, what to correct).
  import { inTol } from '../../shared/maneuvers/run.js';
  import { maneuverById, tolOf, UNITS, TIPS, ERRORS, AXES } from '../lib/maneuvers.js';
  import { mv } from '../lib/maneuver.svelte.js';
  import { PARTS } from '../content/parts.js';
  import { UI, tr } from '../i18n.js';

  /** @type {{ lang: 'es'|'en', onstart: (id: string, mode: 'demo'|'fly') => void, onclose: () => void, onlist: () => void }} */
  let { lang, onstart, onclose, onlist } = $props();
  const t = $derived(UI[lang]);
  const man = $derived(maneuverById(mv.id ?? ''));
  const tol = $derived(tolOf(man));
  const lo = (a) => (typeof tol[a] === 'number' ? tol[a] : tol[a].lo), hi = (a) => (typeof tol[a] === 'number' ? tol[a] : tol[a].hi);
  const tolText = (a) => (lo(a) === hi(a) ? `±${hi(a)}` : `−${lo(a)}/+${hi(a)}`);
  const phase = $derived(man?.phases[mv.phase] ?? null);
  const partName = (id) => PARTS[id]?.[lang]?.title ?? PARTS[id]?.es?.title ?? id;
  // Live gauges: every axis the phase has a target for; the scored ones show their tolerance.
  const gauges = $derived(AXES.filter((a) => mv.dev[a] != null).map((a) => {
    const d = mv.dev[a], scored = mv.scored.includes(a);
    return { a, d, scored, ok: inTol(d, tol[a]), pos: Math.max(-1, Math.min(1, d / ((d < 0 ? lo(a) : hi(a)) * 2))) };
  }));
  const fmt = (v) => { const r = Math.round(v); return `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r)}`; };

  // Debrief traces: one small chart per scored axis, deviation over time with the tolerance band.
  const W = 260, H = 54;
  const charts = $derived.by(() => {
    const r = mv.result;
    if (!r) return [];
    const T = Math.max(1, r.time);
    return Object.keys(r.axes).map((a) => {
      const rows = r.samples.filter((x) => x.dev[a] != null);
      const span = Math.max(lo(a) * 2, hi(a) * 2, ...rows.map((x) => Math.abs(x.dev[a])));
      const y = (v) => H / 2 - (v / span) * (H / 2 - 2);
      // break the line where the axis has no target (a gap of more than two samples)
      let d = '', last = -9;
      for (const x of rows) { d += `${x.T - last > 0.5 ? 'M' : 'L'}${((x.T / T) * W).toFixed(1)} ${y(x.dev[a]).toFixed(1)}`; last = x.T; }
      const scoredSpans = [];
      let from = null, prev = 0;
      for (const x of r.samples) {
        const on = x.scored.includes(a);
        if (on && from == null) from = x.T;
        if (!on && from != null) { scoredSpans.push([from, prev]); from = null; }
        prev = x.T;
      }
      if (from != null) scoredSpans.push([from, prev]);
      return { a, d, band: { y: y(hi(a)), h: y(-lo(a)) - y(hi(a)) }, spans: scoredSpans.map(([p, q]) => ({ x: (p / T) * W, w: Math.max(1, ((q - p) / T) * W) })), ...r.axes[a] };
    });
  });
</script>

{#if man}
  <div class="taskbar manbar" role="region" aria-label={t.maneuvers}>
    <div class="tb-head">
      <span class="lvl">{t.maneuvers} · {tr(man.name, lang)} · {mv.mode === 'demo' ? t.manDemoTag : t.manFlyTag}</span>
      <span class="tb-links">
        {#if mv.status === 'running'}
          <button type="button" class="linkbtn" aria-pressed={mv.scanAid} onclick={() => (mv.scanAid = !mv.scanAid)}>{mv.scanAid ? t.manScanOff : t.manScanOn}</button>
        {/if}
        <button type="button" class="linkbtn" onclick={onclose}>{t.manExit}</button>
      </span>
    </div>

    {#if mv.status === 'running' && phase}
        <div class="man-phase"><span class="step">{mv.phase + 1}/{man.phases.length}</span> {tr(phase.say, lang)}</div>
        <div class="gauges">
          {#each gauges as g (g.a)}
            <div class="gauge" class:bad={g.scored && !g.ok} class:free={!g.scored}>
              <span class="gk">{t.axis[g.a]}</span>
              <span class="track" aria-hidden="true"><i class="band"></i><i class="dot" style="left:{50 + g.pos * 50}%"></i></span>
              <span class="gv">{fmt(g.d)} {UNITS[g.a]}</span>
            </div>
          {/each}
        </div>
        {#if mv.scanAid && mv.scanPart}<div class="note scan">{t.manLook} <b>{partName(mv.scanPart)}</b></div>{/if}
      {#if mv.mode === 'demo'}<div class="note">{t.manDemoNote}</div>{/if}
    {:else if mv.status === 'done' && mv.result}
      {@const r = mv.result}
      <div class="debrief" role="status">
        {#if mv.mode === 'fly'}
          <div class="verdict"><span class="grade big g{r.grade}">{r.grade}</span>
            <div><b>{r.complete ? t.manGrade[r.grade] : t.manIncomplete}</b>
              <span class="note">{r.pct != null && !man.gradeBy ? t.manPct(r.pct) : man.id === 'stall' && r.complete ? t.manLost(r.lost) : ''}</span></div></div>
        {:else}
          <div class="note"><b>{t.manDemoDone}</b></div>
        {/if}
        {#if charts.length}
          <div class="charts">
            {#each charts as c (c.a)}
              <figure>
                <figcaption><span>{t.axis[c.a]} <span class="note">{tolText(c.a)} {UNITS[c.a]}</span></span><span class:warn={c.pct < 75}>{c.pct}%</span></figcaption>
                <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" role="img" aria-label={t.manChart(t.axis[c.a], c.pct, fmt(c.worst), UNITS[c.a])}>
                  {#each c.spans as s}<rect x={s.x} y="0" width={s.w} height={H} class="scored" />{/each}
                  <rect x="0" y={c.band.y} width={W} height={c.band.h} class="tol" />
                  <line x1="0" x2={W} y1={H / 2} y2={H / 2} class="zero" />
                  <path d={c.d} class="trace" />
                </svg>
              </figure>
            {/each}
          </div>
          <p class="note">{t.manChartNote}</p>
        {/if}
        {#if mv.mode === 'fly'}
          {#each r.errors as e}<p class="tip bad">{tr(ERRORS[e], lang)}</p>{/each}
          {#each r.tips.slice(0, 2) as tip}<p class="tip">{tr(TIPS[tip.axis][tip.dir], lang)}</p>{/each}
          {#if r.complete && !r.tips.length && !r.errors.length}<p class="tip good">{t.manClean}</p>{/if}
        {/if}
        <div class="actions">
          <button type="button" class="btn primary" onclick={() => onstart(man.id, 'fly')}>{mv.mode === 'demo' ? t.manFly : t.manRetry}</button>
          <button type="button" class="btn" onclick={() => onstart(man.id, 'demo')}>{t.manDemo}</button>
          <button type="button" class="btn ghost" onclick={onlist}>{t.manOthers}</button>
        </div>
      </div>
    {/if}
  </div>
{/if}
