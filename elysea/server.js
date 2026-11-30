#!/usr/bin/env node
/**
 * MAISON ÉLYS — Beauty deserves a place.
 * ----------------------------------------------------------------
 * Serveur Node natif : rendu HTML côté serveur (FR/EN), API e-commerce,
 * paiement Stripe Checkout, administration. Une seule dépendance : three.
 * Lancer : npm install && npm start   →  http://localhost:8790
 */
'use strict';
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const config = require('./src/config');
const i18n = require('./src/i18n');
const pages = require('./src/views/pages');
const api = require('./src/api');
const admin = require('./src/admin');
const commerce = require('./src/commerce');
const { send, json, redirect, serveFile, safeJoin, securityHeaders } = require('./src/http');
const { origin } = require('./src/views/layout');

const THREE_DIR = path.join(config.ROOT, 'node_modules', 'three');

function sitemap(req) {
  const o = origin(req);
  const store = require('./src/store');
  const p = store.get('product');
  const settings = store.get('settings');
  const lastmod = (p.updatedAt || new Date().toISOString()).slice(0, 10);
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const legalFilled = (pg) => !['legalNotice', 'terms', 'privacy'].includes(pg) || settings.legal?.[pg]?.fr;
  const deliveryOk = (pg) => pg !== 'delivery' || settings.shipping?.configured;
  const urls = i18n.INDEXABLE.filter(legalFilled).filter(deliveryOk).map((pg) => {
    const alts = i18n.LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${o}${i18n.url(pg, l)}"/>`).join('');
    return i18n.LANGS.map((l) => {
      const imgs = pg === 'product' ? p.gallery.slice(0, 12).map((g) => `<image:image><image:loc>${o}${g.src}-${g.widths[g.widths.length - 1]}.${g.formats.includes('jpg') ? 'jpg' : g.formats[0]}</image:loc><image:title>${esc(i18n.L(g.alt, l))}</image:title></image:image>`).join('') : '';
      return `<url><loc>${o}${i18n.url(pg, l)}</loc>${alts}<lastmod>${lastmod}</lastmod><changefreq>${pg === 'product' ? 'weekly' : 'monthly'}</changefreq><priority>${pg === 'home' ? '1.0' : pg === 'product' ? '0.9' : pg === 'colors' ? '0.8' : '0.6'}</priority>${imgs}</url>`;
    }).join('');
  }).join('');
  // collections publiées (avec au moins un produit) et articles du Journal
  const cols = (store.get('collections').collections || []).filter((c) => c.slug === p.collection);
  const arts = (store.get('journal').articles || []).filter((x) => x.published);
  const dyn = (pathFor, items) => items.map((it) => {
    const alts = i18n.LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${o}${pathFor(it.slug, l)}"/>`).join('');
    return i18n.LANGS.map((l) => `<url><loc>${o}${pathFor(it.slug, l)}</loc>${alts}<lastmod>${(it.date || lastmod).slice(0, 10)}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>`).join('');
  }).join('');
  const extra = dyn(i18n.collectionUrl, cols) + dyn(i18n.articleUrl, arts);
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${urls}${extra}</urlset>`;
}

async function route(req, res) {
  const u = new URL(req.url, 'http://localhost');
  const p = u.pathname;
  const q = u.searchParams;

  if (p === '/healthz') return json(req, res, 200, { ok: true });
  // Ancienne adresse du site : redirection permanente vers la nouvelle (ex. https://maison-elys.onrender.com)
  const moved = process.env.REDIRECT_TO_ORIGIN;
  if (moved && /^https:\/\/[a-z0-9.-]+$/i.test(moved) && !p.startsWith('/api/stripe/')) {
    res.writeHead(301, { Location: moved + req.url, 'Cache-Control': 'public, max-age=86400' });
    return res.end();
  }
  if (p.startsWith('/api/')) return api.handle(req, res, p, q);
  if (p === '/admin' || p.startsWith('/admin/')) return admin.handle(req, res, p, q);

  if (req.method !== 'GET' && req.method !== 'HEAD') return send(req, res, 405, 'Method not allowed', 'text/plain');

  if (p === '/') { res.setHeader('Vary', 'Accept-Language'); return redirect(res, i18n.url('home', i18n.detect(req))); }
  if (/^\/(fr|en)$/.test(p)) return redirect(res, `${p}/`, 301);
  if (p === '/robots.txt' && process.env.NOINDEX === '1') return send(req, res, 200, 'User-agent: *\nDisallow: /\n', 'text/plain; charset=utf-8');
  if (p === '/robots.txt') return send(req, res, 200, `User-agent: *\nDisallow: /admin\nDisallow: /api/\n${i18n.LANGS.map((l) => `Disallow: ${i18n.url('cart', l)}\nDisallow: ${i18n.url('checkout', l)}`).join('\n')}\nSitemap: ${origin(req)}/sitemap.xml\n`, 'text/plain; charset=utf-8');
  if (p === '/sitemap.xml') return send(req, res, 200, sitemap(req), 'application/xml; charset=utf-8', { 'Cache-Control': 'public, max-age=3600' });

  // Three.js (build + addons uniquement)
  if (p.startsWith('/vendor/three/')) {
    const rel = p.slice('/vendor/three/'.length);
    if (!/^(build|examples\/jsm)\//.test(rel)) return send(req, res, 404, 'Not found', 'text/plain');
    const f = safeJoin(THREE_DIR, rel);
    if (f && serveFile(req, res, f, { maxAge: 30 * 86400 })) return;
    return send(req, res, 404, 'Not found', 'text/plain');
  }
  if (p.startsWith('/uploads/')) {
    const f = safeJoin(path.join(config.dataDir, 'uploads'), p.slice('/uploads/'.length));
    if (f && serveFile(req, res, f, { maxAge: 30 * 86400, immutable: true })) return;
    return send(req, res, 404, 'Not found', 'text/plain');
  }

  // anciennes adresses (301, conserve le référencement et les liens partagés)
  const legacy = i18n.LEGACY[p.replace(/\/$/, '')];
  if (legacy) return redirect(res, legacy + (u.search || ''), 301);

  // Pages
  const m = i18n.match(p) || i18n.matchDynamic(p);
  if (m) {
    const nonce = crypto.randomBytes(16).toString('base64');
    securityHeaders(res, nonce);
    const ctx = { req, nonce, lang: m.lang };
    let html;
    switch (m.page) {
      case 'home': html = pages.home(ctx); break;
      case 'product': html = pages.product(ctx); break;
      case 'colors': html = pages.colors(ctx); break;
      case 'design': html = pages.design(ctx); break;
      case 'materials': html = pages.materials(ctx); break;
      case 'inspiration': html = pages.inspiration(ctx); break;
      case 'contact': html = pages.contact(ctx); break;
      case 'cart': html = pages.cart(ctx); break;
      case 'checkout': html = pages.checkout(ctx); break;
      case 'confirmation': {
        let o = commerce.getOrder(q.get('order') || '');
        if (o && o.token !== q.get('t')) o = null;
        if (o) o = await api.syncStripe(o);
        html = pages.confirmation(ctx, o);
        break;
      }
      case 'legalNotice': case 'terms': case 'privacy': html = pages.legal(ctx, m.page); break;
      case 'cookies': html = pages.cookies(ctx); break;
      case 'delivery': html = pages.delivery(ctx); break;
      case 'collections': html = pages.collections(ctx); break;
      case 'beauty': case 'furniture': case 'decor': html = pages.universe(ctx, m.page); break;
      case 'collection': html = pages.collection(ctx, m.slug); break;
      case 'story': html = pages.story(ctx); break;
      case 'journal': html = pages.journal(ctx, q.get('categorie') || q.get('category') || ''); break;
      case 'article': html = pages.article(ctx, m.slug); break;
      case 'search': html = pages.search(ctx, q.get('q') || ''); break;
      default: html = pages.notFound(ctx);
    }
    const priv = ['cart', 'checkout', 'confirmation', 'search'].includes(m.page);
    if (html && html.__status) return send(req, res, html.__status, html.html, 'text/html; charset=utf-8', { 'Cache-Control': 'no-store' });
    return send(req, res, 200, html, 'text/html; charset=utf-8', { 'Cache-Control': priv ? 'no-store' : 'public, max-age=0, must-revalidate', 'Content-Language': m.lang });
  }

  // Fichiers statiques
  const f = safeJoin(config.publicDir, p);
  if (f && !p.endsWith('/')) {
    const versioned = q.has('v');
    const isImg = /^\/(img|fonts)\//.test(p);
    if (serveFile(req, res, f, { maxAge: versioned || isImg ? 365 * 86400 : 3600, immutable: versioned || p.startsWith('/fonts/') })) return;
  }

  // 404 localisée
  const lang = p.startsWith('/en/') ? 'en' : p.startsWith('/fr/') ? 'fr' : i18n.detect(req);
  const nonce = crypto.randomBytes(16).toString('base64');
  securityHeaders(res, nonce);
  return send(req, res, 404, pages.notFound({ req, nonce, lang }), 'text/html; charset=utf-8', { 'Cache-Control': 'no-store' });
}

/**
 * Aperçu privé : si PREVIEW_PASSWORD est défini, tout le site exige une
 * authentification HTTP (identifiant libre) et n'est pas indexé.
 */
function previewGate(req, res) {
  const pw = process.env.PREVIEW_PASSWORD;
  // NOINDEX=1 : site accessible sans mot de passe mais exclu des moteurs de recherche
  if (process.env.NOINDEX === '1') res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (!pw) return true;
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const p = req.url.split('?')[0];
  if (p === '/healthz' || p === '/api/stripe/webhook') return true;
  const m = /^Basic (.+)$/.exec(req.headers.authorization || '');
  const given = m ? Buffer.from(m[1], 'base64').toString('utf8').split(':').slice(1).join(':') : '';
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(pw).digest();
  if (crypto.timingSafeEqual(a, b)) return true;
  res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="MAISON ELYS - apercu prive", charset="UTF-8"', 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end('Aperçu privé — accès protégé.');
  return false;
}

const server = http.createServer(async (req, res) => {
  try {
    if (config.isProd) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    if (!previewGate(req, res)) return;
    await route(req, res);
  } catch (err) {
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    if (res.headersSent) return res.end();
    if (req.url.startsWith('/api/') || req.url.startsWith('/admin/api/')) return json(req, res, status, { error: status >= 500 ? 'server_error' : err.message });
    send(req, res, status, status >= 500 ? 'Erreur serveur' : err.message, 'text/plain; charset=utf-8');
  }
});

if (require.main === module) {
  server.listen(config.port, () => {
    console.log(`MAISON ÉLYS — http://localhost:${config.port}  (paiement : ${require('./src/payments').paymentMode()}, e-mails : ${config.mail.provider})`);
    if (!config.isProd && !process.env.ADMIN_PASSWORD) console.log('Admin : /admin — mot de passe de développement « elysea-admin » (définissez ADMIN_PASSWORD en production).');
    if (config.isProd && !config.admin.password) console.warn('⚠ ADMIN_PASSWORD non défini : l’administration est désactivée.');
  });
}

module.exports = server;
