<script>
  // Right-hand panel (bottom sheet at ≤ 980px): Guía tab (explain card, speeds, how to fly, keyboard)
  // and the Lecciones and Maniobras tabs (rendered by the `lessons` / `maneuvers` snippets from App).
  import ExplainCard from './ExplainCard.svelte';
  import { GUIDE, KEYS, SPEEDS } from '../content/guide.js';
  import { glossHtml } from '../content/glossary.js';
  import { UI } from '../i18n.js';

  /**
   * @type {{ lang: 'es'|'en', tab: 'guide'|'lessons'|'man', open: boolean, part: string|null, explain: boolean,
   *   onclearpart: () => void, onclose: () => void, oncollapse: () => void, lessons: import('svelte').Snippet,
   *   maneuvers: import('svelte').Snippet }}
   */
  let { lang, tab = $bindable(), open, part, explain, onclearpart, onclose, oncollapse, lessons, maneuvers } = $props();

  const t = $derived(UI[lang]);
  const sections = $derived(GUIDE[lang]);
</script>

<aside class="panel" class:open id="panel" aria-label={t.panelLabel}>
  <div class="tabs" role="tablist">
    <button class="tab" role="tab" id="tabGuide" aria-selected={tab === 'guide'} aria-controls="guideBody" onclick={() => (tab = 'guide')}>{t.guide}</button>
    <button class="tab" role="tab" id="tabLessons" aria-selected={tab === 'lessons'} aria-controls="lessonsBody" onclick={() => (tab = 'lessons')}>{t.lessons}</button>
    <button class="tab" role="tab" id="tabMan" aria-selected={tab === 'man'} aria-controls="manBody" onclick={() => (tab = 'man')}>{t.maneuvers}</button>
    <button class="collapse-panel" type="button" data-collapse aria-controls="panel" aria-expanded="true" aria-label={t.collapsePanel}
      title={t.collapsePanel} onclick={oncollapse}>»</button>
    <button class="close-sheet" aria-label={t.closePanel} onclick={onclose}>×</button>
  </div>

  <div class="tabbody" id="guideBody" role="tabpanel" aria-labelledby="tabGuide" hidden={tab !== 'guide'}>
    <div class="desk-explain"><ExplainCard {lang} {part} {explain} onclear={onclearpart} /></div>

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

    <section>
      <h2>{t.speedsTitle}</h2>
      <table class="card"><tbody>
        {#each SPEEDS as v (v.id)}<tr><th scope="row">V<sub>{v.id.slice(1)}</sub></th><td class="num">{v.kt}</td><td>{v[lang]}</td></tr>{/each}
      </tbody></table>
    </section>
    <section>
      <h2>{t.keysTitle}</h2>
      <table class="card"><tbody>
        {#each KEYS as k (k.keys)}<tr><th scope="row">{#each k.keys.split(' ') as c}<kbd>{c}</kbd>{/each}</th><td>{k[lang]}</td></tr>{/each}
      </tbody></table>
    </section>
  </div>

  <div class="tabbody" id="lessonsBody" role="tabpanel" aria-labelledby="tabLessons" hidden={tab !== 'lessons'}>
    {@render lessons()}
  </div>

  <div class="tabbody" id="manBody" role="tabpanel" aria-labelledby="tabMan" hidden={tab !== 'man'}>
    {@render maneuvers()}
  </div>
</aside>
