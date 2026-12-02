'use strict';

/* ==========================================================
   Lógica de la tienda virtual. Normalmente NO necesitas editar este archivo:
   productos, banners y condiciones están en js/tienda-datos.js
   ========================================================== */
(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (v) => String(v ?? '').toLocaleLowerCase('es').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const money = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  const fmt = (n) => money.format(n).replace(/\s/g, ''); // $12.900
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const waNumber = CONFIG.whatsapp.replace(/\D/g, '');
  const waLink = (text) => `https://wa.me/${waNumber}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
  const byId = new Map(PRODUCTOS.map((p) => [p.id, p]));
  const hasPrice = (p) => typeof p.precio === 'number';
  const discount = (p) => (hasPrice(p) && p.precioAntes > p.precio ? Math.round((1 - p.precio / p.precioAntes) * 100) : 0);
  const imgSrc = (p) => `/img/tienda/productos/${p.imagen}`;
  const store = {
    get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* sin almacenamiento: se ignora */ } },
  };

  // ---------- Textos generales ----------
  const envioTxt = CONFIG.envioGratisDesde > 0 ? `Envío gratis por compras desde ${fmt(CONFIG.envioGratisDesde)}` : '';
  $('[data-topbar]').textContent = [`Pedidos por WhatsApp: ${CONFIG.whatsapp}`, envioTxt].filter(Boolean).join('  ·  ');
  if (envioTxt) $('[data-perk-envio]').textContent = `Gratis desde ${fmt(CONFIG.envioGratisDesde)}`;
  $$('[data-wa-help]').forEach((a) => { a.href = waLink('Hola MarketFarma, quiero asesoría con una compra.'); });
  $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
  $('[data-ship-text]').textContent = CONFIG.textoEnvio;
  $('[data-pay-options]').innerHTML = CONFIG.metodosPago.map((m) => `<option>${esc(m)}</option>`).join('');

  const ref = CONFIG.referidos || {};
  if (ref.activo) {
    $('[data-ref-desc]').textContent = `ambos ganan ${ref.descuento}`;
    $('[data-ref-text]').textContent = ref.texto;
  } else {
    $('[data-referidos]').remove();
    $('[data-ref-field]').remove();
  }

  // Imagen que no existe → tarjeta provisional con el logo
  document.addEventListener('error', (event) => {
    const img = event.target;
    if (img.tagName === 'IMG' && img.dataset.fallback !== undefined && !img.dataset.failed) {
      img.dataset.failed = '1';
      img.src = '/img/logo-icono.png';
      img.classList.add('is-placeholder');
    }
  }, true);

  // ---------- Toast ----------
  const toast = $('[data-toast]');
  let toastTimer;
  const showToast = (html) => {
    toast.innerHTML = html;
    toast.hidden = false;
    requestAnimationFrame(() => toast.classList.add('is-visible'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('is-visible');
      setTimeout(() => { toast.hidden = true; }, 250);
    }, 3200);
  };

  // ---------- Diálogos (bloquean el scroll de la página) ----------
  const openDialog = (dialog) => {
    if (!dialog.open) dialog.showModal();
    document.documentElement.classList.add('no-scroll');
  };
  $$('dialog').forEach((dialog) => {
    dialog.addEventListener('close', () => {
      if (!$$('dialog').some((d) => d.open)) document.documentElement.classList.remove('no-scroll');
    });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog || event.target.closest('[data-close-dialog]')) dialog.close();
    });
  });

  // ---------- Tarjetas de producto ----------
  const badges = (p) => {
    const out = [];
    if (p.agotado) out.push('<span class="badge badge--out">Agotado</span>');
    else if (discount(p)) out.push(`<span class="badge badge--sale">-${discount(p)} %</span>`);
    if (p.estrella) out.push('<span class="badge badge--star">★ Estrella</span>');
    if (p.formula) out.push('<span class="badge badge--rx">Fórmula médica</span>');
    return out.length ? `<div class="badges">${out.join('')}</div>` : '';
  };
  const priceHtml = (p) => {
    if (!hasPrice(p)) return '<div class="price"><span class="price__quote">Precio a cotizar</span></div>';
    const before = discount(p) ? `<s class="price__before">${fmt(p.precioAntes)}</s>` : '';
    return `<div class="price"><strong class="price__now">${fmt(p.precio)}</strong>${before}</div>`;
  };
  const addLabel = (p) => (p.agotado ? 'Agotado' : hasPrice(p) ? 'Agregar' : 'Cotizar');
  const card = (p) => `
    <li class="product${p.agotado ? ' is-out' : ''}">
      <button class="product__media" type="button" data-detail="${esc(p.id)}" tabindex="-1" aria-hidden="true">
        <img src="${esc(imgSrc(p))}" alt="" width="400" height="400" loading="lazy" data-fallback>
      </button>
      ${badges(p)}
      <div class="product__info">
        <span class="product__brand">${esc(p.marca)}</span>
        <h3 class="product__name"><button type="button" data-detail="${esc(p.id)}">${esc(p.nombre)}</button></h3>
        <span class="product__pres">${esc(p.presentacion)}</span>
        ${priceHtml(p)}
        <div class="product__actions">
          <button class="btn btn--ghost btn--sm" type="button" data-detail="${esc(p.id)}" aria-label="Ver detalles de ${esc(p.nombre)}">Ver detalles</button>
          <button class="btn btn--primary btn--sm" type="button" data-add="${esc(p.id)}" ${p.agotado ? 'disabled' : ''} aria-label="${addLabel(p)}: ${esc(p.nombre)}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h2.6l2.2 11.2a1.5 1.5 0 0 0 1.5 1.2h8.9a1.5 1.5 0 0 0 1.5-1.1l1.6-6.8H6.1"/></svg>
            <span>${addLabel(p)}</span>
          </button>
        </div>
      </div>
    </li>`;

  // Productos estrella
  $('[data-featured]').innerHTML = PRODUCTOS.filter((p) => p.estrella && !p.agotado).slice(0, 8).map(card).join('');

  // ---------- Filtros ----------
  const state = { q: '', lineas: new Set(), marcas: new Set(), min: null, max: null, flags: new Set(), sort: 'relevancia' };
  const FLAG_NAMES = { ofertas: 'En oferta', estrella: 'Productos estrella', disponibles: 'Disponibles', ventaLibre: 'Venta libre' };
  const searchInput = $('[data-search]');
  const minInput = $('[data-price-min]');
  const maxInput = $('[data-price-max]');
  const sortSelect = $('[data-sort]');

  const countBy = (key) => PRODUCTOS.reduce((acc, p) => acc.set(p[key], (acc.get(p[key]) || 0) + 1), new Map());
  const lineCounts = countBy('linea');
  $('[data-filter-lineas]').innerHTML = Object.entries(LINEAS).map(([id, name]) =>
    `<label class="check"><input type="checkbox" value="${esc(id)}" data-linea><span>${esc(name)}</span><em>${lineCounts.get(id) || 0}</em></label>`).join('');
  const brandCounts = countBy('marca');
  $('[data-filter-marcas]').innerHTML = [...brandCounts.keys()].sort((a, b) => a.localeCompare(b, 'es')).map((m) =>
    `<label class="check"><input type="checkbox" value="${esc(m)}" data-marca><span>${esc(m)}</span><em>${brandCounts.get(m)}</em></label>`).join('');
  $('[data-footer-cats]').innerHTML = Object.entries(LINEAS).map(([id, name]) => `<li><button type="button" data-cat="${esc(id)}">${esc(name)}</button></li>`).join('');
  $('[data-cat-nav]').innerHTML = `<li><button type="button" data-cat="">Todo</button></li>` +
    Object.entries(LINEAS).map(([id, name]) => `<li><button type="button" data-cat="${esc(id)}">${esc(name)}</button></li>`).join('');

  const matches = (p) => {
    if (state.lineas.size && !state.lineas.has(p.linea)) return false;
    if (state.marcas.size && !state.marcas.has(p.marca)) return false;
    if (state.flags.has('ofertas') && !discount(p)) return false;
    if (state.flags.has('estrella') && !p.estrella) return false;
    if (state.flags.has('disponibles') && p.agotado) return false;
    if (state.flags.has('ventaLibre') && p.formula) return false;
    if (state.min !== null || state.max !== null) {
      if (!hasPrice(p)) return false;
      if (state.min !== null && p.precio < state.min) return false;
      if (state.max !== null && p.precio > state.max) return false;
    }
    if (state.q) {
      const haystack = norm([p.nombre, p.marca, p.presentacion, LINEAS[p.linea], p.descripcion, ...(p.detalles || [])].join(' '));
      return norm(state.q).split(/\s+/).every((word) => haystack.includes(word));
    }
    return true;
  };

  const sorters = {
    relevancia: (a, b) => (a.agotado ? 1 : 0) - (b.agotado ? 1 : 0),
    'precio-asc': (a, b) => (hasPrice(a) ? a.precio : Infinity) - (hasPrice(b) ? b.precio : Infinity),
    'precio-desc': (a, b) => (hasPrice(b) ? b.precio : -1) - (hasPrice(a) ? a.precio : -1),
    descuento: (a, b) => discount(b) - discount(a),
    nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es'),
  };

  const chip = (label, attr) => `<button class="chip" type="button" ${attr}>${esc(label)} <span aria-hidden="true">×</span><span class="sr-only">(quitar filtro)</span></button>`;
  const renderCatalog = () => {
    const list = PRODUCTOS.filter(matches).sort(sorters[state.sort]);
    $('[data-catalog]').innerHTML = list.map(card).join('');
    $('[data-empty]').hidden = list.length > 0;
    $('[data-result-count]').textContent = `${list.length} ${list.length === 1 ? 'producto' : 'productos'}`;

    // Chips de filtros activos
    const chips = [];
    if (state.q) chips.push(chip(`“${state.q}”`, 'data-chip="q"'));
    state.lineas.forEach((id) => chips.push(chip(LINEAS[id], `data-chip="linea" data-value="${esc(id)}"`)));
    state.marcas.forEach((m) => chips.push(chip(m, `data-chip="marca" data-value="${esc(m)}"`)));
    state.flags.forEach((f) => chips.push(chip(FLAG_NAMES[f], `data-chip="flag" data-value="${esc(f)}"`)));
    if (state.min !== null) chips.push(chip(`Desde ${fmt(state.min)}`, 'data-chip="min"'));
    if (state.max !== null) chips.push(chip(`Hasta ${fmt(state.max)}`, 'data-chip="max"'));
    if (chips.length > 1) chips.push('<button class="chip chip--clear" type="button" data-clear-filters>Limpiar todo</button>');
    $('[data-active-chips]').innerHTML = chips.join('');
    const n = chips.length - (chips.length > 1 ? 1 : 0);
    const pill = $('[data-filter-count]');
    pill.hidden = n === 0;
    pill.textContent = n;

    // Sincroniza controles
    $$('[data-linea]').forEach((cb) => { cb.checked = state.lineas.has(cb.value); });
    $$('[data-marca]').forEach((cb) => { cb.checked = state.marcas.has(cb.value); });
    $$('[data-flag]').forEach((cb) => { cb.checked = state.flags.has(cb.dataset.flag); });
    const onlyLine = state.lineas.size === 1 ? [...state.lineas][0] : state.lineas.size === 0 ? '' : null;
    $$('[data-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === onlyLine)));
    if (searchInput.value !== state.q && document.activeElement !== searchInput) searchInput.value = state.q;
    minInput.value = state.min ?? '';
    maxInput.value = state.max ?? '';
    sortSelect.value = state.sort;
  };

  const resetFilters = () => {
    state.q = ''; state.lineas.clear(); state.marcas.clear(); state.flags.clear(); state.min = null; state.max = null;
    searchInput.value = '';
  };
  const goCatalog = () => $('#catalogo').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });

  document.addEventListener('change', (event) => {
    const t = event.target;
    if (t.matches('[data-linea]')) state.lineas[t.checked ? 'add' : 'delete'](t.value);
    else if (t.matches('[data-marca]')) state.marcas[t.checked ? 'add' : 'delete'](t.value);
    else if (t.matches('[data-flag]')) state.flags[t.checked ? 'add' : 'delete'](t.dataset.flag);
    else if (t.matches('[data-price-min], [data-price-max]')) {
      const v = t.value === '' ? null : Math.max(0, Number(t.value));
      state[t.matches('[data-price-min]') ? 'min' : 'max'] = Number.isFinite(v) ? v : null;
    } else if (t.matches('[data-sort]')) state.sort = t.value;
    else return;
    renderCatalog();
  });

  let searchTimer;
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { state.q = searchInput.value.trim(); renderCatalog(); }, 160);
  });
  $('[data-search-form]').addEventListener('submit', (event) => {
    event.preventDefault();
    state.q = searchInput.value.trim();
    renderCatalog();
    searchInput.blur();
    goCatalog();
  });

  // Panel de filtros en celular
  const filters = $('[data-filters]');
  const filtersBackdrop = $('.filters-backdrop');
  const setFilters = (open) => {
    filters.classList.toggle('is-open', open);
    filtersBackdrop.hidden = !open;
    document.documentElement.classList.toggle('no-scroll', open);
    if (open) $('.filters__close').focus();
  };
  $('[data-filters-open]').addEventListener('click', () => setFilters(true));
  $$('[data-filters-close]').forEach((b) => b.addEventListener('click', () => setFilters(false)));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && filters.classList.contains('is-open')) setFilters(false);
  });

  // ---------- Carrusel de anuncios ----------
  const banners = BANNERS.filter((b) => ref.activo || !(b.accion && b.accion.ir === '#referidos'));
  const heroTrack = $('[data-hero-track]');
  const heroDots = $('[data-hero-dots]');
  heroTrack.innerHTML = banners.map((b, i) => `
    <li class="hero__slide" style="--c1:${esc(b.colores[0])};--c2:${esc(b.colores[1])}" aria-roledescription="anuncio" aria-label="${i + 1} de ${banners.length}">
      <div class="hero__text">
        <span class="hero__tag">${esc(b.etiqueta)}</span>
        <h2>${esc(b.titulo)}</h2>
        <p>${esc(b.texto)}</p>
        <button class="btn btn--light" type="button" data-banner="${i}">${esc(b.boton)} →</button>
      </div>
      <img class="hero__art" src="/img/tienda/banners/${esc(b.imagen)}" alt="" width="520" height="380" ${i ? 'loading="lazy"' : ''}>
    </li>`).join('');
  heroDots.innerHTML = banners.map((b, i) => `<button type="button" aria-label="Ver anuncio ${i + 1}: ${esc(b.etiqueta)}"></button>`).join('');

  let heroIndex = 0;
  let heroTimer = null;
  let heroPaused = reduceMotion;
  let heroHover = false;
  const heroPause = $('[data-hero-pause]');
  const heroGo = (i) => {
    heroIndex = (i + banners.length) % banners.length;
    heroTrack.style.transform = `translateX(-${heroIndex * 100}%)`;
    $$('.hero__slide', heroTrack).forEach((s, n) => {
      s.setAttribute('aria-hidden', String(n !== heroIndex));
      s.inert = n !== heroIndex;
    });
    $$('button', heroDots).forEach((d, n) => d.setAttribute('aria-current', String(n === heroIndex)));
  };
  const heroSchedule = () => {
    clearInterval(heroTimer);
    if (!heroPaused && !heroHover && banners.length > 1) heroTimer = setInterval(() => heroGo(heroIndex + 1), 6000);
  };
  const heroSetPaused = (paused) => {
    heroPaused = paused;
    heroPause.textContent = paused ? '▶' : '❚❚';
    heroPause.setAttribute('aria-label', paused ? 'Reproducir anuncios' : 'Pausar anuncios');
    heroSchedule();
  };
  $('[data-hero-prev]').addEventListener('click', () => { heroGo(heroIndex - 1); heroSchedule(); });
  $('[data-hero-next]').addEventListener('click', () => { heroGo(heroIndex + 1); heroSchedule(); });
  heroDots.addEventListener('click', (event) => {
    const dot = event.target.closest('button');
    if (dot) { heroGo($$('button', heroDots).indexOf(dot)); heroSchedule(); }
  });
  heroPause.addEventListener('click', () => heroSetPaused(!heroPaused));
  const heroFrame = $('.hero__frame');
  heroFrame.addEventListener('mouseenter', () => { heroHover = true; heroSchedule(); });
  heroFrame.addEventListener('mouseleave', () => { heroHover = false; heroSchedule(); });
  heroFrame.addEventListener('focusin', () => { heroHover = true; heroSchedule(); });
  heroFrame.addEventListener('focusout', () => { heroHover = false; heroSchedule(); });
  let touchX = null;
  heroFrame.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  heroFrame.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 40) { heroGo(heroIndex + (dx < 0 ? 1 : -1)); heroSchedule(); }
    touchX = null;
  });
  if (banners.length < 2) $$('.hero__nav, .hero__controls').forEach((el) => { el.hidden = true; });
  heroGo(0);
  heroSetPaused(heroPaused);

  const runAction = (accion = {}) => {
    if (accion.enlace) { window.location.href = accion.enlace; return; }
    if (accion.ir) { const target = $(accion.ir); if (target) target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }); return; }
    resetFilters();
    if (accion.filtro) state.flags.add(accion.filtro);
    if (accion.linea) state.lineas.add(accion.linea);
    renderCatalog();
    goCatalog();
  };

  // ---------- Carrito ----------
  const CART_KEY = 'marketfarma_carrito';
  let cart = new Map(Object.entries(store.get(CART_KEY, {})).filter(([id, q]) => byId.has(id) && q > 0));
  const saveCart = () => store.set(CART_KEY, Object.fromEntries(cart));
  // Si la tienda está abierta en varias pestañas, el carrito se mantiene igual en todas
  window.addEventListener('storage', (event) => {
    if (event.key !== CART_KEY) return;
    cart = new Map(Object.entries(store.get(CART_KEY, {})).filter(([id, q]) => byId.has(id) && q > 0));
    renderCart();
  });
  const cartDialog = $('#cart');
  const cartViews = { items: $('[data-cart-items-view]'), form: $('[data-checkout-form]'), done: $('[data-cart-done]') };
  const showCartView = (name) => {
    Object.entries(cartViews).forEach(([key, el]) => { el.hidden = key !== name; });
    $('[data-cart-back]').hidden = name !== 'form';
    $('#cart-title').textContent = name === 'form' ? 'Datos de entrega' : name === 'done' ? 'Pedido' : 'Tu carrito';
  };
  const totals = () => {
    let subtotal = 0; let units = 0; let quote = false; let rx = false;
    cart.forEach((qty, id) => {
      const p = byId.get(id);
      units += qty;
      if (hasPrice(p)) subtotal += p.precio * qty; else quote = true;
      if (p.formula) rx = true;
    });
    return { subtotal, units, quote, rx };
  };

  // ---------- Contador del carrito en el ícono de la pestaña (favicon) ----------
  // Dibuja el logo y encima, abajo a la derecha, la cantidad de productos del carrito.
  const favLink = document.querySelector('link[rel="icon"]');
  const favBase = new Image();
  let favCount = 0;
  const drawFavicon = (n) => {
    favCount = n;
    if (!favLink || !favBase.complete || !favBase.naturalWidth) return;
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(favBase, 0, 0, size, size);
    const text = n > 99 ? '99+' : String(n);
    const h = 38;                                   // alto de la burbuja
    const w = Math.max(h, 14 + text.length * 17);   // ancho según los dígitos
    const x = size - w;
    const y = size - h;
    const pill = (px, py, pw, ph, color) => {       // rectángulo con puntas redondas
      const r = ph / 2;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px + r, py + r, r, Math.PI / 2, Math.PI * 1.5);
      ctx.arc(px + pw - r, py + r, r, Math.PI * 1.5, Math.PI / 2);
      ctx.closePath();
      ctx.fill();
    };
    pill(x - 4, y - 4, w + 4, h + 4, '#fff');                // borde blanco para separarla del logo
    pill(x, y, w, h, n > 0 ? '#e5383b' : '#0a3580');         // rojo con productos, azul oscuro en cero
    ctx.fillStyle = '#fff';
    ctx.font = `800 ${text.length > 2 ? 22 : 30}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, y + h / 2 + 2);
    favLink.href = canvas.toDataURL('image/png');
  };
  favBase.addEventListener('load', () => drawFavicon(favCount));
  favBase.src = '/img/favicon.png';

  const renderCart = () => {
    const { subtotal, units, quote, rx } = totals();
    drawFavicon(units);
    const count = $('[data-cart-count]');
    count.textContent = units;
    count.classList.toggle('is-empty', units === 0);
    $('[data-open-cart]').setAttribute('aria-label', `Carrito: ${units} ${units === 1 ? 'producto' : 'productos'}`);

    $('[data-cart-items]').innerHTML = [...cart].map(([id, qty]) => {
      const p = byId.get(id);
      return `<li class="cart-item">
        <img src="${esc(imgSrc(p))}" alt="" width="72" height="72" data-fallback>
        <div class="cart-item__info">
          <strong>${esc(p.nombre)}</strong>
          <span>${esc(p.presentacion)}${p.formula ? ' · <em>Fórmula médica</em>' : ''}</span>
          <div class="cart-item__row">
            <div class="qty" role="group" aria-label="Cantidad de ${esc(p.nombre)}">
              <button type="button" data-qty="${esc(id)}" data-step="-1" aria-label="Quitar uno">−</button>
              <span aria-live="polite">${qty}</span>
              <button type="button" data-qty="${esc(id)}" data-step="1" aria-label="Agregar uno">+</button>
            </div>
            <span class="cart-item__price">${hasPrice(p) ? fmt(p.precio * qty) : 'A cotizar'}</span>
          </div>
        </div>
        <button class="icon-btn cart-item__remove" type="button" data-remove="${esc(id)}" aria-label="Eliminar ${esc(p.nombre)}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>
        </button>
      </li>`;
    }).join('');

    const empty = cart.size === 0;
    $('[data-cart-empty]').hidden = !empty;
    $('[data-cart-summary]').hidden = empty;
    $$('[data-cart-subtotal]').forEach((el) => { el.textContent = fmt(subtotal) + (quote ? ' + cotización' : ''); });
    $('[data-cart-rx]').hidden = !rx;
    $('[data-cart-quote]').hidden = !quote;

    const ship = $('[data-cart-ship]');
    if (CONFIG.envioGratisDesde > 0 && !empty) {
      const missing = CONFIG.envioGratisDesde - subtotal;
      const pct = Math.min(100, Math.round((subtotal / CONFIG.envioGratisDesde) * 100));
      ship.innerHTML = `<p>${missing > 0 ? `Te faltan <strong>${fmt(missing)}</strong> para el envío gratis` : '<strong>¡Tienes envío gratis!</strong>'}</p>
        <div class="progress" role="progressbar" aria-label="Avance hacia el envío gratis" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>`;
      ship.hidden = false;
    } else ship.hidden = true;
  };

  const addToCart = (id, qty = 1) => {
    const p = byId.get(id);
    if (!p || p.agotado) return;
    cart.set(id, Math.min(99, (cart.get(id) || 0) + qty));
    saveCart();
    renderCart();
    const btn = $('[data-open-cart]');
    btn.classList.remove('is-bumped'); void btn.offsetWidth; btn.classList.add('is-bumped');
    showToast(`<img src="${esc(imgSrc(p))}" alt="" width="44" height="44" data-fallback><span><strong>Agregado al carrito</strong>${esc(p.nombre)}</span><button type="button" data-open-cart>Ver carrito</button>`);
  };
  const setQty = (id, qty) => {
    if (qty <= 0) cart.delete(id); else cart.set(id, Math.min(99, qty));
    saveCart();
    renderCart();
  };

  const openCart = () => {
    showCartView('items');
    renderCart();
    openDialog(cartDialog);
  };

  // ---------- Detalle del producto ----------
  const detailDialog = $('#product-detail');
  const detailBody = $('[data-detail-body]');
  const openDetail = (id) => {
    const p = byId.get(id);
    if (!p) return;
    const related = PRODUCTOS.filter((r) => r.linea === p.linea && r.id !== p.id).slice(0, 4);
    detailBody.innerHTML = `
      <div class="detail__grid">
        <div class="detail__media">${badges(p)}<img src="${esc(imgSrc(p))}" alt="${esc(p.nombre)}" width="400" height="400" data-fallback></div>
        <div class="detail__info">
          <span class="product__brand">${esc(p.marca)} · ${esc(LINEAS[p.linea] || '')}</span>
          <h2 id="detail-title">${esc(p.nombre)}</h2>
          <p class="detail__pres">${esc(p.presentacion)}</p>
          ${priceHtml(p)}
          ${discount(p) ? `<p class="detail__save">Ahorras ${fmt(p.precioAntes - p.precio)}</p>` : ''}
          <p>${esc(p.descripcion)}</p>
          ${p.detalles && p.detalles.length ? `<ul class="detail__list">${p.detalles.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
          ${p.formula ? '<p class="detail__rx">Este producto requiere fórmula médica vigente. Te la solicitaremos al confirmar el pedido.</p>' : ''}
          ${p.agotado
            ? '<p class="detail__out">Producto agotado por ahora. Escríbenos y te avisamos cuando llegue.</p>'
            : `<div class="detail__buy">
                <div class="qty qty--lg" role="group" aria-label="Cantidad">
                  <button type="button" data-detail-step="-1" aria-label="Quitar uno">−</button>
                  <span data-detail-qty aria-live="polite">1</span>
                  <button type="button" data-detail-step="1" aria-label="Agregar uno">+</button>
                </div>
                <button class="btn btn--primary" type="button" data-detail-add="${esc(p.id)}">${hasPrice(p) ? 'Agregar al carrito' : 'Agregar para cotizar'}</button>
              </div>`}
          <a class="shop-link detail__ask" href="${esc(waLink(`Hola MarketFarma, quiero información sobre: ${p.nombre} (${p.presentacion}).`))}" target="_blank" rel="noopener noreferrer">¿Tienes preguntas? Consúltanos por WhatsApp →</a>
        </div>
      </div>
      ${related.length ? `<div class="detail__related"><h3>También te puede interesar</h3><ul>${related.map((r) => `
        <li><button type="button" data-detail="${esc(r.id)}"><img src="${esc(imgSrc(r))}" alt="" width="120" height="120" loading="lazy" data-fallback><span>${esc(r.nombre)}</span><strong>${hasPrice(r) ? fmt(r.precio) : 'A cotizar'}</strong></button></li>`).join('')}</ul></div>` : ''}`;
    detailBody.scrollTop = 0;
    detailDialog.scrollTop = 0;
    openDialog(detailDialog);
  };

  detailDialog.addEventListener('click', (event) => {
    const step = event.target.closest('[data-detail-step]');
    if (step) {
      const out = $('[data-detail-qty]', detailDialog);
      out.textContent = Math.min(99, Math.max(1, Number(out.textContent) + Number(step.dataset.detailStep)));
      return;
    }
    const add = event.target.closest('[data-detail-add]');
    if (add) {
      addToCart(add.dataset.detailAdd, Number($('[data-detail-qty]', detailDialog).textContent));
      detailDialog.close();
    }
  });

  // ---------- Clics generales ----------
  document.addEventListener('click', (event) => {
    const t = event.target;
    const el = (sel) => t.closest(sel);
    let m;
    if ((m = el('[data-detail]'))) openDetail(m.dataset.detail);
    else if ((m = el('[data-add]'))) addToCart(m.dataset.add);
    else if (el('[data-open-cart]')) openCart();
    else if ((m = el('[data-qty]'))) setQty(m.dataset.qty, (cart.get(m.dataset.qty) || 0) + Number(m.dataset.step));
    else if ((m = el('[data-remove]'))) setQty(m.dataset.remove, 0);
    else if (el('[data-clear-cart]')) { if (window.confirm('¿Vaciar el carrito?')) { cart.clear(); saveCart(); renderCart(); } }
    else if (el('[data-checkout]')) { showCartView('form'); $('#co-nombre').focus(); }
    else if (el('[data-cart-back]')) showCartView('items');
    else if (el('[data-finish]')) { cart.clear(); saveCart(); renderCart(); cartDialog.close(); }
    else if (el('[data-clear-filters]')) { resetFilters(); renderCatalog(); }
    else if ((m = el('[data-chip]'))) {
      const { chip: kind, value } = m.dataset;
      if (kind === 'q') { state.q = ''; searchInput.value = ''; }
      if (kind === 'linea') state.lineas.delete(value);
      if (kind === 'marca') state.marcas.delete(value);
      if (kind === 'flag') state.flags.delete(value);
      if (kind === 'min') state.min = null;
      if (kind === 'max') state.max = null;
      renderCatalog();
    } else if ((m = el('[data-cat]'))) {
      state.lineas.clear();
      if (m.dataset.cat) state.lineas.add(m.dataset.cat);
      renderCatalog();
      goCatalog();
    } else if ((m = el('[data-quick-filter]'))) runAction({ filtro: m.dataset.quickFilter });
    else if ((m = el('[data-banner]'))) runAction(banners[Number(m.dataset.banner)].accion);
    else if (el('[data-share]')) share();
  });

  // ---------- Finalizar pedido por WhatsApp ----------
  const CUSTOMER_KEY = 'marketfarma_cliente';
  const form = $('[data-checkout-form]');
  const saved = store.get(CUSTOMER_KEY, {});
  ['nombre', 'telefono', 'ciudad', 'direccion'].forEach((k) => { if (saved[k]) form.elements[k].value = saved[k]; });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    Object.keys(data).forEach((k) => { data[k] = String(data[k]).trim(); });
    const errors = [];
    if (data.nombre.length < 3) errors.push('tu nombre');
    if (data.telefono.replace(/\D/g, '').length < 7) errors.push('un celular válido');
    if (!data.ciudad) errors.push('la ciudad');
    if (data.direccion.length < 5) errors.push('la dirección');
    const errorBox = $('[data-form-error]');
    if (cart.size === 0) {
      errorBox.textContent = 'Tu carrito está vacío. Agrega productos antes de enviar el pedido.';
      return;
    }
    if (errors.length) {
      errorBox.textContent = `Por favor ingresa ${errors.join(', ')}.`;
      return;
    }
    errorBox.textContent = '';
    store.set(CUSTOMER_KEY, { nombre: data.nombre, telefono: data.telefono, ciudad: data.ciudad, direccion: data.direccion });

    const { subtotal, quote, rx } = totals();
    const lines = [...cart].map(([id, qty]) => {
      const p = byId.get(id);
      return `• ${qty} x ${p.nombre} (${p.presentacion})${p.formula ? ' [fórmula médica]' : ''} — ${hasPrice(p) ? fmt(p.precio * qty) : 'a cotizar'}`;
    });
    const text = [
      '*Nuevo pedido desde la tienda MarketFarma*',
      '',
      ...lines,
      '',
      `*Subtotal:* ${fmt(subtotal)}${quote ? ' + productos a cotizar' : ''}`,
      rx ? 'Incluye productos con fórmula médica (la adjunto por este chat).' : '',
      '',
      `*Nombre:* ${data.nombre}`,
      `*Celular:* ${data.telefono}`,
      `*Ciudad:* ${data.ciudad}`,
      `*Dirección:* ${data.direccion}`,
      `*Medio de pago:* ${data.pago}`,
      data.referido ? `*Código de referido:* ${data.referido}` : '',
      data.notas ? `*Notas:* ${data.notas}` : '',
    ].filter((line, i, arr) => line !== '' || (arr[i - 1] !== '' && i > 0)).join('\n').trim();

    const url = waLink(text);
    $('[data-wa-again]').href = url;
    window.open(url, '_blank', 'noopener');
    showCartView('done');
  });

  // ---------- Compartir (referidos) ----------
  const share = async () => {
    const url = `${window.location.origin}/tienda`;
    const shareData = { title: 'Tienda MarketFarma', text: 'Mira la tienda virtual de MarketFarma: medicamentos, nutricionales, dermocosmética e insumos médicos.', url };
    try {
      if (navigator.share) { await navigator.share(shareData); return; }
      await navigator.clipboard.writeText(url);
      showToast('<span><strong>Enlace copiado</strong>Pégalo en WhatsApp o tus redes para compartirlo.</span>');
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      showToast(`<span><strong>Comparte este enlace</strong>${esc(url)}</span>`);
    }
  };

  // ---------- Inicio: filtros desde la URL (ej. /tienda?linea=insumos, ?q=vitamina, ?filtro=ofertas) ----------
  const params = new URLSearchParams(window.location.search);
  const startLine = params.get('linea');
  if (startLine && LINEAS[startLine]) state.lineas.add(startLine);
  if (params.get('q')) state.q = params.get('q').slice(0, 60);
  if (FLAG_NAMES[params.get('filtro')]) state.flags.add(params.get('filtro'));
  renderCatalog();
  renderCart();
  if (startLine || params.get('q') || params.get('filtro')) setTimeout(goCatalog, 150);
})();
