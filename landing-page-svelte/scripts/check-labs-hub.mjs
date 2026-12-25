// Checks the index of the aviation lab: every trainer is listed once, with its texts, picture, page, address and place in the flight.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CATALOG, GROUPS, hrefOf, LOGBOOK, PHASES, PROFILE } from '../src/labs/hub/catalog.js';
import { UI } from '../src/labs/hub/i18n.js';
import { LABS } from '../src/labs/shared/pilot/points.js';

const root = join(import.meta.dirname, '..'), read = (/** @type {string} */ f) => readFileSync(join(root, f), 'utf8');
let passed = 0, failed = 0;
const test = (/** @type {string} */ name, /** @type {() => void} */ fn) => { try { fn(); passed++; console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message}`); } };
const paths = [...CATALOG, LOGBOOK].map((l) => l.path);

test('every page of labs/ is in the index, once', () => assert.deepEqual([...paths].sort(), readdirSync(join(root, 'labs'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()));
test('every trainer that gives points is in the index with the same id', () => { for (const id of LABS) assert.ok(CATALOG.some((l) => l.id === id), id); });
test('texts in both languages', () => {
  for (const l of CATALOG) {
    for (const k of /** @type {const} */ (['craft', 'name', 'short', 'about'])) for (const lang of /** @type {const} */ (['es', 'en'])) assert.ok(l[k][lang]?.trim(), `${l.id} ${k} ${lang}`);
    assert.equal(l.tags.es.length, l.tags.en.length, l.id); assert.notEqual(l.about.es, l.about.en, l.id);
  }
  assert.deepEqual(Object.keys(UI.es), Object.keys(UI.en));
  for (const g of GROUPS) assert.ok(g.es.length === 2 && g.en.length === 2 && UI.es.nav[g.id] && UI.en.nav[g.id], g.id);
});
test('every trainer has a group, and a phase of the flight; no phase is empty', () => {
  for (const l of CATALOG) { assert.ok(GROUPS.some((g) => g.id === l.group), l.id); assert.ok(PHASES.some((p) => p.id === l.phase), l.id); }
  for (const p of PHASES) assert.ok([...CATALOG, LOGBOOK].some((l) => l.phase === p.id), p.id);
  assert.ok(PROFILE.startsWith('M0 100'));
});
test('pictures exist and stay light', () => { for (const id of [...CATALOG.map((l) => l.id), 'hero-phone', 'hero']) { const f = join(root, `src/labs/hub/img/${id}.webp`); assert.ok(existsSync(f), id); assert.ok(statSync(f).size < (id === 'hero' ? 90 : 40) * 1024, `${id}: ${statSync(f).size} bytes`); } });
test('the home page shows a few, and one is the first step', () => { const n = CATALOG.filter((l) => l.home).length; assert.ok(n >= 2 && n <= 4, `${n}`); assert.equal(CATALOG.filter((l) => l.first).length, 1); });
test('build entry, sitemap and address without the final slash', () => {
  const config = read('vite.config.js'), map = read('public/sitemap.xml'), { redirects } = JSON.parse(read('../vercel.json'));
  for (const path of ['', ...paths]) {
    const url = path ? hrefOf('es', path) : '/labs/';
    assert.ok(config.includes(`'${url.slice(1)}index.html'`), `vite ${url}`);
    for (const u of [url, `/en${url}`]) { assert.ok(map.includes(`<loc>https://www.qub-its.com${u}</loc>`), `sitemap ${u}`); assert.ok(redirects.some((r) => r.source === u.slice(0, -1) && r.destination === u), `redirect ${u}`); }
  }
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
