'use strict';
/**
 * MAISON ÉLYS — pages de marque et de catalogue :
 * collections, univers (Beauté, Mobilier, Décoration), collection, notre histoire,
 * Journal, recherche, livraison et retours, cookies.
 *
 * Règle : aucune donnée inventée. Une collection sans produit est présentée
 * comme « en préparation » (et non indexée) ; le Journal n'affiche que des
 * articles réellement publiés ; les informations commerciales viennent des
 * réglages de l'admin.
 */
const store = require('../store');
const { t, L, url, collectionUrl, articleUrl, INTL } = require('../i18n');
const { escapeHtml: e } = require('../http');
const { formatMoney, variantPricing } = require('../commerce');
const { page, picture, render, icon, reassurance, origin } = require('./layout');

const tx = (lang) => (k, v) => e(t(lang, k, v));
const crumbs = (req, lang, trail) => {
  const o = origin(req);
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: trail.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${o}${href}` })) };
};

function catalog() {
  const c = store.get('collections') || { collections: [], universes: {} };
  const p = store.get('product');
  const products = [p].filter(Boolean);
  const productsIn = (slug) => products.filter((x) => x.collection === slug);
  return { c, p, products, productsIn };
}

/* ------------------------------------------------------------------ */
/* Composants                                                          */
/* ------------------------------------------------------------------ */
/** Fiche finition (produit réel × coloris réel), prix et stock connectés au catalogue. */
function finishCard(p, v, lang, { sizes = '(max-width: 600px) 92vw, (max-width: 1100px) 46vw, 30vw' } = {}) {
  const T = tx(lang);
  const s = store.get('settings');
  const g = p.gallery.find((x) => x.id === v.image);
  const pr = variantPricing(p, v);
  const stock = v.stock <= 0 ? `<span class="stock out">${T('product.outOfStock')}</span>` : s.showLowStock && v.stock <= s.lowStockThreshold ? `<span class="stock low">${T('product.lowStock', { n: v.stock })}</span>` : `<span class="stock in">${T('product.inStock')}</span>`;
  return `<li class="color-tile product-card reveal" data-pattern="${e(v.pattern || 'stripes')}" data-price="${pr.price}" data-name="${e(L(v.name, lang))}">
    <a href="${url('product', lang)}?coloris=${encodeURIComponent(v.id)}#buy" class="color-tile-link">
      <figure class="frame frame-square">${g ? picture(g, lang, { sizes }) : ''}</figure>
      <div class="color-tile-body">
        <span class="card-kicker">${e(L(p.name, lang))}</span>
        <span class="color-name"><span class="sw sw-${e(v.pattern || 'stripes')}" style="--a:${e(v.swatch?.[0] || '#ccc')};--b:${e(v.swatch?.[1] || v.swatch?.[0] || '#999')}" aria-hidden="true"></span>${e(L(v.name, lang))}</span>
        <span class="color-meta"><span class="price-now">${formatMoney(pr.price, lang)} <small>${T('product.ttc')}</small></span>${stock}</span>
      </div>
    </a></li>`;
}

/** Grille filtrable / triable des finitions d'une liste de produits. */
function productGrid(products, lang) {
  const T = tx(lang);
  const items = products.flatMap((p) => p.variants.filter((v) => v.active !== false).map((v) => [p, v]));
  if (!items.length) return '';
  const groups = [['all', 'colors.filter.all'], ['solid', 'colors.filter.solid'], ['stripes', 'colors.filter.stripes'], ['leopard', 'colors.filter.leopard']]
    .filter(([k]) => k === 'all' || items.some(([, v]) => (v.pattern || 'stripes') === k));
  return `<div class="catalog" data-color-filter data-sortable>
  <div class="catalog-bar">
    <div class="tech-tabs color-filters" role="toolbar" aria-label="${T('colors.filterLabel')}">${groups.map(([k, label], i) => `<button type="button" class="tech-tab${i === 0 ? ' is-active' : ''}" data-filter="${k}" aria-pressed="${i === 0}">${T(label)}</button>`).join('')}</div>
    <label class="sort"><span>${T('catalog.sort')}</span><select data-sort aria-label="${T('catalog.sort')}">
      <option value="featured">${T('catalog.sort.featured')}</option><option value="price-asc">${T('catalog.sort.priceAsc')}</option><option value="price-desc">${T('catalog.sort.priceDesc')}</option><option value="name">${T('catalog.sort.name')}</option>
    </select></label>
    <p class="catalog-count" data-count>${T('catalog.count', { n: items.length })}</p>
  </div>
  <ul class="color-grid" data-grid>${items.map(([p, v]) => finishCard(p, v, lang)).join('')}</ul>
</div>`;
}

function collectionCard(col, lang, count) {
  const T = tx(lang);
  return `<li class="collection-card reveal">
    <a href="${collectionUrl(col.slug, lang)}">
      <figure class="frame frame-tall">${render(col.image, lang, { sizes: '(max-width: 900px) 88vw, 30vw', alt: `${L(col.name, lang)} — ${L(col.kicker, lang)}` })}</figure>
      <span class="collection-status">${count ? T('collections.pieces', { n: count }) : T('collections.upcoming')}</span>
      <h3 class="collection-name">${e(L(col.name, lang))}</h3>
      <p class="collection-kicker">${e(L(col.kicker, lang))}</p>
    </a></li>`;
}

/** The Élys Letter — inscription (double consentement). */
function newsletter(lang, source = 'site', { compact = false } = {}) {
  const T = tx(lang);
  return `<form class="letter-form${compact ? ' is-compact' : ''}" data-newsletter data-source="${e(source)}" novalidate>
    <div class="letter-row">
      <label class="sr-only" for="nl-${e(source)}">${T('letter.email')}</label>
      <input id="nl-${e(source)}" type="email" name="email" autocomplete="email" required placeholder="${T('letter.placeholder')}">
      <button class="btn btn-dark" type="submit">${T('letter.submit')}</button>
    </div>
    <label class="letter-consent"><input type="checkbox" name="consent" required> <span>${T('letter.consent')} <a href="${url('privacy', lang)}">${T('footer.privacy')}</a>.</span></label>
    <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    <p class="letter-status" data-letter-status role="status" aria-live="polite"></p>
  </form>`;
}

function upcoming(lang, source) {
  const T = tx(lang);
  return `<div class="upcoming reveal">
    <p class="eyebrow">${T('collections.upcoming')}</p>
    <h2 class="title">${T('collections.upcoming.title')}</h2>
    <p class="lead">${T('collections.upcoming.text')}</p>
    ${newsletter(lang, source, { compact: true })}
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Pages                                                               */
/* ------------------------------------------------------------------ */
function collections(ctx) {
  const { lang } = ctx; const T = tx(lang);
  const { c, productsIn } = catalog();
  const o = origin(ctx.req);
  const list = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: t(lang, 'collections.title'), url: `${o}${url('collections', lang)}`, hasPart: c.collections.map((x) => ({ '@type': 'CollectionPage', name: L(x.name, lang), url: `${o}${collectionUrl(x.slug, lang)}` })) };
  const body = `<section class="page-hero page-hero-center"><div class="container narrow">
  <p class="eyebrow reveal">${T('nav.collections')}</p>
  <h1 class="display-xl reveal">${T('collections.title')}</h1>
  <p class="lead reveal">${T('collections.text')}</p>
</div></section>
<section class="section"><div class="container"><ul class="collection-grid">${c.collections.map((x) => collectionCard(x, lang, productsIn(x.slug).reduce((n, p) => n + p.variants.filter((v) => v.active !== false).length, 0))).join('')}</ul></div></section>`;
  return page({ ...ctx, page: 'collections', title: t(lang, 'meta.collections.title'), description: t(lang, 'meta.collections.description'), bodyClass: 'page-collections', jsonld: [list, crumbs(ctx.req, lang, [[t(lang, 'nav.home'), url('home', lang)], [t(lang, 'nav.collections'), url('collections', lang)]])], body });
}

