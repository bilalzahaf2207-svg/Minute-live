'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers');

let s;
test.before(async () => { s = await startServer(); });
test.after(async () => { await s.stop(); });

const COLORS = ['creme', 'rayures-beige-cafe', 'rayures-bleu-ciel', 'rayures-terracotta', 'gris-perle', 'vert-sauge', 'rose-poudre', 'bleu-glacier', 'camel', 'gris-anthracite', 'bleu-nuit', 'bordeaux', 'leopard'];

test('les 13 coloris sont proposés, avec leur photo', async () => {
  const api = (await s.req('GET', '/api/product?lang=fr')).json;
  assert.deepEqual(api.variants.map((v) => v.id), COLORS);
  const page = (await s.req('GET', '/fr/elys-nest')).text;
  for (const id of COLORS) assert.match(page, new RegExp(`name="variant" value="${id}"`), id);
  assert.match(page, /13 coloris/);
  for (const id of ['vert-sauge', 'leopard', 'bordeaux']) {
    const img = await s.req('HEAD', `/img/products/${id}-640.avif`);
    assert.equal(img.status, 200, id);
  }
});

test('galerie : seules les photos du coloris choisi sont visibles', async () => {
  const page = (await s.req('GET', '/fr/elys-nest?coloris=bordeaux')).text;
  assert.match(page, /value="bordeaux" data-name="Bordeaux" checked/);
  const thumbs = [...page.matchAll(/<button class="thumb[^"]*"[^>]*data-variant="([^"]*)"[^>]*>/g)].map((m) => ({ v: m[1], hidden: / hidden>?$/.test(m[0].slice(0, -1)) || m[0].includes(' hidden') }));
  assert.ok(thumbs.filter((t) => !t.hidden).every((t) => t.v === 'bordeaux' || t.v === ''), 'pas de photo d’un autre coloris');
  assert.ok(thumbs.some((t) => t.v === 'bordeaux' && !t.hidden));
  assert.match(page, /class="gallery-slide is-active"[^>]*data-variant="bordeaux"/);
  // coloris inconnu : premier coloris
  const def = (await s.req('GET', '/fr/elys-nest?coloris=inconnu')).text;
  assert.match(def, /value="creme" data-name="Crème blanc" checked/, 'coloris principal : crème blanc');
  assert.match(def, /class="gallery-slide is-active"[^>]*data-variant="creme"/);
});

test('collection ÉLYS BEAUTY : un lien par coloris ; accueil : collection signature', async () => {
  const page = (await s.req('GET', '/en/collections/elys-beauty')).text;
  for (const id of COLORS) assert.match(page, new RegExp(`/en/elys-nest\\?coloris=${id}#buy`), id);
  const home = (await s.req('GET', '/en/')).text;
  assert.match(home, /ÉLYS NEST, in four lights\./);
  for (const id of ['bordeaux', 'camel', 'gris-anthracite', 'bleu-nuit']) assert.match(home, new RegExp(`/en/elys-nest\\?coloris=${id}#buy`), id);
});

test('panier : la miniature et le nom suivent le coloris', async () => {
  const q = await s.req('POST', '/api/cart/quote', { items: [{ variantId: 'leopard', qty: 1 }, { variantId: 'vert-sauge', qty: 1 }], lang: 'fr' });
  assert.equal(q.json.lines.length, 2);
  assert.equal(q.json.lines[0].variantName, 'Léopard');
  // miniature : rendu du coloris sur le fond studio commun à tous les modèles
  assert.equal(q.json.lines[0].image, '/img/renders/color-leopard-600.webp');
  assert.equal((await s.req('HEAD', q.json.lines[1].image)).status, 200);
});

test('fiche produit : cotes de la fiche fabricant, sans anciennes valeurs', async () => {
  const page = (await s.req('GET', '/fr/elys-nest')).text;
  for (const v of ['63 cm', '77 cm', '46 cm', '45 cm', '&lt; 0,5 m²']) assert.ok(page.includes(v), v);
  assert.match(page, /73 cm — cote figurant sur le schéma du fabricant, point de référence non précisé/);
  for (const old of ['65 × 65', '83 cm', 'Ø 65', '0,35 m³', '35 kg', 'côtelé', 'demi-lune', 'contreplaqué', 'mousse haute densité']) assert.ok(!page.includes(old), `ancienne mention : ${old}`);
  // vues techniques : face, côté, dessus ; la cote 73 n'est pas tracée
  const tech = page.slice(page.indexOf('data-tech id="dimensions"'));
  for (const v of ['front', 'side', 'top']) assert.match(tech, new RegExp(`data-tech-view="${v}"`));
  assert.ok(!/<text[^>]*>73 cm<\/text>/.test(tech), '73 cm non tracée');
  assert.match(tech, /<text[^>]*>Ø 63 cm<\/text>/);
  assert.match(tech, /<text[^>]*>45 cm<\/text>/);
  // cotes 3D transmises au viewer
  assert.match(page, /data-dims='\{&quot;diameter&quot;:63,&quot;height&quot;:77,&quot;stoolWidth&quot;:46,&quot;seatHeight&quot;:45\}'/);
});

test('aucune ancienne mention dans le site (FR et EN)', async () => {
  const pages = ['/fr/', '/fr/conception', '/fr/matieres-et-finitions', '/fr/contact', '/en/', '/en/elys-nest', '/en/materials-and-finishes', '/en/contact'];
  for (const p of pages) {
    const html = (await s.req('GET', p)).text;
    for (const old of ['65 × 65', '83 cm', 'Ø 65', '65 cm', '0,35 m³', '0.35 m³', 'côtelé', 'demi-lune', 'half-moon', 'ribbed', 'plywood', 'contreplaqué']) assert.ok(!html.includes(old), `${p} : ${old}`);
  }
});
