// The pages of the aviation lab as search engines and link previews get them: the <head> (from src/seo.js) and a readable
// text for whoever does not run JavaScript. Pure: HTML in, HTML out. Used by scripts/localize-heads.mjs and check-seo.mjs.
import { seo } from '../../src/seo.js';
import { CATALOG, GROUPS, hrefOf, LOGBOOK } from '../../src/labs/hub/catalog.js';
import { UI as HUB } from '../../src/labs/hub/i18n.js';
import { LEVELS as C172_LEVELS } from '../../src/labs/c172/content/lessons.js';
import { MANEUVERS } from '../../src/labs/c172/lib/maneuvers.js';
import { GLOSSARY as C172_WORDS } from '../../src/labs/c172/content/glossary.js';
import { LESSONS as LDG_LESSONS } from '../../src/labs/ldg/content/lessons.js';
import { GUIDE as LDG_GUIDE } from '../../src/labs/ldg/content/guide.js';
import { GLOSSARY as LDG_WORDS } from '../../src/labs/ldg/content/glossary.js';
import { LESSONS as TKO_LESSONS } from '../../src/labs/tko/content/lessons.js';
import { LEVELS as PFD_LEVELS } from '../../src/labs/pfd/content/exercises.js';
import { GUIDE as PFD_GUIDE } from '../../src/labs/pfd/content/guide.js';
import { GLOSSARY as PFD_WORDS } from '../../src/labs/pfd/content/glossary.js';
import { LEVELS as E6B_LEVELS } from '../../src/labs/e6b/content/exercises.js';
import { GUIDE as E6B_GUIDE } from '../../src/labs/e6b/content/guide.js';
import { GLOSSARY as E6B_WORDS } from '../../src/labs/e6b/content/glossary.js';
import { LESSONS as G1000_LESSONS } from '../../src/labs/g1000/content/lessons.js';
import { GLOSSARY as G1000_WORDS } from '../../src/labs/g1000/content/glossary.js';
import { LESSONS as CHART_LESSONS } from '../../src/labs/chart/content/lessons.js';
import { FLIGHTS as CHART_FLIGHTS } from '../../src/labs/chart/content/flights.js';
import { TOURS as TOURS_737 } from '../../src/labs/ovh/content/tours-737.js';
import { TOURS as TOURS_A320 } from '../../src/labs/ovh/content/tours-a320.js';
import { MODULES } from '../../src/labs/wx/content/modules.js';
import { GLOSSARY as WX_WORDS } from '../../src/labs/wx/content/glossary.js';
import { BADGES } from '../../src/labs/shared/pilot/badges.js';
import { GROUPS as MCDU_GROUPS, LEVELS as MCDU_LEVELS } from '../../src/labs/mcdu/levels.js';
import { STATIC_EN } from '../../src/labs/mcdu/i18n.js';

/** @typedef {'es'|'en'} Lang */
/** A page: its key in seo.js, its type for search engines and its picture in public/images/labs/. */
export const PAGES = [
  { key: 'hub', path: 'labs/', type: 'CollectionPage', image: 'aviation-lab' },
  { key: 'logbook', path: 'labs/logbook/', type: 'WebPage', image: 'aviation-lab' },
  ...CATALOG.map((l) => ({ key: l.id, path: `labs/${l.path}/`, type: ['g1000', 'chart', 'wx'].includes(l.id) ? 'Course' : 'WebApplication', image: l.id })),
];
export const pageOf = (/** @type {string} */ key) => PAGES.find((p) => p.key === key) ?? PAGES[0];
const SITE = 'https://www.qub-its.com', PUBLISHER = { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'Qub-its', url: `${SITE}/` };

