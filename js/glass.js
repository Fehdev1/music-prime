// Vidro: luz que segue o ponteiro e, no Chromium, refração de verdade nas bordas.
const NS = 'http://www.w3.org/2000/svg';
const BEZEL = 22; // largura da borda curva, em px
const PULL = 46; // força da refração

const el = (name, attrs) => {
  const n = document.createElementNS(NS, name);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  return n;
};

/** Mapa de deslocamento de uma lente arredondada: neutro no meio, puxa para dentro na borda. */
function lensMap(w, h, radius) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d'), img = g.createImageData(w, h), r = Math.min(radius, w / 2, h / 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2;
    const qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0), len = Math.hypot(ox, oy);
    const depth = r - len - Math.min(Math.max(qx, qy), 0); // distância até a borda
    let nx = 0, ny = 0;
    if (len > 0) { nx = (ox / len) * Math.sign(px); ny = (oy / len) * Math.sign(py); }
    else if (qx > qy) nx = Math.sign(px); else ny = Math.sign(py);
    const t = Math.max(0, 1 - Math.max(depth, 0) / BEZEL), bend = t * t;
    const i = (y * w + x) * 4;
    img.data[i] = 128 - nx * bend * 127;
    img.data[i + 1] = 128 - ny * bend * 127;
    img.data[i + 2] = 128;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL();
}

function lens(target, svg, n) {
  const id = `lens-${n}`;
  const filter = el('filter', { id, x: 0, y: 0, 'color-interpolation-filters': 'sRGB', filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse' });
  const map = el('feImage', { x: 0, y: 0, result: 'map', preserveAspectRatio: 'none' });
  filter.append(map, el('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: PULL, xChannelSelector: 'R', yChannelSelector: 'G' }));
  svg.append(filter);
  let timer, last = '';
  new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const w = target.offsetWidth, h = target.offsetHeight, key = `${w}x${h}`;
      if (!w || !h || key === last) return;
      last = key;
      for (const n2 of [filter, map]) { n2.setAttribute('width', w); n2.setAttribute('height', h); }
      map.setAttribute('href', lensMap(w, h, parseFloat(getComputedStyle(target).borderTopLeftRadius) || 0));
      target.style.setProperty('--lens', `url(#${id})`);
    }, 120);
  }).observe(target);
}

export function startGlass(targets, scroller) {
  // Só o Chromium aplica filtros SVG ao fundo; nos outros fica o desfoque comum.
  if (navigator.userAgentData?.brands.some((b) => b.brand === 'Chromium')) {
    const svg = el('svg', { width: 0, height: 0, 'aria-hidden': 'true' });
    svg.style.position = 'absolute';
    document.body.append(svg);
    targets.slice(0, 2).forEach((t, n) => lens(t, svg, n)); // só as cápsulas
  }
  if (matchMedia('(hover: hover)').matches) {
    let queued = false;
    addEventListener('pointermove', (e) => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        for (const t of targets) {
          const r = t.getBoundingClientRect();
          t.style.setProperty('--mx', `${e.clientX - r.left}px`);
          t.style.setProperty('--my', `${e.clientY - r.top}px`);
        }
      });
    }, { passive: true });
  }
  // No celular, a navegação encolhe ao descer e volta ao subir.
  let before = 0;
  scroller.addEventListener('scroll', () => {
    const y = scroller.scrollTop, end = scroller.scrollHeight - scroller.clientHeight - 40;
    if (Math.abs(y - before) < 8) return;
    document.body.dataset.compact = String(y > before && y > 60 && y < end);
    before = y;
  }, { passive: true });
}
