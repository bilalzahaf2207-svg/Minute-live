/**
 * ELYSÉA — modèle 3D de la coiffeuse « Cylinder Velvet Vanity ».
 * ------------------------------------------------------------------
 * Reconstruit d'après la fiche technique et les photographies du fournisseur.
 *
 * COTES CONFIRMÉES (fiche fournisseur)
 *   Ø 63 cm (diamètre extérieur) · 77 cm (hauteur, plateau fermé)
 *   pouf : 46 cm de large · assise à 45 cm · emprise < 0,5 m²
 * COTES ESTIMÉES (mesurées sur les photos, non communiquées) — signalées « est. »
 *   épaisseur de la coque, hauteur du bandeau, profondeur du compartiment,
 *   Ø de l'assise, hauteur du dossier, angle d'ouverture du miroir.
 *   La cote « 73 cm » de la fiche n'a pas de point de référence précisé :
 *   elle n'est attribuée à aucune pièce.
 *
 * ARCHITECTURE (vue de dessus, θ = 0 vers l'avant, +Z)
 *   · coque en C rembourrée (côtés + dos), ouverte à l'avant sur ±52° ;
 *   · tambour supérieur : bandeau rembourré, cerclage en bois brun foncé,
 *     compartiment de rangement, plateau-miroir à charnières arrière et
 *     vérin hydraulique ;
 *   · pouf : assise ronde + dossier enveloppant. Rangé, le dossier vient
 *     fermer le cylindre ; sorti, on s'assoit face au miroir.
 *
 * Unités : mètres. Origine au sol, au centre du cylindre.
 * Contrôles de cohérence géométrique : checkGeometry() en bas de fichier.
 */
import * as THREE from 'three';

const deg = THREE.MathUtils.degToRad;

export const DIM = {
  // confirmées
  R: 0.315,              // Ø 63 cm
  H: 0.77,               // hauteur 77 cm
  stoolWidth: 0.46,      // largeur pouf 46 cm
  seatHeight: 0.45,      // assise 45 cm
  // estimées d'après les photos
  shellT: 0.045,         // épaisseur de la coque (est.)
  openHalf: deg(52),     // demi-ouverture avant de la coque (est.)
  apronR: 0.27,          // rayon du bandeau (est.)
  apronBottom: 0.57,     // dessous du tambour (est.)
  ringH: 0.03,           // hauteur du cerclage bois (est.)
  ringInner: 0.24,       // rayon intérieur du cerclage (est.)
  lidT: 0.022,           // épaisseur du plateau (est.)
  trayFloor: 0.63,       // fond du compartiment (est. : ~11 cm de profondeur)
  backT: 0.04,           // épaisseur du dossier (est.)
  backH: 0.64,           // hauteur du dossier (est.)
  seatR: 0.19,           // rayon de l'assise (est. : Ø 38 cm)
  seatCZ: 0.08,          // centre de l'assise, pouf rangé (est.)
  cushionT: 0.07,        // épaisseur du coussin (est.)
  poufTravel: 0.5,       // course de sortie du pouf
  mirrorMax: deg(100)    // ouverture du miroir (est.)
};
DIM.lidR = DIM.ringInner - 0.002;
DIM.backHalf = Math.asin(DIM.stoolWidth / 2 / DIM.R); // 46 cm de corde au rayon extérieur

const WOOD_DARK = 0x3b261b;
const WOOD_EDGE = 0x2c1c14;

/* ------------------------------------------------------------------ */
/* Textures procédurales des revêtements                               */
/* ------------------------------------------------------------------ */
const TILE = 0.072; // une tuile de texture couvre 7,2 cm (UV en mètres)

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function stripeProfile(u) {
  const beigeW = 0.62;
  const inBeige = u < beigeW;
  const local = inBeige ? u / beigeW : (u - beigeW) / (1 - beigeW);
  const ribs = inBeige ? 6 : 4;
  const rib = 0.5 - 0.5 * Math.cos(local * ribs * Math.PI * 2);
  const channel = Math.pow(Math.sin(local * Math.PI), 0.35);
  return { inBeige, height: channel * 0.75 + rib * 0.25, channel };
}