export const esc = (/** @type {string} */ s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
/** Replaces exactly one match, so that a change of the markup stops the build. @param {string} html @param {RegExp} pattern @param {(...m: string[]) => string} to @param {string} label */
export function replaceOnce(html, pattern, to, label) {
  const n = html.match(new RegExp(pattern.source, 'g'))?.length ?? 0;
  if (n !== 1) throw new Error(`lab-pages: expected one ${label}, found ${n}`);
  return html.replace(pattern, to);
}

/** @param {typeof PAGES[number]} page @param {Lang} lang */
export function jsonLd(page, lang) {
  const meta = seo[page.key][lang], free = { '@type': 'Offer', price: '0', priceCurrency: 'USD' };
  const node = { '@type': page.type, '@id': `${meta.url}#${{ WebApplication: 'app', Course: 'course' }[page.type] ?? 'page'}`, name: meta.name, url: meta.url, description: meta.description, image: imageUrl(page), inLanguage: lang };
  if (page.type === 'WebApplication') Object.assign(node, { applicationCategory: 'EducationalApplication', operatingSystem: 'Web', browserRequirements: 'Requires JavaScript', isAccessibleForFree: true, offers: free, publisher: PUBLISHER });
  if (page.type === 'Course') Object.assign(node, { isAccessibleForFree: true, provider: PUBLISHER, offers: { ...free, category: 'Free' } });
  const crumbs = [['Qub-its', seo.home[lang].url], ['Labs', seo.hub[lang].url], [meta.name, meta.url]];
  if (page.key === 'hub') crumbs.splice(1, 1);
  const graph = [{ ...node, isPartOf: { '@id': `${SITE}/#website` } }, { '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) }];
  // The list of courses for search engines: three pages at least, each one marked as a Course.
  if (page.key === 'hub') graph.push({ '@type': 'ItemList', itemListElement: PAGES.filter((p) => p.type === 'Course').map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: seo[p.key][lang].url })) });
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c');
}
const imageUrl = (/** @type {typeof PAGES[number]} */ page) => `${SITE}/images/labs/${page.image}.jpg`;