function universe(ctx, key) {
  const { lang } = ctx; const T = tx(lang);
  const { c, productsIn } = catalog();
  const u = c.universes[key] || { collections: [] };
  const cols = c.collections.filter((x) => u.collections.includes(x.slug));
  const prods = cols.flatMap((x) => productsIn(x.slug));
  const body = `<section class="page-hero universe-hero"><div class="container split">
  <div class="split-text">
    <p class="eyebrow reveal">${T('nav.collections')}</p>
    <h1 class="display-xl reveal">${T(`universe.${key}.title`)}</h1>
    <p class="lead reveal">${T(`universe.${key}.text`)}</p>
    <p class="universe-links reveal">${cols.map((x) => `<a class="link-arrow" href="${collectionUrl(x.slug, lang)}">${e(L(x.name, lang))} ${icon('arrow')}</a>`).join('')}</p>
  </div>
  <div class="split-media"><figure class="frame frame-tall reveal">${render(u.image || cols[0]?.image || 'hero', lang, { sizes: '(max-width: 900px) 100vw, 45vw', alt: t(lang, `universe.${key}.title`) })}</figure></div>
</div></section>
<section class="section"><div class="container">${prods.length ? productGrid(prods, lang) : upcoming(lang, `universe-${key}`)}</div></section>`;
  return page({ ...ctx, page: key, title: `${t(lang, `universe.${key}.title`)} — ${t(lang, `universe.${key}.meta`)} | MAISON ÉLYS`, description: t(lang, `universe.${key}.text`), noindex: !prods.length, bodyClass: 'page-universe', jsonld: [crumbs(ctx.req, lang, [[t(lang, 'nav.home'), url('home', lang)], [t(lang, `nav.${key}`), url(key, lang)]])], body });
}

