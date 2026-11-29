/**
 * ELYSÉA — viewer 3D interactif (fiche produit).
 * Rendu à la demande : la boucle ne tourne que pendant une interaction,
 * une animation ou la rotation automatique, et s'arrête hors écran.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createRenderer, buildStudio, createMirrorReflection } from './scenes.js';
import { createAccessories, DIM } from './vanity-model.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function webglAvailable() {
  try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch (_) { return false; }
}

export async function mountViewer(root, { onState } = {}) {
  const canvas = root.querySelector('canvas');
  const mobile = matchMedia('(max-width: 900px)').matches;
  const renderer = createRenderer(canvas, { pixelRatio: Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.75) });
  const studio = buildStudio(renderer, { viewer: true });
  const { scene, vanity, lights } = studio;
  lights.key.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  const acc = createAccessories(); acc.visible = false; vanity.parts.drum.add(acc); // suit le tambour (vue éclatée)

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
  const mirror = createMirrorReflection(renderer, scene, vanity, mobile ? 512 : 1024);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.02, 40);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const HOME = { pos: V3(1.55, 1.1, 2.0), target: V3(0, 0.48, 0.05) };
  const FABRIC = { pos: V3(0.16, 0.42, 0.66), target: V3(0.02, 0.38, 0.31) };
  const VIEWS = {
    front: { pos: V3(0, 0.45, 2.7), target: V3(0, 0.42, 0) },
    side: { pos: V3(2.7, 0.45, 0.001), target: V3(0, 0.42, 0) },
    top: { pos: V3(0, 2.75, 0.02), target: V3(0, 0.4, 0) }
  };
  camera.position.copy(HOME.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(HOME.target);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 0.55; controls.maxDistance = 4.2;
  controls.maxPolarAngle = THREE.MathUtils.degToRad(86);
  controls.autoRotateSpeed = 1.6;
  controls.update();

  /* ---- animations d'état ---- */
  const anims = [];
  function animate(from, to, ms, apply, done) {
    const a = { t0: performance.now(), from, to, ms, apply, done };
    anims.push(a); wake();
    return a;
  }
  const state = { mirror: 0, pouf: 0, rotate: false, fabric: false, explode: false, dims: false, view: null };

  /* ---- étiquettes HTML (vue éclatée, cotes) ---- */
  const t = (k) => (window.ELYSEA?.i18n?.[k]) || k;
  const layer = document.createElement('div');
  layer.className = 'viewer-labels';
  layer.setAttribute('aria-hidden', 'true');
  root.appendChild(layer);
  const labels = [];
  function label(text, anchor, cls) {
    const el = document.createElement('span');
    el.className = `vlabel ${cls}`; el.textContent = text; el.hidden = true;
    layer.appendChild(el);
    const l = { el, anchor, cls };
    labels.push(l); return l;
  }
  const anchor = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };
  const P = vanity.parts;
  const partLabels = [
    label(t('product.viewer.part.lid'), anchor(P.lid, 0, 0.01, 0), 'part'),
    label(t('product.viewer.part.strut'), anchor(P.drum, -DIM.apronR - 0.2, DIM.trayFloor + 0.06, -0.05), 'part'),
    label(t('product.viewer.part.tray'), anchor(P.drum, DIM.apronR + 0.22, DIM.apronBottom + 0.05, 0.05), 'part'),
    label(t('product.viewer.part.shell'), anchor(vanity.group, DIM.R * Math.sin(2.1), 0.3, DIM.R * Math.cos(2.1)), 'part'),
    label(t('product.viewer.part.pouf'), anchor(P.pouf, 0, DIM.backH + 0.02, DIM.R), 'part')
  ];

  /* ---- cotes 3D (valeurs validées par la fiche fournisseur) ---- */
  const dimsData = JSON.parse(root.dataset.dims || '{}');
  const dimGroup = new THREE.Group(); dimGroup.visible = false; vanity.group.add(dimGroup);
  const dimMat = new THREE.LineBasicMaterial({ color: 0x1c1612, depthTest: false, transparent: true, opacity: 0.9 });
  function dimLine(parent, a, b, tick) {
    const pts = [a, b];
    for (const p of [a, b]) { pts.push(p.clone().sub(tick), p.clone().add(tick)); }
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const ln = new THREE.LineSegments(g, dimMat); ln.renderOrder = 10; parent.add(ln);
    return anchor(parent, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  }
  const poufDims = new THREE.Group(); poufDims.visible = false; P.pouf.add(poufDims);
  const R = DIM.R, H = DIM.H;
  const dimLabels = [];
  if (dimsData.diameter) dimLabels.push(label(`Ø ${dimsData.diameter} cm`, dimLine(dimGroup, V3(-R, H + 0.05, 0), V3(R, H + 0.05, 0), V3(0, 0.015, 0)), 'dim'));
  if (dimsData.height) dimLabels.push(label(`${dimsData.height} cm`, dimLine(dimGroup, V3(-R - 0.06, 0, 0), V3(-R - 0.06, H, 0), V3(0.015, 0, 0)), 'dim'));
  const stoolHalf = DIM.stoolWidth / 2;
  if (dimsData.stoolWidth) dimLabels.push(label(`${dimsData.stoolWidth} cm`, dimLine(poufDims, V3(-stoolHalf, 0.02, R + 0.05), V3(stoolHalf, 0.02, R + 0.05), V3(0, 0.015, 0)), 'dim'));
  if (dimsData.seatHeight) dimLabels.push(label(`${dimsData.seatHeight} cm`, dimLine(poufDims, V3(stoolHalf + 0.06, 0, DIM.seatCZ), V3(stoolHalf + 0.06, DIM.seatHeight, DIM.seatCZ), V3(0, 0, 0.015)), 'dim'));
  const tmpV = new THREE.Vector3();
  function updateLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const l of labels) {
      const show = (l.cls === 'part' && state.explode && vanity.state.explode > 0.6) || (l.cls === 'dim' && state.dims);
      l.el.hidden = !show;
      if (!show) continue;
      l.anchor.getWorldPosition(tmpV).project(camera);
      l.el.style.transform = `translate(${((tmpV.x + 1) / 2) * w}px, ${((1 - tmpV.y) / 2) * h}px) translate(-50%, -50%)`;
    }
  }
  function setMirror(open) {
    state.mirror = open ? 1 : 0;
    acc.visible = true;
    animate(vanity.state.mirror, state.mirror, 1300, (v) => { vanity.setMirror(v); });
    emit();
  }
  function setPouf(out) {
    state.pouf = out ? 1 : 0;
    animate(vanity.state.pouf, state.pouf, 1100, (v) => vanity.setPouf(v));
    emit();
  }
  function flyTo(view, ms = 1400) {
    // écran portrait (téléphone) : on recule pour garder le meuble entier dans le cadre
    if (camera.aspect < 0.9 && view !== FABRIC) view = { pos: view.target.clone().add(view.pos.clone().sub(view.target).multiplyScalar(1.5)), target: view.target };
    const p0 = camera.position.clone(), t0 = controls.target.clone();
    animate(0, 1, ms, (k) => {
      const e = ease(k);
      camera.position.lerpVectors(p0, view.pos, e);
      controls.target.lerpVectors(t0, view.target, e);
    });
  }
  function setRotate(on) { state.rotate = on; if (on) { state.fabric = false; state.view = null; } emit(); wake(); }
  function setView(name) {
    state.view = name; state.fabric = false; setRotate(false);
    flyTo(VIEWS[name] || HOME); emit();
  }
  function setExplode(on) {
    state.explode = on;
    if (on && state.dims) { state.dims = false; dimGroup.visible = poufDims.visible = false; }
    animate(vanity.state.explode, on ? 1 : 0, 1500, (v) => vanity.setExplode(v));
    if (on) flyTo({ pos: V3(1.9, 1.45, 2.35), target: V3(0, 0.62, 0.15) });
    emit();
  }
  function setDims(on) {
    state.dims = on;
    if (on && state.explode) setExplode(false);
    if (on && state.mirror) setMirror(false);
    dimGroup.visible = poufDims.visible = on;
    if (on) flyTo({ pos: V3(1.25, 1.0, 2.25), target: V3(0, 0.42, 0.1) });
    emit(); wake();
  }
  function setFabric(on) {
    state.fabric = on; if (on) setRotate(false);
    flyTo(on ? FABRIC : HOME); emit();
  }
  function reset() {
    setRotate(false); state.fabric = false; state.view = null;
    if (state.explode) setExplode(false);
    if (state.dims) setDims(false);
    if (state.mirror) setMirror(false);
    if (state.pouf) setPouf(false);
    flyTo(HOME); emit();
  }
  const emit = () => onState && onState({ ...state });

  /* ---- boucle à la demande ---- */
  let running = false, visible = true, idleFrames = 0;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.9 ? 40 : 30;
    camera.updateProjectionMatrix();
    wake();
  }
  function frame(now) {
    running = false;
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i];
      const k = Math.max(0, Math.min(1, (now - a.t0) / a.ms));
      a.apply(a.from + (a.to - a.from) * k);
      if (k >= 1) { anims.splice(i, 1); a.done?.(); }
    }
    controls.autoRotate = state.rotate && visible;
    const changed = controls.update();
    renderer.render(scene, camera);
    updateLabels();
    if (anims.length || controls.autoRotate || changed) idleFrames = 0; else idleFrames++;
    if (idleFrames < 12) wake();
  }
  // La visibilité ne bloque jamais une interaction : elle suspend seulement la rotation continue.
  function wake() { if (!running) { running = true; requestAnimationFrame(frame); } }
  controls.addEventListener('change', wake);
  controls.addEventListener('start', () => { if (state.fabric || state.view) { state.fabric = false; state.view = null; emit(); } });
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) wake(); }, { rootMargin: '100px' }).observe(root);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  // clavier : flèches pour pivoter
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 0.3 : 0.12;
    const off = camera.position.clone().sub(controls.target);
    const sph = new THREE.Spherical().setFromVector3(off);
    if (e.key === 'ArrowLeft') sph.theta -= step; else if (e.key === 'ArrowRight') sph.theta += step;
    else if (e.key === 'ArrowUp') sph.phi = Math.max(0.2, sph.phi - step); else if (e.key === 'ArrowDown') sph.phi = Math.min(controls.maxPolarAngle, sph.phi + step);
    else return;
    e.preventDefault();
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph));
    wake();
  });

  resize();
  renderer.compile(scene, camera);
  wake();
  const setFabricSpec = (spec) => { vanity.setFabric(spec); wake(); };
  return { setView, setExplode, setDims, setFabric: setFabricSpec, zoomFabric: setFabric, setMirror, setPouf, setRotate, reset, state, renderer, vanity, anims, camera, dispose: () => { mirror.dispose(); renderer.dispose(); } };
}