/** Writes the whole <head> of a page in one language. Doing it twice changes nothing. @param {string} html @param {typeof PAGES[number]} page @param {Lang} lang */
export function withHead(html, page, lang) {
  const meta = seo[page.key][lang], es = seo[page.key].es.url, en = seo[page.key].en.url;
  html = replaceOnce(html, /<html lang="[a-z]+"/, () => `<html lang="${lang}"`, 'html lang');
  html = replaceOnce(html, /<title>[^<]*<\/title>/, () => `<title>${esc(meta.title)}</title>`, 'title');
  html = replaceOnce(html, /(<link rel="canonical" href=")[^"]*(")/, (_, a, b) => a + meta.url + b, 'canonical');
  for (const [l, href] of [['es', es], ['en', en], ['x-default', es]]) html = replaceOnce(html, new RegExp(`(<link rel="alternate" hreflang="${l}" href=")[^"]*(")`), (_, a, b) => a + href + b, `hreflang ${l}`);
  const metas = {
    description: meta.description, 'og:locale': meta.ogLocale, 'og:locale:alternate': lang === 'es' ? 'en_US' : 'es_ES', 'og:title': meta.title, 'og:description': meta.ogDescription, 'og:url': meta.url,
    'og:image': imageUrl(page), 'og:image:width': '1200', 'og:image:height': '630', 'og:image:alt': meta.imageAlt,
    'twitter:card': 'summary_large_image', 'twitter:title': meta.title, 'twitter:description': meta.ogDescription, 'twitter:image': imageUrl(page),
  };
  for (const [key, value] of Object.entries(metas)) html = replaceOnce(html, new RegExp(`(<meta (?:name|property)="${key}" content=")[^"]*(")`), (_, a, b) => a + esc(value) + b, key);
  return replaceOnce(html, /(<script type="application\/ld\+json">)[\s\S]*?(<\/script>)/, (_, a, b) => `${a}\n${jsonLd(page, lang)}\n${b}`, 'JSON-LD');
}

const T = {
  es: { levels: 'Niveles', lessons: 'Lecciones', maneuvers: 'Maniobras con nota', guide: 'Guía', words: 'Glosario', flights: 'Vuelos con nota', tours: 'Recorridos guiados', modules: 'Módulos', badges: 'Insignias', more: 'Más simuladores y cursos', all: 'Lab de aviación', js: 'Para usar esta página hace falta activar JavaScript en el navegador.' },
  en: { levels: 'Levels', lessons: 'Lessons', maneuvers: 'Graded manoeuvres', guide: 'Guide', words: 'Glossary', flights: 'Graded flights', tours: 'Guided tours', modules: 'Modules', badges: 'Badges', more: 'More simulators and courses', all: 'Aviation lab', js: 'This page needs JavaScript to be turned on in the browser.' },
};
/** What each page teaches: [title, [[name, text?], ...]]. It comes from the content of the page itself. @param {string} key @param {Lang} l @returns {[string, string[][]][]} */
export function outline(key, l) {
  const t = T[l], words = (/** @type {any[]} */ g) => /** @type {[string, string[][]]} */ ([t.words, [[g.map((x) => (x.n ?? x.word)[l]).join(' · ')]]]);
  const named = (/** @type {any[]} */ list, /** @type {string} */ text = '') => list.map((x) => [(x.name ?? x.title)[l], ...(text ? [x[text][l]] : [])]);
  switch (key) {
    case 'c172': return [[t.levels, named(C172_LEVELS, 'intro')], [t.maneuvers, named(MANEUVERS)], words(C172_WORDS)];
    case 'ldg': return [[t.lessons, named(LDG_LESSONS)], [t.guide, named(LDG_GUIDE)], words(LDG_WORDS)];
    case 'tko': return [[t.lessons, named(TKO_LESSONS, 'task')]];
    case 'pfd': return [[t.levels, named(PFD_LEVELS, 'intro')], [t.guide, PFD_GUIDE[l].map((g) => [g.title])], words(PFD_WORDS)];
    case 'e6b': return [[t.levels, named(E6B_LEVELS, 'intro')], [t.guide, E6B_GUIDE[l].map((g) => [g.title])], words(E6B_WORDS)];
    case 'g1000': return [[t.lessons, G1000_LESSONS.map((x) => [x.title[l], `${x.objectives[l].join('. ')}.`])], words(G1000_WORDS)];
    case 'chart': return [[t.lessons, named(CHART_LESSONS, 'about')], [t.flights, named(CHART_FLIGHTS, 'about')]];
    case 'ovh': return [[t.tours, named(TOURS_737, 'about')]];
    case 'ovh320': return [[t.tours, named(TOURS_A320, 'about')]];
    case 'wx': return [[t.modules, MODULES.map((m) => [m.name[l], `${m.say[l]}. ${m.lessons.map(([, title]) => /** @type {any} */ (title)[l]).join(' · ')}`])], words(WX_WORDS)];
    case 'logbook': return [[t.badges, BADGES.map((b) => b[l])]];
    case 'mcdu': return Object.entries(MCDU_GROUPS).map(([id, g]) => [g[l], named(MCDU_LEVELS.filter((x) => x.group === id), 'intro')]);
    default: return [];
  }
}
const sections = (/** @type {[string, string[][]][]} */ list) => list.map(([title, items]) => `<h2>${esc(title)}</h2>${items.length === 1 && items[0].length === 1 ? `<p>${esc(items[0][0])}</p>` : `<ul>${items.map(([name, text]) => `<li><b>${esc(name)}</b>${text ? ` ${esc(text)}` : ''}</li>`).join('')}</ul>`}`).join('\n');
const links = (/** @type {typeof CATALOG} */ labs, /** @type {Lang} */ l) => `<ul>${labs.map((x) => `<li><a href="${hrefOf(l, x.path)}">${esc(x.name[l])}</a> ${esc(x.about[l])}</li>`).join('')}</ul>`;

// Only while the page loads: src/labs/shared/boot.js takes it away when the trainer is ready to draw.
const STYLE = '<style>.first{box-sizing:border-box;max-width:760px;margin:0 auto;padding:32px 20px;color:#e4eaef;font:16px/1.55 "IBM Plex Sans",system-ui,sans-serif}.first h1{font-size:30px;line-height:1.2;margin:16px 0 8px}.first h2{font-size:19px;margin:28px 0 8px}.first ul{padding-left:20px}.first li{margin:6px 0}.first a{color:#3ccbe8}</style>';
/** The text of a page before its trainer starts. @param {typeof PAGES[number]} page @param {Lang} l */
export function firstText(page, l) {
  const t = T[l], meta = seo[page.key][l], hub = page.key === 'hub', others = CATALOG.filter((x) => x.id !== page.key);
  const body = hub ? GROUPS.map((g) => `<h2>${esc(g[l][0])}</h2><p>${esc(g[l][1])}</p>${links(CATALOG.filter((x) => x.group === g.id), l)}`).join('\n') : `${sections(outline(page.key, l))}\n<h2>${t.more}</h2>${links(others, l)}`;
  const nav = hub ? `<a href="${seo.home[l].url.replace(SITE, '')}">Qub-its</a> · <a href="${hrefOf(l, LOGBOOK.path)}">${esc(HUB[l].logbook)}</a>` : `<a href="${l === 'en' ? '/en' : ''}/labs/">${t.all}</a>`;
  const other = l === 'es' ? 'en' : 'es', path = seo[page.key][other].url.replace(SITE, '');
  return `<div class="first">${STYLE}<nav>${nav} · <a href="${path}" hreflang="${other}" lang="${other}">${other === 'en' ? 'English' : 'Español'}</a></nav>
<h1>${esc(meta.name)}</h1><p>${esc(meta.description)}</p><noscript><p>${t.js}</p></noscript>
${body}</div>`;
}

/** The MCDU page is written in Spanish in its HTML: the same translation that trainer.js makes, done beforehand. @param {string} html */
export function mcduEnglish(html) {
  const text = (/** @type {string} */ k) => { if (typeof STATIC_EN[k] !== 'string') throw new Error(`lab-pages: no English for "${k}"`); return STATIC_EN[k]; };
  html = html.replace(/<[a-z][^>]* data-i18n-attr="([a-z-]+):(\w+)"[^>]*>/g, (tag, attr, k) => tag.replace(new RegExp(` ${attr}="[^"]*"`), () => ` ${attr}="${esc(text(k))}"`));
  html = html.replace(/(<([a-z][a-z0-9]*)[^>]* data-i18n(-html)?="(\w+)"[^>]*>)([\s\S]*?)(<\/\2>)/g, (_, open, tag, raw, k, inner, close) => {
    if (inner.includes(`<${tag}>`) || inner.includes(`<${tag} `)) throw new Error(`lab-pages: "${k}" holds another <${tag}>`);
    return open + (raw ? text(k) : esc(text(k))) + close;
  });
  html = replaceOnce(html, /<a class="btn" id="langLink"[^>]*>EN<\/a>/, () => '<a class="btn" id="langLink" href="/labs/mcdu-trainer/" lang="es" aria-label="Cambiar a español">ES</a>', 'langLink');
  html = replaceOnce(html, /(id="backLink" href=")\/labs\//, (_, a) => `${a}/en/labs/`, 'backLink');
  return replaceOnce(html, /(id="ldgLink" href=")\/labs\//, (_, a) => `${a}/en/labs/`, 'ldgLink');
}

/** Puts the readable text in the page. @param {string} html @param {typeof PAGES[number]} page @param {Lang} lang */
export function withText(html, page, lang) {
  if (page.key !== 'mcdu') return replaceOnce(html, /<div id="app"><\/div>/, () => `<div id="app">${firstText(page, lang)}</div>`, 'empty #app');
  // renderLevels() empties #levels before drawing, so the list of levels needs no cleaning.
  return replaceOnce(lang === 'en' ? mcduEnglish(html) : html, /<div id="levels"><\/div>/, () => `<div id="levels">${sections(outline('mcdu', lang)).replaceAll('h2>', 'h3>')}</div>`, 'empty #levels');
}