function collection(ctx, slug) {
  const { lang } = ctx; const T = tx(lang);
  const { c, productsIn } = catalog();
  const col = c.collections.find((x) => x.slug === slug);
  if (!col) return { __status: 404, html: require('./pages').notFound(ctx) };
  const prods = productsIn(slug);
  const body = `<section class="collection-hero">
  <div class="collection-hero-media">${render(col.heroImage || col.image, lang, { sizes: '100vw', eager: true, alt: `${L(col.name, lang)} — ${L(col.kicker, lang)}` })}</div>
  <div class="container collection-hero-text">
    <nav class="crumbs" aria-label="${T('nav.breadcrumb')}"><a href="${url('home', lang)}">${T('nav.home')}</a><span>/</span><a href="${url('collections', lang)}">${T('nav.collections')}</a><span>/</span><span aria-current="page">${e(L(col.name, lang))}</span></nav>
    <p class="eyebrow reveal">${e(L(col.kicker, lang))}</p>
    <h1 class="display-xl reveal">${e(L(col.name, lang))}</h1>
    <p class="lead reveal">${e(L(col.intro, lang))}</p>
  </div>
</section>
<section class="section"><div class="container">${prods.length ? productGrid(prods, lang) : upcoming(lang, `collection-${slug}`)}</div></section>`;
  const o = origin(ctx.req);
  return page({ ...ctx, page: 'collection', canonical: collectionUrl(slug, lang), altPath: (l) => collectionUrl(slug, l), title: `${L(col.name, lang)} — ${L(col.kicker, lang)} | MAISON ÉLYS`, description: L(col.intro, lang), noindex: !prods.length, bodyClass: 'page-collection', image: `/img/renders/${col.heroImage || 'hero'}-1400.jpg`,
    jsonld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: L(col.name, lang), description: L(col.intro, lang), url: `${o}${collectionUrl(slug, lang)}` }, crumbs(ctx.req, lang, [[t(lang, 'nav.home'), url('home', lang)], [t(lang, 'nav.collections'), url('collections', lang)], [L(col.name, lang), collectionUrl(slug, lang)]])], body });
}

