#!/usr/bin/env node
/**
 * Tests de bout en bout (Playwright / Chromium). Lance un serveur isolé.
 *   npm run test:e2e
 */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const { startServer } = require('../helpers.js');

const s = await startServer();
const browser = await chromium.launch();
let failures = 0;
async function step(name, fn) {
  const t0 = Date.now();
  try { await fn(); console.log(`✓ ${name} (${Date.now() - t0} ms)`); }
  catch (err) { failures++; console.error(`✗ ${name}\n  ${err.stack?.split('\n').slice(0, 4).join('\n  ')}`); }
}
function watch(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

const PAGES = ['/fr/', '/fr/collections', '/fr/collections/elys-beauty', '/fr/collections/elys-seating', '/fr/beaute', '/fr/notre-histoire', '/fr/journal', '/fr/recherche?q=velours', '/fr/livraison-et-retours', '/fr/cookies', '/en/our-story', '/fr/elys-nest', '/fr/conception', '/fr/matieres-et-finitions', '/fr/inspiration', '/fr/contact', '/fr/panier', '/en/', '/en/elys-nest'];

await step('pages : aucune erreur console, un seul h1, images avec alt, boutons nommés', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = watch(page);
  for (const p of PAGES) {
    await page.goto(s.base + p, { waitUntil: 'networkidle' });
    assert.equal(await page.locator('h1').count(), 1, `${p} : un seul h1`);
    const noAlt = await page.$$eval('img', (imgs) => imgs.filter((i) => !i.hasAttribute('alt')).length);
    assert.equal(noAlt, 0, `${p} : images sans alt`);
    const unnamed = await page.$$eval('button, a[href]', (els) => els.filter((e) => e.offsetParent !== null && !(e.getAttribute('aria-label') || e.textContent.trim() || e.querySelector('img[alt]:not([alt=""])'))).map((e) => e.outerHTML.slice(0, 80)));
    assert.deepEqual(unnamed, [], `${p} : contrôles sans nom accessible`);
  }
  assert.deepEqual(errors, []);
  await page.close();
});

await step('accueil : le visuel hero (LCP) est chargé en priorité', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(s.base + '/fr/', { waitUntil: 'load' });
  const hero = await page.$eval('.hero img', (i) => ({ ok: i.complete && i.naturalWidth > 0, prio: i.getAttribute('fetchpriority'), src: i.currentSrc }));
  assert.ok(hero.ok); assert.equal(hero.prio, 'high'); assert.match(hero.src, /\.avif$/);
  await page.close();
});

await step('parcours d’achat complet (démonstration) : fiche → panier → commande → confirmation', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = watch(page);
  await page.goto(s.base + '/fr/elys-nest', { waitUntil: 'networkidle' });
  await page.click('[data-thumb="3"]');
  assert.equal(await page.getAttribute('[data-slide="3"]', 'aria-hidden'), 'false');
  await page.click('[data-qty-inc]');
  await page.click('[data-add]');
  await page.waitForSelector('[data-drawer]:not([hidden]) .cart-line');
  assert.equal(await page.textContent('[data-cart-count]'), '2');
  assert.match(await page.textContent('[data-cart-lines]'), /ÉLYS NEST/);
  assert.match(await page.textContent('[data-cart-foot]'), /1\s180\s€/);
  await page.click('[data-drawer] [data-dec]');
  await page.waitForFunction(() => document.querySelector('[data-cart-count]').textContent === '1');
  await page.click('[data-drawer] a[href="/fr/commande"]');
  await page.waitForSelector('[data-summary-lines] .summary-lines');
  assert.match(await page.textContent('[data-pay]'), /Simuler le paiement \(639\s€\)/);
  // soumission vide : erreurs signalées
  await page.click('[data-pay]');
  await page.waitForSelector('.field.has-error');
  await page.fill('[name=email]', 'e2e@example.com'); await page.fill('[name=phone]', '0611223344');
  await page.fill('[name=firstName]', 'Léa'); await page.fill('[name=lastName]', 'Durand');
  await page.fill('[name=line1]', '12 avenue Montaigne'); await page.fill('[name=postalCode]', '75008'); await page.fill('[name=city]', 'Paris');
  await page.selectOption('[name=country]', 'BE');
  await page.waitForFunction(() => /679/.test(document.querySelector('[data-pay]').textContent));
  await page.selectOption('[name=country]', 'FR');
  await page.waitForFunction(() => /639/.test(document.querySelector('[data-pay]').textContent));
  await page.check('[name=acceptTerms]');
  await Promise.all([page.waitForURL(/\/fr\/commande\/confirmation\?order=ELY-/), page.click('[data-pay]')]);
  assert.match(await page.textContent('main'), /Votre paiement est confirmé/);
  assert.equal(await page.isHidden('[data-cart-count]'), true, 'panier vidé');
  const order = s.readData('orders')[0];
  assert.equal(order.customer.firstName, 'Léa');
  assert.equal(order.status, 'paid');
  assert.equal(order.total, 63900);
  assert.deepEqual(errors, [], JSON.stringify(errors));
  await ctx.close();
});

