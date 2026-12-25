<script>
  // The instructor over the cockpit view: the task, what to do now, the control for it and the seconds held.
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
    <p class="title">{#if session.demo}<b>{l.demo}</b>{/if}{lesson?.name[lang] ?? ''}
      {#if coach.whites !== null}<span class="papi" role="img" aria-label={l.papi(coach.whites)}>{#each [3, 2, 1, 0] as i}<i class:white={i >= 4 - coach.whites}></i>{/each}</span>{/if}</p>
    <p class="say" aria-live="polite">{coach.cue?.say[lang] ?? ''}
      {#if use}{#if control.device === 'gamepad'}{#if !control.custom}<kbd>{padName(use.pad, lang)}</kbd>{/if}{:else if !coarse}<span>{#each keyCaps(use.key, lang) as cap, k}{#if k}+{/if}<kbd>{cap}</kbd>{/each}</span>{/if}{/if}</p>
    {#if coach.need}
      <div class="hold" role="progressbar" aria-label={l.held} aria-valuemin="0" aria-valuemax={coach.need} aria-valuenow={Math.floor(coach.held)}><i style:width="{Math.min(100, (coach.held / coach.need) * 100)}%"></i></div>
    {/if}
  </section>
{/if}

<style>
  .coach { position: absolute; left: max(12px, env(safe-area-inset-left)); top: max(12px, env(safe-area-inset-top)); width: min(300px, calc(50vw - 330px)); padding: 10px 14px; background: #0b0f12d9; border: 1px solid var(--line); border-radius: 10px; pointer-events: none; }
  p { margin: 0; }
  .title { display: flex; align-items: center; font-size: 13px; color: var(--muted); }
  .papi { display: flex; gap: 5px; margin-left: auto; }
  .papi i { width: 11px; height: 11px; border-radius: 50%; background: #ff3b2f; } .papi i.white { background: #fff; }
  .title b { margin-right: 6px; color: var(--amber); font-weight: 600; }
  .say { font-size: 18px; font-weight: 600; line-height: 1.35; min-height: 2.7em; }
  .say span { white-space: nowrap; }
  .hold { height: 6px; margin-top: 8px; border-radius: 3px; background: #ffffff26; overflow: hidden; }
  .hold i { display: block; height: 100%; background: var(--green); }
  /* Without room beside the instruments it goes under them. */
  @media (max-width: 1160px) { .coach { top: calc(max(12px, env(safe-area-inset-top)) + 84px); width: 260px; } }
  @media (max-height: 460px) { .coach { top: calc(max(4px, env(safe-area-inset-top)) + 58px); width: min(300px, 38vw); padding: 6px 12px; } .title { font-size: 12px; } .say { font-size: 15px; } }
  @media (max-width: 760px) and (orientation: portrait) { .coach { top: calc(max(12px, env(safe-area-inset-top)) + 200px); left: 12px; right: 12px; width: auto; } .say { font-size: 16px; } }
</style>
