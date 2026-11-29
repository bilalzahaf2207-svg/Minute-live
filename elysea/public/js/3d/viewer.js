/**
 * ELYSÉA — showroom 3D (fiche produit).
 *
 * Configurations : fermée · miroir ouvert · tabouret sorti · ouverte · technique.
 * Modes contextuels : exploration, vue éclatée, cotes (vues techniques), matières.
 * Rendu à la demande (la boucle s'arrête au repos), qualité adaptative
 * (résolution ajustée à la cadence mesurée), recentrage au double-clic / double-tap.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createRenderer, buildStudio, createMirrorReflection } from './scenes.js';
import { createAccessories, DIM } from './vanity-model.js';

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 4);

export function webglAvailable() {
  try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch (_) { return false; }
}

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const shot = (p, t) => ({ pos: V3(...p), target: V3(...t) });
/* Plans de caméra (mètres) — tous cadrent le meuble entier sauf les gros plans matière */
export const CAMERAS = {
  home: shot([1.55, 1.1, 2.0], [0, 0.48, 0.05]),
  mirror: shot([1.42, 1.42, 2.12], [0, 0.66, 0]),
  stool: shot([2.05, 0.98, 2.15], [0, 0.42, 0.24]),
  open: shot([1.95, 1.35, 2.6], [0, 0.6, 0.22]),
  explode: shot([2.15, 1.6, 2.75], [0, 0.74, 0.15]),
  dims: shot([1.5, 1.15, 2.65], [0, 0.5, 0.22]),
  front: shot([0, 0.48, 2.85], [0, 0.42, 0.12]),
  back: shot([0, 0.48, -2.85], [0, 0.42, 0]),
  side: shot([2.85, 0.48, 0.12], [0, 0.42, 0.12]),
  top: shot([0, 2.95, 0.03], [0, 0.4, 0.1]),
  threequarter: shot([1.95, 1.05, 2.05], [0, 0.44, 0.1]),
  velvet: shot([-0.78, 0.5, 0.3], [-0.3, 0.4, -0.04]),
  wood: shot([0.32, 1.12, 0.52], [0, 0.765, 0.02])
};
const MACRO = new Set(['velvet', 'wood']);