/* { pattern: 'stripes'|'solid'|'leopard', colors: ['#rrggbb', '#rrggbb'] } — 'solid' = velours uni */
export const DEFAULT_FABRIC = { pattern: 'solid', colors: ['#efe9df'] }; // Cream White Velvet
const hexRgb = (h) => { const n = parseInt(String(h).replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

const _fabricCache = new Map();
export function fabricTextures(spec = DEFAULT_FABRIC) {
  const key = `${spec.pattern}:${(spec.colors || []).join(',')}`;
  if (_fabricCache.has(key)) return _fabricCache.get(key);
  const W = 512, Hh = 512;
  const col = canvas(W, Hh), nrm = canvas(W, Hh), rgh = canvas(W, Hh);
  const cc = col.getContext('2d'), nc = nrm.getContext('2d'), rc = rgh.getContext('2d');
  const ci = cc.createImageData(W, Hh), ni = nc.createImageData(W, Hh), ri = rc.createImageData(W, Hh);
  const A = hexRgb(spec.colors?.[0] || '#efe9df');
  const B = hexRgb(spec.colors?.[1] || spec.colors?.[0] || '#efe9df');
  const pattern = spec.pattern === 'stripes' || spec.pattern === 'leopard' ? spec.pattern : 'velvet';

  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // poil du velours : bruit fin anisotrope (fibres verticales)
  const fiber = new Float32Array(W * Hh);
  for (let i = 0; i < fiber.length; i++) fiber[i] = rnd();
  const pile = new Float32Array(W * Hh);
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    let v = 0;
    for (let k = -3; k <= 3; k++) v += fiber[(((y + k) % Hh + Hh) % Hh) * W + x];
    pile[y * W + x] = v / 7;
  }

  const height = new Float32Array(W * Hh);
  const mix = new Float32Array(W * Hh);
  const gloss = new Float32Array(W * Hh);
  if (pattern === 'stripes') {
    for (let x = 0; x < W; x++) {
      const p = stripeProfile(((x / W) * 2) % 1);
      for (let y = 0; y < Hh; y++) { height[y * W + x] = p.height; mix[y * W + x] = p.inBeige ? 0 : 1; gloss[y * W + x] = p.channel; }
    }
  } else {
    // lustre « écrasé » du velours : ondulations douces, périodiques (raccord parfait)
    const waves = Array.from({ length: 7 }, () => ({ fx: 1 + Math.floor(rnd() * 3), fy: 1 + Math.floor(rnd() * 3), ph: rnd() * 6.283, a: 0.3 + rnd() * 0.7 }));
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      let v = 0;
      for (const w of waves) v += w.a * Math.sin((x / W) * w.fx * 6.283 + (y / Hh) * w.fy * 6.283 + w.ph);
      gloss[y * W + x] = 0.5 + v / 7;
      height[y * W + x] = 0.5 + v / 220 + (pile[y * W + x] - 0.5) * 0.16;
    }
    if (pattern === 'leopard') {
      for (let k = 0; k < 64; k++) {
        const cx = rnd() * W, cy = rnd() * Hh, r = 20 + rnd() * 22, sq = 0.7 + rnd() * 0.5, rot = rnd() * 3.14;
        const gaps = Array.from({ length: 3 }, () => rnd() * 6.28);
        const R2 = Math.ceil(r * 1.6);
        for (let dy = -R2; dy <= R2; dy++) for (let dx = -R2; dx <= R2; dx++) {
          const ux = dx * Math.cos(rot) - dy * Math.sin(rot), uy = (dx * Math.sin(rot) + dy * Math.cos(rot)) / sq;
          const d = Math.hypot(ux, uy) / r, ang = Math.atan2(uy, ux);
          const i = (((Math.floor(cy + dy) % Hh) + Hh) % Hh) * W + (((Math.floor(cx + dx) % W) + W) % W);
          const ring = d > 0.6 && d < 1.0 + 0.14 * Math.sin(ang * 5 + k) && !gaps.some((g) => Math.abs(Math.atan2(Math.sin(ang - g), Math.cos(ang - g))) < 0.32);
          if (ring) mix[i] = 1; else if (d < 0.6) mix[i] = Math.max(mix[i], 0.5);
        }
      }
      for (let k = 0; k < 200; k++) {
        const cx = rnd() * W, cy = rnd() * Hh, r = 3 + rnd() * 5;
        for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) {
          if (Math.hypot(dx, dy) > r) continue;
          mix[(((Math.floor(cy + dy) % Hh) + Hh) % Hh) * W + (((Math.floor(cx + dx) % W) + W) % W)] = 1;
        }
      }
    }
  }

  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const j = y * W + x, i = j * 4;
    const f = pile[j];
    const g = gloss[j], m = mix[j];
    const shade = pattern === 'stripes' ? 0.86 + 0.14 * g + (f - 0.5) * 0.06 : 0.95 + 0.04 * g + (f - 0.5) * 0.08;
    for (let c = 0; c < 3; c++) ci.data[i + c] = Math.min(255, (A[c] * (1 - m) + B[c] * m) * shade);
    ci.data[i + 3] = 255;
    const hl = height[y * W + ((x - 1 + W) % W)], hr = height[y * W + ((x + 1) % W)];
    const hu = height[((y - 1 + Hh) % Hh) * W + x], hd = height[((y + 1) % Hh) * W + x];
    const k = pattern === 'stripes' ? 3.2 : 1.1;
    const dx = (hl - hr) * k + (fiber[j] - 0.5) * 0.1;
    const dy = (hu - hd) * (pattern === 'stripes' ? 0 : k) + (fiber[((y + 1) % Hh) * W + x] - fiber[j]) * 0.05;
    const len = Math.hypot(dx, dy, 1);
    ni.data[i] = ((dx / len) * 0.5 + 0.5) * 255;
    ni.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
    ni.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
    ni.data[i + 3] = 255;
    const r = pattern === 'stripes' ? 0.78 + (1 - g) * 0.18 + (f - 0.5) * 0.08 : 0.6 + (1 - g) * 0.22 + (f - 0.5) * 0.1;
    ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = Math.min(255, r * 255);
    ri.data[i + 3] = 255;
  }
  cc.putImageData(ci, 0, 0); nc.putImageData(ni, 0, 0); rc.putImageData(ri, 0, 0);
  const mk = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    t.repeat.set(1 / TILE, 1 / (pattern === 'stripes' ? 0.09 : TILE));
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const out = { map: mk(col, true), normalMap: mk(nrm, false), roughnessMap: mk(rgh, false), pattern };
  _fabricCache.set(key, out);
  return out;
}

