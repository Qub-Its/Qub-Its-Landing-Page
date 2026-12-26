// Runs after `vite build`. Both pages are single HTML files whose <head> is written in Spanish;
// crawlers and link previews that do not run JavaScript would otherwise see Spanish metadata on
// the /en/ URLs. This writes English copies with a static English <head> into dist/en/.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seo } from '../src/seo.js';

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const attr = (value) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

function replaceOnce(html, pattern, replacement, label) {
  const matches = html.match(new RegExp(pattern.source, 'g')) || [];
  if (matches.length !== 1) throw new Error(`localize-heads: expected one ${label}, found ${matches.length}`);
  return html.replace(pattern, replacement);
}

const setMeta = (html, key, value) =>
  replaceOnce(html, new RegExp(`(<meta (?:name|property)="${key}" content=")[^"]*(")`), `$1${attr(value)}$2`, key);

function localizeHead(html, meta, editJsonLd) {
  html = replaceOnce(html, /<html lang="[a-z]+"/, `<html lang="${meta.lang}"`, 'html lang');
  html = replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${attr(meta.title)}</title>`, 'title');
  html = replaceOnce(html, /(<link rel="canonical" href=")[^"]*(")/, `$1${meta.url}$2`, 'canonical');
  const basePath = meta.url.replace(/^https:\/\/www\.qub-its\.com/, '').replace(/^\/en\//, '/');
  const spanishUrl = `${seo.home.es.url.replace(/\/$/, '')}${basePath}`;
  const englishUrl = `${seo.home.en.url.replace(/\/$/, '')}${basePath}`;
  for (const [lang, href] of [['es', spanishUrl], ['en', englishUrl], ['x-default', spanishUrl]]) {
    const escapedHref = href.replaceAll('&', '&amp;');
    const link = new RegExp(`<link rel="alternate" hreflang="${lang}" href="[^"]*"\\s*/?>`);
    if (link.test(html)) {
      html = html.replace(link, `<link rel="alternate" hreflang="${lang}" href="${escapedHref}" />`);
    } else {
      html = html.replace('</head>', `    <link rel="alternate" hreflang="${lang}" href="${escapedHref}" />\n  </head>`);
    }
  }
  html = setMeta(html, 'description', meta.description);
  html = setMeta(html, 'og:locale', meta.ogLocale);
  html = setMeta(html, 'og:locale:alternate', 'es_ES');
  html = setMeta(html, 'og:title', meta.title);
  html = setMeta(html, 'og:description', meta.ogDescription);
  html = setMeta(html, 'og:url', meta.url);
  html = setMeta(html, 'og:image:alt', meta.imageAlt);
  html = setMeta(html, 'twitter:title', meta.title);
  html = setMeta(html, 'twitter:description', meta.ogDescription);
  return replaceOnce(html, /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_, open, json, close) => {
    const data = JSON.parse(json);
    editJsonLd(data['@graph']);
    return `${open}\n${JSON.stringify(data)}\n${close}`;
  }, 'JSON-LD');
}

// The Spanish head lives in the HTML files; fail the build if it drifts from src/seo.js.
function readSpanish(relativePath, meta) {
  const html = readFileSync(join(dist, relativePath), 'utf8');
  for (const value of [`<title>${attr(meta.title)}</title>`, `content="${attr(meta.description)}"`, `href="${meta.url}"`]) {
    if (!html.includes(value)) throw new Error(`localize-heads: dist/${relativePath} is out of sync with src/seo.js (${value})`);
  }
  return html;
}

function write(relativePath, html) {
  const file = join(dist, relativePath);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
  console.log(`localize-heads: wrote dist/${relativePath}`);
}

const byType = (graph, type) => graph.find((node) => node['@type'] === type);

const home = seo.home.en;
write('en/index.html', localizeHead(readSpanish('index.html', seo.home.es), home, (graph) => {
  byType(graph, 'Organization').description = 'Digital product studio and custom software development.';
  byType(graph, 'ProfessionalService').description = 'Custom software development, web platforms, and digital products.';
}));