function story(ctx) {
  const { lang } = ctx; const T = tx(lang);
  const pillars = ['design', 'function', 'materials', 'comfort', 'elegance'];
  const body = `<section class="story-hero">
  <div class="story-hero-media" data-parallax="0.12">${render('hero', lang, { sizes: '100vw', eager: true, alt: t(lang, 'story.heroAlt') })}</div>
  <div class="container story-hero-text">
    <p class="eyebrow reveal">${T('nav.story')}</p>
    <h1 class="display-xl reveal">${T('story.title')}</h1>
    <p class="story-signature reveal">Beauty deserves a place.</p>
  </div>
</section>
<section class="section"><div class="container narrow story-text">
  ${['p1', 'p2', 'p3', 'p4'].map((k, i) => `<p class="${i === 0 ? 'story-lede' : 'lead'} reveal">${T(`story.${k}`)}</p>`).join('')}
</div></section>
<section class="section story-mosaic"><div class="container mosaic">
  <figure class="frame frame-tall reveal">${render('macro-fabric', lang, { sizes: '(max-width: 900px) 100vw, 40vw', alt: t(lang, 'story.alt.fabric') })}</figure>
  <figure class="frame frame-wide reveal" style="--d:.1s">${render('interior-minimal', lang, { sizes: '(max-width: 900px) 100vw, 55vw', alt: t(lang, 'story.alt.interior') })}</figure>
  <figure class="frame frame-square reveal" style="--d:.2s">${render('macro-wood', lang, { sizes: '(max-width: 900px) 100vw, 30vw', alt: t(lang, 'story.alt.wood') })}</figure>
  <blockquote class="mosaic-quote reveal">${T('story.quote')}<cite>MAISON ÉLYS</cite></blockquote>
</div></section>
<section class="section section-dark"><div class="container">
  <div class="section-head"><p class="eyebrow reveal">${T('home.experience.eyebrow')}</p><h2 class="display reveal">${T('home.experience.title')}</h2></div>
  <ol class="pillars">${pillars.map((k, i) => `<li class="pillar reveal" style="--d:${i * 0.06}s"><span class="pillar-num">0${i + 1}</span><h3>${T(`pillar.${k}.title`)}</h3><p>${T(`pillar.${k}.text`)}</p></li>`).join('')}</ol>
</div></section>
<section class="section cta-band"><div class="container center">
  <p class="eyebrow reveal">${T('story.cta.eyebrow')}</p>
  <h2 class="display reveal">${T('story.cta.title')}</h2>
  <a class="btn btn-dark reveal" href="${url('collections', lang)}">${T('home.hero.ctaCollection')}</a>
</div></section>`;
  return page({ ...ctx, page: 'story', title: t(lang, 'meta.story.title'), description: t(lang, 'meta.story.description'), bodyClass: 'page-story', transparentHeader: 'light', jsonld: [{ '@context': 'https://schema.org', '@type': 'AboutPage', name: t(lang, 'story.title'), url: `${origin(ctx.req)}${url('story', lang)}` }], body });
}

function journal(ctx, cat) {
  const { lang } = ctx; const T = tx(lang);
  const j = store.get('journal') || { categories: [], articles: [] };
  const published = j.articles.filter((a) => a.published && L(a.title, lang)).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const list = cat ? published.filter((a) => a.category === cat) : published;
  const catName = (slug) => L(j.categories.find((x) => x.slug === slug)?.name, lang);
  const card = (a) => `<li class="article-card reveal"><a href="${articleUrl(a.slug, lang)}">
    <figure class="frame frame-wide">${a.image ? render(a.image, lang, { sizes: '(max-width: 900px) 100vw, 45vw', alt: L(a.title, lang) }) : ''}</figure>
    <span class="article-meta">${e(catName(a.category))}${a.date ? ` · <time datetime="${e(a.date)}">${new Date(a.date).toLocaleDateString(INTL[lang], { day: 'numeric', month: 'long', year: 'numeric' })}</time>` : ''}</span>
    <h2 class="title-sm">${e(L(a.title, lang))}</h2><p>${e(L(a.excerpt, lang))}</p></a></li>`;
  const body = `<section class="page-hero page-hero-center"><div class="container narrow">
  <p class="eyebrow reveal">MAISON ÉLYS</p>
  <h1 class="display-xl reveal">${T('journal.title')}</h1>
  <p class="lead reveal">${T('journal.text')}</p>
</div></section>
<section class="section"><div class="container">
  <nav class="journal-cats" aria-label="${T('journal.categories')}"><a href="${url('journal', lang)}"${!cat ? ' aria-current="page"' : ''}>${T('journal.all')}</a>${j.categories.map((c) => `<a href="${url('journal', lang, { [lang === 'fr' ? 'categorie' : 'category']: c.slug })}"${cat === c.slug ? ' aria-current="page"' : ''}>${e(L(c.name, lang))}</a>`).join('')}</nav>
  ${list.length ? `<ul class="article-grid">${list.map(card).join('')}</ul>` : `<div class="upcoming reveal"><h2 class="title">${T('journal.empty.title')}</h2><p class="lead">${T('journal.empty.text')}</p>${newsletter(lang, 'journal', { compact: true })}</div>`}
</div></section>`;
  return page({ ...ctx, page: 'journal', title: t(lang, 'meta.journal.title'), description: t(lang, 'meta.journal.description'), noindex: !published.length || !!cat, bodyClass: 'page-journal', body });
}

