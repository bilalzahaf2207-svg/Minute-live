#!/usr/bin/env node
/**
 * MAISON ÉLYS — génération du système de logo.
 *   node tools/brand.mjs
 * Sortie : public/img/brand/*.svg (+ PNG pour favicon, icône d'application, réseaux sociaux)
 *
 * Monogramme « ME » : un M formé de deux arches (l'arche, motif d'architecture
 * intérieure de la maison) et un E dont les trois traits répondent aux
 * jambages. Tracé au trait fin, sans couronne, diamant ni visage.
 * Mot-symbole : Cormorant Garamond 500, capitales, approche 0,3 em.
 * La police est embarquée dans chaque SVG : rendu identique partout
 * (navigateur, e-mail, facture PDF, impression).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public/img/brand');
fs.mkdirSync(OUT, { recursive: true });

export const PALETTE = { ivory: '#EAE2D9', sand: '#B7A394', mocha: '#60483D', burgundy: '#702D3D', espresso: '#29231F' };
const FONT = fs.readFileSync(path.join(ROOT, 'public/fonts/cormorant-garamond-latin-500-normal.woff2')).toString('base64');
const SANS = fs.readFileSync(path.join(ROOT, 'public/fonts/manrope-latin-wght-normal.woff2')).toString('base64');
const style = `<style>@font-face{font-family:"ME Serif";src:url(data:font/woff2;base64,${FONT}) format("woff2");font-weight:500}@font-face{font-family:"ME Sans";src:url(data:font/woff2;base64,${SANS}) format("woff2");font-weight:200 800}.w{font-family:"ME Serif",Georgia,serif;font-weight:500}.s{font-family:"ME Sans",Helvetica,Arial,sans-serif;font-weight:500}</style>`;

/** Monogramme ME, boîte 64 × 64, trait `sw`. */
export function monogram(color, sw = 1.6) {
  return `<g fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">
    <path d="M9 47V23a8 8 0 0 1 16 0v24M25 23a8 8 0 0 1 16 0v24"/>
    <path d="M47 15v32M47 15h9M47 31h7M47 47h9"/>
    <path d="M5 54h54" stroke-width="${sw * 0.6}"/>
  </g>`;
}

const svg = (w, h, inner, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="MAISON ÉLYS">${style}${bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : ''}${inner}</svg>`;
const word = (x, y, size, color, anchor = 'middle', ls = 0.3) => `<text class="w" x="${x}" y="${y}" font-size="${size}" letter-spacing="${size * ls}" text-anchor="${anchor}" fill="${color}">MAISON ÉLYS</text>`;
const tagline = (x, y, size, color, anchor = 'middle') => `<text class="s" x="${x}" y="${y}" font-size="${size}" letter-spacing="${size * 0.32}" text-anchor="${anchor}" fill="${color}">BEAUTY DESERVES A PLACE.</text>`;

const files = {};
for (const [tone, ink, sub] of [['dark', PALETTE.espresso, PALETTE.mocha], ['light', PALETTE.ivory, PALETTE.sand]]) {
  // 1. logo principal (empilé) : monogramme, mot-symbole, signature
  files[`logo-principal-${tone}.svg`] = svg(520, 300, `<g transform="translate(228 22) scale(1)">${monogram(ink, 1.6)}</g>${word(268, 170, 46, ink)}<line x1="210" y1="200" x2="310" y2="200" stroke="${sub}" stroke-width="1"/>${tagline(265, 236, 12, sub)}`);
  // 2. version horizontale
  files[`logo-horizontal-${tone}.svg`] = svg(560, 96, `<g transform="translate(8 16)">${monogram(ink, 1.6)}</g><line x1="92" y1="22" x2="92" y2="74" stroke="${sub}" stroke-width="1"/>${word(118, 62, 34, ink, 'start')}`);
  // 3. version compacte (mot-symbole seul)
  files[`logo-compact-${tone}.svg`] = svg(420, 64, word(212, 44, 32, ink));
  // 4. monogramme
  files[`monogram-${tone}.svg`] = svg(64, 64, monogram(ink, 1.6));
}
// 5. icônes : monogramme ivoire sur espresso / bordeaux
files['favicon.svg'] = svg(64, 64, `<rect width="64" height="64" rx="14" fill="${PALETTE.espresso}"/><g transform="translate(6 5) scale(.82)">${monogram(PALETTE.ivory, 3.2)}</g>`);
files['app-icon.svg'] = svg(512, 512, `<rect width="512" height="512" fill="${PALETTE.espresso}"/><g transform="translate(116 110) scale(4.4)">${monogram(PALETTE.ivory, 1.5)}</g>`);
// 6. réseaux sociaux : avatar, partage Open Graph, story
files['social-avatar.svg'] = svg(1080, 1080, `<g transform="translate(316 230) scale(7)">${monogram(PALETTE.ivory, 1.4)}</g>${word(548, 810, 64, PALETTE.ivory)}`, PALETTE.burgundy);
files["social-og.svg"] = svg(1200, 630, `<g transform="translate(544 96) scale(1.75)">${monogram(PALETTE.espresso, 1.5)}</g>${word(608, 330, 72, PALETTE.espresso)}<line x1="540" y1="380" x2="660" y2="380" stroke="${PALETTE.sand}" stroke-width="1.5"/>${tagline(604, 440, 18, PALETTE.mocha)}`, PALETTE.ivory);
files['social-story.svg'] = svg(1080, 1920, `<g transform="translate(380 640) scale(5)">${monogram(PALETTE.ivory, 1.3)}</g>${word(548, 1110, 66, PALETTE.ivory)}${tagline(544, 1200, 22, PALETTE.sand)}`, PALETTE.espresso);

for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(OUT, name), content);
// alias historiques
fs.copyFileSync(path.join(OUT, 'favicon.svg'), path.join(ROOT, 'public/img/favicon.svg'));
fs.copyFileSync(path.join(OUT, 'logo-horizontal-dark.svg'), path.join(ROOT, 'public/img/logo.svg'));
fs.copyFileSync(path.join(OUT, 'monogram-dark.svg'), path.join(ROOT, 'public/img/monogram.svg'));

// PNG (icône d'application, apple-touch, réseaux sociaux) via Chromium
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [src, out, w, h] of [['app-icon.svg', 'app-icon-512.png', 512, 512], ['app-icon.svg', 'apple-touch-icon.png', 180, 180], ['social-avatar.svg', 'social-avatar.png', 1080, 1080], ['social-og.svg', 'social-og.png', 1200, 630], ['social-story.svg', 'social-story.png', 1080, 1920]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<html><body style="margin:0">${files[src].replace('<svg ', `<svg style="display:block;width:${w}px;height:${h}px" `)}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(OUT, out) });
}
await browser.close();
console.log(`✓ ${Object.keys(files).length} SVG + 5 PNG dans public/img/brand`);
