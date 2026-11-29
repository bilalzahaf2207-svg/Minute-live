/**
 * Accueil — séquence cinématique pilotée par le défilement.
 * Les images (rendues depuis le modèle 3D) sont dessinées dans un canvas ;
 * chargement progressif à l'approche de la section, version légère sur mobile.
 */
const root = document.querySelector('[data-sequence]');
if (root) {
  const N = +root.dataset.frames;
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const caps = [...root.querySelectorAll('[data-cap]')];
  const bar = root.querySelector('[data-seq-bar]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = innerWidth * Math.min(devicePixelRatio || 1, 2) < 1100 || navigator.connection?.saveData;
  const prefix = small ? 'm' : 'd';
  const frames = new Array(N);
  let current = -1, loading = false;
  const tiny = document.createElement('canvas'), fg = document.createElement('canvas');

  if (reduced) root.classList.add('is-static');
  else {
    const load = () => {
      if (loading) return; loading = true;
      // ordre : images clés d'abord (aperçu immédiat), puis le reste
      const order = [0, N - 1, Math.round(N / 3), Math.round((2 * N) / 3)];
      for (let i = 0; i < N; i++) if (!order.includes(i)) order.push(i);
      let k = 0;
      const next = () => {
        if (k >= order.length) return;
        const i = order[k++];
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => { frames[i] = img; if (current === -1 || Math.abs(i - target()) < Math.abs(current - target())) draw(); next(); };
        img.onerror = next;
        img.src = `/img/sequence/${prefix}-${String(i).padStart(2, '0')}.webp`;
      };
      for (let c = 0; c < 4; c++) next(); // 4 téléchargements en parallèle
    };
    new IntersectionObserver(([en]) => { if (en.isIntersecting) load(); }, { rootMargin: '150% 0px' }).observe(root);

    const progress = () => {
      const r = root.getBoundingClientRect();
      return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
    };
    const target = () => Math.round(progress() * (N - 1));
    const nearest = (t) => { for (let d = 0; d < N; d++) { if (frames[t - d]) return t - d; if (frames[t + d]) return t + d; } return -1; };
    function resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      current = -1; draw();
    }
    function draw() {
      const p = progress();
      const i = nearest(Math.round(p * (N - 1)));
      caps.forEach((c) => c.classList.toggle('is-active', p >= +c.dataset.from && p < +c.dataset.to));
      if (bar) bar.style.transform = `scaleX(${p})`;
      if (i < 0 || i === current) return;
      current = i;
      const img = frames[i];
      // écran portrait : plein cadre (« cover ») ; écran large : image entière, centrée
      const wide = canvas.width / canvas.height > (img.naturalWidth / img.naturalHeight) * 1.15;
      const s = wide ? canvas.height / img.naturalHeight : Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
      const w = img.naturalWidth * s, h = img.naturalHeight * s;
      const x0 = (canvas.width - w) / 2, y0 = (canvas.height - h) / 2;
      if (wide) {
        // arrière-plan : dégradés verticaux tirés des bords de l'image (aucune silhouette fantôme)
        const iw = img.naturalWidth, ih = img.naturalHeight, edge = Math.max(2, Math.round(iw * 0.03));
        tiny.width = 2; tiny.height = 32;
        const tc = tiny.getContext('2d');
        tc.drawImage(img, 0, 0, edge, ih, 0, 0, 1, 32);
        tc.drawImage(img, iw - edge, 0, edge, ih, 1, 0, 1, 32);
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(tiny, 0, 0, 1, 32, 0, y0, x0 + w / 2, h);
        ctx.drawImage(tiny, 1, 0, 1, 32, x0 + w / 2, y0, canvas.width - x0 - w / 2, h);
        // premier plan : image nette, bords latéraux fondus
        fg.width = Math.round(w); fg.height = Math.round(h);
        const f = fg.getContext('2d');
        f.globalCompositeOperation = 'source-over'; f.drawImage(img, 0, 0, fg.width, fg.height);
        const g = f.createLinearGradient(0, 0, fg.width, 0);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.1, '#000'); g.addColorStop(0.9, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
        f.globalCompositeOperation = 'destination-in'; f.fillStyle = g; f.fillRect(0, 0, fg.width, fg.height);
        ctx.drawImage(fg, x0, y0);
      } else {
        ctx.drawImage(img, x0, y0, w, h);
      }
      root.classList.add('is-ready');
    }
    let ticking = false;
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; draw(); }); } }, { passive: true });
    new ResizeObserver(resize).observe(canvas);
  }
}
