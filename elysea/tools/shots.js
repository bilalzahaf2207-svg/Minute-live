// Plans de vue utilisés pour générer les visuels du site (voir render-images.mjs).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createRenderer, buildStudio, buildInterior, createMirrorReflection } from '/js/3d/scenes.js';
import { createAccessories, DIM } from '/js/3d/vanity-model.js';

const canvas = document.getElementById('c');
const renderer = createRenderer(canvas, { pixelRatio: 1 });

function studioShot(setup) {
  return () => {
    const s = buildStudio(renderer, { photo: true, ...(setup.studio || {}) });
    const cam = new THREE.PerspectiveCamera(setup.fov || 28, 1, 0.01, 30);
    if (setup.mirror) s.vanity.setMirror(setup.mirror);
    if (setup.pouf) s.vanity.setPouf(setup.pouf);
    if (setup.explode) s.vanity.setExplode(setup.explode);
    if (setup.fabric) s.vanity.setFabric(setup.fabric);
    if (setup.accessories) s.scene.add(createAccessories());
    s.vanity.group.rotation.y = setup.rotY || 0;
    cam.position.set(...setup.cam); cam.lookAt(...setup.target); cam.userData.target = setup.target;
    return { scene: s.scene, camera: cam, vanity: s.vanity };
  };
}
function interiorShot(kind, tweak) {
  return () => {
    const s = buildInterior(renderer, kind);
    if (tweak) tweak(s);
    return { scene: s.scene, camera: s.camera, vanity: s.vanity };
  };
}

const T = [0, 0.48, 0];
export const SHOTS = {
  'studio-front':       studioShot({ cam: [0, 0.5, 3.4], target: [0, 0.4, 0], fov: 26 }),
  'studio-side':        studioShot({ cam: [3.4, 0.5, 0], target: [0, 0.4, 0], fov: 26 }),
  'studio-white':       studioShot({ cam: [1.75, 1.35, 2.25], target: [0, 0.6, 0.02], mirror: 1, fov: 30 }),
  'studio-threequarter':studioShot({ cam: [1.9, 1.05, 2.3], target: T }),
  'studio-top':         studioShot({ cam: [0.0, 2.9, 0.55], target: [0, 0.6, 0.02], fov: 24 }),
  'studio-mirror':      studioShot({ cam: [1.6, 1.15, 2.4], target: [0, 0.68, 0], mirror: 1, accessories: true }),
  'studio-storage':     studioShot({ cam: [0.35, 1.45, 0.75], target: [0, 0.72, -0.05], mirror: 1, accessories: true, fov: 34 }),
  'studio-pouf-out':    studioShot({ cam: [2.2, 1.05, 2.0], target: [0, 0.4, 0.2], pouf: 1 }),
  'studio-pouf-in':     studioShot({ cam: [-1.7, 0.9, 2.5], target: [0, 0.42, 0] }),
  'studio-exploded':    studioShot({ cam: [2.2, 1.35, 2.6], target: [0, 0.6, 0.1], explode: 1, mirror: 0.6 }),
  'studio-open-all':    studioShot({ cam: [2.0, 1.25, 2.3], target: [0, 0.6, 0.15], mirror: 1, pouf: 1, accessories: true }),
  'macro-fabric':       studioShot({ cam: [0.18, 0.62, 0.62], target: [0.06, 0.6, 0.3], fov: 22 }),
  'macro-seat':         studioShot({ cam: [0.25, 0.75, 1.05], target: [0, 0.44, 0.5], pouf: 1, fov: 22 }),
  'macro-hinge':        studioShot({ cam: [0.55, 0.98, -0.05], target: [0.05, 0.82, -0.3], mirror: 0.55, fov: 26 }),
  'macro-mirror':       studioShot({ cam: [0.45, 1.05, 0.85], target: [0, 1.0, -0.2], mirror: 1, fov: 30 }),
  'macro-wood':         studioShot({ cam: [0.12, 1.25, 0.25], target: [0, 0.68, -0.1], mirror: 1, fov: 30 }),
  'step-open':          studioShot({ cam: [1.5, 1.2, 2.2], target: [0, 0.7, 0], mirror: 1 }),
  'step-organize':      studioShot({ cam: [0.5, 1.55, 1.0], target: [0, 0.7, -0.05], mirror: 1, accessories: true }),
  'step-close':         studioShot({ cam: [1.6, 0.95, 2.4], target: [0, 0.42, 0] }),
  'interior-bedroom':   interiorShot('bedroom'),
  'interior-suite':     interiorShot('suite'),
  'interior-apartment': interiorShot('apartment'),
  'interior-dressing':  interiorShot('dressing'),
  'interior-minimal':   interiorShot('minimal'),
  'hero':               interiorShot('atelier'),
  'hero-portrait':      interiorShot('atelier', (s) => { s.camera.fov = 42; s.camera.position.set(0.3, 1.1, 1.3); s.camera.lookAt(0.02, 1.0, -3.0); })
};

