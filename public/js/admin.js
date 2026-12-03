'use strict';

/* ==========================================================
   Panel de administración (admin.html)
   Pantallas: Resumen · Pedidos · Productos e inventario · Clientes · Reportes · Configuración
   Los datos vienen de MFDB (js/admin-datos.js).
   ========================================================== */
(function () {
  if (!MFAuth.exigir()) return;

  // ---------- Utilidades ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (v) => String(v ?? '').toLocaleLowerCase('es').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const COP = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  const NUM = new Intl.NumberFormat('es-CO');
  const fmt = (n) => COP.format(n || 0).replace(/\s/g, '');
  const fmtK = (n) => (n >= 1e6 ? `$${(n / 1e6).toFixed(1).replace('.', ',')} M` : n >= 1e3 ? `$${Math.round(n / 1e3)} mil` : fmt(n));
  const pct = (n) => `${(n * 100).toFixed(1).replace('.', ',')} %`;
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fmtDate = (iso, time = true) => new Date(iso).toLocaleString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}) });
  const fmtDay = (d) => d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const store = {
    get(k, f) { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* nada */ } },
  };
  const lineaNombre = (id) => LINEAS[id] || id;
  const estadoBadge = (e) => `<span class="status status--${esc(e)}"><span aria-hidden="true">${ESTADOS[e]?.icono || ''}</span>${esc(ESTADOS[e]?.nombre || e)}</span>`;
  const waCliente = (tel) => `https://wa.me/${String(tel).replace(/\D/g, '').replace(/^(?=3\d{9}$)/, '57')}`;

  const view = $('[data-view]');
  const toastEl = $('[data-toast]');
  let toastTimer;
  const toast = (msg) => {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3000);
  };

  // ---------- Periodo ----------
  let preset = store.get('mf_admin_periodo', '30');
  const range = () => {
    const now = new Date();
    const today = startOfDay(now);
    let from;
    if (preset === 'hoy') from = today;
    else if (preset === 'mes') from = new Date(now.getFullYear(), now.getMonth(), 1);
    else from = addDays(today, -(Number(preset) - 1));
    const to = addDays(today, 1);
    const len = to - from;
    return { from, to, prevFrom: new Date(from - len), prevTo: from, days: Math.round(len / 864e5) };
  };
  const rangeLabel = () => ({ hoy: 'hoy', 7: 'los últimos 7 días', 30: 'los últimos 30 días', 90: 'los últimos 90 días', mes: 'este mes' }[preset]);
  const inRange = (p, from, to) => { const t = new Date(p.fecha); return t >= from && t < to; };
  const validos = (list) => list.filter((p) => p.estado !== 'cancelado');

  const metricas = (list) => {
    const ok = validos(list);
    const ventas = ok.reduce((s, p) => s + p.total, 0);
    const unidades = ok.reduce((s, p) => s + p.items.reduce((u, it) => u + it.cantidad, 0), 0);
    return {
      ventas,
      pedidos: ok.length,
      ticket: ok.length ? ventas / ok.length : 0,
      unidades,
      cancelados: list.length - ok.length,
      tasaCancel: list.length ? (list.length - ok.length) / list.length : 0,
      clientes: new Set(ok.map((p) => p.cliente.telefono)).size,
      referidos: ok.filter((p) => p.referido).length,
    };
  };
  const agrupar = (list, keyFn, valFn) => {
    const m = new Map();
    list.forEach((p) => { const k = keyFn(p); m.set(k, (m.get(k) || 0) + valFn(p)); });
    return [...m].sort((a, b) => b[1] - a[1]);
  };
  const itemsDe = (list) => validos(list).flatMap((p) => p.items.map((it) => ({ ...it, pedido: p })));

  // ---------- Gráficas ----------
  // Línea de ventas en el tiempo (un solo color de la marca, con cruz y recuadro al pasar el mouse)
  function lineChart(el, points, { label = 'Ventas', valueFmt = fmt } = {}) {
    const W = 760; const H = 260; const L = 64; const R = 16; const T = 16; const B = 30;
    const max = Math.max(...points.map((p) => p.value), 1);
    const step = Math.pow(10, Math.floor(Math.log10(max)));
    const nice = Math.ceil(max / step / 2) * step * 2 || 1;
    const x = (i) => L + (points.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (points.length - 1));
    const y = (v) => T + (1 - v / nice) * (H - T - B);
    const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
    const area = `${line}L${x(points.length - 1).toFixed(1)},${H - B}L${x(0).toFixed(1)},${H - B}Z`;
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * nice);
    const every = Math.max(1, Math.ceil(points.length / 8));
    el.innerHTML = `
      <div class="chart">
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)} por periodo" tabindex="0">
          <defs><linearGradient id="g-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#104fb6" stop-opacity=".22"/><stop offset="1" stop-color="#104fb6" stop-opacity="0"/></linearGradient></defs>
          ${ticks.map((t) => `<line class="gridline" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text class="axis" x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${esc(fmtK(t))}</text>`).join('')}
          ${points.map((p, i) => ((i % every === 0 && points.length - 1 - i >= every / 2) || i === points.length - 1 ? `<text class="axis" x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(p.short)}</text>` : '')).join('')}
          <path d="${area}" fill="url(#g-area)"/>
          <path d="${line}" class="line"/>
          <line class="cross" data-cross y1="${T}" y2="${H - B}" visibility="hidden"/>
          <circle class="dot" data-dot r="5" visibility="hidden"/>
          <rect class="hit" x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" data-hit/>
        </svg>
        <div class="tip" data-tip hidden></div>
      </div>
      <details class="chart-table"><summary>Ver como tabla</summary>
        <table class="table table--compact"><thead><tr><th>Periodo</th><th class="num">${esc(label)}</th></tr></thead>
        <tbody>${points.map((p) => `<tr><td>${esc(p.label)}</td><td class="num">${esc(valueFmt(p.value))}</td></tr>`).join('')}</tbody></table>
      </details>`;
    const svg = $('svg', el); const tip = $('[data-tip]', el); const cross = $('[data-cross]', el); const dot = $('[data-dot]', el);
    let current = -1;
    const show = (i) => {
      current = Math.max(0, Math.min(points.length - 1, i));
      const p = points[current];
      cross.setAttribute('x1', x(current)); cross.setAttribute('x2', x(current)); cross.setAttribute('visibility', 'visible');
      dot.setAttribute('cx', x(current)); dot.setAttribute('cy', y(p.value)); dot.setAttribute('visibility', 'visible');
      tip.innerHTML = `<strong>${esc(valueFmt(p.value))}</strong><span>${esc(p.label)}${p.extra ? ` · ${esc(p.extra)}` : ''}</span>`;
      tip.hidden = false;
      const box = svg.getBoundingClientRect();
      const px = (x(current) / W) * box.width;
      tip.style.left = `${Math.min(Math.max(px, 70), box.width - 70)}px`;
      tip.style.top = `${(y(p.value) / H) * box.height}px`;
    };
    const hide = () => { cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); tip.hidden = true; };
    svg.addEventListener('pointermove', (e) => {
      const box = svg.getBoundingClientRect();
      const vx = ((e.clientX - box.left) / box.width) * W;
      show(Math.round(((vx - L) / (W - L - R)) * (points.length - 1)));
    });
    svg.addEventListener('pointerleave', hide);
    svg.addEventListener('blur', hide);
    svg.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { show(current + 1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { show(current < 0 ? points.length - 1 : current - 1); e.preventDefault(); }
    });
  }

  // Barras horizontales ordenadas (un solo color; el valor siempre visible)
  const barList = (rows, valueFmt = fmt, empty = 'Sin datos en este periodo.') => {
    if (!rows.length) return `<p class="muted">${empty}</p>`;
    const max = Math.max(...rows.map((r) => r.value), 1);
    return `<ul class="bars">${rows.map((r) => `
      <li title="${esc(r.label)}: ${esc(valueFmt(r.value))}${r.extra ? ` · ${esc(r.extra)}` : ''}">
        <span class="bars__label">${esc(r.label)}</span>
        <span class="bars__track"><span class="bars__fill" style="width:${Math.max(2, (r.value / max) * 100).toFixed(1)}%"></span></span>
        <span class="bars__value">${esc(valueFmt(r.value))}${r.extra ? `<small>${esc(r.extra)}</small>` : ''}</span>
      </li>`).join('')}</ul>`;
  };

  const delta = (now, prev, invert = false) => {
    if (!prev) return now ? '<span class="delta delta--flat">Sin datos del periodo anterior</span>' : '';
    const d = (now - prev) / prev;
    const good = invert ? d < 0 : d > 0;
    if (Math.abs(d) < 0.005) return '<span class="delta delta--flat">= Igual que el periodo anterior</span>';
    return `<span class="delta ${good ? 'delta--up' : 'delta--down'}"><span aria-hidden="true">${d > 0 ? '▲' : '▼'}</span> ${pct(Math.abs(d))} vs. periodo anterior</span>`;
  };
  const kpi = (label, value, deltaHtml = '', hint = '') => `
    <div class="kpi"><span class="kpi__label">${esc(label)}</span><strong class="kpi__value">${value}</strong>${deltaHtml}${hint ? `<span class="kpi__hint">${esc(hint)}</span>` : ''}</div>`;

  // ---------- Resumen ----------
  function renderResumen() {
    const r = range();
    const todos = MFDB.pedidos();
    const actual = todos.filter((p) => inRange(p, r.from, r.to));
    const previo = todos.filter((p) => inRange(p, r.prevFrom, r.prevTo));
    const m = metricas(actual);
    const mp = metricas(previo);

    // Serie: por hora si es "hoy", si no por día
    let points = [];
    if (preset === 'hoy') {
      const porHora = new Array(24).fill(0);
      validos(actual).forEach((p) => { porHora[new Date(p.fecha).getHours()] += p.total; });
      const hasta = new Date().getHours();
      points = porHora.slice(0, hasta + 1).map((v, h) => ({ label: `${pad(h)}:00 – ${pad(h)}:59`, short: `${h}h`, value: v }));
    } else {
      const map = new Map();
      for (let d = new Date(r.from); d < r.to; d = addDays(d, 1)) map.set(dayKey(d), { label: d.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }), short: fmtDay(d), value: 0, n: 0 });
      validos(actual).forEach((p) => { const e = map.get(dayKey(new Date(p.fecha))); if (e) { e.value += p.total; e.n += 1; } });
      points = [...map.values()].map((e) => ({ ...e, extra: `${e.n} ${e.n === 1 ? 'pedido' : 'pedidos'}` }));
    }

    const items = itemsDe(actual);
    const porLinea = agrupar(items, (it) => it.linea, (it) => it.precio * it.cantidad).map(([k, v]) => ({ label: lineaNombre(k), value: v }));
    const topProd = agrupar(items, (it) => it.nombre, (it) => it.precio * it.cantidad).slice(0, 6).map(([k, v]) => {
      const u = items.filter((it) => it.nombre === k).reduce((s, it) => s + it.cantidad, 0);
      return { label: k, value: v, extra: `${NUM.format(u)} und.` };
    });
    const ok = validos(actual);
    const canales = agrupar(ok, (p) => p.canal, (p) => p.total).map(([k, v]) => ({ label: k, value: v, extra: `${ok.filter((p) => p.canal === k).length} ped.` }));
    const pagos = agrupar(ok, (p) => p.pago, () => 1).map(([k, v]) => ({ label: k, value: v }));
    const ciudades = agrupar(ok, (p) => p.cliente.ciudad, (p) => p.total).slice(0, 6).map(([k, v]) => ({ label: k, value: v }));
    const porEstado = Object.keys(ESTADOS).map((e) => [e, actual.filter((p) => p.estado === e).length]);

    const pendientes = todos.filter((p) => p.estado === 'nuevo' || p.estado === 'confirmado').slice(0, 6);
    const stockBajo = MFDB.productos().filter((p) => typeof p.stock === 'number' && p.stock <= MFDB_CONFIG.stockBajo);

    view.innerHTML = `
      <p class="view__intro">Así va la tienda en <strong>${rangeLabel()}</strong> (${fmtDay(r.from)} – ${fmtDay(addDays(r.to, -1))}).</p>
      <section class="kpis" aria-label="Indicadores principales">
        ${kpi('Ventas', fmt(m.ventas), delta(m.ventas, mp.ventas))}
        ${kpi('Pedidos', NUM.format(m.pedidos), delta(m.pedidos, mp.pedidos))}
        ${kpi('Ticket promedio', fmt(m.ticket), delta(m.ticket, mp.ticket))}
        ${kpi('Unidades vendidas', NUM.format(m.unidades), delta(m.unidades, mp.unidades))}
      </section>
      <section class="kpis kpis--small" aria-label="Otros indicadores">
        ${kpi('Clientes que compraron', NUM.format(m.clientes))}
        ${kpi('Pedidos con referido', NUM.format(m.referidos), '', m.pedidos ? `${pct(m.referidos / m.pedidos)} de los pedidos` : '')}
        ${kpi('Cancelados', NUM.format(m.cancelados), delta(m.tasaCancel, mp.tasaCancel, true), `${pct(m.tasaCancel)} del total`)}
      </section>

      <div class="grid grid--main">
        <section class="card card--wide">
          <div class="card__head"><h2>Ventas ${preset === 'hoy' ? 'por hora' : 'por día'}</h2><span class="muted">Sin pedidos cancelados</span></div>
          <div data-chart></div>
        </section>
        <section class="card">
          <div class="card__head"><h2>Requiere atención</h2><a href="#pedidos" data-go-estado="nuevo">Ver pedidos</a></div>
          ${pendientes.length ? `<ul class="list">${pendientes.map((p) => `
            <li><button type="button" data-pedido="${esc(p.id)}"><span><strong>${esc(p.id)}</strong> · ${esc(p.cliente.nombre)}<small>${esc(fmtDate(p.fecha))} · ${esc(fmt(p.total))}</small></span>${estadoBadge(p.estado)}</button></li>`).join('')}</ul>`
            : '<p class="muted">No hay pedidos pendientes. ¡Todo al día!</p>'}
          ${stockBajo.length ? `<div class="alert alert--warn"><strong>Stock bajo:</strong> ${stockBajo.map((p) => `${esc(p.nombre)} (${p.stock})`).join(', ')}. <a href="#productos">Ver inventario</a></div>` : ''}
        </section>
      </div>

      <div class="grid">
        <section class="card"><div class="card__head"><h2>Ventas por línea</h2></div>${barList(porLinea)}</section>
        <section class="card"><div class="card__head"><h2>Productos más vendidos</h2></div>${barList(topProd)}</section>
        <section class="card"><div class="card__head"><h2>Ventas por canal</h2></div>${barList(canales)}</section>
        <section class="card"><div class="card__head"><h2>Ciudades</h2></div>${barList(ciudades)}</section>
        <section class="card"><div class="card__head"><h2>Medios de pago</h2><span class="muted">N.º de pedidos</span></div>${barList(pagos, (v) => NUM.format(v))}</section>
        <section class="card"><div class="card__head"><h2>Pedidos por estado</h2></div>
          <ul class="states">${porEstado.map(([e, n]) => `<li><button type="button" data-go-estado="${e}">${estadoBadge(e)}<strong>${NUM.format(n)}</strong></button></li>`).join('')}</ul>
        </section>
      </div>`;
    lineChart($('[data-chart]', view), points);
  }

  // ---------- Pedidos ----------
  const pedidosState = { q: '', estado: store.get('mf_admin_estado', ''), canal: '', limite: 30, todoPeriodo: false };
  function renderPedidos() {
    const r = range();
    const lista = MFDB.pedidos().filter((p) => (pedidosState.todoPeriodo || inRange(p, r.from, r.to))
      && (!pedidosState.estado || p.estado === pedidosState.estado)
      && (!pedidosState.canal || p.canal === pedidosState.canal)
      && (!pedidosState.q || norm(`${p.id} ${p.cliente.nombre} ${p.cliente.telefono} ${p.cliente.ciudad}`).includes(norm(pedidosState.q))));
    const visibles = lista.slice(0, pedidosState.limite);
    const total = validos(lista).reduce((s, p) => s + p.total, 0);

    view.innerHTML = `
      <div class="toolbar">
        <label class="search"><span class="sr-only">Buscar pedidos</span><input type="search" placeholder="Buscar por pedido, cliente, celular o ciudad" value="${esc(pedidosState.q)}" data-f="q"></label>
        <select data-f="estado" aria-label="Estado"><option value="">Todos los estados</option>${Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}" ${pedidosState.estado === k ? 'selected' : ''}>${v.nombre}</option>`).join('')}</select>
        <select data-f="canal" aria-label="Canal"><option value="">Todos los canales</option>${CANALES.map((c) => `<option ${pedidosState.canal === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
        <label class="check"><input type="checkbox" data-f="todoPeriodo" ${pedidosState.todoPeriodo ? 'checked' : ''}> Todas las fechas</label>
        <span class="toolbar__spacer"></span>
        <button class="btn btn--ghost" type="button" data-export-pedidos>Descargar Excel (CSV)</button>
        <button class="btn btn--primary" type="button" data-nuevo-pedido>+ Nuevo pedido</button>
      </div>
      <p class="muted">${NUM.format(lista.length)} pedidos ${pedidosState.todoPeriodo ? 'en total' : `en ${rangeLabel()}`} · Ventas (sin cancelados): <strong>${fmt(total)}</strong></p>
      <div class="table-wrap">
        <table class="table table--click">
          <thead><tr><th>Pedido</th><th>Fecha</th><th>Cliente</th><th>Ciudad</th><th>Canal</th><th class="num">Total</th><th>Estado</th></tr></thead>
          <tbody>${visibles.map((p) => `
            <tr data-pedido="${esc(p.id)}" tabindex="0">
              <td><strong>${esc(p.id)}</strong>${p.ejemplo ? ' <span class="tag">Ejemplo</span>' : ''}</td>
              <td>${esc(fmtDate(p.fecha))}</td>
              <td>${esc(p.cliente.nombre)}<small>${esc(p.cliente.telefono)}</small></td>
              <td>${esc(p.cliente.ciudad)}</td>
              <td>${esc(p.canal)}</td>
              <td class="num">${esc(fmt(p.total))}</td>
              <td>${estadoBadge(p.estado)}</td>
            </tr>`).join('') || '<tr><td colspan="7" class="empty-row">No hay pedidos con estos filtros.</td></tr>'}</tbody>
        </table>
      </div>
      ${lista.length > visibles.length ? `<button class="btn btn--ghost btn--block" type="button" data-more>Ver más (${NUM.format(lista.length - visibles.length)} restantes)</button>` : ''}`;
    view._lista = lista;
  }

  function pedidoDetalle(id) {
    const p = MFDB.pedido(id);
    if (!p) return;
    openDrawer(`Pedido ${p.id}`, `
      <div class="detail-head">${estadoBadge(p.estado)}${p.ejemplo ? '<span class="tag">Ejemplo</span>' : ''}<span class="muted">${esc(fmtDate(p.fecha))} · ${esc(p.canal)}</span></div>
      <section class="box">
        <h3>Cliente</h3>
        <p><strong>${esc(p.cliente.nombre)}</strong><br>${esc(p.cliente.telefono)} · ${esc(p.cliente.ciudad)}<br>${esc(p.cliente.direccion || '')}</p>
        <a class="btn btn--wa btn--sm" href="${esc(waCliente(p.cliente.telefono))}" target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a>
      </section>
      <section class="box">
        <h3>Productos</h3>
        <table class="table table--compact">
          <thead><tr><th>Producto</th><th class="num">Cant.</th><th class="num">Valor</th></tr></thead>
          <tbody>${p.items.map((it) => `<tr><td>${esc(it.nombre)}<small>${esc(it.presentacion || '')} · ${esc(fmt(it.precio))} c/u</small></td><td class="num">${it.cantidad}</td><td class="num">${esc(fmt(it.precio * it.cantidad))}</td></tr>`).join('')}</tbody>
          <tfoot>
            <tr><td colspan="2">Subtotal</td><td class="num">${esc(fmt(p.subtotal))}</td></tr>
            <tr><td colspan="2">Envío</td><td class="num">${p.envio ? esc(fmt(p.envio)) : 'Gratis'}</td></tr>
            <tr class="total"><td colspan="2">Total</td><td class="num">${esc(fmt(p.total))}</td></tr>
          </tfoot>
        </table>
        <p class="muted">Pago: ${esc(p.pago)}${p.referido ? ` · Referido por: ${esc(p.referido)}` : ''}</p>
      </section>
      <form class="box form-stack" data-edit-pedido="${esc(p.id)}">
        <h3>Gestión</h3>
        <div class="field"><label for="ed-estado">Estado del pedido</label>
          <select id="ed-estado" name="estado">${Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}" ${p.estado === k ? 'selected' : ''}>${v.nombre}</option>`).join('')}</select></div>
        <div class="field"><label for="ed-notas">Notas internas</label><textarea id="ed-notas" name="notas" rows="3" maxlength="500">${esc(p.notas || '')}</textarea></div>
        <div class="row-actions">
          <button class="btn btn--primary" type="submit">Guardar cambios</button>
          <button class="btn btn--danger" type="button" data-delete-pedido="${esc(p.id)}">Eliminar pedido</button>
        </div>
      </form>`);
  }

  function pedidoNuevo() {
    const productos = MFDB.productos();
    const opts = productos.map((p) => `<option value="${esc(p.id)}">${esc(p.nombre)} · ${esc(p.presentacion)}${typeof p.precio === 'number' ? ` · ${esc(fmt(p.precio))}` : ' · a cotizar'}</option>`).join('');
    const now = new Date(); now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    openDrawer('Nuevo pedido', `
      <form class="form-stack" data-new-pedido novalidate>
        <p class="muted">Registra aquí los pedidos que llegan por WhatsApp, teléfono o de forma institucional.</p>
        <fieldset><legend>Cliente</legend>
          <div class="field"><label for="np-nombre">Nombre o razón social *</label><input id="np-nombre" name="nombre" required maxlength="100"></div>
          <div class="field-row">
            <div class="field"><label for="np-tel">Celular / teléfono *</label><input id="np-tel" name="telefono" required maxlength="20" inputmode="tel"></div>
            <div class="field"><label for="np-ciudad">Ciudad *</label><input id="np-ciudad" name="ciudad" required maxlength="60" value="Medellín"></div>
          </div>
          <div class="field"><label for="np-dir">Dirección</label><input id="np-dir" name="direccion" maxlength="120"></div>
        </fieldset>
        <fieldset><legend>Productos</legend>
          <div data-items></div>
          <button class="btn btn--ghost btn--sm" type="button" data-add-item>+ Agregar producto</button>
        </fieldset>
        <fieldset><legend>Pedido</legend>
          <div class="field-row">
            <div class="field"><label for="np-canal">Canal</label><select id="np-canal" name="canal">${CANALES.map((c) => `<option ${c === 'WhatsApp' ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
            <div class="field"><label for="np-pago">Medio de pago</label><select id="np-pago" name="pago">${CONFIG.metodosPago.map((m) => `<option>${esc(m)}</option>`).join('')}</select></div>
          </div>
          <div class="field-row">
            <div class="field"><label for="np-fecha">Fecha y hora</label><input id="np-fecha" name="fecha" type="datetime-local" value="${now.toISOString().slice(0, 16)}"></div>
            <div class="field"><label for="np-estado">Estado</label><select id="np-estado" name="estado">${Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}" ${k === 'confirmado' ? 'selected' : ''}>${v.nombre}</option>`).join('')}</select></div>
          </div>
          <div class="field-row">
            <div class="field"><label for="np-envio">Valor del envío</label><input id="np-envio" name="envio" type="number" min="0" step="500" value="0"></div>
            <div class="field"><label for="np-ref">Código de referido</label><input id="np-ref" name="referido" maxlength="60"></div>
          </div>
          <div class="field"><label for="np-notas">Notas</label><textarea id="np-notas" name="notas" rows="2" maxlength="500"></textarea></div>
        </fieldset>
        <div class="sum"><span>Total</span><strong data-np-total>$0</strong></div>
        <p class="form-error" role="alert" data-np-error></p>
        <button class="btn btn--primary btn--block" type="submit">Guardar pedido</button>
      </form>`);
    const form = $('[data-new-pedido]');
    const itemsBox = $('[data-items]', form);
    const addRow = () => {
      itemsBox.insertAdjacentHTML('beforeend', `
        <div class="item-row">
          <select name="producto" aria-label="Producto"><option value="">Elige un producto…</option>${opts}</select>
          <input name="cantidad" type="number" min="1" value="1" aria-label="Cantidad">
          <input name="precio" type="number" min="0" step="100" placeholder="Precio" aria-label="Precio unitario">
          <button class="icon-btn" type="button" aria-label="Quitar producto" data-remove-item>×</button>
        </div>`);
    };
    const recalc = () => {
      let total = Number(form.envio.value) || 0;
      $$('.item-row', itemsBox).forEach((row) => { total += (Number(row.querySelector('[name=precio]').value) || 0) * (Number(row.querySelector('[name=cantidad]').value) || 0); });
      $('[data-np-total]', form).textContent = fmt(total);
    };
    addRow();
    form.addEventListener('click', (e) => {
      if (e.target.closest('[data-add-item]')) addRow();
      const rm = e.target.closest('[data-remove-item]');
      if (rm) { rm.parentElement.remove(); recalc(); }
    });
    form.addEventListener('change', (e) => {
      if (e.target.name === 'producto') {
        const p = productos.find((x) => x.id === e.target.value);
        const price = e.target.parentElement.querySelector('[name=precio]');
        price.value = p && typeof p.precio === 'number' ? p.precio : '';
        if (p && typeof p.precio !== 'number') price.focus();
      }
      recalc();
    });
    form.addEventListener('input', recalc);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const err = $('[data-np-error]', form);
      const items = $$('.item-row', itemsBox).map((row) => {
        const p = productos.find((x) => x.id === row.querySelector('[name=producto]').value);
        return p && { id: p.id, nombre: p.nombre, presentacion: p.presentacion, linea: p.linea, precio: Number(row.querySelector('[name=precio]').value) || 0, cantidad: Math.max(1, Number(row.querySelector('[name=cantidad]').value) || 1) };
      }).filter(Boolean);
      const f = Object.fromEntries(new FormData(form));
      const errores = [];
      if (String(f.nombre).trim().length < 2) errores.push('el nombre del cliente');
      if (String(f.telefono).replace(/\D/g, '').length < 7) errores.push('un teléfono válido');
      if (!String(f.ciudad).trim()) errores.push('la ciudad');
      if (!items.length) errores.push('al menos un producto');
      if (items.some((it) => !it.precio)) errores.push('el precio de todos los productos');
      if (errores.length) { err.textContent = `Falta ${errores.join(', ')}.`; return; }
      const subtotal = items.reduce((s, it) => s + it.precio * it.cantidad, 0);
      const envio = Math.max(0, Number(f.envio) || 0);
      const p = MFDB.agregarPedido({
        fecha: f.fecha ? new Date(f.fecha).toISOString() : new Date().toISOString(),
        canal: f.canal, estado: f.estado, pago: f.pago,
        cliente: { nombre: String(f.nombre).trim(), telefono: String(f.telefono).trim(), ciudad: String(f.ciudad).trim(), direccion: String(f.direccion).trim() },
        items, subtotal, envio, total: subtotal + envio,
        referido: String(f.referido).trim(), notas: String(f.notas).trim(),
      });
      closeDrawer();
      toast(`Pedido ${p.id} guardado`);
      render();
    });
  }

  // ---------- Productos e inventario ----------
  const prodState = { q: '', linea: '' };
  function renderProductos() {
    const r = range();
    const items = itemsDe(MFDB.pedidos().filter((p) => inRange(p, r.from, r.to)));
    const vendidos = new Map();
    items.forEach((it) => { const v = vendidos.get(it.id) || { u: 0, $: 0 }; v.u += it.cantidad; v.$ += it.precio * it.cantidad; vendidos.set(it.id, v); });
    const todos = MFDB.productos();
    const estadoProd = (p) => (p.agotado || p.stock === 0 ? 'agotado' : typeof p.stock === 'number' && p.stock <= MFDB_CONFIG.stockBajo ? 'bajo' : 'ok');
    const lista = todos.filter((p) => (!prodState.linea || p.linea === prodState.linea) && (!prodState.q || norm(`${p.nombre} ${p.marca} ${p.presentacion}`).includes(norm(prodState.q))))
      .sort((a, b) => ((vendidos.get(b.id) || {}).$ || 0) - ((vendidos.get(a.id) || {}).$ || 0));
    const etiqueta = { ok: '<span class="pill pill--ok">✔ Disponible</span>', bajo: '<span class="pill pill--warn">! Stock bajo</span>', agotado: '<span class="pill pill--bad">✕ Agotado</span>' };

    view.innerHTML = `
      <section class="kpis kpis--small">
        ${kpi('Productos en catálogo', NUM.format(todos.length))}
        ${kpi('Agotados', NUM.format(todos.filter((p) => estadoProd(p) === 'agotado').length))}
        ${kpi('Con stock bajo', NUM.format(todos.filter((p) => estadoProd(p) === 'bajo').length), '', `${MFDB_CONFIG.stockBajo} unidades o menos`)}
        ${kpi('Sin inventario registrado', NUM.format(todos.filter((p) => typeof p.stock !== 'number').length))}
      </section>
      <div class="toolbar">
        <label class="search"><span class="sr-only">Buscar productos</span><input type="search" placeholder="Buscar producto, marca o presentación" value="${esc(prodState.q)}" data-pf="q"></label>
        <select data-pf="linea" aria-label="Línea"><option value="">Todas las líneas</option>${Object.entries(LINEAS).map(([k, v]) => `<option value="${k}" ${prodState.linea === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
        <span class="toolbar__spacer"></span>
        <button class="btn btn--ghost" type="button" data-export-catalogo>Descargar productos para la tienda</button>
      </div>
      <p class="muted">Ventas de ${rangeLabel()}. Haz clic en un producto para cambiar precio, inventario o disponibilidad.</p>
      <div class="table-wrap">
        <table class="table table--click">
          <thead><tr><th>Producto</th><th>Línea</th><th class="num">Precio</th><th class="num">Vendidas</th><th class="num">Ingresos</th><th class="num">Stock</th><th>Estado</th></tr></thead>
          <tbody>${lista.map((p) => { const v = vendidos.get(p.id) || { u: 0, $: 0 }; return `
            <tr data-producto="${esc(p.id)}" tabindex="0">
              <td><div class="prod"><img src="/img/tienda/productos/${esc(p.imagen)}" alt="" width="40" height="40" loading="lazy"><span>${esc(p.nombre)}<small>${esc(p.presentacion)} · ${esc(p.marca)}</small></span></div></td>
              <td>${esc(lineaNombre(p.linea))}</td>
              <td class="num">${typeof p.precio === 'number' ? esc(fmt(p.precio)) : 'A cotizar'}</td>
              <td class="num">${NUM.format(v.u)}</td>
              <td class="num">${esc(fmt(v.$))}</td>
              <td class="num">${typeof p.stock === 'number' ? NUM.format(p.stock) : '—'}</td>
              <td>${etiqueta[estadoProd(p)]}</td>
            </tr>`; }).join('')}</tbody>
        </table>
      </div>`;
  }

  function productoEditar(id) {
    const p = MFDB.producto(id);
    if (!p) return;
    openDrawer(p.nombre, `
      <div class="prod prod--lg"><img src="/img/tienda/productos/${esc(p.imagen)}" alt="" width="72" height="72"><span>${esc(p.presentacion)}<small>${esc(p.marca)} · ${esc(lineaNombre(p.linea))}</small></span></div>
      <form class="form-stack" data-edit-producto="${esc(p.id)}">
        <div class="field-row">
          <div class="field"><label for="ep-precio">Precio (vacío = a cotizar)</label><input id="ep-precio" name="precio" type="number" min="0" step="100" value="${typeof p.precio === 'number' ? p.precio : ''}"></div>
          <div class="field"><label for="ep-antes">Precio anterior (oferta)</label><input id="ep-antes" name="precioAntes" type="number" min="0" step="100" value="${p.precioAntes || ''}"></div>
        </div>
        <div class="field"><label for="ep-stock">Unidades en inventario (vacío = no controlar)</label><input id="ep-stock" name="stock" type="number" min="0" step="1" value="${typeof p.stock === 'number' ? p.stock : ''}"></div>
        <div class="field-row">
          <div class="field"><label for="ep-entrada">Registrar entrada de mercancía</label><input id="ep-entrada" name="entrada" type="number" min="0" step="1" placeholder="Unidades que llegaron"></div>
        </div>
        <label class="check"><input type="checkbox" name="estrella" ${p.estrella ? 'checked' : ''}> Producto estrella (aparece destacado en la tienda)</label>
        <label class="check"><input type="checkbox" name="agotado" ${p.agotado ? 'checked' : ''}> Marcar como agotado</label>
        <p class="muted">Los cambios se guardan en este panel. Para que se vean en la tienda pública usa «Descargar productos para la tienda» y reemplaza la lista en <code>public/js/tienda-datos.js</code> (cuando exista backend será automático).</p>
        <button class="btn btn--primary btn--block" type="submit">Guardar</button>
      </form>`);
  }

  function exportarCatalogo() {
    const lista = MFDB.productos().map((p) => {
      const out = { ...p };
      if (out.stock === 0) out.agotado = true;
      delete out.stock;
      Object.keys(out).forEach((k) => { if (out[k] === false || out[k] === undefined || out[k] === '' || (out[k] === null && k !== 'precio')) delete out[k]; });
      return out;
    });
    const texto = `// Lista de productos exportada desde la administración el ${new Date().toLocaleString('es-CO')}\n// Reemplaza la lista "const PRODUCTOS = [ ... ];" de public/js/tienda-datos.js por esta:\nconst PRODUCTOS = ${JSON.stringify(lista, null, 2)};\n`;
    descargar(`productos-tienda-${dayKey(new Date())}.js`, texto, 'text/javascript');
    toast('Archivo de productos descargado');
  }

  // ---------- Clientes ----------
  const cliState = { q: '', orden: 'total' };
  const clientesDe = (lista) => {
    const map = new Map();
    lista.forEach((p) => {
      const key = String(p.cliente.telefono).replace(/\D/g, '') || p.cliente.nombre;
      const c = map.get(key) || { key, nombre: p.cliente.nombre, telefono: p.cliente.telefono, ciudad: p.cliente.ciudad, pedidos: 0, total: 0, primero: p.fecha, ultimo: p.fecha };
      if (p.estado !== 'cancelado') { c.pedidos += 1; c.total += p.total; }
      if (p.fecha < c.primero) c.primero = p.fecha;
      if (p.fecha > c.ultimo) { c.ultimo = p.fecha; c.nombre = p.cliente.nombre; c.ciudad = p.cliente.ciudad; }
      map.set(key, c);
    });
    return [...map.values()];
  };
  function renderClientes() {
    const r = range();
    const todos = clientesDe(MFDB.pedidos());
    const nuevos = todos.filter((c) => new Date(c.primero) >= r.from).length;
    const recurrentes = todos.filter((c) => c.pedidos > 1).length;
    const orden = { total: (a, b) => b.total - a.total, pedidos: (a, b) => b.pedidos - a.pedidos, ultimo: (a, b) => b.ultimo.localeCompare(a.ultimo), nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es') }[cliState.orden];
    const lista = todos.filter((c) => !cliState.q || norm(`${c.nombre} ${c.telefono} ${c.ciudad}`).includes(norm(cliState.q))).sort(orden);
    view.innerHTML = `
      <section class="kpis kpis--small">
        ${kpi('Clientes registrados', NUM.format(todos.length))}
        ${kpi(`Clientes nuevos (${rangeLabel()})`, NUM.format(nuevos))}
        ${kpi('Clientes recurrentes', NUM.format(recurrentes), '', todos.length ? `${pct(recurrentes / todos.length)} compró más de una vez` : '')}
      </section>
      <div class="toolbar">
        <label class="search"><span class="sr-only">Buscar clientes</span><input type="search" placeholder="Buscar por nombre, celular o ciudad" value="${esc(cliState.q)}" data-cf="q"></label>
        <select data-cf="orden" aria-label="Ordenar"><option value="total" ${cliState.orden === 'total' ? 'selected' : ''}>Mayor valor comprado</option><option value="pedidos" ${cliState.orden === 'pedidos' ? 'selected' : ''}>Más pedidos</option><option value="ultimo" ${cliState.orden === 'ultimo' ? 'selected' : ''}>Compra más reciente</option><option value="nombre" ${cliState.orden === 'nombre' ? 'selected' : ''}>Nombre (A-Z)</option></select>
        <span class="toolbar__spacer"></span>
        <button class="btn btn--ghost" type="button" data-export-clientes>Descargar Excel (CSV)</button>
      </div>
      <div class="table-wrap">
        <table class="table table--click">
          <thead><tr><th>Cliente</th><th>Ciudad</th><th class="num">Pedidos</th><th class="num">Total comprado</th><th>Último pedido</th><th>Cliente desde</th></tr></thead>
          <tbody>${lista.slice(0, 200).map((c) => `
            <tr data-cliente="${esc(c.key)}" tabindex="0"><td>${esc(c.nombre)}<small>${esc(c.telefono)}</small></td><td>${esc(c.ciudad)}</td><td class="num">${c.pedidos}</td><td class="num">${esc(fmt(c.total))}</td><td>${esc(fmtDate(c.ultimo, false))}</td><td>${esc(fmtDate(c.primero, false))}</td></tr>`).join('') || '<tr><td colspan="6" class="empty-row">No hay clientes con esa búsqueda.</td></tr>'}</tbody>
        </table>
      </div>
      ${lista.length > 200 ? `<p class="muted">Mostrando 200 de ${NUM.format(lista.length)}. Usa la búsqueda o descarga el Excel para verlos todos.</p>` : ''}`;
    view._clientes = lista;
  }
  function clienteDetalle(key) {
    const pedidos = MFDB.pedidos().filter((p) => (String(p.cliente.telefono).replace(/\D/g, '') || p.cliente.nombre) === key);
    if (!pedidos.length) return;
    const c = clientesDe(pedidos)[0];
    openDrawer(c.nombre, `
      <section class="box"><p>${esc(c.telefono)} · ${esc(c.ciudad)}<br>${esc(pedidos[0].cliente.direccion || '')}</p>
        <a class="btn btn--wa btn--sm" href="${esc(waCliente(c.telefono))}" target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a></section>
      <section class="kpis kpis--small kpis--drawer">${kpi('Pedidos', NUM.format(c.pedidos))}${kpi('Total comprado', fmt(c.total))}${kpi('Ticket promedio', fmt(c.pedidos ? c.total / c.pedidos : 0))}</section>
      <section class="box"><h3>Historial de pedidos</h3>
        <ul class="list">${pedidos.map((p) => `<li><button type="button" data-pedido="${esc(p.id)}"><span><strong>${esc(p.id)}</strong> · ${esc(fmt(p.total))}<small>${esc(fmtDate(p.fecha))} · ${p.items.length} producto(s)</small></span>${estadoBadge(p.estado)}</button></li>`).join('')}</ul>
      </section>`);
  }

  // ---------- Reportes ----------
  const TIPOS = {
    dia: 'Ventas por día',
    pedidos: 'Pedidos detallados',
    producto: 'Ventas por producto',
    linea: 'Ventas por línea',
    cliente: 'Ventas por cliente',
    ciudad: 'Ventas por ciudad',
    canal: 'Ventas por canal',
    pago: 'Medios de pago',
    referidos: 'Pedidos con referido',
  };
  const repState = { tipo: 'dia', desde: '', hasta: '' };
  function construirReporte() {
    const desde = new Date(`${repState.desde}T00:00:00`);
    const hasta = addDays(new Date(`${repState.hasta}T00:00:00`), 1);
    const lista = MFDB.pedidos().filter((p) => inRange(p, desde, hasta));
    const ok = validos(lista);
    const resumen = (pairs, head, conteo) => ({ head, rows: pairs.map(([k, v]) => [k, conteo(k), v]), money: [2] });
    const sumBy = (keyFn) => agrupar(ok, keyFn, (p) => p.total);
    switch (repState.tipo) {
      case 'dia': {
        const rows = [];
        for (let d = new Date(desde); d < hasta; d = addDays(d, 1)) {
          const del = ok.filter((p) => dayKey(new Date(p.fecha)) === dayKey(d));
          rows.push([d.toLocaleDateString('es-CO', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }), del.length, del.reduce((s, p) => s + p.total, 0)]);
        }
        return { head: ['Fecha', 'Pedidos', 'Ventas'], rows, money: [2] };
      }
      case 'pedidos':
        return { head: ['Pedido', 'Fecha', 'Cliente', 'Teléfono', 'Ciudad', 'Canal', 'Pago', 'Estado', 'Subtotal', 'Envío', 'Total'],
          rows: lista.map((p) => [p.id, fmtDate(p.fecha), p.cliente.nombre, p.cliente.telefono, p.cliente.ciudad, p.canal, p.pago, ESTADOS[p.estado]?.nombre, p.subtotal, p.envio, p.total]), money: [8, 9, 10] };
      case 'producto': {
        const items = itemsDe(lista);
        const m = new Map();
        items.forEach((it) => { const v = m.get(it.id) || [it.nombre, lineaNombre(it.linea), 0, 0]; v[2] += it.cantidad; v[3] += it.precio * it.cantidad; m.set(it.id, v); });
        return { head: ['Producto', 'Línea', 'Unidades', 'Ventas'], rows: [...m.values()].sort((a, b) => b[3] - a[3]), money: [3] };
      }
      case 'linea': {
        const items = itemsDe(lista);
        return { head: ['Línea', 'Unidades', 'Ventas'], rows: agrupar(items, (it) => it.linea, (it) => it.precio * it.cantidad).map(([k, v]) => [lineaNombre(k), items.filter((it) => it.linea === k).reduce((s, it) => s + it.cantidad, 0), v]), money: [2] };
      }
      case 'cliente':
        return { head: ['Cliente', 'Teléfono', 'Ciudad', 'Pedidos', 'Ventas'], rows: clientesDe(lista).filter((c) => c.pedidos).sort((a, b) => b.total - a.total).map((c) => [c.nombre, c.telefono, c.ciudad, c.pedidos, c.total]), money: [4] };
      case 'ciudad': return resumen(sumBy((p) => p.cliente.ciudad), ['Ciudad', 'Pedidos', 'Ventas'], (k) => ok.filter((p) => p.cliente.ciudad === k).length);
      case 'canal': return resumen(sumBy((p) => p.canal), ['Canal', 'Pedidos', 'Ventas'], (k) => ok.filter((p) => p.canal === k).length);
      case 'pago': return resumen(sumBy((p) => p.pago), ['Medio de pago', 'Pedidos', 'Ventas'], (k) => ok.filter((p) => p.pago === k).length);
      case 'referidos':
        return { head: ['Pedido', 'Fecha', 'Cliente', 'Referido por', 'Total'], rows: ok.filter((p) => p.referido).map((p) => [p.id, fmtDate(p.fecha), p.cliente.nombre, p.referido, p.total]), money: [4] };
      default: return { head: [], rows: [], money: [] };
    }
  }
  function renderReportes() {
    if (!repState.desde) { const r = range(); repState.desde = dayKey(r.from); repState.hasta = dayKey(addDays(r.to, -1)); }
    const rep = construirReporte();
    const totals = rep.head.map((h, i) => (i === 0 ? 'Total' : rep.rows.length && typeof rep.rows[0][i] === 'number' ? rep.rows.reduce((s, row) => s + row[i], 0) : ''));
    const cell = (v, i) => (rep.money.includes(i) ? fmt(v) : typeof v === 'number' ? NUM.format(v) : v);
    view.innerHTML = `
      <div class="toolbar no-print">
        <label class="field-inline"><span>Reporte</span><select data-rf="tipo">${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}" ${repState.tipo === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="field-inline"><span>Desde</span><input type="date" value="${repState.desde}" data-rf="desde"></label>
        <label class="field-inline"><span>Hasta</span><input type="date" value="${repState.hasta}" data-rf="hasta"></label>
        <span class="toolbar__spacer"></span>
        <button class="btn btn--ghost" type="button" data-print>Imprimir / PDF</button>
        <button class="btn btn--primary" type="button" data-export-reporte>Descargar Excel (CSV)</button>
      </div>
      <section class="card report">
        <div class="report__head">
          <img src="/img/logo-completo.png" alt="MarketFarma" width="1815" height="312">
          <div><h2>${esc(TIPOS[repState.tipo])}</h2><p class="muted">Del ${esc(fmtDate(`${repState.desde}T00:00:00`, false))} al ${esc(fmtDate(`${repState.hasta}T00:00:00`, false))} · Generado el ${esc(new Date().toLocaleString('es-CO'))}</p></div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr>${rep.head.map((h, i) => `<th class="${i && rep.rows.length && typeof rep.rows[0][i] === 'number' ? 'num' : ''}">${esc(h)}</th>`).join('')}</tr></thead>
            <tbody>${rep.rows.map((row) => `<tr>${row.map((v, i) => `<td class="${typeof v === 'number' ? 'num' : ''}">${esc(cell(v, i))}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${rep.head.length}" class="empty-row">No hay datos en estas fechas.</td></tr>`}</tbody>
            ${rep.rows.length && repState.tipo !== 'pedidos' && repState.tipo !== 'referidos' ? `<tfoot><tr class="total">${totals.map((v, i) => `<td class="${typeof v === 'number' ? 'num' : ''}">${esc(typeof v === 'number' ? cell(v, i) : v)}</td>`).join('')}</tr></tfoot>` : ''}
          </table>
        </div>
        <p class="muted">${NUM.format(rep.rows.length)} filas · Las ventas no incluyen pedidos cancelados${repState.tipo === 'pedidos' ? ' (en este reporte sí se listan, con su estado)' : ''}.</p>
      </section>`;
    view._reporte = rep;
  }

  // ---------- Configuración ----------
  function renderConfiguracion() {
    const ejemplo = MFDB.cantidadEjemplo();
    view.innerHTML = `
      <div class="grid grid--config">
        <section class="card">
          <div class="card__head"><h2>Cuenta</h2></div>
          <p>Usuario: <strong>${esc(MFAuth.sesion().usuario)}</strong></p>
          ${MFAuth.usaClaveGenerica() ? '<div class="alert alert--warn">Estás usando la <strong>contraseña genérica</strong>. Cámbiala ahora.</div>' : '<div class="alert alert--ok">✔ Ya tienes una contraseña personalizada.</div>'}
          <form class="form-stack" data-change-pass>
            <div class="field"><label for="cp-actual">Contraseña actual</label><input id="cp-actual" name="actual" type="password" autocomplete="current-password" required></div>
            <div class="field"><label for="cp-nueva">Nueva contraseña (mínimo 8 caracteres)</label><input id="cp-nueva" name="nueva" type="password" autocomplete="new-password" required minlength="8"></div>
            <div class="field"><label for="cp-rep">Repite la nueva contraseña</label><input id="cp-rep" name="repetir" type="password" autocomplete="new-password" required></div>
            <p class="form-error" role="alert" data-cp-error></p>
            <button class="btn btn--primary" type="submit">Cambiar contraseña</button>
          </form>
          <p class="muted">La contraseña se guarda en este navegador. Si usas otro computador, allí seguirá la genérica hasta que la cambies.</p>
        </section>

        <section class="card">
          <div class="card__head"><h2>Datos y copias de seguridad</h2></div>
          <p>Origen de los datos: <strong>${MFDB.fuente === 'local' ? 'este navegador (sin backend)' : 'servidor'}</strong> · ${NUM.format(MFDB.pedidos().length)} pedidos · ${MFDB.tamanoKB()} KB</p>
          <div class="alert alert--info">Mientras no haya backend, los datos viven solo en este navegador. <strong>Descarga una copia de seguridad</strong> con frecuencia; si se borran los datos del navegador se perderían.</div>
          <div class="row-actions">
            <button class="btn btn--primary" type="button" data-backup>Descargar copia de seguridad</button>
            <label class="btn btn--ghost">Restaurar copia<input type="file" accept="application/json,.json" data-restore hidden></label>
          </div>
          <h3>Datos de ejemplo</h3>
          <p>${ejemplo ? `Hay <strong>${NUM.format(ejemplo)} pedidos de ejemplo</strong> para ver los reportes funcionando. Quítalos cuando empieces a registrar pedidos reales.` : 'No hay pedidos de ejemplo.'}</p>
          <div class="row-actions">
            ${ejemplo ? '<button class="btn btn--ghost" type="button" data-quitar-ejemplo>Quitar pedidos de ejemplo</button>' : ''}
            <button class="btn btn--ghost" type="button" data-regenerar-ejemplo>${ejemplo ? 'Regenerar' : 'Crear'} pedidos de ejemplo</button>
          </div>
          <h3>Zona de cuidado</h3>
          <button class="btn btn--danger" type="button" data-borrar-todo>Borrar todos los datos</button>
        </section>

        <section class="card card--wide">
          <div class="card__head"><h2>Conexión con backend <span class="tag tag--warn">Pendiente</span></h2></div>
          <p>Para que los pedidos de la tienda lleguen solos a este panel, el acceso sea seguro desde cualquier dispositivo y los cambios de productos se publiquen automáticamente, falta definir el <strong>backend</strong> (servidor y base de datos). El panel ya está preparado: solo hay que cambiar la fuente de datos en <code>public/js/admin-datos.js</code> e implementar las rutas descritas en el <code>README.md</code>.</p>
          <ul class="checklist">
            <li>Inicio de sesión validado en el servidor y usuarios con roles</li>
            <li>Base de datos de pedidos, clientes, productos e inventario</li>
            <li>Registro automático de los pedidos enviados desde la tienda</li>
            <li>Publicación automática de precios, stock y productos en la tienda</li>
          </ul>
        </section>
      </div>`;
  }

  // ---------- Descargas ----------
  function descargar(nombre, contenido, tipo) {
    const blob = new Blob([contenido], { type: `${tipo};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const csv = (head, rows) => '﻿' + [head, ...rows].map((r) => r.map((v) => {
    const s = String(v ?? '');
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(';')).join('\r\n');

  // ---------- Panel lateral ----------
  const drawer = $('#drawer');
  const openDrawer = (title, html) => {
    $('[data-drawer-title]').textContent = title;
    $('[data-drawer-body]').innerHTML = html;
    if (!drawer.open) drawer.showModal();
    $('[data-drawer-body]').scrollTop = 0;
  };
  const closeDrawer = () => drawer.open && drawer.close();
  drawer.addEventListener('click', (e) => { if (e.target === drawer || e.target.closest('[data-close]')) closeDrawer(); });

  drawer.addEventListener('submit', async (e) => {
    const editP = e.target.closest('[data-edit-pedido]');
    if (editP) {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(editP));
      MFDB.actualizarPedido(editP.dataset.editPedido, { estado: f.estado, notas: String(f.notas).trim() });
      closeDrawer(); toast('Pedido actualizado'); render(); updateBadge();
      return;
    }
    const editProd = e.target.closest('[data-edit-producto]');
    if (editProd) {
      e.preventDefault();
      const f = new FormData(editProd);
      const num = (k) => (f.get(k) === '' ? null : Math.max(0, Number(f.get(k))));
      let stock = num('stock');
      const entrada = num('entrada');
      if (entrada) stock = (stock || 0) + entrada;
      const precio = num('precio');
      const antes = num('precioAntes');
      MFDB.actualizarProducto(editProd.dataset.editProducto, {
        precio, precioAntes: antes && precio && antes > precio ? antes : null, stock,
        estrella: f.get('estrella') === 'on', agotado: f.get('agotado') === 'on',
      });
      closeDrawer(); toast('Producto actualizado'); render();
    }
  });

  // ---------- Navegación ----------
  const VIEWS = {
    resumen: ['Resumen', renderResumen, true],
    pedidos: ['Pedidos', renderPedidos, true],
    productos: ['Productos e inventario', renderProductos, true],
    clientes: ['Clientes', renderClientes, true],
    reportes: ['Reportes', renderReportes, false],
    configuracion: ['Configuración', renderConfiguracion, false],
  };
  const current = () => (VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'resumen');
  function render() {
    const name = current();
    const [title, fn, usesRange] = VIEWS[name];
    $('[data-title]').textContent = title;
    document.title = `${title} | Administración MarketFarma`;
    $$('[data-nav]').forEach((a) => (a.dataset.nav === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    $('[data-range]').classList.toggle('is-hidden', !usesRange);
    $$('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.preset === preset)));
    const ej = MFDB.cantidadEjemplo();
    $('[data-demo-notice]').hidden = !ej || name === 'configuracion';
    $('[data-demo-text]').textContent = `incluye ${NUM.format(ej)} pedidos inventados para que veas cómo funcionan los reportes.`;
    fn();
  }
  const updateBadge = () => {
    const n = MFDB.pedidos().filter((p) => p.estado === 'nuevo').length;
    const b = $('[data-pending-badge]');
    b.hidden = !n; b.textContent = n;
  };
  window.addEventListener('hashchange', () => { render(); closeSidebar(); $('#vista').focus({ preventScroll: true }); window.scrollTo(0, 0); });

  $('[data-range]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset]');
    if (!b) return;
    preset = b.dataset.preset;
    store.set('mf_admin_periodo', preset);
    pedidosState.limite = 30;
    render();
  });

  // Filtros (delegados)
  let typing;
  view.addEventListener('input', (e) => {
    const t = e.target;
    const run = (fn) => { clearTimeout(typing); typing = setTimeout(() => { const pos = t.selectionStart; fn(); const again = $(`[${[...t.attributes].find((a) => /^data-(f|pf|cf)$/.test(a.name)).name}="q"]`, view); if (again) { again.focus(); again.setSelectionRange(pos, pos); } }, 200); };
    if (t.matches('[data-f="q"]')) run(() => { pedidosState.q = t.value; pedidosState.limite = 30; renderPedidos(); });
    if (t.matches('[data-pf="q"]')) run(() => { prodState.q = t.value; renderProductos(); });
    if (t.matches('[data-cf="q"]')) run(() => { cliState.q = t.value; renderClientes(); });
  });
  view.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-f="estado"]')) { pedidosState.estado = t.value; store.set('mf_admin_estado', t.value); renderPedidos(); }
    else if (t.matches('[data-f="canal"]')) { pedidosState.canal = t.value; renderPedidos(); }
    else if (t.matches('[data-f="todoPeriodo"]')) { pedidosState.todoPeriodo = t.checked; renderPedidos(); }
    else if (t.matches('[data-pf="linea"]')) { prodState.linea = t.value; renderProductos(); }
    else if (t.matches('[data-cf="orden"]')) { cliState.orden = t.value; renderClientes(); }
    else if (t.matches('[data-rf]')) { repState[t.dataset.rf] = t.value; if (repState.desde > repState.hasta) repState.hasta = repState.desde; renderReportes(); }
    else if (t.matches('[data-restore]') && t.files[0]) {
      t.files[0].text().then((txt) => {
        try { MFDB.importar(txt); toast('Copia restaurada'); render(); updateBadge(); } catch (err) { toast(err.message || 'No se pudo leer el archivo'); }
      });
    }
  });
  view.addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-change-pass]');
    if (!form) return;
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    const err = $('[data-cp-error]', form);
    if (f.nueva !== f.repetir) { err.textContent = 'Las contraseñas nuevas no coinciden.'; return; }
    const res = await MFAuth.cambiarClave(f.actual, f.nueva);
    if (!res.ok) { err.textContent = res.error; return; }
    toast('Contraseña actualizada');
    renderConfiguracion();
  });

  document.addEventListener('click', (e) => {
    const t = e.target;
    const el = (s) => t.closest(s);
    let m;
    if ((m = el('[data-pedido]'))) pedidoDetalle(m.dataset.pedido);
    else if ((m = el('[data-producto]'))) productoEditar(m.dataset.producto);
    else if ((m = el('[data-cliente]'))) clienteDetalle(m.dataset.cliente);
    else if ((m = el('[data-go-estado]'))) { e.preventDefault(); pedidosState.estado = m.dataset.goEstado; pedidosState.todoPeriodo = m.dataset.goEstado === 'nuevo'; store.set('mf_admin_estado', pedidosState.estado); if (location.hash === '#pedidos') render(); else location.hash = 'pedidos'; }
    else if (el('[data-nuevo-pedido]')) pedidoNuevo();
    else if (el('[data-more]')) { pedidosState.limite += 50; renderPedidos(); }
    else if ((m = el('[data-delete-pedido]'))) {
      if (window.confirm(`¿Eliminar el pedido ${m.dataset.deletePedido}? Esta acción no se puede deshacer.`)) { MFDB.eliminarPedido(m.dataset.deletePedido); closeDrawer(); toast('Pedido eliminado'); render(); updateBadge(); }
    }
    else if (el('[data-export-pedidos]')) {
      const l = view._lista || [];
      descargar(`pedidos-${dayKey(new Date())}.csv`, csv(['Pedido', 'Fecha', 'Cliente', 'Teléfono', 'Ciudad', 'Dirección', 'Canal', 'Pago', 'Estado', 'Productos', 'Subtotal', 'Envío', 'Total', 'Referido', 'Notas'],
        l.map((p) => [p.id, fmtDate(p.fecha), p.cliente.nombre, p.cliente.telefono, p.cliente.ciudad, p.cliente.direccion, p.canal, p.pago, ESTADOS[p.estado]?.nombre, p.items.map((it) => `${it.cantidad} x ${it.nombre}`).join(' | '), p.subtotal, p.envio, p.total, p.referido, p.notas])), 'text/csv');
    }
    else if (el('[data-export-clientes]')) {
      const l = view._clientes || [];
      descargar(`clientes-${dayKey(new Date())}.csv`, csv(['Cliente', 'Teléfono', 'Ciudad', 'Pedidos', 'Total comprado', 'Último pedido', 'Cliente desde'], l.map((c) => [c.nombre, c.telefono, c.ciudad, c.pedidos, c.total, fmtDate(c.ultimo, false), fmtDate(c.primero, false)])), 'text/csv');
    }
    else if (el('[data-export-reporte]')) {
      const rep = view._reporte;
      descargar(`reporte-${repState.tipo}-${repState.desde}-a-${repState.hasta}.csv`, csv(rep.head, rep.rows), 'text/csv');
    }
    else if (el('[data-export-catalogo]')) exportarCatalogo();
    else if (el('[data-print]')) window.print();
    else if (el('[data-backup]')) { descargar(`marketfarma-copia-${dayKey(new Date())}.json`, MFDB.exportar(), 'application/json'); toast('Copia de seguridad descargada'); }
    else if (el('[data-quitar-ejemplo]')) { if (window.confirm('¿Quitar todos los pedidos de ejemplo? Tus pedidos reales no se tocan.')) { MFDB.quitarEjemplo(); toast('Pedidos de ejemplo eliminados'); render(); updateBadge(); } }
    else if (el('[data-regenerar-ejemplo]')) { MFDB.regenerarEjemplo(); toast('Pedidos de ejemplo creados'); render(); updateBadge(); }
    else if (el('[data-borrar-todo]')) {
      const ok = window.prompt('Esto borra TODOS los pedidos y cambios de productos de este navegador. Escribe BORRAR para confirmar.');
      if (ok === 'BORRAR') { MFDB.borrarTodo(); toast('Datos borrados'); render(); updateBadge(); }
    }
    else if (el('[data-logout]')) { MFAuth.cerrar(); window.location.href = '/portal'; }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('tr[tabindex]')) e.target.click();
  });

  // Menú lateral en celular
  const sidebar = $('[data-sidebar]');
  const backdrop = $('[data-sidebar-close]');
  const closeSidebar = () => { sidebar.classList.remove('is-open'); backdrop.hidden = true; };
  $('[data-sidebar-open]').addEventListener('click', () => { sidebar.classList.add('is-open'); backdrop.hidden = false; });
  backdrop.addEventListener('click', closeSidebar);

  $('[data-user]').textContent = MFAuth.sesion().usuario;
  updateBadge();
  render();
})();
