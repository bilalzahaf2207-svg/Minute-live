'use strict';
/**
 * Vues techniques cotées (SVG) : face, côté, dessus.
 * ------------------------------------------------------------------
 * Géométrie identique au modèle 3D (public/js/3d/vanity-model.js, objet DIM).
 * Seules les cotes VALIDÉES par la fiche fabricant (product.dimensions) sont
 * annotées ; les volumes estimés (bandeau, dossier, assise) sont dessinés
 * sans cote. La cote de 73 cm, sans point de référence précisé, n'est pas tracée.
 */
const { t } = require('../i18n');
const { escapeHtml: e } = require('../http');

// Géométrie en cm (miroir de DIM côté 3D)
const G = {
  R: 31.5, H: 77, shellT: 4.5, openHalf: 52, apronR: 27, apronBottom: 57, ringH: 3,
  backT: 4, backH: 64, seatR: 19, seatCZ: 8, seatH: 45, cushionT: 7, travel: 50, stoolW: 46
};
G.backHalf = (Math.asin(G.stoolW / 2 / G.R) * 180) / Math.PI;
const rad = (d) => (d * Math.PI) / 180;
const S = 4; // px par cm

/** Ligne de cote avec flèches et valeur. */
function dim(x1, y1, x2, y2, label, { side = 'top', ext = [] } = {}) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const vertical = Math.abs(x1 - x2) < 0.01;
  const tx = vertical ? mx + (side === 'left' ? -10 : 10) : mx;
  const ty = vertical ? my : my + (side === 'top' ? -10 : 18);
  const anchor = vertical ? (side === 'left' ? 'end' : 'start') : 'middle';
  return `<g class="dim">${ext.map(([a, b, c, d]) => `<line class="ext" x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`).join('')}
    <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" marker-start="url(#arr)" marker-end="url(#arr)"/>
    <text x="${tx}" y="${ty}" text-anchor="${anchor}"${vertical ? ' dominant-baseline="middle"' : ''}>${e(label)}</text></g>`;
}

function defs() {
  return `<defs><marker id="arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9" fill="none" stroke="currentColor" stroke-width="1.4"/></marker>
  <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" class="hatch"/></pattern></defs>`;
}

/* -------- vue de FACE (pouf rangé) -------- */
function front(d, lang) {
  const W = 63 * S + 160, Hh = 77 * S + 120, ox = W / 2, oy = 77 * S + 50; // origine : sol, axe
  const X = (cm) => ox + cm * S, Y = (cm) => oy - cm * S;
  const sideX = G.R * Math.sin(rad(G.openHalf));
  const backX = G.stoolW / 2;
  return `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${e(t(lang, 'tech.front'))}">${defs()}
  <line class="ground" x1="10" y1="${Y(0)}" x2="${W - 10}" y2="${Y(0)}"/>
  <rect class="body" x="${X(-G.R)}" y="${Y(G.H)}" width="${2 * G.R * S}" height="${G.H * S}" rx="${1.4 * S}"/>
  <line class="seam" x1="${X(-sideX)}" y1="${Y(G.H - 0.5)}" x2="${X(-sideX)}" y2="${Y(0.5)}"/>
  <line class="seam" x1="${X(sideX)}" y1="${Y(G.H - 0.5)}" x2="${X(sideX)}" y2="${Y(0.5)}"/>
  <rect class="band" x="${X(-G.apronR)}" y="${Y(G.H - G.ringH)}" width="${2 * G.apronR * S}" height="${(G.H - G.ringH - G.apronBottom) * S}" rx="${1.6 * S}"/>
  <rect class="wood" x="${X(-G.apronR)}" y="${Y(G.H)}" width="${2 * G.apronR * S}" height="${G.ringH * S}" rx="3"/>
  <rect class="stool" x="${X(-backX)}" y="${Y(G.backH)}" width="${2 * backX * S}" height="${G.backH * S}" rx="${1.6 * S}"/>
  ${d.diameter ? dim(X(-G.R), Y(G.H) - 26, X(G.R), Y(G.H) - 26, `Ø ${d.diameter} cm`, { ext: [[X(-G.R), Y(G.H) - 4, X(-G.R), Y(G.H) - 32], [X(G.R), Y(G.H) - 4, X(G.R), Y(G.H) - 32]] }) : ''}
  ${d.height ? dim(X(-G.R) - 26, Y(G.H), X(-G.R) - 26, Y(0), `${d.height} cm`, { side: 'left', ext: [[X(-G.R) - 4, Y(G.H), X(-G.R) - 32, Y(G.H)]] }) : ''}
  ${d.stoolWidth ? dim(X(-backX), Y(0) + 26, X(backX), Y(0) + 26, `${d.stoolWidth} cm`, { side: 'bottom', ext: [[X(-backX), Y(0) + 4, X(-backX), Y(0) + 32], [X(backX), Y(0) + 4, X(backX), Y(0) + 32]] }) : ''}
  <text class="caption" x="${W / 2}" y="${Hh - 4}" text-anchor="middle">${e(t(lang, 'tech.stoolIn'))}</text>
</svg>`;
}

