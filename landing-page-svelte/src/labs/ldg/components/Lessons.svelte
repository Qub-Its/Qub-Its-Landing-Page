<script>
  // Start screen, lessons side: the list by level with what is done, and the chosen lesson with its reason and controls.
  import { control } from '../lib/flight.svelte.js';
  import { chooseLesson, demo, fly, session, setSlowTime } from '../lib/session.svelte.js';
  import { LESSONS, lessonById, LEVELS } from '../content/lessons.js';
  import { CONTROLS, keyCaps, padName } from '../content/controls.js';
  /** @type {{ t: any, lang: 'es'|'en', coarse: boolean, onhelp: () => void }} */
  let { t, lang, coarse, onhelp } = $props();
  const l = $derived(t.lessons), lesson = $derived(lessonById(session.lesson) ?? LESSONS[0]);
  const count = $derived(LESSONS.filter((x) => session.lessonsDone[x.id]).length);
  const rows = CONTROLS.flatMap((g) => g.rows);
  const uses = $derived(lesson.uses.map((id) => /** @type {import('../content/controls.js').Row} */ (rows.find((r) => [r.does].flat().includes(id)))));
</script>

<p class="hint">{l.progress(count, LESSONS.length)}</p>
<fieldset class="lessons">
  <legend class="sr">{l.tab}</legend>
  {#each LEVELS as level (level.id)}
    <div role="group" aria-labelledby="level{level.id}">
      <h2 id="level{level.id}">{level.id + 1}. {level.name[lang]}</h2>
      {#each LESSONS.filter((x) => x.level === level.id) as x (x.id)}
        <label><input type="radio" name="lesson" value={x.id} checked={lesson.id === x.id} onchange={() => chooseLesson(x.id)} /><span>{x.name[lang]}{#if session.lessonsDone[x.id]}<b aria-hidden="true">✓</b><i class="sr">, {l.done}</i>{/if}</span></label>
      {/each}
    </div>
  {/each}
</fieldset>

<div class="goal" aria-live="polite">
  <h2>{lesson.name[lang]}</h2>
  <p>{lesson.task[lang]}</p>
  <p class="why">{lesson.why[lang]}</p>
</div>
{#if coarse && !control.pad}
  {#if lesson.keys}<p class="needs">{l.needs}</p>{/if}
{:else}
  <dl class="uses">{#each uses as r (r.es)}<div><dt>{#if control.pad}{r.pad?.map((b) => padName(b, lang)).join(' · ')}{:else}{#each r.keys ?? [] as code}<span>{#each keyCaps(code, lang) as cap, k}{#if k}+{/if}<kbd>{cap}</kbd>{/each}</span>{' '}{/each}{/if}</dt><dd>{r[lang]}</dd></div>{/each}</dl>
{/if}
{#if !lesson.exam}<label class="switch"><input type="checkbox" checked={session.slow} onchange={(e) => setSlowTime(e.currentTarget.checked)} /><span><b>{l.slow}</b> {l.slowText}</span></label>{/if}
<button type="button" class="go" onclick={fly}>{l.start}</button>
<div class="actions">
  <button type="button" onclick={demo}>{l.show}</button>
  <button type="button" onclick={onhelp}>{t.more}</button>
</div>

<style>
  .lessons { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin: 0 0 14px; padding: 0; border: 0; }
  h2 { margin: 0 0 6px; font-size: 15px; }
  label:not(.switch) { position: relative; display: block; margin-bottom: 6px; cursor: pointer; }
  .lessons input { position: absolute; inset: 0; opacity: 0; margin: 0; cursor: pointer; }
  .lessons span { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-height: 40px; padding: 6px 12px; border: 1px solid #ffffff4d; border-radius: 8px; font-size: 15px; line-height: 1.25; }
  .lessons b { color: var(--green); }
  .lessons input:checked + span { background: var(--cyan); border-color: var(--cyan); color: #06222a; font-weight: 600; }
  .lessons input:checked + span b { color: #06222a; }
  .lessons input:focus-visible + span { outline: 3px solid #fff; outline-offset: 2px; }
  .goal { border-top: 1px solid var(--line); padding-top: 14px; }
  .goal h2 { font-size: 18px; }
  .why { color: var(--muted); font-size: 15px; }
  .needs { padding: 8px 12px; border: 1px solid var(--amber); border-radius: 8px; font-size: 14px; }
  .uses { margin: 0 0 12px; font-size: 14px; }
  .uses div { display: flex; gap: 12px; padding: 3px 0; }
  .uses dt { flex: 0 0 min(200px, 40%); } .uses dt span { white-space: nowrap; } .uses dd { margin: 0; color: var(--muted); }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  @media (max-width: 560px) { .lessons { grid-template-columns: 1fr; gap: 8px; } }
</style>
