<script>
  import { GLOSSARY } from '../content/glossary.js';
  import { SOURCES } from '../content/sources.js';
  /** @type {{ t: any, lang: 'es'|'en' }} */
  let { t, lang } = $props();
  let q = $state(''); const plain = (/** @type {string} */ s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), found = $derived(GLOSSARY.filter((g) => plain(`${g.word[lang]} ${g.say[lang]}`).includes(plain(q.trim()))));
</script>

<h2>{t.words}</h2><label class="pick">{t.search}<input type="search" bind:value={q}></label>
<dl>{#each found as g (g.word.en)}<div><dt>{g.word[lang]}</dt><dd>{g.say[lang]}</dd></div>{:else}<p>{t.nothing}</p>{/each}</dl>
<h2>{t.sources}</h2><p class="note">{t.sourcesSay}</p><ul class="plain">{#each SOURCES as s (s.url)}<li><a href={s.url} rel="noopener">{s.name[lang]}</a></li>{/each}</ul>