const mcdu = seo.mcdu.en;
write('en/labs/mcdu-trainer/index.html', localizeHead(readSpanish('labs/mcdu-trainer/index.html', seo.mcdu.es), mcdu, (graph) => {
  const app = byType(graph, 'WebApplication');
  Object.assign(app, { '@id': `${mcdu.url}#app`, name: 'A320 MCDU Trainer', url: mcdu.url, description: mcdu.description, inLanguage: 'en' });
  const [site, labs, page] = byType(graph, 'BreadcrumbList').itemListElement;
  site.item = seo.home.en.url;
  labs.item = seo.hub.en.url;
  Object.assign(page, { name: 'A320 MCDU Trainer', item: mcdu.url });
}));

const pfd = seo.pfd.en;
write('en/labs/pfd-trainer/index.html', localizeHead(readSpanish('labs/pfd-trainer/index.html', seo.pfd.es), pfd, (graph) => {
  const app = byType(graph, 'WebApplication');
  Object.assign(app, { '@id': `${pfd.url}#app`, name: 'A320 PFD Trainer', url: pfd.url, description: pfd.description, inLanguage: 'en' });
  const [site, labs, page] = byType(graph, 'BreadcrumbList').itemListElement;
  site.item = seo.home.en.url;
  labs.item = seo.hub.en.url;
  Object.assign(page, { name: 'A320 PFD Trainer', item: pfd.url });
}));

const e6b = seo.e6b.en;
write('en/labs/e6b-trainer/index.html', localizeHead(readSpanish('labs/e6b-trainer/index.html', seo.e6b.es), e6b, (graph) => {
  const app = byType(graph, 'WebApplication');
  Object.assign(app, { '@id': `${e6b.url}#app`, name: 'E6B Flight Computer Trainer', url: e6b.url, description: e6b.description, inLanguage: 'en' });
  const [site, labs, page] = byType(graph, 'BreadcrumbList').itemListElement;
  site.item = seo.home.en.url;
  labs.item = seo.hub.en.url;
  Object.assign(page, { name: 'E6B Flight Computer Trainer', item: e6b.url });
}));

const g1000 = seo.g1000.en;
write('en/labs/g1000-trainer/index.html', localizeHead(readSpanish('labs/g1000-trainer/index.html', seo.g1000.es), g1000, (graph) => {
  const course = byType(graph, 'Course');
  Object.assign(course, { '@id': `${g1000.url}#course`, name: 'G1000 Course', url: g1000.url, description: g1000.description, inLanguage: 'en' });
  const [site, labs, page] = byType(graph, 'BreadcrumbList').itemListElement;
  site.item = seo.home.en.url;
  labs.item = seo.hub.en.url;
  Object.assign(page, { name: 'G1000 Course', item: g1000.url });
}));

const hub = seo.hub.en;
write('en/labs/index.html', localizeHead(readSpanish('labs/index.html', seo.hub.es), hub, (graph) => {
  Object.assign(byType(graph, 'CollectionPage'), { '@id': `${hub.url}#page`, name: 'Aviation lab', url: hub.url, description: hub.description, inLanguage: 'en' });
  const [site, page] = byType(graph, 'BreadcrumbList').itemListElement;
  site.item = seo.home.en.url;
  Object.assign(page, { name: 'Aviation lab', item: hub.url });
}));

const logbook = seo.logbook.en;
write('en/labs/logbook/index.html', localizeHead(readSpanish('labs/logbook/index.html', seo.logbook.es), logbook, (graph) => {
  Object.assign(byType(graph, 'WebPage'), { '@id': `${logbook.url}#page`, name: 'Pilot logbook', url: logbook.url, description: logbook.description, inLanguage: 'en' });
  const [site, labs, page] = byType(graph, 'BreadcrumbList').itemListElement;
  site.item = seo.home.en.url;
  labs.item = seo.hub.en.url;
  Object.assign(page, { name: 'Pilot logbook', item: logbook.url });
}));

const ldg = seo.ldg.en;
write('en/labs/landing-trainer/index.html', localizeHead(readSpanish('labs/landing-trainer/index.html', seo.ldg.es), ldg, (graph) => {
  const app = byType(graph, 'WebApplication');
  Object.assign(app, { '@id': `${ldg.url}#app`, name: 'A320 Landing Simulator', url: ldg.url, description: ldg.description, inLanguage: 'en' });
  const [site, labs, page] = byType(graph, 'BreadcrumbList').itemListElement;
  site.item = seo.home.en.url;
  labs.item = seo.hub.en.url;
  Object.assign(page, { name: 'A320 Landing Simulator', item: ldg.url });
}));