function article(ctx, slug) {
  const { lang } = ctx; const T = tx(lang);
  const j = store.get('journal') || { categories: [], articles: [] };
  const a = j.articles.find((x) => x.slug === slug && x.published && L(x.title, lang));
  if (!a) return { __status: 404, html: require('./pages').notFound(ctx) };
  const paras = L(a.body, lang).split(/\n{2,}/).map((p) => p.startsWith('## ') ? `<h2>${e(p.slice(3))}</h2>` : `<p>${e(p)}</p>`).join('');
  const o = origin(ctx.req);
  const body = `<article class="section page-top"><div class="container narrow prose article">
  <nav class="crumbs" aria-label="${T('nav.breadcrumb')}"><a href="${url('journal', lang)}">${T('journal.title')}</a></nav>
  <h1 class="display">${e(L(a.title, lang))}</h1>
  <p class="article-meta">${a.date ? `<time datetime="${e(a.date)}">${new Date(a.date).toLocaleDateString(INTL[lang], { day: 'numeric', month: 'long', year: 'numeric' })}</time>` : ''}</p>
  ${a.image ? `<figure class="frame frame-wide">${render(a.image, lang, { sizes: '(max-width: 900px) 100vw, 860px', alt: L(a.title, lang), eager: true })}</figure>` : ''}
  ${paras}
</div></article>`;
  return page({ ...ctx, page: 'article', canonical: articleUrl(slug, lang), title: `${L(a.title, lang)} | Journal MAISON ÉLYS`, description: L(a.excerpt, lang), bodyClass: 'page-article',
    jsonld: [{ '@context': 'https://schema.org', '@type': 'Article', headline: L(a.title, lang), datePublished: a.date, author: { '@type': 'Organization', name: 'MAISON ÉLYS' }, publisher: { '@type': 'Organization', name: 'MAISON ÉLYS' }, mainEntityOfPage: `${o}${articleUrl(slug, lang)}` }], body });
}

/** Recherche plein texte (insensible aux accents) : produits, finitions, collections, pages, Journal. */
function search(ctx, qRaw) {
  const { lang } = ctx; const T = tx(lang);
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const q = String(qRaw || '').slice(0, 80).trim();
  const terms = norm(q).split(/\s+/).filter((w) => w.length > 1);
  const { c, products } = catalog();
  const results = [];
  const hit = (text) => terms.length && terms.every((w) => norm(text).includes(w));
  if (terms.length) {
    for (const p of products) {
      if (hit(`${L(p.name, lang)} ${L(p.tagline, lang)} ${t(lang, 'product.description')} coiffeuse vanity miroir mirror pouf tabouret stool rangement storage`)) results.push({ kind: t(lang, 'search.kind.product'), title: L(p.name, lang), text: L(p.tagline, lang), href: url('product', lang) });
      for (const v of p.variants.filter((x) => x.active !== false)) if (hit(`${L(p.name, lang)} ${L(v.name, lang)}`)) results.push({ kind: t(lang, 'search.kind.finish'), title: `${L(p.name, lang)} — ${L(v.name, lang)}`, text: formatMoney(variantPricing(p, v).price, lang), href: `${url('product', lang)}?coloris=${encodeURIComponent(v.id)}#buy` });
    }
    for (const x of c.collections) if (hit(`${L(x.name, lang)} ${L(x.kicker, lang)} ${L(x.intro, lang)}`)) results.push({ kind: t(lang, 'search.kind.collection'), title: L(x.name, lang), text: L(x.kicker, lang), href: collectionUrl(x.slug, lang) });
    for (const pg of ['story', 'design', 'materials', 'inspiration', 'colors', 'contact', 'delivery']) {
      const title = t(lang, `meta.${pg}.title`), desc = t(lang, `meta.${pg}.description`);
      if (hit(`${title} ${desc}`)) results.push({ kind: t(lang, 'search.kind.page'), title: title.split(' | ')[0], text: desc, href: url(pg, lang) });
    }
    for (const a of (store.get('journal').articles || []).filter((x) => x.published)) if (hit(`${L(a.title, lang)} ${L(a.excerpt, lang)} ${L(a.body, lang)}`)) results.push({ kind: 'Journal', title: L(a.title, lang), text: L(a.excerpt, lang), href: articleUrl(a.slug, lang) });
  }
  const suggestions = ['coiffeuse', 'miroir', 'velours', 'bordeaux', 'rayures'].map((w) => (lang === 'en' ? { coiffeuse: 'vanity', miroir: 'mirror', velours: 'velvet', bordeaux: 'burgundy', rayures: 'stripes' }[w] : w));
  const body = `<section class="section page-top"><div class="container narrow">
  <h1 class="display">${T('search.title')}</h1>
  <form class="search-form" role="search" action="${url('search', lang)}" method="get">
    <label class="sr-only" for="search-q">${T('search.label')}</label>
    <input id="search-q" type="search" name="q" value="${e(q)}" placeholder="${T('search.placeholder')}" autocomplete="off" autofocus>
    <button class="btn btn-dark" type="submit">${icon('search')}<span>${T('search.submit')}</span></button>
  </form>
  ${q ? `<p class="search-count" role="status">${T('search.count', { n: results.length, q })}</p>` : ''}
  ${results.length ? `<ul class="search-results">${results.slice(0, 40).map((r) => `<li><a href="${r.href}"><span class="search-kind">${e(r.kind)}</span><strong>${e(r.title)}</strong><span>${e(r.text)}</span></a></li>`).join('')}</ul>`
    : `<div class="search-empty">${q ? `<p>${T('search.none')}</p>` : ''}<p class="muted">${T('search.try')}</p><p class="search-suggest">${suggestions.map((s) => `<a href="${url('search', lang, { q: s })}">${e(s)}</a>`).join('')}</p></div>`}
</div></section>`;
  return page({ ...ctx, page: 'search', title: `${t(lang, 'search.title')} | MAISON ÉLYS`, noindex: true, bodyClass: 'page-search', body });
}

