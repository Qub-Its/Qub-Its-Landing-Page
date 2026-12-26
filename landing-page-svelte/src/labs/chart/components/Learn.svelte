<script>
  // Lessons: one step at a time over the live board.
  import { onDestroy, tick, untrack } from 'svelte';
  import { CRUISE, LESSONS, tapOk } from '../content/lessons.js';
  import { isRight, makeRound, RULES } from '../lib/rounds.js';
  import { saveLesson } from '../lib/progress.js';
  import { board, lay, study } from '../lib/store.svelte.js';
  import { arrowsOf, deg3 } from '../lib/plotter.js';
  import Altitude from './Altitude.svelte';
  import Clock from './Clock.svelte';
  import Cut from './Cut.svelte';
  import Dial from './Dial.svelte';
  import Log from './Log.svelte';
  /** @typedef {import('../lib/geo.js').Metres} Metres */
  /** @type {{ t: any, lang: 'es'|'en', fly: (v: number[]) => void, find: (at: Metres, dist?: number) => void, frame: (points: Metres[]) => void, flat: boolean, terrain: any, side: boolean, ask?: string|null, onflights: () => void }} */
  let { t, lang, fly, find, frame, flat, terrain, side, ask = null, onflights } = $props();
  let lesson = $state.raw(/** @type {import('../content/lessons.js').Lesson|null} */ (null)), n = $state(0), passed = $state(false), over = $state(false), helped = $state(false), note = $state(''), wrong = $state.raw(/** @type {number[]} */ ([])), order = $state.raw(/** @type {number[]} */ ([]));
  let round = $state.raw(/** @type {import('../lib/rounds.js').Question[]|null} */ (null)), q = $state(0), right = $state(0), answer = $state.raw(/** @type {number|Metres|null} */ (null)), left = $state(0), ended = $state(/** @type {''|'pass'|'fail'|'time'} */ ('')), clock = 0;
  let title = $state(/** @type {HTMLElement|undefined} */ (undefined));
  const step = $derived(lesson?.steps[n]), pending = $derived(!!step && !passed && !!(step.tap || step.pick || step.alt || step.dial || step.clock || step.round)), rule = $derived(step?.round ? RULES[step.round] : null), done = $derived(study.progress), next = $derived(LESSONS[LESSONS.findIndex((l) => l === lesson) + 1]);

  function go(/** @type {number} */ to) {
    stopClock(); n = to; passed = false; note = ''; wrong = []; round = null; ended = ''; const s = lesson?.steps[to]; if (!s) return;
    order = s.pick ? s.pick.map((_, i) => i).sort(() => Math.random() - 0.5) : [];
    lay(s.show, !!s.flat); board.alt = s.alt?.from ?? s.fixed ?? board.alt; board.dial = s.dial?.from ?? s.set ?? 0; board.clock = 0; board.tap = s.tap ? tapped : null; if (s.fit) frame(s.fit); else fly(s.view); title?.focus({ preventScroll: true }); top();
  }
  /** The text of a new step or question is seen from its first line. */
  const top = () => tick().then(() => title?.closest('.card')?.scrollTo(0, 0));
  function begin(/** @type {import('../content/lessons.js').Lesson} */ l) { lesson = l; over = helped = false; go(0); }
  function solve() { passed = true; board.tap = null; if (step?.then) { const { labels = [], lines = [] } = board.show, { labels: l2 = [], lines: n2 = [] } = step.then; board.show = { ...board.show, ...step.then, labels: [...labels, ...l2], lines: [...lines, ...n2] }; if (step.fit) frame(step.fit); } }
  function tapped(/** @type {Metres} */ at) {
    if (!step?.tap || passed) return; const ok = tapOk(step, at);
    if (step.show?.from) board.to = at; if (step.fixed && !step.show?.plane) board.show = { ...board.show, plane: at };
    board.marks = [{ at, good: ok }]; if (ok) solve(); else note = t.notThere;
  }
  function choose(/** @type {number} */ i) { if (passed) return; if (i === 0) solve(); else { wrong = [...wrong, i]; note = t.notThat; } }
  /** The dial and the clock are answered with a button: on their way they pass over the right value. */
  function verify() { if (!step || passed) return; const ok = step.dial ? step.dial.ok(board.dial) : step.clock?.ok(board.clock); if (ok) solve(); else note = t.notYet; }
  $effect(() => { void board.dial; void board.clock; untrack(() => { if (note === t.notYet) note = ''; }); });
  const wind = $derived(!!board.show.wind);
  function demo() {
    if (!step) return; helped = true; note = '';
    if (step.tap) { const at = step.tap.demo; if (step.show?.from) board.to = at; if (step.fixed && !step.show?.plane) board.show = { ...board.show, plane: at }; board.marks = [{ at, good: true }]; if (step.show?.from) frame([step.show.from, at]); else if (!step.fit) find(at, 40000); } else if (step.alt) board.alt = step.alt.demo; else if (step.dial) board.dial = step.dial.demo; else if (step.clock) board.clock = step.clock.demo;
    solve();
  }
  $effect(() => { const s = step, a = board.alt; if (s?.alt && !untrack(() => passed) && s.alt.ok(a)) untrack(solve); });
  function finish() { over = true; stopClock(); lay(); if (lesson) study.progress = saveLesson($state.snapshot(study.progress), lesson.id, !helped); }
  export function leave() { stopClock(); lesson = null; over = false; board.tap = null; lay(); fly([4, 5, 92, 0, 52]); }

  // ---- The game at the end ----
  const stopClock = () => { clearInterval(clock); clock = 0; };
  function play() {
    if (!step?.round || !rule) return; stopClock(); round = makeRound(step.round, Math.floor(Math.random() * 1e9)); q = right = 0; ended = ''; note = ''; show();
    if (rule.seconds) { const end = Date.now() + rule.seconds * 1000; left = rule.seconds; clock = window.setInterval(() => { left = Math.max(0, Math.ceil((end - Date.now()) / 1000)); if (!left) close('time'); }, 250); }
  }
  function show() {
    const x = round?.[q]; if (!x) return; answer = null; board.marks = []; top();
    board.show = { ...step?.show, ...x.show, ...(x.plane ? { plane: x.plane.at } : {}), ...(x.look ? { rings: [x.look] } : {}) }; if (x.plane) { board.alt = x.plane.alt; fly([x.plane.at[0] / 1000, x.plane.at[1] / 1000, 52, -20, 34]); }
    if (x.box) frame(x.box); else if (x.look) fly([x.look[0] / 1000, x.look[1] / 1000, 15, 0, 78]); else if (x.near && step) fly(step.view);
    board.tap = x.near ? reply : null;
  }
  function reply(/** @type {number|Metres} */ a) {
    const x = round?.[q]; if (!x || answer !== null || ended) return; answer = a; const ok = isRight(x, a); if (ok) right++; board.tap = null;
    if (x.then) board.show = { ...board.show, ...x.then };
    if (Array.isArray(a) && (!ok || x.seen)) frame([a, /** @type {Metres} */ (x.near), ...(x.seen ?? [])]);
    if (Array.isArray(a)) board.marks = ok ? [{ at: a, good: true }] : [{ at: a, good: false }, { at: /** @type {Metres} */ (x.near), good: true }];
  }
  function onward() { if (!round) return; if (q + 1 < round.length) { q++; show(); } else close(right >= (rule?.pass ?? 0) ? 'pass' : 'fail'); }
  function close(/** @type {'pass'|'fail'|'time'} */ how) { stopClock(); board.tap = null; ended = how; if (how === 'pass') solve(); }
  onDestroy(() => { stopClock(); board.tap = null; lay(); });
  const first = LESSONS.find((l) => l.id === untrack(() => ask)); if (first) queueMicrotask(() => begin(first));