function woodTexture() {
  const W = 512, Hh = 64, c = canvas(W, Hh), x = c.getContext('2d');
  let seed = 19; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  x.fillStyle = '#3b261b'; x.fillRect(0, 0, W, Hh);
  for (let i = 0; i < 60; i++) {
    x.strokeStyle = `rgba(${rnd() > 0.5 ? '90,60,42' : '20,12,8'},${0.12 + rnd() * 0.2})`;
    x.lineWidth = 0.6 + rnd() * 1.6;
    x.beginPath(); const y0 = rnd() * Hh; x.moveTo(0, y0);
    for (let s = 0; s <= W; s += 16) x.lineTo(s, y0 + Math.sin(s * 0.02 + i) * 2 + (rnd() - 0.5));
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/* ------------------------------------------------------------------ */
/* Géométries                                                          */
/* ------------------------------------------------------------------ */
/** UV en mètres : u = longueur d'arc autour de l'axe vertical, v = hauteur. */
const ArcUV = {
  generateTopUV(g, v, a, b, c) {
    return [a, b, c].map((i) => new THREE.Vector2(v[i * 3], v[i * 3 + 1]));
  },
  generateSideWallUV(g, v, a, b, c, d) {
    return [a, b, c, d].map((i) => {
      const x = v[i * 3], y = v[i * 3 + 1], z = v[i * 3 + 2];
      return new THREE.Vector2(Math.atan2(x, -y) * Math.hypot(x, y), z);
    });
  }
};

/**
 * Secteur annulaire extrudé verticalement, arêtes arrondies.
 * Angles monde : θ = 0 → +Z (avant), θ > 0 → +X. De θ0 à θ1 (θ0 < θ1).
 */
function annularSector(rOut, rIn, th0, th1, height, bevel = 0.012, seg = 96) {
  const s = new THREE.Shape();
  const ro = rOut - bevel, ri = rIn + bevel;
  const P = (r, t) => [r * Math.sin(t), -r * Math.cos(t)]; // forme (x, y) → monde (x, −z)
  const t0 = th0 + bevel / rOut, t1 = th1 - bevel / rOut;
  s.moveTo(...P(ro, t0));
  for (let i = 1; i <= seg; i++) s.lineTo(...P(ro, t0 + ((t1 - t0) * i) / seg));
  for (let i = seg; i >= 0; i--) s.lineTo(...P(ri, t0 + ((t1 - t0) * i) / seg));
  const geo = new THREE.ExtrudeGeometry(s, { depth: height - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 4, UVGenerator: ArcUV });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  geo.computeVertexNormals();
  return geo;
}

/** Profil de révolution (rayon, hauteur) avec UV métriques (u = arc, v = abscisse curviligne). */
function lathe(points, seg = 128) {
  const pts = points.map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, seg);
  const uv = g.attributes.uv;
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const rMax = Math.max(...points.map((p) => p[0]));
  for (let i = 0; i < uv.count; i++) {
    const j = i % pts.length;
    uv.setXY(i, uv.getX(i) * 2 * Math.PI * rMax, acc[j]);
  }
  return g;
}

/** Contour d'un anneau (r0..r1, y0..y1) aux angles arrondis, parcouru pour LatheGeometry. */
function roundedProfile(r0, r1, y0, y1, rad, n = 6) {
  const pts = [];
  const arc = (cx, cy, a0, a1) => { for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]); } };
  arc(r0 + rad, y0 + rad, Math.PI, 1.5 * Math.PI);
  arc(r1 - rad, y0 + rad, -Math.PI / 2, 0);
  arc(r1 - rad, y1 - rad, 0, Math.PI / 2);
  arc(r0 + rad, y1 - rad, Math.PI / 2, Math.PI);
  pts.push(pts[0]);
  return pts.reverse();
}

