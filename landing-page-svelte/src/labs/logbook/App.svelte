<script>
  // Pilot logbook: rank, progress by trainer, badges, passport, backup and picture to share. It only reads what the
  // trainers store (shared/pilot/), and it loads none of them.
  import { onMount, tick } from 'svelte';
  import { seo } from '../../seo.js';
  import { ALL, GRADE, LABS, maxOf, nextStep, RANKS, totalOf } from '../shared/pilot/points.js';
  import { BADGES } from '../shared/pilot/badges.js';
  import { medal } from '../shared/pilot/medals.js';
  import { AIRPORT_NAMES, NAMES } from '../shared/pilot/names.js';
  import { forget, sync } from '../shared/pilot/store.js';
  import { readProgress } from '../shared/pilot/sources.js';
  import { detectLang, LAB, UI } from './i18n.js';

  const lang = detectLang(), t = UI[lang], meta = seo.logbook[lang];
  // The static page is Spanish; localize-heads.mjs writes the English one, and this keeps development in step.
  document.title = meta.title; document.documentElement.lang = meta.lang;

  const canStore = (() => { try { localStorage.setItem('qubits.test', '1'); localStorage.removeItem('qubits.test'); return true; } catch { return false; } })();
  let now = $state.raw(sync()), progress = $state.raw(readProgress());
  const refresh = () => { now = sync(); progress = readProgress(); };
  const int = (/** @type {number} */ n) => n.toLocaleString(lang === 'es' ? 'es' : 'en', { useGrouping: 'always' });
  const day = (/** @type {string} */ d) => new Date(`${d}T12:00:00`).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });

  const all = maxOf();
  const above = $derived(RANKS[now.rank + 1]), step = $derived(nextStep(now.pilot.best));
  const labs = $derived(LABS.map((id) => ({ id, name: LAB[id][lang], got: totalOf(now.pilot.best, id), max: maxOf(id), href: `${t.base}${LAB[id].path}/` })));
  const badges = $derived(BADGES.map((b) => { const [n, of] = b.at({ p: progress, best: now.pilot.best, stamps: now.pilot.stamps }); return { ...b, name: b[lang][0], text: b[lang][1], date: now.pilot.badges[b.id], n, of }; }).sort((a, b) => Number(!!b.date) - Number(!!a.date)));
  const won = $derived(badges.filter((b) => b.date));
  const grade = $derived(step && step.now ? Object.keys(GRADE).find((k) => GRADE[k] === step.now) : null);

  /** The simulators open on the exercise itself; the other trainers, on their page. @param {typeof ALL[number]} x */
  function link(x) {
    const url = `${t.base}${LAB[x.lab].path}/`, [a, s] = x.id.includes(':') ? x.id.split(':') : [null, x.id];
    if (x.lab === 'ovh' || x.lab === 'ovh320') return `${url}?mode=${x.kind === 'grade' ? 'quiz' : 'learn'}`;
    if (x.lab === 'wx') return `${url}?${x.kind === 'grade' ? 'mode=flights' : `lesson=${x.id}`}`;
    if (x.lab === 'chart' && x.kind === 'grade') return `${url}?mode=fly&flight=${x.id}`;
    if (x.lab !== 'ldg' && x.lab !== 'tko' && x.lab !== 'chart') return url;
    if (x.kind === 'lesson') return `${url}?lesson=${x.id}`;
    return x.kind === 'departure' ? `${url}?departure=${x.id}` : `${url}?scenario=${s}${a ? `&airport=${a}` : ''}`;
  }

  // ---- backup, picture and reset
  let message = $state(''), code = $state(''), asking = $state(false), busy = $state(false);
  /** @type {HTMLInputElement|undefined} */
  let input = $state();
  function save(/** @type {Blob} */ blob, /** @type {string} */ name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  const makeCode = () => import('../shared/pilot/backup.js').then((m) => m.exportCode());
  async function copy() {
    try {
      const text = makeCode();
      // Safari only copies what the click itself asks for, so it receives the promise.
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then((c) => new Blob([c], { type: 'text/plain' })) })]);
      else await navigator.clipboard.writeText(await text);
      message = t.copied;
    } catch { message = t.copyFail; }
  }
  const download = async () => { try { save(new Blob([await makeCode()], { type: 'text/plain' }), t.file); } catch { message = t.copyFail; } };
  async function restore(/** @type {string} */ text) {
    if (busy || !text.trim()) return;
    busy = true; message = '';
    try {
      const m = await import('../shared/pilot/backup.js'), read = await m.readCode(text);
      if (!read) message = t.bad;
      else if (!m.restore(read)) message = t.notKept;
      else { refresh(); code = ''; message = t.restored(int(now.total)); }
    } catch { message = t.bad; } finally { busy = false; }
  }
  async function openFile(/** @type {Event & { currentTarget: HTMLInputElement }} */ e) {
    const el = e.currentTarget, file = el.files?.[0];
    if (file) await restore(file.size < 2e5 ? await file.text().catch(() => 'x') : 'x');
    el.value = '';
  }
  // Drawn before the click: a phone opens its share sheet only right after the touch.
  /** @type {Map<string, Promise<Blob>>} the rank under '', and each badge under its id */
  const drawn = new Map();
  const badgeOf = (/** @type {string} */ id) => won.find((b) => b.id === id);
  function draw(id = '') {
    let p = drawn.get(id);
    if (!p) {
      const b = badgeOf(id);
      p = import('./share.js').then((m) => (b ? m.badgePicture({ id, title: t.picture, name: b.name, text: b.text, date: t.earned(day(b.date)) })
        : m.picture({ title: t.picture, rank: RANKS[now.rank][lang], total: `${int(now.total)} ${t.of(int(all))}`, badges: t.badges(won.length, BADGES.length), earned: won.map((x) => x.id), next: [...badges].sort((x, y) => y.n / y.of - x.n / x.of)[0].id, share: now.total / all })));
      p.catch(() => drawn.delete(id)); drawn.set(id, p);
    }
    return p;
  }
  $effect(() => { void now; drawn.clear(); });
  const fileName = (/** @type {string} */ id) => `qub-its${id && `-${id}`}.png`;
  const canShare = matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] });
  async function savePicture(id = '') {
    message = '';
    try { save(await draw(id), fileName(id)); message = t.shareDone; } catch { message = t.shareFail; }
  }
  async function share(id = '') {
    message = '';
    try { await navigator.share({ files: [new File([await draw(id)], fileName(id), { type: 'image/png' })], text: id ? t.shareBadge(badgeOf(id)?.name) : t.shareText(RANKS[now.rank][lang], int(now.total)) }); }
    catch (e) { if (/** @type {any} */ (e)?.name !== 'AbortError') message = t.shareFail; }
  }
  /** @type {HTMLDialogElement|undefined} */
  let dialog = $state();
  let open = $state('');
  const seen = $derived(badgeOf(open));
  async function look(/** @type {string} */ id) { open = id; message = ''; await tick(); dialog?.showModal(); draw(id).catch(() => {}); }
  function erase() { forget(); asking = false; refresh(); message = t.erased; }

  onMount(() => {
    const back = (/** @type {PageTransitionEvent} */ e) => { if (e.persisted) refresh(); };
    addEventListener('storage', refresh); addEventListener('pageshow', back);
    return () => { removeEventListener('storage', refresh); removeEventListener('pageshow', back); };
  });
