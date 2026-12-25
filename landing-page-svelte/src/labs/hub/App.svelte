<script>
  // Index of the aviation lab. It loads no trainer and no 3D: pictures, links and, for a returning visitor, the score.
  import { onMount } from 'svelte';
  import { seo } from '../../seo.js';
  import { CATALOG, GROUPS, hrefOf, LOGBOOK, PHASES, PROFILE } from './catalog.js';
  import { detectLang, UI } from './i18n.js';
  import hero from './img/hero.webp';
  import heroPhone from './img/hero-phone.webp';

  const lang = detectLang(), t = UI[lang], meta = seo.hub[lang];
  // The static page is Spanish; localize-heads.mjs writes the English one, and this keeps development in step.
  document.title = meta.title; document.documentElement.lang = meta.lang;

  /** @type {Record<string, string>} */
  const pictures = import.meta.glob('./img/*.webp', { eager: true, query: '?url', import: 'default' });
  const labs = CATALOG.map((l) => ({ ...l, href: hrefOf(lang, l.path), img: pictures[`./img/${l.id}.webp`] }));
  const first = labs.find((l) => l.first) ?? labs[0], logbook = hrefOf(lang, LOGBOOK.path);
  const phases = PHASES.map((p) => ({ ...p, name: p[lang], stops: p.id === LOGBOOK.phase ? [{ name: LOGBOOK.short[lang], href: logbook }] : labs.filter((l) => l.phase === p.id).map((l) => ({ name: l.short[lang], href: l.href })) }));
  const int = (/** @type {number} */ n) => n.toLocaleString(lang, { useGrouping: 'always' });

  // The aeroplane waits in cruise and flies to the phase under the pointer.
  const CRUISE = phases.find((p) => p.id === 'cruise') ?? phases[0];
  let at = $state.raw(CRUISE);

  /** @type {{ rank: string, total: number, labs: Record<string, { got: number, max: number }> }|null} */
  let score = $state.raw(null);
  async function readScore() {
    try {
      // A first visit has nothing to read, so it does not download the rules of the score.
      if (!Object.keys(localStorage).some((k) => k.startsWith('qubits.') && /\.(progress|lessons|maneuvers|departures|practice)\.|\.pilot\./.test(k))) return;
      const [{ sync }, { LABS, maxOf, RANKS, totalOf }] = await Promise.all([import('../shared/pilot/store.js'), import('../shared/pilot/points.js')]), now = sync();
      if (now.total) score = { rank: RANKS[now.rank][lang], total: now.total, labs: Object.fromEntries(LABS.map((id) => [id, { got: totalOf(now.pilot.best, id), max: maxOf(id) }])) };
    } catch { /* no storage: the page works without the score */ }
  }
  onMount(() => {
    readScore();
    const back = (/** @type {PageTransitionEvent} */ e) => { if (e.persisted) readScore(); };
    addEventListener('pageshow', back);
    return () => removeEventListener('pageshow', back);
  });
</script>

<header class="top">
  <a class="brand" href={t.home} aria-label={t.homeLabel}><img src="/images/logo.png" alt="Qub-its" width="97" height="40" /></a>
  <nav aria-label={t.menu}>
    {#each GROUPS as g (g.id)}<a class="jump" href="#{g.id}">{t.nav[g.id]}</a>{/each}
    <a href={logbook}>{t.logbook}</a>
    <a href={t.langHref} lang={lang === 'es' ? 'en' : 'es'} aria-label={t.langLabel}>{t.langText}</a>
  </nav>
</header>

<main>
  <section class="hero">
    <picture><source media="(max-width: 700px)" srcset={heroPhone} width="800" height="1041" /><img src={hero} alt="" width="1920" height="1080" fetchpriority="high" /></picture>
    <div class="wrap">
      <h1>{t.title}</h1>
      <p>{t.intro}</p>
      <div class="actions"><a class="btn primary" href={first.href}>{t.start}</a><a class="btn" href="#fly">{t.all}</a></div>
    </div>
  </section>

  <section class="wrap flight" aria-labelledby="flight">
    <h2 id="flight">{t.flight}</h2>
    <p class="sub">{t.flightText}</p>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="profile" onpointerleave={() => (at = CRUISE)}>
      <div class="sky" aria-hidden="true">
        <svg viewBox="0 0 900 100" preserveAspectRatio="none"><path class="under" d="{PROFILE}V100H0Z" />{#each phases as p (p.id)}{#if p.y < 100}<path class="drop" d="M{p.x} {p.y}V100" />{/if}{/each}<path class="ground" d="M0 100H900" /><path class="line" d={PROFILE} /></svg>
        {#each phases as p (p.id)}<i class:on={at === p} style:left="{p.x / 9}%" style:top="{p.y}%"></i>{/each}
        <span class="plane" style:left="{at.x / 9}%" style:top="{at.y}%"><svg viewBox="0 0 64 24" style:transform="rotate({at.tilt}deg)"><path d="M3 2h6l8 8h33c6 0 11 3 11 5.5S56 19 50 19H16C9 19 6 15 5 11Z" /><path class="wing" d="M39 14H27l-9 7h5Z" /></svg></span>
      </div>
      <ol aria-label={t.flightLabel}>
        {#each phases as p (p.id)}
          <li onpointerenter={() => (at = p)} onfocusin={() => (at = p)}><span>{p.name}</span>{#each p.stops as s (s.href)}<a href={s.href}>{s.name}</a>{/each}</li>
        {/each}
      </ol>
    </div>
  </section>

  {#each GROUPS as g (g.id)}
    <section class="wrap group" id={g.id} aria-labelledby="{g.id}-title">
      <h2 id="{g.id}-title">{g[lang][0]}</h2>
      <p class="sub">{g[lang][1]}</p>
      <ul class="cards {g.id}">
        {#each labs.filter((l) => l.group === g.id) as l (l.id)}
          {@const s = score?.labs[l.id]}
          <li><a class="card" href={l.href}>
            <span class="shot"><img src={l.img} alt="" width="800" height="500" loading="lazy" decoding="async" />{#if l.first && !score}<b class="flag">{t.first}</b>{/if}</span>
            <span class="text">
              <span class="craft">{l.craft[lang]}</span>
              <h3>{l.name[lang]}</h3>
              <span class="about">{l.about[lang]}</span>
              <span class="tags">{#each l.tags[lang] as tag (tag)}<span>{tag}</span>{/each}</span>
              {#if s?.got}<span class="score"><span class="bar"><i style:width="{(s.got / s.max) * 100}%"></i></span>{t.points(int(s.got), int(s.max))}</span>{/if}
            </span>
          </a></li>
        {/each}
        {#if g.id === 'desk'}
          <li><a class="card log" href={logbook}>
            <span class="text">
              {#if score}<span class="craft">{t.rank}</span><span class="rank">{score.rank}</span><span class="about">{t.total(int(score.total))}</span>{/if}
              <h3>{t.logTitle}</h3>
              <span class="about">{t.logText}</span>
              <span class="go">{t.logOpen} <span aria-hidden="true">→</span></span>
            </span>
          </a></li>
        {/if}
      </ul>
    </section>
  {/each}
</main>

<footer class="wrap"><p>{t.legal}</p><a href={t.home}>{t.by}</a></footer>
