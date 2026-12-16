/* Comportamiento de la plantilla: carruseles, ampliación de imágenes, visor de planos SVG, pestañas y menú. Sin dependencias. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* carruseles */
  $$('.carrusel').forEach(c => {
    const pista = $('.car-pista', c), pts = $$('.car-puntos button', c), n = pts.length;
    const idx = () => Math.round(pista.scrollLeft / pista.clientWidth);
    const ir = i => pista.scrollTo({ left: Math.max(0, Math.min(n - 1, i)) * pista.clientWidth, behavior: reducido ? 'auto' : 'smooth' });
    const marcar = () => { const i = idx(); pts.forEach((p, j) => p.setAttribute('aria-current', String(j === i))); $('.car-prev', c).disabled = i <= 0; $('.car-next', c).disabled = i >= n - 1; };
    pista.addEventListener('scroll', () => requestAnimationFrame(marcar), { passive: true });
    $('.car-prev', c).addEventListener('click', () => ir(idx() - 1)); $('.car-next', c).addEventListener('click', () => ir(idx() + 1));
    pts.forEach(p => p.addEventListener('click', () => ir(Number(p.dataset.i))));
    c.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { ir(idx() - 1); e.preventDefault(); } if (e.key === 'ArrowRight') { ir(idx() + 1); e.preventDefault(); } });
    marcar();
  });

  /* ampliar imagen */
  const lb = $('#lb');
  if (lb) {
    const cerrar = () => { lb.hidden = true; document.body.style.overflow = ''; };
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-ampliar]'); if (!b) return;
      $('img', lb).src = b.dataset.ampliar; $('img', lb).alt = b.dataset.titulo || ''; $('p', lb).textContent = b.dataset.titulo || '';
      lb.hidden = false; document.body.style.overflow = 'hidden'; $('button', lb).focus();
    });
    $('button', lb).addEventListener('click', cerrar); lb.addEventListener('click', e => { if (e.target === lb) cerrar(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !lb.hidden) cerrar(); });
  }

  /* pestañas de planos */
  $$('.tabs[data-planos]').forEach(t => t.addEventListener('click', e => {
    const b = e.target.closest('button[data-paquete]'); if (!b) return;
    $$('button', t).forEach(x => x.setAttribute('aria-selected', String(x === b)));
    $$('.planos-lista', t.parentElement).forEach(l => l.hidden = l.dataset.paquete !== b.dataset.paquete);
  }));

  /* visor de planos SVG */
  const V = $('#visor');
  if (V) {
    const lienzo = $('.v-lienzo', V), img = $('img', lienzo), estado = $('.v-estado', V), zoom = $('.v-zoom', V), pagEl = $('.v-pag', V);
    let plano = null, pag = 1, escala = 1, ajustada = true, base = null, volver = null;
    const url = () => plano.svg.replace('{p}', pag);
    const tam = () => {
      if (!base) return; if (ajustada) escala = Math.min((lienzo.clientWidth - 32) / base[0], (lienzo.clientHeight - 32) / base[1]);
      img.style.width = Math.floor(base[0] * escala) + 'px'; img.style.height = Math.floor(base[1] * escala) + 'px'; zoom.textContent = Math.round(escala * 100) + ' %';
    };
    const pintar = async () => {
      estado.hidden = false; estado.textContent = 'Cargando plano…';
      try { await new Promise((ok, ko) => { img.onload = ok; img.onerror = ko; img.src = url(); }); base = [img.naturalWidth || 1000, img.naturalHeight || 700]; tam(); estado.hidden = true; }
      catch (e) { estado.textContent = 'No se ha podido abrir el plano.'; return; }
      pagEl.textContent = `${pag} / ${plano.paginas}`; $('[data-acc=prev]', V).disabled = pag <= 1; $('[data-acc=next]', V).disabled = pag >= plano.paginas;
    };
    const abrir = b => {
      volver = b; plano = { svg: b.dataset.svg, paginas: Number(b.dataset.paginas || 1) }; pag = 1; ajustada = true; base = null; img.removeAttribute('src');
      $('#visor-titulo').textContent = b.dataset.titulo || ''; V.hidden = false; document.body.style.overflow = 'hidden'; pintar(); lienzo.focus();
    };
    const cerrar = () => { V.hidden = true; document.body.style.overflow = ''; volver && volver.focus(); };
    document.addEventListener('click', e => { const b = e.target.closest('[data-svg]'); if (b) abrir(b); });
    V.addEventListener('click', e => {
      const a = e.target.closest('[data-acc]'); if (!a) return; const k = a.dataset.acc;
      if (k === 'cerrar') return cerrar();
      if (k === 'mas') { escala = Math.min(escala * 1.4, 8); ajustada = false; return tam(); }
      if (k === 'menos') { escala = Math.max(escala / 1.4, 0.1); ajustada = false; return tam(); }
      if (k === 'ajustar') { ajustada = true; return tam(); }
      if (k === 'prev' && pag > 1) pag--; if (k === 'next' && pag < plano.paginas) pag++; pintar();
    });
    addEventListener('resize', () => { if (!V.hidden && ajustada) tam(); });
    document.addEventListener('keydown', e => {
      if (V.hidden) return; if (e.key === 'Escape') cerrar();
      if (e.key === 'ArrowRight' && pag < plano.paginas) { pag++; pintar(); } if (e.key === 'ArrowLeft' && pag > 1) { pag--; pintar(); }
      if (e.key === '+' || e.key === '=') { escala = Math.min(escala * 1.4, 8); ajustada = false; tam(); } if (e.key === '-') { escala = Math.max(escala / 1.4, 0.1); ajustada = false; tam(); }
    });
    let arr = null;   // arrastrar para desplazar
    lienzo.addEventListener('pointerdown', e => { arr = { x: e.clientX, y: e.clientY, l: lienzo.scrollLeft, t: lienzo.scrollTop }; lienzo.setPointerCapture(e.pointerId); });
    lienzo.addEventListener('pointermove', e => { if (arr) { lienzo.scrollLeft = arr.l - (e.clientX - arr.x); lienzo.scrollTop = arr.t - (e.clientY - arr.y); } });
    lienzo.addEventListener('pointerup', () => arr = null);
  }

  /* resaltar en el menú el apartado que ocupa la parte alta de la pantalla */
  const enl = $$('.cab nav a[href^="#"]'), secs = enl.map(a => $(a.getAttribute('href'))).filter(Boolean);
  if (secs.length) {
    let libre = true;
    const marcar = () => { libre = true; let act = null; secs.forEach(s => { if (s.getBoundingClientRect().top <= innerHeight * 0.4) act = s; }); enl.forEach(a => a.setAttribute('aria-current', String(!!act && a.getAttribute('href') === '#' + act.id))); };
    addEventListener('scroll', () => { if (libre) { libre = false; requestAnimationFrame(marcar); } }, { passive: true }); marcar();
  }
})();