await step('accueil : « Acheter maintenant » (bloc final) ajoute au panier', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(s.base + '/en/', { waitUntil: 'networkidle' });
  await page.click('[data-quick-add]');
  await page.waitForSelector('[data-drawer]:not([hidden]) .cart-line');
  assert.match(await page.textContent('#drawer-title'), /Your bag/);
  await page.keyboard.press('Escape');
  await page.waitForSelector('[data-drawer]', { state: 'hidden' });
  await page.close();
});

await step('contact : envoi du formulaire', async () => {
  const page = await browser.newPage();
  await page.goto(s.base + '/fr/contact', { waitUntil: 'networkidle' });
  await page.click('[data-contact-form] button[type=submit]');
  assert.match(await page.textContent('[data-form-status]'), /n'a pas pu être envoyé/);
  await page.fill('[name=name]', 'Inès'); await page.fill('[name=email]', 'ines@example.com');
  await page.fill('[name=message]', 'Le pouf est-il amovible ?'); await page.check('[name=consent]');
  await page.click('[data-contact-form] button[type=submit]');
  await page.waitForFunction(() => /Merci/.test(document.querySelector('[data-form-status]').textContent));
  assert.equal(s.readData('messages')[0].name, 'Inès');
  await page.close();
});

await step('admin : connexion, modification du prix, répercussion sur la fiche produit', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = watch(page);
  await page.goto(s.base + '/admin', { waitUntil: 'networkidle' });
  await page.fill('[name=password]', 'mauvais'); await page.click('button[type=submit]');
  await page.waitForFunction(() => /incorrect/.test(document.getElementById('login-err').textContent));
  await page.fill('[name=password]', 'test-pass'); await page.click('button[type=submit]');
  await page.waitForSelector('.kpis');
  // le chiffre d'affaires exclut les commandes de démonstration ; la commande est bien comptée
  assert.match(await page.textContent('.kpis'), /Chiffre d'affaires 30 j0,00\s€[\s\S]*Commandes \(total\)1/);
  for (const v of ['orders', 'gallery', 'shipping', 'texts', 'faq', 'testimonials', 'messages', 'emails', 'settings']) {
    await page.goto(`${s.base}/admin#${v}`); await page.waitForSelector('.a-head h1');
  }
  await page.goto(s.base + '/admin#product'); await page.waitForSelector('#pf');
  await page.fill('[name=price]', '720'); await page.click('#save');
  await page.waitForSelector('.a-toast');
  const prod = await browser.newPage();
  await prod.goto(s.base + '/fr/elys-nest');
  assert.match(await prod.textContent('[data-price-now]'), /720\s€/);
  await prod.close();
  await page.goto(s.base + '/admin#orders'); await page.waitForSelector('tr.click');
  await page.click('tr.click'); await page.waitForSelector('#of');
  await page.selectOption('[name=status]', 'preparing'); await page.click('#of button.primary');
  await page.waitForSelector('.a-toast');
  assert.equal(s.readData('orders')[0].status, 'preparing');
  assert.deepEqual(errors.filter((e) => !/401/.test(e)), []);
  await page.close();
});

await step('mobile : pas de débordement horizontal, menu, barre d’achat', async () => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  for (const p of PAGES.concat(['/fr/commande'])) {
    await page.goto(s.base + p, { waitUntil: 'networkidle' });
    const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    assert.ok(sw <= iw, `${p} : débordement ${sw} > ${iw}`);
  }
  await page.goto(s.base + '/fr/', { waitUntil: 'networkidle' });
  await page.click('[data-menu-open]');
  await page.waitForSelector('[data-menu]:not([hidden])');
  await page.click('[data-menu-close]');
  await page.waitForSelector('[data-menu]', { state: 'hidden' });
  await page.goto(s.base + '/fr/elys-nest', { waitUntil: 'networkidle' });
  assert.equal(await page.evaluate(() => document.querySelector('[data-sticky-buy]').classList.contains('is-visible')), false);
  await page.evaluate(() => scrollTo(0, 2600)); await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => document.querySelector('[data-sticky-buy]').classList.contains('is-visible')), true);
  await ctx.close();
});

