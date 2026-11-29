/**
 * Fiche produit : galerie, visionneuse plein écran, achat, barre mobile, 3D.
 */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const E = window.ELYSEA;
const t = (k, v) => { let s = E.i18n[k] || k; if (v) s = s.replace(/\{(\w+)\}/g, (_, x) => v[x] ?? ''); return s; };
const money = (c) => new Intl.NumberFormat(E.intl, { style: 'currency', currency: E.currency, minimumFractionDigits: c % 100 ? 2 : 0 }).format(c / 100);

/* ---------------- Galerie (filtrée par coloris) ---------------- */
const slides = $$('[data-slide]');
const thumbs = $$('[data-thumb]');
const label = $('[data-gallery-label]');
let index = Math.max(0, slides.findIndex((s) => s.classList.contains('is-active')));
let currentVariant = document.querySelector('[data-buy-form] input[name=variant]:checked')?.value || '';
const visible = () => slides.map((s, i) => i).filter((i) => !slides[i].dataset.variant || slides[i].dataset.variant === currentVariant);
/** Charge une diapositive différée (attributs data-src / data-srcset). */
function hydrate(k) {
  const sl = slides[k]; if (!sl || sl.dataset.ready) return;
  sl.querySelectorAll('[data-srcset]').forEach((el) => { el.srcset = el.dataset.srcset; el.removeAttribute('data-srcset'); });
  sl.querySelectorAll('img[data-src]').forEach((el) => { el.src = el.dataset.src; el.removeAttribute('data-src'); });
  sl.dataset.ready = '1';
}
function show(i, focusThumb = false) {
  index = i;
  hydrate(i);
  // précharge les voisines visibles pour une navigation instantanée
  const v = visible(); const p = v.indexOf(i);
  if (p >= 0) { hydrate(v[(p + 1) % v.length]); hydrate(v[(p - 1 + v.length) % v.length]); }
  slides.forEach((s, k) => { s.classList.toggle('is-active', k === index); s.setAttribute('aria-hidden', String(k !== index)); });
  thumbs.forEach((b, k) => { b.classList.toggle('is-active', k === index); b.setAttribute('aria-selected', String(k === index)); });
  if (label) label.textContent = thumbs[index]?.getAttribute('aria-label') || '';
  thumbs[index]?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  if (focusThumb) thumbs[index]?.focus();
}
function step(d) { const v = visible(); const p = v.indexOf(index); show(v[((p < 0 ? 0 : p) + d + v.length) % v.length]); }
function filterGallery(variantId) {
  currentVariant = variantId;
  const v = visible();
  thumbs.forEach((b, k) => (b.hidden = !v.includes(k)));
  const own = v.find((k) => slides[k].dataset.variant === variantId);
  show(own ?? v[0] ?? 0);
}
thumbs.forEach((b, k) => b.addEventListener('click', () => show(k)));
addEventListener('load', () => { const v = visible(); const p = v.indexOf(index); if (p >= 0 && v.length > 1) hydrate(v[(p + 1) % v.length]); });
$('[data-gallery-prev]')?.addEventListener('click', () => step(-1));
$('[data-gallery-next]')?.addEventListener('click', () => step(1));
$('.gallery-thumbs')?.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') { e.preventDefault(); step(1); thumbs[index]?.focus(); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); thumbs[index]?.focus(); }
});
// balayage tactile
const stage = $('[data-gallery-stage]');
let sx = null;
stage?.addEventListener('pointerdown', (e) => { sx = e.clientX; });
stage?.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); sx = null; });

