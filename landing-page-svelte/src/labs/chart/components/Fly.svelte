<script>
  // The graded flights: the plan, the flying with a heading and an altitude, what happens on the way, and the grade.
  import { onDestroy, tick, untrack } from 'svelte';
  import { CIVIL, FLIGHTS, SIGHT_NM, SIGHTS } from '../content/flights.js';
  import { advance, around, divert, gradeOf, pending, review, takeOff, warning } from '../lib/flight.js';
  import { milesBetween, NM } from '../lib/geo.js';
  import { bearing, deg3, navlog, norm, ROSE, turnTo, VAR } from '../lib/plotter.js';
  import { saveFlight } from '../lib/progress.js';
  import { feet, hhmm } from '../lib/rounds.js';
  import { board, lay, study } from '../lib/store.svelte.js';
  import { ZONES } from '../data/airspace.js';
  import { zonesOver } from '../lib/airspace.js';
  import Log from './Log.svelte';
  import Sights from './Sights.svelte';
  /** @typedef {import('../lib/geo.js').Metres} Metres */
  /** @typedef {import('../content/flights.js').Flight} Flight */
  /** @type {{ t: any, lang: 'es'|'en', fly: (v: number[]) => void, frame: (points: Metres[]) => void, chase: (on?: boolean) => void, terrain: any, ask?: string|null }} */
  let { t, lang, fly, frame, chase, terrain, ask = null } = $props();
  const f = $derived(t.flights), SPEEDS = [15, 30, 60], PATTERN = 4, one = (/** @type {number} */ v) => v.toFixed(1).replace('.', lang === 'es' ? ',' : '.');
  let flight = $state.raw(/** @type {Flight|null} */ (null)), phase = $state(/** @type {'brief'|'plan'|'ready'|'fly'|'end'} */ ('brief')), n = $state(0), order = $state.raw(/** @type {number[]} */ ([])), answer = $state(-1), log = $state.raw(/** @type {import('../content/lessons.js').Row[]} */ ([]));
  // The flight itself is a plain object; `beat` says that it has moved.
  let s = /** @type {import('../lib/flight.js').State|null} */ (null), beat = $state(0), playing = $state(false), speed = $state(15), space = $state(false), raf = 0, title = $state(/** @type {HTMLElement|undefined} */ (undefined));
  let event = $state.raw(/** @type {import('../content/flights.js').Event|null} */ (null)), quiz = $state.raw(/** @type {ReturnType<NonNullable<import('../content/flights.js').Event['make']>>|null} */ (null)), reply = $state(/** @type {{ ok: boolean, text: string }|null} */ (null)), course = /** @type {Metres|null} */ (null), result = $state.raw(/** @type {{ grade: string, rows: import('../lib/flight.js').Row[], end: string }|null} */ (null));
  const see = $derived.by(() => { void beat; return s && flight ? { t: s.t, eta: s.eta, hdg: s.want.hdg, alt: s.want.alt, high: s.alt, floor: zonesOver(s.at).find((z) => z.cls === 'B')?.floor ?? 0, warn: phase === 'fly' ? warning(flight, s, height()) : '', sights: flight.hidden ? around(s, SIGHTS, SIGHT_NM) : [] } : null; });
  const height = () => terrain?.height ?? null, question = $derived(phase === 'plan' ? flight?.plan[n] ?? null : null), next = $derived(FLIGHTS[FLIGHTS.findIndex((x) => x === flight) + 1]);
  const top = () => tick().then(() => title?.closest('.card')?.scrollTo(0, 0)), mix = (/** @type {number} */ k) => Array.from({ length: k }, (_, i) => i).sort(() => Math.random() - 0.5);

  /** Names on the board: a diversion changes them. */
  let names = /** @type {Flight['names']} */ ([]), bank = 0;
  /** The class B at the altitude of the aeroplane, or at the one it is going to: only what it would enter. */
  const blocks = () => (space && s ? { zones: ZONES.filter((z) => z.cls === 'B' && z.floor <= Math.max(s?.alt ?? 0, s?.want.alt ?? 0) && z.top >= Math.min(s?.alt ?? 0, s?.want.alt ?? 0)).map((z) => z.id) } : { zones: undefined });
  /** What the board draws: the route, its places and the class B. */
  function draw() {
    if (!flight || !s) return; const hide = flight.hidden && phase !== 'end', legs = s.legs, back = phase === 'end';
    board.show = { bare: true, ...blocks(), winds: [{ ...flight.forecast, name: 'forecast' }, ...(back && flight.real !== flight.forecast && !flight.hidden ? [{ ...flight.real, name: /** @type {const} */ ('real') }] : [])], rings: flight.hidden ? [legs[legs.length - 1]] : legs.filter((_, i) => i === 0 || i === legs.length - 1), ...(course && hide && far(course, legs[1]) ? { rose: course } : {}), lines: flight.hidden ? (course && hide ? [{ a: course, b: legs[1], kind: /** @type {const} */ ('route') }] : []) : legs.slice(1).map((b, i) => ({ a: legs[i], b, kind: /** @type {const} */ ('route') })), labels: back && names === flight.names && names.length > 2 ? [names[0], names[names.length - 1]] : names };
    if (hide) { board.me = null; board.track = []; } else { board.me = back ? null : { at: s.at, hdg: s.hdg }; board.track = [...s.track, ...(back ? [s.at, ...(s.end === 'there' ? [legs[legs.length - 1]] : [])] : [])]; }
    board.alt = s.alt;
  }
  /** A rose near its destination would cover it. */
  const far = (/** @type {Metres} */ a, /** @type {Metres} */ b) => milesBetween(a, b) * NM > ROSE / 0.7;
  function open(/** @type {Flight} */ x) {
    stop(); flight = x; names = x.names; bank = 0; lay(); phase = 'brief'; n = 0; answer = -1; log = x.log; event = quiz = reply = result = course = null; space = false; s = takeOff(x, x.starts ? x.starts[Math.floor(Math.random() * x.starts.length)] : undefined); beat++; draw(); board.me = null;
    if (x.hidden) fly([20, 12, 62, 0, 84]); else frame([...x.legs]); title?.focus({ preventScroll: true }); top();
  }
  function plan(/** @type {number} */ to) { if (!flight) return; if (to >= flight.plan.length) { phase = 'ready'; draw(); if (!flight.hidden) chase(); } else { phase = 'plan'; n = to; answer = -1; order = mix(flight.plan[to].pick.length); } top(); }
  function choose(/** @type {number} */ i) {
    if (answer >= 0 || !flight || !s) return; answer = i;
    if (question) { if (i) s.faults.plan = (s.faults.plan ?? 0) + 1; const add = question.log ?? []; log = [...log.filter((r) => !add.some((a) => a.key === r.key)), ...add]; return; }
    if (quiz) { if (i) s.faults.update = 1; s.eta = s.t + quiz.min; beat++; reply = { ok: !i, text: quiz.why[lang] }; }
  }

  // ---- Flying ----
  const stop = () => { cancelAnimationFrame(raf); raf = 0; playing = false; };
  function run() {
    if (!s || !flight || event || phase === 'end') return; phase = 'fly'; playing = true; let last = performance.now();
    const step = (/** @type {number} */ now) => {
      if (!s || !flight || !playing) return; const dt = Math.min(0.1, Math.max(0, now - last) / 1000); last = now;
      advance(flight, s, (dt * speed) / 60, height()); show();
      if (s.end) finish(); else if (pending(flight, s)) stopFor(); else raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  /** The aeroplane on the board, without building the rest again. */
  function show() { if (!s || !flight) return; beat++; board.alt = s.alt; if (flight.hidden) return; bank += (Math.max(-22, Math.min(22, turnTo(s.hdg, s.want.hdg + VAR))) - bank) * 0.18; board.me = { at: s.at, hdg: s.hdg, bank }; if (board.track.length !== s.track.length) board.track = [...s.track]; if (space) { const now = blocks(); if (String(now.zones) !== String(board.show.zones)) board.show = { ...board.show, ...now }; } }
  function stopFor() {
    stop(); if (!flight || !s) return; event = flight.events[s.fired]; reply = null; answer = -1; quiz = event.make?.(s) ?? null; if (quiz) order = mix(quiz.pick.length); board.marks = [];
    board.tap = event.kind === 'pick' ? null : tapped; if (event.kind === 'divert') { board.follow = false; board.show = { ...board.show, rings: CIVIL.map((a) => a.at), labels: CIVIL.map((a) => ({ at: a.at, text: { es: a.code, en: a.code }, left: a.at[0] < 12000 })) }; frame([...CIVIL.map((a) => a.at)]); } top();
  }
  function tapped(/** @type {Metres} */ at) {
    if (!event || !s || !flight) return; board.tap = null;
    if (event.kind === 'fix') {
      const nm = milesBetween(at, s.at), ok = nm <= 2; s.fixes.push({ at, real: s.at, nm }); board.marks = ok ? [{ at, good: true }] : [{ at, good: false }, { at: s.at, good: true }]; s.legT = s.t;
      // From a known position the course is drawn again, with the rose on it.
      const to = s.legs[1], [e, k] = s.at; course = s.at; draw(); const rose = far(s.at, to); frame([at, to, s.at, ...(rose ? /** @type {Metres[]} */ ([[e - ROSE, k - ROSE], [e + ROSE, k + ROSE]]) : /** @type {Metres[]} */ ([[to[0] - 7000, to[1] - 7000], [to[0] + 7000, to[1] + 7000]]))]); if (s.fixes.length === 1) s.eta = s.t + navlog({ from: s.at, to, tas: flight.tas, wdir: flight.real.dir, wspd: flight.real.kt, gph: 1 }).min + PATTERN; reply = { ok, text: `${ok ? f.fixGood(one(nm)) : f.fixBad(one(nm))} ${rose ? '' : f.tcIs(deg3(bearing(s.at, to)))}` };
    } else if (event.to) {
      const near = CIVIL.reduce((a, b) => (milesBetween(a.at, at) < milesBetween(b.at, at) ? a : b)), ok = near === event.to && milesBetween(near.at, at) < 3; if (!ok) s.faults.divert = 1; divert(s, event.to.at); names = event.names ?? names; log = log.filter((r) => ['wind', 'tas', 'var', 'alt'].includes(r.key)); draw();
      board.marks = ok ? [{ at: event.to.at, good: true }] : [{ at, good: false }, { at: event.to.at, good: true }]; reply = { ok, text: `${ok ? '' : `${f.divertBad} `}${event.why?.[lang] ?? ''}` };
    }
    beat++; top();
    if (event.to) frame([s.at, event.to.at, at]);
  }
  function resume() { if (!s || !flight) return; s.fired++; event = quiz = reply = null; answer = -1; if (pending(flight, s)) { stopFor(); return; } if (!flight.hidden) { board.marks = []; chase(); } beat++; top(); }
  function turn(/** @type {number} */ d) { if (!s) return; s.want.hdg = norm(s.want.hdg + d); beat++; }
  function climb(/** @type {number} */ d) { if (!s) return; s.want.alt = Math.min(9500, Math.max(500, s.want.alt + d)); beat++; if (space) board.show = { ...board.show, ...blocks() }; }
  function finish() {
    if (!flight || !s) return; stop(); phase = 'end'; event = quiz = null; space = false; board.follow = false; const grade = gradeOf(flight, s); result = { grade, rows: review(flight, s), end: s.end }; study.progress = saveFlight($state.snapshot(study.progress), flight.id, grade);
    draw(); board.marks = [...s.fixes.map((x) => ({ at: x.at, good: x.nm <= 2 })), ...(s.end === 'ground' ? [{ at: s.at, good: false }] : [])]; frame([...(flight.hidden ? [s.legs[1]] : s.legs), ...names.map((x) => x.at), ...s.track, ...s.fixes.map((x) => x.at)]); top();
  }
  export function leave() { stop(); flight = null; s = null; event = quiz = null; board.tap = null; lay(); fly([4, 5, 92, 0, 52]); }
  onDestroy(() => { stop(); board.tap = null; lay(); });
  const first = FLIGHTS.find((x) => x.id === untrack(() => ask)); if (first) queueMicrotask(() => open(first));
  if (new URLSearchParams(location.search).has('debug')) /** @type {any} */ (window).__flight = { state: () => s, aim: () => { if (s && flight) { const to = s.legs[s.leg + 1]; s.want.hdg = Math.round(navlog({ from: s.at, to, tas: flight.tas, wdir: flight.real.dir, wspd: flight.real.kt, gph: 1 }).mh); s.want.alt = flight.alt; } }, bearing };
</script>

{#snippet knob(/** @type {string} */ label, /** @type {string} */ value, /** @type {number[]} */ by, /** @type {(d: number) => void} */ act, /** @type {string} */ unit, /** @type {string} */ now)}
  <div class="knob" role="group" aria-label={label}><p>{label}{#if now}<small>{f.now} {now}</small>{/if}</p><div>{#each by as d (d)}{#if d === by[2]}<output aria-live="polite">{value}</output>{/if}<button type="button" onclick={() => act(d)} aria-label={f.add(d, unit)}>{d > 0 ? '+' : '−'}{Math.abs(d)}</button>{/each}</div></div>
{/snippet}
{#snippet steer()}
  {#if see}{@render knob(f.heading, deg3(see.hdg), [-10, -1, 1, 10], turn, f.deg, '')}{#if !flight?.hidden}{@render knob(f.level, feet(see.alt)[lang], [-500, -100, 100, 500], climb, f.ft, Math.abs(see.high - see.alt) > 50 ? feet(Math.round(see.high / 50) * 50)[lang] : '')}{/if}{/if}
{/snippet}
{#snippet options(/** @type {import('../content/flights.js').Question} */ q)}<div class="options">{#each order as i (i)}<button type="button" class:good={answer >= 0 && i === 0} class:bad={answer === i && i > 0} disabled={answer >= 0} onclick={() => choose(i)}>{q.pick[i][lang]}</button>{/each}</div>{/snippet}

{#if !flight}
  <h2>{f.title}</h2><p class="note">{f.intro}</p>
  <ol>{#each FLIGHTS as x, i (x.id)}{@const g = study.progress.flights[x.id]}<li><button type="button" class="pick" onclick={() => open(x)}><b><i class="num {g ?? ''}">{g ?? i + 1}</i>{x.name[lang]}</b><span>{x.about[lang]}</span>{#if g}<em>{f.best(g)}</em>{/if}</button></li>{/each}</ol>
{:else}
  <p class="note head" bind:this={title} tabindex="-1">{flight.name[lang]}{#if question} · {f.planStep(n + 1, flight.plan.length)}{/if}</p>
  {#if phase === 'brief'}
    <p class="say">{flight.brief[lang]}</p><p class="note">{flight.tip[lang]}</p><Log {t} {lang} rows={log} />
    <div class="row"><button type="button" class="main" onclick={() => plan(0)}>{f.start}</button><button type="button" onclick={leave}>{f.leave}</button></div>
  {:else if question}
    <p class="say" aria-live="polite">{question.ask[lang]}</p><Log {t} {lang} rows={log} fresh={answer >= 0} />{@render options(question)}
    {#if answer >= 0}<p class="why" class:no={answer > 0} role="status"><b>{answer ? t.wrong : t.right}</b> {question.why[lang]}</p>{/if}
    <div class="row"><button type="button" class="main" disabled={answer < 0} onclick={() => plan(n + 1)}>{f.next}</button><button type="button" onclick={leave}>{f.leave}</button></div>
  {:else if phase === 'ready'}
    <p class="say">{flight.hidden ? flight.tip[lang] : f.ready(feet(flight.start)[lang])}</p>{#if flight.hidden && see}<Sights t={f} list={see.sights} far={SIGHT_NM} />{:else}{@render steer()}{/if}<div class="row"><button type="button" class="main" onclick={run}>{f.go}</button><button type="button" onclick={leave}>{f.leave}</button></div><Log {t} {lang} rows={log} />
  {:else if phase === 'fly' && see}
    <p class="clock"><span>{f.time} <b>{hhmm(see.t)}</b></span>{#if see.eta}<span>{f.eta} <b>{hhmm(see.eta)}</b></span>{/if}</p>
    {#if event}
      <p class="say" aria-live="assertive">{(quiz?.ask ?? event.say)?.[lang]}</p>
      {#if event.kind === 'fix'}<Sights t={f} list={see.sights} far={SIGHT_NM} />{#if !reply}<p class="note">{f.heading}: <b>{deg3(see.hdg)}</b>. {f.tapFirst}</p>{/if}{:else if event.kind === 'divert' && !reply}<p class="note">{f.tapFirst}</p>{/if}
      {#if quiz}{@render options(quiz)}{/if}
      {#if reply}<p class="why" class:no={!reply.ok} role="status"><b>{reply.ok ? t.right : t.wrong}</b> {reply.text}</p>{#if event.kind === 'fix' || (quiz && flight.events.some((e) => e.kind === 'divert'))}{@render steer()}<Log {t} {lang} rows={log.filter((r) => ['wind', 'var', 'tas'].includes(r.key))} />{/if}<div class="row"><button type="button" class="main" onclick={() => { resume(); if (!event) run(); }}>{f.resume}</button></div>{/if}
    {:else}
      {#if see.warn}<p class="why no" class:in={see.warn === 'in'} role="alert">{see.warn === 'in' ? f.inside(feet(see.floor)[lang]) : f.warn[see.warn]}</p>{/if}
      {@render steer()}
      <div class="row"><button type="button" class="main" onclick={() => (playing ? stop() : run())}>{playing ? `❚❚ ${f.pause}` : `▶ ${f.play}`}</button><button type="button" aria-label={`${f.speed}: ×${speed}`} title={f.speed} onclick={() => { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; }}>×{speed}</button>{#if !flight.clear}<button type="button" aria-pressed={space} onclick={() => { space = !space; board.show = { ...board.show, ...blocks() }; }}>{f.space}</button>{/if}</div>
      {#if flight.hidden}<Sights t={f} list={see.sights} far={SIGHT_NM} />{/if}
      <Log {t} {lang} rows={log} /><div class="row"><button type="button" onclick={leave}>{f.stop}</button></div>
    {/if}
  {:else if result}
    <div class="grade"><i class={result.grade} role="img" aria-label={`${f.grade} ${result.grade}`}>{result.grade}</i><div><h2>{f.end[result.end]}</h2><p class="note">{f.saved}</p></div></div>
    <ul>{#each result.rows as r (r.key)}<li class:off={!r.ok}><b aria-hidden="true">{r.ok ? '✓' : '✗'}</b>{f.rows[r.key](r.ok, r.value)}</li>{/each}</ul>
    <p>{result.end === 'there' || flight.hidden || !flight.clear ? flight.after[lang] : f.tryAgain}</p>
    <div class="row">{#if next && (result.grade === 'A' || result.grade === 'B')}<button type="button" class="main" onclick={() => open(next)}>{f.nextFlight}</button><button type="button" onclick={() => flight && open(flight)}>{f.again}</button>{:else}<button type="button" class="main" onclick={() => flight && open(flight)}>{f.again}</button>{/if}<button type="button" onclick={leave}>{f.leave}</button></div>
  {/if}
{/if}

<style>
  ol, ul { list-style: none; margin: 0 0 10px; padding: 0; display: grid; gap: 8px; } ul { gap: 5px; } li.off { color: var(--amber); } ul b { display: inline-block; width: 22px; color: var(--green); } .off b { color: var(--amber); }
  .pick { display: block; width: 100%; padding: 11px 12px; text-align: left; } .pick b { display: flex; align-items: center; gap: 9px; font-size: 15px; } .pick span { display: block; margin-top: 3px; color: var(--muted); font-weight: 400; } .pick em { color: var(--green); font-style: normal; font-size: 13px; }
  .num { flex: none; display: grid; place-items: center; width: 24px; height: 24px; border: 1px solid #ffffff55; border-radius: 50%; font: 600 13px/1 'IBM Plex Sans', sans-serif; }
  .A, .B { background: var(--green); border-color: var(--green); color: #06251a; } .C { background: var(--amber); border-color: var(--amber); color: #2b1b00; } .D { background: var(--red); border-color: var(--red); color: #330800; }
  .head { margin-bottom: 6px; outline: none; } .say { font-size: 16px; } .options { display: grid; gap: 6px; margin-bottom: 10px; } .options button { text-align: left; } .options button:disabled { opacity: .6; } .options .good { opacity: 1 !important; background: #1c6b45; border-color: var(--green); } .options .bad { opacity: 1 !important; border-color: var(--red); color: var(--red); }
  .why { padding: 9px 12px; border-left: 3px solid var(--green); border-radius: 0 8px 8px 0; background: #58dd8d1c; } .why.no { border-color: var(--amber); background: #f3b04a1c; } .why.in { border-color: var(--red); background: #ff8d8026; }
  .clock { display: flex; gap: 18px; color: var(--muted); font-size: 14px; } .clock b { color: var(--fg); font-size: 18px; font-variant-numeric: tabular-nums; }
  .knob { margin: 0 0 9px; } .knob p { display: flex; justify-content: space-between; margin: 0 0 3px; color: var(--muted); font-size: 14px; } .knob small { color: var(--amber); font-size: 13px; } .knob div { display: flex; align-items: center; gap: 5px; } .knob button { flex: none; width: 50px; padding: 0 !important; font-variant-numeric: tabular-nums; } output { flex: 1; text-align: center; white-space: nowrap; font: 700 19px/1.2 'IBM Plex Sans', sans-serif; font-variant-numeric: tabular-nums; }
  .grade { display: flex; align-items: center; gap: 14px; margin-bottom: 12px; } .grade p { margin: 0; } .grade h2 { margin-bottom: 3px; } .grade > i { flex: none; display: grid; place-items: center; width: 68px; height: 68px; border-radius: 50%; font: 700 38px/1 'IBM Plex Sans', sans-serif; animation: stamp .3s ease-out; } @keyframes stamp { from { opacity: 0; transform: scale(1.5); } }
  @media (max-width: 350px), (max-height: 460px) and (orientation: landscape) { .knob button { width: 44px; } output { font-size: 17px; } }
  @media (prefers-reduced-motion: reduce) { .grade > i { animation: none; } }
</style>