function tubeAlong(points, radius, mat) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  return new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(24, points.length * 4), radius, 8, false), mat);
}

/* ------------------------------------------------------------------ */
/* Assemblage                                                          */
/* ------------------------------------------------------------------ */
export function createVanity(opts = {}) {
  const D = DIM;
  const shadows = opts.shadows !== false;
  const root = new THREE.Group();
  root.name = 'ELYSEA_Vanity';
  const fabricMats = [];

  const wood = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: woodTexture(), roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.28 });
  wood.map.repeat.set(3, 1);
  const mats = {
    wood,
    woodEdge: new THREE.MeshStandardMaterial({ color: WOOD_EDGE, roughness: 0.5 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xd6d6d8, metalness: 1, roughness: 0.18 }),
    metalDark: new THREE.MeshStandardMaterial({ color: 0x2a2a2c, metalness: 0.6, roughness: 0.4 }),
    glide: new THREE.MeshStandardMaterial({ color: 0x1b1512, roughness: 0.6 }),
    mirror: new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.015 })
  };
  void WOOD_DARK;
  const fabric = () => {
    const m = new THREE.MeshPhysicalMaterial({ roughness: 1, metalness: 0, sheen: 1, sheenRoughness: 0.32, sheenColor: new THREE.Color(0xffffff), normalScale: new THREE.Vector2(0.55, 0.55) });
    fabricMats.push(m);
    return m;
  };
  const fabricOuter = fabric();      // coque, bandeau, dossier, base d'assise
  const fabricSeat = fabric();       // coussin
  const fabricLining = fabric();     // garniture du compartiment
  fabricLining.side = THREE.DoubleSide;
  const piping = fabric();           // passepoils

  const add = (mesh, parent = root, cast = true, receive = true) => {
    mesh.castShadow = shadows && cast; mesh.receiveShadow = shadows && receive;
    parent.add(mesh); return mesh;
  };

  /* --- Coque en C (côtés + dos) ------------------------------------ */
  const shell = add(new THREE.Mesh(annularSector(D.R, D.R - D.shellT, D.openHalf, 2 * Math.PI - D.openHalf, D.H - 0.008, 0.014), fabricOuter));
  shell.position.y = 0.008;
  shell.name = 'shell';
  for (const t of [deg(80), deg(180), deg(280)]) {
    const g = add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 16), mats.glide));
    g.position.set((D.R - D.shellT / 2) * Math.sin(t), 0.004, (D.R - D.shellT / 2) * Math.cos(t));
  }

  /* --- Tambour : bandeau, cerclage, compartiment, plateau-miroir ---- */
  const drum = new THREE.Group(); drum.name = 'drum'; root.add(drum);
  const ringBottom = D.H - D.ringH;
  const apron = add(new THREE.Mesh(lathe(roundedProfile(D.ringInner + 0.006, D.apronR, D.apronBottom, ringBottom + 0.004, 0.016)), fabricOuter), drum);
  apron.name = 'apron';
  const under = add(new THREE.Mesh(new THREE.CircleGeometry(D.apronR - 0.014, 96), mats.wood), drum, false, true);
  under.rotation.x = Math.PI / 2; under.position.y = D.apronBottom + 0.0015;
  const ring = add(new THREE.Mesh(lathe(roundedProfile(D.ringInner, D.apronR - 0.001, ringBottom, D.H, 0.006, 4)), mats.wood), drum);
  ring.name = 'ring';
  const trayGroup = new THREE.Group(); trayGroup.name = 'compartment'; drum.add(trayGroup);
  const tray = add(new THREE.Mesh(new THREE.CylinderGeometry(D.ringInner - 0.004, D.ringInner - 0.004, ringBottom - D.trayFloor, 96, 1, true), fabricLining), trayGroup, false, true);
  tray.position.y = (ringBottom + D.trayFloor) / 2;
  const trayFloor = add(new THREE.Mesh(new THREE.CircleGeometry(D.ringInner - 0.004, 96), fabricLining), trayGroup, false, true);
  trayFloor.rotation.x = -Math.PI / 2; trayFloor.position.y = D.trayFloor;
  trayFloor.name = 'tray';

  // plateau : pivot sur l'arrière du cerclage
  const hinge = new THREE.Group(); hinge.name = 'hinge';
  hinge.position.set(0, D.H, -D.lidR);
  drum.add(hinge);
  const lid = new THREE.Group(); lid.position.set(0, 0, D.lidR); hinge.add(lid);
  const lidTop = add(new THREE.Mesh(new THREE.CylinderGeometry(D.lidR, D.lidR, D.lidT, 128), mats.wood), lid);
  lidTop.position.y = -D.lidT / 2;
  lidTop.name = 'lid';
  // encoche de préhension (avant du plateau)
  const notch = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.0065, 0.05, 4, 12), mats.woodEdge), lid, false, true);
  notch.rotation.z = Math.PI / 2; notch.scale.set(1, 0.35, 1); notch.position.set(0, -0.0006, D.lidR - 0.035);
  // miroir sur la face inférieure, cadre bois foncé de 2 cm
  const mirrorGroup = new THREE.Group(); mirrorGroup.name = 'mirrorGroup'; lid.add(mirrorGroup);
  const mirror = add(new THREE.Mesh(new THREE.CircleGeometry(D.lidR - 0.02, 128), mats.mirror), mirrorGroup, false, false);
  mirror.rotation.x = Math.PI / 2; mirror.position.y = -D.lidT - 0.0025;
  mirror.name = 'mirror';
  // charnières arrière
  for (const sx of [-0.09, 0.09]) {
    const k = add(new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.045, 16), mats.metal), hinge);
    k.rotation.z = Math.PI / 2; k.position.set(sx, -0.004, 0.004);
    const plate = add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.002, 0.025), mats.metal), hinge);
    plate.position.set(sx, -D.lidT - 0.0015, 0.018);
  }
  // vérin hydraulique (côté gauche) : corps fixé au compartiment, tige liée au plateau
  const strutA = new THREE.Object3D(); strutA.position.set(-0.2, D.trayFloor + 0.035, -0.06); drum.add(strutA);
  const strutB = new THREE.Object3D(); strutB.position.set(-0.2, -D.lidT - 0.004, 0.16 - D.lidR); lid.add(strutB); // 16 cm devant la charnière
  const strutBody = add(new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.085, 16), mats.metal), root);
  const strutRod = add(new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 1, 12), mats.metal), root);
  const strutEnds = [0, 1].map(() => add(new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 10), mats.metalDark), root));
  strutBody.name = 'strut';

  /* --- Pouf : assise ronde + dossier enveloppant -------------------- */
  const pouf = new THREE.Group(); pouf.name = 'pouf'; root.add(pouf);
  const sideTop = D.seatHeight - D.cushionT;
  const seatBase = add(new THREE.Mesh(lathe(roundedProfile(0.0001, D.seatR, 0.008, sideTop, 0.01, 4)), fabricOuter), pouf);
  seatBase.position.z = D.seatCZ;
  // coussin bombé
  const cushionShape = new THREE.Shape(); cushionShape.absarc(0, 0, D.seatR - 0.017, 0, Math.PI * 2, false);
  const cushionG = new THREE.ExtrudeGeometry(cushionShape, { depth: D.cushionT - 0.036, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.017, bevelSegments: 8, curveSegments: 96 });
  cushionG.rotateX(-Math.PI / 2);
  const cp = cushionG.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const r = Math.hypot(cp.getX(i), cp.getZ(i));
    if (cp.getY(i) > D.cushionT - 0.04) cp.setY(i, cp.getY(i) + 0.008 * Math.max(0, 1 - (r / D.seatR) ** 2));
  }
  cushionG.computeVertexNormals();
  const cushion = add(new THREE.Mesh(cushionG, fabricSeat), pouf);
  cushion.position.set(0, sideTop + 0.018, D.seatCZ);
  cushion.name = 'seat';
  // passepoil autour de l'assise
  const pip = add(new THREE.Mesh(new THREE.TorusGeometry(D.seatR - 0.001, 0.0042, 10, 128), piping), pouf);
  pip.rotation.x = Math.PI / 2; pip.position.set(0, sideTop + 0.004, D.seatCZ);
  // dossier : secteur du cylindre extérieur (même rayon), ±backHalf
  const back = add(new THREE.Mesh(annularSector(D.R, D.R - D.backT, -D.backHalf, D.backHalf, D.backH - 0.008, 0.016), fabricOuter), pouf);
  back.position.y = 0.008;
  back.name = 'back';
  // passepoil sur le contour extérieur du dossier
  const edge = [];
  const rp = D.R - 0.003;
  const a0 = -D.backHalf + 0.014 / D.R, a1 = D.backHalf - 0.014 / D.R;
  for (let y = 0.03; y < D.backH - 0.03; y += 0.06) edge.push(new THREE.Vector3(rp * Math.sin(a0), y, rp * Math.cos(a0)));
  for (let i = 0; i <= 40; i++) { const a = a0 + ((a1 - a0) * i) / 40; edge.push(new THREE.Vector3(rp * Math.sin(a), D.backH - 0.006, rp * Math.cos(a))); }
  for (let y = D.backH - 0.03; y > 0.03; y -= 0.06) edge.push(new THREE.Vector3(rp * Math.sin(a1), y, rp * Math.cos(a1)));
  const backPiping = add(tubeAlong(edge, 0.0036, piping), pouf);
  for (const [x, z] of [[-0.12, D.seatCZ - 0.1], [0.12, D.seatCZ - 0.1], [0, D.R - 0.02]]) {
    const g = add(new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.008, 12), mats.glide), pouf);
    g.position.set(x, 0.004, z);
  }

  /* --- États animables --------------------------------------------- */
  const state = { mirror: 0, pouf: 0, explode: 0, fabric: null };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function updateStrut() {
    root.updateMatrixWorld(true);
    strutA.getWorldPosition(tmpA); strutB.getWorldPosition(tmpB);
    root.worldToLocal(tmpA); root.worldToLocal(tmpB);
    const dir = tmpB.clone().sub(tmpA); const len = dir.length(); dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
    const bodyLen = Math.min(0.085, len * 0.95);
    strutBody.scale.set(1, bodyLen / 0.085, 1);
    strutBody.position.copy(tmpA).addScaledVector(dir, bodyLen / 2); strutBody.quaternion.copy(q);
    const rodLen = Math.max(0.001, len - bodyLen * 0.85);
    strutRod.scale.set(1, rodLen, 1);
    strutRod.position.copy(tmpB).addScaledVector(dir, -rodLen / 2); strutRod.quaternion.copy(q);
    strutEnds[0].position.copy(tmpA); strutEnds[1].position.copy(tmpB);
  }
  function setMirror(t) {
    state.mirror = THREE.MathUtils.clamp(t, 0, 1);
    hinge.rotation.x = -D.mirrorMax * ease(state.mirror);
    updateStrut();
  }
  function placePouf() { pouf.position.set(0, 0, D.poufTravel * ease(state.pouf) + 0.22 * ease(state.explode)); }
  function setPouf(t) { state.pouf = THREE.MathUtils.clamp(t, 0, 1); placePouf(); }
  /**
   * Vue éclatée : chaque composant s'écarte selon son axe de montage,
   * en conservant orientation et position relative (aucune interpénétration) :
   * tambour ↑, cerclage ↑, compartiment ↑ (hors du bandeau), charnières ↑,
   * plateau ↑ au-dessus des charnières, miroir ↓ sous le plateau,
   * pouf → avant, assise ↑, dossier → avant.
   */
  const EX = { drum: 0.22, ring: 0.11, tray: 0.05, hinge: 0.14, lid: 0.07, mirror: -0.04, pouf: 0.24, seat: 0.11, back: 0.1 };
  function setExplode(t) {
    state.explode = THREE.MathUtils.clamp(t, 0, 1);
    const e = ease(state.explode);
    // ordre d'apparition légèrement décalé : lecture du montage
    const st = (a) => ease(THREE.MathUtils.clamp((state.explode - a) / (1 - a), 0, 1));
    drum.position.y = EX.drum * e;
    ring.position.y = EX.ring * st(0.1);
    trayGroup.position.y = EX.tray * st(0.15);
    hinge.position.y = D.H + EX.hinge * st(0.2);
    lid.position.y = EX.lid * st(0.3);
    mirrorGroup.position.y = EX.mirror * st(0.4);
    cushion.position.y = sideTop + 0.018 + EX.seat * st(0.25);
    pip.position.y = sideTop + 0.004 + EX.seat * st(0.25);
    back.position.z = EX.back * st(0.3);
    backPiping.position.z = back.position.z;
    placePouf();
    updateStrut();
  }

  /* --- Revêtement (coloris) ---------------------------------------- */
  function applyFabric(spec) {
    const s = spec && spec.pattern ? spec : DEFAULT_FABRIC;
    const tx = fabricTextures(s);
    const velvet = tx.pattern !== 'stripes';
    const base = new THREE.Color(s.colors?.[0] || '#efe9df');
    for (const m of fabricMats) {
      m.map = tx.map; m.normalMap = tx.normalMap; m.roughnessMap = tx.roughnessMap;
      m.color.set(0xffffff);
      m.normalScale.set(velvet ? 0.55 : 1.1, velvet ? 0.55 : 1.1);
      m.sheen = velvet ? 1 : 0.5;
      m.sheenRoughness = velvet ? 0.3 : 0.55;
      m.sheenColor.copy(base).lerp(new THREE.Color(0xffffff), velvet ? 0.55 : 0.8);
      m.needsUpdate = true;
    }
    fabricLining.color.setScalar(0.86);
    if (tx.pattern === 'stripes') { piping.map = null; piping.normalMap = null; piping.color.set(s.colors?.[1] || '#604432'); }
    state.fabric = s;
  }
  applyFabric(opts.fabric);
  setMirror(0); setPouf(0); setExplode(0);

  return {
    group: root,
    parts: { hinge, lid, mirror, mirrorGroup, pouf, drum, shell, back, seat: cushion, tray: trayFloor, trayGroup, apron, ring, strut: strutBody },
    materials: mats,
    state,
    setMirror, setPouf, setExplode,
    setFabric: applyFabric,
    dispose() { root.traverse((o) => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach((m) => m.dispose()); }); }
  };
}