/* ---------------- Visionneuse plein écran ---------------- */
const lb = $('[data-lightbox-root]');
const lbStage = $('[data-lightbox-stage]');
let lbIndex = 0, lbLast = null;
function lbShow(i) {
  lbIndex = i;
  hydrate(i);
  const pic = slides[lbIndex].querySelector('picture').cloneNode(true);
  const img = pic.querySelector('img');
  img.sizes = '100vw'; img.loading = 'eager';
  img.addEventListener('click', () => img.classList.toggle('is-zoomed'));
  lbStage.replaceChildren(pic);
}
function lbOpen(i) { lbLast = document.activeElement; lb.hidden = false; document.body.style.overflow = 'hidden'; lbShow(i); $('[data-lightbox-close]').focus(); }
function lbClose() { lb.hidden = true; document.body.style.overflow = ''; lbLast?.focus(); }
$$('[data-lightbox]').forEach((b) => b.addEventListener('click', (e) => { if (Math.abs((e.clientX || 0) - (sx ?? e.clientX)) > 10) return; lbOpen(+b.dataset.lightbox); }));
$('[data-lightbox-close]')?.addEventListener('click', lbClose);
const lbStep = (d) => { const v = visible(); const p = v.indexOf(lbIndex); lbShow(v[((p < 0 ? 0 : p) + d + v.length) % v.length]); };
$('[data-lightbox-prev]')?.addEventListener('click', () => lbStep(-1));
$('[data-lightbox-next]')?.addEventListener('click', () => lbStep(1));
lb?.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') lbClose();
  if (e.key === 'ArrowRight') lbStep(1);
  if (e.key === 'ArrowLeft') lbStep(-1);
});
lb?.addEventListener('click', (e) => { if (e.target === lb) lbClose(); });

/* ---------------- Achat ---------------- */
const form = $('[data-buy-form]');
if (form) {
  const variants = JSON.parse(form.dataset.variants);
  const low = +form.dataset.low;
  const qty = form.querySelector('input[name=qty]');
  const addBtn = $('[data-add]', form);
  const current = () => variants.find((v) => v.id === form.querySelector('input[name=variant]:checked')?.value) || variants[0];
  const stockHtml = (v) => v.stock <= 0 ? `<span class="stock out">${t('product.outOfStock')}</span>` : low >= 0 && v.stock <= low ? `<span class="stock low">${t('product.lowStock', { n: v.stock })}</span>` : `<span class="stock in">${t('product.inStock')}</span>`;
  function refresh() {
    const v = current();
    $('[data-variant-name]').textContent = form.querySelector('input[name=variant]:checked')?.dataset.name || '';
    $('[data-stock]').innerHTML = stockHtml(v);
    qty.max = Math.max(1, Math.min(10, v.stock));
    if (+qty.value > +qty.max) qty.value = qty.max;
    addBtn.disabled = v.stock <= 0;
    const st = $('[data-sticky-add]'); if (st) st.disabled = v.stock <= 0;
    $$('[data-price-now]').forEach((el) => (el.textContent = money(v.price)));
    $$('[data-price-was]').forEach((el) => (el.textContent = v.compareAt ? money(v.compareAt) : ''));
    const sp = $('[data-sticky-price]'); if (sp) sp.textContent = money(v.price);
    filterGallery(v.id);
    window.__elyseaViewer?.setFabric?.(v.fabric);
    // l'adresse reflète le coloris (partage, retour arrière)
    const u = new URL(location.href); u.searchParams.set('coloris', v.id); history.replaceState(null, '', u);
  }
  form.addEventListener('change', (e) => { if (e.target.name === 'variant') refresh(); });
  $('[data-qty-dec]', form).addEventListener('click', () => { qty.value = Math.max(1, +qty.value - 1); });
  $('[data-qty-inc]', form).addEventListener('click', () => { qty.value = Math.min(+qty.max, +qty.value + 1); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = current();
    if (v.stock <= 0) return;
    window.ELYSEA_SITE.addToCart(v.id, Math.max(1, Math.min(+qty.max, +qty.value || 1)));
  });
  $('[data-sticky-add]')?.addEventListener('click', () => { const v = current(); if (v.stock > 0) window.ELYSEA_SITE.addToCart(v.id, 1); });

  // barre d'achat mobile : visible quand le bouton principal sort de l'écran
  const sticky = $('[data-sticky-buy]');
  if (sticky) {
    sticky.hidden = false;
    new IntersectionObserver(([en]) => sticky.classList.toggle('is-visible', !en.isIntersecting && en.boundingClientRect.top < 0)).observe(addBtn);
  }
}