await step('changement de langue : FR → EN sur la page équivalente', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(s.base + '/fr/matieres-et-finitions');
  await Promise.all([page.waitForURL('**/en/materials-and-finishes'), page.click('.header-actions a[hreflang=en]')]);
  assert.match(await page.textContent('h1'), /What you don't see, you feel\./);
  await page.close();
});

await step('panier : modification de quantité, suppression, total recalculé', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = watch(page);
  await page.goto(s.base + '/fr/elys-nest?coloris=vert-sauge', { waitUntil: 'networkidle' });
  assert.equal(await page.textContent('[data-variant-name]'), 'Vert sauge');
  await page.click('[data-add]');
  await page.waitForSelector('[data-drawer]:not([hidden]) .cart-line');
  await page.goto(s.base + '/fr/elys-nest?coloris=bordeaux', { waitUntil: 'networkidle' });
  await page.click('[data-add]');
  await page.waitForFunction(() => document.querySelectorAll('[data-drawer] .cart-line').length === 2);
  await page.goto(s.base + '/fr/panier', { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-cart-page] .cart-line');
  assert.match(await page.textContent('[data-cart-page]'), /Vert sauge[\s\S]*Bordeaux|Bordeaux[\s\S]*Vert sauge/);
  // montants attendus calculés depuis le prix en vigueur (un test précédent peut l'avoir modifié)
  const unit = (await (await fetch(s.base + '/api/product')).json()).variants[0].price;
  const fmt = (c) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: c % 100 ? 2 : 0 }).format(c / 100).replace(/\s/g, ' ');
  const norm = (t) => t.replace(/\s/g, ' ');
  assert.ok(norm(await page.textContent('[data-cart-page] .totals')).includes(fmt(2 * unit)));
  await page.click('[data-cart-page] [data-line="bordeaux"] [data-inc]');
  await page.waitForFunction((x) => document.querySelector('[data-cart-page] .totals').textContent.replace(/\s/g, ' ').includes(x), fmt(3 * unit));
  await page.click('[data-cart-page] [data-line="vert-sauge"] [data-remove]');
  await page.waitForFunction(() => document.querySelectorAll('[data-cart-page] .cart-line').length === 1);
  assert.equal(await page.textContent('[data-cart-count]'), '2');
  await page.click('[data-cart-page] [data-line="bordeaux"] [data-remove]');
  await page.waitForSelector('[data-cart-page] .cart-empty');
  assert.deepEqual(errors, []);
  await page.close();
});

await step('coloris : filtres et lien vers la fiche du coloris', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(s.base + '/fr/coloris', { waitUntil: 'networkidle' });
  const all = await page.locator('.color-tile:not([hidden])').count();
  assert.equal(all, 13);
  await page.click('[data-filter="stripes"]');
  assert.equal(await page.locator('.color-tile:not([hidden])').count(), 3);
  await page.click('[data-filter="leopard"]');
  assert.equal(await page.locator('.color-tile:not([hidden])').count(), 1);
  await Promise.all([page.waitForURL(/coloris=leopard/), page.click('.color-tile:not([hidden]) a')]);
  assert.equal(await page.textContent('[data-variant-name]'), 'Léopard');
  await page.close();
});

await step('accueil : séquence cinématique (images chargées et avancement au défilement)', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = watch(page);
  await page.goto(s.base + '/fr/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.querySelector('[data-sequence]').scrollIntoView());
  await page.waitForSelector('.sequence.is-ready', { timeout: 15000 });
  const top = await page.evaluate(() => document.querySelector('[data-sequence]').offsetTop);
  const h = await page.evaluate(() => document.querySelector('[data-sequence]').offsetHeight - innerHeight);
  await page.evaluate((y) => scrollTo(0, y), top + h * 0.8); await page.waitForTimeout(500);
  assert.match(await page.textContent('.seq-cap.is-active h2'), /pouf/i);
  assert.deepEqual(errors, []);
  await page.close();
});