/**
 * Contrôles de cohérence : cotes confirmées et absence d'interpénétration
 * lors de la sortie / du rangement du pouf. Retourne la liste des écarts.
 */
export function checkGeometry(D = DIM) {
  const issues = [];
  const near = (a, b, tol, label) => { if (Math.abs(a - b) > tol) issues.push(`${label} : ${(a * 100).toFixed(1)} cm au lieu de ${(b * 100).toFixed(1)} cm`); };
  near(2 * D.R, 0.63, 0.001, 'Diamètre');
  near(D.H, 0.77, 0.001, 'Hauteur');
  near(2 * D.R * Math.sin(D.backHalf), 0.46, 0.001, 'Largeur du pouf');
  near(D.seatHeight, 0.45, 0.001, 'Hauteur d’assise');
  if (Math.PI * D.R * D.R >= 0.5) issues.push('Emprise ≥ 0,5 m²');
  const openingX = (D.R - D.shellT) * Math.sin(D.openHalf);
  if (D.seatR >= openingX) issues.push('Assise plus large que l’ouverture de la coque');
  if (D.backHalf >= D.openHalf) issues.push('Dossier plus large que l’ouverture de la coque');
  if (D.R - D.backT <= D.apronR) issues.push('Dossier en collision avec le bandeau');
  if (D.seatHeight >= D.apronBottom) issues.push('Assise plus haute que le dessous du tambour');
  if (D.trayFloor <= D.apronBottom) issues.push('Compartiment plus profond que le tambour');
  if (D.seatCZ + D.seatR > D.R - D.backT + 1e-6) issues.push('Assise en collision avec le dossier');
  if (Math.hypot(D.seatR, D.seatCZ) > D.R - D.shellT) issues.push('Assise en collision avec la coque');
  // vue éclatée : écarts verticaux positifs entre pièces empilées
  const ex = { drum: 0.22, ring: 0.11, tray: 0.05, hinge: 0.14, lid: 0.07, mirror: -0.04 };
  if (D.apronBottom + ex.drum <= D.H - 0.008) issues.push('Vue éclatée : tambour en collision avec la coque');
  if (D.H - D.ringH + ex.ring <= D.H + ex.tray) issues.push('Vue éclatée : compartiment en collision avec le cerclage');
  if (D.H + ex.hinge - D.lidT - 0.0025 <= D.H + ex.ring) issues.push('Vue éclatée : charnières en collision avec le cerclage');
  if (D.H + ex.hinge + ex.lid + ex.mirror - D.lidT - 0.0025 <= D.H + ex.hinge + 0.005) issues.push('Vue éclatée : miroir en collision avec les charnières');
  const front = (D.R - D.shellT) * Math.cos(D.openHalf);
  if (D.seatCZ - D.seatR + D.poufTravel < front) issues.push('Course du pouf insuffisante');
  return issues;
}

