<script>
  // Manoeuvres tab: how instruments are used to fly (control and performance, the scan), then the list of
  // manoeuvres with the best grade; each can be watched (the instructor flies it) or flown.
  import { MANEUVERS, TOL } from '../lib/maneuvers.js';
  import { UI, tr } from '../i18n.js';

  /** @type {{ lang: 'es'|'en', best: Record<string, string>, activeId: string|null, onstart: (id: string, mode: 'demo'|'fly') => void }} */
  let { lang, best, activeId, onstart } = $props();
  const t = $derived(UI[lang]);
  let open = $state(/** @type {string|null} */ (null));
  const shown = $derived(open ?? activeId ?? MANEUVERS[0].id);
</script>

<section>
  <h2>{t.manTitle}</h2>
  <p class="note">{t.manIntro}</p>
  <ol class="man-method">
    {#each t.manMethod as step}<li>{step}</li>{/each}
  </ol>
  <p class="note">{t.manTol(TOL)}</p>
</section>

<section>
  <ul class="man-list">
    {#each MANEUVERS as m, i (m.id)}
      {@const isOpen = shown === m.id}
      <li class:open={isOpen} class:cur={activeId === m.id}>
        <button type="button" class="man-head" aria-expanded={isOpen} onclick={() => (open = m.id)}>
          <span class="st" aria-hidden="true">{i + 1}</span>
          <span class="man-name">{tr(m.name, lang)}</span>
          {#if best[m.id]}<span class="grade g{best[m.id]}" title={t.manBest}>{best[m.id]}<span class="sr-only"> · {t.manBest}</span></span>{/if}
        </button>
        {#if isOpen}
          <div class="man-body">
            <p>{tr(m.brief, lang)}</p>
            <p class="why">{tr(m.why, lang)}</p>
            <div class="actions">
              <button type="button" class="btn" onclick={() => onstart(m.id, 'demo')}>{t.manDemo}</button>
              <button type="button" class="btn primary" onclick={() => onstart(m.id, 'fly')}>{t.manFly}</button>
            </div>
          </div>
        {/if}
      </li>
    {/each}
  </ul>
</section>
<p class="note">{t.manNote}</p>