const tko = seo.tko.en;
write('en/labs/takeoff-trainer/index.html', localizeHead(readSpanish('labs/takeoff-trainer/index.html', seo.tko.es), tko, (graph) => {
  const app = byType(graph, 'WebApplication');
  Object.assign(app, { '@id': `${tko.url}#app`, name: '737 MAX Takeoff Simulator', url: tko.url, description: tko.description, inLanguage: 'en' });
  const [site, labs, page] = byType(graph, 'BreadcrumbList').itemListElement;
  site.item = seo.home.en.url;
  labs.item = seo.hub.en.url;
  Object.assign(page, { name: '737 MAX Takeoff Simulator', item: tko.url });
}));

const c172 = seo.c172.en;
write('en/labs/c172-trainer/index.html', localizeHead(readSpanish('labs/c172-trainer/index.html', seo.c172.es), c172, (graph) => {
  const app = byType(graph, 'WebApplication');
  Object.assign(app, { '@id': `${c172.url}#app`, name: 'C172 Simulator', url: c172.url, description: c172.description, inLanguage: 'en' });
  const [site, labs, page] = byType(graph, 'BreadcrumbList').itemListElement;
  site.item = seo.home.en.url;
  labs.item = seo.hub.en.url;
  Object.assign(page, { name: 'C172 Simulator', item: c172.url });
}));

const ovh = seo.ovh.en;
write('en/labs/737-overhead/index.html', localizeHead(readSpanish('labs/737-overhead/index.html', seo.ovh.es), ovh, (graph) => {
  const app = byType(graph, 'WebApplication');
  Object.assign(app, { '@id': `${ovh.url}#app`, name: '737 MAX Overhead Panel', url: ovh.url, description: ovh.description, inLanguage: 'en' });
  const [site, labs, page] = byType(graph, 'BreadcrumbList').itemListElement;
  site.item = seo.home.en.url;
  labs.item = seo.hub.en.url;
  Object.assign(page, { name: '737 MAX Overhead Panel', item: ovh.url });
}));

const ovh320 = seo.ovh320.en;
write('en/labs/a320-overhead/index.html', localizeHead(readSpanish('labs/a320-overhead/index.html', seo.ovh320.es), ovh320, (graph) => {
  const app = byType(graph, 'WebApplication');
  Object.assign(app, { '@id': `${ovh320.url}#app`, name: 'A320 Overhead Panel', url: ovh320.url, description: ovh320.description, inLanguage: 'en' });
  const [site, labs, page] = byType(graph, 'BreadcrumbList').itemListElement;
  site.item = seo.home.en.url;
  labs.item = seo.hub.en.url;
  Object.assign(page, { name: 'A320 Overhead Panel', item: ovh320.url });
}));

const wx = seo.wx.en;
write('en/labs/weather-course/index.html', localizeHead(readSpanish('labs/weather-course/index.html', seo.wx.es), wx, (graph) => {
  const app = byType(graph, 'WebApplication');
  Object.assign(app, { '@id': `${wx.url}#app`, name: 'Weather for Pilots', url: wx.url, description: wx.description, inLanguage: 'en' });
  const [site, labs, page] = byType(graph, 'BreadcrumbList').itemListElement;
  site.item = seo.home.en.url;
  labs.item = seo.hub.en.url;
  Object.assign(page, { name: 'Weather for Pilots', item: wx.url });
}));

const chart = seo.chart.en;
write('en/labs/chart-trainer/index.html', localizeHead(readSpanish('labs/chart-trainer/index.html', seo.chart.es), chart, (graph) => {
  const app = byType(graph, 'WebApplication');
  Object.assign(app, { '@id': `${chart.url}#app`, name: 'Navigation Charts', url: chart.url, description: chart.description, inLanguage: 'en' });
  const [site, labs, page] = byType(graph, 'BreadcrumbList').itemListElement;
  site.item = seo.home.en.url;
  labs.item = seo.hub.en.url;
  Object.assign(page, { name: 'Navigation Charts', item: chart.url });
}));
