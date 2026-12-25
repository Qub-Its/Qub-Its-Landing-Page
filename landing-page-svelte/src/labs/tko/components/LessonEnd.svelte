<script>
  // End of a lesson: passed or not, the number behind it, why it matters and where to go next.
  import { onMount } from 'svelte';
  import { demo, flyNextLesson, fly, openResult, session, toBriefing } from '../lib/session.svelte.js';
  import { lessonAfter, lessonById, LESSONS } from '../content/lessons.js';
  /** @type {{ t: any, lang: 'es'|'en' }} */
  let { t, lang } = $props();
  const l = $derived(t.lessons), end = session.lessonEnd, lesson = lessonById(session.lesson) ?? LESSONS[0], next = lessonAfter(lesson.id), shown = session.demo;
  const passed = !!end?.passed, result = session.result, all = LESSONS.every((x) => session.lessonsDone[x.id]);
  let first = $state(/** @type {HTMLButtonElement|undefined} */ (undefined));
  onMount(() => first?.focus({ preventScroll: true }));
</script>

<p class="hint">{lesson.name[lang]}</p>
<h1 class:passed={passed && !shown}>{shown ? l.shown : passed ? l.passed : l.failed}</h1>
{#if !shown}
  {#if end?.reason}<p>{end.reason[lang]}</p>{/if}
  {#if end?.result}<p>{end.result[lang]}</p>{/if}
  {#if result?.grade}<p>{l.grade} <b>{result.grade}</b>, {result.score}/100.</p>{/if}
  {#if passed && all}<p>{l.all}</p>{/if}
{/if}
{#if shown || !passed}<p class="hint">{lesson.task[lang]}</p>{/if}

{#if shown}
  <button type="button" class="go" bind:this={first} onclick={fly}>{l.yours}</button>
{:else if passed && next}
  <button type="button" class="go" bind:this={first} onclick={flyNextLesson}>{l.next}: {next.name[lang]}</button>
{:else if passed && result}
  <button type="button" class="go" bind:this={first} onclick={openResult}>{l.full}</button>
{:else}
  <button type="button" class="go" bind:this={first} onclick={fly}>{t.again}</button>
{/if}
<div class="actions">
  {#if !shown && passed}<button type="button" onclick={fly}>{t.again}</button>{/if}
  {#if !shown && !passed && result}<button type="button" onclick={openResult}>{l.full}</button>{/if}
  <button type="button" onclick={demo}>{shown ? l.showAgain : l.show}</button>
  <button type="button" onclick={toBriefing}>{l.change}</button>
</div>

<style>
  h1.passed { color: var(--green); }
</style>