</script>

{#if !lesson}
  <h2>{t.lessons}</h2>
  <ol>{#each LESSONS as l, i (l.id)}<li><button type="button" class="lesson" onclick={() => begin(l)}><b><i class="num" class:got={done.own[l.id]}>{done.done[l.id] ? '✓' : i + 1}</i>{l.name[lang]}</b><span>{l.about[lang]}</span>{#if done.done[l.id]}<em>{done.own[l.id] ? t.done : t.doneHelped}</em>{/if}</button></li>{/each}</ol>
  <p class="note">{t.soon}</p><div class="row"><button type="button" onclick={onflights}>{t.toFlights}</button></div>
{:else if over}
  <h2>{t.finished}</h2><p>{lesson.name[lang]}</p>{#if !done.own[lesson.id]}<p class="note">{t.helped}</p>{/if}
  <div class="row">{#if next}<button type="button" class="main" onclick={() => begin(next)}>{t.nextLesson}: {next.name[lang]}</button>{:else}<button type="button" class="main" onclick={onflights}>{t.toFlights}</button>{/if}<button type="button" onclick={() => lesson && begin(lesson)}>{t.again}</button><button type="button" onclick={leave}>{t.leave}</button></div>
{:else if step}
  <p class="note head" bind:this={title} tabindex="-1">{lesson.name[lang]} · {t.step(n + 1, lesson.steps.length)}</p>
  <div class="bar" aria-hidden="true">{#each lesson.steps as _, i (i)}<i class:on={i < n || (i === n && !pending)} class:here={i === n}></i>{/each}</div>
  {#if round && !ended}
    {@const x = round[q]}
    <p class="note game"><span>{t.question(q + 1, round.length)}</span><span>{t.rights(right)}</span>{#if rule?.seconds}<b class:late={left <= 20} role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b>{/if}</p>
    <p class="say" aria-live="polite">{x.ask[lang]}</p>
    {#if x.log}<Log {t} {lang} rows={x.log} />{/if}
    {#if side}<Cut {t} {lang} {terrain} inside />{/if}
    {#if x.options}<div class="options">{#each x.options as o, i (o.es)}<button type="button" class:good={answer !== null && i === x.right} class:bad={answer === i && i !== x.right} disabled={answer !== null} onclick={() => reply(i)}>{o[lang]}</button>{/each}</div>{/if}
    {#if answer !== null}<p class="why" class:no={!isRight(x, answer)} role="status"><b>{isRight(x, answer) ? t.right : t.wrong}</b> {x.why[lang]}</p><div class="row"><button type="button" class="main" onclick={onward}>{q + 1 < round.length ? t.nextQuestion : t.result}</button></div>{/if}
  {:else}
    <p class="say" aria-live="polite">{((flat && step.sayFlat) || step.say)[lang]}</p>
    {#if step.dial}<Dial {t} label={wind ? t.heading : t.course} range={step.dial.range} locked={passed} />{/if}
    {#if wind}<ul class="key">{#each arrowsOf(board.show, board.dial) as a (a.kind)}{#if a.kind !== 'route'}<li class={a.kind}><i></i>{t.legend[a.kind]}{a.kind === 'heading' && !step.dial ? ` (${deg3(board.dial)})` : ''}</li>{/if}{/each}</ul>{/if}
    {#if step.clock}<Clock {t} max={step.clock.max} locked={passed} />{/if}
    {#if step.log}<Log {t} {lang} rows={step.log.filter((r) => passed || !r.after)} fresh={passed && step.log.some((r) => r.after)} />{/if}
    {#if step.pick}<div class="options">{#each order as i (i)}<button type="button" class:good={passed && i === 0} class:bad={wrong.includes(i)} disabled={passed || wrong.includes(i)} onclick={() => choose(i)}>{step.pick[i][lang]}</button>{/each}</div>{/if}
    {#if step.alt}<Altitude {t} {lang} max={6000} />{/if}
    {#if side}<Cut {t} {lang} {terrain} inside />{/if}
    {#if step.round}
      {#if ended}<p class="why" class:no={ended !== 'pass'} role="status"><b>{t.score(right, rule?.n ?? 0)}</b> {t.ended[ended]}</p>{/if}
      {#if ended !== 'pass'}<div class="row"><button type="button" class="main" onclick={play}>{ended ? t.retry : t.play}</button></div>{/if}
    {:else if passed && step.why}<p class="why" role="status"><b>{t.right}</b> {step.why[lang]}</p>
    {:else if note}<p class="why no" role="status">{note}{step.hint ? ` ${step.hint[lang]}` : ''}</p>{/if}
    <div class="row">
      {#if passed || !(step.round || step.dial || step.clock)}<button type="button" class="main" disabled={pending} onclick={() => (n + 1 < (lesson?.steps.length ?? 0) ? go(n + 1) : finish())}>{n + 1 < lesson.steps.length ? t.next : t.finish}</button>{/if}
      {#if pending && (step.dial || step.clock)}<button type="button" class="main" onclick={verify}>{t.check}</button>{/if}
      {#if pending && !step.round}<button type="button" onclick={demo}>{t.demo}</button>{/if}
      {#if n > 0}<button type="button" onclick={() => go(n - 1)}>{t.prev}</button>{/if}
      <button type="button" onclick={leave}>{t.leave}</button>
    </div>
  {/if}
{/if}

<style>
  ol { list-style: none; margin: 0 0 10px; padding: 0; display: grid; gap: 8px; }
  .lesson { display: block; width: 100%; padding: 11px 12px; text-align: left; } .lesson b { display: flex; align-items: center; gap: 9px; font-size: 15px; } .lesson span { display: block; margin-top: 3px; color: var(--muted); font-weight: 400; } .lesson em { color: var(--green); font-style: normal; font-size: 13px; }
  .num { flex: none; display: grid; place-items: center; width: 24px; height: 24px; border: 1px solid #ffffff55; border-radius: 50%; font: 600 13px/1 'IBM Plex Sans', sans-serif; } .num.got { background: var(--green); border-color: var(--green); color: #06251a; }
  .head { margin-bottom: 6px; outline: none; } .bar { display: flex; gap: 4px; margin-bottom: 12px; } .bar i { flex: 1; height: 4px; border-radius: 2px; background: #ffffff26; transition: background .3s; } .bar .here { background: #ffffff70; } .bar .on { background: var(--cyan); }
  .say { font-size: 16px; } .options { display: grid; gap: 6px; margin-bottom: 10px; } .options button { text-align: left; } .options button:disabled { opacity: .6; } .options .good { opacity: 1 !important; background: #1c6b45; border-color: var(--green); } .options .bad { opacity: 1 !important; border-color: var(--red); color: var(--red); }
  .why { padding: 9px 12px; border-left: 3px solid var(--green); border-radius: 0 8px 8px 0; background: #58dd8d1c; } .why.no { border-color: var(--amber); background: #f3b04a1c; }
  .key { list-style: none; margin: 0 0 10px; padding: 0; font-size: 14px; } .key li { display: flex; align-items: center; gap: 8px; } .key i { flex: none; width: 22px; height: 5px; border-radius: 3px; background: var(--ink); } .key .heading { --ink: #1f6fff; } .key .wind { --ink: #f07800; } .key .track { --ink: #0f9d55; }
  .game { display: flex; gap: 14px; } .game b { margin-left: auto; color: var(--fg); font-size: 18px; line-height: 1.2; font-variant-numeric: tabular-nums; } .game .late { color: var(--amber); }
  @media (prefers-reduced-motion: reduce) { .bar i { transition: none; } }
</style>
