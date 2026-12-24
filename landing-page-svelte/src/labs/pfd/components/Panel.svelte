<script>
  // Right-hand panel (bottom sheet at ≤ 980px): Guía tab (explain card, colour legend, reading concepts)
  // and the Ejercicios and Maniobras tabs (rendered by the `exercises` / `maneuvers` snippets from App).
  import ExplainCard from './ExplainCard.svelte';
  import { LEGEND, GUIDE } from '../content/guide.js';
  import { glossHtml } from '../content/glossary.js';
  import { UI } from '../i18n.js';

  /**
   * @type {{ lang: 'es'|'en', tab: 'guide'|'ex'|'man', open: boolean, part: string|null, explain: boolean,
   *   onclearpart: () => void, onclose: () => void, oncollapse: () => void, exercises: import('svelte').Snippet,
   *   maneuvers: import('svelte').Snippet }}
   */
  let { lang, tab = $bindable(), open, part, explain, onclearpart, onclose, oncollapse, exercises, maneuvers } = $props();

  const t = $derived(UI[lang]);
  const sections = $derived(GUIDE[lang]);
</script>

<aside class="panel" class:open id="panel" aria-label={t.panelLabel}>
  <div class="tabs" role="tablist">
    <button class="tab" role="tab" id="tabGuide" aria-selected={tab === 'guide'} aria-controls="guideBody" onclick={() => (tab = 'guide')}>{t.guide}</button>
    <button class="tab" role="tab" id="tabEx" aria-selected={tab === 'ex'} aria-controls="exBody" onclick={() => (tab = 'ex')}>{t.exercises}</button>
    <button class="tab" role="tab" id="tabMan" aria-selected={tab === 'man'} aria-controls="manBody" onclick={() => (tab = 'man')}>{t.maneuvers}</button>
    <button class="collapse-panel" type="button" data-collapse aria-controls="panel" aria-expanded="true" aria-label={t.collapsePanel}
      title={t.collapsePanel} onclick={oncollapse}>»</button>
    <button class="close-sheet" aria-label={t.closePanel} onclick={onclose}>×</button>
  </div>

  <div class="tabbody" id="guideBody" role="tabpanel" aria-labelledby="tabGuide" hidden={tab !== 'guide'}>
    <div class="desk-explain"><ExplainCard {lang} {part} {explain} onclear={onclearpart} /></div>

    <section>
      <h2>{t.colorsTitle}</h2>
      <div class="legend">
        {#each LEGEND as l}
          <div><b style="color:var({l.c})">{l.sample}</b><span>{lang === 'en' ? l.en : l.es}</span></div>
        {/each}
      </div>
    </section>

    <section class="concepts">
      <h2>{t.howTitle}</h2>
      {#each sections as sec (sec.id)}
        <details open={sec.open}>
          <summary>{sec.title}</summary>
          <div>
            {#each sec.blocks as b}
              {#if b.p}<p>{@html glossHtml(b.p, lang)}</p>{/if}
              {#if b.ul}<ul>{#each b.ul as li}<li>{@html glossHtml(li, lang)}</li>{/each}</ul>{/if}
            {/each}
          </div>
        </details>
      {/each}
    </section>

    <a class="panel-link" href={t.mcduHref}>{t.mcduFooter}</a>
  </div>

  <div class="tabbody" id="exBody" role="tabpanel" aria-labelledby="tabEx" hidden={tab !== 'ex'}>
    {@render exercises()}
  </div>

  <div class="tabbody" id="manBody" role="tabpanel" aria-labelledby="tabMan" hidden={tab !== 'man'}>
    {@render maneuvers()}
  </div>
</aside>