</script>

{#snippet bar(/** @type {number} */ n, /** @type {number} */ of, /** @type {string} */ label)}
  <div class="bar" role="progressbar" aria-label={label} aria-valuemin="0" aria-valuemax={of} aria-valuenow={n}><i style:width="{(n / of) * 100}%"></i></div>
{/snippet}

{#snippet picture(/** @type {string} */ id, /** @type {string} */ label, off = false)}
  <button class="btn primary" type="button" onclick={() => savePicture(id)} onpointerenter={() => draw(id).catch(() => {})} disabled={off}>{label}</button>{#if canShare}<button class="btn" type="button" onclick={() => share(id)} disabled={off}>{t.shareIt}</button>{/if}
{/snippet}

<header class="top">
  <a href={t.backHref}>{t.back}</a>
  <a class="btn" href={t.langHref} lang={lang === 'es' ? 'en' : 'es'} aria-label={t.langLabel}>{t.langText}</a>
</header>
<main>
  <h1>{t.title}</h1>
  <p class="intro">{t.intro}</p>
  {#if !canStore}<p class="warn" role="alert">{t.blocked}</p>{/if}

  <div class="two">
    <section class="card" aria-labelledby="rank">
      <h2 class="k" id="rank">{t.rank}</h2>
      <p class="name">{RANKS[now.rank][lang]}</p>
      <p class="total"><b>{int(now.total)}</b> {t.of(int(all))}</p>
      {@render bar(now.total, all, t.rank)}
      <p class="k">{above ? t.missing(int(above.from - now.total), above[lang]) : t.top}</p>
      <details><summary>{t.ranks}</summary><ol>{#each RANKS as r, i}<li class:got={i <= now.rank}><span>{r[lang]}</span><span>{t.from(int(r.from))}</span></li>{/each}</ol></details>
    </section>
    <section class="card" aria-labelledby="next">
      <h2 class="k" id="next">{now.total ? t.next : t.start}</h2>
      {#if step}
        <p class="name">{NAMES[step.lab][step.kind][step.id][lang]}</p>
        <p class="k">{LAB[step.lab][lang]}. {grade ? t.best(grade) : ''} {t.gain(step.gain)}</p>
        <a class="btn primary" href={link(step)}>{t.go}</a>
      {:else}<p class="name">{t.allDone}</p>{/if}
    </section>
  </div>

  <h2>{t.labs}</h2>
  <ul class="labs">
    {#each labs as l (l.id)}<li><a class="card" href={l.href}><span class="row"><b>{l.name}</b><span class="k">{int(l.got)} / {int(l.max)}</span></span>{@render bar(l.got, l.max, l.name)}</a></li>{/each}
  </ul>

  <h2>{t.badges(won.length, BADGES.length)}</h2>
  <p class="k hint">{won.length ? t.hint : ''} {t.hintOff}</p>
  <ul class="badges">
    {#each badges as b (b.id)}
      <li class="card" class:off={!b.date}>
        <span class="medal">{@html medal(b.id)}</span><b>{b.name}</b><span class="k">{b.text}</span>
        {#if b.date}<span class="k when">{t.earned(day(b.date))}</span><button class="see" type="button" aria-label={t.see(b.name)} onclick={() => look(b.id)}></button>
        {:else}<span class="when">{@render bar(b.n, b.of, b.name)}<span class="k">{b.n} / {b.of}</span></span>{#if b.lab}<a class="see" href="{t.base}{LAB[b.lab].path}/" aria-label="{t.go}: {b.name}"></a>{/if}{/if}
      </li>
    {/each}
  </ul>

  <h2>{t.passport}</h2>
  <p class="k">{t.passportNote}</p>
  <ul class="stamps">
    {#each Object.entries(AIRPORT_NAMES) as [id, name] (id)}<li class:off={!now.pilot.stamps[id]}><b>{id}</b><span>{name[lang]}</span><span>{now.pilot.stamps[id] ? day(now.pilot.stamps[id]) : t.noStamp}</span></li>{/each}
  </ul>

  <h2>{t.how}</h2>
  <div class="card"><table><tbody>{#each t.rules as [what, n]}<tr><th scope="row">{what}</th><td>{n}</td></tr>{/each}</tbody></table><p class="k">{t.rulesNote} {t.game}</p></div>

  <h2>{t.keep}</h2>
  <div class="card keep">
    <p class="k">{t.saveNote}</p>
    <p class="btns">{@render picture('', t.saveRank, !now.total)}</p>
    <h3>{t.copyTitle}</h3>
    <p class="k">{t.copyNote} {t.safari}</p>
    <p class="btns"><button class="btn" type="button" onclick={copy} disabled={!now.total}>{t.copy}</button><button class="btn" type="button" onclick={download} disabled={!now.total}>{t.download}</button></p>
    <label for="code">{t.paste}</label>
    <textarea id="code" rows="3" spellcheck="false" autocomplete="off" bind:value={code}></textarea>
    <p class="btns"><button class="btn" type="button" onclick={() => restore(code)} disabled={busy || !code.trim()}>{t.restore}</button><button class="btn" type="button" onclick={() => input?.click()} disabled={busy}>{t.openFile}</button><input type="file" accept=".txt,text/plain" hidden bind:this={input} onchange={openFile} /></p>
    <p class="message" role="status">{message}</p>
    {#if asking}
      <p>{t.eraseAsk}</p>
      <p class="btns"><button class="btn danger" type="button" onclick={erase}>{t.eraseYes}</button><button class="btn" type="button" onclick={() => (asking = false)}>{t.cancel}</button></p>
    {:else}<p><button class="link" type="button" onclick={() => (asking = true)}>{t.erase}</button></p>{/if}
  </div>
</main>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog class="card" aria-labelledby="badge" bind:this={dialog} onclose={() => (open = '')} onclick={(e) => { if (e.target === dialog) dialog?.close(); }}>
  {#if seen}
    <div class="in">
      <span class="medal">{@html medal(seen.id, 'big', 240)}</span>
      <h2 id="badge">{seen.name}</h2><p>{seen.text}</p><p class="when">{t.earned(day(seen.date))}</p>
      <p class="btns">{@render picture(seen.id, t.saveBadge)}<button class="btn" type="button" onclick={() => dialog?.close()}>{t.close}</button></p>
      <p class="message" role="status">{message}</p>
    </div>
  {/if}
</dialog>
