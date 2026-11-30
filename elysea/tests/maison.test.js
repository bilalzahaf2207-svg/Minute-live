'use strict';
/** MAISON ÉLYS : architecture, marque, newsletter (double consentement), recherche, conformité. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers');

let s;
test.before(async () => { s = await startServer(); });
test.after(async () => { await s.stop(); });

test('navigation : 7 entrées, pages FR/EN accessibles', async () => {
  const home = (await s.req('GET', '/fr/')).text;
  for (const href of ['/fr/collections', '/fr/beaute', '/fr/mobilier', '/fr/decoration', '/fr/notre-histoire', '/fr/journal', '/fr/recherche']) assert.ok(home.includes(`href="${href}"`), href);
  for (const p of ['/fr/collections', '/en/collections', '/fr/beaute', '/en/beauty', '/fr/mobilier', '/en/furniture', '/fr/decoration', '/en/decor', '/fr/notre-histoire', '/en/our-story', '/fr/journal', '/en/journal', '/fr/recherche', '/fr/livraison-et-retours', '/en/delivery-and-returns', '/fr/cookies', '/en/cookies', '/fr/collections/elys-beauty', '/en/collections/elys-signature']) {
    assert.equal((await s.req('GET', p)).status, 200, p);
  }
});

test('marque : MAISON ÉLYS, signature, ÉLYS NEST ; plus aucune mention ELYSÉA', async () => {
  for (const p of ['/fr/', '/en/', '/fr/elys-nest', '/fr/notre-histoire', '/fr/collections']) {
    const html = (await s.req('GET', p)).text;
    assert.ok(html.includes('MAISON ÉLYS'), p);
    assert.ok(!/ELYSÉA|Smart Vanity/.test(html), `${p} : ancienne marque`);
  }
  const home = (await s.req('GET', '/fr/')).text;
  assert.match(home, /Beauty deserves a place\./);
  assert.match(home, /The Élys Letter/);
  const story = (await s.req('GET', '/fr/notre-histoire')).text;
  assert.match(story, /MAISON ÉLYS imagine une nouvelle façon de vivre son intérieur\./);
  for (const f of ['logo-principal-dark.svg', 'logo-horizontal-light.svg', 'logo-compact-dark.svg', 'monogram-dark.svg', 'favicon.svg', 'app-icon-512.png', 'social-og.png']) {
    assert.equal((await s.req('GET', `/img/brand/${f}`)).status, 200, f);
  }
});

test('anciennes adresses : redirection 301 vers ÉLYS NEST (coloris conservé)', async () => {
  const r = await s.req('GET', '/fr/coiffeuse-elysea?coloris=bordeaux');
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('location'), '/fr/elys-nest?coloris=bordeaux');
  assert.equal((await s.req('GET', '/en/elysea-vanity')).headers.get('location'), '/en/elys-nest');
});

test('catalogue : aucun faux produit ; collections vides « en préparation » et non indexées', async () => {
  const beauty = (await s.req('GET', '/fr/collections/elys-beauty')).text;
  assert.match(beauty, /13 finitions/);
  assert.match(beauty, /<meta name="robots" content="index/);
  for (const slug of ['elys-seating', 'elys-living', 'elys-objects', 'elys-signature']) {
    const html = (await s.req('GET', `/fr/collections/${slug}`)).text;
    assert.match(html, /Cette collection est en préparation\./, slug);
    assert.match(html, /noindex/, slug);
    assert.ok(!html.includes('class="color-tile product-card'), `${slug} : aucun produit inventé`);
  }
  assert.equal((await s.req('GET', '/fr/collections/inconnue')).status, 404);
  const sm = (await s.req('GET', '/sitemap.xml')).text;
  assert.match(sm, /\/fr\/collections\/elys-beauty<\/loc>/);
  assert.doesNotMatch(sm, /elys-seating|\/fr\/mobilier<|\/fr\/journal</);
});

test('Journal : aucun article inventé, page non indexée tant qu’il est vide', async () => {
  const j = (await s.req('GET', '/fr/journal')).text;
  assert.match(j, /Le Journal ouvre prochainement\./);
  assert.match(j, /noindex/);
  assert.equal((await s.req('GET', '/fr/journal/un-article')).status, 404);
});

test('recherche : produit, finitions et collections, insensible aux accents', async () => {
  const r = (await s.req('GET', '/fr/recherche?q=elys%20nest%20bordeaux')).text;
  assert.match(r, /ÉLYS NEST — Bordeaux/);
  const c = (await s.req('GET', '/fr/recherche?q=beaute')).text;
  assert.match(c, /ÉLYS BEAUTY/);
  assert.match(c, /noindex/);
  assert.match((await s.req('GET', '/fr/recherche?q=zzzz')).text, /Aucun résultat/);
});

test('The Élys Letter : double consentement, confirmation, désinscription, export admin', async () => {
  assert.equal((await s.req('POST', '/api/newsletter', { email: 'pas-une-adresse', consent: true })).status, 422);
  assert.equal((await s.req('POST', '/api/newsletter', { email: 'lea@example.com', consent: false })).status, 422);
  assert.equal((await s.req('POST', '/api/newsletter', { email: 'Lea@Example.com', consent: true, lang: 'fr', source: 'home' })).status, 200);
  let list = s.readData('newsletter');
  assert.equal(list.length, 1);
  assert.equal(list[0].status, 'pending', 'non confirmé tant que le lien n’est pas cliqué');
  const mail = s.outbox().find((m) => m.tag === 'newsletter-confirm');
  assert.ok(mail && mail.to === 'lea@example.com');
  const token = mail.html.match(/confirm\?token=([\w-]+)/)[1];
  const c = await s.req('GET', `/api/newsletter/confirm?token=${token}`);
  assert.equal(c.status, 303);
  assert.match(c.headers.get('location'), /newsletter=confirmed/);
  assert.equal(s.readData('newsletter')[0].status, 'confirmed');
  // nouvelle inscription de la même adresse : pas de doublon
  await s.req('POST', '/api/newsletter', { email: 'lea@example.com', consent: true });
  assert.equal(s.readData('newsletter').length, 1);
  assert.match((await s.req('GET', '/api/newsletter/confirm?token=faux-jeton-123')).headers.get('location'), /newsletter=invalid/);
  // export admin : jetons jamais exposés, CSV des seuls confirmés
  await s.admin('POST', 'login', { password: 'test-pass' });
  const adm = await s.admin('GET', 'newsletter');
  assert.equal(adm.json.length, 1);
  assert.equal(adm.json[0].token, undefined);
  const csv = await s.admin('GET', 'newsletter.csv');
  assert.match(csv.text, /lea@example\.com/);
  const u = await s.req('GET', `/api/newsletter/unsubscribe?token=${token}`);
  assert.match(u.headers.get('location'), /newsletter=unsubscribed/);
  assert.equal(s.readData('newsletter')[0].status, 'unsubscribed');
  assert.doesNotMatch((await s.admin('GET', 'newsletter.csv')).text, /lea@example\.com/);
});

test('conformité : droits légaux, cookies fidèles, prix TTC, mentions vendeur jamais inventées', async () => {
  const d = (await s.req('GET', '/fr/livraison-et-retours')).text;
  assert.match(d, /14 jours/);
  assert.match(d, /L217-3/);
  const ck = (await s.req('GET', '/fr/cookies')).text;
  assert.match(ck, /aucun cookie publicitaire/);
  const col = (await s.req('GET', '/fr/collections/elys-beauty')).text;
  assert.match(col, /TTC/);
  const home = (await s.req('GET', '/fr/')).text;
  assert.doesNotMatch(home, /SIREN|class="footer-company"/, 'aucune information vendeur tant qu’elle n’est pas renseignée');
});