/* -------- vue de CÔTÉ (pouf sorti, avant à droite) -------- */
function side(d, lang) {
  const zMax = G.R + G.travel;
  const W = (zMax + G.R) * S + 170, Hh = 77 * S + 110, ox = G.R * S + 90, oy = 77 * S + 50;
  const Z = (cm) => ox + cm * S, Y = (cm) => oy - cm * S;
  const backFront = G.R + G.travel, backRear = G.R * Math.cos(rad(G.backHalf)) - G.backT + G.travel;
  const seatFront = G.seatCZ + G.seatR + G.travel, seatRear = G.seatCZ - G.seatR + G.travel;
  return `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${e(t(lang, 'tech.side'))}">${defs()}
  <line class="ground" x1="10" y1="${Y(0)}" x2="${W - 10}" y2="${Y(0)}"/>
  <rect class="body" x="${Z(-G.R)}" y="${Y(G.H)}" width="${2 * G.R * S}" height="${G.H * S}" rx="${1.4 * S}"/>
  <rect class="band" x="${Z(G.R - G.shellT)}" y="${Y(G.H - G.ringH)}" width="${(G.apronR - G.R + G.shellT) * S + 2}" height="${(G.H - G.ringH - G.apronBottom) * S}"/>
  <rect class="wood" x="${Z(G.R - G.shellT)}" y="${Y(G.H)}" width="${(G.apronR - G.R + G.shellT) * S + 2}" height="${G.ringH * S}"/>
  <rect class="stool" x="${Z(seatRear)}" y="${Y(G.seatH)}" width="${(seatFront - seatRear) * S}" height="${G.seatH * S}" rx="${2 * S}"/>
  <line class="seam" x1="${Z(seatRear) + 4}" y1="${Y(G.seatH - G.cushionT)}" x2="${Z(seatFront) - 4}" y2="${Y(G.seatH - G.cushionT)}"/>
  <rect class="stool" x="${Z(backRear)}" y="${Y(G.backH)}" width="${(backFront - backRear) * S}" height="${G.backH * S}" rx="${1.6 * S}"/>
  ${d.height ? dim(Z(-G.R) - 26, Y(G.H), Z(-G.R) - 26, Y(0), `${d.height} cm`, { side: 'left', ext: [[Z(-G.R) - 4, Y(G.H), Z(-G.R) - 32, Y(G.H)]] }) : ''}
  ${d.diameter ? dim(Z(-G.R), Y(G.H) - 26, Z(G.R), Y(G.H) - 26, `${d.diameter} cm`, { ext: [[Z(-G.R), Y(G.H) - 4, Z(-G.R), Y(G.H) - 32], [Z(G.R), Y(G.H) - 4, Z(G.R), Y(G.H) - 32]] }) : ''}
  ${d.seatHeight ? dim(Z(backFront) + 26, Y(G.seatH), Z(backFront) + 26, Y(0), `${d.seatHeight} cm`, { side: 'right', ext: [[Z(seatFront), Y(G.seatH), Z(backFront) + 32, Y(G.seatH)]] }) : ''}
  <text class="caption" x="${W / 2}" y="${Hh - 4}" text-anchor="middle">${e(t(lang, 'tech.stoolOut'))}</text>
</svg>`;
}