export async function mountViewer(root, { onState } = {}) {
  const canvas = root.querySelector('canvas');
  const mobile = matchMedia('(max-width: 900px)').matches;
  const lowEnd = (navigator.deviceMemory && navigator.deviceMemory < 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4);
  const maxPR = Math.min(devicePixelRatio || 1, mobile ? 2 : 1.75) * (lowEnd ? 0.75 : 1);
  let pr = Math.min(maxPR, mobile ? 1.5 : 1.5);
  const renderer = createRenderer(canvas, { pixelRatio: pr });
  renderer.shadowMap.type = THREE.VSMShadowMap; // ombres portées douces
  const studio = buildStudio(renderer, { viewer: true });
  const { scene, vanity, lights } = studio;
  const shadowSize = mobile || lowEnd ? 1024 : 2048;
  lights.key.shadow.mapSize.set(shadowSize, shadowSize);
  lights.key.shadow.radius = 10; lights.key.shadow.blurSamples = mobile ? 10 : 16;
  const P = vanity.parts;
  const acc = createAccessories(); acc.visible = false; P.trayGroup.add(acc); // suit le compartiment (vue éclatée)

  // Modèle GLB fourni par l'admin : remplace le prototype procédural.
  const modelUrl = root.dataset.model;
  if (modelUrl) {
    try {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const gltf = await new GLTFLoader().loadAsync(modelUrl);
      vanity.group.visible = false;
      gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
      scene.add(gltf.scene);
    } catch (err) { console.warn('GLB non chargé, prototype conservé', err); }
  }
  const mirror = createMirrorReflection(renderer, scene, vanity, mobile || lowEnd ? 512 : 1024);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.02, 40);
  camera.position.copy(CAMERAS.home.pos);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(CAMERAS.home.target);
  controls.enableDamping = true; controls.dampingFactor = 0.075;
  controls.rotateSpeed = mobile ? 0.75 : 0.6;
  controls.zoomSpeed = 0.7;
  controls.enablePan = false;
  controls.minDistance = 0.42; controls.maxDistance = 4.4;
  controls.minPolarAngle = THREE.MathUtils.degToRad(8);
  controls.maxPolarAngle = THREE.MathUtils.degToRad(86); // jamais sous le sol
  controls.autoRotateSpeed = 1.4;
  controls.update();

  /* ---------------- animations ---------------- */
  const anims = new Map(); // une animation par canal : pas de conflit entre deux clics rapides
  function animate(channel, from, to, ms, apply, { delay = 0, done } = {}) {
    anims.set(channel, { t0: performance.now() + delay, from, to, ms, apply, done });
    wake();
  }
  const state = { mirror: 0, pouf: 0, rotate: false, explode: false, dims: false, materials: false, view: null, focus: null, preset: 'closed', finish: null };
  const mode = () => (state.explode ? 'explode' : state.dims ? 'dims' : state.materials ? 'materials' : 'explore');

  /* ---------------- étiquettes HTML ---------------- */
  const t = (k) => (window.ELYSEA?.i18n?.[k]) || k;
  const layer = document.createElement('div');
  layer.className = 'viewer-labels';
  layer.setAttribute('aria-hidden', 'true');
  root.appendChild(layer);
  const labels = [];
  function label(text, anchorObj, cls, order = 0) {
    const el = document.createElement('span');
    el.className = `vlabel ${cls}`; el.textContent = text;
    layer.appendChild(el);
    const l = { el, anchor: anchorObj, cls, order, shown: false };
    labels.push(l); return l;
  }
  const anchor = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };
  const lidR = DIM.lidR;
  // composants (vue éclatée) — ancrés sur la pièce : ils suivent son mouvement
  [
    ['lid', anchor(P.lid, 0.12, 0.012, 0.05)],
    ['mirror', anchor(P.mirrorGroup, -lidR * 0.75, -DIM.lidT - 0.01, 0.06)],
    ['hinge', anchor(P.hinge, 0.16, 0, 0.01)],
    ['ring', anchor(P.ring, DIM.apronR + 0.02, DIM.H - 0.015, 0.06)],
    ['tray', anchor(P.trayGroup, -DIM.ringInner - 0.03, DIM.trayFloor + 0.05, 0.1)],
    ['strut', anchor(P.drum, -0.2, DIM.trayFloor + 0.06, -0.05)],
    ['shell', anchor(vanity.group, DIM.R * Math.sin(2.1), 0.3, DIM.R * Math.cos(2.1))],
    ['seat', anchor(P.seat, DIM.seatR * 0.6, 0.06, 0)],
    ['back', anchor(P.back, DIM.R * Math.sin(0.55), DIM.backH * 0.75, DIM.R * Math.cos(0.55))]
  ].forEach(([k, a], i) => label(t(`product.viewer.part.${k}`), a, 'part', i));

  /* ---------------- cotes 3D (valeurs confirmées uniquement) ---------------- */
  const dimsData = JSON.parse(root.dataset.dims || '{}');
  const dimGroup = new THREE.Group(); dimGroup.visible = false; vanity.group.add(dimGroup);
  const poufDims = new THREE.Group(); poufDims.visible = false; P.pouf.add(poufDims);
  const dimMat = new THREE.LineBasicMaterial({ color: 0x1c1612, depthTest: false, transparent: true, opacity: 0 });
  function dimLine(parent, a, b, tick) {
    const pts = [a, b];
    for (const p of [a, b]) pts.push(p.clone().sub(tick), p.clone().add(tick));
    const ln = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), dimMat);
    ln.renderOrder = 10; parent.add(ln);
    return anchor(parent, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  }
  const R = DIM.R, H = DIM.H, half = DIM.stoolWidth / 2;
  let order = 0;
  if (dimsData.diameter) label(`Ø ${dimsData.diameter} cm`, dimLine(dimGroup, V3(-R, H + 0.05, 0), V3(R, H + 0.05, 0), V3(0, 0.015, 0)), 'dim', order++);
  if (dimsData.height) label(`${dimsData.height} cm`, dimLine(dimGroup, V3(-R - 0.06, 0, 0), V3(-R - 0.06, H, 0), V3(0.015, 0, 0)), 'dim', order++);
  if (dimsData.stoolWidth) label(`${dimsData.stoolWidth} cm`, dimLine(poufDims, V3(-half, 0.02, R + 0.05), V3(half, 0.02, R + 0.05), V3(0, 0.015, 0)), 'dim', order++);
  if (dimsData.seatHeight) label(`${dimsData.seatHeight} cm`, dimLine(poufDims, V3(half + 0.06, 0, DIM.seatCZ), V3(half + 0.06, DIM.seatHeight, DIM.seatCZ), V3(0, 0, 0.015)), 'dim', order++);

  const tmpV = new THREE.Vector3();
  const showTimers = new Map();
  function updateLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const placed = [];
    for (const l of labels) {
      const want = (l.cls === 'part' && state.explode && vanity.state.explode > 0.85) || (l.cls === 'dim' && state.dims && dimMat.opacity > 0.5);
      if (want !== l.shown) {
        l.shown = want;
        clearTimeout(showTimers.get(l));
        // apparition progressive : une étiquette après l'autre
        if (want) showTimers.set(l, setTimeout(() => l.el.classList.add('is-shown'), l.order * 140));
        else l.el.classList.remove('is-shown');
      }
      if (!want) continue;
      l.anchor.getWorldPosition(tmpV).project(camera);
      const behind = tmpV.z > 1;
      let x = ((tmpV.x + 1) / 2) * w, y = ((1 - tmpV.y) / 2) * h;
      // anti-chevauchement : on décale verticalement l'étiquette tant qu'elle recouvre une voisine
      const bw = (l.w ||= l.el.offsetWidth || 90) + 6, bh = (l.h ||= l.el.offsetHeight || 24) + 4;
      for (let pass = 0; pass < 6; pass++) {
        const hit = placed.find((q) => Math.abs(q.x - x) < (q.bw + bw) / 2 && Math.abs(q.y - y) < (q.bh + bh) / 2);
        if (!hit) break;
        y = hit.y + (y >= hit.y ? 1 : -1) * ((hit.bh + bh) / 2);
      }
      x = Math.min(w - bw / 2, Math.max(bw / 2, x));
      placed.push({ x, y, bw, bh });
      l.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      l.el.style.visibility = behind ? 'hidden' : '';
    }
  }

  /* ---------------- caméra ---------------- */
  let userMoved = false;
  function fit(view, name) {
    // écran portrait : on recule pour garder le meuble entier dans le cadre
    if (camera.aspect < 0.9 && !MACRO.has(name)) return { pos: view.target.clone().add(view.pos.clone().sub(view.target).multiplyScalar(1.45)), target: view.target };
    return view;
  }
  function flyTo(name, ms = 1500) {
    const view = fit(CAMERAS[name] || CAMERAS.home, name);
    const p0 = camera.position.clone(), t0 = controls.target.clone();
    // trajectoire en arc : interpolation sphérique autour de la cible (aucun passage à travers le meuble)
    const s0 = new THREE.Spherical().setFromVector3(p0.clone().sub(t0));
    const s1 = new THREE.Spherical().setFromVector3(view.pos.clone().sub(view.target));
    let dTheta = s1.theta - s0.theta;
    if (dTheta > Math.PI) dTheta -= 2 * Math.PI; else if (dTheta < -Math.PI) dTheta += 2 * Math.PI;
    userMoved = false;
    // annule l'inertie résiduelle d'un glisser : sinon elle dévie la trajectoire
    controls._sphericalDelta?.set(0, 0, 0); if ('_scale' in controls) controls._scale = 1;
    animate('camera', 0, 1, ms, (k) => {
      const e = easeInOut(k);
      const tg = t0.clone().lerp(view.target, e);
      const sp = new THREE.Spherical(s0.radius + (s1.radius - s0.radius) * e, s0.phi + (s1.phi - s0.phi) * e, s0.theta + dTheta * e);
      controls.target.copy(tg);
      camera.position.copy(tg).add(new THREE.Vector3().setFromSpherical(sp));
    });
  }
  const restingShot = () => (state.mirror && state.pouf ? 'open' : state.mirror ? 'mirror' : state.pouf ? 'stool' : 'home');

  /* ---------------- mécanismes ---------------- */
  function setMirror(open, { camera: move = true } = {}) {
    state.mirror = open ? 1 : 0;
    if (open) acc.visible = true;
    if (move && mode() === 'explore' && !state.focus) flyTo(restingShot(), 1300);
    // le plateau démarre une fois la caméra engagée ; fin de course amortie
    animate('mirror', vanity.state.mirror, state.mirror, open ? 1700 : 1400, (v) => vanity.setMirror(v), {
      delay: open && move ? 220 : 0,
      done: () => { if (!state.mirror) acc.visible = false; }
    });
    syncPreset(); emit();
  }
  function setPouf(out, { camera: move = true } = {}) {
    state.pouf = out ? 1 : 0;
    if (move && mode() === 'explore' && !state.focus) flyTo(restingShot(), 1300);
    animate('pouf', vanity.state.pouf, state.pouf, 1500, (v) => vanity.setPouf(v), { delay: move ? 150 : 0 });
    syncPreset(); emit();
  }
  function setRotate(on) { state.rotate = on; if (on) { state.view = null; state.focus = null; } emit(); wake(); }
  function setExplode(on) {
    if (on) { leaveModes('explode'); if (state.mirror) setMirror(false, { camera: false }); }
    state.explode = on;
    animate('explode', vanity.state.explode, on ? 1 : 0, on ? 2200 : 1600, (v) => vanity.setExplode(v));
    flyTo(on ? 'explode' : restingShot(), 1700);
    syncPreset(); emit();
  }
  function setDims(on) {
    if (on) {
      leaveModes('dims');
      if (state.mirror) setMirror(false, { camera: false });
      if (!state.pouf) setPouf(true, { camera: false }); // la hauteur d'assise se lit tabouret sorti
    }
    state.dims = on; state.view = on ? 'dims' : null;
    dimGroup.visible = poufDims.visible = true;
    animate('dims', dimMat.opacity, on ? 0.9 : 0, 700, (v) => { dimMat.opacity = v; if (!on && v <= 0.01) dimGroup.visible = poufDims.visible = false; }, { delay: on ? 900 : 0 });
    flyTo(on ? 'dims' : restingShot());
    syncPreset(); emit();
  }
  function setMaterials(on) {
    if (on) leaveModes('materials');
    state.materials = on; state.focus = null;
    if (!on) flyTo(restingShot());
    emit();
  }
  function focus(name) {
    // gros plan velours ou bois (dans le mode matières)
    if (!state.materials) setMaterials(true);
    if (name === 'wood' && state.mirror) setMirror(false, { camera: false });
    state.focus = state.focus === name ? null : name;
    setRotate(false);
    flyTo(state.focus || restingShot(), 1600);
    emit();
  }
  function leaveModes(except) {
    if (except !== 'explode' && state.explode) { state.explode = false; animate('explode', vanity.state.explode, 0, 1400, (v) => vanity.setExplode(v)); }
    if (except !== 'dims' && state.dims) { state.dims = false; animate('dims', dimMat.opacity, 0, 400, (v) => { dimMat.opacity = v; }); state.view = null; }
    if (except !== 'materials' && state.materials) { state.materials = false; state.focus = null; }
    setRotate(false);
  }
  function setView(name) {
    if (!state.dims) setDims(true);
    if (name === 'open') { if (!state.mirror) setMirror(true, { camera: false }); if (!state.pouf) setPouf(true, { camera: false }); }
    else if (state.mirror && name !== 'top') setMirror(false, { camera: false });
    state.view = name;
    flyTo(name === 'open' ? 'open' : name);
    emit();
  }
  /* Configurations prédéfinies */
  function setPreset(name) {
    if (name === 'technical') { setExplode(true); state.preset = 'technical'; emit(); return; }
    leaveModes(null);
    const want = { closed: [0, 0], mirror: [1, 0], stool: [0, 1], open: [1, 1] }[name] || [0, 0];
    if (state.mirror !== want[0]) setMirror(!!want[0], { camera: false });
    if (state.pouf !== want[1]) setPouf(!!want[1], { camera: false });
    state.preset = name;
    flyTo({ closed: 'home', mirror: 'mirror', stool: 'stool', open: 'open' }[name] || 'home', 1500);
    emit();
  }
  function syncPreset() {
    state.preset = state.explode ? 'technical' : ({ '00': 'closed', '10': 'mirror', '01': 'stool', '11': 'open' })[`${state.mirror}${state.pouf}`];
  }
  function reset() {
    leaveModes(null);
    if (state.mirror) setMirror(false, { camera: false });
    if (state.pouf) setPouf(false, { camera: false });
    state.view = null; state.focus = null; state.preset = 'closed';
    flyTo('home'); emit();
  }
  function recenter() { setRotate(false); state.focus = null; flyTo(state.explode ? 'explode' : state.dims ? (state.view && state.view !== 'dims' ? state.view : 'dims') : restingShot(), 900); emit(); }
  const emit = () => onState && onState({ ...state, mode: mode() });

  /* ---------------- boucle à la demande + qualité adaptative ---------------- */
  let running = false, visible = true, idleFrames = 0, last = 0;
  const frameTimes = [];
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.9 ? 40 : 30;
    camera.updateProjectionMatrix();
    wake();
  }
  function adapt(dt) {
    frameTimes.push(dt); if (frameTimes.length < 45) return;
    const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length; frameTimes.length = 0;
    // < 40 i/s : on baisse la résolution ; marge confortable : on la remonte
    if (avg > 25 && pr > 0.75) { pr = Math.max(0.75, pr - 0.25); resize(); }
    else if (avg < 13 && pr < maxPR) { pr = Math.min(maxPR, pr + 0.25); resize(); }
  }
  function frame(now) {
    running = false;
    if (last && now - last < 100) adapt(now - last);
    last = now;
    for (const [ch, a] of anims) {
      if (now < a.t0) continue;
      const k = Math.max(0, Math.min(1, (now - a.t0) / a.ms));
      a.apply(a.from + (a.to - a.from) * (ch === 'mirror' || ch === 'pouf' || ch === 'explode' ? k : k));
      if (k >= 1) { anims.delete(ch); a.done?.(); }
    }
    controls.autoRotate = state.rotate && visible;
    const changed = controls.update();
    renderer.render(scene, camera);
    updateLabels();
    if (anims.size || controls.autoRotate || changed) idleFrames = 0; else idleFrames++;
    if (idleFrames < 12) wake(); else last = 0;
  }
  // La visibilité ne bloque jamais une interaction : elle suspend seulement la rotation continue.
  function wake() { if (!running) { running = true; requestAnimationFrame(frame); } }
  controls.addEventListener('change', wake);
  controls.addEventListener('start', () => {
    userMoved = true; anims.delete('camera');
    if (state.focus || (state.view && state.view !== 'dims')) { state.focus = null; if (state.view && state.view !== 'dims') state.view = 'dims'; emit(); }
    root.classList.add('has-interacted');
  });
  const ro = new ResizeObserver(resize); ro.observe(canvas);
  const io = new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) wake(); }, { rootMargin: '100px' });
  io.observe(root);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  /* double-clic / double-tap : recentrer */
  canvas.addEventListener('dblclick', (e) => { e.preventDefault(); recenter(); });
  let lastTap = 0, tapX = 0, tapY = 0, downAt = 0, downX = 0, downY = 0;
  canvas.addEventListener('pointerdown', (e) => { downAt = performance.now(); downX = e.clientX; downY = e.clientY; });
  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch') return;
    const now = performance.now();
    const isTap = now - downAt < 250 && Math.hypot(e.clientX - downX, e.clientY - downY) < 10;
    if (!isTap) return;
    if (now - lastTap < 320 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 40) { lastTap = 0; recenter(); }
    else { lastTap = now; tapX = e.clientX; tapY = e.clientY; }
  });

  // clavier : flèches pour pivoter, +/- pour zoomer
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 0.3 : 0.12;
    const off = camera.position.clone().sub(controls.target);
    const sph = new THREE.Spherical().setFromVector3(off);
    if (e.key === 'ArrowLeft') sph.theta -= step; else if (e.key === 'ArrowRight') sph.theta += step;
    else if (e.key === 'ArrowUp') sph.phi = Math.max(controls.minPolarAngle, sph.phi - step); else if (e.key === 'ArrowDown') sph.phi = Math.min(controls.maxPolarAngle, sph.phi + step);
    else if (e.key === '+' || e.key === '=') sph.radius = Math.max(controls.minDistance, sph.radius * 0.9);
    else if (e.key === '-') sph.radius = Math.min(controls.maxDistance, sph.radius * 1.1);
    else return;
    e.preventDefault();
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph));
    wake();
  });

  resize();
  renderer.compile(scene, camera);
  wake();

  /** Contrôle de non-interpénétration (tests) : boîtes englobantes des sous-ensembles. */
  function collisions() {
    vanity.group.updateMatrixWorld(true);
    const box = (o) => new THREE.Box3().setFromObject(o);
    const out = [];
    const seat = box(P.seat), tray = box(P.trayGroup);
    if (vanity.state.explode > 0.99) {
      if (box(P.ring).min.y < tray.max.y - 0.03) out.push('cerclage / compartiment');
      if (box(P.drum).min.y < box(P.shell).max.y - 1e-3 && vanity.state.explode > 0.99) out.push('tambour / coque');
    }
    // assise toujours sous le tambour
    if (seat.max.y > box(P.drum).min.y + 1e-3) out.push('assise / tambour');
    return out;
  }

  const api = {
    setPreset, setMirror, setPouf, setRotate, setExplode, setDims, setMaterials, focus, setView, reset, recenter,
    setFabric: (spec) => { vanity.setFabric(spec); wake(); },
    zoomFabric: (on) => (on ? focus('velvet') : setMaterials(false)),
    collisions, state, renderer, vanity, camera, controls, anims,
    get pixelRatio() { return pr; },
    get userMoved() { return userMoved; },
    dispose: () => { ro.disconnect(); io.disconnect(); mirror.dispose(); renderer.dispose(); renderer.forceContextLoss?.(); }
  };
  // libère la mémoire GPU en quittant la page
  addEventListener('pagehide', () => api.dispose(), { once: true });
  emit();
  return api;
}