await step('MAISON ÉLYS : The Élys Letter, tri du catalogue, menu mobile, recherche', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = watch(page);
  await page.goto(s.base + '/fr/', { waitUntil: 'networkidle' });
  const form = page.locator('#letter [data-newsletter]');
  await form.locator('input[name=email]').fill('visiteur@example.com');
  await form.locator('button[type=submit]').click();
  assert.match(await form.locator('[data-letter-status]').textContent(), /case de consentement/, 'consentement exigé');
  await form.locator('input[name=consent]').check();
  await form.locator('button[type=submit]').click();
  await page.waitForFunction(() => /confirmation/.test(document.querySelector('#letter [data-letter-status]').textContent));
  // catalogue : filtre et tri
  await page.goto(s.base + '/fr/collections/elys-beauty', { waitUntil: 'networkidle' });
  await page.click('[data-filter="stripes"]');
  assert.match(await page.textContent('[data-count]'), /^3 /);
  await page.click('[data-filter="all"]');
  await page.selectOption('[data-sort]', 'name');
  const names = await page.$$eval('[data-grid] > li', (els) => els.map((x) => x.dataset.name));
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)));
  // recherche depuis l'en-tête
  await page.click('.header-actions a[href="/fr/recherche"]');
  await page.fill('#search-q', 'bleu nuit'); await page.press('#search-q', 'Enter');
  await page.waitForSelector('.search-results');
  assert.match(await page.textContent('.search-results'), /ÉLYS NEST — Bleu nuit/);
  assert.deepEqual(errors, []);
  await page.close();
  const m = await browser.newPage({ ...devices['iPhone 13'] });
  await m.goto(s.base + '/fr/', { waitUntil: 'networkidle' });
  await m.tap('[data-menu-open]');
  await m.waitForSelector('[data-menu]:not([hidden])');
  for (const label of ['Collections', 'Beauté', 'Mobilier', 'Décoration', 'Notre histoire', 'Journal']) assert.ok(await m.locator('[data-menu] nav a', { hasText: label }).count(), label);
  assert.equal(await m.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await m.close();
});

/* ------------------------------------------------------------------ */
/* Showroom 3D (WebGL logiciel SwiftShader)                            */
/* ------------------------------------------------------------------ */
const glBrowser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const V = (page, fn, arg) => page.evaluate(fn, arg);
// attend la fin de toutes les animations (indépendant de la vitesse de la machine)
const settle = async (page, ms = 300) => { await page.waitForTimeout(ms); await page.waitForFunction(() => window.__elyseaViewer && window.__elyseaViewer.anims.size === 0, null, { timeout: 90000 }); await page.waitForTimeout(150); };
async function openShowroom(opts) {
  const page = await glBrowser.newPage(opts);
  page.setDefaultTimeout(120000);
  const errors = watch(page);
  await page.goto(s.base + '/fr/elys-nest', { waitUntil: 'networkidle' });
  await page.locator('#viewer').scrollIntoViewIfNeeded();
  return { page, errors };
}

await step('3D : cotes du modèle conformes et vue éclatée sans interpénétration (contrôle géométrique)', async () => {
  const { page } = await openShowroom({ viewport: { width: 1280, height: 800 } });
  const issues = await V(page, async () => (await import('/js/3d/vanity-model.js')).checkGeometry());
  assert.deepEqual(issues, []);
  await page.close();
});