/* -------- vue de DESSUS (pouf rangé + position sortie en pointillés) -------- */
function top(d, lang) {
  const span = G.R + G.R + G.travel;
  const W = 2 * G.R * S + 300, Hh = span * S + 120, ox = W / 2, oy = G.R * S + 60;
  // repère : x vers la droite, avant (+Z) vers le bas
  const P = (r, a, dz = 0) => [ox + r * Math.sin(rad(a)) * S, oy + (r * Math.cos(rad(a)) + dz) * S];
  const arc = (r1, r2, a0, a1, dz = 0) => {
    const [x0, y0] = P(r1, a0, dz), [x1, y1] = P(r1, a1, dz), [x2, y2] = P(r2, a1, dz), [x3, y3] = P(r2, a0, dz);
    const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
    return `M${x0},${y0} A${r1 * S},${r1 * S} 0 ${large} 0 ${x1},${y1} L${x2},${y2} A${r2 * S},${r2 * S} 0 ${large} 1 ${x3},${y3} Z`;
  };
  const shell = arc(G.R, G.R - G.shellT, G.openHalf, 360 - G.openHalf);
  const back = (dz) => arc(G.R, G.R - G.backT, -G.backHalf, G.backHalf, dz);
  const chordY = oy + (G.R * Math.cos(rad(G.backHalf)) + G.travel) * S;
  return `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${e(t(lang, 'tech.top'))}">${defs()}
  <circle class="band" cx="${ox}" cy="${oy}" r="${G.apronR * S}"/>
  <circle class="wood-ring" cx="${ox}" cy="${oy}" r="${(G.apronR - 1.5) * S}"/>
  <path class="body" d="${shell}"/>
  <path class="stool" d="${back(0)}"/>
  <circle class="hidden-line" cx="${ox}" cy="${oy + G.seatCZ * S}" r="${G.seatR * S}"/>
  <path class="ghost" d="${back(G.travel)}"/>
  <circle class="ghost" cx="${ox}" cy="${oy + (G.seatCZ + G.travel) * S}" r="${G.seatR * S}"/>
  ${d.diameter ? dim(ox - G.R * S, oy - G.R * S - 26, ox + G.R * S, oy - G.R * S - 26, `Ø ${d.diameter} cm`, { ext: [[ox - G.R * S, oy, ox - G.R * S, oy - G.R * S - 32], [ox + G.R * S, oy, ox + G.R * S, oy - G.R * S - 32]] }) : ''}
  ${d.stoolWidth ? dim(ox - (G.stoolW / 2) * S, chordY + 34, ox + (G.stoolW / 2) * S, chordY + 34, `${d.stoolWidth} cm`, { side: 'bottom', ext: [[ox - (G.stoolW / 2) * S, chordY, ox - (G.stoolW / 2) * S, chordY + 40], [ox + (G.stoolW / 2) * S, chordY, ox + (G.stoolW / 2) * S, chordY + 40]] }) : ''}
  ${d.footprint ? `<text class="note" x="${ox}" y="${oy + 6}" text-anchor="middle">${e(typeof d.footprint === 'object' ? d.footprint[lang] || d.footprint.fr : d.footprint)}</text>` : ''}
  <text class="caption" x="${ox + G.R * S + 8}" y="${oy + (G.seatCZ + G.travel) * S}" dominant-baseline="middle">${e(t(lang, 'tech.stoolOut'))}</text>
</svg>`;
}

/** Bloc complet avec onglets (le JS de site.js bascule les vues). */
function techSection(d, lang, { id = 'dimensions', heading = true } = {}) {
  const views = [['front', front(d, lang)], ['side', side(d, lang)], ['top', top(d, lang)]];
  return `<div class="tech" data-tech id="${id}">
  ${heading ? `<div class="section-head section-head-row"><div><p class="eyebrow reveal">${e(t(lang, 'tech.eyebrow'))}</p><h2 class="display reveal">${e(t(lang, 'tech.title'))}</h2></div><p class="lead reveal">${e(t(lang, 'tech.text'))}</p></div>` : ''}
  <div class="tech-tabs" role="tablist">${views.map(([k], i) => `<button type="button" role="tab" class="tech-tab${i === 0 ? ' is-active' : ''}" aria-selected="${i === 0}" data-tech-tab="${k}">${e(t(lang, `tech.${k}`))}</button>`).join('')}</div>
  <div class="tech-views">${views.map(([k, svg], i) => `<figure class="tech-view${i === 0 ? ' is-active' : ''}" data-tech-view="${k}" ${i ? 'hidden' : ''}>${svg}</figure>`).join('')}</div>
</div>`;
}

module.exports = { techSection, G };
