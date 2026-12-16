/* Mejoras de IMS para Benavente 32: visor de planos cómodo (zoom a puntero, pellizco, arrastre, minimapa, navegación entre planos),
   cabecera con sombra al desplazar y paralaje suave en la portada. Sin dependencias. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- cabecera y portada ---------- */
  const cab = $('.cab'), heroImg = $('.hero img'); let tick = false;
  const marcos = $$('.foto-marco'); let prog = null;
  if (cab) { prog = document.createElement('div'); prog.className = 'progreso'; prog.setAttribute('aria-hidden', 'true'); cab.appendChild(prog); }
  const alScroll = () => {
    tick = false; const y = scrollY;
    if (prog) { const t = document.documentElement.scrollHeight - innerHeight; prog.style.transform = `scaleX(${t > 0 ? Math.min(1, y / t).toFixed(4) : 0})`; }
    if (!reducido) { const vh = innerHeight; marcos.forEach(m => { const r = m.getBoundingClientRect(); if (r.bottom < -120 || r.top > vh + 120) return; const q = ((r.top + r.height / 2) - vh / 2) / (vh / 2 + r.height / 2); m.firstElementChild.style.transform = `translate3d(0,${(-q * r.height * 0.05).toFixed(1)}px,0)`; }); }
    if (cab) cab.classList.toggle('elevada', y > 8);
    if (heroImg && !reducido && y < innerHeight * 1.3) heroImg.style.transform = `translate3d(0,${(y * 0.16).toFixed(1)}px,0) scale(1.08)`;
  };
  addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(alScroll); } }, { passive: true }); addEventListener('resize', alScroll); alScroll();

  /* ---------- visor de planos ---------- */
  if (!$('[data-svg]')) return;
  const ic = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const P = document.createElement('div'); P.className = 'pv'; P.id = 'pv'; P.hidden = true; P.setAttribute('role', 'dialog'); P.setAttribute('aria-modal', 'true'); P.setAttribute('aria-labelledby', 'pv-titulo');
  P.innerHTML = `
    <div class="pv-barra">
      <button type="button" class="pv-btn" data-a="lista" aria-expanded="false" aria-label="Mostrar todos los planos">${ic('<path d="M4 6h16M4 12h16M4 18h16"/>')}<span class="pv-txt">Planos</span></button>
      <div class="pv-tit"><b id="pv-titulo"></b><small class="pv-cont"></small></div>
      <div class="pv-nav"><button type="button" class="pv-btn pv-icono" data-a="prev" aria-label="Plano anterior">${ic('<path d="M15 5l-7 7 7 7"/>')}</button><button type="button" class="pv-btn pv-icono" data-a="next" aria-label="Plano siguiente">${ic('<path d="M9 5l7 7-7 7"/>')}</button></div>
      <button type="button" class="pv-btn pv-cerrar" data-a="cerrar" aria-label="Cerrar visor">${ic('<path d="M6 6l12 12M18 6L6 18"/>')}<span class="pv-txt">Cerrar</span></button>
    </div>
    <div class="pv-cuerpo">
      <aside class="pv-lista" hidden aria-label="Todos los planos"></aside>
      <div class="pv-lienzo" tabindex="0" aria-label="Plano. Rueda del ratón o pellizco para acercar; arrastra para mover; flechas para desplazar; más y menos para el zoom; cero para ajustar.">
        <div class="pv-hoja"><img alt="" draggable="false"></div>
        <div class="pv-estado" hidden></div>
        <div class="pv-ayuda" aria-hidden="true"></div>
        <div class="pv-mini" hidden aria-hidden="true"><img alt="" draggable="false"><div class="pv-vp"></div></div>
        <div class="pv-ctl" role="group" aria-label="Zoom">
          <button type="button" class="pv-btn pv-icono" data-a="menos" aria-label="Alejar">${ic('<path d="M5 12h14"/>')}</button>
          <button type="button" class="pv-nivel" data-a="ajustar" aria-label="Ajustar el plano a la pantalla">100 %</button>
          <button type="button" class="pv-btn pv-icono" data-a="mas" aria-label="Acercar">${ic('<path d="M12 5v14M5 12h14"/>')}</button>
          <button type="button" class="pv-btn pv-icono pv-ajustar" data-a="ajustar" aria-label="Ajustar a la pantalla">${ic('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>')}</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(P);
  const lienzo = $('.pv-lienzo', P), hoja = $('.pv-hoja', P), img = $('img', hoja), estado = $('.pv-estado', P), ayuda = $('.pv-ayuda', P),
    mini = $('.pv-mini', P), miniImg = $('img', mini), vp = $('.pv-vp', mini), nivel = $('.pv-nivel', P), listaEl = $('.pv-lista', P),
    titulo = $('#pv-titulo', P), contador = $('.pv-cont', P), btn = a => $(`[data-a=${a}]`, P);

  let lista = [], cur = -1, W = 2384, H = 1684, s = 1, x = 0, y = 0, fit = 1, cw = 0, ch = 0, opener = null, ajustado = true, token = 0, vista = false;
  const medir = () => { cw = lienzo.clientWidth; ch = lienzo.clientHeight; };
  const calcFit = () => { fit = Math.max(0.02, Math.min((cw - 48) / W, (ch - 48) / H)); };
  const recorta = () => {
    const w = W * s, h = H * s, m = 64;
    x = w + 2 * m <= cw ? (cw - w) / 2 : Math.min(m, Math.max(cw - w - m, x));
    y = h + 2 * m <= ch ? (ch - h) / 2 : Math.min(m, Math.max(ch - h - m, y));
  };
  let tc; const nitido = () => { hoja.style.willChange = 'transform'; clearTimeout(tc); tc = setTimeout(() => { hoja.style.willChange = 'auto'; }, 220); };
  const interfaz = () => {
    nivel.textContent = Math.round(s / fit * 100) + ' %';
    btn('mas').disabled = s >= fit * 12 - 1e-6; btn('menos').disabled = s <= fit * 0.5 + 1e-6;
    const lejos = s > fit * 1.15; mini.hidden = !lejos || !miniImg.getAttribute('src');
    if (lejos) {
      const l = -x / s / W, t = -y / s / H, r = l + cw / s / W, b = t + ch / s / H, l0 = Math.max(0, l), t0 = Math.max(0, t);
      vp.style.cssText = `left:${l0 * 100}%;top:${t0 * 100}%;width:${(Math.min(1, r) - l0) * 100}%;height:${(Math.min(1, b) - t0) * 100}%`;
    }
  };
  const poner = anim => {
    recorta(); hoja.classList.toggle('anim', !!anim && !reducido);
    hoja.style.transform = `translate3d(${x}px,${y}px,0) scale(${s})`; ajustado = Math.abs(s - fit) < fit * 0.02; interfaz(); nitido();
  };
  const ajustar = anim => { calcFit(); s = fit; x = (cw - W * s) / 2; y = (ch - H * s) / 2; poner(anim); };
  const zoomEn = (f, cx, cy, anim) => {
    const ns = Math.min(fit * 12, Math.max(fit * 0.5, s * f)), r = ns / s; x = cx - (cx - x) * r; y = cy - (cy - y) * r; s = ns; poner(anim);
  };
  const centro = () => [cw / 2, ch / 2];

  const cargar = i => {
    cur = i; const p = lista[i], mi = ++token;
    titulo.textContent = p.titulo; contador.textContent = `${i + 1} de ${lista.length}`;
    btn('prev').disabled = i <= 0; btn('next').disabled = i >= lista.length - 1;
    $$('.pv-item', P).forEach((b, j) => b.setAttribute('aria-current', String(j === i)));
    estado.hidden = false; estado.textContent = 'Cargando plano…'; hoja.style.visibility = 'hidden'; mini.hidden = true;
    if (p.mini) miniImg.src = p.mini; else miniImg.removeAttribute('src');
    img.onload = () => {
      if (mi !== token) return;
      W = img.naturalWidth || 2384; H = img.naturalHeight || 1684; hoja.style.width = W + 'px'; hoja.style.height = H + 'px'; mini.style.aspectRatio = W / H;
      medir(); ajustar(false); hoja.style.visibility = ''; estado.hidden = true; avisar();
    };
    img.onerror = () => { if (mi === token) estado.textContent = 'No se ha podido abrir el plano.'; };
    img.alt = p.titulo; img.src = p.svg;
  };
  const avisar = () => {
    if (vista) return; vista = true;
    ayuda.textContent = matchMedia('(pointer: coarse)').matches ? 'Pellizca para acercar · Arrastra para mover · Doble toque para ampliar' : 'Rueda para acercar · Arrastra para mover · Doble clic para ampliar';
    ayuda.classList.add('ver'); setTimeout(() => ayuda.classList.remove('ver'), 4800);
  };
  const abrir = b => {
    lista = $$('[data-svg]').map(e => ({ svg: e.dataset.svg.replace('{p}', '1'), titulo: e.dataset.titulo || '', mini: $('img', e) ? $('img', e).getAttribute('src') : '' }));
    listaEl.innerHTML = lista.map((p, i) => `<button type="button" class="pv-item" data-i="${i}">${p.mini ? `<img src="${p.mini}" alt="" loading="lazy">` : ''}<span></span></button>`).join('');
    $$('.pv-item span', P).forEach((sp, i) => sp.textContent = lista[i].titulo);
    opener = b; P.hidden = false; document.body.style.overflow = 'hidden'; medir();
    cargar(Math.max(0, $$('[data-svg]').indexOf(b))); lienzo.focus({ preventScroll: true });
  };
  const cerrar = () => { P.hidden = true; document.body.style.overflow = ''; token++; img.removeAttribute('src'); if (opener) opener.focus(); };
  const alternarLista = forzar => {
    const ver = forzar === undefined ? listaEl.hidden : forzar; listaEl.hidden = !ver; btn('lista').setAttribute('aria-expanded', String(ver)); setTimeout(() => { medir(); if (ajustado) ajustar(false); }, 0);
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-svg]'); if (b) { e.preventDefault(); abrir(b); } });
  P.addEventListener('click', e => {
    const it = e.target.closest('.pv-item'); if (it) { cargar(Number(it.dataset.i)); if (innerWidth < 800) alternarLista(false); return; }
    const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a, [cx, cy] = centro();
    if (k === 'cerrar') cerrar(); else if (k === 'mas') zoomEn(1.5, cx, cy, true); else if (k === 'menos') zoomEn(1 / 1.5, cx, cy, true);
    else if (k === 'ajustar') ajustar(true); else if (k === 'prev' && cur > 0) cargar(cur - 1); else if (k === 'next' && cur < lista.length - 1) cargar(cur + 1); else if (k === 'lista') alternarLista();
  });

  /* gestos: rueda, arrastre, pellizco, doble clic/toque */
  const ptrs = new Map(); let pan = null, pinch = null, toque = null;
  const rel = e => { const r = lienzo.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  lienzo.addEventListener('wheel', e => {
    e.preventDefault(); let d = e.deltaY; if (e.deltaMode === 1) d *= 16; else if (e.deltaMode === 2) d *= 400;
    const [cx, cy] = rel(e); zoomEn(Math.exp(-d * (e.ctrlKey ? 0.012 : 0.0018)), cx, cy);
  }, { passive: false });
  lienzo.addEventListener('pointerdown', e => {
    if (e.target.closest('.pv-ctl,.pv-mini')) return; lienzo.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) { pan = { x0: e.clientX, y0: e.clientY, ox: x, oy: y, mov: false }; lienzo.classList.add('arrastrando'); }
    else if (ptrs.size === 2) { pan = null; const [a, b] = [...ptrs.values()]; pinch = { d: dist(a, b), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; }
  });
  lienzo.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2 && pinch) {
      const [a, b] = [...ptrs.values()], d = dist(a, b), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, r = lienzo.getBoundingClientRect();
      x += mx - pinch.mx; y += my - pinch.my; zoomEn(d / pinch.d, mx - r.left, my - r.top); pinch = { d, mx, my };
    } else if (pan) {
      const dx = e.clientX - pan.x0, dy = e.clientY - pan.y0; if (Math.hypot(dx, dy) > 5) pan.mov = true; x = pan.ox + dx; y = pan.oy + dy; poner();
    }
  });
  const fin = e => {
    if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId);
    if (pan && !pan.mov && e.type === 'pointerup') {
      const t = performance.now(), [cx, cy] = rel(e);
      if (toque && t - toque.t < 320 && Math.hypot(cx - toque.x, cy - toque.y) < 28) { toque = null; if (s > fit * 1.4) ajustar(true); else zoomEn(fit * 2.6 / s, cx, cy, true); }
      else toque = { t, x: cx, y: cy };
    }
    if (ptrs.size < 2) pinch = null;
    if (ptrs.size === 1) { const [id, p] = [...ptrs][0]; pan = { x0: p.x, y0: p.y, ox: x, oy: y, mov: true }; } else if (ptrs.size === 0) { pan = null; lienzo.classList.remove('arrastrando'); }
  };
  lienzo.addEventListener('pointerup', fin); lienzo.addEventListener('pointercancel', fin);

  /* minimapa: pulsar o arrastrar para ir a una zona */
  const irA = e => { const r = mini.getBoundingClientRect(); const u = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * W, v = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) * H; x = cw / 2 - u * s; y = ch / 2 - v * s; poner(); };
  let enMini = false;
  mini.addEventListener('pointerdown', e => { enMini = true; mini.setPointerCapture(e.pointerId); irA(e); });
  mini.addEventListener('pointermove', e => { if (enMini) irA(e); }); mini.addEventListener('pointerup', () => { enMini = false; });

  /* teclado */
  document.addEventListener('keydown', e => {
    if (P.hidden) return; const [cx, cy] = centro(), paso = e.shiftKey ? 240 : 80;
    if (e.key === 'Escape') { if (!listaEl.hidden && innerWidth < 800) alternarLista(false); else cerrar(); }
    else if (e.key === '+' || e.key === '=') zoomEn(1.4, cx, cy, true); else if (e.key === '-' || e.key === '_') zoomEn(1 / 1.4, cx, cy, true); else if (e.key === '0') ajustar(true);
    else if (e.key === 'PageUp' && cur > 0) { cargar(cur - 1); e.preventDefault(); } else if (e.key === 'PageDown' && cur < lista.length - 1) { cargar(cur + 1); e.preventDefault(); }
    else if (document.activeElement === lienzo && e.key.startsWith('Arrow')) {
      e.preventDefault(); if (e.key === 'ArrowLeft') x += paso; if (e.key === 'ArrowRight') x -= paso; if (e.key === 'ArrowUp') y += paso; if (e.key === 'ArrowDown') y -= paso; poner();
    } else if (e.key === 'Tab') {
      const f = $$('button:not([disabled]),[tabindex="0"]', P).filter(n => n.offsetParent !== null); if (!f.length) return;
      const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); }
    }
  });
  addEventListener('resize', () => { if (P.hidden) return; const was = ajustado; medir(); calcFit(); if (was) ajustar(false); else poner(); });
})();


/* Vídeo del recorrido: sin sonido por defecto, botón para activarlo, pausa fuera de pantalla y con movimiento reducido */
(() => {
  const v = document.querySelector('.rec-video'); if (!v) return;
  const bp = document.querySelector('[data-rec="play"]'), bs = document.querySelector('[data-rec="sonido"]');
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches; let pausaUsuario = reducido;
  const txt = (b, t, a) => { b.querySelector('span').textContent = t; b.setAttribute('aria-label', a); };
  const estado = () => { const p = v.paused; bp.dataset.estado = p ? 'pausado' : ''; txt(bp, p ? 'Reproducir' : 'Pausar', p ? 'Reproducir el vídeo' : 'Pausar el vídeo'); };
  v.muted = true; if (reducido) { v.removeAttribute('autoplay'); v.pause(); }
  bp.addEventListener('click', () => { if (v.paused) { pausaUsuario = false; v.play().catch(() => {}); } else { pausaUsuario = true; v.pause(); } });
  bs.addEventListener('click', () => { v.muted = !v.muted; if (!v.muted && v.paused) { pausaUsuario = false; v.play().catch(() => {}); } bs.setAttribute('aria-pressed', String(!v.muted)); txt(bs, v.muted ? 'Activar sonido' : 'Silenciar', v.muted ? 'Activar el sonido' : 'Silenciar el vídeo'); });
  v.addEventListener('play', estado); v.addEventListener('pause', estado);
  if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { if (!pausaUsuario) v.play().catch(() => {}); } else if (!v.paused) v.pause(); }), { threshold: .25 }).observe(v);
  estado();
})();
