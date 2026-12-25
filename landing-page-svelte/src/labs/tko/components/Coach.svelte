<script>
  // The instructor over the cockpit view: the task, what to do now and the control for it.
  import { control } from '../lib/flight.svelte.js';
  import { session } from '../lib/session.svelte.js';
  import { lessonById, USES } from '../content/lessons.js';
  import { keyCaps, padName } from '../content/controls.js';
  /** @type {{ t: any, lang: 'es'|'en', coarse: boolean }} */
  let { t, lang, coarse } = $props();
  const l = $derived(t.lessons), coach = $derived(session.coach), lesson = $derived(lessonById(session.lesson));
  const use = $derived(!session.demo && coach?.cue?.use ? USES[coach.cue.use] : null);
</script>

{#if coach}
  <section class="coach" aria-label={l.coach}>
    <p class="title">{#if session.demo}<b>{l.demo}</b>{/if}{lesson?.name[lang] ?? ''}</p>
    <p class="say" aria-live="polite">{coach.cue?.say[lang] ?? ''}
      {#if use}{#if control.device === 'gamepad'}<kbd>{padName(use.pad, lang)}</kbd>{:else if !coarse}<span>{#each keyCaps(use.key, lang) as cap, k}{#if k}+{/if}<kbd>{cap}</kbd>{/each}</span>{/if}{/if}</p>
  </section>
{/if}

<style>
  .coach { position: absolute; left: max(12px, env(safe-area-inset-left)); top: max(12px, env(safe-area-inset-top)); width: min(300px, calc(50vw - 330px)); padding: 10px 14px; background: #0b0f12d9; border: 1px solid var(--line); border-radius: 10px; pointer-events: none; }
  p { margin: 0; }
  .title { display: flex; align-items: center; font-size: 13px; color: var(--muted); }
  .title b { margin-right: 6px; color: var(--amber); font-weight: 600; }
  .say { font-size: 18px; font-weight: 600; line-height: 1.35; min-height: 2.7em; }
  .say span { white-space: nowrap; }
  /* Without room beside the instruments it goes under them. */
  @media (max-width: 1160px) { .coach { top: calc(max(12px, env(safe-area-inset-top)) + 84px); width: 260px; } }
  @media (max-height: 460px) { .coach { top: calc(max(4px, env(safe-area-inset-top)) + 58px); width: min(300px, 38vw); padding: 6px 12px; } .title { font-size: 12px; } .say { font-size: 15px; } }
  @media (max-width: 760px) and (orientation: portrait) { .coach { top: calc(max(12px, env(safe-area-inset-top)) + 200px); left: 12px; right: 12px; width: auto; } .say { font-size: 16px; } }
</style>