/** Accessoires de beauté posés dans le compartiment (rendus d'ambiance). */
export function createAccessories() {
  const g = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xf4ece2, roughness: 0.05, transmission: 0.9, thickness: 0.02, ior: 1.45 });
  const amber = new THREE.MeshPhysicalMaterial({ color: 0x9a5a2a, roughness: 0.1, transmission: 0.6, thickness: 0.02 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc8a96a, metalness: 1, roughness: 0.25 });
  const black = new THREE.MeshStandardMaterial({ color: 0x151210, roughness: 0.35 });
  const blush = new THREE.MeshStandardMaterial({ color: 0xd9a79a, roughness: 0.6 });
  const y0 = DIM.trayFloor;
  const put = (mesh, x, y, z) => { mesh.position.set(x, y0 + y, z); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh; };
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.08, 32), amber), 0.13, 0.04, -0.1);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.018, 16), gold), 0.13, 0.089, -0.1);
  put(new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.06, 0.028), glass), 0.04, 0.03, -0.15);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.016, 32), black), -0.06, 0.008, 0.07);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.006, 32), blush), -0.06, 0.019, 0.07);
  for (let i = 0; i < 4; i++) {
    const b = put(new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.15, 12), i % 2 ? black : gold), 0.05 + (i - 1.5) * 0.012, 0.075, 0.1 + (i % 2) * 0.01);
    b.rotation.z = (i - 1.5) * 0.08;
  }
  put(new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 10, 32), gold), 0.12, 0.004, 0.07).rotation.x = Math.PI / 2;
  return g;
}
