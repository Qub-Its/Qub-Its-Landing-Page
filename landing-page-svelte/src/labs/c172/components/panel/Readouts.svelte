<script>
  // The main figures as text, for small screens, beginners and screen readers.
  let { s, t, lang } = $props();
  const num = $derived(new Intl.NumberFormat(lang === 'es' ? 'es-ES' : 'en-US', { useGrouping: lang === 'en' }));
  const rows = $derived([
    [t.rIas, Math.round(s.ias), 'kt'], [t.rAlt, num.format(Math.round(s.alt / 10) * 10), 'ft'], [t.rHdg, String(Math.round(s.hdg + (s.compass ?? 0)) % 360).padStart(3, '0'), '°'],
    [t.rVs, num.format(Math.round(s.vsiShown / 50) * 50 || 0), 'ft/min'], [t.rRpm, num.format(Math.round(s.rpm / 10) * 10), 'rpm'],
  ]);
</script>

<dl class="readouts" aria-live="off">
  {#each rows as [name, v, unit]}<div><dt>{name}</dt><dd>{v}<small>{unit}</small></dd></div>{/each}
</dl>