await step('3D : rotation, miroir, tabouret, configurations, vue éclatée, cotes, 13 finitions, recentrage', async () => {
  const { page, errors } = await openShowroom({ viewport: { width: 1440, height: 900 } });
  await page.waitForSelector('.viewer.is-live', { timeout: 180000 });
  const st = () => V(page, () => { const a = window.__elyseaViewer; return { ...a.state, m: a.vanity.state.mirror, p: a.vanity.state.pouf, e: a.vanity.state.explode }; });
  const cam = () => V(page, () => window.__elyseaViewer.camera.position.toArray());

  // 1. rotation libre à la souris + rotation 360° automatique
  const c = await page.locator('.viewer-canvas').boundingBox();
  const before = await cam();
  await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
  await page.mouse.down(); await page.mouse.move(c.x + c.width / 2 + 220, c.y + c.height / 2 + 30, { steps: 8 }); await page.mouse.up();
  await settle(page, 800);
  const after = await cam();
  assert.ok(Math.hypot(after[0] - before[0], after[2] - before[2]) > 0.3, 'la caméra tourne autour du meuble');
  assert.ok(after[1] > 0.02, 'jamais sous le sol');
  await page.click('[data-act="rotate"]'); assert.equal((await st()).rotate, true); await page.click('[data-act="rotate"]');

  // 2. double-clic : recentrage
  const c2 = await page.locator('.viewer-canvas').boundingBox(); // la page a pu défiler
  await page.mouse.dblclick(c2.x + c2.width / 2, c2.y + c2.height / 2);
  await page.waitForFunction(() => !window.__elyseaViewer.anims.has('camera'), null, { timeout: 60000 }); await settle(page, 400);
  const home = await cam();
  assert.ok(Math.hypot(home[0] - 1.55, home[1] - 1.1, home[2] - 2.0) < 0.05, `recentré sur le plan d’accueil (${home.map((x) => x.toFixed(2))})`);

  // 3. miroir : ouverture complète puis fermeture
  await page.click('[data-act="mirror"]'); await settle(page);
  assert.equal((await st()).m, 1);
  assert.match(await page.getAttribute('[data-act="mirror"]', 'aria-label'), /Refermer/);
  await page.click('[data-act="mirror"]'); await settle(page);
  assert.equal((await st()).m, 0);

  // 4. tabouret : sortie puis rangement
  await page.click('[data-act="pouf"]'); await settle(page);
  assert.equal((await st()).p, 1);
  await page.click('[data-act="pouf"]'); await settle(page);
  assert.equal((await st()).p, 0);

  // 5. configurations combinées
  for (const [preset, m, p] of [['mirror', 1, 0], ['stool', 0, 1], ['open', 1, 1], ['closed', 0, 0]]) {
    await page.click(`[data-preset="${preset}"]`); await settle(page);
    const s1 = await st();
    assert.deepEqual([s1.m, s1.p, s1.preset], [m, p, preset], preset);
    assert.equal(await page.getAttribute(`[data-preset="${preset}"]`, 'aria-pressed'), 'true');
  }

  // 6. vue éclatée : collisions vérifiées pendant toute l'animation, 9 composants annotés
  await page.click('[data-preset="technical"]');
  for (let i = 0; i < 8; i++) { assert.deepEqual(await V(page, () => window.__elyseaViewer.collisions()), [], `étape ${i}`); await page.waitForTimeout(300); }
  await settle(page, 1500);
  assert.equal((await st()).e, 1);
  assert.equal(await page.locator('.vlabel.part.is-shown').count(), 9);
  assert.equal(await page.getAttribute('.viewer', 'data-mode'), 'explode');
  assert.equal(await page.locator('[data-act="mirror"]').isHidden(), true, 'commandes contextuelles');

  // 7. cotes : seules les 4 valeurs confirmées, vues techniques
  await page.click('[data-act="dims"]'); await settle(page, 3200);
  const dims = await page.$$eval('.vlabel.dim.is-shown', (els) => els.map((e) => e.textContent));
  assert.deepEqual(dims.sort(), ['45 cm', '46 cm', '77 cm', 'Ø 63 cm'].sort());
  assert.ok(!(await page.textContent('.viewer-labels')).includes('73'), 'la cote 73 cm n’est jamais tracée');
  for (const v of ['front', 'back', 'side', 'top', 'threequarter', 'open']) {
    await page.click(`[data-view="${v}"]`); await settle(page, 1800);
    assert.equal(await page.getAttribute(`[data-view="${v}"]`, 'aria-pressed'), 'true', v);
  }

  // 8. matières : les 13 finitions s'appliquent au modèle et au formulaire d'achat
  await page.click('[data-act="materials"]');
  const finishes = await page.$$eval('[data-finish]', (els) => els.map((e) => e.dataset.finish));
  assert.equal(finishes.length, 13);
  const maps = new Set();
  for (const f of finishes) {
    await page.click(`[data-finish="${f}"]`);
    assert.equal(await page.$eval('input[name=variant]:checked', (i) => i.value), f);
    maps.add(await V(page, () => window.__elyseaViewer.vanity.parts.shell.material.map.uuid));
  }
  assert.equal(maps.size, 13, 'une texture distincte par finition');
  await page.click('[data-focus="velvet"]'); await settle(page, 1800);
  assert.equal((await st()).focus, 'velvet');
  await page.click('[data-focus="wood"]'); await settle(page, 1800);
  assert.equal((await st()).focus, 'wood');

  // 9. réinitialisation
  await page.click('[data-act="reset"]'); await settle(page);
  const s9 = await st();
  assert.deepEqual([s9.m, s9.p, s9.explode, s9.dims, s9.materials, s9.preset], [0, 0, false, false, false, 'closed']);
  assert.deepEqual(errors, [], errors.join(' | '));
  await page.close();
});