/* ---------------- Viewer 3D (showroom) ---------------- */
const root = $('[data-viewer]');
if (root) {
  let api = null, loading = null;
  const startBtn = $('[data-viewer-start]', root);
  const buyForm = document.querySelector('[data-buy-form]');
  const labels = {
    mirror: (s) => t(s.mirror ? 'product.viewer.mirrorClose' : 'product.viewer.mirror'),
    pouf: (s) => t(s.pouf ? 'product.viewer.poufIn' : 'product.viewer.pouf'),
    rotate: (s) => t(s.rotate ? 'product.viewer.stop' : 'product.viewer.rotate')
  };
  function onState(s) {
    root.dataset.mode = s.mode;
    $$('[data-act]', root).forEach((b) => {
      const k = b.dataset.act;
      let on = false;
      if (k === 'view') on = s.view === b.dataset.view;
      else if (k === 'focus') on = s.focus === b.dataset.focus;
      else if (k in s) on = !!s[k];
      if (k !== 'reset') b.setAttribute('aria-pressed', String(on));
      if (labels[k]) b.setAttribute('aria-label', labels[k](s));
      // commandes contextuelles : masquées quand elles n'ont pas de sens dans le mode courant
      b.hidden = (b.dataset.hideIn || '').split(' ').includes(s.mode);
    });
    $$('[data-preset]', root).forEach((b) => b.setAttribute('aria-pressed', String(s.preset === b.dataset.preset)));
  }
  function currentFabric() {
    if (!buyForm) return null;
    const id = buyForm.querySelector('input[name=variant]:checked')?.value;
    return JSON.parse(buyForm.dataset.variants).find((x) => x.id === id) || null;
  }
  function start() {
    if (api) return Promise.resolve(api);
    if (loading) return loading;
    loading = (async () => {
      const { webglAvailable, mountViewer } = await import('./3d/viewer.js');
      if (!webglAvailable()) { $('[data-viewer-fallback]', root).hidden = false; startBtn.hidden = true; root.classList.add('no-webgl'); return null; }
      root.classList.add('is-loading'); $('[data-viewer-loading]', root).hidden = false;
      try {
        api = await mountViewer(root, { onState });
        window.__elyseaViewer = api;
        const sel = currentFabric();
        if (sel) api.setFabric(sel.fabric);
        root.classList.add('is-live');
        return api;
      } catch (err) {
        console.error(err);
        $('[data-viewer-fallback]', root).hidden = false;
        return null;
      } finally {
        root.classList.remove('is-loading'); $('[data-viewer-loading]', root).hidden = true;
      }
    })();
    return loading;
  }
  startBtn.addEventListener('click', start);
  // toute commande démarre la 3D si besoin, puis s'applique
  const run = (fn) => async () => { const a = await start(); if (a) fn(a, a.state); };
  const ACTIONS = {
    rotate: (a, s) => a.setRotate(!s.rotate),
    mirror: (a, s) => a.setMirror(!s.mirror),
    pouf: (a, s) => a.setPouf(!s.pouf),
    explode: (a, s) => a.setExplode(!s.explode),
    dims: (a, s) => a.setDims(!s.dims),
    materials: (a, s) => a.setMaterials(!s.materials),
    reset: (a) => a.reset()
  };
  $$('[data-act]', root).forEach((b) => b.addEventListener('click', run((a) => {
    const k = b.dataset.act;
    if (k === 'view') a.setView(b.dataset.view);
    else if (k === 'focus') a.focus(b.dataset.focus);
    else ACTIONS[k]?.(a, a.state);
  })));
  $$('[data-preset]', root).forEach((b) => b.addEventListener('click', run((a) => a.setPreset(b.dataset.preset))));
  // finitions : la sélection dans la 3D pilote le formulaire d'achat (prix, stock, galerie) et inversement
  const finishName = $('[data-finish-name]', root);
  function syncFinishes() {
    const id = buyForm?.querySelector('input[name=variant]:checked')?.value;
    $$('[data-finish]', root).forEach((f) => f.setAttribute('aria-pressed', String(f.dataset.finish === id)));
    const input = buyForm?.querySelector(`input[name=variant][value="${CSS.escape(id || '')}"]`);
    if (finishName && input) finishName.textContent = input.dataset.name;
  }
  $$('[data-finish]', root).forEach((f) => f.addEventListener('click', () => {
    const input = buyForm?.querySelector(`input[name=variant][value="${CSS.escape(f.dataset.finish)}"]`);
    if (!input) return;
    input.checked = true;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    syncFinishes();
  }));
  buyForm?.addEventListener('change', syncFinishes);
  // démarrage automatique sur ordinateur, à l'approche de la section ; sur mobile, au premier geste
  const saveData = navigator.connection?.saveData;
  if (matchMedia('(pointer: fine) and (min-width: 901px)').matches && !saveData) {
    const io = new IntersectionObserver(([en]) => { if (en.isIntersecting) { io.disconnect(); start(); } }, { rootMargin: '300px' });
    io.observe(root);
  }
}