/** Livraison et retours : zones et tarifs réels de l'admin + droits légaux du consommateur. */
function delivery(ctx) {
  const { lang } = ctx; const T = tx(lang);
  const s = store.get('settings');
  const pol = (k) => L(s.policies?.[k], lang);
  const zones = s.shipping?.configured ? `<table class="zones"><thead><tr><th>${T('delivery.zone')}</th><th>${T('delivery.rate')}</th><th>${T('delivery.delay')}</th></tr></thead><tbody>${s.shipping.zones.map((z) => `<tr><td>${e(L(z.name, lang))}</td><td>${z.rate ? formatMoney(z.rate, lang) : T('cart.free')}${z.freeOver ? ` · ${T('cart.free').toLowerCase()} ≥ ${formatMoney(z.freeOver, lang)}` : ''}</td><td>${e(L(z.delay, lang)) || '—'}</td></tr>`).join('')}</tbody></table>`
    : `<p class="muted">${T('delivery.pending')}</p>`;
  const block = (k) => `<h2>${T(`delivery.${k}`)}</h2>${pol(k) ? pol(k).split(/\n{2,}/).map((p) => `<p>${e(p)}</p>`).join('') : `<p class="muted">${T('faq.pending')}</p>`}`;
  const body = `<section class="section page-top"><div class="container narrow prose">
  <p class="eyebrow">${T('footer.help')}</p>
  <h1 class="display">${T('delivery.title')}</h1>
  <h2>${T('delivery.zones')}</h2>${zones}
  ${block('delivery')}${block('returns')}${block('warranty')}
  <h2>${T('delivery.rights')}</h2>
  <p>${T('delivery.rights.withdrawal')}</p>
  <p>${T('delivery.rights.conformity')}</p>
  <p><a class="link-arrow" href="${url('contact', lang)}">${T('nav.contact')} ${icon('arrow')}</a></p>
</div></section>`;
  return page({ ...ctx, page: 'delivery', title: t(lang, 'meta.delivery.title'), description: t(lang, 'meta.delivery.description'), noindex: !s.shipping?.configured, bodyClass: 'page-legal', body });
}

/** Cookies : décrit fidèlement ce que fait le site (aucun traceur sans consentement). */
function cookies(ctx) {
  const { lang } = ctx; const T = tx(lang);
  const body = `<section class="section page-top"><div class="container narrow prose">
  <h1 class="display">${T('cookies.title')}</h1>
  ${['p1', 'p2', 'p3', 'p4', 'p5'].map((k) => `<p>${T(`cookies.${k}`)}</p>`).join('')}
  <p><a class="link-arrow" href="${url('privacy', lang)}">${T('footer.privacy')} ${icon('arrow')}</a></p>
</div></section>`;
  return page({ ...ctx, page: 'cookies', title: `${t(lang, 'cookies.title')} | MAISON ÉLYS`, description: t(lang, 'cookies.p1'), bodyClass: 'page-legal', body });
}

module.exports = { collections, universe, collection, story, journal, article, search, delivery, cookies, newsletter, productGrid, collectionCard, catalog, finishCard };
