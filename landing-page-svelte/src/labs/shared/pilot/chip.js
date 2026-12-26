// The score inside a trainer: a chip in the header that leads to the logbook, and a short notice when an exercise gives
// points. Plain JS, because not every trainer is Svelte. It works only when a trainer stores progress, never in its loop.
import { BADGES } from './badges.js';
import { RANKS } from './points.js';
import { PROGRESS_EVENT, sync } from './store.js';

const LANG = /^\/en(\/|$)/.test(location.pathname) || new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'es';
const t = {
  es: { points: (n) => `${n} puntos`, open: (r, n) => `Bitácora de piloto: ${r}, ${n} puntos`, gained: (n) => `+${n} puntos`, already: (n) => `Ya tienes ${n} puntos por lo que completaste`, rank: (r) => `Nuevo rango: ${r}`, badge: (b) => `Insignia ganada: ${b}`, badges: (n) => `${n} insignias ganadas`, more: (n) => `y ${n} más en tu bitácora`, stamp: (s) => `${s.length > 1 ? 'Sellos nuevos' : 'Sello nuevo'}: ${s.join(', ')}`, href: '/labs/logbook/' },
  en: { points: (n) => `${n} points`, open: (r, n) => `Pilot logbook: ${r}, ${n} points`, gained: (n) => `+${n} points`, already: (n) => `You already have ${n} points for what you completed`, rank: (r) => `New rank: ${r}`, badge: (b) => `Badge earned: ${b}`, badges: (n) => `${n} badges earned`, more: (n) => `and ${n} more in your logbook`, stamp: (s) => `${s.length > 1 ? 'New stamps' : 'New stamp'}: ${s.join(', ')}`, href: '/en/labs/logbook/' },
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
.pilot-note .medals span{flex:0 1 96px;font-size:13px;line-height:1.25}
.pilot-note .medals svg{display:block;width:100%;height:auto;margin:0 auto 4px}
.pilot-note .medals span:only-child{flex-basis:112px}
.pilot-note.show .medals svg{animation:pilot-medal .55s cubic-bezier(.2,1.5,.4,1) both}
.pilot-note.show .medals span+span svg{animation-delay:.12s}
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
    const old = r.isNew && first, won = old ? [] : r.badges.map((id) => /** @type {any} */ (BADGES.find((b) => b.id === id))), points = r.gained ? (old ? t.already : t.gained)(r.gained) : '';
    const rank = r.promoted ? t.rank(RANKS[r.rank][LANG]) : '', stamps = old || !r.stamps.length ? '' : t.stamp(r.stamps), el = (/** @type {string} */ tag, /** @type {string} */ textContent) => Object.assign(document.createElement(tag), { textContent });
    const [head, ...lines] = (won.length ? [won.length > 1 ? t.badges(won.length) : t.badge(won[0][LANG][0]), won.length > 1 ? '' : won[0][LANG][1], points, rank, stamps] : points ? [points, rank, stamps] : [rank, stamps]).filter(Boolean);
    if (!head) return;
    // The drawings are loaded only when a badge is won; without them the notice still says the names.
    const row = el('div', ''), shown = won.slice(0, 3), m = won.length ? await import('./medals.js').catch(() => null) : null;
    row.className = 'medals';
    for (const b of shown) { const one = el('span', ''); if (m) one.innerHTML = m.medal(b.id, 'note'); if (won.length > 1) one.append(b[LANG][0]); row.append(one); }
    if (won.length > shown.length) lines.unshift(t.more(won.length - shown.length));
    note.replaceChildren(...(won.length ? [row] : []), el('b', head), ...lines.map((x) => el('span', x)));
    note.classList.add('show'); clearTimeout(timer); timer = window.setTimeout(() => note.classList.remove('show'), won.length ? 7000 : 4500);
  };
  let first = true;
  show(update()); first = false;
  document.addEventListener(PROGRESS_EVENT, () => show(update()));
  // Points won in another tab, or a page that comes back from the history.
  addEventListener('storage', update); addEventListener('pageshow', (e) => { if (e.persisted) update(); });
}