window.SHOT_NAMES = Object.keys(SHOTS);
// un plan par coloris : même caméra, même lumière, même fond que « studio-white »
window.registerColorShots = (variants) => {
  for (const v of variants) {
    SHOTS[`color-${v.id}`] = studioShot({ cam: [1.75, 1.35, 2.25], target: [0, 0.6, 0.02], mirror: 1, fov: 30, fabric: { pattern: v.pattern || 'solid', colors: v.swatch } });
  }
  window.SHOT_NAMES = Object.keys(SHOTS);
};
/* ------------------------------------------------------------------ */
/* Rendu par accumulation : N passes décalées et moyennées.            */
/*  - décalage sous-pixel        → anticrénelage parfait              */
/*  - lumières déplacées sur un disque → ombres douces de source étendue */
/*  - caméra déplacée sur l'ouverture, visée sur le plan de netteté     */
/*    → profondeur de champ optique (lentille mince)                   */
/*  - étalonnage final : vignettage léger, grain fin anti-banding       */
/* ------------------------------------------------------------------ */
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const accMat = new THREE.ShaderMaterial({
  uniforms: { tNew: { value: null }, tPrev: { value: null }, w: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: 'uniform sampler2D tNew, tPrev; uniform float w; varying vec2 vUv; void main(){ gl_FragColor = mix(texture2D(tPrev, vUv), texture2D(tNew, vUv), w); }',
  depthTest: false, depthWrite: false
});
const gradeMat = new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: null }, vignette: { value: 0.22 }, grain: { value: 0.012 }, aspect: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vignette, grain, aspect; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 q = (vUv - 0.5) * vec2(aspect, 1.0) / max(aspect, 1.0);
      c.rgb *= mix(1.0, smoothstep(0.95, 0.15, length(q)), vignette);
      c.rgb *= 1.0 + (h(vUv * 1731.0) - 0.5) * grain;
      gl_FragColor = c;
    }`,
  depthTest: false, depthWrite: false
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
const quadScene = new THREE.Scene(); quadScene.add(quad);
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function blit(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }

async function renderAccum({ scene, camera, vanity }, w, h, { ao = true, samples = 24, aperture = 0.0035, softness = 0.05, vignette = 0.22 } = {}) {
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  // plan de netteté : cible déclarée du plan, sinon le centre du meuble
  const focus = camera.userData.target ? new THREE.Vector3(...camera.userData.target)
    : new THREE.Box3().setFromObject(vanity.group).getCenter(new THREE.Vector3());
  const P0 = camera.position.clone(), Q0 = camera.quaternion.clone();
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(Q0);
  const dist = Math.max(0.2, focus.clone().sub(P0).dot(dir));
  const F = P0.clone().addScaledVector(dir, dist);
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(Q0), up = new THREE.Vector3(0, 1, 0).applyQuaternion(Q0);
  const lights = [];
  scene.traverse((o) => { if ((o.isDirectionalLight || o.isSpotLight) && o.castShadow) lights.push({ o, p: o.position.clone() }); });

  renderer.compile(scene, camera);
  const composer = new EffectComposer(renderer);
  composer.renderToScreen = false;
  composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));
  if (ao) {
    const gtao = new GTAOPass(scene, camera, w, h);
    gtao.updateGtaoMaterial({ radius: 0.18, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 12 });
    gtao.blendIntensity = 0.85;
    composer.addPass(gtao);
  }
  const opt = { type: THREE.HalfFloatType, depthBuffer: false };
  let A = new THREE.WebGLRenderTarget(w, h, opt), B = new THREE.WebGLRenderTarget(w, h, opt);
  for (let i = 0; i < samples; i++) {
    const k = i + 1;
    // sous-pixel (Halton 2,3)
    camera.setViewOffset(w, h, halton(k, 2) - 0.5, halton(k, 3) - 0.5, w, h);
    // ouverture : disque (Halton 5,7)
    const r = Math.sqrt(halton(k, 5)) * aperture * dist, a = halton(k, 7) * Math.PI * 2;
    camera.position.copy(P0).addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
    camera.up.copy(up); camera.lookAt(F);
    // sources étendues
    const lr = Math.sqrt(halton(k, 11)), la = halton(k, 13) * Math.PI * 2;
    for (const L of lights) {
      const t = L.o.target ? L.o.target.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
      const d = L.p.clone().sub(t), len = d.length(); d.normalize();
      const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < 0.95 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
      const v = new THREE.Vector3().crossVectors(d, u);
      L.o.position.copy(L.p).addScaledVector(u, Math.cos(la) * lr * softness * len).addScaledVector(v, Math.sin(la) * lr * softness * len);
    }
    composer.render();
    accMat.uniforms.tNew.value = composer.readBuffer.texture;
    accMat.uniforms.tPrev.value = A.texture;
    accMat.uniforms.w.value = 1 / k;
    blit(accMat, B);
    [A, B] = [B, A];
  }
  camera.clearViewOffset(); camera.position.copy(P0); camera.quaternion.copy(Q0);
  for (const L of lights) L.o.position.copy(L.p);
  // étalonnage puis conversion de sortie (tone mapping ACES + sRGB)
  gradeMat.uniforms.tDiffuse.value = A.texture; gradeMat.uniforms.vignette.value = vignette; gradeMat.uniforms.aspect.value = w / h;
  blit(gradeMat, B);
  const out = new OutputPass(); out.renderToScreen = true;
  out.render(renderer, null, B);
  renderer.setRenderTarget(null);
  const url = canvas.toDataURL('image/png');
  composer.dispose(); A.dispose(); B.dispose(); out.dispose();
  return url;
}

const SHOT_OPTS = (n) => n.startsWith('macro') ? { aperture: 0.012, softness: 0.22 }
  : n.startsWith('interior') || n.startsWith('hero') || n.startsWith('atelier') ? { aperture: 0.006, softness: 0.035, vignette: 0.28, samples: 32 }
  : { aperture: 0.0025, softness: 0.22, vignette: 0.16 };

window.renderShot = async (name, w, h, opts = {}) => {
  const shot = SHOTS[name]();
  createMirrorReflection(renderer, shot.scene, shot.vanity, 1024);
  return renderAccum(shot, w, h, { ...SHOT_OPTS(name), ...opts });
};
window.READY = true;

/* ------------------------------------------------------------------ */
/* Séquence cinématique de l'accueil (défilement)                      */
/* fermée → ouverture du miroir → rangement → sortie du pouf           */
/* ------------------------------------------------------------------ */
let seq = null;
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const KEYS = [ // [progression, position caméra, cible]
  [0.00, [-1.35, 0.95, 2.35], [0, 0.42, 0]],
  [0.20, [1.25, 1.05, 2.35], [0, 0.48, 0]],
  [0.42, [1.45, 1.35, 2.05], [0, 0.72, 0]],
  [0.58, [0.45, 1.62, 0.98], [0, 0.68, -0.04]],
  [0.66, [0.5, 1.55, 1.05], [0, 0.66, -0.02]],
  [0.86, [1.85, 1.0, 2.55], [0, 0.45, 0.25]],
  [1.00, [1.65, 0.95, 2.3], [0, 0.43, 0.25]]
];
window.renderSequenceFrame = async (i, n, w, h) => {
  if (!seq) {
    const s = buildStudio(renderer, { photo: true });
    const acc = createAccessories(); s.vanity.parts.drum.add(acc);
    const cam = new THREE.PerspectiveCamera(30, w / h, 0.01, 30);
    createMirrorReflection(renderer, s.scene, s.vanity, 1024);
    seq = { ...s, cam };
  }
  const p = i / (n - 1);
  const { vanity, cam, scene } = seq;
  vanity.setMirror(sm(0.2, 0.42, p));
  vanity.setPouf(sm(0.68, 0.88, p));
  let k = 0; while (k < KEYS.length - 2 && p > KEYS[k + 1][0]) k++;
  const [p0, a0, b0] = KEYS[k], [p1, a1, b1] = KEYS[k + 1];
  const e = sm(p0, p1, p);
  const tgt = b0.map((v, j) => v + (b1[j] - v) * e);
  cam.position.set(...a0.map((v, j) => v + (a1[j] - v) * e));
  cam.up.set(0, 1, 0); cam.lookAt(...tgt); cam.userData.target = tgt;
  return renderAccum({ scene, camera: cam, vanity }, w, h, { samples: 10, aperture: 0.002, softness: 0.22, vignette: 0.14 });
};
