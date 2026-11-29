#!/usr/bin/env node
/**
 * Séquence d'images pour l'accueil (scrubbing au défilement).
 *   node tools/render-sequence.mjs [nombre d'images = 48]
 * Sortie : public/img/sequence/d-XX.webp (960 px) et m-XX.webp (540 px).
 */
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public/img/sequence'); const TMP = path.join(ROOT, '.render-tmp');
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(TMP, { recursive: true });
const N = +(process.argv[2] || 48), START = +(process.argv[3] || 0), W = 1200, H = 1500; // reprise possible : node tools/render-sequence.mjs 48 20
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = u.startsWith('/vendor/three/') ? path.join(ROOT, 'node_modules/three', u.slice(14)) : u.startsWith('/tools/') ? path.join(ROOT, u) : path.join(ROOT, 'public', u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); fs.createReadStream(f).pipe(res);
});
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.error(e.message));
await p.goto(`http://127.0.0.1:${srv.address().port}/tools/render.html`); await p.waitForFunction(() => window.READY);
for (let i = START; i < N; i++) {
  const url = await p.evaluate(([i, n, w, h]) => window.renderSequenceFrame(i, n, w, h), [i, N, W, H]);
  const png = path.join(TMP, `seq-${i}.png`); fs.writeFileSync(png, Buffer.from(url.split(',')[1], 'base64'));
  const id = String(i).padStart(2, '0');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-vf', 'scale=960:-2:flags=lanczos', '-c:v', 'libwebp', '-quality', '74', path.join(OUT, `d-${id}.webp`)]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-vf', 'scale=540:-2:flags=lanczos', '-c:v', 'libwebp', '-quality', '70', path.join(OUT, `m-${id}.webp`)]);
  if (i === 0 || i === N - 1) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-vf', 'scale=960:-2:flags=lanczos', '-q:v', '4', path.join(OUT, `d-${id}.jpg`)]);
  console.log(`✓ ${i + 1}/${N}`);
}
await b.close(); srv.close();
