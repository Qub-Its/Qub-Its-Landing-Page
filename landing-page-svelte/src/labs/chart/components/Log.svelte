<script>
  // The line of the navigation log, filled in as the lesson goes. The last figure is the new one.
  /** @type {{ t: any, lang: 'es'|'en', rows: { key: string, value: string|{ es: string, en: string } }[], fresh?: boolean }} */
  let { t, lang, rows, fresh = false } = $props();
</script>

<dl aria-label={t.logTitle}>{#each rows as r, i (r.key)}<div class:new={fresh && i === rows.length - 1}><dt>{t.log[r.key]}</dt><dd>{typeof r.value === 'string' ? r.value : r.value[lang]}</dd></div>{/each}</dl>

<style>
  dl { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); margin: 0 0 10px; border: 1px solid #ffffff30; border-radius: 8px; overflow: hidden; background: #162028; }
  div { padding: 5px 8px 6px; box-shadow: 0 0 0 .5px #ffffff30; } dt { color: var(--muted); font-size: 12px; line-height: 1.25; } dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; } .new { background: #1d4350; }
</style>
