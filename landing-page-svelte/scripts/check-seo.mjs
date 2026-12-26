// Checks what search engines and link previews get from the lab pages: head, readable text, structured data and pictures.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { jsonLd, mcduEnglish, outline, PAGES, withHead, withText } from './lib/lab-pages.mjs';
import { seo } from '../src/seo.js';

const root = join(import.meta.dirname, '..'), read = (/** @type {string} */ f) => readFileSync(join(root, f), 'utf8');
let passed = 0, failed = 0;
const test = (/** @type {string} */ name, /** @type {() => void} */ fn) => { try { fn(); passed++; console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message}`); } };
const LANGS = /** @type {const} */ (['es', 'en']), source = (/** @type {typeof PAGES[number]} */ p) => read(`${p.path}index.html`);
const plain = (/** @type {string} */ html) => html.slice(html.indexOf('<body')).replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('the head of every page matches src/seo.js (if not: node scripts/localize-heads.mjs --source)', () => { for (const p of PAGES) assert.equal(withHead(source(p), p, 'es'), source(p), p.key); });
test('titles up to 65 characters and descriptions from 110 to 160, all different', () => {
  const seen = new Set();
  for (const p of PAGES) for (const l of LANGS) {
    const { title, description, name, imageAlt } = seo[p.key][l], at = `${p.key} ${l}`;
    assert.ok(title.length <= 65, `${at}: title of ${title.length}`); assert.ok(description.length >= 110 && description.length <= 160, `${at}: description of ${description.length}`);
    assert.ok(name && imageAlt && !/logo/i.test(imageAlt), at); for (const x of [title, description]) { assert.ok(!seen.has(x), `${at}: repeated`); seen.add(x); }
  }
});
test('every page can be read without JavaScript, in its language, with one h1 and links to the lab', () => {
  for (const p of PAGES) for (const l of LANGS) {
    const html = withText(withHead(source(p), p, l), p, l), at = `${p.key} ${l}`;
    assert.ok(plain(html).length > 1200, `${at}: ${plain(html).length} characters`); assert.equal(html.match(/<h1/g)?.length, 1, at);
    assert.ok(!/undefined|\[object/.test(plain(html)), at); assert.ok(html.includes(l === 'en' ? 'href="/en/labs/' : 'href="/labs/'), at);
    if (l === 'en') assert.ok(!/ (para|el|los|una|que) /.test(plain(html)), `${at}: Spanish text`);
  }
  for (const p of PAGES.filter((x) => x.key !== 'hub')) assert.ok(outline(p.key, 'es').length, p.key);
});
test('the English MCDU page leaves no Spanish in what trainer.js translates', () => { const html = mcduEnglish(source(PAGES.find((p) => p.key === 'mcdu') ?? PAGES[0])); for (const w of ['Glosario', 'Guía', 'Ejercicios', 'Buscar', 'Cómo se usa', 'Teclado']) assert.ok(!plain(html).includes(w), w); });
test('courses are marked as courses, with a provider that has a name', () => {
  for (const l of LANGS) {
    for (const p of PAGES) { const [node, crumbs] = JSON.parse(jsonLd(p, l))['@graph']; assert.equal(node['@type'], p.type); assert.equal(crumbs.itemListElement.at(-1).item, seo[p.key][l].url); if (p.type === 'Course') assert.equal(node.provider.name, 'Qub-its'); }
    const list = JSON.parse(jsonLd(PAGES[0], l))['@graph'][2].itemListElement; assert.ok(list.length >= 3); assert.ok(list.every((/** @type {any} */ x) => x.url.startsWith('https://www.qub-its.com/')));
  }
});
test('pictures to share: 1200 × 630 and under 180 KB', () => {
  for (const image of new Set(PAGES.map((p) => p.image))) {
    const f = join(root, `public/images/labs/${image}.jpg`), b = readFileSync(f); assert.ok(statSync(f).size < 180 * 1024, `${image}: ${statSync(f).size} bytes`);
    let i = 2; while (!(b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2)) i += 2 + b.readUInt16BE(i + 2);
    assert.deepEqual([b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)], [1200, 630], image);
  }
});
test('every trainer clears the text before drawing', () => { for (const p of PAGES.filter((x) => x.key !== 'mcdu')) { const main = source(p).match(/src="\/(src\/labs\/[^"]+)"/)?.[1] ?? ''; assert.ok(read(main).includes('appRoot()'), main); } });
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
