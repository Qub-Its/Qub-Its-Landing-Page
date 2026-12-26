// The score inside a trainer: a chip in the header that leads to the logbook, and a short notice when an exercise gives
// points. Plain JS, because not every trainer is Svelte. It works only when a trainer stores progress, never in its loop.
import { BADGES } from './badges.js';
import { RANKS } from './points.js';
import { PROGRESS_EVENT, sync } from './store.js';

const LANG = /^\/en(\/|$)/.test(location.pathname) || new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'es';
const t = {
  es: { points: (n) => `${n} puntos`, open: (r, n) => `Bitácora de piloto: ${r}, ${n} puntos`, gained: (n) => `+${n} puntos`, already: (n) => `Ya tienes ${n} puntos por lo que completaste`, rank: (r) => `Nuevo rango: ${r}`, badge: (b) => `Logro: ${b}`, stamp: (s) => `Sello nuevo: ${s}`, href: '/labs/logbook/' },
  en: { points: (n) => `${n} points`, open: (r, n) => `Pilot logbook: ${r}, ${n} points`, gained: (n) => `+${n} points`, already: (n) => `You already have ${n} points for what you completed`, rank: (r) => `New rank: ${r}`, badge: (b) => `Badge: ${b}`, stamp: (s) => `New stamp: ${s}`, href: '/en/labs/logbook/' },
}[LANG];

const css = `
.pilot-chip{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;font-variant-numeric:tabular-nums}
.pilot-chip svg{width:14px;height:14px;flex:none;color:var(--amber,#f3a533)}
.pilot-note{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 62px);transform:translate(-50%,-8px);z-index:90;width:max-content;max-width:min(360px,calc(100vw - 32px));padding:9px 16px;border-radius:8px;
  background:#1d252c;color:#e4eaef;border:1px solid var(--amber,#f3a533);box-shadow:0 8px 24px #0008;font:600 14px/1.4 var(--f-ui,system-ui,sans-serif);text-align:center;opacity:0;visibility:hidden;pointer-events:none;transition:opacity .25s,transform .25s,visibility .25s}
.pilot-note.show{opacity:1;visibility:visible;transform:translate(-50%,0)}
.pilot-note b{display:block;color:var(--amber,#f3a533);font-size:16px}
.pilot-note span{display:block}
.pilot-note .medals{display:flex;justify-content:center;gap:8px;margin:2px 0 6px}
.pilot-note .medals svg{width:88px;height:88px}
.pilot-note.show .medals svg{animation:pilot-medal .55s cubic-bezier(.2,1.5,.4,1) both}
.pilot-note.show .medals svg+svg{animation-delay:.12s}
@keyframes pilot-medal{from{opacity:0;transform:scale(.4) rotate(-14deg)}}
@media (prefers-reduced-motion:reduce){.pilot-note{transition:none}.pilot-note.show .medals svg{animation:none}}
@media print{.pilot-note{display:none}}`;
const ICON = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="m8 1 2.1 4.5 4.9.6-3.6 3.4.9 4.9L8 12l-4.3 2.4.9-4.9L1 6.1l4.9-.6z"/></svg>';

/** Adds the chip to the header of the page. */
export function mountPilot() {
  const header = document.querySelector('.top-actions') ?? document.querySelector('header.top');
  if (!header || document.querySelector('.pilot-chip')) return;
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
  const chip = document.createElement('a'), label = document.createElement('span'), note = document.createElement('div');
  chip.className = `${header.classList.contains('top') ? 'help-open' : 'btn'} pilot-chip`; chip.href = t.href; chip.innerHTML = ICON; chip.append(label);
  note.className = 'pilot-note'; note.setAttribute('role', 'status');
  // Last, so that it does not move the buttons that people already know.
  header.append(chip); document.body.append(note);

  let timer = 0;
  const update = () => {
    const r = sync(), rank = RANKS[r.rank][LANG];
    label.textContent = String(r.total); chip.title = rank; chip.setAttribute('aria-label', t.open(rank, r.total));
    return r;
  };
  const show = async (/** @type {ReturnType<typeof sync>} */ r) => {
    // What was done before the points existed comes all at once: the logbook lists its badges.
    const old = r.isNew && first, lines = [r.promoted && t.rank(RANKS[r.rank][LANG]), ...(old ? [] : r.badges.map((id) => t.badge(/** @type {any} */ (BADGES.find((b) => b.id === id))[LANG][0]))), ...(old ? [] : r.stamps.map(t.stamp))].filter(Boolean);
    if (!r.gained && !lines.length) return;
    // The drawings are loaded only when a badge is won; without them the notice still says its name.
    const won = old ? [] : r.badges.slice(0, 3), medals = won.length ? await import('./medals.js').then((m) => won.map((id) => m.medal(id, 'note')).join(''), () => '') : '';
    const head = document.createElement('b'); head.textContent = r.gained ? (old ? t.already : t.gained)(r.gained) : /** @type {string} */ (lines.shift());
    note.replaceChildren(head, ...lines.slice(0, 3).map((x) => Object.assign(document.createElement('span'), { textContent: x })));
    if (medals) { const row = document.createElement('div'); row.className = 'medals'; row.innerHTML = medals; note.prepend(row); }
    note.classList.add('show'); clearTimeout(timer); timer = window.setTimeout(() => note.classList.remove('show'), medals ? 7000 : 4500);
  };
  let first = true;
  show(update()); first = false;
  document.addEventListener(PROGRESS_EVENT, () => show(update()));
  // Points won in another tab, or a page that comes back from the history.
  addEventListener('storage', update); addEventListener('pageshow', (e) => { if (e.persisted) update(); });
}
