'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers');

let s;
test.before(async () => { s = await startServer(); });
test.after(async () => { await s.stop(); });

test('limitation de débit : un X-Forwarded-For forgé ne permet pas de la contourner', async () => {
  let last;
  for (let i = 0; i < 7; i++) {
    // le client change la première entrée ; le proxy de confiance ajoute toujours la même dernière
    last = await s.req('POST', '/api/contact', { name: 'A', email: 'a@example.com', message: 'Bonjour, question.', consent: true }, { 'x-forwarded-for': `10.0.0.${i}, 203.0.113.7` });
  }
  assert.equal(last.status, 429);
});

test('paiement : la mention Stripe n’apparaît pas tant que Stripe n’est pas actif', async () => {
  for (const p of ['/fr/', '/fr/coiffeuse-elysea', '/en/contact']) {
    const html = (await s.req('GET', p)).text;
    assert.ok(!/Transactions chiffrées via Stripe|Encrypted transactions via Stripe/.test(html), p);
  }
  const faq = (await s.req('GET', '/fr/contact')).text;
  assert.ok(!faq.includes('Le paiement s’effectue en ligne de manière sécurisée via Stripe') && !faq.includes("Le paiement s'effectue en ligne de manière sécurisée via Stripe"));
});

test('en-têtes de sécurité présents sur les pages', async () => {
  const r = await s.req('GET', '/fr/');
  for (const h of ['content-security-policy', 'x-content-type-options', 'referrer-policy', 'x-frame-options', 'permissions-policy']) assert.ok(r.headers.get(h), h);
});

test('viewer : chaque commande a un nom accessible', async () => {
  const html = (await s.req('GET', '/fr/coiffeuse-elysea')).text;
  const btns = [...html.matchAll(/<button type="button" class="chip[^"]*" data-act="(\w+)"([^>]*)>/g)];
  assert.ok(btns.length >= 10);
  for (const [, act, attrs] of btns) assert.match(attrs, /aria-label="[^"]+"/, act);
});

test('galerie : seules les images de la diapositive active sont chargées d’emblée', async () => {
  const html = (await s.req('GET', '/fr/coiffeuse-elysea')).text;
  const stage = html.slice(html.indexOf('data-gallery-stage'), html.indexOf('gallery-thumbs'));
  const eager = (stage.match(/<img[^>]* src="/g) || []).length;
  const deferred = (stage.match(/data-src="/g) || []).length;
  assert.equal(eager, 1);
  assert.ok(deferred >= 20);
});