await step('3D mobile : démarrage au toucher, commandes tactiles, double-tap, aucun débordement', async () => {
  const { page, errors } = await openShowroom({ ...devices['iPhone 13'] });
  // la 3D ne disparaît pas sur mobile : un geste sur une commande la lance
  await page.tap('[data-preset="mirror"]');
  await page.waitForSelector('.viewer.is-live', { timeout: 180000 });
  await settle(page);
  assert.equal(await V(page, () => window.__elyseaViewer.vanity.state.mirror), 1);
  await page.tap('[data-act="pouf"]'); await settle(page);
  assert.equal(await V(page, () => window.__elyseaViewer.vanity.state.pouf), 1);
  // double-tap : recentrage (animation de caméra déclenchée)
  // (événements tactiles envoyés d'un bloc : indépendant de la charge de la machine de test)
  await page.waitForFunction(() => !window.__elyseaViewer.anims.has('camera'), null, { timeout: 60000 });
  const recentred = await V(page, () => {
    const c = document.querySelector('.viewer-canvas'), r = c.getBoundingClientRect();
    const o = { pointerType: 'touch', clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, bubbles: true, pointerId: 7, isPrimary: true };
    // contrôles d'orbite suspendus : un pointeur synthétique ne peut pas être « capturé »
    window.__elyseaViewer.controls.enabled = false;
    for (let i = 0; i < 2; i++) { c.dispatchEvent(new PointerEvent('pointerdown', o)); c.dispatchEvent(new PointerEvent('pointerup', o)); }
    window.__elyseaViewer.controls.enabled = true;
    return window.__elyseaViewer.anims.has('camera');
  });
  assert.ok(recentred, 'double-tap → recentrage');
  // commandes dans l'écran, cibles tactiles ≥ 40 px, pas de débordement horizontal
  const bar = await page.locator('.viewer-controls').boundingBox();
  assert.ok(bar.x >= 0 && bar.x + bar.width <= 390, 'barre dans l’écran');
  const small = await page.$$eval('.viewer-controls .chip:not([hidden]), .preset', (els) => els.filter((e) => e.getBoundingClientRect().height < 34).length);
  assert.equal(small, 0);
  assert.equal(await V(page, () => document.documentElement.scrollWidth - innerWidth), 0);
  await page.tap('[data-act="materials"]'); await settle(page, 1200);
  assert.ok(await page.locator('[data-panel="materials"]').isVisible());
  await page.tap('[data-finish="bleu-nuit"]');
  assert.equal(await page.$eval('input[name=variant]:checked', (i) => i.value), 'bleu-nuit');
  assert.deepEqual(errors, [], errors.join(' | '));
  await page.close();
});

await step('3D indisponible : repli élégant (image fixe + message), aucune erreur', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return /webgl/.test(t) ? null : g.call(this, t, o); }; });
  const errors = watch(page);
  await page.goto(s.base + '/fr/elys-nest', { waitUntil: 'networkidle' });
  await page.click('[data-viewer-start]');
  await page.waitForSelector('[data-viewer-fallback]:not([hidden])');
  assert.ok(await page.locator('.viewer-poster img').isVisible());
  assert.deepEqual(errors, [], errors.join(' | '));
  await page.close();
});
await glBrowser.close();

await browser.close();
await s.stop();
console.log(failures ? `\n${failures} échec(s)` : '\nTous les tests e2e passent.');
process.exit(failures ? 1 : 0);
