'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers');

let s;
test.before(async () => { s = await startServer(); });
test.after(async () => { await s.stop(); });

const COLORS = ['rayures-beige-cafe', 'rayures-bleu-ciel', 'rayures-terracotta', 'creme', 'gris-perle', 'vert-sauge', 'rose-poudre', 'bleu-glacier', 'camel', 'gris-anthracite', 'bleu-nuit', 'bordeaux', 'leopard'];

test('les 13 coloris sont proposés, avec leur photo', async () => {
  const api = (await s.req('GET', '/api/product?lang=fr')).json;
  assert.deepEqual(api.variants.map((v) => v.id), COLORS);
  const page = (await s.req('GET', '/fr/coiffeuse-elysea')).text;
  for (const id of COLORS) assert.match(page, new RegExp(`name="variant" value="${id}"`), id);
  assert.match(page, /13 coloris/);
  for (const id of ['vert-sauge', 'leopard', 'creme', 'bordeaux']) {
    const img = await s.req('HEAD', `/img/products/${id === 'creme' ? 'creme-600' : id + '-640'}.avif`);
    assert.equal(img.status, 200, id);
  }
});

test('galerie : seules les photos du coloris choisi sont visibles', async () => {
  const page = (await s.req('GET', '/fr/coiffeuse-elysea?coloris=bordeaux')).text;
  assert.match(page, /value="bordeaux" data-name="Bordeaux" checked/);
  const thumbs = [...page.matchAll(/<button class="thumb[^"]*"[^>]*data-variant="([^"]*)"[^>]*>/g)].map((m) => ({ v: m[1], hidden: / hidden>?$/.test(m[0].slice(0, -1)) || m[0].includes(' hidden') }));
  assert.ok(thumbs.filter((t) => !t.hidden).every((t) => t.v === 'bordeaux' || t.v === ''), 'pas de photo d’un autre coloris');
  assert.ok(thumbs.some((t) => t.v === 'bordeaux' && !t.hidden));
  assert.match(page, /class="gallery-slide is-active"[^>]*data-variant="bordeaux"/);
  // coloris inconnu : premier coloris
  assert.match((await s.req('GET', '/fr/coiffeuse-elysea?coloris=inconnu')).text, /value="rayures-beige-cafe" data-name="[^"]+" checked/);
});

test('accueil : section coloris avec un lien par coloris', async () => {
  const page = (await s.req('GET', '/en/')).text;
  assert.match(page, /One silhouette, many moods\./);
  for (const id of COLORS) assert.match(page, new RegExp(`/en/elysea-vanity\\?coloris=${id}#buy`), id);
});

test('panier : la miniature et le nom suivent le coloris', async () => {
  const q = await s.req('POST', '/api/cart/quote', { items: [{ variantId: 'leopard', qty: 1 }, { variantId: 'vert-sauge', qty: 1 }], lang: 'fr' });
  assert.equal(q.json.lines.length, 2);
  assert.equal(q.json.lines[0].variantName, 'Léopard');
  assert.equal(q.json.lines[0].image, '/img/products/leopard-640.webp');
  assert.equal((await s.req('HEAD', q.json.lines[1].image)).status, 200);
});
